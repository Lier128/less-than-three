import { sound } from '../audio/soundEngine';
import { getStageBounds, resolvePillarCollisions } from '../data/stages';
import { dist, distToSegment, normalizeAngleDiff, pointInPolygon } from '../math/loopGeometry';
import { spawnImpactLines, spawnStyledParticles } from '../render/vfxRenderer';
import { Enemy, EnemyKind, Vec2 } from '../types';
import {
  CAPS,
  addPopup,
  applyDamageToEnemy,
  pushShockwave,
  spawnParticles,
  triggerBossDuelStagger,
} from './loopResolver';
import { V5EnemyHost } from './v5EnemyBehaviors';

/**
 * v6.0 新增 3 大守关 Boss（含「镜影 UNIT-143Ω」自己打自己）与 2 种俯视高威胁精英怪
 * 全部攻击具备清晰预警 + 真实伤害判定 + 全三武器（织环/绷弦/飞梭）深度双向博弈！
 */
export function getV6EnemyBaseSpec(kind: EnemyKind): {
  hp: number;
  speed: number;
  radius: number;
  armor: number;
  isMiniBoss?: boolean;
  bossName?: string;
} | null {
  switch (kind) {
    case 'frost_bomber':
      return { hp: 96, speed: 126, radius: 18, armor: 0 };
    case 'prism_weaver':
      return { hp: 158, speed: 86, radius: 20, armor: 1 };
    case 'lantern_warden':
      return {
        hp: 1380,
        speed: 86,
        radius: 32,
        armor: 2,
        isMiniBoss: true,
        bossName: '霜灯钟守 · 雪镇守夜傀',
      };
    case 'mirror_self':
      return {
        hp: 3150,
        speed: 124,
        radius: 26,
        armor: 3,
        isMiniBoss: true,
        bossName: '镜影 · UNIT-143Ω',
      };
    case 'frost_executioner':
      return {
        hp: 3900,
        speed: 112,
        radius: 34,
        armor: 4,
        isMiniBoss: true,
        bossName: '霜镰织魂 · 极夜行刑官',
      };
    default:
      return null;
  }
}

function canDamagePlayerNow(host: V5EnemyHost): boolean {
  return (
    host.invulnTimer <= 0 &&
    host.dashTimer <= 0 &&
    host.chargeDashTimer <= 0 &&
    host.weaveSlideDashTimer <= 0
  );
}

