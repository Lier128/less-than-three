import { sound } from '../audio/soundEngine';
import { getStageBounds } from '../data/stages';
import {
  ClosedLoopResult,
  detectSlideLoopClosure,
  dist,
  distToSegment,
  normalizeAngleDiff,
  pointInPolygon,
} from '../math/loopGeometry';
import { getPlayerSpoolAnchor } from '../render/topDownSprites';
import { spawnImpactLines, spawnStyledParticles } from '../render/vfxRenderer';
import { Enemy, Vec2 } from '../types';
import {
  CAPS,
  LoopWorldContext,
  addPopup,
  addSparkStacks,
  applyBossSafeFreeze,
  applyBossSafeStun,
  applyBurn,
  applyDamageToEnemy,
  deflectBossProjectilesAt,
  emitKillThreadGrowth,
  executeSynergyBurst,
  fireHomingBolts,
  pushShockwave,
  rescueVillager,
  resolveClosedLoop,
  severMirrorWiresAt,
  spawnParticles,
  triggerCampfireTacticalBoost,
  tryGrantTerrainYarnShield,
} from './loopResolver';

/**
 * v4.7 红毛线三武器专属操作模块（Spec 007）：
 * 1. 【织环 · 冰舞围巾 (`loop_scarf`)】：左键【织步滑闪】——向光标投影滑步终点，
 *    若线段或终点与红毛线构成闭环则立即闭环瞬斩并闪烁至终点（命中返还 35% CD），否则向该方向高速冲锋！
 * 2. 【绷弦 · 缠臂红拳 (`taut_fist`)】：取消自动攒条与 360° 无敌炸弹！轻点左键快拳，
 *    按住左键减速拉弦蓄力 → 松手向前方 110° 窄扇形突进重拳，撞柱/撞墙/保龄球撞怪触发高额破甲与眩晕！
 * 3. 【飞梭 · 牵线织针 (`shuttle_needle`)】：纯 WASD 走位 + 鼠标 360° 精准射针（永不强迫射空才收），
 *    右键随时一键猛扯回抽全部红线，按针数阶梯协同（0.48×~0.95×）+ 多线交织割裂破甲！
 */

export interface LoopWeaveSlidePreview {
  start: Vec2;
  end: Vec2;
  angle: number;
  closedLoop: ClosedLoopResult | null;
}

export function computeLoopWeaveSlideTarget(world: LoopWorldContext): LoopWeaveSlidePreview {
  const dx = world.mousePos.x - world.player.x;
  const dy = world.mousePos.y - world.player.y;
  const rawDist = Math.hypot(dx, dy);
  const angle = rawDist > 8 ? Math.atan2(dy, dx) : world.playerAngle;
  const targetDist = Math.max(95, Math.min(220, rawDist > 8 ? rawDist : 165));

  const bounds = getStageBounds(world.stage);
  let endX = world.player.x;
  let endY = world.player.y;
  const steps = 12;
  for (let s = 1; s <= steps; s++) {
    const nx = Math.max(
      bounds.minX + 4,
      Math.min(bounds.maxX - 4, world.player.x + Math.cos(angle) * (targetDist * (s / steps)))
    );
    const ny = Math.max(
      bounds.minY + 4,
      Math.min(bounds.maxY - 4, world.player.y + Math.sin(angle) * (targetDist * (s / steps)))
    );
    const blocked = world.stage.pillars.some((p) => dist({ x: nx, y: ny }, p) < p.radius + 16);
    if (blocked) break;
    endX = nx;
    endY = ny;
  }

  const start = getPlayerSpoolAnchor(world.player, world.playerVel);
  const end = { x: endX, y: endY };
  const snapRadius = world.hasSenseActive('mirror') ? 52 : 42;
  const closedLoop =
    world.yarnBrokenTimer <= 0 && world.trail.length >= 6
      ? detectSlideLoopClosure(world.trail, start, end, 115, snapRadius)
      : null;

  return { start, end, angle, closedLoop };
}

export function triggerLoopWeaveSlide(
  world: LoopWorldContext
): 'blink_loop' | 'slide_dash' | false {
  if (world.weaveSlideCd > 0) return false;

  // 滑闪起手先判定【完美织闪】（临身擦过弹幕/冲锋/Boss 即点亮金红电光反切态，瞬斩闭环可直接享受！）
  world.checkPerfectWeaveDodge?.();

  const preview = computeLoopWeaveSlideTarget(world);
  const swiftRank = world.getRelicRank('swift_shuttle');
  const swiftMult = swiftRank === 3 ? 0.55 : swiftRank === 2 ? 0.65 : swiftRank === 1 ? 0.78 : 1.0;

  if (preview.closedLoop) {
    const startX = world.player.x;
    const startY = world.player.y;

    if (world.threadSlashes.length >= CAPS.THREAD_SLASHES) world.threadSlashes.shift();
    world.threadSlashes.push({
      x1: startX,
      y1: startY,
      x2: preview.end.x,
      y2: preview.end.y,
      color: '#ffd166',
      life: 0.34,
      maxLife: 0.34,
    });
    spawnParticles(world, startX, startY, '#ff8fa3', 10, 150, 4.2);

    // 闪烁传送至终点并给予短时落地无敌保护！
    world.player.x = preview.end.x;
    world.player.y = preview.end.y;
    world.playerAngle = preview.angle;
    world.playerVel.x = Math.cos(preview.angle);
    world.playerVel.y = Math.sin(preview.angle);
    world.invulnTimer = Math.max(world.invulnTimer, 0.26);

    const baseCd = 2.2 * swiftMult;
    world.weaveSlideCd = baseCd;
    world.weaveSlideMaxCd = baseCd;

    pushShockwave(world, {
      x: world.player.x,
      y: world.player.y,
      radius: 12,
      maxRadius: 78,
      color: '#ffd166',
      life: 0.28,
      maxLife: 0.28,
    });
    spawnStyledParticles(world.particles, CAPS.PARTICLES, world.player.x, world.player.y, {
      color: '#ffd166',
      coreColor: '#ffffff',
      count: 14,
      speed: 220,
      size: 5.5,
      shape: 'spark',
    });
    if (world.impactLines) {
      spawnImpactLines(world.impactLines, world.player.x, world.player.y, '#ffd166', 8, 16, 52);
    }
    world.triggerPlayerRecoil?.(Math.cos(preview.angle) * 5, Math.sin(preview.angle) * 5, -0.2);
    world.triggerCameraPunch?.(Math.cos(preview.angle), Math.sin(preview.angle), 7.5, 0.02);
    sound.playDash();
    sound.playImpactPunch('medium');

    const hitCount = resolveClosedLoop(world, preview.closedLoop, false, true);
    world.trail = [getPlayerSpoolAnchor(world.player, world.playerVel)];

    // 瞬斩命中敌人立刻返还 35% 织步冷却（一锅端 ≥5 敌时已于结算中直接清零！）
    if (hitCount >= 1 && world.weaveSlideCd > 0) {
      world.weaveSlideCd *= 0.65;
    }
    world.onHudDirty?.();
    return 'blink_loop';
  }

  // 未形成闭环：朝光标方向发动高速滑步冲锋（可顺势弹反面前 Boss 核心球！）
  deflectBossProjectilesAt(world, {
    center: {
      x: world.player.x + Math.cos(preview.angle) * 56,
      y: world.player.y + Math.sin(preview.angle) * 56,
    },
    radius: 76,
  });
  const dashCd = 2.4 * swiftMult;
  world.weaveSlideCd = dashCd;
  world.weaveSlideMaxCd = dashCd;
  world.weaveSlideDashTimer = 0.22;
  world.weaveSlideAngle = preview.angle;
  world.playerAngle = preview.angle;
  world.playerVel.x = Math.cos(preview.angle);
  world.playerVel.y = Math.sin(preview.angle);
  world.invulnTimer = Math.max(world.invulnTimer, 0.18);

  sound.playDash();
  spawnParticles(world, world.player.x, world.player.y, '#ff8fa3', 10, 155, 4.0);
  world.onHudDirty?.();
  return 'slide_dash';
}

