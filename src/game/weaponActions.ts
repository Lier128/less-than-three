import { sound } from '../audio/soundEngine';
import { getStageBounds } from '../data/stages';
import { dist, distToSegment } from '../math/loopGeometry';
import { getPlayerSpoolAnchor } from '../render/topDownSprites';
import { Enemy, Vec2 } from '../types';
import {
  CAPS,
  LoopWorldContext,
  addPopup,
  addSparkStacks,
  applyBurn,
  applyDamageToEnemy,
  executeSynergyBurst,
  pushShockwave,
  rescueVillager,
  spawnParticles,
  triggerCampfireTacticalBoost,
} from './loopResolver';

/**
 * v4.6 红毛线武器专属操作模块（Spec 006）：
 * - 【绷弦 · 缠臂红拳 (`taut_fist`)】：取消站撸自动拳！低张力左键仅出低伤快拳（0.2× 叠层、无大结算）；
 *   溜冰/冲刺攒满红线张力（>=65）后左键向光标突进重砸，触发 0.85× 协同爆发 + 撞柱崩甲眩晕！
 * - 【飞梭 · 牵线织针 (`shuttle_needle`)】：左键射穿透红线织针（上限 3/5 根，0.25× 叠层）；
 *   满针再点或长按猛扯收线，沿所有红线切穿敌人触发 0.75× 协同爆发 + 拔针额外破甲！
 */

export function resolveTautFistJab(world: LoopWorldContext): void {
  const dx = world.mousePos.x - world.player.x;
  const dy = world.mousePos.y - world.player.y;
  const ang = Math.hypot(dx, dy) > 8 ? Math.atan2(dy, dx) : world.playerAngle;
  const radius = 98;
  const arcSpan = Math.PI * 0.62;

  if (world.meleeArcs.length >= CAPS.MELEE_ARCS) world.meleeArcs.shift();
  world.meleeArcs.push({
    x: world.player.x,
    y: world.player.y,
    angle: ang,
    radius,
    arcSpan,
    color: '#ff9f1c',
    life: 0.16,
    maxLife: 0.16,
    isHeavy: false,
  });

  sound.playGraze();
  const hasLantern = world.knots.some((k) => k.keepsakeId === 'lantern') || world.relics.has('ember_thread');
  const hasPalette = world.knots.some((k) => k.keepsakeId === 'palette') || world.relics.has('prism_canvas');
  const hasSpark = world.knots.some((k) => k.keepsakeId === 'pen') || world.relics.has('volt_spool');

  let hits = 0;
  for (const e of world.enemies) {
    if (e.hp <= 0) continue;
    const d = dist(e, world.player);
    if (d > radius + e.radius) continue;
    const toAng = Math.atan2(e.y - world.player.y, e.x - world.player.x);
    let diff = toAng - ang;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > arcSpan * 0.56 && d > 34) continue;

    hits++;
    if (hasLantern) applyBurn(e, 2.2, 16);
    if (hasPalette) e.paintMarked = true;
    const dmg = applyDamageToEnemy(world, e, 24, { armorPierce: 0, tag: 'impact' });
    if (hasSpark && e.hp > 0) addSparkStacks(world, e, 1, 36);
    const outD = d || 1;
    e.vx += ((e.x - world.player.x) / outD) * 75;
    e.vy += ((e.y - world.player.y) / outD) * 75;
    spawnParticles(world, e.x, e.y, '#ff9f1c', 4, 95, 3.2);
    if (hits <= 2) addPopup(world, e.x, e.y - 16, `-${dmg}`, '#ffd166', 0.85);
  }
  if (hits > 0) {
    world.yarnTension = Math.min(100, world.yarnTension + 9 * Math.min(2, hits));
  }
}

