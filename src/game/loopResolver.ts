import { sound } from '../audio/soundEngine';
import { COMPANION_MAP } from '../data/roguelikeData';
import { ClosedLoopResult, dist, pointInPolygon } from '../math/loopGeometry';
import {
  BoundKnot,
  BuildDoctrineId,
  CampfireProp,
  CompanionId,
  Enemy,
  EnemyProjectile,
  FlyingFlower,
  FlyingThread,
  IceCrackHazard,
  IceSilkWall,
  KeepsakeId,
  LightningBoltVfx,
  MeleeArcVfx,
  PaintedLoopZone,
  Particle,
  Projectile,
  ScorePopup,
  ShockwaveRing,
  StageDef,
  SystemLogEntry,
  TrappedVillager,
  TutorialStep,
  Vec2,
} from '../types';

export const CAPS = {
  PARTICLES: 160,
  PROJECTILES: 56,
  ENEMY_PROJECTILES: 32,
  PAINTED_ZONES: 7,
  POPUPS: 16,
  SHOCKWAVES: 10,
  FLYING_THREADS: 32,
  MELEE_ARCS: 10,
  LIGHTNING_BOLTS: 12,
};

export interface LoopWorldContext {
  player: Vec2;
  playerAngle: number;
  playerVel: Vec2;
  stage: StageDef;
  doctrine: BuildDoctrineId;
  doctrineTier: number;
  bodyKeepsakes: Set<KeepsakeId>;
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
  systemLogs: SystemLogEntry[];
  rescuedQueue: CompanionId[];
  grazeBonusChips: number;
  comboCount: number;
  comboTimer: number;
  ghostSpeedTimer: number;
  turretOverdriveTimer: number;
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
  const maxZones = ctx.doctrine === 'prism_canvas' && ctx.doctrineTier >= 2 ? 7 : 5;
  while (ctx.paintedZones.length >= maxZones) ctx.paintedZones.shift();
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
  let safeY = y;
  for (let tries = 0; tries < 4; tries++) {
    const clash = ctx.popups.some(
      (p) => Math.abs(p.x - x) < 110 && Math.abs(p.y - safeY) < 28
    );
    if (!clash) break;
    safeY -= 28;
  }
  ctx.popups.push({
    x,
    y: Math.max(78, safeY),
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
  world.totalKills++;

  // D 怪：裂影雪团死亡时分裂为 3 只高速小雪球！
  if (foe.kind === 'split_snowball') {
    spawnParticles(world, foe.x, foe.y, '#90e0ef', 14, 190, 5);
    for (let i = 0; i < 3; i++) {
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
    addPopup(world, foe.x, foe.y - 16, '雪团分裂 ×3！', '#90e0ef', 0.92);
  }

  // 焚焰锁链 Lv3：灼烧致死炸成烈焰新星传染灼烧并破甲
  if (world.doctrine === 'ember_chain' && world.doctrineTier >= 3 && foe.burnTimer > 0) {
    pushShockwave(world, {
      x: foe.x,
      y: foe.y,
      radius: 12,
      maxRadius: 125,
      color: '#ff6b35',
      life: 0.3,
      maxLife: 0.3,
    });
    for (const near of world.enemies) {
      if (near.id !== foe.id && near.hp > 0 && dist(near, foe) < 125) {
        applyBurn(near, 4.0, 28);
        if (near.armorShells > 0) near.armorShells--;
      }
    }
  }

  // 彩墨易伤怪死亡或调色盘觉醒：彩墨连环尸爆溅射！
  const hasPaletteKnot = world.knots.some((k) => k.keepsakeId === 'palette');
  if (foe.paintMarked && (hasPaletteKnot || world.doctrine === 'prism_canvas')) {
    const splashDmg = hasPaletteKnot ? 58 : 38;
    spawnParticles(world, foe.x, foe.y, '#ff5d8f', 10, 180, 5);
    for (const near of world.enemies) {
      if (near.id !== foe.id && near.hp > 0 && dist(near, foe) < 112) {
        near.paintMarked = true;
        applyDamageToEnemy(world, near, splashDmg, { armorPierce: 0, tag: 'paint' });
      }
    }
  }

  if (foe.isMiniBoss) {
    emitFlowerDrop(world, foe.x, foe.y, 3);
  } else if (
    foe.kind === 'scissor_crab' ||
    foe.kind === 'frost_rhino' ||
    foe.kind === 'frost_priest'
  ) {
    emitFlowerDrop(world, foe.x, foe.y, 1);
  }

  // 收敛永久涨线（上限 150px），防止线越来越长导致无脑化
  const gainPx = foe.isMiniBoss ? 30 : foe.kind === 'frost_rhino' || foe.kind === 'scissor_crab' ? 14 : 6;
  const gainSpd = foe.isMiniBoss ? 4.5 : foe.kind === 'scissor_crab' ? 1.8 : 0.75;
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
export function addSparkStacks(world: LoopWorldContext, foe: Enemy, stacks: number, baseDmg = 62): void {
  if (foe.hp <= 0) return;
  foe.sparkStacks += stacks;
  if (foe.sparkStacks < 3) return;

  foe.sparkStacks -= 3;
  // 冰冻 + 电弧 → 【超导碎甲】额外破甲 + 增伤！
  const isSuperconduct = foe.frozenTimer > 0;
  const boltDmg = isSuperconduct ? Math.round(baseDmg * 1.55) : baseDmg;
  const pierce = isSuperconduct ? 2 : 1;

  if (world.doctrine === 'volt_cutter' && world.doctrineTier >= 2) {
    world.dashCd = 0; // 刷新轻跃冷却！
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
  if (isSuperconduct) {
    addPopup(world, foe.x, foe.y - 26, '超导碎甲！', '#72efdd', 1.05);
  }

  // 连锁跳跃至 2 只附近敌人
  const jumps = world.enemies
    .filter((other) => other.id !== foe.id && other.hp > 0 && dist(other, foe) < 210)
    .sort((a, b) => dist(a, foe) - dist(b, foe))
    .slice(0, 2);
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
    applyDamageToEnemy(world, j, Math.round(boltDmg * 0.68), { armorPierce: 1, tag: 'spark' });
  }
}

export interface DamageOpts {
  armorPierce?: number; // 本次攻击最多打破几层冰甲（默认 1）
  bypassArmor?: boolean;
  tag?: 'burn' | 'paint' | 'chill' | 'spark' | 'impact' | 'loop';
}

/**
 * 统一伤害与冰甲/元素反应结算：彻底终结“一圈秒重坦”，并放大元素混搭化学反应！
 */
export function applyDamageToEnemy(
  world: LoopWorldContext,
  foe: Enemy,
  rawDamage: number,
  opts: DamageOpts = {}
): number {
  if (foe.hp <= 0) return 0;
  let dmg = rawDamage;

  // 霜铃歌者护盾减伤
  if (foe.shieldedTimer > 0) {
    dmg *= 0.6;
  }
  // 彩墨易伤
  if (foe.paintMarked) {
    dmg *= 1.45;
  }
  // 小 Boss 虚弱易伤窗口
  if (foe.vulnerableTimer > 0) {
    dmg *= 1.8;
  }
  // 怀表/冰冻碎冰增伤
  const hasWatchKnot = world.knots.some((k) => k.keepsakeId === 'watch');
  if (foe.frozenTimer > 0 && (hasWatchKnot || opts.tag === 'impact')) {
    dmg *= 1.45;
  }
  // 元素反应：热胀融裂（火打冰 或 冰打火）
  if ((opts.tag === 'burn' && foe.frozenTimer > 0) || (opts.tag === 'chill' && foe.burnTimer > 0)) {
    dmg *= 1.5;
    spawnParticles(world, foe.x, foe.y, '#ff9f1c', 8, 160, 4.5);
  }
  // 元素反应：霓虹燃爆（火 + 彩墨）
  if (opts.tag === 'burn' && foe.paintMarked) {
    dmg *= 1.3;
  }

  // 多段厚冰甲判定（A 霜壳重犀、小 Boss 护甲）
  const pierce = opts.armorPierce ?? 1;
  if (!opts.bypassArmor && foe.armorShells > 0) {
    if (pierce > 0) {
      const broken = Math.min(foe.armorShells, pierce);
      foe.armorShells -= broken;
      spawnParticles(world, foe.x, foe.y, '#90e0ef', 10, 175, 5);
      if (foe.armorShells === 0) {
        if (foe.isMiniBoss) foe.vulnerableTimer = Math.max(foe.vulnerableTimer, 3.6);
        addPopup(world, foe.x, foe.y - 24, '冰甲碎裂！', '#72efdd', 1.05);
      } else {
        addPopup(world, foe.x, foe.y - 22, `破甲！(剩${foe.armorShells}层)`, '#caf0f8', 0.9);
      }
    }
    // 仍有冰甲保护时只透入 32% 伤害，防止数值溢出秒杀重甲
    dmg *= foe.armorShells > 0 ? 0.32 : 0.72;
  }

  const finalDmg = Math.max(4, Math.round(dmg));
  foe.hp -= finalDmg;
  foe.flashTimer = 0.16;
  world.totalDamageDealt += finalDmg;

  if (foe.hp <= 0) {
    emitKillThreadGrowth(world, foe);
    spawnParticles(
      world,
      foe.x,
      foe.y,
      foe.isMiniBoss ? '#ffd166' : foe.kind === 'scissor_crab' ? '#ff4d6d' : '#90e0ef',
      foe.isMiniBoss ? 28 : 9,
      195,
      foe.isMiniBoss ? 6.5 : 4.8
    );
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
  damage: number
): void {
  pushShockwave(world, {
    x: origin.x,
    y: origin.y,
    radius: 16,
    maxRadius: 230,
    color: '#ffd166',
    life: 0.34,
    maxLife: 0.34,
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
        vx: dx * (340 + step * 95),
        vy: dy * (340 + step * 95),
        radius: 10,
        damage,
        color: '#ffd166',
        freezeSec: 0.65,
        sparkApply: true,
        pierce: 2,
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

/**
 * 通用核心触发引擎：无论是「红线画圈」还是「铁拳燃芯·热核震地拳」，全部走同一套伙伴/信物/元素化学反应管线！
 */
function executeSynergyBurst(
  world: LoopWorldContext,
  opts: {
    polygon: Vec2[];
    centroid: Vec2;
    area: number;
    perimeter: number;
    targets: Enemy[];
    campfireBoosted: boolean;
    pillarWrapped: boolean;
    isLightningCut: boolean;
    isIronFistBurst: boolean;
  }
): void {
  const { polygon, centroid, area, perimeter, targets, campfireBoosted, pillarWrapped } = opts;
  const enemyCount = targets.length;

  if (world.comboTimer > 0) world.comboCount++;
  else world.comboCount = 1;
  world.comboTimer = 3.4;

  // 发条浮游流：每次合环/重拳触发 2.4s 浮游星体超频齐射！
  if (world.doctrine === 'clockwork_turret') {
    world.turretOverdriveTimer = Math.max(world.turretOverdriveTimer, 2.4);
  }

  const emptySlots = 8 - world.bodyKeepsakes.size;
  let chips = 22 + enemyCount * 14 + world.grazeBonusChips + (campfireBoosted ? 38 : 0);
  world.grazeBonusChips = 0;

  let mult = 1 + enemyCount * 0.18 + emptySlots * 0.28 + (world.comboCount - 1) * 0.22;
  let armorPierce = 1;
  let lingerDuration = world.doctrine === 'prism_canvas' ? 8.0 : campfireBoosted ? 4.4 : 2.6;
  let isFireZone = campfireBoosted || world.doctrine === 'ember_chain';
  let applyPaintToTargets = world.doctrine === 'prism_canvas';
  let applyBurnToTargets = campfireBoosted || world.doctrine === 'ember_chain';
  let applySparkCount = world.doctrine === 'volt_cutter' ? 2 : 0;
  let painterAmplifyActive = false;
  let bonusTagNote = '';

  // 大小圈力学差异化反馈！
  if (!opts.isIronFistBurst) {
    if (perimeter > 0 && perimeter < 340) {
      mult *= world.doctrine === 'weaver' ? 1.38 : 1.24;
      armorPierce += 1;
      bonusTagNote = '精巧快切破甲';
    } else if (perimeter > 680) {
      // 广域大圈额外牵引边缘敌人向圈内微拢
      for (const e of world.enemies) {
        if (e.hp > 0 && dist(e, centroid) < 260) {
          e.vx += (centroid.x - e.x) * 1.1;
          e.vy += (centroid.y - e.y) * 1.1;
        }
      }
      bonusTagNote = '广域聚束';
    }
  } else {
    armorPierce += 1;
    bonusTagNote = '热核震地拳';
  }

  if (pillarWrapped) {
    mult *= 1.25;
    bonusTagNote = bonusTagNote ? `${bonusTagNote}·绕柱+25%` : '绕柱借力 +25%';
  }

  if (opts.isLightningCut) {
    const hasPenAwakened = world.knots.some((k) => k.keepsakeId === 'pen');
    mult *= hasPenAwakened ? 1.65 : 1.32;
    applySparkCount += hasPenAwakened ? 2 : 1;
    armorPierce += 1;
  }
  if (campfireBoosted) mult *= 1.35;

  // 彩墨画布流：检测是否触碰旧画布 → 连锁二次爆炸（Lv3 多米诺传导）！
  const overlappingZones = world.paintedZones.filter(
    (z) => z.alpha > 0.12 && dist(z.centroid, centroid) < 210
  );
  if (overlappingZones.length > 0 && (world.doctrine === 'prism_canvas' || world.knots.some((k) => k.keepsakeId === 'palette'))) {
    const chainBonus = world.doctrine === 'prism_canvas' && world.doctrineTier >= 2 ? 0.35 : 0.22;
    mult *= 1 + Math.min(3, overlappingZones.length) * chainBonus;
    for (let zi = 0; zi < overlappingZones.length; zi++) {
      const z = overlappingZones[zi];
      pushShockwave(world, {
        x: z.centroid.x,
        y: z.centroid.y,
        radius: 16,
        maxRadius: 165,
        color: z.isFireZone ? '#ff6b35' : '#e056fd',
        life: 0.34,
        maxLife: 0.34,
      });
      const chainDmg = Math.round((46 + chips * 0.55) * (1 + zi * chainBonus));
      for (const foe of world.enemies) {
        if (foe.hp > 0 && dist(foe, z.centroid) < 165) {
          foe.paintMarked = true;
          if (isFireZone) applyBurn(foe, 3.5, 24);
          applyDamageToEnemy(world, foe, chainDmg, { armorPierce: 1, tag: isFireZone ? 'burn' : 'paint' });
        }
      }
      addPopup(world, z.centroid.x, z.centroid.y - 18, `画布连爆 ${chainDmg}!`, '#e056fd', 1.05);
    }
  }

  // 依次触发 1▸5 号护符（信物觉醒 + 伙伴效果）
  for (let idx = 0; idx < world.knots.length; idx++) {
    const knot = world.knots[idx];
    knot.pulseTimer = 0.6 + idx * 0.08;
    const starBonus = 1 + (knot.stars - 1) * 0.35;

    let effectiveCompanion: CompanionId = knot.companionId;
    if (knot.companionId === 'diviner') {
      armorPierce += 1; // 占卜师额外破甲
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
        applyBurnToTargets = true;
        armorPierce += 1;
        break;
      case 'palette':
        mult *= 1.55;
        applyPaintToTargets = true;
        break;
      case 'diary':
        mult *= Math.min(2.0, 1.32 + (area / 140000) * 0.68);
        break;
      case 'mirror':
        fireHomingBolts(world, centroid, 8, Math.round(28 * starBonus), '#90e0ef', 1.1, {
          pierce: 1,
        });
        break;
      case 'watch':
        pushShockwave(world, {
          x: centroid.x,
          y: centroid.y,
          radius: 20,
          maxRadius: 340,
          color: '#72efdd',
          life: 0.36,
          maxLife: 0.36,
        });
        for (const foe of world.enemies) {
          foe.frozenTimer = Math.max(foe.frozenTimer, 1.2 * starBonus);
        }
        break;
      case 'map':
        fireCrossStarBeam(world, centroid, Math.round(48 * starBonus));
        applySparkCount += 1;
        break;
    }

    const painterBoost = painterAmplifyActive ? 1.55 : 1.0;
    switch (effectiveCompanion) {
      case 'painter':
        painterAmplifyActive = true;
        lingerDuration = Math.max(lingerDuration, 5.4);
        applyPaintToTargets = true;
        mult *= 1.25 * starBonus;
        break;
      case 'match_girl':
        isFireZone = true;
        applyBurnToTargets = true;
        chips += Math.round(55 * starBonus * painterBoost);
        armorPierce += 1;
        break;
      case 'shiba':
        mult *= (1.35 + enemyCount * 0.16) * starBonus * (painterAmplifyActive ? 1.15 : 1);
        for (const e of world.enemies) {
          if (e.hp > 0 && dist(e, centroid) < 250) {
            e.vx += (centroid.x - e.x) * 2.5;
            e.vy += (centroid.y - e.y) * 2.5;
          }
        }
        break;
      case 'grandpa':
        chips += Math.round(32 * starBonus);
        // 清除附近敌方冰锥弹幕并大范围冰封！
        world.enemyProjectiles = world.enemyProjectiles.filter((ep) => dist(ep, centroid) > 250);
        for (const e of world.enemies) {
          if (e.hp > 0 && dist(e, centroid) < 275) {
            e.frozenTimer = Math.max(e.frozenTimer, 1.8 * starBonus);
          }
        }
        break;
      case 'postman':
        world.ghostSpeedTimer = Math.max(world.ghostSpeedTimer, 1.8 * starBonus);
        applySparkCount += 1;
        mult *= 1.32 * starBonus;
        break;
      case 'forester':
        armorPierce += 1;
        mult *= (opts.isIronFistBurst ? 1.4 : 1.28) * starBonus * (painterAmplifyActive ? 1.15 : 1);
        break;
      case 'sculptor':
      case 'diviner':
        mult *= 1.32 * starBonus * (painterAmplifyActive ? 1.15 : 1);
        break;
    }
  }

  // 焚焰锁链 Lv2：合环路过熄灭灰烬篝火可强行复燃 1 次！
  if (world.doctrine === 'ember_chain' && world.doctrineTier >= 2) {
    for (const c of world.campfires) {
      if (c.extinguished && dist(c, centroid) < 190) {
        c.extinguished = false;
        c.usesLeft = 1;
        c.cooldown = 0;
        addPopup(world, c.x, c.y - 26, '焚焰复燃灰烬！', '#ff6b35', 1.05);
      }
    }
  }

  const finalDamage = Math.max(22, Math.round(chips * mult));
  world.maxSingleLoopDamage = Math.max(world.maxSingleLoopDamage, finalDamage);

  let killCount = 0;
  const tag: DamageOpts['tag'] = opts.isIronFistBurst
    ? 'impact'
    : applyBurnToTargets
    ? 'burn'
    : applyPaintToTargets
    ? 'paint'
    : 'loop';

  for (const e of targets) {
    if (e.hp <= 0) continue;
    if (applyPaintToTargets) e.paintMarked = true;

    // 焚焰锁链：引爆敌人身上已有的灼烧层数造成融爆！
    let extraBurnDetonate = 0;
    if (world.doctrine === 'ember_chain' && e.burnTimer > 0) {
      extraBurnDetonate = Math.round(e.burnTimer * e.burnDps * 1.45);
      e.burnTimer = 0.5;
      addPopup(world, e.x, e.y - 20, `灼烧融爆 +${extraBurnDetonate}`, '#ff6b35', 0.95);
    }
    if (applyBurnToTargets) {
      applyBurn(e, 4.2, 26 + world.doctrineTier * 8);
    }

    // 铁拳 Lv2：击中带异常状态的怪引爆元素重击！
    let ironReactionMult = 1.0;
    if (
      opts.isIronFistBurst &&
      world.doctrine === 'iron_fist' &&
      world.doctrineTier >= 2 &&
      (e.burnTimer > 0 || e.paintMarked || e.frozenTimer > 0)
    ) {
      ironReactionMult = 1.55;
    }

    const beforeHp = e.hp;
    applyDamageToEnemy(world, e, Math.round((finalDamage + extraBurnDetonate) * ironReactionMult), {
      armorPierce,
      tag,
    });

    if (applySparkCount > 0 && e.hp > 0) {
      addSparkStacks(world, e, applySparkCount, Math.round(finalDamage * 0.55));
    }
    if (beforeHp > 0 && e.hp <= 0) killCount++;
  }

  // Weaver Lv2 延迟回响副环（简化为立刻补一记小范围二次破甲震波）
  if (world.doctrine === 'weaver' && world.doctrineTier >= 2 && enemyCount > 0) {
    pushShockwave(world, {
      x: centroid.x,
      y: centroid.y,
      radius: 18,
      maxRadius: 150,
      color: '#ff8fa3',
      life: 0.42,
      maxLife: 0.42,
    });
    for (const e of targets) {
      if (e.hp > 0) {
        applyDamageToEnemy(world, e, Math.round(finalDamage * 0.38), { armorPierce: 1, tag: 'loop' });
      }
    }
  }

  if (killCount > 0 && world.tutorialStep === 0) world.tutorialStep = 1;

  if (world.isFinale && (enemyCount > 0 || area > 22000 || opts.isIronFistBurst)) {
    const bossHit = Math.min(240, Math.round(finalDamage * 0.34));
    world.bossHp = Math.max(10, world.bossHp - bossHit);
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

  const isMega = finalDamage >= 260 || enemyCount >= 4 || campfireBoosted || opts.isIronFistBurst;
  world.hitstopTimer = isMega ? 0.045 : 0.024;
  world.shakeMag = Math.min(13, 3.8 + enemyCount * 1.0 + (campfireBoosted ? 2.5 : 0));
  sound.playLoopSnap(
    world.knots.length,
    isMega,
    world.knots.map((k) => k.companionId)
  );
  spawnParticles(
    world,
    centroid.x,
    centroid.y,
    isFireZone ? '#ff9f1c' : opts.isIronFistBurst ? '#ffd166' : '#ff5d8f',
    isMega ? 22 : 12,
    210,
    5.2
  );

  addPopup(
    world,
    centroid.x,
    centroid.y,
    `${finalDamage.toLocaleString()}!`,
    isMega ? '#ffd166' : '#fff3b0',
    isMega ? 1.48 : 1.18,
    `${bonusTagNote || `${Math.round(chips)} × ${mult.toFixed(1)}`}`
  );
}

export function resolveClosedLoop(
  world: LoopWorldContext,
  loop: ClosedLoopResult,
  isLightningCut = false
): void {
  const { polygon, centroid, area, perimeter } = loop;

  // 1. 破冰救旅人
  let rescuedInThisLoop = 0;
  for (const v of world.villagers) {
    if (!v.saved && !v.frozenLost && pointInPolygon(v, polygon)) {
      rescueVillager(world, v);
      rescuedInThisLoop++;
    }
  }

  // 2. 筛选圈内敌人
  const trappedEnemies = world.enemies.filter((e) => e.hp > 0 && pointInPolygon(e, polygon));

  // 3. 检测是否绕柱合环（松林/古桥地形奖励！）
  const pillarWrapped = world.stage.pillars.some((p) => pointInPolygon(p, polygon));

  // 4. 检测圈住【有余薪且就绪】的随机篝火（不再发射追踪秒杀弹！）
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

  // 若圈内空无目标且非终局
  if (trappedEnemies.length === 0 && rescuedInThisLoop === 0 && !campfireBoosted && !world.isFinale) {
    pushPaintedZone(world, {
      id: world.nextEntityId++,
      polygon,
      centroid,
      createdAt: performance.now(),
      duration: world.doctrine === 'prism_canvas' ? 6.0 : 1.0,
      isFireZone: false,
      isFullColor: true,
      alpha: 0.65,
    });
    spawnParticles(world, loop.intersection.x, loop.intersection.y, '#ff758f', 6, 95, 4);
    sound.playGraze();
    return;
  }

  executeSynergyBurst(world, {
    polygon,
    centroid,
    area,
    perimeter,
    targets: trappedEnemies,
    campfireBoosted,
    pillarWrapped,
    isLightningCut,
    isIronFistBurst: false,
  });
}

/**
 * 【铁拳燃芯·弃线近战流】轻/重拳挥击与 3 连热核震地拳！
 */
export function resolveIronFistStrike(
  world: LoopWorldContext,
  isHeavyFinisher: boolean,
  isFlashPunch = false
): void {
  const hasDiaryKnot = world.knots.some((k) => k.keepsakeId === 'diary');
  const rangeMult = hasDiaryKnot ? 1.38 : 1.0;
  const radius = (isHeavyFinisher ? 158 : 112) * rangeMult;
  const arcSpan = isHeavyFinisher ? Math.PI * 2 : Math.PI * 0.85;
  const ang = world.playerAngle;

  if (world.meleeArcs.length >= CAPS.MELEE_ARCS) world.meleeArcs.shift();
  world.meleeArcs.push({
    x: world.player.x,
    y: world.player.y,
    angle: ang,
    radius,
    arcSpan,
    color: isFlashPunch ? '#00f5d4' : isHeavyFinisher ? '#ff9f1c' : '#ffd166',
    life: isHeavyFinisher ? 0.34 : 0.2,
    maxLife: isHeavyFinisher ? 0.34 : 0.2,
    isHeavy: isHeavyFinisher,
  });

  // Lv2 拳风或重拳击碎沿途敌方冰锥弹幕与冰丝封锁墙！
  if (world.doctrineTier >= 2 || isHeavyFinisher) {
    world.enemyProjectiles = world.enemyProjectiles.filter((ep) => dist(ep, world.player) > radius);
    if (isHeavyFinisher && world.iceSilkWalls.length > 0) {
      const before = world.iceSilkWalls.length;
      world.iceSilkWalls = world.iceSilkWalls.filter((w) => {
        const midX = (w.x1 + w.x2) * 0.5;
        const midY = (w.y1 + w.y2) * 0.5;
        return dist({ x: midX, y: midY }, world.player) > radius + 65;
      });
      if (world.iceSilkWalls.length < before) {
        addPopup(world, world.player.x, world.player.y - 34, '铁拳碎冰丝！', '#ffd166', 1.05);
      }
    }
  }

  // 救冰封旅人：一拳破冰！
  for (const v of world.villagers) {
    if (!v.saved && !v.frozenLost && dist(v, world.player) <= radius + 16) {
      rescueVillager(world, v);
    }
  }

  // 筛选命中敌人
  const hitTargets: Enemy[] = [];
  for (const e of world.enemies) {
    if (e.hp <= 0) continue;
    const d = dist(e, world.player);
    if (d > radius + e.radius) continue;
    if (!isHeavyFinisher) {
      const toAng = Math.atan2(e.y - world.player.y, e.x - world.player.x);
      let diff = toAng - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > arcSpan * 0.58 && d > 42) continue;
    }
    hitTargets.push(e);
  }

  // 重击可引燃邻近篝火
  let campfireBoosted = false;
  if (isHeavyFinisher) {
    for (const c of world.campfires) {
      if (!c.extinguished && c.cooldown <= 0 && c.usesLeft > 0 && dist(c, world.player) <= radius + 24) {
        if (triggerCampfireTacticalBoost(world, c, hitTargets)) {
          campfireBoosted = true;
        }
      }
    }
  }

  if (isHeavyFinisher) {
    // 构造圆形多边形交给统一协同引擎，完整触发全部伙伴/信物/元素反应！
    const poly: Vec2[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      poly.push({
        x: world.player.x + Math.cos(a) * radius,
        y: world.player.y + Math.sin(a) * radius,
      });
    }
    pushShockwave(world, {
      x: world.player.x,
      y: world.player.y,
      radius: 20,
      maxRadius: radius,
      color: '#ff9f1c',
      life: 0.36,
      maxLife: 0.36,
    });
    // 铁拳 Lv3：重拳把周围怪吸近后轰飞
    if (world.doctrineTier >= 3) {
      for (const e of hitTargets) {
        const d = dist(e, world.player) || 1;
        e.vx += ((e.x - world.player.x) / d) * 320;
        e.vy += ((e.y - world.player.y) / d) * 320;
      }
    }
    executeSynergyBurst(world, {
      polygon: poly,
      centroid: { x: world.player.x, y: world.player.y },
      area: Math.PI * radius * radius,
      perimeter: Math.PI * 2 * radius,
      targets: hitTargets,
      campfireBoosted,
      pillarWrapped: false,
      isLightningCut: isFlashPunch,
      isIronFistBurst: true,
    });
    return;
  }

  // 轻拳快打：短 CD 高爽感近战连击 + 携带信物单件状态（单件即有趣！）
  sound.playChargeImpact();
  const baseJabDmg = 34 + world.doctrineTier * 14 + world.knots.length * 8;
  const hasLantern = world.knots.some((k) => k.keepsakeId === 'lantern');
  const hasPalette = world.knots.some((k) => k.keepsakeId === 'palette');
  const hasWatch = world.knots.some((k) => k.keepsakeId === 'watch');
  const hasPen = world.knots.some((k) => k.keepsakeId === 'pen');

  for (const e of hitTargets) {
    if (hasLantern) applyBurn(e, 3.0, 22);
    if (hasPalette) e.paintMarked = true;
    if (hasWatch) e.frozenTimer = Math.max(e.frozenTimer, 0.7);
    const dmg = applyDamageToEnemy(world, e, baseJabDmg, { armorPierce: 1, tag: 'impact' });
    if (hasPen) addSparkStacks(world, e, 1, 45);
    const d = dist(e, world.player) || 1;
    e.vx += ((e.x - world.player.x) / d) * 185;
    e.vy += ((e.y - world.player.y) / d) * 185;
    spawnParticles(world, e.x, e.y, '#ffd166', 5, 130, 3.8);
    if (hitTargets.length <= 3) {
      addPopup(world, e.x, e.y - 16, `-${dmg}`, '#ffd166', 0.92);
    }
  }
}