export function resolveTautFistJab(world: LoopWorldContext): void {
  const dx = world.mousePos.x - world.player.x;
  const dy = world.mousePos.y - world.player.y;
  const ang = Math.hypot(dx, dy) > 8 ? Math.atan2(dy, dx) : world.playerAngle;
  const nextStreak = ((world.fistJabStreak ?? 0) + 1) % 3;
  world.fistJabStreak = nextStreak;
  const isFinisherJab = nextStreak === 0;
  const radius = isFinisherJab ? 106 : 94;
  const arcSpan = isFinisherJab ? Math.PI * 0.68 : Math.PI * 0.58;

  if (world.meleeArcs.length >= CAPS.MELEE_ARCS) world.meleeArcs.shift();
  world.meleeArcs.push({
    x: world.player.x,
    y: world.player.y,
    angle: ang,
    radius,
    arcSpan,
    color: isFinisherJab ? '#ffd166' : '#ff9f1c',
    life: isFinisherJab ? 0.2 : 0.16,
    maxLife: isFinisherJab ? 0.2 : 0.16,
    isHeavy: isFinisherJab,
  });

  sound.playImpactPunch(isFinisherJab ? 'medium' : 'light');
  world.fistPunchSide = (world.fistPunchSide ?? 1) === 1 ? -1 : 1;
  world.fistPunchHeavy = isFinisherJab;
  world.fistPunchDuration = isFinisherJab ? 0.23 : 0.2;
  world.fistPunchAnimTimer = world.fistPunchDuration;
  world.fistPunchAngle = ang;
  world.triggerPlayerRecoil?.(Math.cos(ang) * (isFinisherJab ? 8 : 6), Math.sin(ang) * (isFinisherJab ? 8 : 6), isFinisherJab ? 0.18 : 0.14);
  if (isFinisherJab) {
    world.triggerCameraPunch?.(Math.cos(ang), Math.sin(ang), 4.5, 0.011);
  }
  spawnStyledParticles(world.particles, CAPS.PARTICLES, world.player.x + Math.cos(ang) * 22, world.player.y + Math.sin(ang) * 22, {
    color: isFinisherJab ? '#ffd166' : '#ff9f1c',
    coreColor: '#fffdf5',
    count: isFinisherJab ? 10 : 6,
    speed: isFinisherJab ? 235 : 190,
    size: isFinisherJab ? 5.2 : 4.5,
    shape: 'spark',
    dirAngle: ang,
    spread: 1.0,
  });
  const hasLantern = world.knots.some((k) => k.keepsakeId === 'lantern') || world.relics.has('ember_thread');
  const hasPalette = world.knots.some((k) => k.keepsakeId === 'palette') || world.relics.has('prism_canvas');
  const hasSpark = world.knots.some((k) => k.keepsakeId === 'pen') || world.relics.has('volt_spool');

  let hits = 0;
  // 快拳同样支持帅气弹反 Boss 核心球与痛击终局嵌冰巨拳！
  deflectBossProjectilesAt(world, {
    center: { x: world.player.x + Math.cos(ang) * 48, y: world.player.y + Math.sin(ang) * 48 },
    radius: radius + 12,
    coneOrigin: world.player,
    coneAngle: ang,
    coneSpan: arcSpan,
  });
  if (world.isFinale) {
    world.hitEmbeddedFinaleHand?.(
      { x: world.player.x + Math.cos(ang) * (radius * 0.55), y: world.player.y + Math.sin(ang) * (radius * 0.55) },
      radius * 0.72,
      36
    );
  }
  for (const e of world.enemies) {
    if (e.hp <= 0) continue;
    const d = dist(e, world.player);
    if (d > radius + e.radius) continue;
    const toAng = Math.atan2(e.y - world.player.y, e.x - world.player.x);
    const diff = normalizeAngleDiff(toAng, ang);
    if (Math.abs(diff) > arcSpan * 0.55 && (d > 24 || Math.abs(diff) > Math.PI * 0.5)) continue;

    hits++;
    if (hasLantern) applyBurn(e, 2.2, 16);
    if (hasPalette) e.paintMarked = true;
    const dmg = applyDamageToEnemy(world, e, isFinisherJab ? 36 : 28, {
      armorPierce: 0,
      tag: 'impact',
      sourcePos: world.player,
      isHeavyDuelHit: false,
    });
    if (hasSpark && e.hp > 0) addSparkStacks(world, e, 1, 34);
    const outD = d || 1;
    const kbMult = e.isMiniBoss ? 0.18 : isFinisherJab ? 1.45 : 1.0;
    e.vx += ((e.x - world.player.x) / outD) * 76 * kbMult;
    e.vy += ((e.y - world.player.y) / outD) * 76 * kbMult;
    spawnParticles(world, e.x, e.y, isFinisherJab ? '#ffd166' : '#ff9f1c', isFinisherJab ? 6 : 4, 115, 3.4);
    if (hits <= 2) addPopup(world, e.x, e.y - 16, `-${dmg}`, isFinisherJab ? '#fff3b0' : '#ffd166', isFinisherJab ? 0.96 : 0.84);
  }
}