export function resolveTautFistHeavySlam(
  world: LoopWorldContext,
  isLightningFlash = false
): void {
  const dx = world.mousePos.x - world.player.x;
  const dy = world.mousePos.y - world.player.y;
  const ang = Math.hypot(dx, dy) > 8 ? Math.atan2(dy, dx) : world.playerAngle;

  const startX = world.player.x;
  const startY = world.player.y;
  const lungeDist = isLightningFlash ? 195 : 115;
  const bounds = getStageBounds(world.stage);
  const steps = 6;
  for (let s = 1; s <= steps; s++) {
    const nx = Math.max(bounds.minX, Math.min(bounds.maxX, startX + Math.cos(ang) * (lungeDist * (s / steps))));
    const ny = Math.max(bounds.minY, Math.min(bounds.maxY, startY + Math.sin(ang) * (lungeDist * (s / steps))));
    const blocked = world.stage.pillars.some((p) => dist({ x: nx, y: ny }, p) < p.radius + 16);
    if (blocked) break;
    world.player.x = nx;
    world.player.y = ny;
  }
  world.playerAngle = ang;
  world.playerVel.x = Math.cos(ang);
  world.playerVel.y = Math.sin(ang);
  world.dashTimer = Math.max(world.dashTimer, 0.22);
  if (!isLightningFlash) world.yarnTension = 0;

  if (world.threadSlashes.length >= CAPS.THREAD_SLASHES) world.threadSlashes.shift();
  world.threadSlashes.push({
    x1: startX,
    y1: startY,
    x2: world.player.x,
    y2: world.player.y,
    color: isLightningFlash ? '#00f5d4' : '#ff4d6d',
    life: 0.28,
    maxLife: 0.28,
  });

  const hasDiaryKnot = world.knots.some((k) => k.keepsakeId === 'diary');
  const hasSpring = world.relics.has('spring_coil_fist');
  const hasWallBreaker = world.relics.has('wall_breaker_slam');
  const radius = Math.round((hasDiaryKnot ? 170 : 142) * (world.relics.has('harmonic_tether') ? 1.1 : 1.0));

  if (hasSpring) {
    for (const e of world.enemies) {
      if (e.hp > 0 && dist(e, world.player) < radius + 55) {
        const d = dist(e, world.player) || 1;
        e.x += ((world.player.x - e.x) / d) * Math.min(46, d * 0.4);
        e.y += ((world.player.y - e.y) / d) * Math.min(46, d * 0.4);
      }
    }
  }

  if (world.meleeArcs.length >= CAPS.MELEE_ARCS) world.meleeArcs.shift();
  world.meleeArcs.push({
    x: world.player.x,
    y: world.player.y,
    angle: ang,
    radius,
    arcSpan: Math.PI * 2,
    color: isLightningFlash ? '#00f5d4' : '#ff4d6d',
    life: 0.34,
    maxLife: 0.34,
    isHeavy: true,
  });

  pushShockwave(world, {
    x: world.player.x,
    y: world.player.y,
    radius: 18,
    maxRadius: radius,
    color: isLightningFlash ? '#00f5d4' : '#ff9f1c',
    life: 0.36,
    maxLife: 0.36,
  });

  // 突进重砸可劈碎近身冰丝封锁墙！
  if (world.iceSilkWalls.length > 0) {
    const before = world.iceSilkWalls.length;
    world.iceSilkWalls = world.iceSilkWalls.filter((w) => {
      const midX = (w.x1 + w.x2) * 0.5;
      const midY = (w.y1 + w.y2) * 0.5;
      return dist({ x: midX, y: midY }, world.player) > radius + 55;
    });
    if (world.iceSilkWalls.length < before) {
      addPopup(world, world.player.x, world.player.y - 34, '重砸碎冰丝！', '#ffd166', 1.04);
    }
  }

  for (const v of world.villagers) {
    if (!v.saved && !v.frozenLost && dist(v, world.player) <= radius + 14) {
      rescueVillager(world, v);
    }
  }

  const hitTargets = world.enemies.filter((e) => e.hp > 0 && dist(e, world.player) <= radius + e.radius);

  let campfireBoosted = false;
  for (const c of world.campfires) {
    if (!c.extinguished && c.cooldown <= 0 && c.usesLeft > 0 && dist(c, world.player) <= radius + 24) {
      if (triggerCampfireTacticalBoost(world, c, hitTargets)) {
        campfireBoosted = true;
      }
    }
  }

  const knockDist = hasWallBreaker ? 96 : 64;
  let wallSlamCount = 0;
  for (const e of hitTargets) {
    const outX = e.x - world.player.x;
    const outY = e.y - world.player.y;
    const outD = Math.hypot(outX, outY) || 1;
    const dirX = outX / outD;
    const dirY = outY / outD;
    e.vx += dirX * (hasWallBreaker ? 360 : 250);
    e.vy += dirY * (hasWallBreaker ? 360 : 250);

    const projX = e.x + dirX * knockDist;
    const projY = e.y + dirY * knockDist;
    const hitPillar = world.stage.pillars.some(
      (p) => dist({ x: projX, y: projY }, p) <= p.radius + e.radius + 18
    );
    const hitWall =
      projX <= bounds.minX + 10 ||
      projX >= bounds.maxX - 10 ||
      projY <= bounds.minY + 10 ||
      projY >= bounds.maxY - 10;
    if (hitPillar || hitWall) {
      wallSlamCount++;
      const stunSec = hasWallBreaker ? 1.6 : 1.15;
      e.stunTimer = Math.max(e.stunTimer ?? 0, stunSec);
      const slamPierce = hasWallBreaker ? 2 : 1;
      applyDamageToEnemy(world, e, hasWallBreaker ? 52 : 34, { armorPierce: slamPierce, tag: 'impact' });
      addPopup(world, e.x, e.y - 28, hitPillar ? '撞柱崩甲眩晕！' : '撞墙重砸！', '#ff9f1c', 1.05);

      if (hasWallBreaker) {
        pushShockwave(world, {
          x: e.x,
          y: e.y,
          radius: 14,
          maxRadius: 130,
          color: '#ff9f1c',
          life: 0.3,
          maxLife: 0.3,
        });
        for (const near of world.enemies) {
          if (near.id !== e.id && near.hp > 0 && dist(near, e) < 130) {
            applyDamageToEnemy(world, near, 38, { armorPierce: 1, tag: 'impact' });
          }
        }
      }
    }
  }

  const poly: Vec2[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    poly.push({
      x: world.player.x + Math.cos(a) * radius,
      y: world.player.y + Math.sin(a) * radius,
    });
  }

  executeSynergyBurst(world, {
    polygon: poly,
    centroid: { x: world.player.x, y: world.player.y },
    area: Math.PI * radius * radius,
    perimeter: Math.PI * 2 * radius,
    targets: hitTargets,
    campfireBoosted,
    pillarWrapped: false,
    windBoosted: false,
    isLightningCut: isLightningFlash,
    burstKind: 'taut_slam',
    wallSlamCount,
  });
}

