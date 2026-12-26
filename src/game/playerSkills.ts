import { sound } from '../audio/soundEngine';
import { KEEPSAKE_MAP } from '../data/roguelikeData';
import { computePolygonMetrics, dist } from '../math/loopGeometry';
import { getPlayerSpoolAnchor } from '../render/topDownSprites';
import { KeepsakeId } from '../types';
import {
  LoopWorldContext,
  addPopup,
  addSparkStacks,
  applyBurn,
  applyDamageToEnemy,
  fireCrossStarBeam,
  fireHomingBolts,
  pushShockwave,
  resolveClosedLoop,
  resolveIronFistStrike,
  spawnParticles,
} from './loopResolver';

export interface SkillHost extends LoopWorldContext {
  activeCds: Record<KeepsakeId, number>;
  tempLengthBonus: number;
  tempLengthTimer: number;
  trail: { x: number; y: number }[];
  yarnBrokenTimer: number;
  usesScarf: boolean;
  turretOrbitAngle: number;
  turretFireCd: number;
  ironFistCombo: number;
  ironFistAutoCd: number;
  phase: string;
}

export function castBodyKeepsakeActive(host: SkillHost, id: KeepsakeId): boolean {
  if (host.phase !== 'playing' && host.phase !== 'finale_p1') return false;
  if (id === 'pen') return castLightningCloseOrFlashPunch(host);
  if (!host.bodyKeepsakes.has(id) || host.activeCds[id] > 0) return false;

  const def = KEEPSAKE_MAP[id];
  host.activeCds[id] = def.activeSkillCd;
  sound.playGadgetCast(def.slotKey);

  switch (id) {
    case 'lantern':
      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 18,
        maxRadius: 210,
        color: '#ff9f1c',
        life: 0.38,
        maxLife: 0.38,
      });
      for (const e of host.enemies) {
        if (e.hp <= 0) continue;
        const d = dist(e, host.player);
        if (d < 210) {
          applyBurn(e, 4.0, 26);
          applyDamageToEnemy(host, e, 48, { armorPierce: 1, tag: 'burn' });
          e.vx += ((e.x - host.player.x) / (d || 1)) * 270;
          e.vy += ((e.y - host.player.y) / (d || 1)) * 270;
        }
      }
      for (const v of host.villagers) {
        if (!v.saved && !v.frozenLost) v.warmth = Math.min(100, v.warmth + 35);
      }
      addPopup(host, host.player.x, host.player.y - 28, '[1] 提灯破甲火环', '#ff9f1c', 1.12);
      break;
    case 'palette':
      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 18,
        maxRadius: 245,
        color: '#ff5d8f',
        life: 0.4,
        maxLife: 0.4,
      });
      for (const e of host.enemies) {
        if (dist(e, host.player) < 245) {
          e.paintMarked = true;
          e.frozenTimer = Math.max(e.frozenTimer, 1.0);
        }
      }
      addPopup(host, host.player.x, host.player.y - 28, '[2] 彩墨印染 ×1.45', '#ff5d8f', 1.12);
      break;
    case 'musicbox':
      host.ghostSpeedTimer = Math.max(host.ghostSpeedTimer, 2.2);
      host.enemyProjectiles = host.enemyProjectiles.filter((ep) => dist(ep, host.player) > 220);
      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 18,
        maxRadius: 200,
        color: '#ffd166',
        life: 0.34,
        maxLife: 0.34,
      });
      for (const e of host.enemies) {
        const d = dist(e, host.player);
        if (d < 200) {
          e.vx += ((e.x - host.player.x) / (d || 1)) * 300;
          e.vy += ((e.y - host.player.y) / (d || 1)) * 300;
        }
      }
      addPopup(host, host.player.x, host.player.y - 28, '[3] 音浪清弹疾行', '#ffd166', 1.12);
      break;
    case 'mirror':
      fireHomingBolts(host, host.player, 8, 34, '#90e0ef', 1.0, { pierce: 1 });
      addPopup(host, host.player.x, host.player.y - 28, '[4] 破冰星芒齐射', '#90e0ef', 1.12);
      break;
    case 'watch':
      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 24,
        maxRadius: 480,
        color: '#72efdd',
        life: 0.45,
        maxLife: 0.45,
      });
      for (const e of host.enemies) e.frozenTimer = Math.max(e.frozenTimer, 2.4);
      for (const ep of host.enemyProjectiles) {
        ep.vx *= 0.25;
        ep.vy *= 0.25;
      }
      addPopup(host, host.player.x, host.player.y - 28, '[5] 怀表凝时 2.4s', '#72efdd', 1.18);
      break;
    case 'diary':
      host.tempLengthBonus = 220;
      host.tempLengthTimer = 4.5;
      addPopup(
        host,
        host.player.x,
        host.player.y - 28,
        host.usesScarf ? '[6] 纺锤超展 +220px' : '[6] 铁拳超展领域',
        '#ffd166',
        1.15
      );
      break;
    case 'map': {
      const target = host.enemies[0] ?? host.player;
      fireCrossStarBeam(host, target, 62);
      addPopup(host, target.x, target.y - 28, '[7] 星轨十字雷罚', '#ffd166', 1.16);
      break;
    }
  }
  host.onHudDirty?.();
  return true;
}