export function resolveTautFistHeavySlam(
  world: LoopWorldContext,
  chargePower = 1.0,
  isLightningFlash = false,
  isSweetSpot = false
): void {
  const p = isLightningFlash ? 1.0 : Math.max(0.25, Math.min(1.0, chargePower));
  const dx = world.mousePos.x - world.player.x;
  const dy = world.mousePos.y - world.player.y;
  const ang = Math.hypot(dx, dy) > 8 ? Math.atan2(dy, dx) : world.playerAngle;

  const startX = world.player.x;
  const startY = world.player.y;
  const lungeDist = isLightningFlash ? 165 : Math.round(64 + p * 44);
  const bounds = getStageBounds(world.stage);
  const steps = 6;
  for (let s = 1; s <= steps; s++) {
    const nx = Math.max(bounds.minX, Math.min(bounds.maxX, startX + Math.cos(ang) * (lungeDist * (s / steps))));
    const ny = Math.max(bounds.minY, Math.min(bounds.maxY, startY + Math.sin(ang) * (lungeDist * (s / steps))));
    const blocked = world.stage.pillars.some((pl) => dist({ x: nx, y: ny }, pl) < pl.radius + 16);
    if (blocked) break;
    world.player.x = nx;
    world.player.y = ny;
  }
  world.playerAngle = ang;
  world.playerVel.x = Math.cos(ang);
  world.playerVel.y = Math.sin(ang);
  world.fistPunchHeavy = true;
  world.fistPunchDuration = 0.28;
  world.fistPunchAnimTimer = 0.28;
  world.fistPunchAngle = ang;
  world.triggerPlayerRecoil?.(Math.cos(ang) * 10, Math.sin(ang) * 10, 0.24);
  world.triggerCameraPunch?.(Math.cos(ang), Math.sin(ang), isSweetSpot ? 11 : 7.5, isSweetSpot ? 0.03 : 0.018);
  sound.playImpactPunch(isSweetSpot || isLightningFlash ? 'heavy' : 'medium');
  // 严控无敌帧：普通重拳仅 0.09s，黄金满蓄【炽弦刚拳】窗延长至 0.18s 短霸体便于迎面拼招！
  world.dashTimer = Math.max(world.dashTimer, isLightningFlash ? 0.16 : isSweetSpot ? 0.18 : 0.09);
  if (isSweetSpot) {
    spawnStyledParticles(world.particles, CAPS.PARTICLES, world.player.x, world.player.y, {
      color: '#fff9e6',
      coreColor: '#ffd166',
      count: 14,
      speed: 240,
      size: 5.2,
      shape: 'spark',
      dirAngle: ang,
      spread: 0.9,
    });
    if (world.impactLines) {
      spawnImpactLines(world.impactLines, world.player.x, world.player.y, '#ffd166', 10, 18, 62);
    }
  }

  if (world.threadSlashes.length >= CAPS.THREAD_SLASHES) world.threadSlashes.shift();
  world.threadSlashes.push({
    x1: startX,
    y1: startY,
    x2: world.player.x,
    y2: world.player.y,
    color: isLightningFlash ? '#00f5d4' : '#ff4d6d',
    life: 0.26,
    maxLife: 0.26,
  });

  const hasDiaryKnot = world.knots.some((k) => k.keepsakeId === 'diary');
  const springRank = world.getRelicRank('spring_coil_fist');
  const wallRank = world.getRelicRank('wall_breaker_slam');
  const arcSpan = Math.PI * 0.61; // ~110° 严格前方定向窄扇形！
  const radius = Math.round(
    (104 + p * 32) * (hasDiaryKnot ? 1.12 : 1.0) * (world.relics.has('harmonic_tether') ? 1.08 : 1.0)
  );

  const isInFrontalCone = (pt: Vec2, extraR: number): boolean => {
    const d = dist(pt, world.player);
    if (d > radius + extraR) return false;
    const toAng = Math.atan2(pt.y - world.player.y, pt.x - world.player.x);
    const diff = normalizeAngleDiff(toAng, ang);
    if (Math.abs(diff) <= arcSpan * 0.55) return true;
    return d <= 22 && Math.abs(diff) <= Math.PI * 0.5;
  };

  // 重拳先执行弹反判定（在超压发条拳蒸发普通弹幕之前，避免误蒸可弹反 Boss 球！）
  deflectBossProjectilesAt(world, {
    center: { x: world.player.x + Math.cos(ang) * (radius * 0.55), y: world.player.y + Math.sin(ang) * (radius * 0.55) },
    radius: radius + 16,
    coneOrigin: world.player,
    coneAngle: ang,
    coneSpan: arcSpan,
  });

  // 【超压发条拳】：棱彩满蓄蒸发前方普通弹幕（保留已弹反球！）；全阶满蓄微拢前方扇区敌人入拳风
  if (springRank >= 3 && p >= 0.85 && !isLightningFlash) {
    world.enemyProjectiles = world.enemyProjectiles.filter(
      (ep) => ep.reflected || !isInFrontalCone(ep, 42)
    );
  }
  if (springRank > 0 && p >= 0.85) {
    const extraPullR = springRank >= 2 ? 72 : 42;
    const pullCap = springRank >= 2 ? 44 : 34;
    for (const e of world.enemies) {
      if (e.hp > 0 && isInFrontalCone(e, e.radius + extraPullR)) {
        const d = dist(e, world.player) || 1;
        e.x += ((world.player.x - e.x) / d) * Math.min(pullCap, d * 0.34);
        e.y += ((world.player.y - e.y) / d) * Math.min(pullCap, d * 0.34);
      }
    }
  }

  if (world.meleeArcs.length >= CAPS.MELEE_ARCS) world.meleeArcs.shift();
  world.meleeArcs.push({
    x: world.player.x,
    y: world.player.y,
    angle: ang,
    radius,
    arcSpan,
    color: isLightningFlash ? '#00f5d4' : '#ff4d6d',
    life: 0.32,
    maxLife: 0.32,
    isHeavy: true,
  });

  const coneCenter: Vec2 = {
    x: world.player.x + Math.cos(ang) * (radius * 0.56),
    y: world.player.y + Math.sin(ang) * (radius * 0.56),
  };

  pushShockwave(world, {
    x: coneCenter.x,
    y: coneCenter.y,
    radius: 16,
    maxRadius: radius * 0.78,
    color: isLightningFlash ? '#00f5d4' : '#ff9f1c',
    life: 0.3,
    maxLife: 0.3,
  });

  // 前方重拳可劈碎面前冰丝封锁墙
  if (world.iceSilkWalls.length > 0) {
    const before = world.iceSilkWalls.length;
    world.iceSilkWalls = world.iceSilkWalls.filter((w) => {
      const mid = { x: (w.x1 + w.x2) * 0.5, y: (w.y1 + w.y2) * 0.5 };
      return !isInFrontalCone(mid, 45);
    });
    if (world.iceSilkWalls.length < before) {
      addPopup(world, coneCenter.x, coneCenter.y - 28, '重拳碎冰丝！', '#ffd166', 1.04);
    }
  }

  for (const v of world.villagers) {
    if (!v.saved && !v.frozenLost && isInFrontalCone(v, 22)) {
      rescueVillager(world, v);
    }
  }

  const hitTargets = world.enemies.filter((e) => e.hp > 0 && isInFrontalCone(e, e.radius));

  let campfireBoosted = false;
  for (const c of world.campfires) {
    if (!c.extinguished && c.cooldown <= 0 && c.usesLeft > 0 && isInFrontalCone(c, 26)) {
      if (triggerCampfireTacticalBoost(world, c, hitTargets)) {
        campfireBoosted = true;
      }
    }
  }

  // 定向击飞 + 撞柱 / 撞墙 / 撞怪保龄球连锁处决！（Boss 具备重型韧性，仅吃 0.24× 击退与受控短眩晕，绝不可靠连拳无限推墙控死！）
  const knockDist = Math.round((wallRank >= 2 ? 124 : wallRank === 1 ? 112 : 76) * (0.7 + p * 0.3));
  const punchDirX = Math.cos(ang);
  const punchDirY = Math.sin(ang);
  let wallSlamCount = 0;
  let wallShockwaveFired = false;

  for (const e of hitTargets) {
    const outX = e.x - world.player.x;
    const outY = e.y - world.player.y;
    const outD = Math.hypot(outX, outY) || 1;
    const dirX = punchDirX * 0.78 + (outX / outD) * 0.22;
    const dirY = punchDirY * 0.78 + (outY / outD) * 0.22;
    const norm = Math.hypot(dirX, dirY) || 1;
    const kx = dirX / norm;
    const ky = dirY / norm;
    const isBossGuarding = e.isMiniBoss && (e.duelStance === 'guard_counter' || e.duelStance === 'clash_ready');
    const bossKbScale = isBossGuarding ? 0 : e.isMiniBoss ? 0.24 : 1.0;
    const pushSpd = (wallRank >= 2 ? 410 : wallRank === 1 ? 380 : 270) * (0.7 + p * 0.3) * bossKbScale;
    e.vx += kx * pushSpd;
    e.vy += ky * pushSpd;

    const effKnockDist = knockDist * (e.isMiniBoss ? 0.35 : 1.0);
    const proj: Vec2 = { x: e.x + kx * effKnockDist, y: e.y + ky * effKnockDist };
    const hitPillar = world.stage.pillars.some(
      (pl) => distToSegment(pl, e, proj) <= pl.radius + e.radius + 14
    );
    const hitWall =
      proj.x <= bounds.minX + 12 ||
      proj.x >= bounds.maxX - 12 ||
      proj.y <= bounds.minY + 12 ||
      proj.y >= bounds.maxY - 12;
    const bowlingTarget = world.enemies.find(
      (other) =>
        other.id !== e.id &&
        other.hp > 0 &&
        distToSegment(other, e, proj) <= other.radius + e.radius + 10
    );

    if (!isBossGuarding && (hitPillar || hitWall || bowlingTarget)) {
      wallSlamCount++;
      const stunSec = wallRank >= 3 ? 2.2 : wallRank === 2 ? 1.85 : wallRank === 1 ? 1.6 : 1.2;
      applyBossSafeStun(e, stunSec, false);
      const slamPierce = wallRank >= 3 ? 3 : wallRank >= 1 ? 2 : 1;
      const slamDmg = wallRank >= 3 ? 72 : wallRank === 2 ? 58 : wallRank === 1 ? 44 : 28;
      if (wallRank >= 2) {
        applyBurn(e, 3.8, 26);
        tryGrantTerrainYarnShield(world, '撞柱崩甲护盾');
      }
      applyDamageToEnemy(world, e, slamDmg, {
        armorPierce: slamPierce,
        tag: 'impact',
        sourcePos: world.player,
        isHeavyDuelHit: false,
      });

      if (bowlingTarget) {
        applyBossSafeStun(bowlingTarget, stunSec * 0.85, false);
        const bowlKb = bowlingTarget.isMiniBoss ? 0.25 : 1.0;
        bowlingTarget.vx += kx * 180 * bowlKb;
        bowlingTarget.vy += ky * 180 * bowlKb;
        if (wallRank >= 2) applyBurn(bowlingTarget, 3.0, 22);
        applyDamageToEnemy(world, bowlingTarget, wallRank >= 3 ? 58 : wallRank === 2 ? 48 : wallRank === 1 ? 38 : 26, {
          armorPierce: wallRank >= 3 ? 2 : 1,
          tag: 'impact',
          sourcePos: world.player,
        });
      }

      const slamLabel = hitPillar
        ? '撞柱破甲!'
        : bowlingTarget
        ? '保龄撞击!'
        : '撞墙重砸!';
      sound.playChargeImpact();
      addPopup(world, e.x, e.y - 28, slamLabel, '#ff9f1c', 1.06);

      // 每记重拳至多触发 1 次撞柱崩岩范围波，防止多怪连撞叠加瞬间融屏！
      if (wallRank > 0 && !wallShockwaveFired) {
        wallShockwaveFired = true;
        const waveR = wallRank >= 3 ? 195 : wallRank === 2 ? 160 : 128;
        const waveDmg = wallRank >= 3 ? 62 : wallRank === 2 ? 50 : 36;
        pushShockwave(world, {
          x: e.x,
          y: e.y,
          radius: 14,
          maxRadius: waveR,
          color: '#ff9f1c',
          life: 0.34,
          maxLife: 0.34,
        });
        if (wallRank >= 3 && world.iceSilkWalls.length > 0) {
          world.iceSilkWalls = [];
        }
        for (const near of world.enemies) {
          if (near.id !== e.id && near.hp > 0 && dist(near, e) < waveR) {
            if (wallRank >= 2) applyBurn(near, 3.0, 22);
            applyDamageToEnemy(world, near, waveDmg, {
              armorPierce: wallRank >= 3 ? 2 : 1,
              tag: 'impact',
              sourcePos: e,
            });
          }
        }
      }
    }
  }

  // 构建与 110° 扇形一致的几何多边形（用于彩墨画布落点与六关双向地形交互）
  const poly: Vec2[] = [{ x: world.player.x, y: world.player.y }];
  const arcSteps = 8;
  for (let i = 0; i <= arcSteps; i++) {
    const a = ang - arcSpan * 0.5 + (i / arcSteps) * arcSpan;
    poly.push({
      x: world.player.x + Math.cos(a) * radius,
      y: world.player.y + Math.sin(a) * radius,
    });
  }

  // 绷弦红拳重拳同步激活全部 6 关双向地形机关（点亮灯柱/信标、掀翻雪浪、炸塌薄冰、触发雪崩、震碎陨冰！）
  world.triggerTerrain?.({
    polygon: poly,
    center: coneCenter,
    radius: Math.max(radius * 0.92, 96),
    knockbackDir: { x: Math.cos(ang), y: Math.sin(ang) },
    isFire:
      campfireBoosted ||
      world.relics.has('ember_thread') ||
      world.knots.some((k) => k.keepsakeId === 'lantern'),
    isBurst: true,
  });
  severMirrorWiresAt(
    world,
    { x: (startX + world.player.x) * 0.5, y: (startY + world.player.y) * 0.5 },
    lungeDist * 0.55 + 34
  );
  severMirrorWiresAt(world, coneCenter, Math.max(radius * 0.95, 96), poly);

  // 协同系数（首关起手更利落 0.48×~0.72×，后期靠 Boss 韧性与架势博弈维持高张力！）
  const procOverride = isLightningFlash ? 0.8 : Number((0.48 + p * 0.24).toFixed(3));

  if (world.phase === 'dying' || world.phase === 'gameover') return;
  executeSynergyBurst(world, {
    polygon: poly,
    centroid: coneCenter,
    area: 0.5 * arcSpan * radius * radius,
    perimeter: 2 * radius + arcSpan * radius,
    targets: hitTargets,
    campfireBoosted,
    pillarWrapped: false,
    windBoosted: false,
    isLightningCut: isLightningFlash,
    burstKind: 'taut_slam',
    procOverride,
    wallSlamCount,
    isSweetSpotSlam: isSweetSpot,
  });
}

