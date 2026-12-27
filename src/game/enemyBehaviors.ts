import { sound } from '../audio/soundEngine';
import { getStageRosterConfig } from '../data/stageRosters';
import { findSafeArenaPoint, getStageBounds, resolvePillarCollisions } from '../data/stages';
import { dist, distToSegment, normalizeAngleDiff } from '../math/loopGeometry';
import { Enemy, EnemyKind, MiniBossKind, SpawnTelegraph, StageHazardState, StageId, Vec2 } from '../types';
import {
  CAPS,
  LoopWorldContext,
  addPopup,
  addSparkStacks,
  applyBossSafeFreeze,
  applyBossSafeStun,
  applyBurn,
  applyDamageToEnemy,
  emitKillThreadGrowth,
  pushShockwave,
  spawnParticles,
  triggerBossDuelStagger,
} from './loopResolver';
import {
  checkEnemyBridgeFall,
  sampleWindVectorAt,
  triggerPillarSnowCrash,
} from './stageHazards';
import {
  getV5EnemyBaseSpec,
  triggerSnowRollerBurst,
  triggerSpiderCrossBridgeWeb,
  triggerYetiPineconeSlam,
  updateV5EnemyAI,
} from './v5EnemyBehaviors';
import { getV6EnemyBaseSpec, updateV6EnemyAI } from './v6BossAndEliteBehaviors';

export interface EnemyUpdateHost extends LoopWorldContext {
  herPos: Vec2;
  herWarmth: number;
  bossMaxHp: number;
  phase: string;
  waveTimer: number;
  waveDuration: number;
  overtimeBossLock: boolean;
  trail: Vec2[];
  yarnBrokenTimer: number;
  yarnCutImmunityTimer: number;
  invulnTimer: number;
  dashTimer: number;
  chargeDashTimer: number;
  chargeDashPower: number;
  chargeRamHitIds: Set<number>;
  usesScarf: boolean;
  spawnTelegraphs: SpawnTelegraph[];
  wave: number;
  iceSilkSlowTimer: number;
  iceSilkYarnStress: number;
  hazards: StageHazardState;
  isChargingFist?: boolean;
  cancelDashCharge?: () => void;
  damagePlayerHeart: () => void;
  handleYarnSnapped: (cutter: Enemy) => void;
}

