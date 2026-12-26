import { sound } from '../audio/soundEngine';
import { WEAPON_FORM_MAP, collectActiveSynergyTags } from '../data/buildTree';
import { CompanionDyeElement, getCompanionDyeColor, getCompanionDyeElement } from '../data/knotSynergy';
import { COMPANION_MAP } from '../data/roguelikeData';
import { ClosedLoopResult, dist, pointInPolygon } from '../math/loopGeometry';
import { spawnImpactLines, spawnStyledParticles } from '../render/vfxRenderer';
import {
  BoundKnot,
  CampfireProp,
  CompanionId,
  DelayedEchoBurst,
  DuoResonanceId,
  Enemy,
  EnemyProjectile,
  FlyingFlower,
  FlyingThread,
  IceCrackHazard,
  IceSilkWall,
  ImpactLineVfx,
  KeepsakeId,
  LightningBoltVfx,
  MeleeArcVfx,
  PaintedLoopZone,
  Particle,
  Projectile,
  ScorePopup,
  ShockwaveRing,
  StageDef,
  StageHazardState,
  StarBeamVfx,
  SystemLogEntry,
  TetheredNeedle,
  ThreadSlashVfx,
  TimeFreezePulseVfx,
  TrappedVillager,
  TutorialStep,
  Vec2,
  WeaponFormId,
  WeaveRelicId,
} from '../types';

export const CAPS = {
  PARTICLES: 160,
  PROJECTILES: 56,
  ENEMY_PROJECTILES: 32,
  PAINTED_ZONES: 7,
  POPUPS: 16,
  SHOCKWAVES: 10,
  FLYING_THREADS: 32,
  FLYING_FLOWERS: 24,
  MELEE_ARCS: 10,
  LIGHTNING_BOLTS: 12,
  THREAD_SLASHES: 14,
  STAR_BEAMS: 8,
  TIME_FREEZE_PULSES: 8,
  DELAYED_ECHOES: 12,
  MAX_ENEMIES_SPLIT: 48,
};

export interface LoopWorldContext {
  player: Vec2;
  playerAngle: number;
  playerVel: Vec2;
  mousePos: Vec2;
  stage: StageDef;
  weapon: WeaponFormId;
  relics: Set<WeaveRelicId>;
  getRelicRank: (id: WeaveRelicId) => 0 | 1 | 2 | 3;
  activeDuos: DuoResonanceId[];
  yarnShieldTimer: number;
  yarnShieldCd: number;
  trail: Vec2[];
  yarnBrokenTimer: number;
  invulnTimer: number;
  weaveSlideCd: number;
  weaveSlideMaxCd: number;
  weaveSlideDashTimer: number;
  weaveSlideAngle: number;
  loopFlowTimer: number;
  shuttleFullPinFlash: number;
  fistPunchAnimTimer?: number;
  fistPunchDuration?: number;
  fistPunchSide?: -1 | 1;
  fistPunchHeavy?: boolean;
  fistPunchAngle?: number;
  tetheredNeedles: TetheredNeedle[];
  threadSlashes: ThreadSlashVfx[];
  delayedEchoes: DelayedEchoBurst[];
  turretOrbitAngle: number;
  bodyKeepsakes: Set<KeepsakeId>;
  hasSenseActive: (id: KeepsakeId) => boolean;
  knots: BoundKnot[];
  enemies: Enemy[];
  enemyProjectiles: EnemyProjectile[];
  iceSilkWalls: IceSilkWall[];
  iceCracks: IceCrackHazard[];
  villagers: TrappedVillager[];
  campfires: CampfireProp[];
  paintedZones: PaintedLoopZone[];
  projectiles: Projectile[];
  shockwaves: ShockwaveRing[];
  particles: Particle[];
  popups: ScorePopup[];
  flyingThreads: FlyingThread[];
  flyingFlowers: FlyingFlower[];
  meleeArcs: MeleeArcVfx[];
  lightningBolts: LightningBoltVfx[];
  starBeams?: StarBeamVfx[];
  timeFreezePulses?: TimeFreezePulseVfx[];
  impactLines?: ImpactLineVfx[];
  systemLogs: SystemLogEntry[];
  rescuedQueue: CompanionId[];
  grazeBonusChips: number;
  comboCount: number;
  comboTimer: number;
  ghostSpeedTimer: number;
  dashTimer: number;
  dashCd: number;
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
  nextEntityId: number;
  activeCds?: Record<KeepsakeId, number>;
  hazards?: StageHazardState;
  triggerTerrain?: (opts: {
    polygon?: Vec2[];
    center: Vec2;
    radius: number;
    knockbackDir?: Vec2;
    isFire?: boolean;
    isBurst?: boolean;
    isDash?: boolean;
  }) => { litLanternCount: number; collapsedIceCount: number; snowWaveCount: number; avalancheCount: number };
  isWarmSheltered?: () => boolean;
  damageFinaleBoss?: (
    rawDamage: number,
    opts?: { armorPierce?: number; bypassArmor?: boolean; sourceLabel?: string }
  ) => number;
  triggerImpactFlash?: (color: string, duration?: number) => void;
  triggerPlayerRecoil?: (dx: number, dy: number, squash?: number) => void;
  onHudDirty: (() => void) | null;
  pushSystemLog: (codeLine: string, overrideLine?: string, tone?: SystemLogEntry['tone']) => void;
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
      life: 0.38 + Math.random() * 0.36,
      maxLife: 0.74,
    });
  }
}

export function pushShockwave(ctx: LoopWorldContext, sw: ShockwaveRing): void {
  if (ctx.shockwaves.length >= CAPS.SHOCKWAVES) ctx.shockwaves.shift();
  ctx.shockwaves.push(sw);
}

export function pushLightningBolt(ctx: LoopWorldContext, bolt: LightningBoltVfx): void {
  if (ctx.lightningBolts.length >= CAPS.LIGHTNING_BOLTS) ctx.lightningBolts.shift();
  ctx.lightningBolts.push(bolt);
}

export function pushPaintedZone(ctx: LoopWorldContext, zone: PaintedLoopZone): void {
  const maxZones = ctx.relics.has('prism_canvas') ? 7 : 5;
  while (ctx.paintedZones.length >= maxZones) ctx.paintedZones.shift();
  ctx.paintedZones.push(zone);
}

/**
 * 地形/环境互动限时【织绒护盾】（Spec 006）：
 * - 上限严格 1 层、默认持续 4.5s（圆规借力 6.0s）、冷却 6.0s（荆棘织铠 4.0s）
 * - 仅在绕柱/顺风带/借篝火且至少命中 1 只敌人时触发，杜绝原地绕空柱无限刷盾！
 */
export function tryGrantTerrainYarnShield(world: LoopWorldContext, reasonLabel: string): boolean {
  if (world.yarnShieldCd > 0) return false;
  const compassRank = world.getRelicRank('pillar_compass');
  const thornRank = world.getRelicRank('thorn_weave');
  const baseDur = compassRank >= 3 ? 7.5 : compassRank >= 1 ? 6.0 : 4.5;
  const duration = baseDur + (thornRank >= 3 ? 1.5 : 0);
  const cd = thornRank >= 3 ? 2.4 : thornRank === 2 ? 3.2 : thornRank === 1 ? 4.2 : 6.0;
  world.yarnShieldTimer = Math.max(world.yarnShieldTimer, duration);
  world.yarnShieldCd = cd;
  pushShockwave(world, {
    x: world.player.x,
    y: world.player.y,
    radius: 14,
    maxRadius: 72,
    color: '#ffd166',
    life: 0.34,
    maxLife: 0.34,
  });
  spawnParticles(world, world.player.x, world.player.y, '#ffd166', 10, 140, 4.2);
  addPopup(
    world,
    world.player.x,
    world.player.y - 34,
    `织绒护盾 (${duration.toFixed(1)}s)`,
    '#ffd166',
    1.04,
    reasonLabel
  );
  world.onHudDirty?.();
  return true;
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
  let safeY = y;
  for (let tries = 0; tries < 6; tries++) {
    const clash = ctx.popups.some(
      (p) => Math.abs(p.x - x) < 185 && Math.abs(p.y - safeY) < 44
    );
    if (!clash) break;
    safeY += safeY < 260 ? 44 : -44;
  }
  ctx.popups.push({
    x,
    y: Math.max(126, Math.min(590, safeY)),
    vy: -46,
    label,
    subLabel,
    color,
    scale,
    life: 1.2,
    maxLife: 1.2,
  });
}

export function emitFlowerDrop(
  world: LoopWorldContext,
  x: number,
  y: number,
  amount: number
): void {
  if (amount <= 0) return;
  for (let i = 0; i < amount; i++) {
    if (world.flyingFlowers.length >= CAPS.FLYING_FLOWERS) {
      world.driedFlowers += 1;
      continue;
    }
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
    const spd = 85 + Math.random() * 65;
    world.flyingFlowers.push({
      id: world.nextEntityId++,
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 45,
      popTimer: 0.38 + i * 0.08,
      amount: 1,
    });
  }
  spawnParticles(world, x, y, '#ffd166', 6 + amount * 3, 130, 4.2);
}

