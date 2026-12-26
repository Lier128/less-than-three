import { sound } from '../audio/soundEngine';
import { getCompanionDyeColor, getCompanionDyeElement } from '../data/knotSynergy';
import { KEEPSAKE_MAP } from '../data/roguelikeData';
import { computePolygonMetrics, dist } from '../math/loopGeometry';
import { getPlayerSpoolAnchor } from '../render/topDownSprites';
import { BoundKnot, KeepsakeId } from '../types';
import {
  LoopWorldContext,
  addPopup,
  addSparkStacks,
  applyBossSafeFreeze,
  applyBurn,
  applyDamageToEnemy,
  detonateNearbyPaintedZones,
  fireCrossStarBeam,
  fireHomingBolts,
  pushShockwave,
  resolveClosedLoop,
  spawnParticles,
} from './loopResolver';
import { recallShuttleNeedles, resolveTautFistHeavySlam, updateShuttleNeedles } from './weaponActions';

export interface SkillHost extends LoopWorldContext {
  activeCds: Record<KeepsakeId, number>;
  tempLengthBonus: number;
  tempLengthTimer: number;
  yarnCutImmunityTimer: number;
  trail: { x: number; y: number }[];
  yarnBrokenTimer: number;
  usesScarf: boolean;
  phase: string;
}

export function castBodyKeepsakeActive(host: SkillHost, id: KeepsakeId): boolean {
  if (host.phase !== 'playing' && host.phase !== 'finale_p1') return false;
  if (id === 'pen') return castLightningSpecial(host);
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
          applyBurn(e, 4.0, 24);
          applyDamageToEnemy(host, e, 44, { armorPierce: 1, tag: 'burn' });
          e.vx += ((e.x - host.player.x) / (d || 1)) * 250;
          e.vy += ((e.y - host.player.y) / (d || 1)) * 250;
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
      addPopup(host, host.player.x, host.player.y - 28, '[2] 彩墨印染', '#ff5d8f', 1.12);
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
          e.vx += ((e.x - host.player.x) / (d || 1)) * 270;
          e.vy += ((e.y - host.player.y) / (d || 1)) * 270;
        }
      }
      addPopup(host, host.player.x, host.player.y - 28, '[3] 音浪清弹疾行', '#ffd166', 1.12);
      break;
    case 'mirror':
      fireHomingBolts(host, host.player, 6, 30, '#90e0ef', 1.0, { pierce: 1 });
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
      for (const e of host.enemies) applyBossSafeFreeze(e, 2.4);
      for (const ep of host.enemyProjectiles) {
        ep.vx *= 0.25;
        ep.vy *= 0.25;
      }
      addPopup(host, host.player.x, host.player.y - 28, '[5] 怀表凝时 2.4s', '#72efdd', 1.18);
      break;
    case 'diary':
      host.tempLengthBonus = 200;
      host.tempLengthTimer = 4.5;
      addPopup(
        host,
        host.player.x,
        host.player.y - 28,
        host.usesScarf ? '[6] 纺锤超展 +200px' : '[6] 红线超展领域',
        '#ffd166',
        1.15
      );
      break;
    case 'map': {
      const target = host.enemies[0] ?? host.player;
      fireCrossStarBeam(host, target, 54);
      addPopup(host, target.x, target.y - 28, '[7] 星轨十字雷罚', '#ffd166', 1.16);
      break;
    }
  }
  host.onHudDirty?.();
  return true;
}

