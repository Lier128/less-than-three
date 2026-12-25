import { sound } from '../audio/soundEngine';
import { COMPANION_MAP } from '../data/roguelikeData';
import { ClosedLoopResult, dist, pointInPolygon } from '../math/loopGeometry';
import {
  BoundKnot,
  CampfireProp,
  CompanionId,
  Enemy,
  FlyingThread,
  KeepsakeId,
  PaintedLoopZone,
  Particle,
  Projectile,
  ScorePopup,
  ShockwaveRing,
  TrappedVillager,
  TutorialStep,
  Vec2,
} from '../types';

export const CAPS = {
  PARTICLES: 140,
  PROJECTILES: 48,
  PAINTED_ZONES: 5,
  POPUPS: 14,
  SHOCKWAVES: 8,
  FLYING_THREADS: 32,
};

export interface LoopWorldContext {
  player: Vec2;
  bodyKeepsakes: Set<KeepsakeId>;
  knots: BoundKnot[];
  enemies: Enemy[];
  villagers: TrappedVillager[];
  campfires: CampfireProp[];
  paintedZones: PaintedLoopZone[];
  projectiles: Projectile[];
  shockwaves: ShockwaveRing[];
  particles: Particle[];
  popups: ScorePopup[];
  flyingThreads: FlyingThread[];
  rescuedQueue: CompanionId[];
  grazeBonusChips: number;
  comboCount: number;
  comboTimer: number;
  ghostSpeedTimer: number;
  hitstopTimer: number;
  shakeMag: number;
  totalDamageDealt: number;
  maxSingleLoopDamage: number;
  totalKills: number;
  killLengthBonus: number;
  killSpeedPct: number;
  driedFlowers: number;
  bossHp: number;
  isFinale: boolean;
  tutorialStep: TutorialStep;
  onHudDirty: (() => void) | null;
}

export function spawnParticles(
  ctx: LoopWorldContext,
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 160,
  size = 5
): void {
  const room = CAPS.PARTICLES - ctx.particles.length;
  if (room <= 0) return;
  const n = Math.min(count, room);
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = (0.3 + Math.random() * 0.9) * speed;
    ctx.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: size * (0.7 + Math.random() * 0.7),
      color,
      life: 0.4 + Math.random() * 0.4,
      maxLife: 0.8,
    });
  }
}

export function pushShockwave(ctx: LoopWorldContext, sw: ShockwaveRing): void {
  if (ctx.shockwaves.length >= CAPS.SHOCKWAVES) ctx.shockwaves.shift();
  ctx.shockwaves.push(sw);
}

export function pushPaintedZone(ctx: LoopWorldContext, zone: PaintedLoopZone): void {
  if (ctx.paintedZones.length >= CAPS.PAINTED_ZONES) ctx.paintedZones.shift();
  ctx.paintedZones.push(zone);
}

export function addPopup(
  ctx: LoopWorldContext,
  x: number,
  y: number,
  label: string,
  color: string,
  scale = 1,
  subLabel?: string
): void {
  if (ctx.popups.length >= CAPS.POPUPS) ctx.popups.shift();
  ctx.popups.push({
    x,
    y,
    vy: -48,
    label,
    subLabel,
    color,
    scale,
    life: 1.25,
    maxLife: 1.25,
  });
}

export function emitKillThreadGrowth(world: LoopWorldContext, foe: Enemy): void {
  world.totalKills++;
  const gainPx = foe.kind === 'scissor_crab' ? 36 : foe.kind === 'wisp' ? 16 : 14;
  const gainSpd = foe.kind === 'scissor_crab' ? 2.8 : 1.35;
  if (world.flyingThreads.length >= CAPS.FLYING_THREADS) {
    world.killLengthBonus = Math.min(560, world.killLengthBonus + gainPx);
    world.killSpeedPct = Math.min(48, world.killSpeedPct + gainSpd);
    return;
  }
  world.flyingThreads.push({
    x: foe.x,
    y: foe.y,
    gainPx,
    gainSpeedPct: gainSpd,
    color: foe.kind === 'scissor_crab' ? '#ffd166' : '#ff4d6d',
  });
}

