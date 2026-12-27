import { sound } from '../audio/soundEngine';
import { FROZEN_LAKE_WIND_MODES, getStageBounds } from '../data/stages';
import { dist, distToSegment, pointInPolygon } from '../math/loopGeometry';
import { spawnImpactLines, spawnStyledParticles } from '../render/vfxRenderer';
import {
  Enemy,
  StageDef,
  StageHazardState,
  StageLanternState,
  StageWindZone,
  Vec2,
} from '../types';
import {
  CAPS,
  LoopWorldContext,
  addPopup,
  addSparkStacks,
  applyBurn,
  applyDamageToEnemy,
  emitKillThreadGrowth,
  pushShockwave,
  spawnParticles,
} from './loopResolver';

export interface StageHazardHost extends LoopWorldContext {
  phase: string;
  wave: number;
  waveTimer: number;
  waveDuration: number;
  overtimeBossLock: boolean;
  getStageClearRatio?: () => number;
  stagePortal?: { active: boolean };
  herPos: Vec2;
  herWarmth: number;
  bossMaxHp: number;
  invulnTimer: number;
  dashTimer: number;
  chargeDashTimer: number;
  ghostSpeedTimer: number;
  iceSilkSlowTimer: number;
  trail: Vec2[];
  usesScarf: boolean;
  hazards: StageHazardState;
  damagePlayerHeart: () => void;
}

export function createInitialHazardState(stage: StageDef, nextId: () => number): StageHazardState {
  const lanterns: StageLanternState[] = [];
  for (let i = 0; i < stage.pillars.length; i++) {
    const p = stage.pillars[i];
    if (p.kind === 'lantern_post' || p.kind === 'heat_beacon') {
      lanterns.push({
        pillarIndex: i,
        x: p.x,
        y: p.y,
        radius: p.radius,
        // 第 5 夜绝岭开场先亮 1 座主塔引导玩家认知
        litTimer: p.kind === 'heat_beacon' && i === 0 ? 16 : 0,
        maxLit: p.kind === 'heat_beacon' ? 16 : 13,
        kind: p.kind,
        snowDropCd: 0,
      });
    }
  }

  const starLenses =
    stage.id === 'observatory'
      ? [
          { id: nextId(), x: 640, y: 304, radius: 30, lit: false, litFlash: 0 },
          { id: nextId(), x: 455, y: 472, radius: 30, lit: false, litFlash: 0 },
          { id: nextId(), x: 825, y: 472, radius: 30, lit: false, litFlash: 0 },
        ]
      : [];

  return {
    carryEmberTimer: 0,
    overchargeWarmTimer: 0,
    gearHasteTimer: 0,
    windPhaseIndex: 0,
    windSwitchTimer: 16,
    activeWindZones:
      stage.id === 'frozen_lake' ? [...FROZEN_LAKE_WIND_MODES[0]] : [...stage.windZones],
    villageDimActive: false,
    villageDimTriggered: false,
    hearthBeacon: stage.hasHearthBeacon
      ? { x: 640, y: 355, radius: 22, litTimer: 0, maxLit: 12, pulseCd: 0 }
      : null,
    snowdrifts: (stage.snowdriftCoords ?? []).map((pt) => ({
      id: nextId(),
      x: pt.x,
      y: pt.y,
      radius: 44,
      cooldown: 0,
      maxCooldown: 6.2,
    })),
    lanterns,
    bushes: (stage.bushCoords ?? []).map((pt) => ({
      id: nextId(),
      x: pt.x,
      y: pt.y,
      radius: 48,
      burnTimer: 0,
    })),
    thinIceZones: (stage.thinIceCoords ?? []).map((z) => ({
      id: nextId(),
      x: z.x,
      y: z.y,
      radius: z.radius,
      crackProgress: 0,
      collapsedTimer: 0,
      maxCollapsed: 5.0,
      regrowTimer: 0,
    })),
    pendulum: {
      active: Boolean(stage.hasPendulum),
      cooldown: 6.8,
      telegraphTimer: 0,
      sweepTimer: 0,
      sweepDir: 1,
      centerX: 640,
      halfWidth: 96,
      hitIds: new Set<number>(),
      hitPlayer: false,
      midnightMode: false,
    },
    avalancheLedges: (stage.avalancheLedges ?? []).map((l) => ({
      id: nextId(),
      x: l.x,
      y: l.y,
      width: l.width,
      cooldown: 0,
      maxCooldown: 14,
    })),
    avalancheWaves: [],
    blizzard: {
      cycleTimer: stage.hasBlizzardCycle ? 12.5 : 999,
      activeTimer: 0,
      maxActive: 5.5,
      windX: 0.86,
      windY: 0.51,
      intensity: 0,
    },
    delayedBombs: [],
    frostPatches: [],
    starLenses,
    starBeamTimer: 0,
    meteorBlocks: [],
    meteorSpawnTimer: 6.5,
    wave1EliteSpawned: false,
  };
}

/** 计算给定点所受的当前风带矢量（敌我统一，支持冰湖动态风带 + 绝岭白化暴风雪！） */
export function sampleWindVectorAt(host: StageHazardHost, pos: Vec2): Vec2 {
  let wx = 0;
  let wy = 0;
  for (const wz of host.hazards.activeWindZones) {
    if (pos.x >= wz.x && pos.x <= wz.x + wz.w && pos.y >= wz.y && pos.y <= wz.y + wz.h) {
      wx += wz.fx;
      wy += wz.fy;
    }
  }
  if (host.hazards.blizzard.intensity > 0.08) {
    wx += host.hazards.blizzard.windX * host.hazards.blizzard.intensity * 1.15;
    wy += host.hazards.blizzard.windY * host.hazards.blizzard.intensity * 1.15;
  }
  return { x: wx, y: wy };
}