function triggerPenHolderInstantAssist(host: SkillHost, penKnot: BoundKnot): void {
  const starBonus = 1 + (penKnot.stars - 1) * 0.25;
  switch (penKnot.companionId) {
    case 'forester': {
      // 知音专精【护林雷棘】：3.5s 金丝免剪 + 185px 荆棘破甲震波！
      host.yarnCutImmunityTimer = Math.max(host.yarnCutImmunityTimer, 3.5);
      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 16,
        maxRadius: 185,
        color: '#90be6d',
        life: 0.34,
        maxLife: 0.34,
      });
      for (const e of host.enemies) {
        if (e.hp > 0 && dist(e, host.player) < 185) {
          applyDamageToEnemy(host, e, Math.round(52 * starBonus), { armorPierce: 1, tag: 'impact' });
        }
      }
      addPopup(host, host.player.x, host.player.y - 30, '护林雷棘 · 免剪破甲！', '#90be6d', 1.04);
      break;
    }
    case 'shiba': {
      for (const e of host.enemies) {
        if (e.hp > 0 && dist(e, host.player) < 250) {
          e.vx += (host.player.x - e.x) * 2.6;
          e.vy += (host.player.y - e.y) * 2.6;
        }
      }
      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 210,
        maxRadius: 34,
        color: '#f4b942',
        life: 0.3,
        maxLife: 0.3,
      });
      addPopup(host, host.player.x, host.player.y - 30, '瞬发聚怪雷！', '#f4b942', 1.02);
      break;
    }
    case 'grandpa':
    case 'sculptor': {
      host.enemyProjectiles = host.enemyProjectiles.filter((ep) => dist(ep, host.player) > 195);
      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 16,
        maxRadius: 195,
        color: '#72efdd',
        life: 0.34,
        maxLife: 0.34,
      });
      for (const e of host.enemies) {
        if (e.hp > 0 && dist(e, host.player) < 195) {
          e.frozenTimer = Math.max(e.frozenTimer, 1.4 * starBonus);
        }
      }
      addPopup(host, host.player.x, host.player.y - 30, '瞬发冰封清弹雷！', '#72efdd', 1.02);
      break;
    }
    case 'match_girl': {
      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 16,
        maxRadius: 195,
        color: '#ff7b29',
        life: 0.34,
        maxLife: 0.34,
      });
      for (const e of host.enemies) {
        if (e.hp > 0 && dist(e, host.player) < 195) {
          applyBurn(e, 3.6, 26);
          applyDamageToEnemy(host, e, Math.round(42 * starBonus), { armorPierce: 1, tag: 'burn' });
        }
      }
      addPopup(host, host.player.x, host.player.y - 30, '瞬发融甲烈焰雷！', '#ff7b29', 1.02);
      break;
    }
    case 'painter': {
      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 16,
        maxRadius: 230,
        color: '#ff5d8f',
        life: 0.34,
        maxLife: 0.34,
      });
      for (const e of host.enemies) {
        if (e.hp > 0 && dist(e, host.player) < 230) {
          e.paintMarked = true;
        }
      }
      detonateNearbyPaintedZones(host, host.player, 220, Math.round(46 * starBonus));
      addPopup(host, host.player.x, host.player.y - 30, '瞬发泼墨连爆雷！', '#ff5d8f', 1.02);
      break;
    }
    default: {
      host.ghostSpeedTimer = Math.max(host.ghostSpeedTimer, 1.8);
      for (const e of host.enemies) {
        if (e.hp > 0 && dist(e, host.player) < 210) {
          addSparkStacks(host, e, 2, Math.round(48 * starBonus));
        }
      }
      addPopup(host, host.player.x, host.player.y - 30, '瞬发疾电超频！', '#ffd166', 1.02);
      break;
    }
  }
}

