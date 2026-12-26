import { sound } from '../audio/soundEngine';
import { getStageBounds } from '../data/stages';
import { dist, distToSegment } from '../math/loopGeometry';
import { Enemy, EnemyKind, StageHazardState, Vec2 } from '../types';
import {
  CAPS,
  LoopWorldContext,
  addPopup,
  applyDamageToEnemy,
  pushShockwave,
  spawnParticles,
} from './loopResolver';
import { StageHazardHost, collapseThinIce } from './stageHazards';

export interface V5EnemyHost extends StageHazardHost {
  yarnBrokenTimer: number;
  yarnCutImmunityTimer: number;
  iceSilkYarnStress: number;
  handleYarnSnapped: (cutter: Enemy) => void;
}

/**
 * 为 v5.0 全部 11 种新增生态怪与新小 Boss 初始化专属基础属性
 */
export function getV5EnemyBaseSpec(kind: EnemyKind): {
  hp: number;
  speed: number;
  radius: number;
  armor: number;
  isMiniBoss?: boolean;
  bossName?: string;
} | null {
  switch (kind) {
    case 'snow_roller':
      return { hp: 94, speed: 98, radius: 18, armor: 0 };
    case 'pine_burrower':
      return { hp: 102, speed: 128, radius: 17, armor: 0 };
    case 'lantern_moth':
      return { hp: 78, speed: 124, radius: 16, armor: 0 };
    case 'ice_skater_wraith':
      return { hp: 118, speed: 138, radius: 17, armor: 0 };
    case 'glacier_turtle':
      return { hp: 178, speed: 74, radius: 22, armor: 2 };
    case 'clockwork_hound':
      return { hp: 114, speed: 124, radius: 17, armor: 0 };
    case 'pendulum_golem':
      return { hp: 220, speed: 70, radius: 24, armor: 2 };
    case 'storm_herald':
      return { hp: 138, speed: 90, radius: 19, armor: 0 };
    case 'mirror_husk':
      return { hp: 164, speed: 104, radius: 19, armor: 1 };
    case 'abyssal_ice_eel':
      return {
        hp: 2650,
        speed: 108,
        radius: 34,
        armor: 3,
        isMiniBoss: true,
        bossName: '裂湖寒螭 · 冰下巨鳗',
      };
    case 'avalanche_warden':
      return {
        hp: 4100,
        speed: 90,
        radius: 36,
        armor: 4,
        isMiniBoss: true,
        bossName: '永冬雪崩巨像 · 绝岭守关者',
      };
    default:
      return null;
  }
}

/**
 * 滚雪球小妖被打断或击杀时的雪球爆裂反伤（波及周围全部敌军并眩晕！）
 */
export function triggerSnowRollerBurst(world: LoopWorldContext, roller: Enemy): void {
  const scale = roller.snowballScale ?? 1;
  if (scale < 1.15) return;
  const blastR = Math.round(95 + scale * 32);
  const blastDmg = Math.round(35 + scale * 26);
  roller.snowballScale = 1.0;

  sound.playChargeImpact();
  pushShockwave(world, {
    x: roller.x,
    y: roller.y,
    radius: 14,
    maxRadius: blastR,
    color: '#e8f6ff',
    life: 0.34,
    maxLife: 0.34,
  });
  spawnParticles(world, roller.x, roller.y, '#ffffff', 16, 190, 5);
  for (const near of world.enemies) {
    if (near.id !== roller.id && near.hp > 0 && dist(near, roller) < blastR) {
      near.stunTimer = Math.max(near.stunTimer ?? 0, 1.1);
      applyDamageToEnemy(world, near, blastDmg, { tag: 'chill' });
    }
  }
  addPopup(world, roller.x, roller.y - 26, `雪球炸裂反伤 ${blastDmg}！`, '#caf0f8', 1.08);
}

/**
 * 更新全部 9 种新生态怪 + 2 个全新小 Boss 的差异化 AI，返回是否已处理移动（true）及期望朝向角
 */
