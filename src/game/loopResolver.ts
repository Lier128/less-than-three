import { sound } from '../audio/soundEngine';
import { COMPANION_MAP, KEEPSAKE_MAP } from '../data/roguelikeData';
import { ClosedLoopResult, dist, pointInPolygon } from '../math/loopGeometry';
import {
  BoundKnot,
  CampfireProp,
  CompanionId,
  Enemy,
  KeepsakeId,
  PaintedLoopZone,
  Particle,
  Projectile,
  ScorePopup,
  TrappedVillager,
  Vec2,
} from '../types';

export interface LoopWorldContext {
  player: Vec2;
  bodyKeepsakes: Set<KeepsakeId>;
  knots: BoundKnot[];
  enemies: Enemy[];
  villagers: TrappedVillager[];
  campfires: CampfireProp[];
  paintedZones: PaintedLoopZone[];
  projectiles: Projectile[];
  particles: Particle[];
  popups: ScorePopup[];
  rescuedQueue: CompanionId[];
  grazeBonusChips: number;
  comboCount: number;
  comboTimer: number;
  ghostSpeedTimer: number;
  hitstopTimer: number;
  shakeMag: number;
  totalDamageDealt: number;
  driedFlowers: number;
  bossHp: number;
  isFinale: boolean;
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
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = (0.3 + Math.random() * 0.9) * speed;
    ctx.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: size * (0.7 + Math.random() * 0.7),
      color,
      life: 0.45 + Math.random() * 0.45,
      maxLife: 0.9,
    });
  }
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

/**
 * 结算闭合红毛线圆圈：救人 + 篝火共振 + 1▸5号伙伴绳结《Balatro》式依次连乘 + 全彩水彩区绽放！
 */