export function castLightningSpecial(host: SkillHost): boolean {
  const penKnot = host.knots.find((k) => k.keepsakeId === 'pen');
  const knotHasPen = !!penKnot;
  const bodyHasPen = host.bodyKeepsakes.has('pen');
  if (
    host.weapon === 'shuttle_needle' &&
    host.tetheredNeedles.length > 0 &&
    ((!knotHasPen && !bodyHasPen) || host.activeCds.pen > 0)
  ) {
    return recallShuttleNeedles(host, false);
  }
  if (!knotHasPen && !bodyHasPen) return false;
  if (host.activeCds.pen > 0) return false;

  const cd = penKnot
    ? penKnot.stars >= 3
      ? 2.3
      : penKnot.stars === 2
      ? 2.7
      : 3.2
    : 6.0;

  const finalizePenAssist = () => {
    if (penKnot) triggerPenHolderInstantAssist(host, penKnot);
    if (host.activeDuos.includes('domino_echo')) {
      detonateNearbyPaintedZones(host, host.player, 225, 48);
    }
  };

  if (host.weapon === 'taut_fist') {
    host.activeCds.pen = cd;
    sound.playGadgetCast(8);
    finalizePenAssist();
    resolveTautFistHeavySlam(host, 1.0, true);
    host.onHudDirty?.();
    return true;
  }

  if (host.weapon === 'shuttle_needle') {
    if (host.tetheredNeedles.length === 0) return false;
    host.activeCds.pen = cd;
    sound.playGadgetCast(8);
    finalizePenAssist();
    recallShuttleNeedles(host, true);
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
    finalizePenAssist();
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

export function updateAutonomousSystems(host: SkillHost, dt: number): void {
  if (host.phase !== 'playing' && host.phase !== 'finale_p1') return;

  if (host.weapon === 'shuttle_needle') {
    updateShuttleNeedles(host, dt);
  }

  if (host.delayedEchoes.length > 0) {
    const stillWaiting = [];
    for (const ec of host.delayedEchoes) {
      ec.timer -= dt;
      if (ec.timer <= 0) {
        pushShockwave(host, {
          x: ec.x,
          y: ec.y,
          radius: 16,
          maxRadius: ec.radius,
          color: ec.color,
          life: 0.36,
          maxLife: 0.36,
        });
        for (const e of host.enemies) {
          if (e.hp > 0 && dist(e, ec) <= ec.radius + e.radius) {
            if (ec.pullStrength && ec.pullStrength > 0) {
              e.vx += (ec.x - e.x) * ec.pullStrength;
              e.vy += (ec.y - e.y) * ec.pullStrength;
            }
            if (ec.isFire) applyBurn(e, 2.5, 20);
            if (ec.applyPaint) e.paintMarked = true;
            applyDamageToEnemy(host, e, ec.damage, {
              armorPierce: ec.armorPierce ?? 1,
              tag: ec.isFire ? 'burn' : ec.applyPaint ? 'paint' : 'impact',
            });
          }
        }
        if (host.activeDuos.includes('domino_echo')) {
          for (const z of host.paintedZones) {
            if (!z.chainTriggered && z.alpha > 0.15 && dist(z.centroid, ec) < 210) {
              z.chainTriggered = true;
              pushShockwave(host, {
                x: z.centroid.x,
                y: z.centroid.y,
                radius: 14,
                maxRadius: 145,
                color: '#c77dff',
                life: 0.3,
                maxLife: 0.3,
              });
              for (const foe of host.enemies) {
                if (foe.hp > 0 && dist(foe, z.centroid) < 145) {
                  applyDamageToEnemy(host, foe, Math.round(ec.damage * 0.72), { armorPierce: 1, tag: 'paint' });
                }
              }
            }
          }
        }
        addPopup(host, ec.x, ec.y - 16, `回响副震 ${ec.damage}`, ec.color, 0.96);
      } else {
        stillWaiting.push(ec);
      }
    }
    host.delayedEchoes = stillWaiting;
  }

  for (let idx = 0; idx < host.knots.length; idx++) {
    const knot = host.knots[idx];
    if (knot.pulseTimer > 0) knot.pulseTimer = Math.max(0, knot.pulseTimer - dt);
    if (knot.keepsakeId !== 'musicbox') continue;

    knot.autoFireCd -= dt;
    if (knot.autoFireCd <= 0 && host.enemies.length > 0) {
      const isGrandpaSoulmate = knot.companionId === 'grandpa';
      const baseCd = Math.max(0.66, 0.96 - (knot.stars - 1) * 0.1);
      knot.autoFireCd = isGrandpaSoulmate ? baseCd * 0.78 : baseCd;
      knot.pulseTimer = 0.35;
      if (isGrandpaSoulmate) {
        // 知音专精【双声部合奏】：每次齐射同步震碎身边 155px 敌方弹幕
        host.enemyProjectiles = host.enemyProjectiles.filter((ep) => dist(ep, host.player) > 155);
      }
      let pos = host.player;
      if (host.usesScarf && host.trail.length > 3) {
        const anchorIdx = Math.max(
          0,
          Math.floor(host.trail.length * (1 - (idx + 1) / (host.knots.length + 1)))
        );
        pos = host.trail[anchorIdx] ?? host.player;
      }
      const dye = getCompanionDyeElement(knot.companionId);
      const boltColor = getCompanionDyeColor(knot.companionId);
      const boltCount = 1 + knot.stars + (dye === 'impact' ? 1 : 0);
      fireHomingBolts(
        host,
        pos,
        boltCount,
        Math.round(18 + knot.stars * 6),
        boltColor,
        dye === 'chill' ? 0.9 : 0.18,
        {
          burnSec: dye === 'burn' ? 3.0 : undefined,
          paintApply: dye === 'paint',
          sparkApply: true,
          pierce: dye === 'impact' || dye === 'spark' ? 2 : 1,
        }
      );
    }
  }

  // 【发条伴星】改件：仅旋转并拦截贴身冰锥，齐射严格随玩家核心爆破同步触发！
  if (host.relics.has('clockwork_stars')) {
    host.turretOrbitAngle += 2.8 * dt;
    const starCount = Math.max(1, host.knots.length);
    const orbitR = 58;
    for (let i = 0; i < starCount; i++) {
      const a = host.turretOrbitAngle + (i / starCount) * Math.PI * 2;
      const sx = host.player.x + Math.cos(a) * orbitR;
      const sy = host.player.y + Math.sin(a) * orbitR;
      const before = host.enemyProjectiles.length;
      host.enemyProjectiles = host.enemyProjectiles.filter((ep) => dist(ep, { x: sx, y: sy }) > 22);
      if (host.enemyProjectiles.length < before) {
        spawnParticles(host, sx, sy, '#ffd166', 5, 95, 3.2);
      }
    }
  }
}