export function emitKillThreadGrowth(world: LoopWorldContext, foe: Enemy): void {
  if (foe.deadProcessed) return;
  foe.deadProcessed = true;
  world.totalKills++;

  // 先快照现有敌人列表，避免分裂新怪被同一帧死亡溅射连锁吞噬或边遍历边修改数组
  const existingEnemies = world.enemies.slice();

  // D 怪：裂影雪团死亡时分裂为 3 只高速小雪球（带同屏硬上限防止极端连锁卡顿/闪退）！
  if (foe.kind === 'split_snowball') {
    spawnParticles(world, foe.x, foe.y, '#90e0ef', 14, 190, 5);
    const spawnBudget = Math.max(0, Math.min(3, CAPS.MAX_ENEMIES_SPLIT - world.enemies.length));
    for (let i = 0; i < spawnBudget; i++) {
      const ang = (i / 3) * Math.PI * 2 + Math.random() * 0.5;
      world.enemies.push({
        id: world.nextEntityId++,
        kind: 'mini_snowball',
        x: foe.x + Math.cos(ang) * 18,
        y: foe.y + Math.sin(ang) * 18,
        vx: Math.cos(ang) * 185,
        vy: Math.sin(ang) * 185,
        radius: 10,
        hp: 24,
        maxHp: 24,
        speed: 112,
        armorShells: 0,
        maxArmorShells: 0,
        frozenTimer: 0,
        paintMarked: foe.paintMarked, // 继承母体彩墨标记，连爆更爽！
        burnTimer: foe.burnTimer > 0 ? 2.5 : 0,
        burnDps: foe.burnDps,
        burnArmorAccum: 0,
        sparkStacks: 0,
        shieldedTimer: 0,
        vulnerableTimer: 0,
        flashTimer: 0.15,
        chargeTimer: 2,
        chargeDirX: 0,
        chargeDirY: 0,
        skillTimer: 2,
        grazeCd: 0,
        facingAngle: ang,
        animPhase: Math.random() * 6.28,
        stepDustTimer: 0.12,
      });
    }
    if (spawnBudget > 0) addPopup(world, foe.x, foe.y - 16, `雪团分裂 ×${spawnBudget}！`, '#90e0ef', 0.92);
  }

  // 【寒霜编丝】改件：冰冻怪阵亡时炸裂 3 / 5 / 7 枚穿透寒冰碎刺！
  const frostRank = world.getRelicRank('frost_braid');
  if (frostRank > 0 && foe.frozenTimer > 0) {
    const shardCount = frostRank >= 3 ? 7 : frostRank === 2 ? 5 : 3;
    const shardDmg = frostRank >= 3 ? 38 : frostRank === 2 ? 34 : 28;
    fireHomingBolts(world, foe, shardCount, shardDmg, '#72efdd', frostRank >= 2 ? 0.9 : 0.65, {
      pierce: frostRank >= 3 ? 2 : 1,
      sparkApply: frostRank >= 3,
    });
  }

  // 【余烬线芯】改件：灼烧致死向周围 100 / 135 / 170px 传染灼烧余烬，棱彩触发烈焰新星破甲！
  const emberRank = world.getRelicRank('ember_thread');
  if (emberRank > 0 && foe.burnTimer > 0) {
    const spreadR = emberRank >= 3 ? 170 : emberRank === 2 ? 135 : 100;
    pushShockwave(world, {
      x: foe.x,
      y: foe.y,
      radius: 10,
      maxRadius: spreadR,
      color: '#ff6b35',
      life: 0.3,
      maxLife: 0.3,
    });
    for (const near of existingEnemies) {
      if (near.id !== foe.id && near.hp > 0 && dist(near, foe) < spreadR) {
        applyBurn(near, emberRank >= 2 ? 4.2 : 3.5, emberRank >= 2 ? 28 : 22);
        if (emberRank >= 3) {
          applyDamageToEnemy(world, near, 44, { armorPierce: 1, tag: 'burn' });
        }
      }
    }
    if (emberRank >= 3) {
      addPopup(world, foe.x, foe.y - 22, '烈焰新星破甲！', '#ff6b35', 0.96);
    }
  }

  // 彩墨易伤怪死亡或调色盘觉醒：彩墨连环尸爆溅射（随伙伴星级缩放，画师知音专精【春色满园】范围 +45%，霓虹烈焰同步引燃）！
  const paletteKnot = world.knots.find((k) => k.keepsakeId === 'palette');
  const hasPaletteKnot = !!paletteKnot;
  const prismRank = world.getRelicRank('prism_canvas');
  if (foe.paintMarked && (hasPaletteKnot || prismRank > 0)) {
    const pStars = paletteKnot?.stars ?? 1;
    const isPainterSoulmate = paletteKnot?.companionId === 'painter';
    const splashDmg = hasPaletteKnot ? 42 + pStars * 14 : prismRank >= 3 ? 46 : 34;
    const baseSplashR = prismRank >= 3 ? 180 : 110 + (pStars - 1) * 28;
    const splashR = isPainterSoulmate ? Math.round(baseSplashR * 1.45) : baseSplashR;
    const hasNeon = world.activeDuos.includes('neon_blaze');
    spawnParticles(world, foe.x, foe.y, '#ff5d8f', 10, 180, 5);
    for (const near of existingEnemies) {
      if (near.id !== foe.id && near.hp > 0 && dist(near, foe) < splashR) {
        near.paintMarked = true;
        if (hasNeon) applyBurn(near, 3.0, 22);
        applyDamageToEnemy(world, near, splashDmg, { armorPierce: 0, tag: 'paint' });
      }
    }
  }

  // 防崩坏干花掉落（Spec 008）：守门小 Boss 掉 2 朵，第 1 夜雪冠头目与每夜唯一【衔花精英 (carriesFlower)】掉 1 朵！
  if (foe.isMiniBoss) {
    emitFlowerDrop(world, foe.x, foe.y, 2);
  } else if (foe.carriesFlower || foe.isStageElite) {
    emitFlowerDrop(world, foe.x, foe.y, 1);
  }

  // v5.0 生态怪专属击杀反馈：
  // 1) 滚雪球小妖死亡：若雪球已滚大，炸裂反伤周围敌军！
  if (foe.kind === 'snow_roller' && (foe.snowballScale ?? 1) >= 1.2) {
    const blastR = Math.round(95 + (foe.snowballScale ?? 1) * 30);
    const blastDmg = Math.round(35 + (foe.snowballScale ?? 1) * 24);
    pushShockwave(world, {
      x: foe.x,
      y: foe.y,
      radius: 14,
      maxRadius: blastR,
      color: '#e8f6ff',
      life: 0.34,
      maxLife: 0.34,
    });
    for (const near of existingEnemies) {
      if (near.id !== foe.id && near.hp > 0 && dist(near, foe) < blastR) {
        near.stunTimer = Math.max(near.stunTimer ?? 0, 1.1);
        applyDamageToEnemy(world, near, blastDmg, { tag: 'chill' });
      }
    }
    addPopup(world, foe.x, foe.y - 24, `雪球炸裂反伤 ${blastDmg}！`, '#caf0f8', 1.06);
  }
  // 2) 风雪唤潮者死亡：触发【逆转暖流】清空敌方弹幕并直接点亮最近暖能信标塔！
  if (foe.kind === 'storm_herald') {
    world.enemyProjectiles = [];
    if (world.hazards) {
      world.hazards.frostPatches = world.hazards.frostPatches.filter((p) => p.kind !== 'cyclone');
      let nearest = world.hazards.lanterns[0];
      let bestD = Infinity;
      for (const l of world.hazards.lanterns) {
        const ld = dist(l, foe);
        if (l.litTimer <= 0 && ld < bestD) {
          bestD = ld;
          nearest = l;
        }
      }
      if (nearest) nearest.litTimer = nearest.maxLit;
    }
    pushShockwave(world, {
      x: foe.x,
      y: foe.y,
      radius: 18,
      maxRadius: 240,
      color: '#ffd166',
      life: 0.44,
      maxLife: 0.44,
    });
    addPopup(world, foe.x, foe.y - 28, '逆转暖流 · 清弹并点亮信标塔！', '#ffd166', 1.18);
  }

  // 收敛永久涨线（上限 150px），防止线越来越长导致无脑化（拟态残响机兵掉落双倍魂线能量！）
  const gainPx = foe.isMiniBoss
    ? 30
    : foe.kind === 'mirror_husk'
    ? 26
    : foe.kind === 'frost_rhino' || foe.kind === 'scissor_crab'
    ? 14
    : 6;
  const gainSpd = foe.isMiniBoss ? 4.5 : foe.kind === 'mirror_husk' ? 3.2 : foe.kind === 'scissor_crab' ? 1.8 : 0.75;
  if (world.flyingThreads.length >= CAPS.FLYING_THREADS) {
    world.killLengthBonus = Math.min(150, world.killLengthBonus + gainPx);
    world.killSpeedPct = Math.min(36, world.killSpeedPct + gainSpd);
    return;
  }
  world.flyingThreads.push({
    x: foe.x,
    y: foe.y,
    gainPx,
    gainSpeedPct: gainSpd,
    color: foe.isMiniBoss ? '#ffd166' : '#ff4d6d',
  });
}

export function applyBurn(foe: Enemy, sec: number, dps: number): void {
  foe.burnTimer = Math.max(foe.burnTimer, sec);
  foe.burnDps = Math.max(foe.burnDps, dps);
}

/**
 * 施加电弧层数：满 3 层自动触发【连锁高压落雷】，破 1 层冰甲并跳跃 2 只怪！
 */