export function updateV5EnemyAI(
  host: V5EnemyHost,
  e: Enemy,
  baseTarget: Vec2,
  dx: number,
  dy: number,
  d: number,
  dt: number
): { handled: boolean; desiredFacing: number } {
  const hz: StageHazardState = host.hazards;
  let desiredFacing = Math.atan2(dy, dx);

  // ── 1. 第 1 夜：snow_roller（滚雪球小妖：直线加速滚雪球越滚越大，沿途吸收史莱姆，撞墙反弹）──
  if (e.kind === 'snow_roller') {
    if (!e.rollDirX && !e.rollDirY) {
      e.rollDirX = dx / d;
      e.rollDirY = dy / d;
      e.snowballScale = 1.0;
    }
    // 缓和转向追击，保持滚球惯性
    const steer = 1.25 * dt;
    e.rollDirX = (e.rollDirX ?? 0) + (dx / d) * steer;
    e.rollDirY = (e.rollDirY ?? 0) + (dy / d) * steer;
    const rl = Math.hypot(e.rollDirX, e.rollDirY) || 1;
    e.rollDirX /= rl;
    e.rollDirY /= rl;

    e.snowballScale = Math.min(2.15, (e.snowballScale ?? 1.0) + dt * 0.22);
    const spd = e.speed * (0.95 + ((e.snowballScale ?? 1) - 1) * 0.55);
    e.x += e.rollDirX * spd * dt + e.vx * dt;
    e.y += e.rollDirY * spd * dt + e.vy * dt;
    desiredFacing = Math.atan2(e.rollDirY, e.rollDirX);

    // 滚大后顺路吸收小型史莱姆增强自己！
    if ((e.snowballScale ?? 1) >= 1.25) {
      for (const other of host.enemies) {
        if (other.id !== e.id && other.kind === 'slime' && other.hp > 0 && dist(other, e) < e.radius + 14) {
          other.hp = 0;
          e.snowballScale = Math.min(2.2, (e.snowballScale ?? 1) + 0.35);
          e.hp = Math.min(e.maxHp + 30, e.hp + 22);
          spawnParticles(host, e.x, e.y, '#e8f6ff', 8, 120, 4);
          addPopup(host, e.x, e.y - 24, '雪球粘怪变大！', '#caf0f8', 0.9);
          break;
        }
      }
    }
    return { handled: true, desiredFacing };
  }

  // ── 2. 第 2 夜：pine_burrower（钻雪雪貂：潜雪快速移动留雪脊，抵近破雪突袭）──
  if (e.kind === 'pine_burrower') {
    if (e.burrowTimer === undefined) {
      e.burrowed = true;
      e.burrowTimer = 3.2;
    }
    e.burrowTimer -= dt;
    if (e.burrowed) {
      // 潜雪高速追近目标
      e.x += (dx / d) * e.speed * 1.28 * dt + e.vx * dt;
      e.y += (dy / d) * e.speed * 1.28 * dt + e.vy * dt;
      if (Math.random() < 0.4) {
        spawnParticles(host, e.x, e.y + 6, '#e8f6ff', 1, 45, 3.6);
      }
      // 逼近玩家或计时到期破雪跃出突袭！
      if (d < 105 || e.burrowTimer <= 0) {
        e.burrowed = false;
        e.burrowTimer = 3.4;
        e.vx += (dx / d) * 210;
        e.vy += (dy / d) * 210;
        spawnParticles(host, e.x, e.y, '#ffffff', 10, 150, 4.2);
      }
    } else {
      e.x += (dx / d) * e.speed * 0.85 * dt + e.vx * dt;
      e.y += (dy / d) * e.speed * 0.85 * dt + e.vy * dt;
      if (e.burrowTimer <= 0) {
        e.burrowed = true;
        e.burrowTimer = 3.6;
      }
    }
    return { handled: true, desiredFacing };
  }

  // ── 3. 第 2 夜：lantern_moth（食火寒蛾：优先扑灭亮着的灯柱和篝火！）──
  if (e.kind === 'lantern_moth') {
    const litLantern = hz.lanterns.find((l) => l.litTimer > 0);
    const litFire = host.campfires.find((c) => !c.extinguished && c.usesLeft > 0);
    const tgt: Vec2 = litLantern ?? litFire ?? baseTarget;
    const tx = tgt.x - e.x;
    const ty = tgt.y - e.y;
    const td = Math.hypot(tx, ty) || 1;
    // 振翅蛇形飞扑
    const flutter = Math.sin(e.animPhase * 1.8) * 34;
    e.x += ((tx / td) * e.speed + (-ty / td) * flutter) * dt + e.vx * dt;
    e.y += ((ty / td) * e.speed + (tx / td) * flutter) * dt + e.vy * dt;
    desiredFacing = Math.atan2(ty, tx);

    if (litLantern && td < e.radius + litLantern.radius + 10) {
      litLantern.litTimer = 0;
      e.vx = -(tx / td) * 180;
      e.vy = -(ty / td) * 180;
      spawnParticles(host, litLantern.x, litLantern.y, '#90e0ef', 12, 145, 4);
      addPopup(host, litLantern.x, litLantern.y - 30, '寒蛾扑灭灯柱！', '#90e0ef', 1.0);
    } else if (!litLantern && litFire && td < e.radius + litFire.radius + 8) {
      litFire.cooldown = Math.max(litFire.cooldown, 4.0);
      e.vx = -(tx / td) * 180;
      e.vy = -(ty / td) * 180;
      spawnParticles(host, litFire.x, litFire.y, '#90e0ef', 10, 140, 4);
      addPopup(host, litFire.x, litFire.y - 26, '寒蛾冻封篝火！', '#90e0ef', 0.96);
    }
    return { handled: true, desiredFacing };
  }

  // ── 4. 第 3 夜：ice_skater_wraith（冰刃滑行者：大弧线高惯性漂移，冰面留减速寒痕）──
  if (e.kind === 'ice_skater_wraith') {
    const flankSide = e.id % 2 === 0 ? 1 : -1;
    const aimX = baseTarget.x + (-dy / d) * flankSide * 75 - e.x;
    const aimY = baseTarget.y + (dx / d) * flankSide * 75 - e.y;
    const ad = Math.hypot(aimX, aimY) || 1;
    // 强惯性滑行（加速度慢但极速高）
    e.vx += (aimX / ad) * 310 * dt;
    e.vy += (aimY / ad) * 310 * dt;
    const curSpd = Math.hypot(e.vx, e.vy);
    const maxSpd = e.speed * 1.48;
    if (curSpd > maxSpd) {
      e.vx = (e.vx / curSpd) * maxSpd;
      e.vy = (e.vy / curSpd) * maxSpd;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    desiredFacing = Math.atan2(e.vy, e.vx);

    e.trailDropAccum = (e.trailDropAccum ?? 0) + dt;
    if (e.trailDropAccum >= 0.48 && hz.frostPatches.length < 24) {
      e.trailDropAccum = 0;
      hz.frostPatches.push({
        id: host.nextEntityId++,
        x: e.x,
        y: e.y,
        radius: 22,
        life: 3.1,
        maxLife: 3.1,
        kind: 'skate_frost',
      });
    }
    return { handled: true, desiredFacing };
  }

  // ── 5. 第 3 夜：glacier_turtle（折射冰镜龟：翻壳期无法行动，正面镜盾逼迫绕背或炸薄冰）──
  if (e.kind === 'glacier_turtle') {
    if ((e.flippedTimer ?? 0) > 0) {
      e.flippedTimer = Math.max(0, (e.flippedTimer ?? 0) - dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      return { handled: true, desiredFacing: e.facingAngle };
    }
    e.x += (dx / d) * e.speed * dt + e.vx * dt;
    e.y += (dy / d) * e.speed * dt + e.vy * dt;
    return { handled: true, desiredFacing };
  }

  // ── 6. 第 4 夜：clockwork_hound（发条双子冰犬：成对协同，彼此间拉寒霜绊索夹击！）──
  if (e.kind === 'clockwork_hound') {
    const partner = e.partnerId ? host.enemies.find((o) => o.id === e.partnerId && o.hp > 0) : null;
    if (partner) {
      // 保持与搭档 150px 侧翼包抄宽度夹击玩家
      const side = e.id < partner.id ? 1 : -1;
      const tgtX = baseTarget.x + (-dy / d) * side * 85;
      const tgtY = baseTarget.y + (dx / d) * side * 85;
      const tx = tgtX - e.x;
      const ty = tgtY - e.y;
      const td = Math.hypot(tx, ty) || 1;
      e.x += (tx / td) * e.speed * dt + e.vx * dt;
      e.y += (ty / td) * e.speed * dt + e.vy * dt;
      desiredFacing = Math.atan2(ty, tx);

      // 仅由小 id 的那只检测双犬绊索与玩家/红线碰撞（避免重复扣两次）
      if (e.id < partner.id && dist(e, partner) < 280) {
        const pd = distToSegment(host.player, e, partner);
        if (pd < 15) {
          if (host.dashTimer > 0 || host.chargeDashTimer > 0) {
            // 冲刺穿断绊索：双犬失衡易伤！
            e.partnerId = undefined;
            partner.partnerId = undefined;
            e.stunTimer = 1.4;
            partner.stunTimer = 1.4;
            e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.0);
            partner.vulnerableTimer = Math.max(partner.vulnerableTimer, 3.0);
            sound.playChargeImpact();
            addPopup(host, host.player.x, host.player.y - 24, '斩断双犬绊索！失衡易伤！', '#ffd166', 1.08);
          } else {
            host.iceSilkSlowTimer = Math.max(host.iceSilkSlowTimer, 0.25);
            if (host.invulnTimer <= 0 && host.dashTimer <= 0 && host.chargeDashTimer <= 0) {
              host.damagePlayerHeart();
            }
          }
        }
      }
    } else {
      // 搭档阵亡后失衡暴走但易伤
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 0.4);
      e.x += (dx / d) * e.speed * 1.24 * dt + e.vx * dt;
      e.y += (dy / d) * e.speed * 1.24 * dt + e.vy * dt;
    }
    return { handled: true, desiredFacing };
  }

  // ── 7. 第 4 夜：pendulum_golem（报时铜傀：窄桥盾墙 + 周期敲钟推力波；碎盾漏电炸周遭！）──
  if (e.kind === 'pendulum_golem') {
    e.x += (dx / d) * e.speed * dt + e.vx * dt;
    e.y += (dy / d) * e.speed * dt + e.vy * dt;
    if (e.armorShells <= 0 && !e.shieldBroken) {
      e.shieldBroken = true;
      // 铜盾碎裂：背部发条疯狂漏电炸伤周围敌军！
      pushShockwave(host, {
        x: e.x,
        y: e.y,
        radius: 16,
        maxRadius: 155,
        color: '#ffd166',
        life: 0.36,
        maxLife: 0.36,
      });
      for (const near of host.enemies) {
        if (near.id !== e.id && near.hp > 0 && dist(near, e) < 155) {
          applyDamageToEnemy(host, near, 75, { armorPierce: 1, tag: 'spark' });
        }
      }
      addPopup(host, e.x, e.y - 28, '铜盾崩碎 · 发条漏电炸敌！', '#ffd166', 1.12);
    }

    if ((e.bellTelegraph ?? 0) > 0 && !e.shieldBroken) {
      e.bellTelegraph = Math.max(0, (e.bellTelegraph ?? 0) - dt);
      if (e.bellTelegraph <= 0) {
        pushShockwave(host, {
          x: e.x,
          y: e.y,
          radius: 14,
          maxRadius: 122,
          color: '#e9c46a',
          life: 0.35,
          maxLife: 0.35,
        });
        sound.playChargeImpact();
        const pd = dist(host.player, e);
        if (pd < 110 && host.dashTimer <= 0 && host.chargeDashTimer <= 0) {
          const safePd = pd || 1;
          host.player.x += ((host.player.x - e.x) / safePd) * 44;
          host.player.y += ((host.player.y - e.y) / safePd) * 44;
          if (host.invulnTimer <= 0 && pd < 102) {
            host.damagePlayerHeart();
          }
        }
        addPopup(host, e.x, e.y - 26, '铜钟震波！', '#e9c46a', 0.94);
      }
      return { handled: true, desiredFacing };
    }

    e.skillTimer -= dt;
    if (e.skillTimer <= 0 && !e.shieldBroken) {
      e.skillTimer = 4.4;
      e.bellTelegraph = 0.72;
      sound.playFrostShrinkTick();
    }
    return { handled: true, desiredFacing };
  }

  // ── 8. 第 5 夜：storm_herald（风雪唤潮者：远距游走加速暴雪 + 召唤追踪小寒旋风）──
  if (e.kind === 'storm_herald') {
    const moveSpd = d < 245 ? -e.speed * 0.8 : d > 365 ? e.speed * 0.92 : 0;
    e.x += ((dx / d) * moveSpd + (-dy / d) * 42) * dt + e.vx * dt;
    e.y += ((dy / d) * moveSpd + (dx / d) * 42) * dt + e.vy * dt;

    e.skillTimer -= dt;
    if (e.skillTimer <= 0) {
      e.skillTimer = 5.4;
      hz.blizzard.cycleTimer = Math.max(0.5, hz.blizzard.cycleTimer - 3.0);
      if (hz.frostPatches.filter((p) => p.kind === 'cyclone').length < 2) {
        hz.frostPatches.push({
          id: host.nextEntityId++,
          x: e.x,
          y: e.y,
          radius: 30,
          life: 6.2,
          maxLife: 6.2,
          kind: 'cyclone',
        });
      }
      addPopup(host, e.x, e.y - 26, '唤潮寒旋风！', '#90e0ef', 0.96);
    }
    return { handled: true, desiredFacing };
  }

  // ── 9. 第 5 夜：mirror_husk（拟态残响机兵 UNIT-089：蓄力冲锋拖冰蓝残线，交叉截断即过载）──
  if (e.kind === 'mirror_husk') {
    e.chargeTimer -= dt;
    if (e.chargeTimer <= -0.52) {
      e.chargeTimer = 3.1;
      e.lungeTelegraph = 0;
    } else if (e.chargeTimer <= 0) {
      e.lungeTelegraph = 0;
      const ox = e.x;
      const oy = e.y;
      desiredFacing = Math.atan2(e.chargeDirY, e.chargeDirX);
      e.x += e.chargeDirX * 330 * dt;
      e.y += e.chargeDirY * 330 * dt;
      e.trailDropAccum = (e.trailDropAccum ?? 0) + dt;
      if (e.trailDropAccum >= 0.14) {
        e.trailDropAccum = 0;
        hz.frostPatches.push({
          id: host.nextEntityId++,
          x: ox,
          y: oy,
          x2: e.x,
          y2: e.y,
          radius: 12,
          life: 2.6,
          maxLife: 2.6,
          kind: 'mirror_wire',
          ownerId: e.id,
        });
      }
    } else if (e.chargeTimer < 0.78) {
      e.chargeDirX = dx / d;
      e.chargeDirY = dy / d;
      e.lungeTelegraph = 1 - e.chargeTimer / 0.78;
      desiredFacing = Math.atan2(e.chargeDirY, e.chargeDirX);
    } else {
      e.lungeTelegraph = 0;
      e.x += (dx / d) * e.speed * dt + e.vx * dt;
      e.y += (dy / d) * e.speed * dt + e.vy * dt;
    }
    return { handled: true, desiredFacing };
  }

  // ── 10. 第 3 夜全新小 Boss：abyssal_ice_eel（裂湖寒螭 · 冰下巨鳗）──
  if (e.kind === 'abyssal_ice_eel') {
    if (!e.enragedPhase && e.hp < e.maxHp * 0.5) {
      e.enragedPhase = true;
      sound.playBossEnrage();
      addPopup(host, e.x, e.y - 44, '寒螭狂暴 · 冰渊连跃', '#48cae4', 1.24);
    }
    if (e.submergeTimer === undefined) {
      e.submerged = false;
      e.submergeTimer = 4.4;
    }
    e.submergeTimer -= dt;

    if (e.submerged) {
      // 潜冰游弋态：半透明冰下追人，倒计时最后 1.1s 锁定破冰点预警！
      if (e.submergeTimer > 1.1) {
        e.emergePos = null;
        e.x += (dx / d) * e.speed * 1.48 * dt;
        e.y += (dy / d) * e.speed * 1.48 * dt;
      } else {
        if (!e.emergePos) {
          e.emergePos = { x: baseTarget.x, y: baseTarget.y };
          sound.playFrostShrinkTick();
          addPopup(host, e.emergePos.x, e.emergePos.y - 30, '⚠ 裂湖寒螭即将破冰跃出！', '#72efdd', 1.15);
        }
        e.x += (e.emergePos.x - e.x) * Math.min(1, 5.5 * dt);
        e.y += (e.emergePos.y - e.y) * Math.min(1, 5.5 * dt);
      }

      if (e.submergeTimer <= 0) {
        e.submerged = false;
        e.submergeTimer = 5.2;
        e.emergePos = null;
        // 破冰现身瞬启 1.15s 【黄金拼招窗口 (clash_ready)】——迎面重拳/织步瞬斩/扯线可直接截停破 2 甲！
        e.duelStance = 'clash_ready';
        e.duelStanceTimer = 1.15;
        e.duelFacingLock = Math.atan2(dy, dx);
        sound.playSnapBreak(false);
        host.shakeMag = Math.max(host.shakeMag, 7.5);
        pushShockwave(host, {
          x: e.x,
          y: e.y,
          radius: 20,
          maxRadius: 175,
          color: '#ffd166',
          life: 0.44,
          maxLife: 0.44,
        });
        // 修复漏判：寒螭破冰跃击命中未躲开的近身玩家造成真实心灯伤害！
        if (
          host.invulnTimer <= 0 &&
          host.dashTimer <= 0 &&
          host.chargeDashTimer <= 0 &&
          dist(host.player, e) < 86
        ) {
          host.damagePlayerHeart();
        }
        addPopup(host, e.x, e.y - 44, '寒螭现身拼招窗 · 重击截停破甲！', '#ffd166', 1.2);
        // 破冰点如果就在燃烧篝火旁：直接触发「炙水蒸螭」破甲虚弱！
        const nearFire = host.campfires.find((c) => !c.extinguished && c.usesLeft > 0 && dist(c, e) < 115);
        if (nearFire) {
          e.armorShells = Math.max(0, e.armorShells - 1);
          e.vulnerableTimer = Math.max(e.vulnerableTimer, 4.0);
          e.stunTimer = 2.0;
          e.duelStance = 'staggered';
          e.duelStanceTimer = 2.4;
          applyDamageToEnemy(host, e, 160, { bypassArmor: true, tag: 'burn' });
          addPopup(host, e.x, e.y - 36, '炙火破冰！寒螭烫伤破甲！', '#ff9f1c', 1.28);
        }
        // 顺手炸塌脚下薄冰并射出 8 发尾鞭冰晶 + 1 枚可弹反【寒渊灵珠】！
        for (const tz of hz.thinIceZones) {
          if (tz.collapsedTimer <= 0 && dist(tz, e) < tz.radius + 36) {
            collapseThinIce(host, tz);
          }
        }
        const shardTotal = e.enragedPhase ? 12 : 9;
        for (let i = 0; i < shardTotal; i++) {
          if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
          const a = (i / shardTotal) * Math.PI * 2 + e.animPhase * 0.2;
          host.enemyProjectiles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * (e.enragedPhase ? 265 : 235),
            vy: Math.sin(a) * (e.enragedPhase ? 265 : 235),
            radius: 8,
            color: '#72efdd',
            life: 2.4,
            fromBoss: true,
          });
        }
        const pearlAng = Math.atan2(dy, dx);
        if (host.enemyProjectiles.length < CAPS.ENEMY_PROJECTILES) {
          host.enemyProjectiles.push({
            x: e.x + Math.cos(pearlAng) * 34,
            y: e.y + Math.sin(pearlAng) * 34,
            vx: Math.cos(pearlAng) * 255,
            vy: Math.sin(pearlAng) * 255,
            radius: 17,
            color: '#48cae4',
            life: 3.3,
            fromBoss: true,
            deflectable: true,
            ownerId: e.id,
            deflectDamage: 280,
            deflectLabel: '反轰寒渊灵珠 · 破防！',
            visualKind: 'orb',
          });
        }
      }
    } else {
      // 现身游弋态：蛇形摆尾追击，中段可短暂立起【逆鳞架势 (guard_counter)】，5.2s 后再次潜冰
      if ((e.duelCooldown ?? 0) <= 0 && (!e.duelStance || e.duelStance === 'none') && e.submergeTimer > 1.8) {
        e.duelCooldown = 5.5;
        e.duelStance = 'guard_counter';
        e.duelStanceTimer = 1.9;
        e.duelFacingLock = Math.atan2(dy, dx);
        addPopup(host, e.x, e.y - 40, '⚠ 逆鳞寒甲 · 绕背或弹反灵珠！', '#72efdd', 1.12);
      }
      const waveOff = Math.sin(e.animPhase * 1.4) * 58;
      const moveMult = e.duelStance === 'clash_ready' ? 1.35 : e.duelStance === 'guard_counter' ? 0.45 : 0.92;
      e.x += ((dx / d) * e.speed * moveMult + (-dy / d) * waveOff) * dt + e.vx * dt;
      e.y += ((dy / d) * e.speed * moveMult + (dx / d) * waveOff) * dt + e.vy * dt;
      if (e.submergeTimer <= 0) {
        e.submerged = true;
        e.submergeTimer = 3.2;
        e.duelStance = 'none';
        e.duelStanceTimer = 0;
        spawnParticles(host, e.x, e.y, '#48cae4', 16, 175, 5);
      }
    }
    return { handled: true, desiredFacing };
  }

  // ── 11. 第 5 夜全新小 Boss：avalanche_warden（永冬雪崩巨像 · 绝岭守关者）──
  if (e.kind === 'avalanche_warden') {
    if (!e.enragedPhase && e.hp < e.maxHp * 0.5) {
      e.enragedPhase = true;
      sound.playBossEnrage();
      addPopup(host, e.x, e.y - 44, '雪崩巨像狂暴 · 极寒过载', '#72efdd', 1.24);
    }
    // 技能 1：风核吸聚（持续 2.2s，吸拉玩家与小怪，期间可被精巧快圈/重砸打断破甲！）
    if ((e.suctionTimer ?? 0) > 0) {
      e.suctionTimer = Math.max(0, (e.suctionTimer ?? 0) - dt);
      const pdx = e.x - host.player.x;
      const pdy = e.y - host.player.y;
      const pd = Math.hypot(pdx, pdy) || 1;
      if (pd > 42 && host.dashTimer <= 0 && host.chargeDashTimer <= 0) {
        host.player.x += (pdx / pd) * 155 * dt;
        host.player.y += (pdy / pd) * 155 * dt;
      }
      if (e.suctionTimer <= 0) {
        // 吸聚结束触发大范围寒爆（修复漏判：爆心 132px 内造成真实伤害！）
        sound.playFireBurst();
        host.shakeMag = Math.max(host.shakeMag, 8.5);
        pushShockwave(host, {
          x: e.x,
          y: e.y,
          radius: 22,
          maxRadius: 235,
          color: '#90e0ef',
          life: 0.45,
          maxLife: 0.45,
        });
        if (
          host.invulnTimer <= 0 &&
          host.dashTimer <= 0 &&
          host.chargeDashTimer <= 0 &&
          dist(host.player, e) < 132
        ) {
          host.damagePlayerHeart();
        }
        const burstN = e.enragedPhase ? 16 : 12;
        for (let i = 0; i < burstN; i++) {
          if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
          const a = (i / burstN) * Math.PI * 2;
          host.enemyProjectiles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 265,
            vy: Math.sin(a) * 265,
            radius: 8.5,
            color: '#caf0f8',
            life: 2.4,
            fromBoss: true,
          });
        }
      }
      return { handled: true, desiredFacing };
    }

    // 常规压迫移动（优先逼近最亮的暖能信标塔或玩家；重盾架势期间锁定朝向，引导玩家绕背暴击黄铜发条核！）
    const litBeacon = hz.lanterns.find((l) => l.kind === 'heat_beacon' && l.litTimer > 0);
    const tgt: Vec2 = litBeacon && dist(e, litBeacon) < 260 ? litBeacon : baseTarget;
    const tx = tgt.x - e.x;
    const ty = tgt.y - e.y;
    const td = Math.hypot(tx, ty) || 1;
    const shieldSlow = e.duelStance === 'back_exposed' ? 0.34 : 1.0;
    e.x += (tx / td) * e.speed * shieldSlow * dt + e.vx * dt;
    e.y += (ty / td) * e.speed * shieldSlow * dt + e.vy * dt;
    desiredFacing = e.duelFacingLock ?? Math.atan2(ty, tx);

    e.skillTimer -= dt;
    if (e.skillTimer <= 0) {
      e.skillTimer = 4.3;
      const roll = Math.random();
      if (roll < 0.34) {
        // 博弈 1：【风核吸聚 (clash_ready)】——黄金拼招打断破 2 甲！
        e.suctionTimer = 2.2;
        e.duelStance = 'clash_ready';
        e.duelStanceTimer = 2.2;
        e.duelFacingLock = Math.atan2(dy, dx);
        sound.playFrostShrinkTick();
        addPopup(host, e.x, e.y - 42, '⚡ 风核吸聚 · 重拳/快圈拼招打断！', '#ffd166', 1.2);
      } else if (roll < 0.68) {
        // 博弈 2：【冰棱裂地斩 + 正面重盾 / 背后发条弱点 (back_exposed)】——正面减伤 65%，诱锁朝向后绕背暴击发条核！
        e.duelStance = 'back_exposed';
        e.duelStanceTimer = 2.8;
        e.duelFacingLock = Math.atan2(dy, dx);
        const b = getStageBounds(host.stage);
        for (let step = 1; step <= 4; step++) {
          if (hz.delayedBombs.length >= 16) hz.delayedBombs.shift();
          const bx = Math.max(b.minX + 35, Math.min(b.maxX - 35, e.x + (dx / d) * step * 82));
          const by = Math.max(b.minY + 35, Math.min(b.maxY - 35, e.y + (dy / d) * step * 82));
          hz.delayedBombs.push({
            id: host.nextEntityId++,
            x: bx,
            y: by,
            radius: 52,
            timer: 0.95 + step * 0.2,
            maxTimer: 0.95 + step * 0.2,
            kind: 'frost_fissure',
          });
        }
        addPopup(host, e.x, e.y - 42, '冰棱裂地 · 绕背击碎黄铜发条核！', '#ffd166', 1.18);
      } else {
        // 博弈 3：【绝岭崩岩弹反】——投掷巨型可弹反寒霜巨岩，拳/圈/针均可拍回轰碎胸甲！
        const ba = Math.atan2(dy, dx);
        if (host.enemyProjectiles.length < CAPS.ENEMY_PROJECTILES) {
          host.enemyProjectiles.push({
            x: e.x + Math.cos(ba) * 38,
            y: e.y + Math.sin(ba) * 38,
            vx: Math.cos(ba) * 235,
            vy: Math.sin(ba) * 235,
            radius: 19,
            color: '#90e0ef',
            life: 3.4,
            fromBoss: true,
            deflectable: true,
            ownerId: e.id,
            deflectDamage: 325,
            deflectLabel: '逆轰绝岭崩岩 · 碎甲！',
            visualKind: 'orb',
          });
          sound.playChargeImpact();
          addPopup(host, e.x, e.y - 42, '绝岭崩岩 · 击回巨像胸口！', '#ffd166', 1.2);
        }
      }
    }

    // 贴近亮信标塔时砸灭塔火（修复漏判：震波波及 108px 内玩家造成真实伤害！）
    if (litBeacon && dist(e, litBeacon) < e.radius + litBeacon.radius + 14) {
      litBeacon.litTimer = 0;
      sound.playChargeImpact();
      pushShockwave(host, {
        x: litBeacon.x,
        y: litBeacon.y,
        radius: 18,
        maxRadius: 175,
        color: '#90e0ef',
        life: 0.42,
        maxLife: 0.42,
      });
      if (
        host.invulnTimer <= 0 &&
        host.dashTimer <= 0 &&
        host.chargeDashTimer <= 0 &&
        dist(host.player, litBeacon) < 108
      ) {
        host.damagePlayerHeart();
      }
      addPopup(host, litBeacon.x, litBeacon.y - 36, '巨像砸灭信标塔！', '#ff4d6d', 1.12);
    }

    return { handled: true, desiredFacing };
  }

  return { handled: false, desiredFacing };
}

