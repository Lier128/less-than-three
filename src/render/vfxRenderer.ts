import { maskTextWithLovePreserved } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { ImpactLineVfx, Particle, ParticleShape } from '../types';
import { sprites } from './assets';
import { perfGovernor } from './perfGuard';
import { drawGlowStamp } from './spriteCache';

const DASH_MELEE_YARN: number[] = [12, 8];
const DASH_NONE: number[] = [];

/**
 * v5.2 高爽感战斗特效渲染引擎（零 ctx.filter / 零 ctx.shadowBlur / 零每帧 createRadialGradient）
 * - 多形态物理粒子：火花长拖尾 spark、旋转反光冰晶碎棱 shard、星芒 star、上升余烬 ember、微爆环 ring
 * - 双层高反差冲击波 + 径向速度冲击线（Impact Speed Lines）
 * - 多段分叉高压落雷（替代旧 2 段折线）
 * - 多层次月牙拳风涂抹与绯红张力斩痕
 * - 彗星拖尾弹幕 + 弹性 Pop-in 伤害跳字 + 极轻屏幕冲击闪边
 */

export const VFX_CAPS = {
  IMPACT_LINES: 36,
  AFTERIMAGES: 8,
};

/**
 * 批量发射带形态与物理阻尼的高质感粒子
 */
export function spawnStyledParticles(
  particles: Particle[],
  maxCap: number,
  x: number,
  y: number,
  opts: {
    color: string;
    coreColor?: string;
    count: number;
    speed?: number;
    size?: number;
    shape: ParticleShape;
    lifeMin?: number;
    lifeMax?: number;
    drag?: number;
    gravity?: number;
    dirAngle?: number;
    spread?: number;
  }
): void {
  const room = maxCap - particles.length;
  if (room <= 0) return;
  const n = Math.min(opts.count, room);
  const baseSpd = opts.speed ?? 180;
  const baseSize = opts.size ?? 5;
  const lifeMin = opts.lifeMin ?? 0.28;
  const lifeMax = opts.lifeMax ?? 0.62;
  const spread = opts.spread ?? Math.PI * 2;
  const baseDir = opts.dirAngle ?? 0;

  for (let i = 0; i < n; i++) {
    const ang =
      opts.dirAngle !== undefined
        ? baseDir + (Math.random() - 0.5) * spread
        : Math.random() * Math.PI * 2;
    const spd = (0.35 + Math.random() * 0.85) * baseSpd;
    const life = lifeMin + Math.random() * (lifeMax - lifeMin);
    particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: baseSize * (0.72 + Math.random() * 0.65),
      color: opts.color,
      coreColor: opts.coreColor,
      life,
      maxLife: life,
      shape: opts.shape,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 14,
      drag: opts.drag ?? (opts.shape === 'spark' ? 4.2 : opts.shape === 'shard' ? 2.4 : 1.6),
      gravity: opts.gravity ?? (opts.shape === 'ember' ? -85 : opts.shape === 'shard' ? 140 : 0),
    });
  }
}

/**
 * 发射放射状漫画/街机冲击速度线（大爆发、破甲、重拳撞柱、终局聚焦时拉满爽感！）
 */
export function spawnImpactLines(
  impactLines: ImpactLineVfx[],
  x: number,
  y: number,
  color: string,
  count = 10,
  innerR = 24,
  length = 72
): void {
  for (let i = 0; i < count; i++) {
    if (impactLines.length >= VFX_CAPS.IMPACT_LINES) impactLines.shift();
    const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
    const life = 0.16 + Math.random() * 0.11;
    impactLines.push({
      x,
      y,
      angle: ang,
      innerR: innerR * (0.7 + Math.random() * 0.5),
      length: length * (0.65 + Math.random() * 0.6),
      width: 2.2 + Math.random() * 2.2,
      color,
      life,
      maxLife: life,
    });
  }
}