export function getMaxShuttlePins(world: LoopWorldContext): number {
  const loomRank = world.getRelicRank('five_needle_loom');
  return loomRank >= 3 ? 6 : loomRank >= 1 ? 5 : 3;
}

/**
 * 飞梭单针最大射程（Spec 024 平衡收紧：基础 340px，五针织网鎏金 385px / 棱彩 410px）
 */
export function getShuttleMaxCastDist(world: LoopWorldContext): number {
  const loomRank = world.getRelicRank('five_needle_loom');
  return loomRank >= 3 ? 410 : loomRank === 2 ? 385 : 340;
}

/**
 * 飞梭红线最大牵引长度上限（Spec 024：防止插针后一路溜到屏幕另一头拉出上千像素跨屏收割线！）
 * 超过此长度红线因张力过载自动绷断脱钩。
 */
export function getShuttleMaxTetherLength(world: LoopWorldContext): number {
  const loomRank = world.getRelicRank('five_needle_loom');
  return loomRank >= 3 ? 465 : loomRank === 2 ? 435 : 390;
}

export function getShuttleRecallProcCoeff(needleCount: number): number {
  if (needleCount <= 1) return 0.48;
  if (needleCount === 2) return 0.68;
  if (needleCount === 3) return 0.85;
  return 0.95;
}