/** 获取当前已点亮的松林灯柱之间形成的暖金灯索线段 */
export function getActiveLanternChains(hazards: StageHazardState): Array<[StageLanternState, StageLanternState]> {
  const lit = hazards.lanterns.filter((l) => l.kind === 'lantern_post' && l.litTimer > 0);
  if (lit.length < 2) return [];
  const pairs: Array<[StageLanternState, StageLanternState]> = [];
  for (let i = 0; i < lit.length; i++) {
    for (let j = i + 1; j < lit.length; j++) {
      // 避免过长对角线喧宾夺主，仅连横竖相邻与短距链（<= 560px）
      if (dist(lit[i], lit[j]) <= 565) {
        pairs.push([lit[i], lit[j]]);
      }
    }
  }
  // 若玩家正好点了两根对角柱，也允许连起 1 条对角火索给予回报
  if (pairs.length === 0 && lit.length >= 2) {
    pairs.push([lit[0], lit[1]]);
  }
  return pairs;
}

/** 玩家当前是否处于绝岭白化暴风雪的暖光庇护中（亮信标塔或全彩暖圈内） */
export function isPlayerWarmSheltered(host: StageHazardHost): boolean {
  for (const l of host.hazards.lanterns) {
    if (l.litTimer > 0 && dist(host.player, l) < 168) return true;
  }
  for (const z of host.paintedZones) {
    if (z.alpha > 0.14 && dist(host.player, z.centroid) < 145) return true;
  }
  for (const c of host.campfires) {
    if (!c.extinguished && c.usesLeft > 0 && dist(host.player, c) < 145) return true;
  }
  return false;
}

/**
 * 撞柱震雪：当敌人（尤其是霜壳重犀）撞上松林灯柱时触发积雪砸落，范围眩晕 + 破冰甲！
 */
export function triggerPillarSnowCrash(
  host: StageHazardHost,
  pillarIndex: number,
  impactEnemy: Enemy
): boolean {
  const lantern = host.hazards.lanterns.find((l) => l.pillarIndex === pillarIndex);
  if (!lantern || lantern.snowDropCd > 0) return false;
  lantern.snowDropCd = 3.2;

  sound.playChargeImpact();
  host.shakeMag = Math.max(host.shakeMag, 6.5);
  pushShockwave(host, {
    x: lantern.x,
    y: lantern.y,
    radius: 18,
    maxRadius: 122,
    color: '#caf0f8',
    life: 0.36,
    maxLife: 0.36,
  });
  spawnParticles(host, lantern.x, lantern.y, '#e8f6ff', 16, 185, 5);

  const isRhino = impactEnemy.kind === 'frost_rhino';
  for (const foe of host.enemies) {
    if (foe.hp <= 0) continue;
    if (dist(foe, lantern) < 122) {
      foe.stunTimer = Math.max(foe.stunTimer ?? 0, foe.id === impactEnemy.id && isRhino ? 2.2 : 1.25);
      foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 2.6);
      applyDamageToEnemy(host, foe, foe.id === impactEnemy.id && isRhino ? 85 : 46, {
        armorPierce: 1,
        tag: 'impact',
      });
    }
  }
  addPopup(
    host,
    lantern.x,
    lantern.y - 34,
    isRhino ? '重犀撞柱 · 震雪碎甲！' : '撞柱震雪！眩晕破甲',
    '#ffd166',
    1.18
  );
  return true;
}

/**
 * 坠桥绝杀检测：第 4 夜古桥敌人被轰击推入上下护栏破损缺口时，直接坠落深渊秒杀或撞链重创！
 */
export function checkEnemyBridgeFall(host: StageHazardHost, e: Enemy): boolean {
  const gaps = host.stage.bridgeGaps;
  if (!gaps || gaps.length === 0 || e.hp <= 0) return false;
  const b = getStageBounds(host.stage);
  const knockSpeed = Math.hypot(e.vx, e.vy);
  // 需具备一定外推力或贴紧缺口边缘
  const nearTop = e.y <= b.minY + 12 && (e.vy < -55 || knockSpeed > 130);
  const nearBottom = e.y >= b.maxY - 12 && (e.vy > 55 || knockSpeed > 130);
  if (!nearTop && !nearBottom) return false;

  const edge = nearTop ? 'top' : 'bottom';
  const gap = gaps.find((g) => g.edge === edge && Math.abs(e.x - g.x) <= g.width * 0.52);
  if (!gap) return false;

  if (e.isMiniBoss || e.isStageElite) {
    // 精英/Boss 撞铜链反弹回桥，扣 25% 血 + 破 1 层甲 + 眩晕！
    const fallDmg = Math.round(e.maxHp * 0.22);
    e.vy = edge === 'top' ? 220 : -220;
    e.y = edge === 'top' ? b.minY + 26 : b.maxY - 26;
    e.stunTimer = Math.max(e.stunTimer ?? 0, 1.5);
    applyDamageToEnemy(host, e, fallDmg, { armorPierce: 1, bypassArmor: true, tag: 'impact' });
    sound.playChargeImpact();
    host.shakeMag = Math.max(host.shakeMag, 7);
    addPopup(host, e.x, e.y - 24, `撞断桥链 -${fallDmg}！`, '#ffd166', 1.18);
    return false;
  }

  // 普通怪直接坠入桥底寒渊秒杀！
  const fallX = e.x;
  const fallY = edge === 'top' ? b.minY - 14 : b.maxY + 14;
  e.hp = 0;
  emitKillThreadGrowth(host, e);
  sound.playChargeImpact();
  spawnParticles(host, fallX, fallY, '#90e0ef', 14, 165, 4.5);
  addPopup(host, fallX, fallY, '坠桥绝杀！', '#ffd166', 1.22);
  return true;
}

/**
 * 统一双向地形反利用触发器：
 * 无论是【红线闭合环】、【铁拳燃芯重砸】还是【蓄力破阵冲锋】，全部调用此函数激活各关舞台机关！
 */