/**
 * 绘制增强版双层高反差冲击波环（外扩主环 + 锐利白热前沿 + 次级回声细环）
 */
export function drawEnhancedShockwaves(ctx: CanvasRenderingContext2D, world: GameWorld): void {
  const lite = perfGovernor.liteVfx;
  for (const sw of world.shockwaves) {
    const t = Math.max(0, Math.min(1, sw.life / Math.max(0.001, sw.maxLife)));
    const p = 1 - t;
    // 支持向心收束环（闭环瞬间的吸聚张力）与缓出外扩环（强打击爆发！）
    const easedR = sw.inward
      ? Math.max(4, sw.maxRadius * (1 - Math.pow(p, 0.72) * 0.88))
      : Math.max(2, 16 + (1 - Math.pow(1 - p, 2.4)) * (sw.maxRadius - 16));

    ctx.save();
    // 1. 柔和外晕环
    if (!lite) {
      ctx.globalAlpha = t * 0.34;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 16 * t + 4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, easedR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. 主高光环
    ctx.globalAlpha = t * 0.94;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = (sw.inward ? 3.8 : 4.5) * t + 1.5;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, easedR, 0, Math.PI * 2);
    ctx.stroke();

    // 3. 白热前沿内缘环（高反差质感）
    if (t > 0.25) {
      ctx.globalAlpha = t * 0.85;
      ctx.strokeStyle = '#fffdf5';
      ctx.lineWidth = 2.0 * t + 0.8;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(1, easedR - 2.5), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. 次级滞后细回声环（非 lite 模式绘制，使用实心细环避免虚线 CPU 细分）
    if (!lite && !sw.inward && p > 0.14 && easedR > 26) {
      ctx.globalAlpha = t * 0.36;
      ctx.strokeStyle = '#fff8e7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, easedR * 0.78, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * 绘制放射状速度冲击线
 */
export function drawImpactLinesLayer(ctx: CanvasRenderingContext2D, world: GameWorld): void {
  if (world.impactLines.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const il of world.impactLines) {
    const t = Math.max(0, il.life / Math.max(0.01, il.maxLife));
    const p = 1 - t;
    const r0 = il.innerR + p * il.length * 0.65;
    const r1 = r0 + il.length * t;
    const cos = Math.cos(il.angle);
    const sin = Math.sin(il.angle);

    ctx.globalAlpha = t * 0.85;
    ctx.strokeStyle = il.color;
    ctx.lineWidth = il.width * (0.5 + t * 0.6);
    ctx.beginPath();
    ctx.moveTo(il.x + cos * r0, il.y + sin * r0);
    ctx.lineTo(il.x + cos * r1, il.y + sin * r1);
    ctx.stroke();

    ctx.globalAlpha = t * 0.9;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, il.width * 0.42 * t);
    ctx.beginPath();
    ctx.moveTo(il.x + cos * (r0 + (r1 - r0) * 0.25), il.y + sin * (r0 + (r1 - r0) * 0.25));
    ctx.lineTo(il.x + cos * r1, il.y + sin * r1);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 绘制多层次月牙拳风弧光涂抹（外光晕 + 主弧涂抹 + 前沿白热锐锋 + 螺旋红丝）
 */
export function drawEnhancedMeleeArcs(ctx: CanvasRenderingContext2D, world: GameWorld): void {
  for (const ma of world.meleeArcs) {
    const t = Math.max(0, ma.life / Math.max(0.01, ma.maxLife));
    const p = 1 - t;
    const outerR = ma.isHeavy ? ma.radius * (0.68 + Math.pow(p, 0.55) * 0.36) : ma.radius * (0.85 + p * 0.18);
    const innerR = outerR * (ma.isHeavy ? 0.44 + p * 0.34 : 0.58 + p * 0.25);
    const startA = ma.angle - ma.arcSpan * 0.5;
    const endA = ma.angle + ma.arcSpan * 0.5;

    ctx.save();
    ctx.translate(ma.x, ma.y);

    // 1. 柔和能量扇底（月牙环带而非单调实心饼）
    ctx.globalAlpha = t * (ma.isHeavy ? 0.46 : 0.34);
    ctx.fillStyle = ma.color;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, startA, endA);
    ctx.arc(0, 0, innerR, endA, startA, true);
    ctx.closePath();
    ctx.fill();

    // 2. 主锋炽焰弧带
    ctx.globalAlpha = t * 0.92;
    ctx.strokeStyle = ma.isHeavy ? '#ffd166' : ma.color;
    ctx.lineWidth = ma.isHeavy ? 8.5 * t + 2 : 5 * t + 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.96, startA + 0.04, endA - 0.04);
    ctx.stroke();

    // 3. 最外沿白热气刃高光
    ctx.globalAlpha = t;
    ctx.strokeStyle = '#fffdf2';
    ctx.lineWidth = ma.isHeavy ? 3.2 * t + 1 : 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, startA + 0.1, endA - 0.1);
    ctx.stroke();

    // 4. 缠臂红线飞丝弧痕（强调“绷弦红拳”的毛线质感）
    if (ma.isHeavy) {
      ctx.globalAlpha = t * 0.8;
      ctx.strokeStyle = '#e84855';
      ctx.lineWidth = 2.4;
      ctx.setLineDash(DASH_MELEE_YARN);
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.78, startA - 0.06, endA + 0.06);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);
    }
    ctx.restore();
  }
}