export function addSparkStacks(world: LoopWorldContext, foe: Enemy, stacks: number, baseDmg = 56): void {
  if (foe.hp <= 0) return;
  foe.sparkStacks += stacks;
  if (foe.sparkStacks < 3) return;

  foe.sparkStacks -= 3;
  const isSuperconduct = foe.frozenTimer > 0;
  const hasSuperDuo = world.activeDuos.includes('superconduct_shatter');
  const voltRank = world.getRelicRank('volt_spool');
  const voltMult = voltRank >= 3 ? 1.45 : voltRank === 2 ? 1.3 : 1.0;
  const boltDmg = Math.round(baseDmg * voltMult * (isSuperconduct ? (hasSuperDuo ? 1.45 : 1.3) : 1.0));
  const pierce = voltRank >= 3 || (isSuperconduct && hasSuperDuo) ? 2 : 1;

  if (voltRank >= 3) {
    world.dashCd = 0;
  } else if (voltRank === 2) {
    world.dashCd = Math.max(0, world.dashCd * 0.3);
  } else if (voltRank === 1) {
    world.dashCd = Math.max(0, world.dashCd * 0.55);
  }

  applyDamageToEnemy(world, foe, boltDmg, { armorPierce: pierce, tag: 'spark' });
  pushLightningBolt(world, {
    x1: foe.x + (Math.random() - 0.5) * 30,
    y1: foe.y - 120,
    x2: foe.x,
    y2: foe.y,
    color: isSuperconduct ? '#72efdd' : '#ffd166',
    life: 0.24,
    maxLife: 0.24,
  });
  if (voltRank >= 3) {
    pushLightningBolt(world, {
      x1: foe.x + 26,
      y1: foe.y - 115,
      x2: foe.x,
      y2: foe.y,
      color: '#00f5d4',
      life: 0.26,
      maxLife: 0.26,
    });
  }
  if (isSuperconduct) {
    addPopup(world, foe.x, foe.y - 26, hasSuperDuo ? '超导碎甲 ★' : '超导落雷！', '#72efdd', 1.05);
  }

  const maxJumps = Math.min(
    4,
    (isSuperconduct && hasSuperDuo ? 3 : 2) + (voltRank >= 3 ? 2 : voltRank === 2 ? 1 : 0)
  );
  const jumps = world.enemies
    .filter((other) => other.id !== foe.id && other.hp > 0 && dist(other, foe) < 210)
    .sort((a, b) => dist(a, foe) - dist(b, foe))
    .slice(0, maxJumps);
  for (const j of jumps) {
    pushLightningBolt(world, {
      x1: foe.x,
      y1: foe.y,
      x2: j.x,
      y2: j.y,
      color: '#00f5d4',
      life: 0.22,
      maxLife: 0.22,
    });
    applyDamageToEnemy(world, j, Math.round(boltDmg * 0.65), { armorPierce: 1, tag: 'spark' });
  }
  if (world.activeDuos.includes('domino_echo')) {
    detonateNearbyPaintedZones(world, foe, 195, Math.round(boltDmg * 0.75));
  }
}

export function detonateNearbyPaintedZones(
  world: LoopWorldContext,
  origin: Vec2,
  scanRadius: number,
  damage: number
): number {
  let count = 0;
  const hasNeon = world.activeDuos.includes('neon_blaze');
  for (const z of world.paintedZones) {
    if (z.chainTriggered || z.alpha <= 0.14 || dist(z.centroid, origin) > scanRadius) continue;
    z.chainTriggered = true;
    count++;
    pushShockwave(world, {
      x: z.centroid.x,
      y: z.centroid.y,
      radius: 14,
      maxRadius: 155,
      color: hasNeon ? '#ff6b35' : '#c77dff',
      life: 0.32,
      maxLife: 0.32,
    });
    for (const foe of world.enemies) {
      if (foe.hp > 0 && dist(foe, z.centroid) < 155) {
        foe.paintMarked = true;
        if (hasNeon) applyBurn(foe, 3.0, 22);
        applyDamageToEnemy(world, foe, damage, { armorPierce: 1, tag: 'paint' });
      }
    }
    addPopup(world, z.centroid.x, z.centroid.y - 18, `极光连爆 ${damage}`, '#c77dff', 0.98);
  }
  return count;
}

export interface DamageOpts {
  armorPierce?: number;
  bypassArmor?: boolean;
  tag?: 'burn' | 'paint' | 'chill' | 'spark' | 'impact' | 'loop';
  skipThermalSplash?: boolean;
}

/**
 * 统一伤害、多段冰甲与【硬上限独立乘区 ≤ 1.50×】元素反应结算（杜绝数值崩坏）
 */
export function applyDamageToEnemy(
  world: LoopWorldContext,
  foe: Enemy,
  rawDamage: number,
  opts: DamageOpts = {}
): number {
  if (foe.hp <= 0) return 0;
  let dmg = rawDamage;

  if (foe.shieldedTimer > 0) {
    dmg *= 0.62;
  }
  // v5.0 潜冰/钻雪/镜盾/翻壳/湿身 生态伤害交互（与防膨胀反应上限正交）
  if (foe.submerged && !opts.bypassArmor) {
    dmg *= 0.28;
  }
  if (foe.burrowed && opts.tag !== 'impact' && opts.tag !== 'loop') {
    dmg *= 0.45;
  }
  if (foe.kind === 'glacier_turtle' && (foe.flippedTimer ?? 0) > 0) {
    dmg *= 1.85;
  } else if (foe.kind === 'glacier_turtle' && opts.tag !== 'loop' && opts.tag !== 'burn' && !opts.bypassArmor) {
    dmg *= 0.55;
  }
  if (foe.kind === 'pendulum_golem' && !foe.shieldBroken && opts.tag !== 'loop' && !opts.bypassArmor) {
    dmg *= 0.52;
  }
  // 冰湖冰窟湿身态：雷/冰命中触发强超导破甲！
  if ((foe.soakedTimer ?? 0) > 0 && (opts.tag === 'spark' || opts.tag === 'chill')) {
    dmg *= 1.5;
    opts = { ...opts, armorPierce: (opts.armorPierce ?? 1) + 1 };
    spawnParticles(world, foe.x, foe.y, '#72efdd', 8, 160, 4.2);
  }

  // 独立乘区 ②：元素反应 / 易伤 / 虚弱（合并计算，严格硬封顶 1.50×！）
  let reactionMult = 1.0;
  if (foe.paintMarked) reactionMult += 0.24;
  if (foe.vulnerableTimer > 0) reactionMult += 0.45;

  const hasWatchKnot = world.knots.some((k) => k.keepsakeId === 'watch');
  const hasSculptorWatchSoulmate = world.knots.some(
    (k) => k.companionId === 'sculptor' && k.keepsakeId === 'watch'
  );
  if ((foe.frozenTimer > 0 || (foe.stunTimer ?? 0) > 0) && (hasWatchKnot || opts.tag === 'impact')) {
    reactionMult += 0.24;
    if (hasSculptorWatchSoulmate && foe.frozenTimer > 0) {
      opts = { ...opts, armorPierce: (opts.armorPierce ?? 1) + 1 };
    }
  }

  const isThermal =
    (opts.tag === 'burn' && foe.frozenTimer > 0) || (opts.tag === 'chill' && foe.burnTimer > 0);
  if (isThermal) {
    reactionMult += 0.28;
    spawnParticles(world, foe.x, foe.y, '#ff9f1c', 7, 150, 4.2);
    if (world.activeDuos.includes('thermal_shock') && !opts.skipThermalSplash) {
      pushShockwave(world, {
        x: foe.x,
        y: foe.y,
        radius: 14,
        maxRadius: 125,
        color: '#ffb703',
        life: 0.3,
        maxLife: 0.3,
      });
      for (const near of world.enemies) {
        if (near.id !== foe.id && near.hp > 0 && dist(near, foe) < 125) {
          applyDamageToEnemy(world, near, Math.round(rawDamage * 0.35), {
            armorPierce: 1,
            tag: 'impact',
            skipThermalSplash: true,
          });
        }
      }
    }
  }

  if (opts.tag === 'burn' && foe.paintMarked) {
    reactionMult += world.activeDuos.includes('neon_blaze') ? 0.34 : 0.18;
  }

  dmg *= Math.min(1.5, reactionMult);

  const pierce = opts.armorPierce ?? 1;
  if (!opts.bypassArmor && foe.armorShells > 0) {
    if (pierce > 0) {
      const broken = Math.min(foe.armorShells, pierce);
      foe.armorShells -= broken;
      sound.playArmorShatter();
      spawnStyledParticles(world.particles, CAPS.PARTICLES, foe.x, foe.y, {
        color: '#90e0ef',
        coreColor: '#ffffff',
        count: 11,
        speed: 225,
        size: 6,
        shape: 'shard',
      });
      if (world.impactLines) {
        spawnImpactLines(world.impactLines, foe.x, foe.y, '#72efdd', 8, 16, 48);
      }
      if (foe.armorShells === 0) {
        if (foe.isMiniBoss) {
          foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 3.6);
          world.triggerImpactFlash?.('#ffd166', 0.16);
        }
        addPopup(world, foe.x, foe.y - 24, '冰甲碎裂！', '#72efdd', 1.08);
      } else {
        addPopup(world, foe.x, foe.y - 22, `破甲！(剩${foe.armorShells}层)`, '#caf0f8', 0.92);
      }
    }
    dmg *= foe.armorShells > 0 ? 0.34 : 0.74;
  }

  const finalDmg = Math.max(4, Math.round(dmg));
  foe.hp -= finalDmg;
  foe.flashTimer = 0.16;
  // 精细受击弹性后座与挤压回弹
  const rdx = foe.x - world.player.x;
  const rdy = foe.y - world.player.y;
  const rd = Math.hypot(rdx, rdy) || 1;
  const kick = foe.isMiniBoss ? 6.5 : 8.5;
  foe.hitRecoilX = (rdx / rd) * kick;
  foe.hitRecoilY = (rdy / rd) * kick;
  foe.squashAmt = foe.isMiniBoss ? -0.14 : -0.22;
  world.totalDamageDealt += finalDmg;

  if (foe.hp <= 0) {
    emitKillThreadGrowth(world, foe);
    spawnStyledParticles(world.particles, CAPS.PARTICLES, foe.x, foe.y, {
      color: foe.isMiniBoss ? '#ffd166' : foe.kind === 'scissor_crab' ? '#ff4d6d' : '#90e0ef',
      coreColor: '#ffffff',
      count: foe.isMiniBoss ? 22 : 9,
      speed: foe.isMiniBoss ? 270 : 205,
      size: foe.isMiniBoss ? 7 : 5.2,
      shape: foe.isMiniBoss ? 'star' : 'shard',
    });
    if (foe.isMiniBoss && world.impactLines) {
      spawnImpactLines(world.impactLines, foe.x, foe.y, '#ffd166', 14, 28, 95);
      world.triggerImpactFlash?.('#ffd166', 0.22);
    }
  }
  return finalDmg;
}