export function triggerTerrainAt(
  host: StageHazardHost,
  opts: {
    polygon?: Vec2[];
    center: Vec2;
    radius: number;
    knockbackDir?: Vec2;
    isFire?: boolean;
    isBurst?: boolean;
    isDash?: boolean;
  }
): { litLanternCount: number; collapsedIceCount: number; snowWaveCount: number; avalancheCount: number } {
  const { polygon, center, radius, isFire, isBurst, isDash } = opts;
  const hz = host.hazards;
  const hitsTarget = (pt: Vec2, extraR = 0): boolean => {
    if (polygon && polygon.length >= 3 && pointInPolygon(pt, polygon)) return true;
    return dist(pt, center) <= radius + extraR;
  };

  let litLanternCount = 0;
  let collapsedIceCount = 0;
  let snowWaveCount = 0;
  let avalancheCount = 0;

  // 1. 雪镇：点亮镇心暖灯塔（带火种或本次带火/爆破）
  if (hz.hearthBeacon && (isFire || hz.carryEmberTimer > 0) && hitsTarget(hz.hearthBeacon, 28)) {
    activateHearthBeacon(host);
  }

  // 2. 雪镇：掀飞屋檐浅雪堆 → 扇形雪浪推倒击晕敌人！
  for (const sd of hz.snowdrifts) {
    if (sd.cooldown > 0) continue;
    if (hitsTarget(sd, sd.radius * 0.7)) {
      sd.cooldown = sd.maxCooldown;
      snowWaveCount++;
      const dir = opts.knockbackDir ?? host.playerVel;
      const dlen = Math.hypot(dir.x, dir.y) || 1;
      const nx = dir.x / dlen;
      const ny = dir.y / dlen;
      sound.playDash();
      pushShockwave(host, {
        x: sd.x,
        y: sd.y,
        radius: 16,
        maxRadius: 145,
        color: '#e8f6ff',
        life: 0.34,
        maxLife: 0.34,
      });
      spawnParticles(host, sd.x, sd.y, '#ffffff', 16, 210, 5);
      for (const foe of host.enemies) {
        if (foe.hp <= 0) continue;
        if (dist(foe, sd) < 168) {
          foe.vx += nx * 290 + (foe.x - sd.x) * 1.4;
          foe.vy += ny * 290 + (foe.y - sd.y) * 1.4;
          foe.stunTimer = Math.max(foe.stunTimer ?? 0, 1.15);
          applyDamageToEnemy(host, foe, 28, { tag: 'chill' });
        }
      }
      addPopup(host, sd.x, sd.y - 26, '掀翻雪浪！击退眩晕', '#caf0f8', 1.04);
    }
  }

  // 3. 松林 / 绝岭：点亮雪松灯柱 / 暖能信标塔！
  for (const l of hz.lanterns) {
    if ((isBurst || isFire || hz.carryEmberTimer > 0) && hitsTarget(l, l.radius + 32)) {
      const wasOff = l.litTimer <= 0;
      l.litTimer = l.maxLit;
      litLanternCount++;
      if (wasOff) {
        sound.playFireBurst();
        spawnParticles(host, l.x, l.y, '#ffd166', 14, 165, 4.5);
        const litCount = hz.lanterns.filter((x) => x.litTimer > 0).length;
        addPopup(
          host,
          l.x,
          l.y - 34,
          l.kind === 'heat_beacon'
            ? `暖能信标塔点亮 (${litCount}/${hz.lanterns.length})`
            : litCount >= 2
            ? '灯柱连线 · 暖金火索展开！'
            : '雪松灯柱点亮！',
          '#ffd166',
          1.08
        );
      }
    }
  }

  // 4. 松林：火环点燃灌木丛 → 5.5s 燃烧荆棘区
  if (isFire) {
    for (const b of hz.bushes) {
      if (hitsTarget(b, b.radius * 0.7)) {
        b.burnTimer = 5.5;
        spawnParticles(host, b.x, b.y, '#ff9f1c', 12, 140, 4.5);
      }
    }
  }

  // 5. 冰湖：主动炸塌薄冰区 → 极寒冰窟（坑杀小怪 / 湿身破甲精英 / 掀翻冰镜龟！）
  if (isBurst || isDash) {
    for (const tz of hz.thinIceZones) {
      if (tz.collapsedTimer > 0) continue;
      if (hitsTarget(tz, tz.radius * 0.65)) {
        collapseThinIce(host, tz);
        collapsedIceCount++;
      }
    }
  }

  // 6. 绝岭：爆圈/重砸顶部山壁悬雪岩檐 → 手动触发宽幅定向雪崩！
  if (isBurst) {
    for (const ledge of hz.avalancheLedges) {
      if (ledge.cooldown > 0) continue;
      if (
        Math.abs(center.x - ledge.x) <= ledge.width * 0.6 + radius * 0.5 &&
        center.y <= ledge.y + 115 + radius * 0.5
      ) {
        ledge.cooldown = ledge.maxCooldown;
        avalancheCount++;
        if (hz.avalancheWaves.length >= 8) hz.avalancheWaves.shift();
        hz.avalancheWaves.push({
          id: host.nextEntityId++,
          x: ledge.x,
          y: ledge.y + 24,
          width: ledge.width + 24,
          speed: 375,
          life: 1.55,
          hitIds: new Set<number>(),
        });
        sound.playFireBurst();
        host.shakeMag = Math.max(host.shakeMag, 8.5);
        addPopup(host, ledge.x, ledge.y + 42, '触发定向雪崩！横扫山坡！', '#caf0f8', 1.24);
      }
    }
  }

  // 7. 震飞潜雪钻雪雪貂 & 震碎冰刃寒痕 & 炸毁天文台陨冰回砸 Boss
  for (const foe of host.enemies) {
    if (foe.hp <= 0) continue;
    if (foe.kind === 'pine_burrower' && foe.burrowed && hitsTarget(foe, 32)) {
      foe.burrowed = false;
      foe.burrowTimer = 4.2;
      foe.stunTimer = 1.4;
      foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 3.2);
      spawnParticles(host, foe.x, foe.y, '#e8f6ff', 12, 160, 4.5);
      addPopup(host, foe.x, foe.y - 24, '震出雪貂！易伤！', '#ffd166', 1.0);
    }
  }

  if (isFire) {
    hz.frostPatches = hz.frostPatches.filter(
      (fp) => fp.kind !== 'skate_frost' || !hitsTarget(fp, fp.radius + 16)
    );
  }

  // 8. 天文台 P1：圈爆陨冰掩体 → 暖星回砸永冬圣像（可破 1 层永冬冰甲！）
  if (isBurst && host.phase === 'finale_p1') {
    for (const mb of hz.meteorBlocks) {
      if (mb.life > 0 && hitsTarget(mb, mb.radius + 16)) {
        mb.life = 0;
        const bossDmg = host.damageFinaleBoss
          ? host.damageFinaleBoss(165, { armorPierce: 1, sourceLabel: 'meteor' })
          : 145;
        if (!host.damageFinaleBoss) {
          host.bossHp = Math.max(0, host.bossHp - bossDmg);
        }
        sound.playChargeImpact();
        pushShockwave(host, {
          x: mb.x,
          y: mb.y,
          radius: 16,
          maxRadius: 145,
          color: '#ffd166',
          life: 0.36,
          maxLife: 0.36,
        });
        spawnStyledParticles(host.particles, CAPS.PARTICLES, mb.x, mb.y, {
          color: '#ffd166',
          coreColor: '#ffffff',
          count: 14,
          speed: 230,
          size: 5.8,
          shape: 'shard',
        });
        if (host.impactLines) {
          spawnImpactLines(host.impactLines, mb.x, mb.y, '#ffd166', 8, 16, 56);
        }
        host.projectiles.push({
          x: mb.x,
          y: mb.y,
          vx: (640 - mb.x) * 2.4,
          vy: (110 - mb.y) * 2.4,
          radius: 11,
          damage: 65,
          color: '#ffd166',
          freezeSec: 0,
          life: 0.55,
          pierce: 3,
        });
        addPopup(host, mb.x, mb.y - 24, `震碎陨冰反砸圣像 -${bossDmg}！`, '#ffd166', 1.18);
      }
    }
  }

  // 9. 天文台 P1：过载暖能点亮星辰透镜
  if (hz.overchargeWarmTimer > 0 && host.phase === 'finale_p1') {
    for (const lens of hz.starLenses) {
      if (!lens.lit && hitsTarget(lens, lens.radius + 22)) {
        lightStarLens(host, lens);
      }
    }
  }

  return { litLanternCount, collapsedIceCount, snowWaveCount, avalancheCount };
}