export function castLightningCloseOrFlashPunch(host: SkillHost): boolean {
  const knotHasPen = host.knots.some((k) => k.keepsakeId === 'pen');
  const bodyHasPen = host.bodyKeepsakes.has('pen');
  const freeVoltUnlock = host.doctrine === 'volt_cutter' && host.doctrineTier >= 2;
  if (!knotHasPen && !bodyHasPen && !freeVoltUnlock) return false;
  if (host.activeCds.pen > 0) return false;

  const cd = knotHasPen ? 3.0 : freeVoltUnlock ? 4.2 : 6.0;

  // 【铁拳燃芯】专属形态：[E] 化作闪现穿屏天穹雷拳！
  if (!host.usesScarf) {
    host.activeCds.pen = cd;
    sound.playGadgetCast(8);
    const startX = host.player.x;
    const startY = host.player.y;
    host.player.x = Math.max(125, Math.min(1155, host.player.x + Math.cos(host.playerAngle) * 210));
    host.player.y = Math.max(125, Math.min(595, host.player.y + Math.sin(host.playerAngle) * 210));
    host.lightningBolts.push({
      x1: startX,
      y1: startY,
      x2: host.player.x,
      y2: host.player.y,
      color: '#00f5d4',
      life: 0.28,
      maxLife: 0.28,
    });
    resolveIronFistStrike(host, true, true);
    host.onHudDirty?.();
    return true;
  }

  if (host.trail.length < 8 || host.yarnBrokenTimer > 0) return false;
  host.activeCds.pen = cd;
  sound.playGadgetCast(8);

  const spool = getPlayerSpoolAnchor(host.player, host.playerVel);
  const poly = [...host.trail, spool, { ...host.trail[0] }];
  const metrics = computePolygonMetrics(poly);
  if (metrics.area > 680) {
    resolveClosedLoop(
      host,
      { polygon: poly, intersection: { ...host.trail[0] }, cutIndex: 0, ...metrics },
      true
    );
    host.trail = [spool];
    host.onHudDirty?.();
    return true;
  }
  return false;
}

/**
 * 更新自律发条浮游星体（clockwork_turret 流派）+ 铁拳近战自动节奏拳 + 八音盒自动副武
 */