export function fireShuttleNeedle(world: LoopWorldContext): boolean {
  if (world.phase === 'dying' || world.phase === 'gameover') return false;
  const maxPins = getMaxShuttlePins(world);
  // Spec 007：绝不再因满针强制自动收回！仅清晰提示玩家随时右键猛扯收线
  if (world.tetheredNeedles.length >= maxPins) {
    world.shuttleFullPinFlash = 0.55;
    sound.playGraze();
    addPopup(world, world.player.x, world.player.y - 30, '满针 · 右键收线!', '#00f5d4', 0.94);
    return false;
  }

  const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
  const rawDx = world.mousePos.x - spool.x;
  const rawDy = world.mousePos.y - spool.y;
  const rawD = Number.isFinite(rawDx) && Number.isFinite(rawDy) ? Math.hypot(rawDx, rawDy) : 0;
  // 光标重合出线口时使用当前朝向角兜底，彻底杜绝零速幽灵针！
  const fireAng =
    rawD >= 4 ? Math.atan2(rawDy, rawDx) : Number.isFinite(world.playerAngle) ? world.playerAngle : -Math.PI / 2;
  const speed = 840;
  const maxDist = getShuttleMaxCastDist(world);

  world.tetheredNeedles.push({
    id: world.nextEntityId++,
    x: spool.x,
    y: spool.y,
    vx: Math.cos(fireAng) * speed,
    vy: Math.sin(fireAng) * speed,
    state: 'flying',
    pinnedEnemyId: null,
    pinnedVillagerId: null,
    pinnedOffsetX: 0,
    pinnedOffsetY: 0,
    distTraveled: 0,
    maxDist,
    hitEnemyIds: [],
    life: 8.0,
  });

  sound.playDash();
  world.triggerPlayerRecoil?.(-Math.cos(fireAng) * 6, -Math.sin(fireAng) * 6, -0.12);
  spawnStyledParticles(world.particles, CAPS.PARTICLES, spool.x, spool.y, {
    color: '#ffd166',
    coreColor: '#ffffff',
    count: 6,
    speed: 210,
    size: 4.6,
    shape: 'spark',
    dirAngle: fireAng,
    spread: 0.75,
  });
  world.onHudDirty?.();
  return true;
}