export function fireHomingBolts(
  world: LoopWorldContext,
  origin: Vec2,
  count: number,
  damage: number,
  color = '#ff7b00',
  freezeSec = 0
): void {
  const room = CAPS.PROJECTILES - world.projectiles.length;
  if (room <= 0) return;
  const n = Math.min(count, room);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    world.projectiles.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(ang) * 340,
      vy: Math.sin(ang) * 340,
      radius: 8,
      damage,
      color,
      freezeSec,
      life: 1.4,
      homing: true,
    });
  }
}

export function fireCrossStarBeam(
  world: LoopWorldContext,
  origin: Vec2,
  damage: number
): void {
  pushShockwave(world, {
    x: origin.x,
    y: origin.y,
    radius: 16,
    maxRadius: 240,
    color: '#ffd166',
    life: 0.35,
    maxLife: 0.35,
  });
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dx, dy] of dirs) {
    for (let step = 1; step <= 3; step++) {
      if (world.projectiles.length >= CAPS.PROJECTILES) return;
      world.projectiles.push({
        x: origin.x,
        y: origin.y,
        vx: dx * (330 + step * 95),
        vy: dy * (330 + step * 95),
        radius: 10,
        damage,
        color: '#ffd166',
        freezeSec: 0.85,
        life: 1.2,
      });
    }
  }
}