export function updateAutonomousDoctrines(host: SkillHost, dt: number): void {
  if (host.phase !== 'playing' && host.phase !== 'finale_p1') return;

  // 1. 铁拳燃芯：自动节奏拳风（贴身无需狂点，点左键还能主动提前重击！）
  if (!host.usesScarf) {
    host.ironFistAutoCd -= dt;
    const hasCloseTarget =
      host.enemies.some((e) => e.hp > 0 && dist(e, host.player) < 118) ||
      host.villagers.some((v) => !v.saved && !v.frozenLost && dist(v, host.player) < 105);
    if (host.ironFistAutoCd <= 0 && hasCloseTarget) {
      const interval = host.doctrineTier >= 2 ? 0.42 : 0.54;
      host.ironFistAutoCd = interval;
      host.ironFistCombo++;
      const heavyEvery = host.doctrineTier >= 3 ? 2 : 3;
      const isHeavy = host.ironFistCombo % heavyEvery === 0;
      resolveIronFistStrike(host, isHeavy, false);
    }
  }

  // 2. 八音盒觉醒副武（任意流派通用，含铁拳流！）
  for (let idx = 0; idx < host.knots.length; idx++) {
    const knot = host.knots[idx];
    if (knot.pulseTimer > 0) knot.pulseTimer = Math.max(0, knot.pulseTimer - dt);
    if (knot.keepsakeId !== 'musicbox') continue;

    knot.autoFireCd -= dt;
    if (knot.autoFireCd <= 0 && host.enemies.length > 0) {
      knot.autoFireCd = 0.8;
      knot.pulseTimer = 0.35;
      let pos = host.player;
      if (host.usesScarf && host.trail.length > 3) {
        const anchorIdx = Math.max(
          0,
          Math.floor(host.trail.length * (1 - (idx + 1) / (host.knots.length + 1)))
        );
        pos = host.trail[anchorIdx] ?? host.player;
      }
      fireHomingBolts(host, pos, 2 + knot.stars, 24 * knot.stars, '#ffd166', 0.25, {
        sparkApply: true,
        pierce: 1,
      });
    }
  }

  // 3. 【发条浮游·星阵弹幕】流派：伙伴星体绕身旋转、齐射元素弹、Lv2 切割挡弹！
  if (host.doctrine === 'clockwork_turret') {
    if (host.turretOverdriveTimer > 0) {
      host.turretOverdriveTimer = Math.max(0, host.turretOverdriveTimer - dt);
    }
    const orbitSpeed = host.turretOverdriveTimer > 0 ? 4.8 : 2.6;
    host.turretOrbitAngle += orbitSpeed * dt;
    const starCount = Math.max(1, host.knots.length) + (host.doctrineTier >= 3 ? 2 : 0);
    const orbitR = 62;

    // Lv2+ 实体旋转切割：撞伤贴身怪 + 拦截冰锥弹幕！
    if (host.doctrineTier >= 2) {
      for (let i = 0; i < starCount; i++) {
        const a = host.turretOrbitAngle + (i / starCount) * Math.PI * 2;
        const sx = host.player.x + Math.cos(a) * orbitR;
        const sy = host.player.y + Math.sin(a) * orbitR;
        host.enemyProjectiles = host.enemyProjectiles.filter((ep) => dist(ep, { x: sx, y: sy }) > 22);
        for (const e of host.enemies) {
          if (e.hp > 0 && e.grazeCd <= 0 && dist(e, { x: sx, y: sy }) < e.radius + 14) {
            e.grazeCd = 0.38;
            applyDamageToEnemy(host, e, 22 + host.doctrineTier * 8, { armorPierce: 0, tag: 'spark' });
            addSparkStacks(host, e, 1, 48);
            spawnParticles(host, sx, sy, '#ffd166', 4, 95, 3.2);
          }
        }
      }
    }

    host.turretFireCd -= dt;
    const fireCd = host.turretOverdriveTimer > 0 ? 0.45 : 1.05;
    if (host.turretFireCd <= 0 && host.enemies.length > 0) {
      host.turretFireCd = fireCd;
      const hasBurn = host.knots.some((k) => k.keepsakeId === 'lantern' || k.companionId === 'match_girl');
      const hasPaint = host.knots.some((k) => k.keepsakeId === 'palette' || k.companionId === 'painter');
      const hasChill = host.knots.some((k) => k.keepsakeId === 'mirror' || k.companionId === 'grandpa');

      for (let i = 0; i < starCount; i++) {
        const a = host.turretOrbitAngle + (i / starCount) * Math.PI * 2;
        const pos = {
          x: host.player.x + Math.cos(a) * orbitR,
          y: host.player.y + Math.sin(a) * orbitR,
        };
        fireHomingBolts(
          host,
          pos,
          1,
          24 + host.doctrineTier * 10,
          hasBurn ? '#ff8c42' : hasPaint ? '#ff5d8f' : '#ffd166',
          hasChill ? 0.9 : 0.2,
          {
            burnSec: hasBurn ? 3.0 : undefined,
            paintApply: hasPaint,
            sparkApply: true,
            pierce: host.doctrineTier >= 3 ? 2 : 1,
          }
        );
      }
    }
  }
}