export function activateHearthBeacon(host: StageHazardHost): void {
  const hb = host.hazards.hearthBeacon;
  if (!hb) return;
  const fresh = hb.litTimer <= 0;
  hb.litTimer = hb.maxLit;
  host.hazards.villageDimActive = false;
  host.hazards.carryEmberTimer = 0;
  sound.playFireBurst();
  pushShockwave(host, {
    x: hb.x,
    y: hb.y,
    radius: 20,
    maxRadius: 310,
    color: '#ffd166',
    life: 0.55,
    maxLife: 0.55,
  });
  spawnParticles(host, hb.x, hb.y, '#ff9f1c', 26, 220, 5.5);

  for (const v of host.villagers) {
    if (!v.saved && !v.frozenLost) v.warmth = Math.min(100, v.warmth + 28);
  }
  for (const foe of host.enemies) {
    if (foe.hp <= 0) continue;
    const d = dist(foe, hb);
    if (d < 310) {
      const nx = (foe.x - hb.x) / (d || 1);
      const ny = (foe.y - hb.y) / (d || 1);
      foe.vx += nx * 280;
      foe.vy += ny * 280;
      applyBurn(foe, 3.5, 22);
      if (foe.armorShells > 0) foe.armorShells--;
    }
  }
  addPopup(
    host,
    hb.x,
    hb.y - 36,
    fresh ? '镇心暖灯塔点亮！全场暖波驱寒！' : '镇心暖灯续燃！',
    '#ffd166',
    1.24
  );
}

export function collapseThinIce(
  host: StageHazardHost,
  tz: StageHazardState['thinIceZones'][number]
): void {
  tz.collapsedTimer = tz.maxCollapsed;
  tz.crackProgress = 1;
  tz.regrowTimer = 0;
  sound.playSnapBreak(false);
  host.shakeMag = Math.max(host.shakeMag, 6);
  pushShockwave(host, {
    x: tz.x,
    y: tz.y,
    radius: 18,
    maxRadius: tz.radius + 32,
    color: '#48cae4',
    life: 0.4,
    maxLife: 0.4,
  });
  spawnParticles(host, tz.x, tz.y, '#90e0ef', 22, 195, 5);

  let sunkCount = 0;
  for (const foe of host.enemies) {
    if (foe.hp <= 0) continue;
    if (dist(foe, tz) <= tz.radius + foe.radius * 0.45) {
      if (foe.kind === 'glacier_turtle') {
        foe.flippedTimer = Math.max(foe.flippedTimer ?? 0, 4.4);
        foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 4.4);
        foe.soakedTimer = 5.5;
        applyDamageToEnemy(host, foe, 55, { armorPierce: 1, tag: 'chill' });
        addPopup(host, foe.x, foe.y - 24, '掀翻冰镜龟！腹部暴露！', '#ffd166', 1.12);
      } else if (foe.isMiniBoss || foe.isStageElite || foe.kind === 'frost_rhino') {
        foe.soakedTimer = 6.0;
        foe.stunTimer = Math.max(foe.stunTimer ?? 0, 1.35);
        applyDamageToEnemy(host, foe, 80, { armorPierce: 1, tag: 'chill' });
        addPopup(host, foe.x, foe.y - 24, '坠冰湿身！破甲易超导！', '#72efdd', 1.08);
      } else {
        // 普通小怪直接坠入极寒冰窟吞噬秒杀！
        foe.hp = 0;
        emitKillThreadGrowth(host, foe);
        sunkCount++;
      }
    }
  }
  addPopup(
    host,
    tz.x,
    tz.y - 28,
    sunkCount > 0 ? `冰窟吞噬 ×${sunkCount}！` : '薄冰塌陷 · 极寒冰窟！',
    sunkCount > 0 ? '#ffd166' : '#72efdd',
    sunkCount > 0 ? 1.24 : 1.08
  );
}