export function getMaxShuttlePins(world: LoopWorldContext): number {
  return world.relics.has('five_needle_loom') ? 5 : 3;
}

export function fireShuttleNeedle(world: LoopWorldContext): boolean {
  const maxPins = getMaxShuttlePins(world);
  if (world.tetheredNeedles.length >= maxPins) {
    return recallShuttleNeedles(world, false);
  }

  const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
  const dx = world.mousePos.x - spool.x;
  const dy = world.mousePos.y - spool.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 860;

  world.tetheredNeedles.push({
    id: world.nextEntityId++,
    x: spool.x,
    y: spool.y,
    vx: (dx / d) * speed,
    vy: (dy / d) * speed,
    state: 'flying',
    pinnedEnemyId: null,
    pinnedVillagerId: null,
    pinnedOffsetX: 0,
    pinnedOffsetY: 0,
    distTraveled: 0,
    maxDist: 465,
    hitEnemyIds: [],
    life: 8.0,
  });

  sound.playDash();
  spawnParticles(world, spool.x, spool.y, '#ffd166', 5, 110, 3.2);
  return true;
}

export function updateShuttleNeedles(world: LoopWorldContext, dt: number): void {
  if (world.tetheredNeedles.length === 0) return;

  const bounds = getStageBounds(world.stage);
  const hasBurn = world.knots.some((k) => k.keepsakeId === 'lantern') || world.relics.has('ember_thread');
  const hasPaint = world.knots.some((k) => k.keepsakeId === 'palette') || world.relics.has('prism_canvas');
  const hasChill = world.knots.some((k) => k.keepsakeId === 'mirror') || world.relics.has('frost_braid');
  const hasSpark = world.knots.some((k) => k.keepsakeId === 'pen') || world.relics.has('volt_spool');

  for (const n of world.tetheredNeedles) {
    n.life -= dt;
    if (n.state === 'flying') {
      const stepX = n.vx * dt;
      const stepY = n.vy * dt;
      n.x += stepX;
      n.y += stepY;
      n.distTraveled += Math.hypot(stepX, stepY);

      for (const e of world.enemies) {
        if (e.hp <= 0 || n.hitEnemyIds.includes(e.id)) continue;
        if (dist(n, e) <= e.radius + 11) {
          n.hitEnemyIds.push(e.id);
          if (hasBurn) applyBurn(e, 2.5, 16);
          if (hasPaint) e.paintMarked = true;
          if (hasChill) e.frozenTimer = Math.max(e.frozenTimer, 0.55);
          applyDamageToEnemy(world, e, 22, { armorPierce: 0, tag: hasBurn ? 'burn' : 'impact' });
          if (hasSpark && e.hp > 0) addSparkStacks(world, e, 1, 38);
          spawnParticles(world, e.x, e.y, '#ff5d8f', 5, 120, 3.5);
          if (e.hp > 0) {
            n.pinnedEnemyId = e.id;
            n.pinnedOffsetX = n.x - e.x;
            n.pinnedOffsetY = n.y - e.y;
          }
        }
      }

      for (const v of world.villagers) {
        if (!v.saved && !v.frozenLost && dist(n, v) <= 26) {
          n.state = 'pinned';
          n.pinnedVillagerId = v.id;
          n.x = v.x;
          n.y = v.y;
          spawnParticles(world, v.x, v.y, '#ffd166', 6, 110, 3.5);
          break;
        }
      }

      if (n.state === 'flying') {
        const hitPillar = world.stage.pillars.some((p) => dist(n, p) <= p.radius + 6);
        const hitEdge =
          n.x <= bounds.minX + 4 ||
          n.x >= bounds.maxX - 4 ||
          n.y <= bounds.minY + 4 ||
          n.y >= bounds.maxY - 4;
        if (hitPillar || hitEdge || n.distTraveled >= n.maxDist) {
          n.x = Math.max(bounds.minX + 4, Math.min(bounds.maxX - 4, n.x));
          n.y = Math.max(bounds.minY + 4, Math.min(bounds.maxY - 4, n.y));
          n.state = 'pinned';
          spawnParticles(world, n.x, n.y, '#ffd166', 6, 95, 3.2);
        }
      }
    } else if (n.pinnedEnemyId !== null) {
      const target = world.enemies.find((e) => e.id === n.pinnedEnemyId && e.hp > 0);
      if (target) {
        n.x = target.x + n.pinnedOffsetX * 0.45;
        n.y = target.y + n.pinnedOffsetY * 0.45;
      } else {
        n.pinnedEnemyId = null;
      }
    }
  }

  if (world.relics.has('five_needle_loom') && world.tetheredNeedles.length >= 2) {
    for (let i = 0; i < world.tetheredNeedles.length - 1; i++) {
      const a = world.tetheredNeedles[i];
      const b = world.tetheredNeedles[i + 1];
      for (const e of world.enemies) {
        if (e.hp > 0 && distToSegment(e, a, b) < e.radius + 7) {
          e.vx *= 0.85;
          e.vy *= 0.85;
          applyBurn(e, 2.0, 18);
          e.hp -= 14 * dt;
        }
      }
    }
  }

  world.tetheredNeedles = world.tetheredNeedles.filter((n) => n.life > 0);
}