export function fireHomingBolts(
  world: LoopWorldContext,
  origin: Vec2,
  count: number,
  damage: number,
  color = '#ff7b00',
  freezeSec = 0,
  extra?: { burnSec?: number; paintApply?: boolean; sparkApply?: boolean; pierce?: number }
): void {
  const room = CAPS.PROJECTILES - world.projectiles.length;
  if (room <= 0) return;
  const n = Math.min(count, room);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + Math.random() * 0.25;
    world.projectiles.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(ang) * 355,
      vy: Math.sin(ang) * 355,
      radius: 7.5,
      damage,
      color,
      freezeSec,
      burnSec: extra?.burnSec,
      paintApply: extra?.paintApply,
      sparkApply: extra?.sparkApply,
      pierce: extra?.pierce,
      life: 1.35,
      homing: true,
    });
  }
}

export function fireCrossStarBeam(
  world: LoopWorldContext,
  origin: Vec2,
  damage: number,
  extra?: { dye?: CompanionDyeElement; color?: string }
): void {
  const dye = extra?.dye;
  const beamColor =
    extra?.color ??
    (dye === 'burn'
      ? '#ff7b29'
      : dye === 'paint'
      ? '#ff5d8f'
      : dye === 'chill'
      ? '#72efdd'
      : '#ffd166');
  if (world.starBeams) {
    if (world.starBeams.length >= CAPS.STAR_BEAMS) world.starBeams.shift();
    world.starBeams.push({
      x: origin.x,
      y: origin.y,
      life: 0.56,
      maxLife: 0.56,
      color: beamColor,
    });
  }
  pushShockwave(world, {
    x: origin.x,
    y: origin.y,
    radius: 16,
    maxRadius: 245,
    color: beamColor,
    life: 0.36,
    maxLife: 0.36,
  });
  const beamPierce = dye === 'impact' ? 2 : 1;
  // 横贯 1280×720 全屏的十字星轨激光直接穿透沿途所有敌人并破甲（支持持有旅人元素染色）！
  for (const foe of world.enemies) {
    if (foe.hp <= 0) continue;
    if (Math.abs(foe.x - origin.x) < 42 || Math.abs(foe.y - origin.y) < 42) {
      if (dye === 'burn') applyBurn(foe, 3.8, 26);
      if (dye === 'paint') foe.paintMarked = true;
      if (dye === 'chill') foe.frozenTimer = Math.max(foe.frozenTimer, 1.5);
      applyDamageToEnemy(world, foe, Math.round(damage * 1.15), {
        armorPierce: beamPierce,
        tag: dye === 'burn' ? 'burn' : dye === 'paint' ? 'paint' : dye === 'chill' ? 'chill' : 'spark',
      });
      if (foe.hp > 0) {
        addSparkStacks(world, foe, dye === 'spark' ? 2 : 1, Math.round(damage * 0.6));
      }
    }
  }
  if (dye === 'paint' || world.activeDuos.includes('domino_echo')) {
    for (const z of world.paintedZones) {
      if (!z.chainTriggered && z.alpha > 0.14) {
        if (Math.abs(z.centroid.x - origin.x) < 95 || Math.abs(z.centroid.y - origin.y) < 95) {
          detonateNearbyPaintedZones(world, z.centroid, 120, Math.round(damage * 0.85));
        }
      }
    }
  }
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
        vx: dx * (340 + step * 95),
        vy: dy * (340 + step * 95),
        radius: 10,
        damage,
        color: beamColor,
        freezeSec: dye === 'chill' ? 1.35 : 0.65,
        burnSec: dye === 'burn' ? 3.2 : undefined,
        paintApply: dye === 'paint',
        sparkApply: true,
        pierce: dye === 'impact' ? 3 : 2,
        life: 1.15,
      });
    }
  }
}

/**
 * 破冰救人逻辑（同时支持画圈救人 & 铁拳燃芯重拳破冰救人！）
 */
export function rescueVillager(world: LoopWorldContext, v: TrappedVillager): void {
  if (v.saved || v.frozenLost) return;
  v.saved = true;
  v.saveAnim = 1.0;

  const comp = COMPANION_MAP[v.companionId];
  const existing = world.knots.find((k) => k.companionId === v.companionId);
  if (existing) {
    existing.stars = Math.min(3, existing.stars + 1);
    existing.pulseTimer = 0.85;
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
  pushShockwave(world, {
    x: v.x,
    y: v.y,
    radius: 14,
    maxRadius: 118,
    color: '#ff8fa3',
    life: 0.45,
    maxLife: 0.45,
  });
  spawnParticles(world, v.x, v.y, '#ff8fa3', 12, 185, 5.5);
  spawnParticles(world, v.x, v.y, '#ffd166', 16, 200, 5.5);

  const quoteShort =
    comp.quoteSaved.length > 18 ? `${comp.quoteSaved.slice(0, 18)}…` : comp.quoteSaved;
  if (v.warmth >= 65) {
    emitFlowerDrop(world, v.x, v.y, 1);
  }
  addPopup(world, v.x, v.y - 42, `♥ 破冰同行 · ${comp.name}`, '#ffd166', 1.18, `“${quoteShort}”`);
  world.pushSystemLog(
    `[LOG] 发现生命体征：${comp.name} · 已接入同行信号`,
    `> 温度记录：有人把手搭在了我的铁壳上。`,
    'override'
  );
  world.onHudDirty?.();
}

/**
 * 触发随机有限燃料篝火的战术效果（彻底移除无脑追踪清屏火球！）
 */
export function triggerCampfireTacticalBoost(
  world: LoopWorldContext,
  c: CampfireProp,
  affectedEnemies: Enemy[]
): boolean {
  if (c.extinguished || c.cooldown > 0 || c.usesLeft <= 0) return false;
  c.usesLeft--;
  c.flareTimer = 1.0;
  if (c.usesLeft <= 0) {
    c.extinguished = true;
    c.respawnTimer = 8.5;
    c.cooldown = 0;
  } else {
    c.cooldown = c.maxCooldown; // 3.2s 短冷却
  }

  sound.playFireBurst();
  if (world.hazards) {
    world.hazards.carryEmberTimer = 6.5;
    world.hazards.villageDimActive = false;
  }
  pushShockwave(world, {
    x: c.x,
    y: c.y,
    radius: 22,
    maxRadius: 215,
    color: '#ff8c42',
    life: 0.4,
    maxLife: 0.4,
  });
  spawnParticles(world, c.x, c.y, '#ff9f1c', 22, 220, 5.5);

  // 对圈内/火堆邻近敌人施加灼烧融甲；若吞火霜兽被连同火堆包进去，触发巨额【反烹破甲】！
  for (const foe of affectedEnemies) {
    if (foe.hp <= 0) continue;
    applyBurn(foe, 4.5, 26);
    if (foe.kind === 'fire_eater_yeti') {
      foe.armorShells = 0;
      foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 4.2);
      applyDamageToEnemy(world, foe, 165, { bypassArmor: true, tag: 'burn' });
      addPopup(world, foe.x, foe.y - 34, '反烹破甲！吞火兽虚弱！', '#ff9f1c', 1.32);
    } else if (foe.armorShells > 0) {
      foe.armorShells--;
      spawnParticles(world, foe.x, foe.y, '#ffd166', 8, 150, 4.5);
    }
  }

  // 为 340px 内冰封旅人大幅回温
  for (const v of world.villagers) {
    if (!v.saved && !v.frozenLost && dist(v, c) < 340) {
      v.warmth = Math.min(100, v.warmth + 34);
    }
  }

  const fuelNote =
    c.extinguished ? '柴薪燃尽 · 8.5s 后异地重燃' : `余薪 ${c.usesLeft}/${c.maxUses} 格 · 灼烧融甲`;
  addPopup(world, c.x, c.y - 30, '借火引燃！', '#ff9f1c', 1.15, fuelNote);
  return true;
}

export interface SynergyBurstOpts {
  polygon: Vec2[];
  centroid: Vec2;
  area: number;
  perimeter: number;
  targets: Enemy[];
  campfireBoosted: boolean;
  pillarWrapped: boolean;
  windBoosted: boolean;
  isLightningCut: boolean;
  isWeaveSnap?: boolean;
  burstKind: 'loop' | 'taut_slam' | 'shuttle_recall';
  procOverride?: number;
  wallSlamCount?: number;
  recalledNeedleCount?: number;
  crossSlashCount?: number;
}

