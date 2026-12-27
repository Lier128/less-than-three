import { sound } from '../audio/soundEngine';
import { WEAPON_FORM_MAP, collectActiveSynergyTags } from '../data/buildTree';
import { CompanionDyeElement, getCompanionDyeColor, getCompanionDyeElement } from '../data/knotSynergy';
import { COMPANION_MAP } from '../data/roguelikeData';
import { ClosedLoopResult, dist, distToSegment, normalizeAngleDiff, pointInPolygon } from '../math/loopGeometry';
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
  PARTICLES: 115,
  PROJECTILES: 56,
  ENEMY_PROJECTILES: 32,
  PAINTED_ZONES: 7,
  POPUPS: 6,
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
  phase?: string;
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
  perfectWeaveTimer?: number;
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
  watchFreezeCd?: number;
  shakeMag: number;
  loveEmpowerTimer?: number;
  fistJabStreak?: number;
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
  hitEmbeddedFinaleHand?: (
    center: Vec2,
    radius: number,
    rawDamage: number,
    polygon?: Vec2[]
  ) => number;
  triggerHitstop?: (duration: number, force?: boolean) => void;
  triggerImpactFlash?: (color: string, duration?: number) => void;
  triggerPlayerRecoil?: (dx: number, dy: number, squash?: number) => void;
  triggerCameraPunch?: (dirX: number, dirY: number, kickMag?: number, zoomMag?: number) => void;
  damagePlayerHeart?: () => void;
  checkPerfectWeaveDodge?: () => boolean;
  onCompanionRescued?: (v: TrappedVillager) => void;
  onCompanionSynergyBurst?: () => void;
  onMirrorSelfEvent?: (boss: Enemy, stage: 'spawn' | 'enrage' | 'defeat') => void;
  onUnlockLoveSeal?: (key: 'wo' | 'ai' | 'ni') => void;
  onSummitLensFocusCheer?: () => void;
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
  // 抽稀超长轨迹多边形至 <= 24 顶点，显著降低 ctx.clip() 与描边渲染开销！
  if (zone.polygon.length > 24) {
    const stride = Math.ceil(zone.polygon.length / 22);
    const simplified: Vec2[] = [];
    for (let i = 0; i < zone.polygon.length; i += stride) {
      simplified.push(zone.polygon[i]);
    }
    zone = { ...zone, polygon: simplified };
  }
  ctx.paintedZones.push(zone);
}

/**
 * Boss 韧性与防无限控死辅助（Spec 017）：
 * - 普通怪完整吃眩晕；守门小 Boss 对非博弈通用眩晕具备韧性上限（0.75s）与 4.5s 控制免疫窗口，
 *   只有打赢 Boss 专属博弈（弹反/绕背破防/拼招打断/地形反制）才触发高光长硬直！
 */
export function applyBossSafeStun(foe: Enemy, sec: number, fromDuel = false): boolean {
  if (!foe.isMiniBoss || fromDuel) {
    foe.stunTimer = Math.max(foe.stunTimer ?? 0, sec);
    return true;
  }
  if ((foe.ccImmuneTimer ?? 0) > 0) return false;
  foe.stunTimer = Math.max(foe.stunTimer ?? 0, Math.min(0.75, sec));
  foe.ccImmuneTimer = 4.5;
  return true;
}

export function applyBossSafeFreeze(foe: Enemy, sec: number): void {
  if (!foe.isMiniBoss) {
    foe.frozenTimer = Math.max(foe.frozenTimer, sec);
  } else {
    foe.frozenTimer = Math.max(foe.frozenTimer, Math.min(0.95, sec * 0.55));
  }
}

/**
 * 博弈胜出高光奖励：立刻打断 Boss 架势并粉碎 2 层冰甲、进入 3.2s 破防虚弱窗口！
 */
export function triggerBossDuelStagger(
  world: LoopWorldContext,
  foe: Enemy,
  reasonLabel: string,
  bonusDmg: number,
  armorBreak = 2
): number {
  foe.duelStance = 'staggered';
  foe.duelStanceTimer = 3.2;
  foe.duelCooldown = 5.4;
  foe.duelFacingLock = undefined;
  foe.suctionTimer = 0;
  foe.hookTarget = null;
  foe.chargeTimer = Math.max(foe.chargeTimer, 2.8);
  foe.stunTimer = Math.max(foe.stunTimer ?? 0, 2.5);
  foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 3.6);
  if (armorBreak > 0 && foe.armorShells > 0) {
    foe.armorShells = Math.max(0, foe.armorShells - armorBreak);
  }
  sound.playArmorShatter();
  sound.playImpactPunch('heavy');
  world.triggerHitstop?.(0.052, true);
  world.triggerImpactFlash?.('#ffd166', 0.2);
  world.triggerCameraPunch?.(foe.x - world.player.x, foe.y - world.player.y, 11, 0.032);
  world.shakeMag = Math.max(world.shakeMag, 9.5);
  pushShockwave(world, {
    x: foe.x,
    y: foe.y,
    radius: 20,
    maxRadius: 195,
    color: '#ffd166',
    life: 0.42,
    maxLife: 0.42,
  });
  spawnStyledParticles(world.particles, CAPS.PARTICLES, foe.x, foe.y, {
    color: '#ffd166',
    coreColor: '#ffffff',
    count: 18,
    speed: 260,
    size: 6.2,
    shape: 'star',
  });
  if (world.impactLines) {
    spawnImpactLines(world.impactLines, foe.x, foe.y, '#ffd166', 12, 24, 84);
  }
  const dealt = applyDamageToEnemy(world, foe, Math.max(40, bonusDmg), {
    bypassArmor: true,
    skipDuelCheck: true,
    tag: 'impact',
  });
  addPopup(world, foe.x, foe.y - 44, reasonLabel, '#ffd166', 1.32, `破甲瘫痪 -${dealt}`);
  return dealt;
}