export function recallShuttleNeedles(world: LoopWorldContext, isLightningBoost = false): boolean {
  if (world.tetheredNeedles.length === 0) return false;

  const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
  const needles = [...world.tetheredNeedles];
  world.tetheredNeedles = [];

  const targetMap = new Map<number, Enemy>();
  const pinnedTargetIds = new Set<number>();

  for (const n of needles) {
    if (world.threadSlashes.length >= CAPS.THREAD_SLASHES) world.threadSlashes.shift();
    world.threadSlashes.push({
      x1: n.x,
      y1: n.y,
      x2: spool.x,
      y2: spool.y,
      color: isLightningBoost ? '#00f5d4' : '#ff4d6d',
      life: 0.3,
      maxLife: 0.3,
    });
    spawnParticles(world, n.x, n.y, '#ffd166', 6, 140, 3.8);

    if (n.pinnedEnemyId !== null) pinnedTargetIds.add(n.pinnedEnemyId);

    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      if (e.id === n.pinnedEnemyId || distToSegment(e, n, spool) <= e.radius + 18) {
        targetMap.set(e.id, e);
      }
    }
    for (const v of world.villagers) {
      if (!v.saved && !v.frozenLost && (v.id === n.pinnedVillagerId || distToSegment(v, n, spool) <= 28)) {
        rescueVillager(world, v);
      }
    }
  }

  const targets = Array.from(targetMap.values());

  for (const e of targets) {
    if (pinnedTargetIds.has(e.id) && e.armorShells > 0) {
      e.armorShells = Math.max(0, e.armorShells - 1);
      addPopup(world, e.x, e.y - 26, '拔针破甲！', '#00f5d4', 0.98);
    }
  }

  let campfireBoosted = false;
  for (const c of world.campfires) {
    if (c.extinguished || c.cooldown > 0 || c.usesLeft <= 0) continue;
    const hitFire = needles.some((n) => distToSegment(c, n, spool) <= c.radius + 16);
    if (hitFire && triggerCampfireTacticalBoost(world, c, targets)) {
      campfireBoosted = true;
    }
  }

  if (world.relics.has('barbed_recall') && needles.length >= 3) {
    world.dashCd = 0;
    addPopup(world, world.player.x, world.player.y - 32, '倒刺拔针 · 刷新轻跃！', '#72efdd', 0.96);
  }

  let cx = spool.x;
  let cy = spool.y;
  for (const n of needles) {
    cx += n.x;
    cy += n.y;
  }
  cx /= needles.length + 1;
  cy /= needles.length + 1;

  const poly: Vec2[] = [];
  if (needles.length >= 2) {
    const pts = [spool, ...needles.map((n) => ({ x: n.x, y: n.y }))];
    pts.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    poly.push(...pts);
  } else {
    const n = needles[0];
    const ang = Math.atan2(n.y - spool.y, n.x - spool.x);
    const px = -Math.sin(ang) * 24;
    const py = Math.cos(ang) * 24;
    poly.push(
      { x: spool.x + px, y: spool.y + py },
      { x: n.x + px, y: n.y + py },
      { x: n.x - px, y: n.y - py },
      { x: spool.x - px, y: spool.y - py }
    );
  }

  if (targets.length === 0 && !campfireBoosted && !world.isFinale) {
    sound.playGraze();
    return true;
  }

  executeSynergyBurst(world, {
    polygon: poly,
    centroid: { x: cx, y: cy },
    area: Math.max(9000, needles.length * 14000),
    perimeter: 460,
    targets,
    campfireBoosted,
    pillarWrapped: false,
    windBoosted: false,
    isLightningCut: isLightningBoost,
    burstKind: 'shuttle_recall',
    recalledNeedleCount: needles.length,
  });
  return true;
}