/**
 * 绘制多段分叉锯齿高压落雷（5~6 段折角主雷 + 分叉电弧 + 落点电焦爆核）
 */
export function drawEnhancedLightningBolts(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  if (world.lightningBolts.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const flicker = Math.floor(timeSec * 32);

  for (const lb of world.lightningBolts) {
    const t = Math.max(0, lb.life / Math.max(0.01, lb.maxLife));
    const dx = lb.x2 - lb.x1;
    const dy = lb.y2 - lb.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const segs = 6;
    const pts: Array<{ x: number; y: number }> = [{ x: lb.x1, y: lb.y1 }];

    for (let i = 1; i < segs; i++) {
      const frac = i / segs;
      const seed = Math.sin(lb.x1 * 0.37 + lb.y2 * 0.23 + i * 19.7 + flicker * 3.1);
      const jitter = seed * Math.min(24, len * 0.16) * (1 - Math.abs(frac - 0.5) * 0.8);
      pts.push({
        x: lb.x1 + dx * frac + nx * jitter,
        y: lb.y1 + dy * frac + ny * jitter,
      });
    }
    pts.push({ x: lb.x2, y: lb.y2 });

    // 外层电晕
    ctx.globalAlpha = t * 0.42;
    ctx.strokeStyle = lb.color;
    ctx.lineWidth = 12 * t + 3;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    // 细电弧分叉（第 2 与第 4 折点）
    ctx.globalAlpha = t * 0.65;
    ctx.lineWidth = 2.0;
    for (const bi of [2, 4]) {
      const p = pts[bi];
      const side = bi === 2 ? 1 : -1;
      const bx = p.x + (dx / len) * 22 + nx * side * 24;
      const by = p.y + (dy / len) * 22 + ny * side * 24;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }

    // 炽白电芯
    ctx.globalAlpha = t;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2 * t + 1;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    // 命中点电光星闪
    drawGlowStamp(ctx, lb.x2, lb.y2, 22 * t + 6, 'rgba(255, 255, 255, 0.85)', lb.color, t);
  }
  ctx.restore();
}

/**
 * 绘制高质感张力丝刃斩痕（织步滑闪 / 扯线收割 / 绷弦突进）
 */
export function drawEnhancedThreadSlashes(ctx: CanvasRenderingContext2D, world: GameWorld): void {
  for (const ts of world.threadSlashes) {
    const t = Math.max(0, ts.life / Math.max(0.01, ts.maxLife));
    const dx = ts.x2 - ts.x1;
    const dy = ts.y2 - ts.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const midX = (ts.x1 + ts.x2) * 0.5;
    const midY = (ts.y1 + ts.y2) * 0.5;

    ctx.save();
    // 1. 宽幅余晖带
    ctx.lineCap = 'round';
    ctx.globalAlpha = t * 0.38;
    ctx.strokeStyle = ts.color;
    ctx.lineWidth = 14 * t + 3;
    ctx.beginPath();
    ctx.moveTo(ts.x1, ts.y1);
    ctx.lineTo(ts.x2, ts.y2);
    ctx.stroke();

    // 2. 菱形锐锋白光刃（中宽两头尖，极富动画斩击质感！）
    const halfW = 4.6 * t + 1.2;
    ctx.globalAlpha = t * 0.96;
    ctx.fillStyle = '#fffdf5';
    ctx.beginPath();
    ctx.moveTo(ts.x1, ts.y1);
    ctx.lineTo(midX + nx * halfW, midY + ny * halfW);
    ctx.lineTo(ts.x2, ts.y2);
    ctx.lineTo(midX - nx * halfW, midY - ny * halfW);
    ctx.closePath();
    ctx.fill();

    // 3. 端点星芒闪光
    if (t > 0.35) {
      drawGlowStamp(ctx, ts.x2, ts.y2, 22 * t, 'rgba(255, 250, 220, 0.85)', ts.color, t);
    }
    ctx.restore();
  }
}

/**
 * 绘制带彗星尾焰与星芒高光的我方/敌方弹幕 + 多形态物理粒子系统
 */
export function drawEnhancedProjectilesAndParticles(
  ctx: CanvasRenderingContext2D,
  world: GameWorld
): void {
  // 1. 我方弹幕：带速度彗星尾焰 + 发光柔晕 + 白热核心
  for (const p of world.projectiles) {
    const spd = Math.hypot(p.vx, p.vy) || 1;
    const ux = p.vx / spd;
    const uy = p.vy / spd;
    const tailLen = Math.min(34, Math.max(14, spd * 0.065));

    ctx.save();
    // 彗星拖尾三角
    const nx = -uy;
    const ny = ux;
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(p.x + nx * p.radius * 0.82, p.y + ny * p.radius * 0.82);
    ctx.lineTo(p.x - ux * tailLen, p.y - uy * tailLen);
    ctx.lineTo(p.x - nx * p.radius * 0.82, p.y - ny * p.radius * 0.82);
    ctx.closePath();
    ctx.fill();

    // 柔光晕
    drawGlowStamp(ctx, p.x, p.y, p.radius * 2.4, p.color, undefined, 0.52);

    // 晶体主核
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    // 亮白热芯
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(p.x + ux * 1.4, p.y + uy * 1.4, p.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. 多形态高质感粒子（spark / shard / star / ember / ring / pixel）
  ctx.save();
  for (const pt of world.particles) {
    const t = Math.max(0, Math.min(1, pt.life / Math.max(0.01, pt.maxLife)));
    const shape = pt.shape ?? 'pixel';
    ctx.globalAlpha = t;

    if (shape === 'spark') {
      // 速度拉伸锐利火花束
      const spd = Math.hypot(pt.vx, pt.vy);
      const ang = Math.atan2(pt.vy, pt.vx);
      const len = Math.max(pt.size * 1.6, Math.min(26, spd * 0.055 + pt.size));
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(len * 0.65, 0);
      ctx.lineTo(-len * 0.2, pt.size * 0.42);
      ctx.lineTo(-len * 0.75, 0);
      ctx.lineTo(-len * 0.2, -pt.size * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pt.coreColor ?? '#fffdf5';
      ctx.fillRect(-len * 0.1, -pt.size * 0.16, len * 0.55, pt.size * 0.32);
      ctx.restore();
    } else if (shape === 'shard') {
      // 旋转冰晶/金属碎棱（带亮色高光折面）
      const s = pt.size * (0.45 + t * 0.65);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot ?? 0);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.15);
      ctx.lineTo(s * 0.72, 0);
      ctx.lineTo(0, s * 0.95);
      ctx.lineTo(-s * 0.62, 0.1 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pt.coreColor ?? 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.05);
      ctx.lineTo(s * 0.42, -s * 0.08);
      ctx.lineTo(0, s * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (shape === 'star') {
      // 四角十字星芒
      const s = pt.size * (0.5 + t * 0.85);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot ?? 0);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.5);
      ctx.lineTo(s * 0.32, -s * 0.32);
      ctx.lineTo(s * 1.5, 0);
      ctx.lineTo(s * 0.32, s * 0.32);
      ctx.lineTo(0, s * 1.5);
      ctx.lineTo(-s * 0.32, s * 0.32);
      ctx.lineTo(-s * 1.5, 0);
      ctx.lineTo(-s * 0.32, -s * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (shape === 'ember') {
      // 飘升余烬亮珠（轻量双圆柔光替代每粒子 drawGlowStamp，降低 5× 绘制状态开销）
      const r = Math.max(1.2, pt.size * 0.55 * (0.4 + t * 0.6));
      ctx.globalAlpha = t * 0.28;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = t;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'ring') {
      const r = pt.size * (1.2 + (1 - t) * 2.2);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1, 2.5 * t);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // 默认像素方块升级为带微旋转的菱形/软角像素块，告别死板正方！
      const s = pt.size * (0.45 + t * 0.55);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - s * 0.5, pt.y - s * 0.5, s, s);
      if (s >= 3.6) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(pt.x - s * 0.3, pt.y - s * 0.3, s * 0.4, s * 0.4);
      }
    }
  }
  ctx.restore();
}

/**
 * 绘制带清晰拖尾与晶棱反光的敌方冰锥弹幕（支持 Boss 博弈可弹反金色核心球！）
 */
export function drawEnhancedEnemyProjectiles(ctx: CanvasRenderingContext2D, world: GameWorld): void {
  const timeSec = performance.now() * 0.001;
  for (const ep of world.enemyProjectiles) {
    const ang = Math.atan2(ep.vy, ep.vx);
    ctx.save();
    ctx.translate(ep.x, ep.y);

    // v6.0 Boss 可弹反核心球 / 回旋霜镰 / 霜火灯笼球：优先渲染 Nano Banana 高精度俯视旋转技能精灵！
    if (ep.deflectable || ep.reflected) {
      const r = ep.radius;
      const isRef = Boolean(ep.reflected);
      drawGlowStamp(
        ctx,
        0,
        0,
        r * 2.8,
        isRef ? 'rgba(255, 214, 102, 0.88)' : 'rgba(255, 196, 72, 0.72)',
        isRef ? 'rgba(255, 93, 143, 0.36)' : 'rgba(114, 239, 221, 0.26)'
      );
      const isScythe = ep.visualKind === 'scythe';
      const spr = isScythe ? sprites.vfxFrostScythe : sprites.vfxDeflectOrb;
      if (spr && spr.complete && spr.naturalWidth > 0) {
        ctx.save();
        ctx.rotate(timeSec * (isScythe ? 15 : isRef ? 11 : 5.5));
        const sz = isScythe ? r * 2.85 : r * 2.65;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        ctx.fillStyle = isRef ? '#ff5d8f' : ep.color;
        ctx.strokeStyle = '#fff8e7';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 醒目旋转弹反靶环，一眼分辨可拍回核心！
      ctx.save();
      ctx.rotate(-timeSec * (isRef ? 10 : 5.5));
      ctx.strokeStyle = isRef ? '#ff5d8f' : '#ffd166';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, 0, Math.PI * 1.45);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
      continue;
    }

    if (ep.visualKind === 'prism') {
      drawGlowStamp(ctx, 0, 0, ep.radius * 2.5, 'rgba(114, 239, 221, 0.72)');
      ctx.rotate(timeSec * 6);
      ctx.fillStyle = '#72efdd';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -ep.radius);
      ctx.lineTo(ep.radius, 0);
      ctx.lineTo(0, ep.radius);
      ctx.lineTo(-ep.radius, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      continue;
    }

    ctx.rotate(ang);

    // 寒雾拖尾
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = ep.color;
    ctx.beginPath();
    ctx.moveTo(0, -ep.radius * 0.52);
    ctx.lineTo(-ep.radius * 3.1, 0);
    ctx.lineTo(0, ep.radius * 0.52);
    ctx.closePath();
    ctx.fill();

    // 主冰锥体（Boss 弹幕带深蓝紫边与亮白核，辨识度极高）
    ctx.globalAlpha = 1;
    ctx.fillStyle = ep.fromBoss ? '#48cae4' : '#00b4d8';
    ctx.strokeStyle = ep.fromBoss ? '#fff3b0' : '#ffffff';
    ctx.lineWidth = ep.fromBoss ? 2.1 : 1.7;
    ctx.beginPath();
    ctx.moveTo(ep.radius + 6, 0);
    ctx.lineTo(-ep.radius * 0.85, -ep.radius * 0.68);
    ctx.lineTo(-ep.radius * 0.28, 0);
    ctx.lineTo(-ep.radius * 0.85, ep.radius * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 中心高光脊线
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ep.radius + 2, 0);
    ctx.lineTo(-ep.radius * 0.2, -ep.radius * 0.22);
    ctx.lineTo(-ep.radius * 0.2, ep.radius * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

interface PopupBitmapEntry {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  anchorY: number;
}

const popupBitmapCache = new Map<string, PopupBitmapEntry>();
const MAX_POPUP_BITMAPS = 64;
let popupMeasureCtx: CanvasRenderingContext2D | null = null;

function getPopupMeasureCtx(): CanvasRenderingContext2D | null {
  if (popupMeasureCtx) return popupMeasureCtx;
  if (typeof document === 'undefined') return null;
  const mc = document.createElement('canvas');
  mc.width = 1;
  mc.height = 1;
  popupMeasureCtx = mc.getContext('2d');
  return popupMeasureCtx;
}

function getPopupBitmap(
  label: string,
  subLabel: string | undefined,
  color: string
): PopupBitmapEntry | null {
  if (typeof document === 'undefined') return null;
  const key = `${label}|${subLabel ?? ''}|${color}`;
  const hit = popupBitmapCache.get(key);
  if (hit) return hit;

  const mctx = getPopupMeasureCtx();
  if (!mctx) return null;

  // 复用被淘汰的离屏 <canvas>，将整局 GPU 纹理分配总量永久封顶在 MAX_POPUP_BITMAPS（杜绝长局 GPU 表面暴涨闪退！）
  let recycledCanvas: HTMLCanvasElement | null = null;
  if (popupBitmapCache.size >= MAX_POPUP_BITMAPS) {
    const oldest = popupBitmapCache.keys().next().value;
    if (oldest !== undefined) {
      recycledCanvas = popupBitmapCache.get(oldest)?.canvas ?? null;
      popupBitmapCache.delete(oldest);
    }
  }

  const isNumericCallout = /^[+\-\d,.!×★\s]+$/.test(label);
  const mainFont = isNumericCallout
    ? '900 20px "Trebuchet MS", "Microsoft YaHei", sans-serif'
    : '900 15.5px "Microsoft YaHei", sans-serif';
  const subFont = 'bold 11px "Microsoft YaHei", sans-serif';
  mctx.font = mainFont;
  const mainW = mctx.measureText(label).width;
  let subW = 0;
  if (subLabel) {
    mctx.font = subFont;
    subW = mctx.measureText(subLabel).width;
  }

  const padX = 12;
  const w = Math.min(460, Math.ceil(Math.max(mainW, subW) + padX * 2));
  const h = subLabel ? 48 : 30;
  const anchorY = isNumericCallout ? 22 : 19;

  const c = recycledCanvas ?? document.createElement('canvas');
  c.width = w;
  c.height = h;

  const g = c.getContext('2d');
  if (!g) return null;
  g.clearRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';

  g.font = mainFont;
  g.lineWidth = isNumericCallout ? 4.4 : 3.6;
  g.strokeStyle = '#2a120b';
  g.strokeText(label, w * 0.5, anchorY);
  g.fillStyle = color;
  g.fillText(label, w * 0.5, anchorY);

  if (subLabel) {
    g.font = subFont;
    g.lineWidth = 3.0;
    g.strokeStyle = '#2a120b';
    g.strokeText(subLabel, w * 0.5, anchorY + 16);
    g.fillStyle = '#fff8e7';
    g.fillText(subLabel, w * 0.5, anchorY + 16);
  }

  const entry: PopupBitmapEntry = { canvas: c, w, h, anchorY };
  popupBitmapCache.set(key, entry);
  return entry;
}

/**
 * 绘制带弹性 Pop-in 缓动的 Balatro 风格跳字（Spec 017 离屏位图缓存：告别每帧旋转 CJK 矢量粗描边卡顿！）
 */
export function drawJuicyPopups(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  const penActive = world.hasSenseActive('pen');
  for (const pop of world.popups) {
    const label = maskTextWithLovePreserved(pop.label, penActive);
    const subLabel = pop.subLabel ? maskTextWithLovePreserved(pop.subLabel, penActive) : undefined;
    const elapsed = Math.max(0, pop.maxLife - pop.life);
    let bounce = 1;
    if (elapsed < 0.08) {
      bounce = 0.55 + (elapsed / 0.08) * 0.77;
    } else if (elapsed < 0.17) {
      bounce = 1.32 - ((elapsed - 0.08) / 0.09) * 0.32;
    }
    const finalScale = pop.scale * bounce;
    const alpha = Math.min(1, (pop.life / Math.max(0.01, pop.maxLife)) * 1.6);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pop.x, pop.y);
    ctx.rotate(Math.sin(timeSec * 15 + pop.x * 0.1) * (pop.scale >= 1.25 ? 0.045 : 0.025));
    ctx.scale(finalScale, finalScale);

    if (pop.scale >= 1.24) {
      drawGlowStamp(ctx, 0, -4, 46, 'rgba(255, 209, 102, 0.36)', undefined, alpha);
    }

    const bmp = getPopupBitmap(label, subLabel, pop.color);
    if (bmp) {
      ctx.drawImage(bmp.canvas, -bmp.w * 0.5, -bmp.anchorY, bmp.w, bmp.h);
    } else {
      ctx.font = '900 22px "Trebuchet MS", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = pop.color;
      ctx.fillText(label, 0, 0);
    }
    ctx.restore();
  }
}

export function getPopupBitmapCacheSize(): number {
  return popupBitmapCache.size;
}

/**
 * 极轻屏幕冲击边缘高光脉冲（零 ctx.filter，仅在大爆发/破甲/受击瞬间轻闪四周 0.16s）
 */
export function drawImpactScreenFlash(ctx: CanvasRenderingContext2D, world: GameWorld): void {
  if (world.impactFlashTimer <= 0.005) return;
  const t = Math.max(0, Math.min(1, world.impactFlashTimer / 0.18));
  ctx.save();
  ctx.globalAlpha = t * 0.24;
  ctx.strokeStyle = world.impactFlashColor;
  ctx.lineWidth = 26 * t + 6;
  ctx.strokeRect(0, 0, 1280, 720);
  ctx.restore();
}