/**
 * 全三武器兼容【Boss 核心球/巨岩/丝球 弹反系统】：
 * 绷弦快拳/重拳、织环画圈/织步滑闪、飞梭射针/右键收线命中可弹反投射物即可高速拍回重创 Boss！
 */
export function deflectBossProjectilesAt(
  world: LoopWorldContext,
  opts: {
    center: Vec2;
    radius: number;
    polygon?: Vec2[];
    coneOrigin?: Vec2;
    coneAngle?: number;
    coneSpan?: number;
  }
): number {
  let count = 0;
  for (const ep of world.enemyProjectiles) {
    if (!ep.deflectable || ep.reflected || ep.life <= 0) continue;
    let hit = false;
    if (opts.polygon && opts.polygon.length >= 3 && pointInPolygon(ep, opts.polygon)) {
      hit = true;
    } else if (opts.coneOrigin && opts.coneAngle !== undefined && opts.coneSpan !== undefined) {
      const d = dist(ep, opts.coneOrigin);
      if (d <= opts.radius + ep.radius + 18) {
        const toAng = Math.atan2(ep.y - opts.coneOrigin.y, ep.x - opts.coneOrigin.x);
        const diff = Math.abs(normalizeAngleDiff(toAng, opts.coneAngle));
        if (diff <= opts.coneSpan * 0.62 || d <= 36) hit = true;
      }
    } else if (dist(ep, opts.center) <= opts.radius + ep.radius + 16) {
      hit = true;
    }

    if (!hit) continue;
    ep.reflected = true;
    ep.life = 2.2;
    ep.color = '#ffd166';
    count++;

    // 锁定原发射 Boss 或终局山顶圣像高速飞回！
    const owner =
      (ep.ownerId ? world.enemies.find((e) => e.id === ep.ownerId && e.hp > 0) : null) ??
      world.enemies.find((e) => e.isMiniBoss && e.hp > 0);
    const tx = owner ? owner.x : world.isFinale ? 640 : world.player.x + Math.cos(world.playerAngle) * 320;
    const ty = owner ? owner.y : world.isFinale ? 198 : world.player.y + Math.sin(world.playerAngle) * 320;
    const dx = tx - ep.x;
    const dy = ty - ep.y;
    const d = Math.hypot(dx, dy) || 1;
    ep.vx = (dx / d) * 720;
    ep.vy = (dy / d) * 720;

    sound.playArmorShatter();
    sound.playImpactPunch('heavy');
    world.triggerHitstop?.(0.044, true);
    world.triggerImpactFlash?.('#ffd166', 0.14);
    world.triggerCameraPunch?.(dx, dy, 9, 0.026);
    world.shakeMag = Math.max(world.shakeMag, 6.5);
    pushShockwave(world, {
      x: ep.x,
      y: ep.y,
      radius: 10,
      maxRadius: 88,
      color: '#ffd166',
      life: 0.28,
      maxLife: 0.28,
    });
    spawnStyledParticles(world.particles, CAPS.PARTICLES, ep.x, ep.y, {
      color: '#ffd166',
      coreColor: '#ffffff',
      count: 14,
      speed: 240,
      size: 5.5,
      shape: 'spark',
    });
    if (world.impactLines) {
      spawnImpactLines(world.impactLines, ep.x, ep.y, '#ffd166', 8, 14, 52);
    }
    addPopup(world, ep.x, ep.y - 26, '★ 弹反回击!', '#ffd166', 1.24);
  }
  return count;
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
    '织绒护盾',
    '#ffd166',
    1.0
  );
  void reasonLabel;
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
      (p) => Math.abs(p.x - x) < 235 && Math.abs(p.y - safeY) < 44
    );
    if (!clash) break;
    safeY += safeY < 260 ? 44 : -44;
  }
  const lifeSec = subLabel ? 1.15 : 0.96;
  ctx.popups.push({
    x,
    y: Math.max(126, Math.min(590, safeY)),
    vy: -44,
    label,
    subLabel,
    color,
    scale: Math.min(1.25, scale),
    life: lifeSec,
    maxLife: lifeSec,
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
        hp: 18,
        maxHp: 18,
        speed: 102,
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

  // v6.1 镜影自我（UNIT-143Ω）落败主题独白与心印【爱】点亮！
  if (foe.kind === 'mirror_self') {
    world.onMirrorSelfEvent?.(foe, 'defeat');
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
  // 2) 寒晶自爆甲虫在怪群中阵亡或被引爆：炸伤周围敌军并破 1 层甲！
  if (foe.kind === 'frost_bomber') {
    const blastR = 112;
    pushShockwave(world, {
      x: foe.x,
      y: foe.y,
      radius: 14,
      maxRadius: blastR,
      color: '#ff9f1c',
      life: 0.34,
      maxLife: 0.34,
    });
    spawnStyledParticles(world.particles, CAPS.PARTICLES, foe.x, foe.y, {
      color: '#ff9f1c',
      coreColor: '#ffffff',
      count: 14,
      speed: 220,
      size: 5.5,
      shape: 'shard',
    });
    for (const near of existingEnemies) {
      if (near.id !== foe.id && near.hp > 0 && dist(near, foe) < blastR) {
        applyDamageToEnemy(world, near, 72, { armorPierce: 1, tag: 'burn' });
      }
    }
    addPopup(world, foe.x, foe.y - 24, '甲虫殉爆 · 破甲溅射', '#ff9f1c', 1.04);
  }

  // 3) 风雪唤潮者死亡：触发【逆转暖流】清空敌方弹幕并直接点亮最近暖能信标塔！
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
 * 带深度守卫（MAX_SPARK_CHAIN_DEPTH = 5），彻底杜绝极端多核连爆时的深层递归爆栈或卡死！
 */
let activeSparkChainDepth = 0;
const MAX_SPARK_CHAIN_DEPTH = 5;

export function addSparkStacks(world: LoopWorldContext, foe: Enemy, stacks: number, baseDmg = 56): void {
  if (foe.hp <= 0) return;
  if (world.phase === 'dying' || world.phase === 'gameover') return;
  foe.sparkStacks += stacks;
  if (foe.sparkStacks < 3) return;
  if (activeSparkChainDepth >= MAX_SPARK_CHAIN_DEPTH) {
    foe.sparkStacks = Math.min(2, foe.sparkStacks);
    return;
  }

  activeSparkChainDepth++;
  try {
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
      if (world.phase === 'dying' || world.phase === 'gameover') break;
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
    if (world.activeDuos.includes('domino_echo') && world.phase !== 'dying' && world.phase !== 'gameover') {
      detonateNearbyPaintedZones(world, foe, 195, Math.round(boltDmg * 0.75));
    }
  } finally {
    activeSparkChainDepth = Math.max(0, activeSparkChainDepth - 1);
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

/**
 * 全三武器兼容【拟态残线截断】：绷弦重拳或飞梭扯线划过 UNIT-089 冰蓝残线均可直接截断触发过载瘫痪！
 */
export function severMirrorWiresAt(
  world: LoopWorldContext,
  center: Vec2,
  radius: number,
  polygon?: Vec2[]
): number {
  let severed = 0;
  const hz = world.hazards;
  if (hz && hz.frostPatches.length > 0) {
    for (const fp of hz.frostPatches) {
      if (fp.kind !== 'mirror_wire' || fp.life <= 0 || fp.x2 === undefined || fp.y2 === undefined) {
        continue;
      }
      const mid = { x: (fp.x + fp.x2) * 0.5, y: (fp.y + fp.y2) * 0.5 };
      const hit =
        (polygon && polygon.length >= 3 && pointInPolygon(mid, polygon)) ||
        distToSegment(center, { x: fp.x, y: fp.y }, { x: fp.x2, y: fp.y2 }) <= radius;
      if (!hit) continue;

      fp.life = 0;
      severed++;
      const owner = world.enemies.find((e) => e.id === fp.ownerId && e.hp > 0);
      if (owner) {
        owner.stunTimer = Math.max(owner.stunTimer ?? 0, 2.5);
        owner.vulnerableTimer = Math.max(owner.vulnerableTimer, 3.5);
        addSparkStacks(world, owner, 3, 92);
        addPopup(world, owner.x, owner.y - 26, '截断残线 · 过载瘫痪', '#ffd166', 1.14);
      }
    }
  }

  // v6.0 镜影自我（mirror_self）三武器反制：重拳 / 合环 / 扯线均可斩断它的幽蓝围巾或劈碎冰蓝飞针！
  for (const foe of world.enemies) {
    if (foe.hp <= 0 || foe.kind !== 'mirror_self') continue;

    if (foe.mirrorScarfTrail && foe.mirrorScarfTrail.length >= 2) {
      let cutMirrorScarf = false;
      for (let i = 0; i < foe.mirrorScarfTrail.length - 1; i++) {
        const a = foe.mirrorScarfTrail[i];
        const b = foe.mirrorScarfTrail[i + 1];
        const mid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
        if (
          (polygon && polygon.length >= 3 && pointInPolygon(mid, polygon)) ||
          distToSegment(center, a, b) <= radius
        ) {
          cutMirrorScarf = true;
          break;
        }
      }
      if (cutMirrorScarf) {
        foe.mirrorScarfTrail = [];
        severed++;
        triggerBossDuelStagger(world, foe, '斩断镜影冰线 · 破防！', 220, 2);
      }
    }

    if (foe.mirrorNeedles && foe.mirrorNeedles.length > 0) {
      const before = foe.mirrorNeedles.length;
      foe.mirrorNeedles = foe.mirrorNeedles.filter((mn) => {
        const hitNeedle =
          (polygon && polygon.length >= 3 && pointInPolygon(mn, polygon)) ||
          dist(mn, center) <= radius + 16;
        if (hitNeedle) {
          spawnStyledParticles(world.particles, CAPS.PARTICLES, mn.x, mn.y, {
            color: '#72efdd',
            coreColor: '#ffffff',
            count: 8,
            speed: 190,
            size: 4.5,
            shape: 'shard',
          });
        }
        return !hitNeedle;
      });
      const broken = before - foe.mirrorNeedles.length;
      if (broken > 0) {
        severed += broken;
        if (foe.mirrorNeedles.length === 0) {
          triggerBossDuelStagger(world, foe, '劈碎镜针 · 反制破甲！', 210, 2);
        } else {
          applyDamageToEnemy(world, foe, broken * 75, { armorPierce: 1, tag: 'impact', skipDuelCheck: true });
          addPopup(world, foe.x, foe.y - 34, `击碎镜针 ×${broken}`, '#72efdd', 1.08);
        }
      }
    }
  }

  return severed;
}

export interface DamageOpts {
  armorPierce?: number;
  bypassArmor?: boolean;
  tag?: 'burn' | 'paint' | 'chill' | 'spark' | 'impact' | 'loop';
  skipThermalSplash?: boolean;
  sourcePos?: Vec2;
  isHeavyDuelHit?: boolean;
  skipDuelCheck?: boolean;
  ignoreGuard?: boolean;
  fromDuel?: boolean;
}

/**
 * 统一伤害、多段冰甲、Boss 架势博弈与【硬上限独立乘区 ≤ 1.50×】元素反应结算（杜绝数值崩坏）
 */
export function applyDamageToEnemy(
  world: LoopWorldContext,
  foe: Enemy,
  rawDamage: number,
  opts: DamageOpts = {}
): number {
  if (foe.hp <= 0) return 0;
  let dmg = rawDamage;

  // v5.7 Boss × 主角攻防架势博弈结算（正面格挡反震 / 绕背破防 / 黄金拼招 / 背后发条弱点暴击）
  if (
    foe.isMiniBoss &&
    !opts.skipDuelCheck &&
    foe.duelStance &&
    foe.duelStance !== 'none' &&
    foe.duelStance !== 'staggered'
  ) {
    const src = opts.sourcePos ?? world.player;
    const toAttacker = Math.atan2(src.y - foe.y, src.x - foe.x);
    const bossFace = foe.duelFacingLock ?? foe.facingAngle;
    const frontDot = Math.cos(normalizeAngleDiff(toAttacker, bossFace));

    if (foe.duelStance === 'clash_ready') {
      if (opts.isHeavyDuelHit || opts.tag === 'loop' || opts.tag === 'impact' || rawDamage >= 45) {
        return triggerBossDuelStagger(
          world,
          foe,
          '⚡ 完美拼招 · 破防硬直！',
          Math.round(rawDamage * 0.9 + 95),
          2
        );
      }
    } else if (foe.duelStance === 'guard_counter') {
      if (frontDot < -0.2 || opts.ignoreGuard) {
        return triggerBossDuelStagger(
          world,
          foe,
          opts.ignoreGuard ? '⚡ 织步反切 · 破架势！' : '★ 绕背破防 · 架势崩碎！',
          Math.round(rawDamage * 0.9 + 95),
          2
        );
      }
      if (frontDot > 0.22 && !opts.bypassArmor && opts.tag !== 'burn') {
        dmg *= 0.22;
        opts = { ...opts, armorPierce: 0 };
        // 织环正面强行贴脸合环撞上格挡架势：震退并震断拖尾红线（持免剪金丝则保护）
        if (opts.tag === 'loop' && world.trail.length > 8 && (world.yarnBrokenTimer ?? 0) <= 0) {
          world.trail = world.trail.slice(-4);
        }
        spawnStyledParticles(world.particles, CAPS.PARTICLES, foe.x + Math.cos(bossFace) * foe.radius, foe.y + Math.sin(bossFace) * foe.radius, {
          color: '#ffccd5',
          coreColor: '#ffffff',
          count: 8,
          speed: 190,
          size: 4.8,
          shape: 'spark',
        });
        addPopup(world, foe.x, foe.y - 36, '正面格挡！绕背或完美织闪破防！', '#ff758f', 1.06);
        // 贴脸盲目硬打正面格挡：Boss 触发反震冲击波推开并威胁心灯！
        if ((foe.duelCounterCd ?? 0) <= 0 && dist(world.player, foe) < 170) {
          foe.duelCounterCd = 1.65;
          pushShockwave(world, {
            x: foe.x,
            y: foe.y,
            radius: 18,
            maxRadius: 175,
            color: '#ff4d6d',
            life: 0.34,
            maxLife: 0.34,
          });
          sound.playChargeImpact();
          const pdx = world.player.x - foe.x;
          const pdy = world.player.y - foe.y;
          const pd = Math.hypot(pdx, pdy) || 1;
          world.player.x += (pdx / pd) * 62;
          world.player.y += (pdy / pd) * 62;
          world.shakeMag = Math.max(world.shakeMag, 7);
          if (world.invulnTimer <= 0 && world.dashTimer <= 0) {
            world.damagePlayerHeart?.();
          }
        }
      }
    } else if (foe.duelStance === 'back_exposed') {
      if (frontDot < -0.15 || opts.ignoreGuard) {
        if (opts.isHeavyDuelHit || rawDamage >= 55) {
          return triggerBossDuelStagger(
            world,
            foe,
            opts.ignoreGuard ? '⚡ 织步反切 · 贯破发条核！' : '★ 背刺核心 · 崩甲暴击！',
            Math.round(rawDamage * 1.35 + 80),
            2
          );
        }
        dmg *= 1.75;
        opts = { ...opts, armorPierce: (opts.armorPierce ?? 1) + 1 };
        addPopup(world, foe.x, foe.y - 34, '★ 背后弱点暴击！', '#ffd166', 1.14);
      } else if (frontDot > 0.2 && !opts.bypassArmor && opts.tag !== 'burn') {
        dmg *= 0.35;
        opts = { ...opts, armorPierce: 0 };
        addPopup(world, foe.x, foe.y - 34, '正面重盾减伤 · 绕背击核！', '#90e0ef', 1.02);
      }
    }
  }

  // v5.8 全图高阶精英三武器统一方向/拼招博弈（冰镜龟 / 报时铜傀 / 霜壳战犀 / 剪刀冰蟹）
  if (!foe.isMiniBoss && !opts.skipDuelCheck) {
    const src = opts.sourcePos ?? world.player;
    const toAttacker = Math.atan2(src.y - foe.y, src.x - foe.x);
    const frontDot = Math.cos(normalizeAngleDiff(toAttacker, foe.facingAngle));

    if (foe.kind === 'glacier_turtle') {
      if ((foe.flippedTimer ?? 0) > 0) {
        dmg *= 1.85;
      } else if (frontDot < -0.15 || opts.ignoreGuard) {
        foe.flippedTimer = Math.max(foe.flippedTimer ?? 0, 3.6);
        foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 3.6);
        dmg *= 1.45;
        opts = { ...opts, armorPierce: (opts.armorPierce ?? 1) + 1 };
        addPopup(world, foe.x, foe.y - 26, '★ 绕背掀翻冰镜龟！', '#ffd166', 1.08);
      } else if (frontDot > 0.2 && !opts.bypassArmor && opts.tag !== 'burn') {
        dmg *= 0.38;
        opts = { ...opts, armorPierce: 0 };
      }
    } else if (foe.kind === 'pendulum_golem' && !foe.shieldBroken) {
      if (frontDot < -0.15 || opts.ignoreGuard) {
        dmg *= 1.5;
        opts = { ...opts, armorPierce: (opts.armorPierce ?? 1) + 1 };
        addPopup(world, foe.x, foe.y - 26, '★ 绕背击破发条背核！', '#ffd166', 1.06);
      } else if (frontDot > 0.2 && !opts.bypassArmor) {
        dmg *= 0.38;
        opts = { ...opts, armorPierce: 0 };
      }
    } else if (
      foe.kind === 'frost_rhino' &&
      opts.isHeavyDuelHit &&
      ((foe.lungeTelegraph ?? 0) > 0.35 || foe.chargeTimer <= 0)
    ) {
      foe.chargeTimer = 3.6;
      foe.lungeTelegraph = 0;
      foe.stunTimer = Math.max(foe.stunTimer ?? 0, 1.8);
      foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 3.0);
      opts = { ...opts, armorPierce: (opts.armorPierce ?? 1) + 1 };
      addPopup(world, foe.x, foe.y - 28, '⚡ 截停战犀冲锋 · 震碎冰甲！', '#ffd166', 1.12);
    } else if (
      foe.kind === 'scissor_crab' &&
      opts.isHeavyDuelHit &&
      foe.chargeTimer < 0.85 &&
      foe.chargeTimer > -0.15
    ) {
      foe.chargeTimer = 3.0;
      foe.stunTimer = Math.max(foe.stunTimer ?? 0, 1.5);
      foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 2.8);
      dmg *= 1.35;
      addPopup(world, foe.x, foe.y - 26, '⚡ 崩刃破钳！', '#ffd166', 1.08);
    }
  }

  if (foe.shieldedTimer > 0) {
    dmg *= 0.62;
  }
  // v5.0 潜冰/钻雪/湿身 生态伤害交互（冰镜龟与铜傀已升级至上方方向感知盾博弈！）
  if (foe.submerged && !opts.bypassArmor) {
    dmg *= 0.28;
  }
  if (foe.burrowed && opts.tag !== 'impact' && opts.tag !== 'loop') {
    dmg *= 0.45;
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

  const rawPierce = opts.armorPierce ?? 1;
  // 防小圈/多共鸣单次直接扒光守门 Boss 全甲逃课博弈：非博弈常规攻击对 Boss 单次至多破 1 层甲！
  const pierce = foe.isMiniBoss && !opts.fromDuel ? Math.min(1, rawPierce) : rawPierce;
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
    sound.playKillPop(world.comboCount, Boolean(foe.isMiniBoss || foe.isStageElite || foe.carriesFlower));
    spawnStyledParticles(world.particles, CAPS.PARTICLES, foe.x, foe.y, {
      color: foe.isMiniBoss ? '#ffd166' : foe.kind === 'scissor_crab' ? '#ff4d6d' : '#90e0ef',
      coreColor: '#ffffff',
      count: foe.isMiniBoss ? 22 : 10,
      speed: foe.isMiniBoss ? 275 : 215,
      size: foe.isMiniBoss ? 7 : 5.4,
      shape: foe.isMiniBoss ? 'star' : 'shard',
    });
    if (foe.isMiniBoss && world.impactLines) {
      spawnImpactLines(world.impactLines, foe.x, foe.y, '#ffd166', 14, 28, 95);
      world.triggerImpactFlash?.('#ffd166', 0.22);
      world.triggerCameraPunch?.(foe.x - world.player.x, foe.y - world.player.y, 12, 0.036);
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
 * 破冰传爱救人逻辑（Spec 022：把「传递爱」真正做进救人过程！）
 * - 破冰瞬间绽放「暖爱春涟」清散 230px 内敌方弹幕、震退并融化周围寒影 1 层冰甲；
 * - 旅人把收到的暖意接力传给下一位冰封旅人/灯火/北方山顶的她，并回赠主角「传爱炽光」与暖盾；
 * - 随后旅人前往前方暖炉候你，只留一缕轻量「心火萤光」伴飞同行！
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
  world.triggerCameraPunch?.(0, -1, 5.5, 0.022);
  world.triggerImpactFlash?.('#ff8fa3', 0.14);

  // ① 暖爱春涟：以融冰旅人为中心荡开玫瑰暖金波纹，清弹并融化附近寒影！
  pushShockwave(world, {
    x: v.x,
    y: v.y,
    radius: 14,
    maxRadius: 215,
    color: '#ff8fa3',
    life: 0.48,
    maxLife: 0.48,
  });
  pushShockwave(world, {
    x: v.x,
    y: v.y,
    radius: 10,
    maxRadius: 125,
    color: '#ffd166',
    life: 0.36,
    maxLife: 0.36,
  });
  world.enemyProjectiles = world.enemyProjectiles.filter(
    (ep) => ep.reflected || dist(ep, v) > 230
  );
  for (const foe of world.enemies) {
    if (foe.hp <= 0) continue;
    const fd = dist(foe, v);
    if (fd < 195) {
      const k = foe.isMiniBoss ? 0.25 : 1.0;
      const nx = fd > 0.01 ? (foe.x - v.x) / fd : 1;
      const ny = fd > 0.01 ? (foe.y - v.y) / fd : 0;
      foe.vx += nx * 240 * k;
      foe.vy += ny * 240 * k;
      if (fd < 155 && foe.armorShells > 0) {
        foe.armorShells = Math.max(0, foe.armorShells - 1);
      }
    }
  }
  spawnStyledParticles(world.particles, CAPS.PARTICLES, v.x, v.y, {
    color: '#ff8fa3',
    coreColor: '#fffdf5',
    count: 14,
    speed: 205,
    size: 5.5,
    shape: 'star',
  });
  spawnParticles(world, v.x, v.y, '#ffd166', 10, 175, 4.8);

  if (v.warmth >= 65) {
    emitFlowerDrop(world, v.x, v.y, 1);
  }
  addPopup(world, v.x, v.y - 42, `♥ 传爱破冰 · ${comp.name}`, '#ffd166', 1.18, '暖意接力 · 获传爱炽光');
  world.pushSystemLog(
    `♥ 暖意传给了 ${comp.name} · 爱正向前方蔓延`,
    undefined,
    'love'
  );
  world.onCompanionRescued?.(v);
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
  isSweetSpotSlam?: boolean;
  /** 飞梭收线专属：记录每只受击目标的针群拉扯起源点（钉在 Boss 背后即可实现绕背扯线破防！） */
  targetSourcePosMap?: Map<number, Vec2>;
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
      applyBossSafeStun(e, 3.4, true);
      e.duelStance = 'staggered';
      e.duelStanceTimer = 3.4;
      e.vulnerableTimer = Math.max(e.vulnerableTimer, 4.0);
      e.submergeTimer = Math.max(e.submergeTimer ?? 0, 4.5);
      armorPierce += 1;
      addPopup(world, e.x, e.y - 38, '锁螭封环！瘫痪破甲！', '#ffd166', 1.26);
    }
    if (e.kind === 'avalanche_warden' && (e.suctionTimer ?? 0) > 0) {
      e.suctionTimer = 0;
      e.duelStance = 'staggered';
      e.duelStanceTimer = 3.2;
      applyBossSafeStun(e, 2.6, true);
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
  if (opts.isSweetSpotSlam) {
    skillMult *= 1.16;
    bonusTagNote = bonusTagNote ? `${bonusTagNote}·炽弦刚拳` : '★ 炽弦刚拳';
  }
  // 织环专属【完美织闪反切】：消耗金红电光态，破甲 +1 且无视 Boss 正面格挡直接切碎架势！
  let perfectWeaveConsumed = false;
  if (isLoop && enemyCount > 0 && (world.perfectWeaveTimer ?? 0) > 0) {
    world.perfectWeaveTimer = 0;
    perfectWeaveConsumed = true;
    armorPierce += 1;
    skillMult *= 1.18;
    bonusTagNote = '⚡ 完美织闪反切！';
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
      case 'watch': {
        const watchReady = (world.watchFreezeCd ?? 0) <= 0;
        if (watchReady) {
          world.watchFreezeCd = 4.2;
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
            applyBossSafeFreeze(foe, 1.35 * starBonus);
          }
        } else {
          // 内置 4.2s 凝时冷却期间：仅对范围内敌人轻度冰缓，杜绝崩拳每 0.7s 无限全屏定身！
          for (const foe of targets) {
            applyBossSafeFreeze(foe, 0.45);
          }
        }
        break;
      }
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
            applyBossSafeFreeze(e, 1.6 * starBonus);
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

  const isLoveEmpowered = enemyCount > 0 && (world.loveEmpowerTimer ?? 0) > 0;
  if (isLoveEmpowered) {
    world.loveEmpowerTimer = 0;
    additiveBonus += 0.35;
    armorPierce += 1;
    bonusTagNote = '♥ 传爱一击!';
    sound.playLoveRelay();
    pushShockwave(world, {
      x: centroid.x,
      y: centroid.y,
      radius: 18,
      maxRadius: 210,
      color: '#ff8fa3',
      life: 0.42,
      maxLife: 0.42,
    });
    spawnStyledParticles(world.particles, CAPS.PARTICLES, centroid.x, centroid.y, {
      color: '#ff8fa3',
      coreColor: '#ffd166',
      count: 14,
      speed: 245,
      size: 6.2,
      shape: 'star',
    });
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
      applyBossSafeFreeze(e, frostDur);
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
    const attackSourcePos = isRecall
      ? opts.targetSourcePosMap?.get(e.id) ?? world.player
      : world.player;
    applyDamageToEnemy(world, e, finalDamage + extraBurnDetonate, {
      armorPierce,
      tag,
      sourcePos: attackSourcePos,
      isHeavyDuelHit: isLoop || isSlam || isRecall,
      ignoreGuard: perfectWeaveConsumed,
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
          applyBossSafeStun(foe, 0.85, false);
        }
      }
    }
  }

  // 双色织鸣 #6【碎冰重锤】（重击 + 寒霜）：命中冰冻/减速敌人炸裂 4 枚破甲冰刺，并返还轻跃与右键技 25% 冷却！
  if (world.activeDuos.includes('shatter_hammer') && hitChilledTarget && enemyCount > 0) {
    fireHomingBolts(world, centroid, 4, Math.round(32 * procCoeff), '#64dfdf', 0.85, {
      pierce: 2,
    });
    if (world.dashCd > 0) world.dashCd = Math.max(0, world.dashCd * 0.75);
    if (world.weaveSlideCd > 0) world.weaveSlideCd = Math.max(0, world.weaveSlideCd * 0.75);
    if (world.activeCds && world.activeCds.pen > 0) {
      world.activeCds.pen = Math.max(0, world.activeCds.pen * 0.75);
    }
    addPopup(world, centroid.x, centroid.y - 26, '碎冰重锤 · 破甲回冷', '#64dfdf', 1.0);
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

  // 终局防空圈白嫖：支持轰碎战场上的【嵌冰巨拳】直接传导伤害破甲，或贴近北侧圣像域 / 命中敌军传导！
  if (world.isFinale) {
    const handHit = world.hitEmbeddedFinaleHand?.(
      centroid,
      Math.max(76, Math.sqrt(Math.max(1000, area) / Math.PI)),
      Math.round(finalDamage * (isSlam ? 1.25 : 1.0)),
      polygon
    ) ?? 0;
    const hitsNorthBossZone =
      centroid.y <= 255 || polygon.some((pt) => pt.y <= 235);
    if (handHit <= 0) {
      if (hitsNorthBossZone) {
        const directHit = Math.min(260, Math.round(finalDamage * 0.44));
        if (world.damageFinaleBoss) {
          world.damageFinaleBoss(directHit, { armorPierce: isLoop || isSlam ? 1 : 0 });
        } else {
          world.bossHp = Math.max(0, world.bossHp - directHit);
        }
      } else if (enemyCount > 0) {
        const conduitHit = Math.min(110, Math.round(finalDamage * 0.16 + enemyCount * 10));
        if (world.damageFinaleBoss) {
          world.damageFinaleBoss(conduitHit, { armorPierce: 0 });
        } else {
          world.bossHp = Math.max(0, world.bossHp - conduitHit);
        }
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

  const isMega = finalDamage >= 195 || enemyCount >= 4 || killCount >= 2 || campfireBoosted || isLoveEmpowered;
  if (world.triggerHitstop) {
    if (isMega) world.triggerHitstop(isLoveEmpowered || killCount >= 3 ? 0.044 : 0.032, isLoveEmpowered);
  } else {
    world.hitstopTimer = isMega ? 0.036 : 0.018;
  }
  world.shakeMag = Math.min(13, 4.2 + enemyCount * 0.95 + (campfireBoosted ? 2.4 : 0));
  world.triggerCameraPunch?.(
    centroid.x - world.player.x,
    centroid.y - world.player.y,
    isMega ? 9.5 : 5.2,
    isMega ? 0.028 : 0.014
  );
  sound.playImpactPunch(isMega ? 'heavy' : enemyCount > 0 ? 'medium' : 'light');
  sound.playLoopSnap(
    world.knots.length,
    isMega,
    world.knots.map((k) => k.companionId)
  );
  const burstCol = isLoveEmpowered
    ? '#ff8fa3'
    : isFireZone
    ? '#ff9f1c'
    : isRecall
    ? '#00f5d4'
    : isSlam
    ? '#ffd166'
    : '#ff5d8f';
  if (isLoop && enemyCount > 0) {
    // 织环收网向心紧缩瞬闪环，极大增强“把怪物勒紧挤爆”的爽快感！
    pushShockwave(world, {
      x: centroid.x,
      y: centroid.y,
      radius: 96,
      maxRadius: 96,
      color: '#fff5dc',
      life: 0.16,
      maxLife: 0.16,
      inward: true,
    });
  }
  pushShockwave(world, {
    x: centroid.x,
    y: centroid.y,
    radius: 18,
    maxRadius: isMega ? 178 : 122,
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
    world.triggerImpactFlash?.(isLoveEmpowered ? '#ff8fa3' : isFireZone ? '#ff9f1c' : '#ffd166', 0.16);
  }

  if (world.knots.length > 0 && enemyCount > 0) {
    world.onCompanionSynergyBurst?.();
  }

  addPopup(
    world,
    centroid.x,
    centroid.y,
    `${finalDamage.toLocaleString()}!`,
    isLoveEmpowered ? '#ff8fa3' : isMega ? '#ffd166' : '#fff3b0',
    isMega ? 1.44 : 1.16,
    isMega || bonusTagNote ? bonusTagNote || undefined : undefined
  );
}

export function resolveClosedLoop(
  world: LoopWorldContext,
  loop: ClosedLoopResult,
  isLightningCut = false,
  isWeaveSnap = false
): number {
  const { polygon, centroid, area, perimeter } = loop;

  // 1. 织环绕圈专属统治力：先弹反圈内可弹反 Boss 核心球，再蒸发普通敌方冰锥弹幕！
  const deflected = deflectBossProjectilesAt(world, {
    polygon,
    center: centroid,
    radius: Math.max(72, Math.sqrt(Math.max(1000, area) / Math.PI)),
  });
  const shepRank = world.getRelicRank('shepherd_cord');
  const clearR = shepRank >= 3 ? 200 : shepRank === 2 ? 150 : shepRank === 1 ? 115 : 65;
  const beforeBullets = world.enemyProjectiles.length;
  world.enemyProjectiles = world.enemyProjectiles.filter(
    (ep) => ep.reflected || (!pointInPolygon(ep, polygon) && dist(ep, centroid) > clearR)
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
  const severedWires = severMirrorWiresAt(
    world,
    centroid,
    Math.max(72, Math.sqrt(Math.max(1000, area) / Math.PI)),
    polygon
  );
  const triggeredTerrain = Boolean(
    severedWires > 0 ||
      (terrainRes &&
        (terrainRes.litLanternCount > 0 ||
          terrainRes.collapsedIceCount > 0 ||
          terrainRes.snowWaveCount > 0 ||
          terrainRes.avalancheCount > 0))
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
    deflected === 0 &&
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