export function resolveClosedLoop(
  world: LoopWorldContext,
  loop: ClosedLoopResult,
  isLightningCut = false
): void {
  const { polygon, centroid, area } = loop;

  // 1. 检测圈内受困居民 -> 当场温暖救起！
  let rescuedInThisLoop = 0;
  for (const v of world.villagers) {
    if (!v.saved && !v.frozenLost && pointInPolygon(v, polygon)) {
      v.saved = true;
      v.saveAnim = 1.0;
      rescuedInThisLoop++;
      world.rescuedQueue.push(v.companionId);
      sound.playRescueChime();
      spawnParticles(world, v.x, v.y, '#ffd166', 26, 210, 6);
      addPopup(
        world,
        v.x,
        v.y - 24,
        `♥ 温暖获救！${COMPANION_MAP[v.companionId].name}`,
        '#ffd166',
        1.15
      );
    }
  }

  // 2. 检测圈内怪物与篝火
  const trappedEnemies = world.enemies.filter((e) => e.hp > 0 && pointInPolygon(e, polygon));
  const hasCampfire = world.campfires.some((c) => {
    if (pointInPolygon(c, polygon)) {
      c.flareTimer = 1.2;
      return true;
    }
    return false;
  });

  // 检测是否与已有全彩水彩区重叠（用于 [2]水彩调色盘 ×2.2 重彩叠乘）
  const overlapsPainted = world.paintedZones.some(
    (z) => z.isFullColor && dist(z.centroid, centroid) < 165
  );

  const emptySlots = 8 - world.bodyKeepsakes.size;
  const enemyCount = trappedEnemies.length;

  // 防空圈刷分：无怪且无救人且无篝火时只冒柔和火花与短暂全彩涟漪
  if (enemyCount === 0 && rescuedInThisLoop === 0 && !hasCampfire && !world.isFinale) {
    world.paintedZones.push({
      polygon,
      centroid,
      createdAt: performance.now(),
      duration: 1.4,
      isFireZone: false,
      isFullColor: true,
      alpha: 0.75,
    });
    spawnParticles(world, loop.intersection.x, loop.intersection.y, '#ff758f', 10, 110, 4);
    sound.playGraze();
    return;
  }

  // 3. 进入高潮连乘结算！叠连击 Combo
  if (world.comboTimer > 0) {
    world.comboCount++;
  } else {
    world.comboCount = 1;
  }
  world.comboTimer = 3.0;

  let chips = 24 + enemyCount * 18 + world.grazeBonusChips + (hasCampfire ? 45 : 0);
  world.grazeBonusChips = 0;
  let mult = 1 + enemyCount * 0.28 + emptySlots * 0.55 + (world.comboCount - 1) * 0.35;
  if (isLightningCut) mult *= 1.35;
  if (hasCampfire) mult *= 1.4;

  let lingerDuration = 2.6;
  let isFireZone = hasCampfire;
  let painterAmplifyActive = false;

  // 4. 沿红围巾从脖子端 1 号绳结 ▸ 线尾 N 号绳结依次结算（含占卜师正交双挂牌！）
  for (let idx = 0; idx < world.knots.length; idx++) {
    const knot = world.knots[idx];
    knot.pulseTimer = 0.55 + idx * 0.08;
    const starBonus = 1 + (knot.stars - 1) * 0.45;

    // 若是雪山占卜师：使用占卜师自身信物改装词条，释放前一颗非占卜师伙伴的效果！
    let effectiveCompanion: CompanionId = knot.companionId;
    if (knot.companionId === 'diviner') {
      for (let prev = idx - 1; prev >= 0; prev--) {
        if (world.knots[prev].companionId !== 'diviner') {
          effectiveCompanion = world.knots[prev].companionId;
          break;
        }
      }
    }

    // 先应用信物改装词条 (Keepsake Modifier)
    if (knot.keepsakeId === 'lantern') {
      lingerDuration = Math.max(lingerDuration, 5.2);
      isFireZone = true;
    } else if (knot.keepsakeId === 'palette' && overlapsPainted) {
      mult *= 2.2;
      addPopup(world, centroid.x - 40, centroid.y - 45 - idx * 18, '🎨重彩叠乘 ×2.2!', '#ff5d8f', 0.95);
    } else if (knot.keepsakeId === 'diary') {
      const areaFactor = Math.min(3.5, 1.2 + (area / 140000) * 2.3);
      mult *= areaFactor;
    } else if (knot.keepsakeId === 'mirror') {
      fireRadialStarBolts(world, centroid, 8, Math.round(32 * starBonus));
    } else if (knot.keepsakeId === 'map' && world.comboCount >= 2) {
      fireCrossStarBeam(world, centroid, Math.round(55 * starBonus));
    }

    // 再应用伙伴绳结核心效果 (Companion Payload)
    const painterBoost = painterAmplifyActive ? 1.9 : 1.0;
    switch (effectiveCompanion) {
      case 'painter':
        painterAmplifyActive = true;
        lingerDuration = Math.max(lingerDuration, 6.5);
        mult *= 1.35 * starBonus;
        trappedEnemies.forEach((e) => (e.paintMarked = true));
        break;
      case 'match_girl':
        isFireZone = true;
        chips += Math.round(60 * starBonus * painterBoost);
        break;
      case 'shiba':
        mult += (0.55 + Math.floor(enemyCount / 2) * 0.45) * starBonus * painterBoost;
        // 把圈边附近的怪也一并震入圈心！
        for (const e of world.enemies) {
          if (dist(e, centroid) < 210) {
            e.vx += (centroid.x - e.x) * 2.2;
            e.vy += (centroid.y - e.y) * 2.2;
          }
        }
        break;
      case 'grandpa':
        chips += Math.round(35 * starBonus);
        for (const e of world.enemies) {
          if (dist(e, centroid) < 250) {
            e.frozenTimer = Math.max(e.frozenTimer, 1.9 * starBonus);
          }
        }
        break;
      case 'postman':
        world.ghostSpeedTimer = Math.max(world.ghostSpeedTimer, 1.7 * starBonus);
        mult *= 1.25;
        break;
      case 'sculptor':
      case 'forester':
      case 'diviner':
        mult *= 1.3 * starBonus * painterBoost;
        break;
    }
  }

  const finalDamage = Math.max(18, Math.round(chips * mult));

  // 5. 施加圈爆伤害与击杀反馈
  let killCount = 0;
  for (const e of trappedEnemies) {
    const dmg = e.paintMarked ? Math.round(finalDamage * 1.5) : finalDamage;
    e.hp -= dmg;
    e.flashTimer = 0.18;
    world.totalDamageDealt += dmg;
    if (e.hp <= 0) {
      killCount++;
      spawnParticles(world, e.x, e.y, e.kind === 'scissor_crab' ? '#ff4d6d' : '#90e0ef', 14, 190, 5);
      if (e.kind === 'scissor_crab') {
        world.driedFlowers++;
        addPopup(world, e.x, e.y - 18, '+1 🌼干花', '#ffd166', 0.92);
      }
    }
  }

  // 终局第一阶段：若圈住了中轴附近的怪或大圈共振，对长夜巨像造成轰击！
  if (world.isFinale && (enemyCount > 0 || area > 26000)) {
    const bossHit = Math.min(280, Math.round(finalDamage * 0.25));
    world.bossHp = Math.max(10, world.bossHp - bossHit);
  }

  // 6. 在黑白寒夜之上生成 100% 绚丽全彩水彩绽放区！
  world.paintedZones.push({
    polygon,
    centroid,
    createdAt: performance.now(),
    duration: lingerDuration,
    isFireZone,
    isFullColor: true,
    alpha: 1.0,
  });

  // 7. 顿帧、震屏、音效与 Balatro 巨型跳字！
  const isMega = finalDamage >= 350 || enemyCount >= 5;
  world.hitstopTimer = isMega ? 0.055 : 0.035;
  world.shakeMag = Math.min(16, 5 + enemyCount * 1.4);
  sound.playLoopSnap(world.knots.length, isMega);
  spawnParticles(world, centroid.x, centroid.y, isFireZone ? '#ff9f1c' : '#ff5d8f', isMega ? 36 : 20, 240, 6);

  const badge =
    world.comboCount >= 2 ? `连环结 ×${world.comboCount} · ` : hasCampfire ? '🔥篝火蒸汽共振 · ' : '';
  addPopup(
    world,
    centroid.x,
    centroid.y,
    `${finalDamage.toLocaleString()}!`,
    isMega ? '#ffd166' : '#fff3b0',
    isMega ? 1.65 : 1.22,
    `${badge}${Math.round(chips)} 底分 × ${mult.toFixed(1)} 倍${killCount > 0 ? ` (${killCount} 绞杀)` : ''}`
  );
}

export function fireRadialStarBolts(
  world: LoopWorldContext,
  origin: Vec2,
  count: number,
  damage: number
): void {
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    world.projectiles.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(ang) * 380,
      vy: Math.sin(ang) * 380,
      radius: 7,
      damage,
      color: '#c77dff',
      freezeSec: 0.4,
      life: 1.15,
    });
  }
}

export function fireCrossStarBeam(
  world: LoopWorldContext,
  origin: Vec2,
  damage: number
): void {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dx, dy] of dirs) {
    for (let step = 1; step <= 3; step++) {
      world.projectiles.push({
        x: origin.x,
        y: origin.y,
        vx: dx * (320 + step * 95),
        vy: dy * (320 + step * 95),
        radius: 10,
        damage,
        color: '#ffd166',
        freezeSec: 0.8,
        life: 1.2,
      });
    }
  }
}