function lightStarLens(host: StageHazardHost, lens: StageHazardState['starLenses'][number]): void {
  lens.lit = true;
  lens.litFlash = 1.0;
  host.hazards.overchargeWarmTimer = 0;
  sound.playRescueChime();
  spawnParticles(host, lens.x, lens.y, '#ffd166', 18, 175, 5);
  const litTotal = host.hazards.starLenses.filter((x) => x.lit).length;
  addPopup(host, lens.x, lens.y - 28, `星辰透镜点亮 (${litTotal}/3)！`, '#ffd166', 1.15);

  if (litTotal >= host.hazards.starLenses.length) {
    host.hazards.starBeamTimer = 1.65;
    const rawBeamDmg = Math.round(host.bossMaxHp * 0.25);
    const beamDmg = host.damageFinaleBoss
      ? host.damageFinaleBoss(rawBeamDmg, { armorPierce: 99, bypassArmor: true, sourceLabel: 'star_lens' })
      : rawBeamDmg;
    if (!host.damageFinaleBoss) {
      host.bossHp = Math.max(0, host.bossHp - rawBeamDmg);
    }
    host.herWarmth = Math.min(100, host.herWarmth + 28);
    host.shakeMag = Math.max(host.shakeMag, 12);
    host.triggerImpactFlash?.('#ffd166', 0.24);
    sound.playFireBurst();
    pushShockwave(host, {
      x: 640,
      y: 198,
      radius: 26,
      maxRadius: 420,
      color: '#ffd166',
      life: 0.65,
      maxLife: 0.65,
    });
    spawnStyledParticles(host.particles, CAPS.PARTICLES, 640, 198, {
      color: '#ffd166',
      coreColor: '#ffffff',
      count: 24,
      speed: 310,
      size: 6.8,
      shape: 'star',
    });
    if (host.impactLines) {
      spawnImpactLines(host.impactLines, 640, 118, '#ffd166', 16, 40, 130);
    }
    for (const foe of host.enemies) {
      if (foe.hp > 0) applyDamageToEnemy(host, foe, 210, { armorPierce: 2, tag: 'burn' });
    }
    addPopup(host, 640, 175, `★ 星盘三镜聚焦 · 碎甲重创 -${beamDmg}！`, '#ffd166', 1.4);
    host.pushSystemLog(
      '[OVERRIDE] 3 枚星辰透镜完成暖光聚焦 · 永冬圣像冰甲全碎并陷入虚弱！',
      '> 把替她挡下的风雪，全部化作照向长夜的光。',
      'love'
    );
    host.onSummitLensFocusCheer?.();
    for (const l of host.hazards.starLenses) l.lit = false;
  }
}

/**
 * 每帧驱动全 6 大舞台双向地形事件、机关倒计时、敌我双向作用
 */