/**
 * 升级老 Boss ①② 的地形联动技能调用（由 enemyBehaviors.ts 触发）
 */
export function triggerYetiPineconeSlam(host: V5EnemyHost, yeti: Enemy): void {
  const b = getStageBounds(host.stage);
  for (let i = 0; i < 4; i++) {
    if (host.hazards.delayedBombs.length >= 16) host.hazards.delayedBombs.shift();
    const a = (i / 4) * Math.PI * 2 + Math.random() * 0.5;
    const r = 95 + Math.random() * 85;
    host.hazards.delayedBombs.push({
      id: host.nextEntityId++,
      x: Math.max(b.minX + 40, Math.min(b.maxX - 40, yeti.x + Math.cos(a) * r)),
      y: Math.max(b.minY + 40, Math.min(b.maxY - 40, yeti.y + Math.sin(a) * r)),
      radius: 48,
      timer: 1.45,
      maxTimer: 1.45,
      kind: 'pinecone',
    });
  }
  addPopup(host, yeti.x, yeti.y - 40, '锤柱震落冰松果！', '#72efdd', 1.08);
}

export function triggerSpiderCrossBridgeWeb(host: V5EnemyHost, spider: Enemy, target: Vec2): void {
  const midX = (spider.x + target.x) * 0.5;
  const midY = (spider.y + target.y) * 0.5;
  const len = 115;
  while (host.iceSilkWalls.length >= 3) host.iceSilkWalls.shift();
  host.iceSilkWalls.push({
    id: host.nextEntityId++,
    x1: midX - len * 0.7,
    y1: midY - len * 0.7,
    x2: midX + len * 0.7,
    y2: midY + len * 0.7,
    life: 6.5,
    maxLife: 6.5,
  });
  host.iceSilkWalls.push({
    id: host.nextEntityId++,
    x1: midX - len * 0.7,
    y1: midY + len * 0.7,
    x2: midX + len * 0.7,
    y2: midY - len * 0.7,
    life: 6.5,
    maxLife: 6.5,
  });
  addPopup(host, midX, midY - 22, '蛛王织出 X 型封桥寒丝网！', '#90e0ef', 1.14);
}