/**
 * 统一核心爆发结算器（Spec 006 / 007 防崩坏与风险收益重定契约）：
 * finalDamage = round(baseChips * additivePool * skillMult(<=1.35) * procCoeff)
 * 其中 reactionMult(<=1.50) 在 applyDamageToEnemy 中独立封顶结算！
 * - 织环绕圈：1.20× 顶格协同 + 默认 2 层破甲 + 多怪一锅端阶梯奖赏 + 清弹幕 + 全圈传染 + 织步瞬斩
 * - 绷弦红拳定向重拳：蓄力 0.38×~0.65× 协同 + 默认 1 层破甲（撞柱/撞墙/保龄球撞怪触发额外破甲与眩晕）
 * - 飞梭织针右键收线：按针数阶梯 0.48×~0.95× 协同 + 拔针破甲 + 多线交织割裂
 */
export function executeSynergyBurst(world: LoopWorldContext, opts: SynergyBurstOpts): void {
  const { polygon, centroid, area, perimeter, targets, campfireBoosted, pillarWrapped, windBoosted } = opts;
  const enemyCount = targets.length;
  const isLoop = opts.burstKind === 'loop';
  const isSlam = opts.burstKind === 'taut_slam';
  const isRecall = opts.burstKind === 'shuttle_recall';

  if (world.comboTimer > 0) world.comboCount++;
  else world.comboCount = 1;
  world.comboTimer = 3.4;

  // 地形/环境互动限时【织绒护盾】：严格要求命中至少 1 只敌人（绝不允许绕空柱无限刷盾！）
  if (enemyCount >= 1) {
    if (pillarWrapped) {
      tryGrantTerrainYarnShield(world, '绕柱借力护盾');
    } else if (windBoosted) {
      tryGrantTerrainYarnShield(world, '顺风疾驰护盾');
    } else if (campfireBoosted) {
      tryGrantTerrainYarnShield(world, '借火御寒护盾');
    }
  }

  const procCoeff = opts.procOverride ?? WEAPON_FORM_MAP[world.weapon].procCoeff;
  const emptySlots = 8 - world.bodyKeepsakes.size;

  // 1. 基础底伤池（织环冒险多包怪享受每只 +12 底伤，显著高于近战/飞梭的 +6！）
  let baseChips =
    30 +
    Math.min(8, enemyCount) * (isLoop ? 12 : 6) +
    Math.min(36, world.grazeBonusChips) +
    (campfireBoosted ? 24 : 0);
  world.grazeBonusChips = 0;

  // 2. 唯一加算增伤池（伙伴/信物/星级/连击/拆件全并入加算，杜绝多乘区指数爆炸！）
  let additiveBonus = emptySlots * 0.18 + Math.min(4, Math.max(0, world.comboCount - 1)) * 0.10;
  const harmonicRank = world.getRelicRank('harmonic_tether');
  if (harmonicRank > 0) {
    const perTag = harmonicRank >= 3 ? 0.24 : harmonicRank === 2 ? 0.18 : 0.12;
    additiveBonus += collectActiveSynergyTags(world.knots, world.relics).size * perTag;
    if (harmonicRank >= 2) {
      additiveBonus += world.activeDuos.length * 0.15;
    }
  }
  const barbedRank = world.getRelicRank('barbed_recall');
  if (isRecall && barbedRank > 0) {
    additiveBonus += barbedRank >= 3 ? 0.48 : barbedRank === 2 ? 0.34 : 0.22;
  }
  const springRank = world.getRelicRank('spring_coil_fist');
  if (isSlam && springRank >= 2) {
    additiveBonus += 0.18;
  }

  const prismRank = world.getRelicRank('prism_canvas');
  const emberRank = world.getRelicRank('ember_thread');
  const frostRank = world.getRelicRank('frost_braid');
  const voltRank = world.getRelicRank('volt_spool');
  const compassRank = world.getRelicRank('pillar_compass');

  // 织环默认 2 层破甲（小圈 3 层），近战与飞梭默认 1 层（靠撞柱/拔针/交织叠加），共鸣纺锤棱彩按共鸣数额外破甲
  let armorPierce = (isLoop ? 2 : 1) + (harmonicRank >= 3 ? world.activeDuos.length : 0);
  let lingerDuration =
    prismRank >= 3 ? 10.0 : prismRank === 2 ? 8.0 : prismRank === 1 ? 6.0 : campfireBoosted ? 4.4 : 2.8;
  let isFireZone = campfireBoosted || emberRank > 0 || world.activeDuos.includes('neon_blaze');
  let applyPaintToTargets = prismRank > 0;
  let applyBurnToTargets = campfireBoosted || emberRank > 0;
  let applyChillToTargets = frostRank > 0;
  let applySparkCount = voltRank >= 2 ? 2 : voltRank === 1 ? 1 : 0;
  let painterAmplifyActive = false;
  let bonusTagNote = isSlam ? '绷弦重拳' : isRecall ? `扯线收割 ×${opts.recalledNeedleCount ?? 1}` : '';

  // 织环专属「一锅端」多怪阶梯奖赏 + 冰舞心流提速！
  if (isLoop && enemyCount >= 1) {
    if (enemyCount >= 5) {
      additiveBonus += 0.42;
      world.weaveSlideCd = 0;
      world.dashCd = Math.min(world.dashCd, 0.25);
      world.loopFlowTimer = Math.max(world.loopFlowTimer, 2.2);
      for (const e of world.enemies) {
        if (e.hp > 0 && dist(e, centroid) < 290) {
          e.vx += (centroid.x - e.x) * 1.45;
          e.vy += (centroid.y - e.y) * 1.45;
        }
      }
      bonusTagNote = '一锅端 · 星穹收网！';
    } else if (enemyCount >= 3) {
      additiveBonus += 0.22;
      world.weaveSlideCd *= 0.65;
      world.dashCd *= 0.65;
      world.loopFlowTimer = Math.max(world.loopFlowTimer, 1.8);
      bonusTagNote = '满载绞杀！';
    } else {
      world.loopFlowTimer = Math.max(world.loopFlowTimer, 1.5);
    }
  }

  if (harmonicRank >= 2) {
    const pullR = harmonicRank >= 3 ? 240 : 185;
    const pullK = harmonicRank >= 3 ? 1.55 : 0.95;
    for (const e of world.enemies) {
      if (e.hp > 0 && dist(e, centroid) < pullR) {
        e.vx += (centroid.x - e.x) * pullK;
        e.vy += (centroid.y - e.y) * pullK;
      }
    }
  }

  // 第 5 夜绝岭：白化暴雪期位于亮信标塔或暖圈庇护下，触发「暖流过载 +35%」（并入加算池防膨胀）
  if (world.hazards && world.hazards.blizzard.intensity > 0.25 && world.isWarmSheltered?.()) {
    additiveBonus += 0.35;
    bonusTagNote = bonusTagNote ? `${bonusTagNote}·暖流过载+35%` : '暖流过载 +35%';
  }

  // v5.0 特殊 Boss / 生态怪地形反制高光（全三武器兼容）：
  // 1) 圈住/重拳/扯线命中现身的冰下巨鳗寒螭 → 【锁螭封环】拖出瘫痪破甲！
  // 2) 雪崩巨像吸聚中被命中 → 打断风核破甲！
  // 3) 绝岭连同亮信标塔一起包圈/轰击巨像 → 【逆温崩核】清空冰甲！
  for (const e of targets) {
    if (e.kind === 'abyssal_ice_eel' && !e.submerged && (isSlam || isRecall || perimeter > 280)) {
      e.stunTimer = Math.max(e.stunTimer ?? 0, 3.8);
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 4.0);
      e.submergeTimer = Math.max(e.submergeTimer ?? 0, 4.5);
      armorPierce += 1;
      addPopup(world, e.x, e.y - 38, '锁螭封环！瘫痪破甲！', '#ffd166', 1.26);
    }
    if (e.kind === 'avalanche_warden' && (e.suctionTimer ?? 0) > 0) {
      e.suctionTimer = 0;
      e.stunTimer = 2.4;
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.6);
      armorPierce += 2;
      addPopup(world, e.x, e.y - 40, '打断风核吸聚！巨像破甲！', '#ffd166', 1.28);
    }
    if (
      e.kind === 'avalanche_warden' &&
      world.hazards?.lanterns.some((l) => l.litTimer > 0 && dist(l, centroid) < 165)
    ) {
      e.armorShells = 0;
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 4.2);
      addPopup(world, e.x, e.y - 42, '逆温崩核 · 清空全部冰甲！', '#ff9f1c', 1.32);
    }
    if (e.kind === 'glacier_turtle' && !isSlam) {
      e.flippedTimer = Math.max(e.flippedTimer ?? 0, 3.4);
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 3.4);
    }
  }

  // 3. 独立乘区 ①：操作 / 几何奖赏（严格硬封顶 1.35×！）
  let skillMult = 1.0;
  if (isLoop) {
    if (perimeter > 0 && perimeter < 340) {
      skillMult *= 1.22;
      armorPierce += 1;
      bonusTagNote = bonusTagNote ? `${bonusTagNote}·快切破甲` : '精巧快切破甲';
    } else if (perimeter > 680) {
      for (const e of world.enemies) {
        if (e.hp > 0 && dist(e, centroid) < 275) {
          e.vx += (centroid.x - e.x) * 1.15;
          e.vy += (centroid.y - e.y) * 1.15;
        }
      }
      bonusTagNote = bonusTagNote || '广域聚束';
    }
  }
  if (opts.isWeaveSnap) {
    skillMult *= 1.15;
    bonusTagNote = bonusTagNote ? `${bonusTagNote}·织步瞬斩` : '织步瞬斩';
  }
  if (pillarWrapped) {
    skillMult *= compassRank >= 3 ? 1.35 : compassRank === 2 ? 1.32 : compassRank === 1 ? 1.26 : 1.18;
    if (compassRank >= 1) world.dashCd = 0;
    if (compassRank >= 2) {
      armorPierce += 1;
      for (const e of world.enemies) {
        if (e.hp > 0 && dist(e, centroid) < 240) {
          e.vx += (centroid.x - e.x) * 1.4;
          e.vy += (centroid.y - e.y) * 1.4;
        }
      }
    }
    if (compassRank >= 3) {
      fireHomingBolts(world, centroid, 3, Math.round(42 * procCoeff), '#ffd166', 0.4, {
        sparkApply: true,
        pierce: 1,
      });
    }
    bonusTagNote = bonusTagNote ? `${bonusTagNote}·绕柱借力` : '绕柱借力';
  }
  if (windBoosted && isLoop) {
    skillMult *= 1.12;
    if (compassRank >= 3) world.dashCd = 0;
    bonusTagNote = bonusTagNote ? `${bonusTagNote}·顺风成环` : '顺风成环';
  }
  if (opts.wallSlamCount && opts.wallSlamCount > 0) {
    skillMult *= 1.26;
    bonusTagNote = '绷弦撞击处决';
  }
  if (opts.crossSlashCount && opts.crossSlashCount > 0) {
    skillMult *= 1.18;
    armorPierce += 1;
    bonusTagNote = bonusTagNote ? `${bonusTagNote}·交织割裂` : '交织割裂';
  }
  if (opts.isLightningCut) {
    const hasPenAwakened = world.knots.some((k) => k.keepsakeId === 'pen');
    skillMult *= hasPenAwakened ? 1.28 : 1.18;
    applySparkCount += hasPenAwakened ? 2 : 1;
    armorPierce += 1;
  }
  if (campfireBoosted) skillMult *= 1.14;
  skillMult = Math.min(1.35, skillMult);

  // 【叠影画布】改件 / 调色盘：新爆破触及旧画布 → 连锁二次爆炸！
  const overlappingZones = world.paintedZones.filter(
    (z) => z.alpha > 0.14 && dist(z.centroid, centroid) < 210
  );
  if (
    overlappingZones.length > 0 &&
    (prismRank > 0 || world.knots.some((k) => k.keepsakeId === 'palette'))
  ) {
    const chainRate = world.activeDuos.includes('domino_echo') ? 0.28 : 0.2;
    const chainRadius = prismRank >= 3 ? 195 : prismRank === 2 ? 175 : 160;
    const chainMult = prismRank >= 3 ? 1.65 : prismRank === 2 ? 1.3 : 1.0;
    additiveBonus += Math.min(3, overlappingZones.length) * chainRate;
    for (let zi = 0; zi < overlappingZones.length; zi++) {
      const z = overlappingZones[zi];
      z.chainTriggered = true;
      pushShockwave(world, {
        x: z.centroid.x,
        y: z.centroid.y,
        radius: 16,
        maxRadius: chainRadius,
        color: z.isFireZone || world.activeDuos.includes('neon_blaze') ? '#ff6b35' : '#e056fd',
        life: 0.34,
        maxLife: 0.34,
      });
      const chainDmg = Math.round((38 + baseChips * 0.42) * chainMult * (1 + zi * 0.18) * procCoeff);
      for (const foe of world.enemies) {
        if (foe.hp > 0 && dist(foe, z.centroid) < chainRadius) {
          if (prismRank >= 3) {
            foe.vx += (z.centroid.x - foe.x) * 1.45;
            foe.vy += (z.centroid.y - foe.y) * 1.45;
          }
          foe.paintMarked = true;
          if (isFireZone || world.activeDuos.includes('neon_blaze')) applyBurn(foe, 3.2, 22);
          applyDamageToEnemy(world, foe, chainDmg, { armorPierce: 1, tag: isFireZone ? 'burn' : 'paint' });
        }
      }
      addPopup(world, z.centroid.x, z.centroid.y - 18, `画布连爆 ${chainDmg}`, '#e056fd', 1.02);
    }
  }

  // 知音专精【春色满园】：盲眼女画师持有水彩调色盘时，全队所有位置伙伴无视站位共享 1.3× 增幅！
  if (world.knots.some((k) => k.companionId === 'painter' && k.keepsakeId === 'palette')) {
    painterAmplifyActive = true;
  }

  let extraBurnPower = 0;

  // 依次触发 1▸5 号同行伙伴（全并入加算池 + 知音专精 / 跨界染色机制特效，彻底终结指数膨胀！）
  for (let idx = 0; idx < world.knots.length; idx++) {
    const knot = world.knots[idx];
    knot.pulseTimer = 0.6 + idx * 0.08;
    const starBonus = 1 + (knot.stars - 1) * 0.25;

    let effectiveCompanion: CompanionId = knot.companionId;
    if (knot.companionId === 'diviner') {
      armorPierce += 1;
      for (let prev = idx - 1; prev >= 0; prev--) {
        if (world.knots[prev].companionId !== 'diviner') {
          effectiveCompanion = world.knots[prev].companionId;
          break;
        }
      }
    }

    const holderDye = getCompanionDyeElement(effectiveCompanion);
    const holderColor = getCompanionDyeColor(effectiveCompanion);
    // 跨界染色：非柴犬旅人持有【羽毛日记本】扩域 +35%；非雪塑旅人持有【金色怀表】凝时强化 +30%
    const diaryCrossRange =
      knot.keepsakeId === 'diary' && knot.companionId !== 'shiba' ? 1.35 : 1.0;
    const watchCrossBoost =
      knot.keepsakeId === 'watch' && knot.companionId !== 'sculptor' ? 1.3 : 1.0;

    switch (knot.keepsakeId) {
      case 'lantern': {
        const isHearthSoulmate = knot.companionId === 'match_girl';
        const baseDur = isHearthSoulmate ? 7.5 : 4.8;
        lingerDuration = Math.max(lingerDuration, baseDur + (knot.stars - 1) * 1.2);
        isFireZone = true;
        applyBurnToTargets = true;
        armorPierce += 1;
        extraBurnPower = Math.max(extraBurnPower, (isHearthSoulmate ? 14 : 6) + knot.stars * 4);
        break;
      }
      case 'palette':
        additiveBonus += 0.24 * starBonus;
        applyPaintToTargets = true;
        break;
      case 'diary':
        additiveBonus += Math.min(0.48, (0.18 + (area / 160000) * 0.24) * starBonus);
        break;
      case 'mirror': {
        const isDivinerSoulmate = knot.companionId === 'diviner';
        const boltCount = isDivinerSoulmate ? 12 : holderDye === 'impact' ? 10 : 8;
        const mirrorColor = isDivinerSoulmate ? holderColor : holderDye === 'chill' ? '#90e0ef' : holderColor;
        const freezeSec = holderDye === 'chill' ? 1.75 : 1.15;
        fireHomingBolts(
          world,
          centroid,
          boltCount,
          Math.round(28 * starBonus * procCoeff),
          mirrorColor,
          freezeSec,
          {
            burnSec: holderDye === 'burn' ? 3.2 : undefined,
            paintApply: holderDye === 'paint',
            sparkApply: holderDye === 'spark',
            pierce: holderDye === 'impact' ? 3 : 2,
          }
        );
        pushShockwave(world, {
          x: centroid.x,
          y: centroid.y,
          radius: 14,
          maxRadius: 190,
          color: mirrorColor,
          life: 0.32,
          maxLife: 0.32,
        });
        break;
      }
      case 'watch':
        if (world.timeFreezePulses) {
          if (world.timeFreezePulses.length >= CAPS.TIME_FREEZE_PULSES) world.timeFreezePulses.shift();
          world.timeFreezePulses.push({
            x: centroid.x,
            y: centroid.y,
            life: 0.72,
            maxLife: 0.72,
          });
        }
        pushShockwave(world, {
          x: centroid.x,
          y: centroid.y,
          radius: 20,
          maxRadius: 460,
          color: '#ffd166',
          life: 0.48,
          maxLife: 0.48,
        });
        for (const foe of world.enemies) {
          foe.frozenTimer = Math.max(foe.frozenTimer, 1.35 * starBonus);
        }
        break;
      case 'map':
        fireCrossStarBeam(world, centroid, Math.round(38 * starBonus * procCoeff), {
          dye: holderDye,
        });
        applySparkCount += holderDye === 'spark' ? 2 : 1;
        break;
    }

    const painterAddBoost = (painterAmplifyActive ? 1.3 : 1.0) * watchCrossBoost;
    switch (effectiveCompanion) {
      case 'painter':
        painterAmplifyActive = true;
        lingerDuration = Math.max(lingerDuration, 5.4 * diaryCrossRange);
        applyPaintToTargets = true;
        additiveBonus += 0.16 * starBonus * watchCrossBoost;
        break;
      case 'match_girl':
        isFireZone = true;
        applyBurnToTargets = true;
        lingerDuration = Math.max(lingerDuration, 4.4 * diaryCrossRange);
        baseChips += Math.round(28 * starBonus * painterAddBoost);
        armorPierce += 1;
        break;
      case 'shiba': {
        const isShibaDiarySoulmate = knot.companionId === 'shiba' && knot.keepsakeId === 'diary';
        const pullR = isShibaDiarySoulmate ? 360 : Math.round(250 * diaryCrossRange);
        const pullForce = isShibaDiarySoulmate ? 3.1 : 2.4;
        additiveBonus += (0.18 + Math.min(5, enemyCount) * 0.05) * starBonus * painterAddBoost;
        let pulledCount = 0;
        for (const e of world.enemies) {
          if (e.hp > 0 && dist(e, centroid) < pullR) {
            e.vx += (centroid.x - e.x) * pullForce;
            e.vy += (centroid.y - e.y) * pullForce;
            pulledCount++;
          }
        }
        // 知音专精【牧雪大团圆】：360px 吸聚撞击对聚拢怪群造成额外破甲重击伤害！
        if (isShibaDiarySoulmate && pulledCount >= 2) {
          const collideDmg = Math.round(38 * starBonus * procCoeff);
          for (const e of world.enemies) {
            if (e.hp > 0 && dist(e, centroid) < pullR) {
              applyDamageToEnemy(world, e, collideDmg, { armorPierce: 1, tag: 'impact' });
            }
          }
        }
        break;
      }
      case 'grandpa': {
        const clearR = Math.round(240 * diaryCrossRange);
        const freezeR = Math.round(265 * diaryCrossRange);
        baseChips += Math.round(20 * starBonus * watchCrossBoost);
        world.enemyProjectiles = world.enemyProjectiles.filter((ep) => dist(ep, centroid) > clearR);
        for (const e of world.enemies) {
          if (e.hp > 0 && dist(e, centroid) < freezeR) {
            e.frozenTimer = Math.max(e.frozenTimer, 1.6 * starBonus);
          }
        }
        break;
      }
      case 'postman':
        world.ghostSpeedTimer = Math.max(world.ghostSpeedTimer, 1.6 * starBonus * diaryCrossRange);
        applySparkCount += 1;
        additiveBonus += 0.16 * starBonus * watchCrossBoost;
        break;
      case 'forester':
        armorPierce += 1;
        additiveBonus += 0.18 * starBonus * painterAddBoost;
        break;
      case 'sculptor':
      case 'diviner':
        additiveBonus += 0.18 * starBonus * painterAddBoost;
        break;
    }
  }

  // 【余灰复燃】改件：爆破路过熄灭灰烬篝火强行复燃 1 / 2 / 3 薪！
  const rekindleRank = world.getRelicRank('campfire_rekindle');
  if (rekindleRank > 0) {
    for (const c of world.campfires) {
      if (c.extinguished && dist(c, centroid) < 195 + rekindleRank * 20) {
        c.extinguished = false;
        c.usesLeft = Math.min(c.maxUses, rekindleRank);
        c.cooldown = 0;
        if (rekindleRank >= 2) {
          pushShockwave(world, {
            x: c.x,
            y: c.y,
            radius: 16,
            maxRadius: 170,
            color: '#ff6b35',
            life: 0.34,
            maxLife: 0.34,
          });
          for (const foe of world.enemies) {
            if (foe.hp > 0 && dist(foe, c) < 170) {
              applyBurn(foe, 4.0, 28);
              applyDamageToEnemy(world, foe, 42, { armorPierce: 1, tag: 'burn' });
            }
          }
        }
        if (rekindleRank >= 3) {
          tryGrantTerrainYarnShield(world, '余灰复燃护盾');
        }
        addPopup(world, c.x, c.y - 26, `余灰复燃 +${c.usesLeft} 薪！`, '#ff6b35', 1.05);
      }
    }
  }

  // 【发条伴星】改件：随每次主动核心爆破同步齐射追踪元素星弹（随阶增加伴星数量/穿透/双发！）
  const starsRank = world.getRelicRank('clockwork_stars');
  if (starsRank > 0 && world.enemies.length > 0) {
    const bonusStars = starsRank >= 3 ? 2 : starsRank === 2 ? 1 : 0;
    const starCount = Math.max(1, world.knots.length) + bonusStars;
    const orbitR = 58;
    const boltDmg = Math.round((24 + starCount * 4) * (starsRank >= 2 ? 1.3 : 1.0) * procCoeff);
    const volleyCount = starsRank >= 3 ? 2 : 1;
    const pierce = starsRank >= 2 ? 2 : 1;
    for (let i = 0; i < starCount; i++) {
      const a = world.turretOrbitAngle + (i / starCount) * Math.PI * 2;
      const pos = {
        x: world.player.x + Math.cos(a) * orbitR,
        y: world.player.y + Math.sin(a) * orbitR,
      };
      fireHomingBolts(
        world,
        pos,
        volleyCount,
        boltDmg,
        applyBurnToTargets ? '#ff8c42' : applyPaintToTargets ? '#ff5d8f' : '#ffd166',
        applyChillToTargets ? 0.85 : 0.2,
        {
          burnSec: applyBurnToTargets ? 3.0 : undefined,
          paintApply: applyPaintToTargets,
          sparkApply: applySparkCount > 0 || starsRank >= 3,
          pierce,
        }
      );
    }
  }

  const additivePool = 1 + Math.min(2.2, additiveBonus);
  const finalDamage = Math.max(18, Math.round(baseChips * additivePool * skillMult * procCoeff));
  world.maxSingleLoopDamage = Math.max(world.maxSingleLoopDamage, finalDamage);

  let killCount = 0;
  const tag: DamageOpts['tag'] = isSlam
    ? 'impact'
    : applyBurnToTargets
    ? 'burn'
    : applyPaintToTargets
    ? 'paint'
    : applyChillToTargets
    ? 'chill'
    : 'loop';

  // 织环绕圈专属统治力：全圈元素状态传染（只要圈内 1 只怪带火/彩墨/冰冻，闭合瞬间染遍全圈！）
  if (isLoop && targets.length >= 2) {
    const spreadBurn = targets.some((e) => e.burnTimer > 0);
    const spreadPaint = targets.some((e) => e.paintMarked);
    const spreadChill = targets.some((e) => e.frozenTimer > 0);
    if (spreadBurn || spreadPaint || spreadChill) {
      for (const e of targets) {
        if (spreadBurn) applyBurn(e, 3.0, 22);
        if (spreadPaint) e.paintMarked = true;
        if (spreadChill) e.frozenTimer = Math.max(e.frozenTimer, 1.0);
      }
    }
  }

  const frostDur = frostRank >= 3 ? 2.0 : frostRank === 2 ? 1.5 : 1.1;
  let hitChilledTarget = false;
  const hasSculptorSlow = world.knots.some((k) => k.companionId === 'sculptor');
  for (const e of targets) {
    if (e.hp <= 0) continue;
    if (e.frozenTimer > 0 || hasSculptorSlow) hitChilledTarget = true;
    if (applyPaintToTargets) e.paintMarked = true;
    if (applyChillToTargets) {
      e.frozenTimer = Math.max(e.frozenTimer, frostDur);
      hitChilledTarget = true;
    }

    let extraBurnDetonate = 0;
    if (emberRank > 0 && e.burnTimer > 0) {
      const detMult = emberRank >= 3 ? 1.55 : emberRank === 2 ? 1.22 : 0.9;
      const detCap = emberRank >= 3 ? 195 : emberRank === 2 ? 155 : 120;
      extraBurnDetonate = Math.min(detCap, Math.round(e.burnTimer * e.burnDps * detMult * procCoeff));
      e.burnTimer = 0.6;
      addPopup(world, e.x, e.y - 20, `余烬融爆 +${extraBurnDetonate}`, '#ff6b35', 0.92);
    }
    if (applyBurnToTargets) {
      applyBurn(e, 4.0, (emberRank >= 2 ? 32 : 24) + extraBurnPower);
    }

    const beforeHp = e.hp;
    applyDamageToEnemy(world, e, finalDamage + extraBurnDetonate, {
      armorPierce,
      tag,
    });

    if (applySparkCount > 0 && e.hp > 0) {
      addSparkStacks(world, e, applySparkCount, Math.round(finalDamage * 0.48));
    }
    if (beforeHp > 0 && e.hp <= 0) killCount++;
  }

  // 双色织鸣 #5【雪崩引力】（重击 + 广域）：235px 向心强力聚拢并震晕内圈 150px 敌人 0.85s！
  if (world.activeDuos.includes('avalanche_gravity') && enemyCount > 0) {
    pushShockwave(world, {
      x: centroid.x,
      y: centroid.y,
      radius: 215,
      maxRadius: 28,
      color: '#f4b942',
      life: 0.34,
      maxLife: 0.34,
    });
    for (const foe of world.enemies) {
      if (foe.hp <= 0) continue;
      const d = dist(foe, centroid);
      if (d < 235) {
        foe.vx += (centroid.x - foe.x) * 2.1;
        foe.vy += (centroid.y - foe.y) * 2.1;
        if (d < 150) {
          foe.stunTimer = Math.max(foe.stunTimer ?? 0, 0.85);
        }
      }
    }
  }

  // 双色织鸣 #6【碎冰重锤】（重击 + 寒霜）：命中冰冻/减速敌人炸裂 4 枚破甲冰刺，并返还随身主动技 25% CD！
  if (world.activeDuos.includes('shatter_hammer') && hitChilledTarget && enemyCount > 0) {
    fireHomingBolts(world, centroid, 4, Math.round(32 * procCoeff), '#64dfdf', 0.85, {
      pierce: 2,
    });
    if (world.activeCds) {
      for (const ksKey of Object.keys(world.activeCds) as KeepsakeId[]) {
        if (world.activeCds[ksKey] > 0) {
          world.activeCds[ksKey] = Math.max(0, world.activeCds[ksKey] * 0.75);
        }
      }
    }
    addPopup(world, centroid.x, centroid.y - 26, '碎冰重锤 ★ 破甲回流', '#64dfdf', 1.0);
  }

  // 【回响双结】改件：按银/金/棱彩三阶触发更强延迟副震 + 额外破甲 + 棱彩聚怪！
  const echoRank = world.getRelicRank('echo_knot');
  if (echoRank > 0 && enemyCount > 0) {
    const echoRatio = echoRank >= 3 ? 0.72 : echoRank === 2 ? 0.52 : 0.38;
    const echoR = echoRank >= 3 ? 205 : echoRank === 2 ? 170 : isSlam ? 150 : 140;
    if (world.delayedEchoes.length >= CAPS.DELAYED_ECHOES) world.delayedEchoes.shift();
    world.delayedEchoes.push({
      x: centroid.x,
      y: centroid.y,
      radius: echoR,
      damage: Math.max(16, Math.round(finalDamage * echoRatio)),
      timer: echoRank >= 2 ? 0.42 : 0.55,
      color: '#c77dff',
      isFire: isFireZone,
      applyPaint: applyPaintToTargets,
      armorPierce: echoRank >= 3 ? 2 : 1,
      pullStrength: echoRank >= 3 ? 1.65 : 0,
    });
  }

  if (killCount > 0 && world.tutorialStep === 0) world.tutorialStep = 1;

  // 终局防空圈白嫖：必须命中场上敌军传导伤害，或直接贴近山顶北侧永冬圣像核心投影域（y <= 255）才削减 Boss！
  if (world.isFinale) {
    const hitsNorthBossZone =
      centroid.y <= 255 || polygon.some((pt) => pt.y <= 235);
    if (hitsNorthBossZone) {
      const directHit = Math.min(220, Math.round(finalDamage * 0.42));
      if (world.damageFinaleBoss) {
        world.damageFinaleBoss(directHit, { armorPierce: isLoop || isSlam ? 1 : 0 });
      } else {
        world.bossHp = Math.max(0, world.bossHp - directHit);
      }
    } else if (enemyCount > 0) {
      const conduitHit = Math.min(165, Math.round(finalDamage * 0.26 + enemyCount * 14));
      if (world.damageFinaleBoss) {
        world.damageFinaleBoss(conduitHit, { armorPierce: 0 });
      } else {
        world.bossHp = Math.max(0, world.bossHp - conduitHit);
      }
    }
  }

  pushPaintedZone(world, {
    id: world.nextEntityId++,
    polygon,
    centroid,
    createdAt: performance.now(),
    duration: lingerDuration,
    isFireZone,
    isFullColor: true,
    alpha: 1.0,
  });

  const isMega = finalDamage >= 200 || enemyCount >= 4 || campfireBoosted;
  world.hitstopTimer = isMega ? 0.048 : 0.024;
  world.shakeMag = Math.min(13, 4.0 + enemyCount * 0.95 + (campfireBoosted ? 2.4 : 0));
  sound.playLoopSnap(
    world.knots.length,
    isMega,
    world.knots.map((k) => k.companionId)
  );
  const burstCol = isFireZone ? '#ff9f1c' : isRecall ? '#00f5d4' : isSlam ? '#ffd166' : '#ff5d8f';
  pushShockwave(world, {
    x: centroid.x,
    y: centroid.y,
    radius: 18,
    maxRadius: isMega ? 175 : 118,
    color: burstCol,
    life: isMega ? 0.36 : 0.26,
    maxLife: isMega ? 0.36 : 0.26,
  });
  spawnStyledParticles(world.particles, CAPS.PARTICLES, centroid.x, centroid.y, {
    color: burstCol,
    coreColor: '#fffdf5',
    count: isMega ? 18 : 10,
    speed: isMega ? 275 : 210,
    size: isMega ? 6.2 : 4.8,
    shape: 'spark',
  });
  spawnStyledParticles(world.particles, CAPS.PARTICLES, centroid.x, centroid.y, {
    color: '#ffd166',
    count: isMega ? 8 : 4,
    speed: 175,
    size: isMega ? 6 : 4.5,
    shape: 'star',
  });
  if (world.impactLines && (isMega || enemyCount >= 2 || opts.isWeaveSnap || opts.wallSlamCount)) {
    spawnImpactLines(
      world.impactLines,
      centroid.x,
      centroid.y,
      isMega ? '#ffd166' : burstCol,
      isMega ? 12 : 7,
      isMega ? 28 : 18,
      isMega ? 86 : 54
    );
  }
  if (isMega) {
    world.triggerImpactFlash?.(isFireZone ? '#ff9f1c' : '#ffd166', 0.16);
  }

  addPopup(
    world,
    centroid.x,
    centroid.y,
    `${finalDamage.toLocaleString()}!`,
    isMega ? '#ffd166' : '#fff3b0',
    isMega ? 1.42 : 1.15,
    bonusTagNote || `${Math.round(baseChips)} × ${(additivePool * skillMult * procCoeff).toFixed(2)}`
  );
}