function turnAngleToward(current: number, target: number, maxStep: number): number {
  const diff = normalizeAngleDiff(target, current);
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

export interface WaveBalanceConfig {
  initialEnemies: number;
  spawnInterval: number;
  maxEnemies: number;
  totalSpawnBudget: number;
  doubleSpawnChance: number;
  hpScale: number;
  speedScale: number;
  weights: Partial<Record<EnemyKind, number>>;
  caps?: Partial<Record<EnemyKind, number>>;
}

export function getWaveBalanceConfig(waveNum: number, stageId?: StageId): WaveBalanceConfig {
  const inferredStage: StageId =
    stageId ??
    (waveNum <= 1
      ? 'village'
      : waveNum === 2
      ? 'pine_forest'
      : waveNum === 3
      ? 'frozen_lake'
      : waveNum === 4
      ? 'clocktower_bridge'
      : 'blizzard_ridge');
  return getStageRosterConfig(inferredStage, waveNum);
}

export function pickEnemyKindForWave(host: EnemyUpdateHost): EnemyKind {
  const cfg = getStageRosterConfig(host.stage.id, host.wave);
  const entries = Object.entries(cfg.weights) as Array<[EnemyKind, number]>;
  let total = 0;
  const filtered: Array<[EnemyKind, number]> = [];
  for (const [k, w] of entries) {
    const cap = cfg.caps?.[k];
    if (cap !== undefined) {
      const activeCount =
        host.enemies.filter((e) => e.kind === k && e.hp > 0).length +
        host.spawnTelegraphs.filter((t) => t.kind === k).length;
      if (activeCount >= cap) continue;
    }
    filtered.push([k, w]);
    total += w;
  }
  let roll = Math.random() * (total || 1);
  for (const [k, w] of filtered) {
    roll -= w;
    if (roll <= 0) return k;
  }
  return filtered[0]?.[0] ?? 'slime';
}

export function createEnemyFromSpec(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
  hpScale: number,
  speedScale: number
): Enemy {
  let baseHp = 46;
  let baseSpd = 68;
  let radius = 16;
  let armor = 0;
  let isMiniBoss = false;
  let bossName: string | undefined;

  const v6Spec = getV6EnemyBaseSpec(kind);
  const v5Spec = v6Spec ?? getV5EnemyBaseSpec(kind);
  if (v5Spec) {
    baseHp = v5Spec.hp;
    baseSpd = v5Spec.speed;
    radius = v5Spec.radius;
    armor = v5Spec.armor;
    isMiniBoss = Boolean(v5Spec.isMiniBoss);
    bossName = v5Spec.bossName;
  } else {
    switch (kind) {
      case 'slime':
        baseHp = 64;
        baseSpd = 94;
        radius = 16;
        break;
      case 'wisp':
        baseHp = 58;
        baseSpd = 124;
        radius = 15;
        break;
      case 'scissor_crab':
        baseHp = 148;
        baseSpd = 94;
        radius = 21;
        break;
      case 'frost_rhino': // A: 多段冰甲重坦 + 短距蓄力顶撞（撞松柱眩晕破甲）
        baseHp = 185;
        baseSpd = 80;
        radius = 23;
        armor = 2;
        break;
      case 'frost_priest': // B: 远程辅助霜铃歌者
        baseHp = 124;
        baseSpd = 88;
        radius = 18;
        break;
      case 'split_snowball': // D: 死亡分裂成3小雪球
        baseHp = 104;
        baseSpd = 94;
        radius = 20;
        break;
      case 'mini_snowball':
        baseHp = 22;
        baseSpd = 120;
        radius = 10;
        break;
      case 'icicle_caster': // E: 远程霜锥投射灵
        baseHp = 98;
        baseSpd = 88;
        radius = 17;
        break;
      case 'fire_eater_yeti': // 小 Boss ②: 吞火霜兽
        baseHp = 2150;
        baseSpd = 94;
        radius = 34;
        armor = 3;
        isMiniBoss = true;
        bossName = '吞火霜兽 · 寒潮雪人王';
        break;
      case 'tailor_spider': // 小 Boss ①: 永冬裁缝蛛王
        baseHp = 3250;
        baseSpd = 102;
        radius = 34;
        armor = 4;
        isMiniBoss = true;
        bossName = '永冬裁缝蛛王 · 断线者';
        break;
    }
  }

  const maxHp = Math.round(baseHp * (isMiniBoss ? Math.max(1, hpScale * 0.92) : hpScale));
  return {
    id,
    kind,
    isMiniBoss,
    bossName,
    x,
    y,
    vx: 0,
    vy: 0,
    radius,
    hp: maxHp,
    maxHp,
    speed: Math.round(baseSpd * speedScale),
    armorShells: armor,
    maxArmorShells: armor,
    frozenTimer: 0,
    paintMarked: false,
    burnTimer: 0,
    burnDps: 0,
    burnArmorAccum: 0,
    sparkStacks: 0,
    shieldedTimer: 0,
    vulnerableTimer: 0,
    flashTimer: 0,
    chargeTimer: isMiniBoss ? 3.0 : kind === 'frost_rhino' ? 3.2 : 2.3,
    chargeDirX: 0,
    chargeDirY: 0,
    skillTimer: isMiniBoss ? 2.4 : 1.8 + Math.random() * 1.2,
    grazeCd: 0,
    facingAngle: Math.PI / 2,
    animPhase: Math.random() * Math.PI * 2,
    stepDustTimer: 0.1 + Math.random() * 0.18,
    duelStance: 'none',
    duelStanceTimer: 0,
    duelCooldown: isMiniBoss ? 2.6 : 0,
    duelCounterCd: 0,
    ccImmuneTimer: 0,
  };
}

export function spawnMiniBoss(
  host: EnemyUpdateHost,
  kind: MiniBossKind
): void {
  const pos = findSafeArenaPoint(host.stage, [host.player], 290, 220, 175);
  const cfg = getStageRosterConfig(host.stage.id, host.wave);
  const boss = createEnemyFromSpec(
    host.nextEntityId++,
    kind,
    pos.x,
    pos.y,
    cfg.hpScale,
    cfg.speedScale
  );
  host.enemies.push(boss);

  // 松林动态事件【林间熄灯潮】：吞火霜兽登场狂风吹灭全部已亮灯柱！
  if (kind === 'fire_eater_yeti') {
    for (const l of host.hazards.lanterns) l.litTimer = 0;
  }

  const ringCol =
    kind === 'tailor_spider' || kind === 'frost_executioner'
      ? '#ff3355'
      : kind === 'mirror_self'
      ? '#00f5d4'
      : kind === 'abyssal_ice_eel' || kind === 'lantern_warden'
      ? '#48cae4'
      : kind === 'avalanche_warden'
      ? '#ffd166'
      : '#90e0ef';

  pushShockwave(host, {
    x: pos.x,
    y: pos.y,
    radius: 20,
    maxRadius: 240,
    color: ringCol,
    life: 0.55,
    maxLife: 0.55,
  });
  sound.playBossIntro();
  sound.playFireBurst();
  host.shakeMag = Math.max(host.shakeMag, 8.5);

  const meta: Record<MiniBossKind, { title: string; sub: string; tip: string }> = {
    lantern_warden: {
      title: '霜灯钟守 现身',
      sub: '绕背击碎灯罩、弹回霜火灯笼或迎面打断寒铃冲撞',
      tip: '> 广场的守夜铁傀醒了，别站在它的寒灯正面硬顶。',
    },
    fire_eater_yeti: {
      title: '吞火霜兽 降临',
      sub: '抢在它踩灭火堆前连火包圈，吐息时绕背输出',
      tip: '> 林风吹灭了灯柱，趁它奔向篝火时设伏。',
    },
    abyssal_ice_eel: {
      title: '裂湖寒螭 破冰',
      sub: '躲开破冰落点，趁它露躯拼招或弹反寒渊灵珠',
      tip: '> 冰面下有巨物在追着你的冰刀声游过来。',
    },
    tailor_spider: {
      title: '永冬裁缝蛛王 降临',
      sub: '绕背断轴、弹反寒丝球，借整点摆锤斩碎冰丝墙',
      tip: '> 桥面变窄了，把它的寒丝引到钟摆底下。',
    },
    mirror_self: {
      title: '镜影 · UNIT-143Ω 现身',
      sub: '另一个你自己——斩断它的蓝线、对轰重拳、劈碎冰针',
      tip: '> [警报] 检测到同源编号 UNIT-143Ω：冰霜镜像正在模仿你的武器。',
    },
    avalanche_warden: {
      title: '永冬雪崩巨像 降临',
      sub: '绕背击碎黄铜发条核，震落岩檐雪崩碎尽冰甲',
      tip: '> 巨像举起了寒霜重盾，别从正面硬撞。',
    },
    frost_executioner: {
      title: '霜镰织魂 · 行刑官 降临',
      sub: '反斩回旋霜镰、打断寒渊锁链，小心双首合围',
      tip: '> 第二股极寒压了上来，注意它的回旋飞镰折返轨迹。',
    },
  };

  addPopup(host, pos.x, pos.y - 44, meta[kind].title, '#ffd166', 1.35, meta[kind].sub);
  host.pushSystemLog(`[强敌现身] ${boss.bossName}`, meta[kind].tip, 'warn');
  if (kind === 'mirror_self') {
    host.onMirrorSelfEvent?.(boss, 'spawn');
  }
}

export function updateEnemiesAndHazards(host: EnemyUpdateHost, dt: number): void {
  const hasSculptor = host.knots.some((k) => k.companionId === 'sculptor');
  const hasSculptorWatchSoulmate = host.knots.some(
    (k) => k.companionId === 'sculptor' && k.keepsakeId === 'watch'
  );
  const hasForester = host.knots.some((k) => k.companionId === 'forester');
  const hasPainter = host.knots.some((k) => k.companionId === 'painter');
  const hasGrandpa = host.knots.some((k) => k.companionId === 'grandpa');

  // 1. 更新裁缝蛛冰丝墙生命周期 & 真·实体碰撞（触碰强减速 -48%、轻跃/冲锋可劈碎、红线久压冻断！）
  let yarnTouchedSilk = false;
  for (const wall of host.iceSilkWalls) {
    wall.life -= dt;
    const p1 = { x: wall.x1, y: wall.y1 };
    const p2 = { x: wall.x2, y: wall.y2 };
    const playerDist = distToSegment(host.player, p1, p2);
    if (playerDist < 19) {
      if (host.dashTimer > 0 || host.chargeDashTimer > 0) {
        wall.life = 0;
        sound.playChargeImpact();
        spawnParticles(host, (wall.x1 + wall.x2) * 0.5, (wall.y1 + wall.y2) * 0.5, '#caf0f8', 12, 180, 4.2);
        addPopup(host, host.player.x, host.player.y - 24, '破开冰丝墙！', '#ffd166', 0.98);
        continue;
      } else {
        host.iceSilkSlowTimer = Math.max(host.iceSilkSlowTimer, 0.28);
        if (Math.random() < 0.35) {
          spawnParticles(host, host.player.x, host.player.y, '#90e0ef', 1, 75, 3);
        }
      }
    }

    if (
      host.usesScarf &&
      host.yarnBrokenTimer <= 0 &&
      host.trail.length > 6 &&
      host.yarnCutImmunityTimer <= 0 &&
      !hasForester
    ) {
      for (let ti = 1; ti < host.trail.length - 2; ti += 3) {
        if (distToSegment(host.trail[ti], p1, p2) < 12) {
          yarnTouchedSilk = true;
          if (Math.random() < 0.28) {
            spawnParticles(host, host.trail[ti].x, host.trail[ti].y, '#90e0ef', 1, 70, 3);
          }
          break;
        }
      }
    }
  }
  if (yarnTouchedSilk) {
    host.iceSilkYarnStress += dt;
    if (host.iceSilkYarnStress >= 0.58) {
      host.iceSilkYarnStress = 0;
      const spider = host.enemies.find((e) => e.kind === 'tailor_spider') ?? host.enemies[0];
      if (spider) host.handleYarnSnapped(spider);
    }
  } else {
    host.iceSilkYarnStress = Math.max(0, host.iceSilkYarnStress - dt * 1.6);
  }
  host.iceSilkWalls = host.iceSilkWalls.filter((w) => w.life > 0);

  // 2. 更新敌方冰锥弹幕 & 已弹反的 Boss 核心球回击结算 & 回旋霜镰 / 分裂折光球！
  const extraSpawnedProjs: typeof host.enemyProjectiles = [];
  for (const ep of host.enemyProjectiles) {
    if (!ep.reflected) {
      // 回旋霜镰：飞出 0.85s 后自动弧线折返追回投掷者（往返皆可弹反！）
      if (ep.boomerangReturnToId !== undefined) {
        ep.boomerangAge = (ep.boomerangAge ?? 0) + dt;
        if (ep.boomerangAge >= 0.85) {
          const owner = host.enemies.find((o) => o.id === ep.boomerangReturnToId && o.hp > 0);
          if (owner) {
            const rx = owner.x - ep.x;
            const ry = owner.y - ep.y;
            const rd = Math.hypot(rx, ry) || 1;
            ep.vx += ((rx / rd) * 420 - ep.vx) * Math.min(1, dt * 4.5);
            ep.vy += ((ry / rd) * 420 - ep.vy) * Math.min(1, dt * 4.5);
            if (rd < owner.radius + 16 && ep.boomerangAge > 1.25) {
              ep.life = 0;
              continue;
            }
          }
        }
      } else {
        const ew = sampleWindVectorAt(host, ep);
        ep.vx += ew.x * 165 * dt;
        ep.vy += ew.y * 165 * dt;
      }
    }
    ep.x += ep.vx * dt;
    ep.y += ep.vy * dt;
    ep.life -= dt;

    // 棱镜折光球到期分裂成 4 枚斜向碎冰锥
    if (ep.life <= 0 && ep.splitOnExpire && !ep.reflected) {
      ep.splitOnExpire = false;
      for (let s = 0; s < 4; s++) {
        const sa = (s / 4) * Math.PI * 2 + Math.PI / 4;
        extraSpawnedProjs.push({
          x: ep.x,
          y: ep.y,
          vx: Math.cos(sa) * 245,
          vy: Math.sin(sa) * 245,
          radius: 7,
          color: '#90e0ef',
          life: 1.4,
        });
      }
      spawnParticles(host, ep.x, ep.y, '#72efdd', 8, 150, 3.8);
      continue;
    }

    // 已弹反的 Boss 核心球：追踪回砸原 Boss 或山顶终局圣像！
    if (ep.reflected) {
      let landed = false;
      for (const foe of host.enemies) {
        if (foe.hp <= 0) continue;
        if (dist(ep, foe) < foe.radius + ep.radius + 10) {
          ep.life = 0;
          landed = true;
          if (foe.isMiniBoss) {
            triggerBossDuelStagger(
              host,
              foe,
              ep.deflectLabel ?? '弹反破防 · 巨球回击！',
              ep.deflectDamage ?? 260,
              2
            );
          } else {
            applyDamageToEnemy(host, foe, ep.deflectDamage ?? 160, { armorPierce: 2, tag: 'impact' });
          }
          break;
        }
      }
      if (!landed && host.phase === 'finale_p1' && dist(ep, { x: 640, y: 198 }) < 92) {
        ep.life = 0;
        const bossDmg = host.damageFinaleBoss
          ? host.damageFinaleBoss(ep.deflectDamage ?? 275, { armorPierce: 1, sourceLabel: 'deflect' })
          : 275;
        host.herWarmth = Math.min(100, host.herWarmth + 12);
        pushShockwave(host, {
          x: 640,
          y: 198,
          radius: 18,
          maxRadius: 190,
          color: '#ffd166',
          life: 0.42,
          maxLife: 0.42,
        });
        addPopup(host, 640, 172, ep.deflectLabel ?? `时序弹反圣像 -${bossDmg}`, '#ffd166', 1.3);
      }
      continue;
    }

    // 撞到柱子碎裂（可弹反巨球/回旋霜镰不轻易被柱子吃掉，保留博弈体验）
    if (!ep.deflectable) {
      for (const p of host.stage.pillars) {
        if (dist(ep, p) < p.radius + ep.radius) {
          ep.life = 0;
          spawnParticles(host, ep.x, ep.y, '#90e0ef', 5, 110, 3.5);
          break;
        }
      }
    }
    if (ep.life <= 0) continue;

    // 命中玩家（仅真实冲刺/无敌帧可穿弹，彻底移除隐形 ghostSpeedTimer 吞伤！）
    if (dist(ep, host.player) < ep.radius + 13) {
      if (host.invulnTimer <= 0 && host.dashTimer <= 0 && host.chargeDashTimer <= 0) {
        ep.life = 0;
        host.damagePlayerHeart();
      } else if (host.dashTimer > 0 || host.chargeDashTimer > 0) {
        spawnParticles(host, host.player.x, host.player.y, '#ffd166', 3, 120, 3);
      }
    }
  }
  host.enemyProjectiles = host.enemyProjectiles.filter((ep) => ep.life > 0);
  for (const sp of extraSpawnedProjs) {
    if (host.enemyProjectiles.length < CAPS.ENEMY_PROJECTILES) host.enemyProjectiles.push(sp);
  }

  // 3. 更新全部敌人（含状态 DOT、融甲、AI 技能、冲撞与碰线）
  for (const e of host.enemies) {
    if (e.hp <= 0) continue;
    if (e.flashTimer > 0) e.flashTimer -= dt;
    if (e.hitRecoilX) e.hitRecoilX *= Math.exp(-15 * dt);
    if (e.hitRecoilY) e.hitRecoilY *= Math.exp(-15 * dt);
    if (e.squashAmt) e.squashAmt *= Math.exp(-14 * dt);
    if (e.grazeCd > 0) e.grazeCd -= dt;
    if (e.shieldedTimer > 0) e.shieldedTimer = Math.max(0, e.shieldedTimer - dt);
    if (e.vulnerableTimer > 0) e.vulnerableTimer = Math.max(0, e.vulnerableTimer - dt);
    if ((e.ccImmuneTimer ?? 0) > 0) e.ccImmuneTimer = Math.max(0, (e.ccImmuneTimer ?? 0) - dt);
    if ((e.duelCounterCd ?? 0) > 0) e.duelCounterCd = Math.max(0, (e.duelCounterCd ?? 0) - dt);
    if ((e.duelCooldown ?? 0) > 0) e.duelCooldown = Math.max(0, (e.duelCooldown ?? 0) - dt);
    // 反远距放风筝压迫（Spec 018）：主角持续在 360px 外远程风筝时，守门小 Boss 招式与架势节奏加速 1.45×！
    if (
      e.isMiniBoss &&
      !e.submerged &&
      e.duelStance !== 'staggered' &&
      dist(e, host.player) > 360
    ) {
      if ((e.duelCooldown ?? 0) > 0) e.duelCooldown = Math.max(0, (e.duelCooldown ?? 0) - dt * 0.45);
      if (e.skillTimer > 0) e.skillTimer = Math.max(0, e.skillTimer - dt * 0.45);
    }
    if ((e.duelStanceTimer ?? 0) > 0) {
      e.duelStanceTimer = Math.max(0, (e.duelStanceTimer ?? 0) - dt);
      if (e.duelStanceTimer <= 0) {
        e.duelStance = 'none';
        e.duelFacingLock = undefined;
      }
    }
    if ((e.soakedTimer ?? 0) > 0) e.soakedTimer = Math.max(0, (e.soakedTimer ?? 0) - dt);
    if ((e.stunTimer ?? 0) > 0) {
      e.stunTimer = Math.max(0, (e.stunTimer ?? 0) - dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vx *= 0.86;
      e.vy *= 0.86;
      if (checkEnemyBridgeFall(host, e)) continue;
      const b = getStageBounds(host.stage);
      e.x = Math.max(b.minX + 3, Math.min(b.maxX - 3, e.x));
      e.y = Math.max(b.minY + 2, Math.min(b.maxY - 2, e.y));
      resolvePillarCollisions(e, e.radius, host.stage);
      continue;
    }

    // 灼烧 DOT 与持续融化厚冰甲！
    if (e.burnTimer > 0) {
      e.burnTimer = Math.max(0, e.burnTimer - dt);
      e.hp -= e.burnDps * dt;
      if (e.armorShells > 0) {
        const meltThreshold = host.getRelicRank('ember_thread') >= 2 ? 0.65 : 1.25;
        e.burnArmorAccum += dt;
        if (e.burnArmorAccum >= meltThreshold) {
          e.burnArmorAccum = 0;
          e.armorShells--;
          spawnParticles(host, e.x, e.y, '#ff9f1c', 8, 140, 4);
          addPopup(host, e.x, e.y - 20, '灼烧融甲！', '#ff9f1c', 0.9);
        }
      }
      if (e.hp <= 0) {
        emitKillThreadGrowth(host, e);
        continue;
      }
    }

    // Boss 具备寒霜韧性：普通怪冰冻定身，守门小 Boss 仅受 55% 迟缓绝不被永久冻成木桩！
    let actDt = dt;
    if (e.frozenTimer > 0) {
      e.frozenTimer = Math.max(0, e.frozenTimer - dt);
      if (!e.isMiniBoss) continue;
      actDt = dt * 0.55;
    }

    const baseTarget = host.isFinale ? host.herPos : host.player;
    const dx = baseTarget.x - e.x;
    const dy = baseTarget.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const prevX = e.x;
    const prevY = e.y;
    let desiredFacing = Math.atan2(dy, dx);

    // 优先执行 v6.0 新 Boss（霜灯钟守/镜影自我/霜镰织魂）与精英，再执行 v5.0 生态怪 AI
    const v6Res = updateV6EnemyAI(host, e, baseTarget, dx, dy, d, actDt);
    const v5Res = v6Res.handled ? v6Res : updateV5EnemyAI(host, e, baseTarget, dx, dy, d, actDt);
    if (v5Res.handled) {
      desiredFacing = v5Res.desiredFacing;
    } else if (e.kind === 'frost_priest') {
      // B: 霜铃歌者 — 保持 240~340px 距离风筝，摇铃给友军套霜盾 + 远程吸冻旅人体温！
      const desiredSpd = d < 235 ? -e.speed * 0.85 : d > 350 ? e.speed * 0.92 : 0;
      const strafeX = -dy / d;
      const strafeY = dx / d;
      e.x += ((dx / d) * desiredSpd + strafeX * 48) * dt + e.vx * dt;
      e.y += ((dy / d) * desiredSpd + strafeY * 48) * dt + e.vy * dt;

      e.skillTimer -= dt;
      if (e.skillTimer <= 0) {
        e.skillTimer = 4.0;
        pushShockwave(host, {
          x: e.x,
          y: e.y,
          radius: 10,
          maxRadius: 155,
          color: '#72efdd',
          life: 0.35,
          maxLife: 0.35,
        });
        const allies = host.enemies
          .filter((o) => o.id !== e.id && o.hp > 0 && dist(o, e) < 300)
          .slice(0, 2);
        for (const a of allies) a.shieldedTimer = Math.max(a.shieldedTimer, 4.2);
        const coldVillager = host.villagers.find((v) => !v.saved && !v.frozenLost);
        if (coldVillager) {
          coldVillager.warmth = Math.max(0, coldVillager.warmth - 13);
          spawnParticles(host, coldVillager.x, coldVillager.y, '#90e0ef', 6, 95, 4);
        }
        addPopup(host, e.x, e.y - 24, '霜铃护盾！', '#72efdd', 0.86);
      }
    } else if (e.kind === 'icicle_caster') {
      // E: 霜锥投射灵 — 中距离蓄力锁定，高波次射 3 发扇形高速冰锥！
      e.skillTimer -= dt;
      if (e.skillTimer > 0.82) {
        const moveMult = d < 200 ? -0.65 : d > 330 ? 1.05 : 0.28;
        e.x += (dx / d) * e.speed * moveMult * dt + e.vx * dt;
        e.y += (dy / d) * e.speed * moveMult * dt + e.vy * dt;
        e.aimTelegraph = 0;
      } else if (e.skillTimer > 0) {
        if (!e.aimTelegraph) {
          e.aimTargetX = baseTarget.x;
          e.aimTargetY = baseTarget.y;
        }
        e.aimTelegraph = 1 - e.skillTimer / 0.82;
        desiredFacing = Math.atan2((e.aimTargetY ?? baseTarget.y) - e.y, (e.aimTargetX ?? baseTarget.x) - e.x);
      } else {
        e.skillTimer = host.wave >= 4 ? 2.85 : 3.25;
        e.aimTelegraph = 0;
        const tx = (e.aimTargetX ?? baseTarget.x) - e.x;
        const ty = (e.aimTargetY ?? baseTarget.y) - e.y;
        const baseAng = Math.atan2(ty, tx);
        const projSpd = host.wave >= 4 ? 345 : 315;
        const spreadAngles = host.wave >= 3 ? [-0.2, 0, 0.2] : [0];
        for (const off of spreadAngles) {
          if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
          const a = baseAng + off;
          host.enemyProjectiles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * projSpd,
            vy: Math.sin(a) * projSpd,
            radius: 7.5,
            color: '#90e0ef',
            life: 2.6,
          });
        }
      }
    } else if (e.kind === 'frost_rhino') {
      // A: 霜壳重犀 — 厚冰甲步步紧逼 + 近中距离刨地蓄力顶撞冲锋！
      e.chargeTimer -= dt;
      if (e.chargeTimer <= -0.44) {
        e.chargeTimer = 3.6;
        e.lungeTelegraph = 0;
      } else if (e.chargeTimer <= 0) {
        e.lungeTelegraph = 0;
        desiredFacing = Math.atan2(e.chargeDirY, e.chargeDirX);
        e.x += e.chargeDirX * 268 * dt;
        e.y += e.chargeDirY * 268 * dt;
      } else if (e.chargeTimer < 0.72 && d < 320) {
        e.chargeDirX = dx / d;
        e.chargeDirY = dy / d;
        e.lungeTelegraph = 1 - e.chargeTimer / 0.72;
        desiredFacing = Math.atan2(e.chargeDirY, e.chargeDirX);
      } else {
        if (e.chargeTimer < 0.72 && d >= 320) e.chargeTimer = 1.2;
        e.lungeTelegraph = 0;
        e.x += (dx / d) * e.speed * dt + e.vx * dt;
        e.y += (dy / d) * e.speed * dt + e.vy * dt;
      }
    } else if (e.kind === 'fire_eater_yeti') {
      // 小 Boss ②: 吞火霜兽 — 半血狂暴 + 抢吃篝火 + 「吸火护体架势」 + 可弹反【熔霜巨球】+ 真实伤害吐息火锥！
      if (!e.enragedPhase && e.hp < e.maxHp * 0.5) {
        e.enragedPhase = true;
        sound.playBossEnrage();
        addPopup(host, e.x, e.y - 44, '吞火霜兽狂暴 · 炉心暴走', '#ff9f1c', 1.24);
      }
      if ((e.duelCooldown ?? 0) <= 0 && (!e.duelStance || e.duelStance === 'none')) {
        e.duelCooldown = e.enragedPhase ? 4.8 : 5.8;
        if (Math.random() < 0.5) {
          e.duelStance = 'guard_counter';
          e.duelStanceTimer = 2.2;
          e.duelFacingLock = Math.atan2(dy, dx);
          sound.playFrostShrinkTick();
          addPopup(host, e.x, e.y - 42, '吸火架势 · 绕背!', '#ff758f', 1.06);
        } else {
          const ba = Math.atan2(dy, dx);
          if (host.enemyProjectiles.length < CAPS.ENEMY_PROJECTILES) {
            host.enemyProjectiles.push({
              x: e.x + Math.cos(ba) * 34,
              y: e.y + Math.sin(ba) * 34,
              vx: Math.cos(ba) * 245,
              vy: Math.sin(ba) * 245,
              radius: 17,
              color: '#ff9f1c',
              life: 3.4,
              fromBoss: true,
              deflectable: true,
              ownerId: e.id,
              deflectDamage: 275,
              deflectLabel: '反轰熔霜巨球 · 破甲！',
              visualKind: 'orb',
            });
            sound.playFireBurst();
            addPopup(host, e.x, e.y - 42, '熔霜球 · 弹反!', '#ffd166', 1.06);
          }
        }
      }

      const litFire = host.campfires.find((c) => !c.extinguished && c.usesLeft > 0);
      const tgt = litFire ?? baseTarget;
      const tx = tgt.x - e.x;
      const ty = tgt.y - e.y;
      const td = Math.hypot(tx, ty) || 1;
      const guardSlow = e.duelStance === 'guard_counter' ? 0.35 : 1.0;
      desiredFacing = e.duelFacingLock ?? Math.atan2(ty, tx);
      e.x += (tx / td) * e.speed * guardSlow * actDt + e.vx * actDt;
      e.y += (ty / td) * e.speed * guardSlow * actDt + e.vy * actDt;

      if (litFire && td < e.radius + litFire.radius + 8) {
        litFire.usesLeft = 0;
        litFire.extinguished = true;
        litFire.respawnTimer = 8.5;
        e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.14));
        e.armorShells = Math.min(e.maxArmorShells, e.armorShells + 1);
        e.breathTimer = 4.2;
        e.breathAngle = Math.atan2(dy, dx);
        e.vulnerableTimer = Math.max(e.vulnerableTimer, 4.2);
        pushShockwave(host, {
          x: e.x,
          y: e.y,
          radius: 24,
          maxRadius: 255,
          color: '#90e0ef',
          life: 0.52,
          maxLife: 0.52,
        });
        // 修复漏判：吞火震爆命中 118px 内未冲刺玩家造成真实伤害！
        if (
          host.invulnTimer <= 0 &&
          host.dashTimer <= 0 &&
          host.chargeDashTimer <= 0 &&
          dist(host.player, e) < 118
        ) {
          host.damagePlayerHeart();
        }
        const burstN = e.enragedPhase ? 12 : 8;
        for (let i = 0; i < burstN; i++) {
          if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
          const a = (i / burstN) * Math.PI * 2;
          host.enemyProjectiles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 245,
            vy: Math.sin(a) * 245,
            radius: 8.5,
            color: '#caf0f8',
            life: 2.5,
            fromBoss: true,
          });
        }
        addPopup(host, e.x, e.y - 42, '过热吐息 · 绕背!', '#ff9f1c', 1.1);
      }

      // 过热扫射冰焰吐息（修复漏判：站入 128px 火焰扇形内直接持续灼伤扣心！）
      if ((e.breathTimer ?? 0) > 0) {
        e.breathTimer = Math.max(0, (e.breathTimer ?? 0) - dt);
        e.breathHitCd = Math.max(0, (e.breathHitCd ?? 0) - dt);
        e.breathAngle = turnAngleToward(e.breathAngle ?? Math.atan2(dy, dx), Math.atan2(dy, dx), 0.78 * dt);
        desiredFacing = e.breathAngle;
        const pDist = dist(host.player, e);
        const pAng = Math.atan2(host.player.y - e.y, host.player.x - e.x);
        if (
          (e.breathHitCd ?? 0) <= 0 &&
          host.invulnTimer <= 0 &&
          host.dashTimer <= 0 &&
          host.chargeDashTimer <= 0 &&
          pDist < 134 &&
          Math.abs(normalizeAngleDiff(pAng, e.breathAngle)) <= 0.38
        ) {
          e.breathHitCd = 0.45;
          host.damagePlayerHeart();
        }
        if (Math.random() < 0.35 && host.enemyProjectiles.length < CAPS.ENEMY_PROJECTILES) {
          const sp = e.breathAngle + (Math.random() - 0.5) * 0.22;
          host.enemyProjectiles.push({
            x: e.x + Math.cos(sp) * 26,
            y: e.y + Math.sin(sp) * 26,
            vx: Math.cos(sp) * 265,
            vy: Math.sin(sp) * 265,
            radius: 7,
            color: '#ff9f1c',
            life: 1.4,
            fromBoss: true,
          });
        }
      }

      e.skillTimer -= dt;
      if (e.skillTimer <= 0) {
        e.skillTimer = 4.4;
        if (host.stage.pillars.length > 0 && Math.random() < 0.5) {
          triggerYetiPineconeSlam(host, e);
        } else {
          const count = host.wave >= 5 ? 10 : 8;
          const spin = e.animPhase * 0.35;
          for (let i = 0; i < count; i++) {
            if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
            const a = spin + (i / count) * Math.PI * 2;
            host.enemyProjectiles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * 225,
              vy: Math.sin(a) * 225,
              radius: 8,
              color: '#caf0f8',
              life: 2.4,
              fromBoss: true,
            });
          }
        }
      }
    } else if (e.kind === 'tailor_spider') {
      // 小 Boss ①: 永冬裁缝蛛王 — 半血狂暴 + 「双剪十字架招」 + 可弹反【寒丝锚球】+ X封桥丝 + 钩墩跃迁！
      if (!e.enragedPhase && e.hp < e.maxHp * 0.5) {
        e.enragedPhase = true;
        sound.playBossEnrage();
        addPopup(host, e.x, e.y - 44, '裁缝蛛王狂暴 · 极寒双剪连突', '#ff4d6d', 1.24);
      }
      if ((e.duelCooldown ?? 0) <= 0 && (!e.duelStance || e.duelStance === 'none') && !e.hookTarget) {
        e.duelCooldown = e.enragedPhase ? 4.4 : 5.4;
        if (Math.random() < 0.52) {
          e.duelStance = 'guard_counter';
          e.duelStanceTimer = 2.3;
          e.duelFacingLock = Math.atan2(dy, dx);
          sound.playFrostShrinkTick();
          addPopup(host, e.x, e.y - 42, '双剪架招 · 绕背!', '#ff758f', 1.06);
        } else if (host.enemyProjectiles.length < CAPS.ENEMY_PROJECTILES) {
          const sa = Math.atan2(dy, dx);
          host.enemyProjectiles.push({
            x: e.x + Math.cos(sa) * 34,
            y: e.y + Math.sin(sa) * 34,
            vx: Math.cos(sa) * 265,
            vy: Math.sin(sa) * 265,
            radius: 17,
            color: '#ff5d8f',
            life: 3.3,
            fromBoss: true,
            deflectable: true,
            ownerId: e.id,
            deflectDamage: 295,
            deflectLabel: '反缚蛛王 · 破甲！',
            visualKind: 'orb',
          });
          sound.playDash();
          addPopup(host, e.x, e.y - 42, '寒丝球 · 弹反!', '#ffd166', 1.06);
        }
      }

      if (e.hookTarget) {
        const htx = e.hookTarget.x - e.x;
        const hty = e.hookTarget.y - e.y;
        const hd = Math.hypot(htx, hty) || 1;
        desiredFacing = Math.atan2(hty, htx);
        e.x += (htx / hd) * 390 * actDt;
        e.y += (hty / hd) * 390 * actDt;
        if (hd < 44) {
          e.hookTarget = null;
          e.chargeTimer = 1.6;
        }
      } else if (e.duelStance === 'guard_counter') {
        desiredFacing = e.duelFacingLock ?? Math.atan2(dy, dx);
        e.x += (dx / d) * e.speed * 0.25 * actDt;
        e.y += (dy / d) * e.speed * 0.25 * actDt;
      } else {
        e.skillTimer -= dt;
        if (e.skillTimer <= 0) {
          e.skillTimer = 4.8;
          if (e.hp < e.maxHp * 0.6 && host.stage.pillars.length > 0 && Math.random() < 0.45) {
            const pier = host.stage.pillars[Math.floor(Math.random() * host.stage.pillars.length)];
            e.hookTarget = { x: pier.x + (e.x < pier.x ? 95 : -95), y: pier.y };
            addPopup(host, e.x, e.y - 34, '钩墩跃迁!', '#90e0ef', 1.02);
          } else if (host.stage.id === 'clocktower_bridge' && Math.random() < 0.55) {
            triggerSpiderCrossBridgeWeb(host, e, baseTarget);
          } else {
            const perpX = -dy / d;
            const perpY = dx / d;
            const wallLen = 152;
            const midX = (e.x + baseTarget.x) * 0.5;
            const midY = (e.y + baseTarget.y) * 0.5;
            if (host.iceSilkWalls.length >= 3) host.iceSilkWalls.shift();
            host.iceSilkWalls.push({
              id: host.nextEntityId++,
              x1: midX - perpX * wallLen,
              y1: midY - perpY * wallLen,
              x2: midX + perpX * wallLen,
              y2: midY + perpY * wallLen,
              life: 7.0,
              maxLife: 7.0,
            });
            addPopup(host, midX, midY - 18, '蛛王织出实体寒丝墙！', '#90e0ef', 1.08);
          }
        }

        e.chargeTimer -= dt;
        if (e.chargeTimer <= -0.54) e.chargeTimer = 3.2;
        else if (e.chargeTimer <= 0) {
          desiredFacing = Math.atan2(e.chargeDirY, e.chargeDirX);
          e.x += e.chargeDirX * 340 * dt;
          e.y += e.chargeDirY * 340 * dt;
        } else if (e.chargeTimer < 0.92) {
          e.chargeDirX = dx / d;
          e.chargeDirY = dy / d;
          desiredFacing = Math.atan2(e.chargeDirY, e.chargeDirX);
        } else {
          e.x += (dx / d) * e.speed * dt + e.vx * dt;
          e.y += (dy / d) * e.speed * dt + e.vy * dt;
        }
      }
    } else if (e.kind === 'scissor_crab') {
      e.chargeTimer -= dt;
      if (e.chargeTimer <= -0.48) e.chargeTimer = 2.8;
      else if (e.chargeTimer <= 0) {
        desiredFacing = Math.atan2(e.chargeDirY, e.chargeDirX);
        e.x += e.chargeDirX * 325 * dt;
        e.y += e.chargeDirY * 325 * dt;
        // 剪刀蟹高速冲锋撞上正在拉弦蓄力的绷弦红拳时打断蓄力并震退！
        if (
          host.isChargingFist &&
          host.dashTimer <= 0 &&
          host.chargeDashTimer <= 0 &&
          dist(e, host.player) < e.radius + 26
        ) {
          host.cancelDashCharge?.();
          e.chargeTimer = 2.4;
          host.player.x += e.chargeDirX * 22;
          host.player.y += e.chargeDirY * 22;
          sound.playSnapBreak(false);
          spawnParticles(host, host.player.x, host.player.y, '#ff4d6d', 10, 160, 4);
          addPopup(host, host.player.x, host.player.y - 26, '剪钳打断蓄力！', '#ff4d6d', 1.06);
        }
      } else if (e.chargeTimer < 0.9) {
        e.chargeDirX = dx / d;
        e.chargeDirY = dy / d;
        desiredFacing = Math.atan2(e.chargeDirY, e.chargeDirX);
      } else {
        e.x += (dx / d) * e.speed * dt + e.vx * dt;
        e.y += (dy / d) * e.speed * dt + e.vy * dt;
      }
    } else if (e.kind === 'slime') {
      // 史莱姆：蓄力压缩 → 弹性跃起扑击节奏（告别匀速平移！）
      const hopCycle = Math.sin(e.animPhase);
      const burstMult = hopCycle > 0 ? 1.48 : 0.48;
      e.x += (dx / d) * e.speed * burstMult * dt + e.vx * dt;
      e.y += (dy / d) * e.speed * burstMult * dt + e.vy * dt;
    } else {
      // wisp / split_snowball / mini_snowball
      e.x += (dx / d) * e.speed * dt + e.vx * dt;
      e.y += (dy / d) * e.speed * dt + e.vy * dt;
    }

    // 平滑转向面向目标 + 行走步态相位与雪雾脚印粒子！
    const turnRate = e.isMiniBoss ? 6.5 : 9.2;
    e.facingAngle = turnAngleToward(e.facingAngle, desiredFacing, turnRate * dt);
    const movedDist = Math.hypot(e.x - prevX, e.y - prevY);
    const animStep = Math.max(2.4 * dt, (movedDist / Math.max(12, e.radius)) * 1.15);
    e.animPhase += animStep;

    e.stepDustTimer -= dt;
    if (e.stepDustTimer <= 0 && movedDist > 0.35 && e.kind !== 'wisp' && e.kind !== 'icicle_caster') {
      e.stepDustTimer = e.isMiniBoss ? 0.2 : 0.34;
      spawnParticles(
        host,
        e.x - Math.cos(e.facingAngle) * (e.radius * 0.45),
        e.y + e.radius * 0.55,
        e.kind === 'fire_eater_yeti' && (e.breathTimer ?? 0) > 0 ? '#ff9f1c' : '#e8f6ff',
        e.isMiniBoss ? 2 : 1,
        e.isMiniBoss ? 68 : 36,
        e.isMiniBoss ? 4.8 : 2.8
      );
      if (e.kind === 'fire_eater_yeti' || e.kind === 'avalanche_warden') {
        if (host.particles.length < CAPS.PARTICLES) {
          host.particles.push({
            x: e.x,
            y: e.y + e.radius * 0.52,
            vx: 0,
            vy: 0,
            size: 10,
            color: 'rgba(202, 240, 248, 0.72)',
            life: 0.28,
            maxLife: 0.28,
            shape: 'ring',
          });
        }
      }
    }

    // 裂湖寒螭 + 雪灵/冰刃滑行者/拟态机兵 UNIT-089 记录动态尾迹，实现流动蜿蜒质感！
    if (
      e.kind === 'abyssal_ice_eel' ||
      e.kind === 'wisp' ||
      e.kind === 'ice_skater_wraith' ||
      e.kind === 'mirror_husk'
    ) {
      if (!e.tailTrail) e.tailTrail = [];
      const minStep = e.kind === 'abyssal_ice_eel' ? 13 : 9;
      const maxLen = e.kind === 'abyssal_ice_eel' ? 8 : 5;
      const lastSeg = e.tailTrail[0];
      if (!lastSeg || dist(lastSeg, e) >= minStep) {
        e.tailTrail.unshift({ x: e.x, y: e.y });
        if (e.tailTrail.length > maxLen) e.tailTrail.pop();
      }
    }

    // v5.0 敌我双向地形物理：
    // 1) 冰湖动态旋转风带 & 绝岭白化暴风雪同步推动地面敌人！
    if (e.kind !== 'abyssal_ice_eel' || !e.submerged) {
      const wind = sampleWindVectorAt(host, e);
      const windPush = e.isMiniBoss ? 48 : 88;
      e.x += wind.x * windPush * dt;
      e.y += wind.y * windPush * dt;
      // 绝岭白化暴风雪期间敌群提速狂暴！
      if (host.hazards.blizzard.intensity > 0.35) {
        e.x += (dx / d) * e.speed * 0.22 * host.hazards.blizzard.intensity * dt;
        e.y += (dy / d) * e.speed * 0.22 * host.hazards.blizzard.intensity * dt;
      }
    }
    // 2) 松林灌木加速潜行
    for (const bush of host.hazards.bushes) {
      if (bush.burnTimer <= 0 && dist(e, bush) < bush.radius) {
        e.x += (dx / d) * e.speed * 0.28 * dt;
        e.y += (dy / d) * e.speed * 0.28 * dt;
      }
    }

    // 3) 古桥护栏缺口坠桥检测（轰怪出缺口坠桥绝杀！）
    if (checkEnemyBridgeFall(host, e)) {
      continue;
    }

    e.vx = Number.isFinite(e.vx) ? Math.max(-900, Math.min(900, e.vx * (e.kind === 'ice_skater_wraith' ? 0.96 : 0.88))) : 0;
    e.vy = Number.isFinite(e.vy) ? Math.max(-900, Math.min(900, e.vy * (e.kind === 'ice_skater_wraith' ? 0.96 : 0.88))) : 0;
    const bounds = getStageBounds(host.stage);
    e.x = Number.isFinite(e.x) ? Math.max(bounds.minX + 3, Math.min(bounds.maxX - 3, e.x)) : 640;
    e.y = Number.isFinite(e.y) ? Math.max(bounds.minY + 2, Math.min(bounds.maxY - 2, e.y)) : 360;
    const hitPillarIdx =
      e.kind === 'wisp' || e.kind === 'lantern_moth'
        ? -1
        : resolvePillarCollisions(e, e.radius, host.stage);

    // 4) 撞柱震雪：重犀自己冲撞灯柱、或任意敌人被大力轰撞到灯柱 → 积雪砸落眩晕破甲！
    if (hitPillarIdx >= 0) {
      const isRhinoCharging = e.kind === 'frost_rhino' && e.chargeTimer <= 0 && e.chargeTimer > -0.45;
      const knockedHard = Math.hypot(e.vx, e.vy) > 155;
      if (isRhinoCharging || knockedHard) {
        if (isRhinoCharging) e.chargeTimer = 3.4;
        triggerPillarSnowCrash(host, hitPillarIdx, e);
      }
    }

    if (host.phase === 'finale_p1' && dist(e, host.herPos) < e.radius + 24) {
      host.herWarmth = Math.max(15, host.herWarmth - 15 * dt);
    }

    // 极速滑梭改件：轻跃冲刺穿怪叠 1/2/3 层电弧与底伤，棱彩穿怪直接劈雷并碎冰丝墙！
    const swiftRank = host.getRelicRank('swift_shuttle');
    if (
      host.dashTimer > 0 &&
      swiftRank > 0 &&
      e.grazeCd <= 0 &&
      dist(e, host.player) < e.radius + 22
    ) {
      e.grazeCd = 0.45;
      host.grazeBonusChips += swiftRank >= 3 ? 24 : swiftRank === 2 ? 20 : 12;
      addSparkStacks(host, e, swiftRank >= 3 ? 3 : swiftRank === 2 ? 2 : 1, 52);
      spawnParticles(host, e.x, e.y, '#00f5d4', 5, 130, 3.5);
    }

    // 蓄力破阵冲锋碰撞
    if (host.chargeDashTimer > 0 && dist(e, host.player) < e.radius + 28) {
      if (!host.chargeRamHitIds.has(e.id)) {
        host.chargeRamHitIds.add(e.id);
        const ramDmg = Math.round(
          (host.weapon === 'taut_fist' ? 38 : 26) + host.chargeDashPower * 38
        );
        if (hasPainter) e.paintMarked = true;
        if (hasGrandpa) applyBossSafeFreeze(e, 1.3);
        if (host.relics.has('ember_thread')) applyBurn(e, 3.5, 22);
        if (host.relics.has('volt_spool')) addSparkStacks(host, e, 2, 52);
        applyDamageToEnemy(host, e, ramDmg, {
          armorPierce: 1,
          tag: 'impact',
          sourcePos: host.player,
          isHeavyDuelHit: true,
        });

        const knockMag = (310 + host.chargeDashPower * 170) * (e.isMiniBoss ? 0.28 : 1.0);
        const outX = e.x - host.player.x;
        const outY = e.y - host.player.y;
        const outLen = Math.hypot(outX, outY) || 1;
        e.vx = host.playerVel.x * knockMag * 0.65 + (outX / outLen) * knockMag * 0.55;
        e.vy = host.playerVel.y * knockMag * 0.65 + (outY / outLen) * knockMag * 0.55;
        if (e.kind === 'scissor_crab' || e.kind === 'tailor_spider') {
          e.chargeTimer = Math.max(e.chargeTimer, 2.5);
        }
        if (e.kind === 'snow_roller' && (e.snowballScale ?? 1) >= 1.2) {
          triggerSnowRollerBurst(host, e);
        }
        if (e.kind === 'pine_burrower' && e.burrowed) {
          e.burrowed = false;
          applyBossSafeStun(e, 1.5, false);
          e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.2);
          addPopup(host, e.x, e.y - 24, '撞出潜雪貂！易伤！', '#ffd166', 1.0);
        }
        if (e.kind === 'tailor_spider' && e.hookTarget) {
          e.hookTarget = null;
          applyBossSafeStun(e, 3.2, true);
          e.duelStance = 'staggered';
          e.duelStanceTimer = 3.2;
          e.vulnerableTimer = Math.max(e.vulnerableTimer, 4.0);
          addPopup(host, e.x, e.y - 32, '冲锋斩断钩丝 · 蛛王破防！', '#ffd166', 1.22);
        }
        host.grazeBonusChips += 6;
        sound.playChargeImpact();
        spawnParticles(host, e.x, e.y, '#ffd166', 8, 170, 4);
        addPopup(host, e.x, e.y - 16, `破阵冲撞 -${ramDmg}`, '#ffd166', 0.95);
      }
      continue;
    }

    // 主角受伤判定（潜冰巨鳗与翻壳冰镜龟不碰伤主角；彻底移除隐形 ghostSpeedTimer 吞伤！）
    if (
      !e.submerged &&
      (e.flippedTimer ?? 0) <= 0 &&
      host.invulnTimer <= 0 &&
      host.dashTimer <= 0 &&
      host.chargeDashTimer <= 0 &&
      dist(e, host.player) < e.radius + 13
    ) {
      host.damagePlayerHeart();
    }

    // 碰线博弈（织环围巾专属：强化软墙围牧 + 余烬/电弧擦线 + 剪刀蟹博弈）
    if (host.usesScarf && host.yarnBrokenTimer <= 0 && host.trail.length > 5) {
      const shepherdSlow = host.relics.has('shepherd_cord') ? 0.74 : 0.52;
      const midPt = host.trail[Math.floor(host.trail.length * 0.5)];
      for (let i = 0; i < host.trail.length - 4; i += 2) {
        if (distToSegment(e, host.trail[i], host.trail[i + 1]) < e.radius + 7) {
          // 红线压过钻雪雪貂潜行雪脊直接震飞出土！
          if (e.kind === 'pine_burrower' && e.burrowed) {
            e.burrowed = false;
            e.burrowTimer = 4.2;
            e.stunTimer = 1.4;
            e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.2);
            addPopup(host, e.x, e.y - 24, '红线震出雪貂！易伤！', '#ffd166', 1.0);
          }
          // 织环【软墙围牧】：普通小怪碰红线受显著阻力并向红线弧内侧轻拉，防止合口前溜走！
          if (!e.isMiniBoss && e.kind !== 'scissor_crab' && !e.submerged && !e.burrowed) {
            e.x -= (dx / d) * e.speed * shepherdSlow * dt;
            e.y -= (dy / d) * e.speed * shepherdSlow * dt;
            const inX = (midPt.x + host.player.x) * 0.5 - e.x;
            const inY = (midPt.y + host.player.y) * 0.5 - e.y;
            const inD = Math.hypot(inX, inY) || 1;
            e.x += (inX / inD) * e.speed * (host.relics.has('shepherd_cord') ? 0.34 : 0.2) * dt;
            e.y += (inY / inD) * e.speed * (host.relics.has('shepherd_cord') ? 0.34 : 0.2) * dt;
          }
          if (hasSculptor) {
            e.x -= (dx / d) * e.speed * 0.45 * dt;
            e.y -= (dy / d) * e.speed * 0.45 * dt;
            if (hasSculptorWatchSoulmate) {
              e.frozenTimer = Math.max(e.frozenTimer, 0.9);
            }
            e.hp -= 16 * dt;
            if (e.hp <= 0) {
              emitKillThreadGrowth(host, e);
              break;
            }
          }
          if (host.relics.has('ember_thread')) {
            applyBurn(e, 3.6, 22);
          }

          const isCutterCharging =
            (e.kind === 'scissor_crab' || e.kind === 'tailor_spider') &&
            e.chargeTimer <= 0.12 &&
            host.chargeDashTimer <= 0;

          if (isCutterCharging) {
            if (hasForester) {
              applyDamageToEnemy(host, e, 95, { armorPierce: 1, tag: 'impact' });
              e.vx = -(dx / d) * 320;
              e.vy = -(dy / d) * 320;
              e.chargeTimer = 2.8;
              addPopup(host, e.x, e.y - 16, '荆棘崩刃 -95', '#90be6d', 1.0);
            } else if (host.yarnCutImmunityTimer > 0) {
              e.vx = -(dx / d) * 280;
              e.vy = -(dy / d) * 280;
              e.chargeTimer = 2.7;
              sound.playGraze();
              addPopup(host, e.x, e.y - 18, '金丝免剪弹开', '#ffd166', 0.96);
            } else {
              host.handleYarnSnapped(e);
            }
          } else if (e.grazeCd <= 0) {
            e.grazeCd = 0.45;
            host.grazeBonusChips += 5;
            if (host.relics.has('volt_spool')) {
              addSparkStacks(host, e, 1, 52);
            }
            spawnParticles(
              host,
              e.x,
              e.y,
              host.relics.has('ember_thread') ? '#ff6b35' : '#ffb703',
              3,
              85,
              3
            );
          }
          // 单帧每只怪仅结算 1 次红线接触，杜绝多段叠加瞬移与重复触发死亡连锁！
          break;
        }
      }
    }
  }
  host.enemies = host.enemies.filter((e) => e.hp > 0);
}