export function updateShuttleNeedles(world: LoopWorldContext, dt: number): void {
  if (world.tetheredNeedles.length === 0) return;

  const bounds = getStageBounds(world.stage);
  const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
  const maxTetherLen = getShuttleMaxTetherLength(world);
  const hasBurn = world.knots.some((k) => k.keepsakeId === 'lantern') || world.relics.has('ember_thread');
  const hasPaint = world.knots.some((k) => k.keepsakeId === 'palette') || world.relics.has('prism_canvas');
  const hasChill = world.knots.some((k) => k.keepsakeId === 'mirror') || world.relics.has('frost_braid');
  const hasSpark = world.knots.some((k) => k.keepsakeId === 'pen') || world.relics.has('volt_spool');

  let snappedCount = 0;
  let lastSnapX = spool.x;
  let lastSnapY = spool.y;

  // 快照当前敌军引用，杜绝碰撞击杀分裂怪时边遍历边 push 污染迭代
  const enemySnap = world.enemies.slice();

  for (let ni = 0; ni < world.tetheredNeedles.length; ni++) {
    const n = world.tetheredNeedles[ni];
    if (!Number.isFinite(n.x) || !Number.isFinite(n.y) || !Number.isFinite(n.vx) || !Number.isFinite(n.vy)) {
      n.life = 0;
      continue;
    }
    n.life -= dt;
    if (n.life <= 0) continue;

    if (n.state === 'flying') {
      const rawStepX = n.vx * dt;
      const rawStepY = n.vy * dt;
      const rawStepLen = Math.hypot(rawStepX, rawStepY);
      const remainingDist = Math.max(0, n.maxDist - n.distTraveled);
      const scale = rawStepLen > remainingDist && rawStepLen > 0.0001 ? remainingDist / rawStepLen : 1;
      n.x += rawStepX * scale;
      n.y += rawStepY * scale;
      n.distTraveled += rawStepLen * scale;

      // 飞梭射针命中可弹反 Boss 核心球亦可将其拍回！
      deflectBossProjectilesAt(world, { center: n, radius: 20 });
      if (world.isFinale) {
        world.hitEmbeddedFinaleHand?.(n, 22, 34);
      }

      for (let ei = 0; ei < enemySnap.length; ei++) {
        const e = enemySnap[ei];
        if (e.hp > 0 && !n.hitEnemyIds.includes(e.id) && dist(n, e) <= e.radius + 11) {
          n.hitEnemyIds.push(e.id);

          // 飞梭博弈（Spec 018）：正面命中架势盾 Boss 或正面冰镜龟/铜傀盾墙会被清脆弹开至旁侧冰面，不可无脑直插偷甲！
          const hitFromAng = Math.atan2(n.y - e.y, n.x - e.x);
          const foeFacing = e.duelFacingLock ?? e.facingAngle;
          const frontDot = Math.cos(normalizeAngleDiff(hitFromAng, foeFacing));
          const blockedByBossShield =
            Boolean(e.isMiniBoss) &&
            (e.duelStance === 'guard_counter' || e.duelStance === 'back_exposed') &&
            frontDot > 0.22;
          const blockedByEliteShield =
            ((e.kind === 'glacier_turtle' && (e.flippedTimer ?? 0) <= 0) ||
              (e.kind === 'pendulum_golem' && !e.shieldBroken)) &&
            frontDot > 0.22;

          if (blockedByBossShield || blockedByEliteShield) {
            const chip = Math.max(4, Math.round(24 * 0.2));
            e.hp -= chip;
            e.flashTimer = 0.08;
            world.totalDamageDealt += chip;
            if (e.hp <= 0) emitKillThreadGrowth(world, e);
            const speedLen = Math.hypot(n.vx, n.vy) || 1;
            const sideSign = n.id % 2 === 0 ? 1 : -1;
            const perpX = (-n.vy / speedLen) * sideSign;
            const perpY = (n.vx / speedLen) * sideSign;
            n.x = Math.max(
              bounds.minX + 6,
              Math.min(bounds.maxX - 6, n.x - (n.vx / speedLen) * 14 + perpX * 28)
            );
            n.y = Math.max(
              bounds.minY + 6,
              Math.min(bounds.maxY - 6, n.y - (n.vy / speedLen) * 14 + perpY * 28)
            );
            n.state = 'pinned';
            n.pinnedEnemyId = null;
            sound.playGraze();
            spawnStyledParticles(world.particles, CAPS.PARTICLES, n.x, n.y, {
              color: '#e0fbfc',
              coreColor: '#ffffff',
              count: 8,
              speed: 175,
              size: 4.2,
              shape: 'spark',
            });
            addPopup(world, e.x, e.y - 30, '正面弹开 · 绕背!', '#90e0ef', 0.96);
            break;
          }

          if (hasBurn) applyBurn(e, 2.5, 16);
          if (hasPaint) e.paintMarked = true;
          if (hasChill) applyBossSafeFreeze(e, 0.55);
          applyDamageToEnemy(world, e, 24, {
            armorPierce: 0,
            tag: hasBurn ? 'burn' : 'impact',
            sourcePos: { x: n.x, y: n.y },
          });
          sound.playNeedlePin();
          if (hasSpark && e.hp > 0) addSparkStacks(world, e, 1, 38);
          spawnParticles(world, e.x, e.y, '#ff5d8f', 5, 120, 3.5);
          if (e.hp > 0) {
            // 命中存活敌人立刻稳稳钉停在其身上（修复旧版穿透多怪后再瞬移回来的漏洞！）
            n.state = 'pinned';
            n.pinnedEnemyId = e.id;
            n.pinnedOffsetX = n.x - e.x;
            n.pinnedOffsetY = n.y - e.y;
            break;
          }
        }
      }

      if (n.state === 'flying') {
        for (let vi = 0; vi < world.villagers.length; vi++) {
          const v = world.villagers[vi];
          if (!v.saved && !v.frozenLost && dist(n, v) <= 26) {
            n.state = 'pinned';
            n.pinnedVillagerId = v.id;
            n.x = v.x;
            n.y = v.y;
            spawnParticles(world, v.x, v.y, '#ffd166', 6, 110, 3.5);
            break;
          }
        }
      }

      if (n.state === 'flying') {
        const hitPillar = world.stage.pillars.some((pl) => dist(n, pl) <= pl.radius + 6);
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
      let target: Enemy | undefined;
      for (let ei = 0; ei < world.enemies.length; ei++) {
        const cand = world.enemies[ei];
        if (cand.id === n.pinnedEnemyId && cand.hp > 0) {
          target = cand;
          break;
        }
      }
      if (target) {
        n.x = target.x + n.pinnedOffsetX * 0.45;
        n.y = target.y + n.pinnedOffsetY * 0.45;
      } else {
        n.pinnedEnemyId = null;
      }
    }

    // Spec 024：严格限制飞梭红线最大牵引长度！超过上限自动绷断脱钩，杜绝跨全图超长线白嫖
    const curTetherDist = dist(n, spool);
    if (curTetherDist > maxTetherLen) {
      n.life = 0;
      snappedCount++;
      lastSnapX = (n.x + spool.x) * 0.5;
      lastSnapY = (n.y + spool.y) * 0.5;
      spawnStyledParticles(world.particles, CAPS.PARTICLES, lastSnapX, lastSnapY, {
        color: '#ff5d8f',
        coreColor: '#ffd166',
        count: 7,
        speed: 175,
        size: 4.2,
        shape: 'spark',
      });
    }
  }

  if (snappedCount > 0) {
    sound.playThreadSnap();
    addPopup(world, lastSnapX, lastSnapY - 18, '红线超距绷断!', '#ff8fa3', 0.94);
  }

  // 先原地紧缩已过期或绷断的织针，避免失效针参与后续绊索计算
  let nWrite = 0;
  for (let i = 0; i < world.tetheredNeedles.length; i++) {
    const item = world.tetheredNeedles[i];
    if (item.life > 0) {
      if (nWrite !== i) world.tetheredNeedles[nWrite] = item;
      nWrite++;
    }
  }
  const needlesChanged = nWrite < world.tetheredNeedles.length;
  if (needlesChanged) {
    world.tetheredNeedles.length = nWrite;
    world.onHudDirty?.();
  }

  const loomRank = world.getRelicRank('five_needle_loom');
  if (loomRank > 0 && world.tetheredNeedles.length >= 2) {
    const segCount =
      loomRank >= 3 && world.tetheredNeedles.length >= 3
        ? world.tetheredNeedles.length
        : world.tetheredNeedles.length - 1;
    const wireDps = loomRank >= 3 ? 26 : loomRank === 2 ? 20 : 14;
    const wireEnemySnap = world.enemies.slice();

    for (let i = 0; i < segCount; i++) {
      const a = world.tetheredNeedles[i];
      const b = world.tetheredNeedles[(i + 1) % world.tetheredNeedles.length];
      for (let ei = 0; ei < wireEnemySnap.length; ei++) {
        const e = wireEnemySnap[ei];
        if (e.hp > 0 && !e.deadProcessed && distToSegment(e, a, b) < e.radius + 7) {
          e.vx *= 0.85;
          e.vy *= 0.85;
          applyBurn(e, 2.0, 18);
          if (loomRank >= 2) e.paintMarked = true;
          e.hp -= wireDps * dt;
          if (e.hp <= 0) emitKillThreadGrowth(world, e);
        }
      }
      // 棱彩 3 阶拦弹与弹反：单次原地扫描替代旧版每段 O(N²) 弹反与重复 .filter() 分配！
      if (loomRank >= 3 && world.enemyProjectiles.length > 0) {
        let epWrite = 0;
        for (let pi = 0; pi < world.enemyProjectiles.length; pi++) {
          const ep = world.enemyProjectiles[pi];
          if (ep.reflected) {
            if (epWrite !== pi) world.enemyProjectiles[epWrite] = ep;
            epWrite++;
            continue;
          }
          const hitSeg = distToSegment(ep, a, b) <= ep.radius + (ep.deflectable ? 12 : 8);
          if (hitSeg) {
            if (ep.deflectable) {
              deflectBossProjectilesAt(world, { center: ep, radius: ep.radius + 14 });
              if (epWrite !== pi) world.enemyProjectiles[epWrite] = ep;
              epWrite++;
            }
            // 普通弹幕被拦截销毁（不写入 epWrite）
            continue;
          }
          if (epWrite !== pi) world.enemyProjectiles[epWrite] = ep;
          epWrite++;
        }
        if (epWrite < world.enemyProjectiles.length) {
          world.enemyProjectiles.length = epWrite;
        }
      }
    }
  }
}

export function recallShuttleNeedles(world: LoopWorldContext, isLightningBoost = false): boolean {
  if (world.phase === 'dying' || world.phase === 'gameover') return false;
  if (world.tetheredNeedles.length === 0) return false;

  const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
  const needles = world.tetheredNeedles.filter((n) => Number.isFinite(n.x) && Number.isFinite(n.y));
  world.tetheredNeedles = [];
  if (needles.length === 0) {
    world.onHudDirty?.();
    return false;
  }
  world.triggerPlayerRecoil?.(-world.playerVel.x * 8, -world.playerVel.y * 8, -0.18);
  world.triggerCameraPunch?.(
    -world.playerVel.x,
    -world.playerVel.y,
    Math.min(10, 4 + needles.length * 1.8),
    Math.min(0.03, 0.012 + needles.length * 0.005)
  );
  sound.playImpactPunch(needles.length >= 3 || isLightningBoost ? 'heavy' : 'medium');
  spawnStyledParticles(world.particles, CAPS.PARTICLES, spool.x, spool.y, {
    color: '#00f5d4',
    coreColor: '#ffffff',
    count: 10,
    speed: 210,
    size: 5,
    shape: 'spark',
  });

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

  const targetMap = new Map<number, Enemy>();
  const lineHitsByEnemy = new Map<number, number>();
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
        lineHitsByEnemy.set(e.id, (lineHitsByEnemy.get(e.id) ?? 0) + 1);
      }
    }
    for (const v of world.villagers) {
      if (!v.saved && !v.frozenLost && (v.id === n.pinnedVillagerId || distToSegment(v, n, spool) <= 28)) {
        rescueVillager(world, v);
      }
    }
  }

  // ≥2 根针与主角构成的多边形丝网内敌人，亦卷入交织割裂！
  let crossSlashCount = 0;
  if (needles.length >= 2) {
    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      const slicedMulti = (lineHitsByEnemy.get(e.id) ?? 0) >= 2;
      const trappedInWeb = pointInPolygon(e, poly);
      if (trappedInWeb) targetMap.set(e.id, e);
      if (slicedMulti || trappedInWeb) crossSlashCount++;
    }
  }

  const targets = Array.from(targetMap.values());

  // 飞梭专属几何博弈（Spec 018）：计算每名受击目标的【拉扯攻向源点】！
  // 若玩家把织针插在 Boss/盾怪背后冰面再右键扯线（或人已绕到背后），则以背后针群为攻向源点直接触发绕背破防！
  const targetSourcePosMap = new Map<number, Vec2>();
  for (const e of targets) {
    const foeFacing = e.duelFacingLock ?? e.facingAngle;
    const behindNeedles: Vec2[] = [];
    for (const n of needles) {
      const contributes =
        n.pinnedEnemyId === e.id ||
        distToSegment(e, n, spool) <= e.radius + 20 ||
        (needles.length >= 2 && pointInPolygon(e, poly));
      if (!contributes) continue;
      const nAng = Math.atan2(n.y - e.y, n.x - e.x);
      if (Math.cos(normalizeAngleDiff(nAng, foeFacing)) < -0.15) {
        behindNeedles.push({ x: n.x, y: n.y });
      }
    }
    if (behindNeedles.length > 0) {
      let bx = 0;
      let by = 0;
      for (const bn of behindNeedles) {
        bx += bn.x;
        by += bn.y;
      }
      targetSourcePosMap.set(e.id, {
        x: bx / behindNeedles.length,
        y: by / behindNeedles.length,
      });
    } else {
      targetSourcePosMap.set(e.id, world.player);
    }
  }

  const barbedRank = world.getRelicRank('barbed_recall');
  for (const e of targets) {
    if (pinnedTargetIds.has(e.id) && e.armorShells > 0) {
      const pullSrc = targetSourcePosMap.get(e.id) ?? world.player;
      const foeFacing = e.duelFacingLock ?? e.facingAngle;
      const frontDot = Math.cos(normalizeAngleDiff(Math.atan2(pullSrc.y - e.y, pullSrc.x - e.x), foeFacing));
      const blockedFront =
        frontDot > 0.22 &&
        ((Boolean(e.isMiniBoss) && (e.duelStance === 'guard_counter' || e.duelStance === 'back_exposed')) ||
          (e.kind === 'glacier_turtle' && (e.flippedTimer ?? 0) <= 0) ||
          (e.kind === 'pendulum_golem' && !e.shieldBroken));
      if (!blockedFront) {
        const rawStrip = barbedRank >= 2 ? 2 : 1;
        const strip = e.isMiniBoss && frontDot >= -0.2 ? Math.min(1, rawStrip) : rawStrip;
        e.armorShells = Math.max(0, e.armorShells - strip);
        addPopup(world, e.x, e.y - 26, strip >= 2 ? '倒刺拔针碎 2 甲！' : '拔针破甲！', '#00f5d4', 0.98);
      }
    }
    if (barbedRank >= 2 && e.hp > 0) {
      addSparkStacks(world, e, 2, 48);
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

  const refreshThreshold = barbedRank >= 2 ? 2 : 3;
  if (barbedRank > 0 && needles.length >= refreshThreshold) {
    world.dashCd = 0;
    if (barbedRank === 1) {
      for (const e of targets) {
        if (e.hp > 0) addSparkStacks(world, e, 1, 46);
      }
    }
    addPopup(world, world.player.x, world.player.y - 32, '倒刺拔针 · 刷新轻跃！', '#72efdd', 0.96);
  }
  if (barbedRank >= 3) {
    for (const n of needles) {
      fireHomingBolts(world, n, 2, 32, '#72efdd', 0.6, { sparkApply: true, pierce: 1 });
    }
    if (needles.length >= 3) {
      tryGrantTerrainYarnShield(world, '棱彩拔针护盾');
    }
  }

  // 飞梭右键猛扯收线同样激活全部 6 关双向地形机关（点亮灯柱/信标、炸塌薄冰、触发雪崩、震碎陨冰！）
  const terrainRes = world.triggerTerrain?.({
    polygon: poly,
    center: { x: cx, y: cy },
    radius: Math.max(76, needles.length * 42),
    knockbackDir: world.playerVel,
    isFire:
      campfireBoosted ||
      world.relics.has('ember_thread') ||
      world.knots.some((k) => k.keepsakeId === 'lantern'),
    isBurst: true,
  });
  const triggeredTerrain = Boolean(
    terrainRes &&
      (terrainRes.litLanternCount > 0 ||
        terrainRes.collapsedIceCount > 0 ||
        terrainRes.snowWaveCount > 0 ||
        terrainRes.avalancheCount > 0)
  );

  const deflected = deflectBossProjectilesAt(world, {
    polygon: poly,
    center: { x: cx, y: cy },
    radius: Math.max(76, needles.length * 42),
  });
  const severedWires = severMirrorWiresAt(
    world,
    { x: cx, y: cy },
    Math.max(84, needles.length * 46),
    poly
  );
  world.onHudDirty?.();

  if (
    targets.length === 0 &&
    deflected === 0 &&
    severedWires === 0 &&
    !campfireBoosted &&
    !triggeredTerrain &&
    !world.isFinale
  ) {
    sound.playGraze();
    return true;
  }

  if (world.phase === 'dying' || world.phase === 'gameover') return true;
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
    procOverride: getShuttleRecallProcCoeff(needles.length),
    recalledNeedleCount: needles.length,
    crossSlashCount,
    targetSourcePosMap,
  });
  return true;
}