export function resolveClosedLoop(
  world: LoopWorldContext,
  loop: ClosedLoopResult,
  isLightningCut = false,
  isWeaveSnap = false
): number {
  const { polygon, centroid, area, perimeter } = loop;

  // 1. 织环绕圈专属统治力：闭合瞬间蒸发圈内（及中心近距）全部敌方冰锥弹幕！
  const shepRank = world.getRelicRank('shepherd_cord');
  const clearR = shepRank >= 3 ? 200 : shepRank === 2 ? 150 : shepRank === 1 ? 115 : 65;
  const beforeBullets = world.enemyProjectiles.length;
  world.enemyProjectiles = world.enemyProjectiles.filter(
    (ep) => !pointInPolygon(ep, polygon) && dist(ep, centroid) > clearR
  );
  const clearedBullets = beforeBullets - world.enemyProjectiles.length;
  if (clearedBullets > 0) {
    if (shepRank >= 3) {
      world.grazeBonusChips += clearedBullets * 8;
    }
    spawnParticles(world, centroid.x, centroid.y, '#72efdd', 8, 150, 3.8);
    addPopup(world, centroid.x, centroid.y - 34, `结界消弹 ×${clearedBullets}`, '#72efdd', 0.92);
  }

  // 2. 破冰救旅人
  let rescuedInThisLoop = 0;
  for (const v of world.villagers) {
    if (!v.saved && !v.frozenLost && pointInPolygon(v, polygon)) {
      rescueVillager(world, v);
      rescuedInThisLoop++;
    }
  }

  // 3. 筛选圈内敌人
  const trappedEnemies = world.enemies.filter((e) => e.hp > 0 && pointInPolygon(e, polygon));

  // 4. 检测地形互动：绕柱合环（松林/古桥） & 顺风带合环（暗裂冰湖/绝岭）
  const pillarWrapped = world.stage.pillars.some((p) => pointInPolygon(p, polygon));
  const windBoosted = world.stage.windZones.some(
    (wz) =>
      (centroid.x >= wz.x && centroid.x <= wz.x + wz.w && centroid.y >= wz.y && centroid.y <= wz.y + wz.h) ||
      (world.player.x >= wz.x &&
        world.player.x <= wz.x + wz.w &&
        world.player.y >= wz.y &&
        world.player.y <= wz.y + wz.h)
  );

  // 5. 检测圈住【有余薪且就绪】的随机篝火
  let campfireBoosted = false;
  for (const c of world.campfires) {
    if (!c.extinguished && c.cooldown <= 0 && c.usesLeft > 0 && pointInPolygon(c, polygon)) {
      const nearbyOrTrapped = world.enemies.filter(
        (e) => e.hp > 0 && (pointInPolygon(e, polygon) || dist(e, c) < 175)
      );
      if (triggerCampfireTacticalBoost(world, c, nearbyOrTrapped)) {
        campfireBoosted = true;
      }
    }
  }
  if (campfireBoosted && world.tutorialStep === 2) world.tutorialStep = 3;

  // 5. 触发 v5.0 六大舞台双向地形交互（点亮灯柱/信标、掀翻雪浪、炸塌薄冰冰窟、触发绝岭雪崩、震碎天文台陨冰！）
  const terrainRes = world.triggerTerrain?.({
    polygon,
    center: centroid,
    radius: Math.max(68, Math.sqrt(Math.max(1000, area) / Math.PI)),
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

  // 古桥等场景大圈收束向外/向心微推，便于把边缘怪轰出缺口坠桥
  if (world.stage.bridgeGaps && world.stage.bridgeGaps.length > 0) {
    for (const e of trappedEnemies) {
      const toEdgeY = e.y < 360 ? -1 : 1;
      e.vy += toEdgeY * 185;
    }
  }

  // 若圈内空无目标、未触发地形机关且非终局（防原地绕空柱无限刷盾！）
  if (
    trappedEnemies.length === 0 &&
    rescuedInThisLoop === 0 &&
    !campfireBoosted &&
    !triggeredTerrain &&
    !world.isFinale
  ) {
    pushPaintedZone(world, {
      id: world.nextEntityId++,
      polygon,
      centroid,
      createdAt: performance.now(),
      duration: world.relics.has('prism_canvas') ? 6.0 : 1.2,
      isFireZone: false,
      isFullColor: true,
      alpha: 0.65,
    });
    spawnParticles(world, loop.intersection.x, loop.intersection.y, '#ff758f', 6, 95, 4);
    sound.playGraze();
    return 0;
  }

  executeSynergyBurst(world, {
    polygon,
    centroid,
    area,
    perimeter,
    targets: trappedEnemies,
    campfireBoosted,
    pillarWrapped,
    windBoosted,
    isLightningCut,
    isWeaveSnap,
    burstKind: 'loop',
  });
  return trappedEnemies.length;
}