export function resolveClosedLoop(
  world: LoopWorldContext,
  loop: ClosedLoopResult,
  isLightningCut = false
): void {
  const { polygon, centroid, area } = loop;

  // 1. 破冰救旅人 -> 当场跃上红围巾同行！
  let rescuedInThisLoop = 0;
  for (const v of world.villagers) {
    if (!v.saved && !v.frozenLost && pointInPolygon(v, polygon)) {
      v.saved = true;
      v.saveAnim = 1.0;
      rescuedInThisLoop++;
      const comp = COMPANION_MAP[v.companionId];
      const existing = world.knots.find((k) => k.companionId === v.companionId);
      if (existing) {
        existing.stars = Math.min(3, existing.stars + 1);
        existing.pulseTimer = 0.8;
      } else if (world.knots.length < 5) {
        world.knots.push({
          uid: `${v.companionId}_live_${Date.now()}`,
          companionId: v.companionId,
          keepsakeId: null,
          stars: 1,
          pulseTimer: 0.85,
          autoFireCd: 0.35,
        });
      }
      world.rescuedQueue.push(v.companionId);
      if (world.tutorialStep === 1) world.tutorialStep = 2;

      sound.playRescueChime();
      spawnParticles(world, v.x, v.y, '#ffd166', 24, 210, 6);
      const extraHint =
        v.companionId === 'postman'
          ? '已解锁「长按左键蓄力无敌冲锋」流派！'
          : `同行暖意：${comp.shortStat}`;
      addPopup(world, v.x, v.y - 26, `暖光融冰 · ${comp.name}同行！`, '#ffd166', 1.22, extraHint);
      world.onHudDirty?.();
    }
  }

  // 2. 检测圈住【燃烧就绪】的篝火 -> 触发大喷发并立即熄灭进入 5.5 秒复燃冷却！
  let campfireBoosted = false;
  for (const c of world.campfires) {
    if (c.cooldown <= 0 && pointInPolygon(c, polygon)) {
      c.cooldown = c.maxCooldown; // 立即熄灭进入 5.5s 复燃冷却，彻底杜绝无限连触发！
      c.flareTimer = 1.0;
      campfireBoosted = true;
      sound.playFireBurst();
      pushShockwave(world, {
        x: c.x,
        y: c.y,
        radius: 24,
        maxRadius: 295,
        color: '#ff6b00',
        life: 0.44,
        maxLife: 0.44,
      });
      spawnParticles(world, c.x, c.y, '#ff9f1c', 30, 260, 6);
      for (const foe of world.enemies) {
        if (foe.hp <= 0) continue;
        const d = dist(foe, c);
        if (d < 295) {
          foe.hp -= 72;
          foe.flashTimer = 0.22;
          const kx = (foe.x - c.x) / (d || 1);
          const ky = (foe.y - c.y) / (d || 1);
          foe.vx += kx * 280;
          foe.vy += ky * 280;
          if (foe.hp <= 0) emitKillThreadGrowth(world, foe);
        }
      }
      fireHomingBolts(world, c, 8, 46, '#ff7b00', 0);
      for (const v of world.villagers) {
        if (!v.saved && !v.frozenLost) v.warmth = Math.min(100, v.warmth + 30);
      }
      addPopup(world, c.x, c.y - 34, '篝火盛燃！烈焰火环 + 8连火球', '#ff9f1c', 1.2, '火堆暂熄 · 5.5s 后复燃');
    }
  }
  if (campfireBoosted && world.tutorialStep === 2) world.tutorialStep = 3;

  // 在篝火冲击波之后再筛选仍存活的圈内寒影，彻底杜绝同一只怪双杀计数！
  const trappedEnemies = world.enemies.filter((e) => e.hp > 0 && pointInPolygon(e, polygon));
  const overlapsPainted = world.paintedZones.some(
    (z) => z.isFullColor && dist(z.centroid, centroid) < 185
  );
  const emptySlots = 8 - world.bodyKeepsakes.size;
  const enemyCount = trappedEnemies.length;

  if (enemyCount === 0 && rescuedInThisLoop === 0 && !campfireBoosted && !world.isFinale) {
    pushPaintedZone(world, {
      polygon,
      centroid,
      createdAt: performance.now(),
      duration: 1.0,
      isFireZone: false,
      isFullColor: true,
      alpha: 0.65,
    });
    spawnParticles(world, loop.intersection.x, loop.intersection.y, '#ff758f', 6, 95, 4);
    sound.playGraze();
    return;
  }

  if (world.comboTimer > 0) world.comboCount++;
  else world.comboCount = 1;
  world.comboTimer = 3.2;

  let chips = 28 + enemyCount * 22 + world.grazeBonusChips + (campfireBoosted ? 65 : 0);
  world.grazeBonusChips = 0;
  let mult = 1 + enemyCount * 0.32 + emptySlots * 0.6 + (world.comboCount - 1) * 0.38;
  if (isLightningCut) {
    const hasPenAwakened = world.knots.some((k) => k.keepsakeId === 'pen');
    mult *= hasPenAwakened ? 1.85 : 1.38;
  }
  if (campfireBoosted) mult *= 1.55;

  let lingerDuration = campfireBoosted ? 4.2 : 2.5;
  let isFireZone = campfireBoosted;
  let painterAmplifyActive = false;
  let hasPaletteDeathExplosion = false;

  for (let idx = 0; idx < world.knots.length; idx++) {
    const knot = world.knots[idx];
    knot.pulseTimer = 0.6 + idx * 0.08;
    const starBonus = 1 + (knot.stars - 1) * 0.45;

    let effectiveCompanion: CompanionId = knot.companionId;
    if (knot.companionId === 'diviner') {
      for (let prev = idx - 1; prev >= 0; prev--) {
        if (world.knots[prev].companionId !== 'diviner') {
          effectiveCompanion = world.knots[prev].companionId;
          break;
        }
      }
    }

    switch (knot.keepsakeId) {
      case 'lantern':
        lingerDuration = Math.max(lingerDuration, 4.8);
        isFireZone = true;
        fireHomingBolts(world, centroid, 6, Math.round(44 * starBonus), '#ff8c42', 0);
        break;
      case 'palette':
        mult *= overlapsPainted ? 2.3 : 1.85;
        hasPaletteDeathExplosion = true;
        break;
      case 'diary':
        mult *= Math.min(3.5, 2.2 + (area / 120000) * 1.3);
        break;
      case 'mirror':
        fireHomingBolts(world, centroid, 10, Math.round(36 * starBonus), '#c77dff', 0.5);
        break;
      case 'watch':
        pushShockwave(world, {
          x: centroid.x,
          y: centroid.y,
          radius: 20,
          maxRadius: 390,
          color: '#72efdd',
          life: 0.36,
          maxLife: 0.36,
        });
        for (const foe of world.enemies) {
          foe.frozenTimer = Math.max(foe.frozenTimer, 1.35 * starBonus);
        }
        break;
      case 'map':
        fireCrossStarBeam(world, centroid, Math.round(62 * starBonus));
        break;
    }

    const painterBoost = painterAmplifyActive ? 1.9 : 1.0;
    switch (effectiveCompanion) {
      case 'painter':
        painterAmplifyActive = true;
        lingerDuration = Math.max(lingerDuration, 5.2);
        mult *= 1.4 * starBonus;
        trappedEnemies.forEach((e) => (e.paintMarked = true));
        break;
      case 'match_girl':
        isFireZone = true;
        chips += Math.round(70 * starBonus * painterBoost);
        fireHomingBolts(world, centroid, 3, Math.round(38 * starBonus), '#ff9f1c', 0);
        break;
      case 'shiba':
        mult *= (1.45 + enemyCount * 0.22) * starBonus * (painterAmplifyActive ? 1.25 : 1);
        for (const e of world.enemies) {
          if (e.hp > 0 && dist(e, centroid) < 235) {
            e.vx += (centroid.x - e.x) * 2.4;
            e.vy += (centroid.y - e.y) * 2.4;
          }
        }
        break;
      case 'grandpa':
        chips += Math.round(45 * starBonus);
        for (const e of world.enemies) {
          if (e.hp > 0 && dist(e, centroid) < 285) {
            e.frozenTimer = Math.max(e.frozenTimer, 2.0 * starBonus);
          }
        }
        break;
      case 'postman':
        world.ghostSpeedTimer = Math.max(world.ghostSpeedTimer, 2.0 * starBonus);
        mult *= 1.5 * starBonus;
        break;
      case 'sculptor':
      case 'forester':
      case 'diviner':
        mult *= 1.45 * starBonus * (painterAmplifyActive ? 1.25 : 1);
        break;
    }
  }

  const finalDamage = Math.max(24, Math.round(chips * mult));
  world.maxSingleLoopDamage = Math.max(world.maxSingleLoopDamage, finalDamage);

  let killCount = 0;
  let gainedLenThisLoop = 0;
  for (const e of trappedEnemies) {
    if (e.hp <= 0) continue;
    const dmg = e.paintMarked ? Math.round(finalDamage * 1.6) : finalDamage;
    e.hp -= dmg;
    e.flashTimer = 0.18;
    world.totalDamageDealt += dmg;
    if (e.hp <= 0) {
      killCount++;
      gainedLenThisLoop += e.kind === 'scissor_crab' ? 36 : 14;
      emitKillThreadGrowth(world, e);
      spawnParticles(world, e.x, e.y, e.kind === 'scissor_crab' ? '#ff4d6d' : '#90e0ef', 10, 180, 5);
      if (hasPaletteDeathExplosion) {
        for (const near of world.enemies) {
          if (near.hp > 0 && dist(near, e) < 110) {
            near.hp -= 55;
            if (near.hp <= 0) emitKillThreadGrowth(world, near);
          }
        }
      }
      if (e.kind === 'scissor_crab') world.driedFlowers++;
    }
  }

  if (killCount > 0 && world.tutorialStep === 0) world.tutorialStep = 1;

  if (world.isFinale && (enemyCount > 0 || area > 24000)) {
    const bossHit = Math.min(310, Math.round(finalDamage * 0.28));
    world.bossHp = Math.max(10, world.bossHp - bossHit);
  }

  pushPaintedZone(world, {
    polygon,
    centroid,
    createdAt: performance.now(),
    duration: lingerDuration,
    isFireZone,
    isFullColor: true,
    alpha: 1.0,
  });

  const isMega = finalDamage >= 340 || enemyCount >= 4 || campfireBoosted;
  world.hitstopTimer = isMega ? 0.048 : 0.028;
  world.shakeMag = Math.min(14, 4 + enemyCount * 1.2 + (campfireBoosted ? 3 : 0));
  sound.playLoopSnap(world.knots.length, isMega);
  spawnParticles(world, centroid.x, centroid.y, isFireZone ? '#ff9f1c' : '#ff5d8f', isMega ? 24 : 14, 220, 5.5);

  const growthTag = killCount > 0 ? ` · 红线+${gainedLenThisLoop}px` : '';
  addPopup(
    world,
    centroid.x,
    centroid.y,
    `${finalDamage.toLocaleString()}!`,
    isMega ? '#ffd166' : '#fff3b0',
    isMega ? 1.58 : 1.22,
    `${Math.round(chips)} 暖意 × ${mult.toFixed(1)} 共鸣${growthTag}`
  );
}