export function updateV6EnemyAI(
  host: V5EnemyHost,
  e: Enemy,
  baseTarget: Vec2,
  dx: number,
  dy: number,
  d: number,
  dt: number
): { handled: boolean; desiredFacing: number } {
  let desiredFacing = Math.atan2(dy, dx);
  const b = getStageBounds(host.stage);

  // ── 1. 寒晶自爆甲虫 (frost_bomber)：高速贴近引燃晶核自爆，可被击退入怪群反炸破甲！ ──
  if (e.kind === 'frost_bomber') {
    if ((e.bomberFuseTimer ?? 0) > 0) {
      e.bomberFuseTimer = Math.max(0, (e.bomberFuseTimer ?? 0) - dt);
      e.x += (dx / d) * e.speed * 0.42 * dt + e.vx * dt;
      e.y += (dy / d) * e.speed * 0.42 * dt + e.vy * dt;
      if (e.bomberFuseTimer <= 0) {
        const blastR = 96;
        sound.playFireBurst();
        host.shakeMag = Math.max(host.shakeMag, 6.5);
        pushShockwave(host, {
          x: e.x,
          y: e.y,
          radius: 14,
          maxRadius: blastR,
          color: '#ff6b35',
          life: 0.36,
          maxLife: 0.36,
        });
        spawnStyledParticles(host.particles, CAPS.PARTICLES, e.x, e.y, {
          color: '#ff9f1c',
          coreColor: '#ffffff',
          count: 16,
          speed: 240,
          size: 5.5,
          shape: 'shard',
        });
        if (canDamagePlayerNow(host) && dist(host.player, e) < blastR) {
          host.damagePlayerHeart();
        }
        // 同时波及附近怪物，鼓励玩家重拳打飞/扯线拉进怪群引爆！（使用快照防分裂雪球同帧污染迭代）
        const nearSnap = host.enemies.slice();
        for (const near of nearSnap) {
          if (near.id !== e.id && near.hp > 0 && dist(near, e) < blastR + 12) {
            applyDamageToEnemy(host, near, 78, { armorPierce: 1, tag: 'burn' });
          }
        }
        e.hp = 0;
        e.deadProcessed = true;
      }
      return { handled: true, desiredFacing };
    }

    e.x += (dx / d) * e.speed * dt + e.vx * dt;
    e.y += (dy / d) * e.speed * dt + e.vy * dt;
    if (d < 84) {
      e.bomberFuseMax = 0.85;
      e.bomberFuseTimer = 0.85;
      sound.playFrostShrinkTick();
      addPopup(host, e.x, e.y - 24, '甲虫引燃!', '#ff9f1c', 0.94);
    }
    return { handled: true, desiredFacing };
  }

  // ── 2. 棱镜折光蛛卫 (prism_weaver)：拉起队友伤害冰光束 + 发射分裂折光冰球 ──
  if (e.kind === 'prism_weaver') {
    const moveSpd = d < 185 ? -e.speed * 0.72 : d > 315 ? e.speed * 0.95 : 0;
    e.x += ((dx / d) * moveSpd + (-dy / d) * 44) * dt + e.vx * dt;
    e.y += ((dy / d) * moveSpd + (dx / d) * 44) * dt + e.vy * dt;

    // 维持与最近友军的伤害冰光束连接
    let mate = e.beamTargetId
      ? host.enemies.find((o) => o.id === e.beamTargetId && o.hp > 0 && dist(o, e) < 350)
      : undefined;
    if (!mate) {
      let bestD = 330;
      for (const o of host.enemies) {
        if (o.id === e.id || o.hp <= 0 || o.submerged) continue;
        const od = dist(o, e);
        if (od < bestD) {
          bestD = od;
          mate = o;
        }
      }
      e.beamTargetId = mate?.id;
    }

    if (mate) {
      const beamDist = distToSegment(host.player, e, mate);
      if (beamDist < 15) {
        if (host.dashTimer > 0 || host.chargeDashTimer > 0) {
          e.beamTargetId = undefined;
          e.stunTimer = Math.max(e.stunTimer ?? 0, 1.4);
          mate.stunTimer = Math.max(mate.stunTimer ?? 0, 1.2);
          applyDamageToEnemy(host, e, 65, { armorPierce: 1, tag: 'spark' });
          sound.playChargeImpact();
          addPopup(host, host.player.x, host.player.y - 24, '穿断折光束 · 麻痹！', '#72efdd', 1.04);
        } else if (canDamagePlayerNow(host)) {
          host.damagePlayerHeart();
        }
      }
    }

    e.skillTimer -= dt;
    if (e.skillTimer <= 0) {
      e.skillTimer = 3.4;
      const a = Math.atan2(dy, dx);
      if (host.enemyProjectiles.length < CAPS.ENEMY_PROJECTILES) {
        host.enemyProjectiles.push({
          x: e.x + Math.cos(a) * 20,
          y: e.y + Math.sin(a) * 20,
          vx: Math.cos(a) * 215,
          vy: Math.sin(a) * 215,
          radius: 11,
          color: '#72efdd',
          life: 1.35,
          visualKind: 'prism',
          splitOnExpire: true,
        });
      }
    }
    return { handled: true, desiredFacing };
  }

  // ── 3. 第 1 夜守关 Boss：霜灯钟守 (lantern_warden) ──
  if (e.kind === 'lantern_warden') {
    if (!e.enragedPhase && e.hp < e.maxHp * 0.55) {
      e.enragedPhase = true;
      sound.playBossEnrage();
      pushShockwave(host, {
        x: e.x,
        y: e.y,
        radius: 20,
        maxRadius: 210,
        color: '#90e0ef',
        life: 0.45,
        maxLife: 0.45,
      });
      addPopup(host, e.x, e.y - 44, '霜灯钟守狂暴 · 寒铃急鸣', '#72efdd', 1.22);
    }

    // 技能 3 冲撞执行中
    if ((e.bellTelegraph ?? 0) > 0) {
      e.bellTelegraph = Math.max(0, (e.bellTelegraph ?? 0) - dt);
      desiredFacing = e.duelFacingLock ?? desiredFacing;
      if (e.bellTelegraph <= 0) {
        // 冲撞落地：若未被拼招打断，高速冲锋并震出真实伤害寒铃波！
        e.chargeDirX = Math.cos(desiredFacing);
        e.chargeDirY = Math.sin(desiredFacing);
        e.chargeTimer = -0.02;
        e.vx = e.chargeDirX * 370;
        e.vy = e.chargeDirY * 370;
        e.duelStance = 'none';
        e.duelStanceTimer = 0;
        sound.playChargeImpact();
        host.shakeMag = Math.max(host.shakeMag, 6.5);
        pushShockwave(host, {
          x: e.x,
          y: e.y,
          radius: 16,
          maxRadius: 115,
          color: '#72efdd',
          life: 0.36,
          maxLife: 0.36,
        });
        if (canDamagePlayerNow(host) && dist(host.player, e) < 115) {
          host.damagePlayerHeart();
        }
      }
      return { handled: true, desiredFacing };
    }

    const guardSlow = e.duelStance === 'guard_counter' ? 0.38 : 1.0;
    e.x += (dx / d) * e.speed * guardSlow * dt + e.vx * dt;
    e.y += (dy / d) * e.speed * guardSlow * dt + e.vy * dt;
    desiredFacing = e.duelFacingLock ?? desiredFacing;

    e.skillTimer -= dt;
    if (e.skillTimer <= 0 && (!e.duelStance || e.duelStance === 'none')) {
      e.skillTimer = e.enragedPhase ? 3.2 : 4.0;
      const roll = Math.random();
      if (roll < 0.34) {
        // 博弈 1：冰雾提灯正面架势（绕背 / 完美织闪 / 背后扯线破防）
        e.duelStance = 'guard_counter';
        e.duelStanceTimer = 2.15;
        e.duelFacingLock = Math.atan2(dy, dx);
        sound.playFrostShrinkTick();
        addPopup(host, e.x, e.y - 42, '格挡 · 绕背!', '#72efdd', 1.04);
      } else if (roll < 0.68) {
        // 博弈 2：投掷可弹反【霜火灯笼球】+ 侧翼冰弹
        const ba = Math.atan2(dy, dx);
        if (host.enemyProjectiles.length < CAPS.ENEMY_PROJECTILES) {
          host.enemyProjectiles.push({
            x: e.x + Math.cos(ba) * 32,
            y: e.y + Math.sin(ba) * 32,
            vx: Math.cos(ba) * 230,
            vy: Math.sin(ba) * 230,
            radius: 17,
            color: '#ffd166',
            life: 3.4,
            fromBoss: true,
            deflectable: true,
            ownerId: e.id,
            deflectDamage: 245,
            deflectLabel: '反轰霜火灯笼 · 破甲！',
            visualKind: 'lantern',
          });
        }
        const sideOffsets = e.enragedPhase ? [-0.42, -0.22, 0.22, 0.42] : [-0.3, 0.3];
        for (const off of sideOffsets) {
          if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
          host.enemyProjectiles.push({
            x: e.x + Math.cos(ba + off) * 24,
            y: e.y + Math.sin(ba + off) * 24,
            vx: Math.cos(ba + off) * 255,
            vy: Math.sin(ba + off) * 255,
            radius: 7.5,
            color: '#90e0ef',
            life: 2.5,
            fromBoss: true,
          });
        }
        sound.playFireBurst();
        addPopup(host, e.x, e.y - 42, '灯笼 · 弹反!', '#ffd166', 1.04);
      } else {
        // 博弈 3：寒铃震地拼招窗（clash_ready，迎面重击/织步/扯线直接截停破防！）
        e.duelStance = 'clash_ready';
        e.duelStanceTimer = 1.05;
        e.duelFacingLock = Math.atan2(dy, dx);
        e.bellTelegraph = 1.05;
        sound.playFrostShrinkTick();
        addPopup(host, e.x, e.y - 42, '冲撞 · 拼招!', '#ffd166', 1.04);
      }
    }
    return { handled: true, desiredFacing };
  }

  // ── 4. 第 4 夜第二 Boss：镜影 · UNIT-143Ω（自己和自己对打！轮换模拟三把红毛线武器！） ──
  if (e.kind === 'mirror_self') {
    if (!e.mirrorMode) {
      e.mirrorMode =
        host.weapon === 'taut_fist'
          ? 'fist'
          : host.weapon === 'shuttle_needle'
          ? 'shuttle'
          : 'loop';
      e.mirrorModeTimer = 5.6;
      e.mirrorScarfTrail = [];
      e.mirrorNeedles = [];
    }
    if (!e.enragedPhase && e.hp < e.maxHp * 0.5) {
      e.enragedPhase = true;
      sound.playBossEnrage();
      pushShockwave(host, {
        x: e.x,
        y: e.y,
        radius: 20,
        maxRadius: 230,
        color: '#00f5d4',
        life: 0.48,
        maxLife: 0.48,
      });
      addPopup(host, e.x, e.y - 46, '镜影超频 · 三形态连携加速', '#00f5d4', 1.24);
      host.onMirrorSelfEvent?.(e, 'enrage');
    }

    // 实时处理已钉场的冰蓝飞针（倒计时归零后猛扯收线，割裂连线上的玩家！）
    if (e.mirrorNeedles && e.mirrorNeedles.length > 0) {
      let yankNow = false;
      for (const mn of e.mirrorNeedles) {
        mn.timer -= dt;
        if (mn.timer <= 0) yankNow = true;
      }
      if (yankNow) {
        const pulled = e.mirrorNeedles;
        e.mirrorNeedles = [];
        sound.playDash();
        host.shakeMag = Math.max(host.shakeMag, 6.5);
        let hitPlayerByWire = false;
        for (const mn of pulled) {
          if (host.threadSlashes.length < CAPS.THREAD_SLASHES) {
            host.threadSlashes.push({
              x1: mn.x,
              y1: mn.y,
              x2: e.x,
              y2: e.y,
              color: '#00f5d4',
              life: 0.34,
              maxLife: 0.34,
            });
          }
          if (distToSegment(host.player, mn, e) < 22) {
            hitPlayerByWire = true;
          }
        }
        if (!hitPlayerByWire && pulled.length >= 2) {
          const poly = [e, ...pulled];
          if (pointInPolygon(host.player, poly)) hitPlayerByWire = true;
        }
        if (hitPlayerByWire && canDamagePlayerNow(host)) {
          host.damagePlayerHeart();
          addPopup(host, host.player.x, host.player.y - 34, '被镜影扯线割中！', '#72efdd', 1.12);
        }
      }
    }

    // 形态轮换倒计时
    e.mirrorModeTimer = (e.mirrorModeTimer ?? 5.5) - dt;
    if (e.mirrorModeTimer <= 0 && (e.mirrorFistTelegraph ?? 0) <= 0) {
      const nextMap: Record<'loop' | 'fist' | 'shuttle', 'loop' | 'fist' | 'shuttle'> = {
        loop: 'fist',
        fist: 'shuttle',
        shuttle: 'loop',
      };
      e.mirrorMode = nextMap[e.mirrorMode];
      e.mirrorModeTimer = e.enragedPhase ? 4.4 : 5.4;
      e.mirrorScarfTrail = [];
      const modeName =
        e.mirrorMode === 'loop'
          ? '霜环围巾 · 绕身画圈'
          : e.mirrorMode === 'fist'
          ? '霜弦重拳 · 蓄力拼招'
          : '霜梭织针 · 钉针扯线';
      addPopup(host, e.x, e.y - 44, `镜影切态：${modeName}`, '#72efdd', 1.18);
    }

    // ── 形态 A：【霜环围巾】绕着玩家高速滑行画蓝圈，闭合绞杀（玩家可用三武器截断蓝线破防！）──
    if (e.mirrorMode === 'loop') {
      const orbitSpd = e.speed * (e.enragedPhase ? 1.55 : 1.38);
      const orbitDir = e.id % 2 === 0 ? 1 : -1;
      const radialPush = d > 135 ? 0.55 : d < 88 ? -0.45 : 0.08;
      const mvX = (dx / d) * radialPush + (-dy / d) * orbitDir * 0.92;
      const mvY = (dy / d) * radialPush + (dx / d) * orbitDir * 0.92;
      const mvL = Math.hypot(mvX, mvY) || 1;
      e.x += (mvX / mvL) * orbitSpd * dt + e.vx * dt;
      e.y += (mvY / mvL) * orbitSpd * dt + e.vy * dt;
      desiredFacing = Math.atan2(mvY, mvX);

      if (!e.mirrorScarfTrail) e.mirrorScarfTrail = [];
      const last = e.mirrorScarfTrail[e.mirrorScarfTrail.length - 1];
      if (!last || dist(last, e) >= 12) {
        e.mirrorScarfTrail.push({ x: e.x, y: e.y });
        if (e.mirrorScarfTrail.length > 36) e.mirrorScarfTrail.shift();
      }

      // 玩家轻跃/冲刺直接穿过镜影的幽蓝围巾亦可斩断破防！
      if ((host.dashTimer > 0 || host.chargeDashTimer > 0) && e.mirrorScarfTrail.length >= 4) {
        for (let i = 0; i < e.mirrorScarfTrail.length - 1; i++) {
          if (distToSegment(host.player, e.mirrorScarfTrail[i], e.mirrorScarfTrail[i + 1]) < 20) {
            e.mirrorScarfTrail = [];
            triggerBossDuelStagger(host, e, '冲刺斩断镜线 · 破防！', 200, 2);
            return { handled: true, desiredFacing };
          }
        }
      }

      // 镜影画满一圈准备收口绞杀！
      if (e.mirrorScarfTrail.length >= 22 && e.mirrorModeTimer < 1.35) {
        const poly = [...e.mirrorScarfTrail, { x: e.x, y: e.y }];
        const playerTrapped = pointInPolygon(host.player, poly);
        e.mirrorScarfTrail = [];
        e.mirrorModeTimer = 0.25;
        sound.playFireBurst();
        host.shakeMag = Math.max(host.shakeMag, 7.5);
        pushShockwave(host, {
          x: host.player.x,
          y: host.player.y,
          radius: 18,
          maxRadius: 145,
          color: '#00f5d4',
          life: 0.42,
          maxLife: 0.42,
        });
        if (playerTrapped && canDamagePlayerNow(host)) {
          host.damagePlayerHeart();
          addPopup(host, host.player.x, host.player.y - 34, '被镜影反包成圈！', '#00f5d4', 1.18);
        }
      }
      return { handled: true, desiredFacing };
    }

    // ── 形态 B：【霜弦重拳】减速蓄力蓝色 110° 扇形重拳（亮 clash_ready 黄金拼招窗！）──
    if (e.mirrorMode === 'fist') {
      if ((e.mirrorFistTelegraph ?? 0) > 0) {
        e.mirrorFistTelegraph = Math.max(0, (e.mirrorFistTelegraph ?? 0) - dt);
        desiredFacing = e.mirrorFistAngle ?? desiredFacing;
        e.x += Math.cos(desiredFacing) * e.speed * 0.28 * dt;
        e.y += Math.sin(desiredFacing) * e.speed * 0.28 * dt;
        if (e.mirrorFistTelegraph <= 0) {
          // 突进重拳轰击！
          const ang = e.mirrorFistAngle ?? desiredFacing;
          e.x = Math.max(b.minX + 16, Math.min(b.maxX - 16, e.x + Math.cos(ang) * 110));
          e.y = Math.max(b.minY + 16, Math.min(b.maxY - 16, e.y + Math.sin(ang) * 110));
          e.duelStance = 'none';
          e.duelStanceTimer = 0;
          sound.playChargeImpact();
          host.shakeMag = Math.max(host.shakeMag, 8.5);
          if (host.meleeArcs.length < CAPS.MELEE_ARCS) {
            host.meleeArcs.push({
              x: e.x,
              y: e.y,
              angle: ang,
              radius: 142,
              arcSpan: Math.PI * 0.65,
              color: '#00f5d4',
              life: 0.34,
              maxLife: 0.34,
              isHeavy: true,
            });
          }
          const pd = dist(host.player, e);
          const pAng = Math.atan2(host.player.y - e.y, host.player.x - e.x);
          if (
            canDamagePlayerNow(host) &&
            pd < 146 &&
            Math.abs(normalizeAngleDiff(pAng, ang)) <= Math.PI * 0.38
          ) {
            host.damagePlayerHeart();
          }
          // 顺势在前方落 3 枚余波冰锥
          for (const off of [-0.28, 0, 0.28]) {
            if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
            host.enemyProjectiles.push({
              x: e.x + Math.cos(ang + off) * 26,
              y: e.y + Math.sin(ang + off) * 26,
              vx: Math.cos(ang + off) * 290,
              vy: Math.sin(ang + off) * 290,
              radius: 8,
              color: '#72efdd',
              life: 2.2,
              fromBoss: true,
            });
          }
        }
        return { handled: true, desiredFacing };
      }

      e.x += (dx / d) * e.speed * 1.18 * dt + e.vx * dt;
      e.y += (dy / d) * e.speed * 1.18 * dt + e.vy * dt;
      e.skillTimer -= dt;
      if (e.skillTimer <= 0 || d < 165) {
        e.skillTimer = e.enragedPhase ? 2.2 : 2.8;
        e.mirrorFistTelegraph = e.enragedPhase ? 0.92 : 1.08;
        e.mirrorFistAngle = Math.atan2(dy, dx);
        e.duelStance = 'clash_ready';
        e.duelStanceTimer = e.mirrorFistTelegraph;
        e.duelFacingLock = e.mirrorFistAngle;
        sound.playFrostShrinkTick();
        addPopup(host, e.x, e.y - 42, '蓄力 · 拼招!', '#ffd166', 1.06);
      }
      return { handled: true, desiredFacing };
    }

    // ── 形态 C：【霜梭织针】中距布下 3~4 根冰蓝飞针 + 可弹反镜像心核球 ──
    const moveSpd = d < 190 ? -e.speed * 0.78 : d > 310 ? e.speed * 1.05 : 0;
    e.x += ((dx / d) * moveSpd + (-dy / d) * 65) * dt + e.vx * dt;
    e.y += ((dy / d) * moveSpd + (dx / d) * 65) * dt + e.vy * dt;
    e.skillTimer -= dt;
    if (e.skillTimer <= 0 && (!e.mirrorNeedles || e.mirrorNeedles.length === 0)) {
      e.skillTimer = e.enragedPhase ? 2.6 : 3.2;
      const pinCount = e.enragedPhase ? 4 : 3;
      const baseAng = Math.atan2(dy, dx);
      e.mirrorNeedles = [];
      for (let i = 0; i < pinCount; i++) {
        const a = baseAng + (i - (pinCount - 1) * 0.5) * 0.62;
        const distOut = Math.min(310, Math.max(150, d + 55));
        const nx = Math.max(b.minX + 26, Math.min(b.maxX - 26, e.x + Math.cos(a) * distOut));
        const ny = Math.max(b.minY + 26, Math.min(b.maxY - 26, e.y + Math.sin(a) * distOut));
        e.mirrorNeedles.push({ x: nx, y: ny, timer: 1.55, maxTimer: 1.55 });
        spawnParticles(host, nx, ny, '#72efdd', 6, 110, 3.6);
      }
      // 同步射出 1 枚可弹反【镜像心核球】供三武器弹反破防！
      if (host.enemyProjectiles.length < CAPS.ENEMY_PROJECTILES) {
        host.enemyProjectiles.push({
          x: e.x + Math.cos(baseAng) * 28,
          y: e.y + Math.sin(baseAng) * 28,
          vx: Math.cos(baseAng) * 255,
          vy: Math.sin(baseAng) * 255,
          radius: 17,
          color: '#ffd166',
          life: 3.4,
          fromBoss: true,
          deflectable: true,
          ownerId: e.id,
          deflectDamage: 290,
          deflectLabel: '反轰镜像心核 · 崩甲！',
          visualKind: 'orb',
        });
      }
      sound.playDash();
      addPopup(host, e.x, e.y - 42, '布针 · 弹反!', '#ffd166', 1.06);
    }
    return { handled: true, desiredFacing };
  }

  // ── 5. 第 5 夜第二 Boss：霜镰织魂 · 极夜行刑官 (frost_executioner) ──
  if (e.kind === 'frost_executioner') {
    if (!e.enragedPhase && e.hp < e.maxHp * 0.5) {
      e.enragedPhase = true;
      sound.playBossEnrage();
      addPopup(host, e.x, e.y - 46, '行刑官狂暴 · 双镰连环追猎', '#ff758f', 1.24);
    }

    // 寒渊锁链拼招蓄力结束：未被打断则把玩家向内拉拽并发动双镰交叉斩！
    if ((e.bellTelegraph ?? 0) > 0) {
      e.bellTelegraph = Math.max(0, (e.bellTelegraph ?? 0) - dt);
      desiredFacing = e.duelFacingLock ?? desiredFacing;
      if (e.bellTelegraph <= 0) {
        e.duelStance = 'none';
        e.duelStanceTimer = 0;
        if (d < 340 && host.dashTimer <= 0 && host.chargeDashTimer <= 0 && host.weaveSlideDashTimer <= 0) {
          host.player.x = Math.max(
            b.minX,
            Math.min(b.maxX, host.player.x + ((e.x - host.player.x) / d) * Math.min(95, d * 0.45))
          );
          host.player.y = Math.max(
            b.minY,
            Math.min(b.maxY, host.player.y + ((e.y - host.player.y) / d) * Math.min(95, d * 0.45))
          );
          resolvePillarCollisions(host.player, 15, host.stage);
        }
        sound.playChargeImpact();
        host.shakeMag = Math.max(host.shakeMag, 8.5);
        pushShockwave(host, {
          x: e.x,
          y: e.y,
          radius: 18,
          maxRadius: 132,
          color: '#ff5d8f',
          life: 0.38,
          maxLife: 0.38,
        });
        if (canDamagePlayerNow(host) && dist(host.player, e) < 130) {
          host.damagePlayerHeart();
        }
      }
      return { handled: true, desiredFacing };
    }

    const prevStance = e.duelStance;
    const flankSpd = e.duelStance === 'guard_counter' ? 0.45 : 1.0;
    const strafe = Math.sin(e.animPhase * 0.9) * 52;
    e.x += ((dx / d) * e.speed * flankSpd + (-dy / d) * strafe) * dt + e.vx * dt;
    e.y += ((dy / d) * e.speed * flankSpd + (dx / d) * strafe) * dt + e.vy * dt;
    desiredFacing = e.duelFacingLock ?? desiredFacing;

    // 旋风反刃架势结束收尾释放贴身寒斩波
    if (prevStance === 'guard_counter' && (e.duelStanceTimer ?? 0) <= dt * 1.5) {
      pushShockwave(host, {
        x: e.x,
        y: e.y,
        radius: 18,
        maxRadius: 118,
        color: '#72efdd',
        life: 0.34,
        maxLife: 0.34,
      });
      if (canDamagePlayerNow(host) && dist(host.player, e) < 116) {
        host.damagePlayerHeart();
      }
    }

    e.skillTimer -= dt;
    if (e.skillTimer <= 0 && (!e.duelStance || e.duelStance === 'none')) {
      e.skillTimer = e.enragedPhase ? 3.1 : 3.9;
      const roll = Math.random();
      if (roll < 0.35) {
        // 博弈 1：旋风双镰反刃架势（guard_counter）
        e.duelStance = 'guard_counter';
        e.duelStanceTimer = 2.05;
        e.duelFacingLock = Math.atan2(dy, dx);
        sound.playFrostShrinkTick();
        addPopup(host, e.x, e.y - 44, '反刃 · 绕背!', '#ff758f', 1.06);
      } else if (roll < 0.72) {
        // 博弈 2：甩出可弹反【回旋霜镰】（飞出后折返，两段飞行皆可弹反！）
        const ba = Math.atan2(dy, dx);
        const offsets = e.enragedPhase ? [-0.22, 0.22] : [0];
        for (const off of offsets) {
          if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
          host.enemyProjectiles.push({
            x: e.x + Math.cos(ba + off) * 34,
            y: e.y + Math.sin(ba + off) * 34,
            vx: Math.cos(ba + off) * 340,
            vy: Math.sin(ba + off) * 340,
            radius: 19,
            color: '#72efdd',
            life: 3.2,
            fromBoss: true,
            deflectable: true,
            ownerId: e.id,
            deflectDamage: 300,
            deflectLabel: '反斩回旋霜镰 · 破甲！',
            visualKind: 'scythe',
            boomerangReturnToId: e.id,
            boomerangAge: 0,
          });
        }
        sound.playDash();
        addPopup(host, e.x, e.y - 44, '霜镰 · 弹反!', '#ffd166', 1.06);
      } else {
        // 博弈 3：寒渊锁链拖曳（clash_ready 黄金拼招窗！）
        e.duelStance = 'clash_ready';
        e.duelStanceTimer = 1.05;
        e.duelFacingLock = Math.atan2(dy, dx);
        e.bellTelegraph = 1.05;
        sound.playFrostShrinkTick();
        addPopup(host, e.x, e.y - 44, '锁链 · 拼招!', '#ffd166', 1.06);
      }
    }
    return { handled: true, desiredFacing };
  }

  return { handled: false, desiredFacing };
}