export function updateStageHazards(host: StageHazardHost, dt: number): void {
  const hz = host.hazards;
  if (hz.carryEmberTimer > 0) hz.carryEmberTimer = Math.max(0, hz.carryEmberTimer - dt);
  if (hz.overchargeWarmTimer > 0) hz.overchargeWarmTimer = Math.max(0, hz.overchargeWarmTimer - dt);
  if (hz.gearHasteTimer > 0) hz.gearHasteTimer = Math.max(0, hz.gearHasteTimer - dt);
  if (hz.starBeamTimer > 0) hz.starBeamTimer = Math.max(0, hz.starBeamTimer - dt);

  // ── 1. 第 1 夜雪镇：镇心暖灯塔、镇灯初暗、屋檐雪堆 ──
  if (hz.hearthBeacon) {
    const hb = hz.hearthBeacon;
    if (hb.litTimer > 0) {
      hb.litTimer = Math.max(0, hb.litTimer - dt);
      hb.pulseCd -= dt;
      if (hb.pulseCd <= 0) {
        hb.pulseCd = 2.6;
        for (const v of host.villagers) {
          if (!v.saved && !v.frozenLost) v.warmth = Math.min(100, v.warmth + 6);
        }
      }
    } else if (hz.carryEmberTimer > 0 && dist(host.player, hb) < hb.radius + 32) {
      activateHearthBeacon(host);
    }

    if (
      host.stage.id === 'village' &&
      !hz.villageDimTriggered &&
      (host.getStageClearRatio ? host.getStageClearRatio() >= 0.38 : host.waveTimer <= host.waveDuration * 0.54)
    ) {
      hz.villageDimTriggered = true;
      if (hb.litTimer <= 0) {
        hz.villageDimActive = true;
        addPopup(host, 640, 175, '镇灯初暗 · 借篝火点亮广场中央暖灯塔！', '#ffd166', 1.15);
      }
    }
  }

  for (const sd of hz.snowdrifts) {
    if (sd.cooldown > 0) {
      sd.cooldown = Math.max(0, sd.cooldown - dt);
    } else if ((host.dashTimer > 0 || host.chargeDashTimer > 0) && dist(host.player, sd) < sd.radius) {
      triggerTerrainAt(host, {
        center: host.player,
        radius: 50,
        knockbackDir: host.playerVel,
        isDash: true,
      });
    }
  }

  // ── 2. 第 2 夜松林 & 第 5 夜绝岭：灯柱/暖能信标塔 + 灯索火线 + 燃烧灌木 ──
  for (const l of hz.lanterns) {
    if (l.litTimer > 0) l.litTimer = Math.max(0, l.litTimer - dt);
    if (l.snowDropCd > 0) l.snowDropCd = Math.max(0, l.snowDropCd - dt);
    if (hz.carryEmberTimer > 0 && l.litTimer <= 0 && dist(host.player, l) < l.radius + 42) {
      l.litTimer = l.maxLit;
      sound.playFireBurst();
      spawnParticles(host, l.x, l.y, '#ffd166', 12, 150, 4.2);
      addPopup(host, l.x, l.y - 30, '携火点亮灯柱！', '#ffd166', 1.0);
    }
  }

  const lanternChains = getActiveLanternChains(hz);
  for (const [a, b] of lanternChains) {
    for (const foe of host.enemies) {
      if (foe.hp <= 0) continue;
      if (distToSegment(foe, a, b) < foe.radius + 8) {
        applyBurn(foe, 2.2, 26);
        foe.hp -= 18 * dt;
        if (foe.hp <= 0) emitKillThreadGrowth(host, foe);
      }
    }
  }

  for (const b of hz.bushes) {
    if (b.burnTimer > 0) {
      b.burnTimer = Math.max(0, b.burnTimer - dt);
      for (const foe of host.enemies) {
        if (foe.hp > 0 && dist(foe, b) < b.radius + foe.radius * 0.5) {
          applyBurn(foe, 2.4, 24);
        }
      }
    }
  }

  // ── 3. 第 3 夜暗裂冰湖：动态旋转风带 + 薄冰踩裂与冰窟吞噬 ──
  if (host.stage.id === 'frozen_lake' && host.phase === 'playing') {
    hz.windSwitchTimer -= dt;
    if (hz.windSwitchTimer <= 0) {
      hz.windSwitchTimer = 15.5;
      hz.windPhaseIndex = (hz.windPhaseIndex + 1) % FROZEN_LAKE_WIND_MODES.length;
      hz.activeWindZones = [...FROZEN_LAKE_WIND_MODES[hz.windPhaseIndex]];
      sound.playFrostShrinkTick();
      const modeNames = ['南北双对流风道', '环湖漩涡疾风', '斜向穿湖狂风'];
      addPopup(host, 640, 150, `冰湖换风 · ${modeNames[hz.windPhaseIndex]}！`, '#72efdd', 1.15);
    }
  }

  for (const tz of hz.thinIceZones) {
    if (tz.collapsedTimer > 0) {
      tz.collapsedTimer = Math.max(0, tz.collapsedTimer - dt);
      // 持续对踏入冰窟的怪物生效（小怪吞噬、精英湿身减速）
      for (const foe of host.enemies) {
        if (foe.hp <= 0 || foe.kind === 'abyssal_ice_eel' || foe.kind === 'wisp' || foe.kind === 'lantern_moth') {
          continue;
        }
        if (dist(foe, tz) < tz.radius - 6) {
          if (foe.kind === 'glacier_turtle') {
            foe.flippedTimer = Math.max(foe.flippedTimer ?? 0, 3.6);
            foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 3.6);
            foe.soakedTimer = Math.max(foe.soakedTimer ?? 0, 4.5);
          } else if (foe.isMiniBoss || foe.isStageElite || foe.kind === 'frost_rhino') {
            foe.soakedTimer = Math.max(foe.soakedTimer ?? 0, 4.5);
            foe.vx *= 0.86;
            foe.vy *= 0.86;
          } else {
            foe.hp = 0;
            emitKillThreadGrowth(host, foe);
            spawnParticles(host, foe.x, foe.y, '#48cae4', 10, 140, 4);
            addPopup(host, foe.x, foe.y - 16, '冰窟吞噬！', '#72efdd', 1.0);
          }
        }
      }
      // 玩家步行踩进冰窟边缘会被推开并轻微冻缓（轻跃/冲刺可帅气飞越！）
      if (
        host.dashTimer <= 0 &&
        host.chargeDashTimer <= 0 &&
        dist(host.player, tz) < tz.radius - 10
      ) {
        const dx = host.player.x - tz.x;
        const dy = host.player.y - tz.y;
        const d = Math.hypot(dx, dy) || 1;
        host.player.x += (dx / d) * 185 * dt;
        host.player.y += (dy / d) * 185 * dt;
        host.iceSilkSlowTimer = Math.max(host.iceSilkSlowTimer, 0.25);
      }
      if (tz.collapsedTimer <= 0) {
        tz.crackProgress = 0;
      }
    } else {
      // 踩踏累积碎裂进度；重怪踩上去裂得更快，满 1.0 自动塌陷！
      let stepWeight = 0;
      if (dist(host.player, tz) < tz.radius) stepWeight += 0.24;
      for (const foe of host.enemies) {
        if (foe.hp > 0 && dist(foe, tz) < tz.radius) {
          stepWeight += foe.isMiniBoss || foe.kind === 'glacier_turtle' ? 0.32 : 0.16;
        }
      }
      if (stepWeight > 0) {
        tz.crackProgress = Math.min(1, tz.crackProgress + stepWeight * dt);
        if (tz.crackProgress >= 1) collapseThinIce(host, tz);
      } else {
        tz.crackProgress = Math.max(0, tz.crackProgress - 0.16 * dt);
      }
    }
  }

  // ── 4. 第 4 夜钟楼古桥：发条齿轮上弦 + 整点巨钟摆锤横扫 + 午夜十二响 ──
  if (host.stage.gearPads) {
    for (const gp of host.stage.gearPads) {
      if (dist(host.player, gp) < gp.radius + 8) {
        hz.gearHasteTimer = Math.max(hz.gearHasteTimer, 0.55);
      }
    }
  }

  const pend = hz.pendulum;
  if (pend.active && host.phase === 'playing' && !host.stagePortal?.active) {
    const enterMidnight =
      host.overtimeBossLock ||
      (host.getStageClearRatio ? host.getStageClearRatio() >= 0.62 : host.waveTimer <= 15);
    if (enterMidnight && !pend.midnightMode) {
      pend.midnightMode = true;
      sound.playRescueChime();
      addPopup(host, 640, 150, '午夜十二响 · 摆锤提速 & 发条超频！', '#ffd166', 1.2);
    }

    if (pend.sweepTimer > 0) {
      pend.sweepTimer -= dt;
      // 摆锤扫过整个桥心纵向区域 [centerX - halfWidth, centerX + halfWidth]
      const minX = pend.centerX - pend.halfWidth;
      const maxX = pend.centerX + pend.halfWidth;

      // 1) 直接劈碎路径内的所有裁缝蛛冰丝墙！
      for (const wall of host.iceSilkWalls) {
        const midX = (wall.x1 + wall.x2) * 0.5;
        if (midX >= minX - 45 && midX <= maxX + 45) {
          wall.life = 0;
          spawnParticles(host, midX, (wall.y1 + wall.y2) * 0.5, '#ffd166', 10, 180, 4.5);
        }
      }

      // 2) 横扫轰飞路径内全部敌人 + 碎 1 层甲 + 截断蛛王钩跃！
      for (const foe of host.enemies) {
        if (foe.hp <= 0 || pend.hitIds.has(foe.id)) continue;
        if (foe.x >= minX - foe.radius && foe.x <= maxX + foe.radius) {
          pend.hitIds.add(foe.id);
          foe.vx += pend.sweepDir * 440;
          foe.vy += (foe.y < 360 ? -1 : 1) * 240;
          foe.stunTimer = Math.max(foe.stunTimer ?? 0, 1.8);
          if (foe.kind === 'pendulum_golem') {
            foe.shieldBroken = true;
          }
          if (foe.kind === 'tailor_spider' && foe.hookTarget) {
            foe.hookTarget = null;
            foe.stunTimer = 4.2;
            foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 4.5);
            addPopup(host, foe.x, foe.y - 34, '钟摆断丝 · 蛛王坠桥大破防！', '#ffd166', 1.32);
          }
          applyDamageToEnemy(host, foe, 95, { armorPierce: 1, tag: 'impact' });
          spawnParticles(host, foe.x, foe.y, '#ffd166', 10, 200, 4.5);
        }
      }

      // 3) 玩家可用轻跃/冲刺无敌帧穿摆，否则吃 1 颗心
      if (
        !pend.hitPlayer &&
        host.invulnTimer <= 0 &&
        host.dashTimer <= 0 &&
        host.chargeDashTimer <= 0 &&
        host.player.x >= minX + 10 &&
        host.player.x <= maxX - 10
      ) {
        pend.hitPlayer = true;
        host.damagePlayerHeart();
      }
    } else if (pend.telegraphTimer > 0) {
      pend.telegraphTimer -= dt;
      if (pend.telegraphTimer <= 0) {
        pend.sweepTimer = 0.42;
        pend.hitIds.clear();
        pend.hitPlayer = false;
        sound.playChargeImpact();
        host.shakeMag = Math.max(host.shakeMag, 6.5);
      }
    } else {
      pend.cooldown -= dt;
      if (pend.cooldown <= 0) {
        pend.telegraphTimer = 2.0;
        pend.sweepDir = pend.sweepDir === 1 ? -1 : 1;
        pend.cooldown = pend.midnightMode ? 7.6 : 11.2;
        sound.playFrostShrinkTick();
        addPopup(host, pend.centerX, 185, '整点巨钟摆锤将横扫桥心！', '#ffd166', 1.06);
      }
    }
  }

  // ── 5. 第 5 夜绝岭：暴风雪白化周期 + 悬雪岩檐与滚落雪崩 ──
  if (host.stage.hasBlizzardCycle && host.phase === 'playing' && !host.stagePortal?.active) {
    const bz = hz.blizzard;
    if (bz.activeTimer > 0) {
      bz.activeTimer = Math.max(0, bz.activeTimer - dt);
      bz.intensity = Math.min(1, bz.intensity + dt * 2.2);
    } else {
      bz.intensity = Math.max(0, bz.intensity - dt * 1.8);
      bz.cycleTimer -= dt;
      if (bz.cycleTimer <= 0) {
        bz.activeTimer = bz.maxActive;
        bz.cycleTimer = 15.5;
        const ang = (Math.random() > 0.5 ? 0.35 : Math.PI - 0.35) + (Math.random() - 0.5) * 0.25;
        bz.windX = Math.cos(ang);
        bz.windY = Math.sin(ang);
        sound.playFrostShrinkTick();
        addPopup(host, 640, 155, '极夜白化暴风雪！靠近亮塔获暖流过载！', '#90e0ef', 1.2);
      }
    }
  }

  for (const ledge of hz.avalancheLedges) {
    if (ledge.cooldown > 0) ledge.cooldown = Math.max(0, ledge.cooldown - dt);
  }
  for (const wave of hz.avalancheWaves) {
    wave.y += wave.speed * dt;
    wave.life -= dt;
    for (const foe of host.enemies) {
      if (foe.hp <= 0 || wave.hitIds.has(foe.id)) continue;
      if (Math.abs(foe.x - wave.x) <= wave.width * 0.54 && Math.abs(foe.y - wave.y) <= 46) {
        wave.hitIds.add(foe.id);
        foe.vy += 320;
        foe.stunTimer = Math.max(foe.stunTimer ?? 0, 1.5);
        if (foe.kind === 'avalanche_warden') {
          foe.armorShells = 0;
          foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 4.0);
          applyDamageToEnemy(host, foe, 190, { bypassArmor: true, tag: 'impact' });
          addPopup(host, foe.x, foe.y - 36, '逆温崩核 · 雪崩碎尽巨像冰甲！', '#ffd166', 1.32);
        } else {
          applyDamageToEnemy(host, foe, 130, { armorPierce: 2, tag: 'impact' });
        }
        spawnParticles(host, foe.x, foe.y, '#e8f6ff', 10, 180, 4.8);
      }
    }
  }
  hz.avalancheWaves = hz.avalancheWaves.filter((w) => w.life > 0 && w.y < 640);

  // ── 6. 延迟爆裂物（吞火兽冰松果 / 雪崩巨像冰棱裂地） ──
  const activeBombs: StageHazardState['delayedBombs'] = [];
  for (const bm of hz.delayedBombs) {
    bm.timer -= dt;
    if (bm.timer <= 0) {
      sound.playSnapBreak(false);
      pushShockwave(host, {
        x: bm.x,
        y: bm.y,
        radius: 12,
        maxRadius: bm.radius + 14,
        color: bm.kind === 'pinecone' ? '#72efdd' : '#90e0ef',
        life: 0.32,
        maxLife: 0.32,
      });
      spawnParticles(host, bm.x, bm.y, '#caf0f8', 12, 175, 4.2);
      if (
        host.invulnTimer <= 0 &&
        host.dashTimer <= 0 &&
        host.chargeDashTimer <= 0 &&
        dist(host.player, bm) < bm.radius + 4
      ) {
        host.damagePlayerHeart();
      }
    } else {
      activeBombs.push(bm);
    }
  }
  hz.delayedBombs = activeBombs;

  // ── 7. 地面冰痕 / 小寒旋风 / 拟态机兵冰蓝残线（交叉截断触发过载！） ──
  const activePatches: StageHazardState['frostPatches'] = [];
  for (const fp of hz.frostPatches) {
    fp.life -= dt;
    if (fp.life <= 0) continue;

    if (fp.kind === 'cyclone') {
      const dx = host.player.x - fp.x;
      const dy = host.player.y - fp.y;
      const d = Math.hypot(dx, dy) || 1;
      fp.x += (dx / d) * 116 * dt;
      fp.y += (dy / d) * 116 * dt;
      if (dist(host.player, fp) < fp.radius + 10 && host.dashTimer <= 0 && host.chargeDashTimer <= 0) {
        host.iceSilkSlowTimer = Math.max(host.iceSilkSlowTimer, 0.32);
        if (host.invulnTimer <= 0 && dist(host.player, fp) < fp.radius * 0.72) {
          host.damagePlayerHeart();
        }
      }
    } else if (fp.kind === 'skate_frost') {
      if (dist(host.player, fp) < fp.radius && host.dashTimer <= 0 && host.chargeDashTimer <= 0) {
        host.iceSilkSlowTimer = Math.max(host.iceSilkSlowTimer, 0.22);
      }
    } else if (fp.kind === 'mirror_wire' && fp.x2 !== undefined && fp.y2 !== undefined) {
      // 玩家红毛线或冲刺截断拟态机兵 UNIT-089 的冰蓝残线 → 剧烈过载瘫痪；但本体无冲刺直接撞上会受电霜伤害！
      let cut = false;
      const p1 = { x: fp.x, y: fp.y };
      const p2 = { x: fp.x2, y: fp.y2 };
      const bodyDist = distToSegment(host.player, p1, p2);
      if ((host.dashTimer > 0 || host.chargeDashTimer > 0) && bodyDist < 22) {
        cut = true;
      } else if (host.usesScarf && host.trail.length > 4) {
        for (let i = 1; i < host.trail.length; i += 3) {
          if (distToSegment(host.trail[i], p1, p2) < 16) {
            cut = true;
            break;
          }
        }
      } else if (bodyDist < 14 && host.invulnTimer <= 0 && host.dashTimer <= 0 && host.chargeDashTimer <= 0) {
        host.damagePlayerHeart();
      }
      if (cut) {
        fp.life = 0;
        const owner = host.enemies.find((e) => e.id === fp.ownerId && e.hp > 0);
        if (owner) {
          owner.stunTimer = 2.6;
          owner.vulnerableTimer = Math.max(owner.vulnerableTimer, 3.5);
          addSparkStacks(host, owner, 3, 92);
          addPopup(host, owner.x, owner.y - 26, '截断拟态残线 · 过载瘫痪！', '#ffd166', 1.15);
        }
        continue;
      }
    }
    activePatches.push(fp);
  }
  hz.frostPatches = activePatches.slice(-28);

  // ── 8. 山顶星穹天文台 P1：星辰透镜点亮 + 陨冰临时掩体刷新 ──
  if (host.phase === 'finale_p1') {
    for (const lens of hz.starLenses) {
      if (lens.litFlash > 0) lens.litFlash = Math.max(0, lens.litFlash - dt * 1.4);
      if (hz.overchargeWarmTimer > 0 && !lens.lit && dist(host.player, lens) < lens.radius + 26) {
        lightStarLens(host, lens);
      }
    }

    hz.meteorSpawnTimer -= dt;
    if (hz.meteorSpawnTimer <= 0 && hz.meteorBlocks.length < 2) {
      hz.meteorSpawnTimer = 8.2;
      const mx = 480 + Math.random() * 320;
      const my = 215 + Math.random() * 95;
      hz.meteorBlocks.push({
        id: host.nextEntityId++,
        x: mx,
        y: my,
        radius: 26,
        life: 6.5,
        maxLife: 6.5,
        hp: 1,
      });
      spawnParticles(host, mx, my, '#90e0ef', 12, 160, 4.5);
      addPopup(host, mx, my - 24, '陨冰坠落 · 可挡寒潮或圈爆反砸！', '#caf0f8', 0.98);
    }
    for (const mb of hz.meteorBlocks) mb.life -= dt;
    hz.meteorBlocks = hz.meteorBlocks.filter((m) => m.life > 0);
  }
}
