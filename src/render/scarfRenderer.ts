import { COMPANION_MAP } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { dist } from '../math/loopGeometry';
import { Vec2 } from '../types';
import { getPixelIconCanvas } from './pixelIcons';
import { getPlayerSpoolAnchor } from './topDownSprites';

export interface RibbonSample {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  sFromTail: number;
  sFromHead: number;
  halfW: number;
}

interface ScarfPalette {
  outline: string;
  base: string;
  lit: string;
  shade: string;
  groove: string;
  plyHighlight: string;
  plySpec: string;
  iceTint: string;
  shadow: string;
  cuffStripe: string;
  cuffGold: string;
  tasselMain: string;
  tasselLit: string;
  tasselGold: string;
  auraColor: string;
}

const WOOL_PALETTE: ScarfPalette = {
  outline: '#4d121d',
  base: '#cf273c',
  lit: '#f24e62',
  shade: '#961527',
  groove: 'rgba(110, 14, 30, 0.58)',
  plyHighlight: 'rgba(255, 142, 158, 0.86)',
  plySpec: 'rgba(255, 224, 229, 0.72)',
  iceTint: 'rgba(220, 48, 72, 0.14)',
  shadow: 'rgba(34, 46, 86, 0.24)',
  cuffStripe: '#fff1c9',
  cuffGold: '#f4be4f',
  tasselMain: '#d93046',
  tasselLit: '#ff6e82',
  tasselGold: '#ffd573',
  auraColor: 'rgba(255, 118, 138, 0.16)',
};

const FIRE_PALETTE: ScarfPalette = {
  outline: '#5c1808',
  base: '#e34c0e',
  lit: '#ff922b',
  shade: '#a32406',
  groove: 'rgba(130, 24, 6, 0.60)',
  plyHighlight: 'rgba(255, 212, 102, 0.90)',
  plySpec: 'rgba(255, 248, 214, 0.85)',
  iceTint: 'rgba(255, 130, 32, 0.22)',
  shadow: 'rgba(20, 10, 8, 0.34)',
  cuffStripe: '#fff6cc',
  cuffGold: '#ffd166',
  tasselMain: '#f76b1c',
  tasselLit: '#ffc145',
  tasselGold: '#fff3b0',
  auraColor: 'rgba(255, 140, 36, 0.34)',
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/**
 * 从线轴端（head）向尾端精确截取至 maxLen，消除 7.5px 离散截断导致的尾端跳动
 */
function clipPolylineFromHead(raw: Vec2[], maxLen: number): Vec2[] {
  if (raw.length < 2) return raw.slice();
  const rev: Vec2[] = [raw[raw.length - 1]];
  let acc = 0;

  for (let i = raw.length - 2; i >= 0; i--) {
    const prev = rev[rev.length - 1];
    const curr = raw[i];
    const seg = dist(prev, curr);
    if (seg < 0.001) continue;
    if (acc + seg >= maxLen) {
      const remain = Math.max(0, maxLen - acc);
      const t = remain / seg;
      rev.push({
        x: prev.x + (curr.x - prev.x) * t,
        y: prev.y + (curr.y - prev.y) * t,
      });
      break;
    }
    rev.push(curr);
    acc += seg;
  }

  rev.reverse();
  return rev;
}

/**
 * 过滤过近冗余点并执行两轮保端点 Chaikin 切角平滑，消除急弯折角且绝不过冲
 */
function smoothPolyline(pts: Vec2[]): Vec2[] {
  if (pts.length <= 2) return pts.slice();

  const dedup: Vec2[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    if (dist(dedup[dedup.length - 1], pts[i]) >= 2.2) {
      dedup.push(pts[i]);
    }
  }
  const last = pts[pts.length - 1];
  if (dist(dedup[dedup.length - 1], last) < 1.2 && dedup.length >= 2) {
    dedup[dedup.length - 1] = last;
  } else {
    dedup.push(last);
  }
  if (dedup.length <= 2) return dedup;

  let cur = dedup;
  for (let pass = 0; pass < 2; pass++) {
    const next: Vec2[] = [cur[0]];
    for (let i = 0; i < cur.length - 1; i++) {
      const a = cur[i];
      const b = cur[i + 1];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

/**
 * 沿平滑曲线做等弧长重采样，并生成丝滑切线/法线与自然纺锤宽幅曲线
 */
export function buildRibbonSamples(
  rawPts: Vec2[],
  maxLen: number | null,
  step = 3.5,
  baseHalfWidth = 4.9,
  taperEnds = true
): { samples: RibbonSample[]; totalLen: number } {
  const clipped = maxLen !== null ? clipPolylineFromHead(rawPts, maxLen) : rawPts.slice();
  const smooth = smoothPolyline(clipped);
  if (smooth.length < 2) return { samples: [], totalLen: 0 };

  const cum: number[] = [0];
  for (let i = 1; i < smooth.length; i++) {
    cum.push(cum[i - 1] + dist(smooth[i - 1], smooth[i]));
  }
  const totalLen = cum[cum.length - 1];
  if (totalLen < 2) return { samples: [], totalLen };

  const count = Math.max(2, Math.ceil(totalLen / step));
  const resampled: Array<{ x: number; y: number; s: number }> = [];
  let segIdx = 0;

  for (let k = 0; k <= count; k++) {
    const targetS = (k / count) * totalLen;
    while (segIdx < cum.length - 2 && cum[segIdx + 1] < targetS) segIdx++;
    const segStart = cum[segIdx];
    const segEnd = cum[segIdx + 1];
    const t = segEnd > segStart ? (targetS - segStart) / (segEnd - segStart) : 0;
    const p0 = smooth[segIdx];
    const p1 = smooth[segIdx + 1];
    resampled.push({
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
      s: targetS,
    });
  }

  const samples: RibbonSample[] = [];
  const n = resampled.length;
  let lastTx = 1;
  let lastTy = 0;
  for (let i = 0; i < n; i++) {
    const prev = resampled[Math.max(0, i - 1)];
    const next = resampled[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty);
    if (len > 0.001) {
      tx /= len;
      ty /= len;
      lastTx = tx;
      lastTy = ty;
    } else {
      tx = lastTx;
      ty = lastTy;
    }
    const nx = -ty;
    const ny = tx;

    const sFromTail = resampled[i].s;
    const sFromHead = totalLen - sFromTail;
    let halfW = baseHalfWidth;
    if (taperEnds) {
      // 线轴出口自然收细衔接纺锤滚筒
      if (sFromHead < 18) {
        const u = sFromHead / 18;
        halfW = baseHalfWidth * (0.64 + 0.36 * (1 - (1 - u) * (1 - u)));
      }
      // 围巾流苏袖口略微蓬松展开
      if (sFromTail < 22 && totalLen > 34) {
        const u = 1 - sFromTail / 22;
        halfW *= 1 + u * 0.12;
      }
    }

    samples.push({
      x: resampled[i].x,
      y: resampled[i].y,
      tx,
      ty,
      nx,
      ny,
      sFromTail,
      sFromHead,
      halfW,
    });
  }

  return { samples, totalLen };
}

function sampleAtDistanceFromHead(samples: RibbonSample[], sFromHead: number): RibbonSample {
  if (samples.length <= 1) return samples[0];
  const totalLen = samples[samples.length - 1].sFromTail;
  const targetTailS = clamp(totalLen - sFromHead, 0, totalLen);
  const ratio = totalLen > 0 ? targetTailS / totalLen : 0;
  const exactIdx = ratio * (samples.length - 1);
  const i0 = Math.floor(exactIdx);
  const i1 = Math.min(samples.length - 1, i0 + 1);
  const f = exactIdx - i0;
  const a = samples[i0];
  const b = samples[i1];
  const tx = a.tx + (b.tx - a.tx) * f;
  const ty = a.ty + (b.ty - a.ty) * f;
  const tLen = Math.hypot(tx, ty) || 1;
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    tx: tx / tLen,
    ty: ty / tLen,
    nx: -ty / tLen,
    ny: tx / tLen,
    sFromTail: a.sFromTail + (b.sFromTail - a.sFromTail) * f,
    sFromHead: a.sFromHead + (b.sFromHead - a.sFromHead) * f,
    halfW: a.halfW + (b.halfW - a.halfW) * f,
  };
}

/**
 * 沿带状外轮廓构建闭合多边形（左边缘顺行 + 右边缘逆行）
 */
function traceRibbonPolygon(
  ctx: CanvasRenderingContext2D,
  samples: RibbonSample[],
  widthScale = 1,
  offsetY = 0,
  normalBias = 0
): void {
  const n = samples.length;
  if (n < 2) return;

  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p = samples[i];
    const w = p.halfW * widthScale;
    const bx = p.nx * (w + normalBias);
    const by = p.ny * (w + normalBias) + offsetY;
    if (i === 0) ctx.moveTo(p.x + bx, p.y + by);
    else ctx.lineTo(p.x + bx, p.y + by);
  }
  for (let i = n - 1; i >= 0; i--) {
    const p = samples[i];
    const w = p.halfW * widthScale;
    const bx = p.nx * (-w + normalBias);
    const by = p.ny * (-w + normalBias) + offsetY;
    ctx.lineTo(p.x + bx, p.y + by);
  }
  ctx.closePath();
}

/**
 * 暖冬手织红绒围巾 / 立体编织红毛线渲染器
 * - 采用平滑切角丝带 + 冰面锚定编织纹理（静止不蠕动、滑行不频闪）
 * - 带冰面柔影与绯红倒影、3D 柱面明暗、斜向扭绞绒股、暖金织纹尾带、五股自然飘动流苏尾穗与真 3D 环绕金丝护盾
 */
export class ScarfRenderer {
  private lastSpool: Vec2 | null = null;
  private totalFeedDist = 0;

  public drawMainScarfAndPlaques(
    ctx: CanvasRenderingContext2D,
    world: GameWorld,
    timeSec: number,
    isFireLine: boolean
  ): void {
    const spoolAnchor = getPlayerSpoolAnchor(world.player, world.playerVel);

    // 连续记录线轴放线总弧长：让冰面上的毛线扭绞纹路物理锚定在冰面上，彻底告别蠕动与频闪！
    if (world.trail.length <= 2 || !this.lastSpool) {
      this.lastSpool = { x: spoolAnchor.x, y: spoolAnchor.y };
    } else {
      const step = dist(spoolAnchor, this.lastSpool);
      if (step < 70) {
        this.totalFeedDist += step;
      }
      this.lastSpool = { x: spoolAnchor.x, y: spoolAnchor.y };
    }

    if (world.trail.length < 2) return;
    const rawPts = [...world.trail, spoolAnchor];
    const { samples, totalLen } = buildRibbonSamples(
      rawPts,
      world.getMaxScarfLength(),
      3.5,
      4.6,
      true
    );
    if (samples.length < 2) return;

    const palette = isFireLine ? FIRE_PALETTE : WOOL_PALETTE;
    const hasImmunity = world.yarnCutImmunityTimer > 0;
    const hasForester = world.knots.some((k) => k.companionId === 'forester');
    const isDashing = world.dashTimer > 0 || world.chargeDashTimer > 0;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. 冰面柔和倒影与冷蓝接触阴影
    this.drawIceShadowAndAura(ctx, samples, palette, isFireLine, hasImmunity, hasForester, timeSec);

    // 2. 围巾本体：立体丝带轮廓 + 3D 顶部受光绒面 + 底部暗影折边
    this.drawWoolRibbonBody(ctx, samples, palette, isDashing);

    // 3. 物理锚定的手织斜向扭绞毛线股纹路（严格裁切在丝带内部，零锯齿毛边！）
    this.drawAnchoredKnitTexture(ctx, samples, palette, this.totalFeedDist, isFireLine, timeSec);

    // 4. 围巾尾端暖奶油金手织横纹袖带 + 温柔封口光晕 + 5 股曲线飘动毛线流苏
    if (totalLen > 16) {
      this.drawScarfCuffAndTassels(ctx, samples, totalLen, palette, timeSec, isFireLine);
    }

    // 5. 真 3D 缠绕金丝护线（仅在前半周可见，模拟真实螺旋绕过红毛线正反面！）
    if (hasImmunity || hasForester) {
      this.draw3DSpiralProtectionThread(
        ctx,
        samples,
        this.totalFeedDist,
        timeSec,
        hasImmunity ? '#ffe484' : '#a8e07c',
        hasImmunity ? '#fffbe0' : '#e6ffd1'
      );
    }

    // 6. 沿平滑弧长丝滑悬挂的立体暖橡木护符吊牌（告别离散跳格！）
    this.drawCompanionPlaques(ctx, world, samples, totalLen, timeSec);

    ctx.restore();
  }

  /**
   * 终局 P3 破晓全屏 <3 爱心编织：沿用同款暖红金丝手织绒带质感
   */
  public drawWovenHeartRibbon(
    ctx: CanvasRenderingContext2D,
    heartPts: Vec2[],
    progress: number,
    timeSec: number
  ): void {
    const drawCount = Math.max(2, Math.floor(heartPts.length * clamp(progress, 0, 1)));
    const slice = heartPts.slice(0, drawCount);
    if (progress >= 0.98 && heartPts.length > 2) {
      slice.push(heartPts[0]);
    }
    const { samples } = buildRibbonSamples(slice, null, 4.0, 5.4, false);
    if (samples.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 破晓金粉柔光外晕
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.shadowColor = '#ff5d8f';
    ctx.shadowBlur = 26;
    ctx.lineWidth = 17;
    ctx.stroke();
    ctx.shadowBlur = 0;

    this.drawWoolRibbonBody(ctx, samples, WOOL_PALETTE, true);
    this.drawAnchoredKnitTexture(ctx, samples, WOOL_PALETTE, timeSec * 14, false, timeSec);
    this.draw3DSpiralProtectionThread(ctx, samples, timeSec * 24, timeSec, '#ffd166', '#fff8e7');

    // 编织光针星芒尖端
    const tip = samples[samples.length - 1];
    const pulse = 8 + Math.sin(timeSec * 14) * 1.8;
    const glow = ctx.createRadialGradient(tip.x, tip.y, 1, tip.x, tip.y, pulse * 2.4);
    glow.addColorStop(0, '#fffdf5');
    glow.addColorStop(0.45, 'rgba(255, 214, 112, 0.85)');
    glow.addColorStop(1, 'rgba(255, 93, 143, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, pulse * 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawIceShadowAndAura(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    palette: ScarfPalette,
    isFireLine: boolean,
    hasImmunity: boolean,
    hasForester: boolean,
    timeSec: number
  ): void {
    // A. 冰面柔和冷蓝接触阴影（贴地但不僵硬）
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y + 4.5);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(samples[i].x, samples[i].y + 4.5);
    }
    ctx.strokeStyle = palette.shadow;
    ctx.lineWidth = 10.5;
    ctx.stroke();

    // B. 冰面微弱暖红/火光漫反射倒影
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y + 2.2);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(samples[i].x, samples[i].y + 2.2);
    }
    ctx.strokeStyle = palette.iceTint;
    ctx.lineWidth = 14;
    ctx.stroke();

    // C. 状态光晕（日常柔暖粉光 / 暗夜燃烧火光 / 金丝免剪柔晕）
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(samples[i].x, samples[i].y);
    }
    if (hasImmunity || hasForester) {
      ctx.strokeStyle = hasImmunity ? 'rgba(255, 215, 102, 0.28)' : 'rgba(144, 212, 128, 0.24)';
      ctx.lineWidth = 16 + Math.sin(timeSec * 10) * 1.4;
      ctx.stroke();
    } else if (isFireLine) {
      ctx.strokeStyle = palette.auraColor;
      ctx.shadowColor = '#ff7b00';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 15 + Math.sin(timeSec * 12) * 1.4;
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = palette.auraColor;
      ctx.lineWidth = 13.5;
      ctx.stroke();
    }
  }

  private drawWoolRibbonBody(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    palette: ScarfPalette,
    isDashing: boolean
  ): void {
    // 1. 先描外轮廓再填实绒底：确保 1.9px 像素绘风描边干净利落，不吞噬绒带饱和红宽度！
    traceRibbonPolygon(ctx, samples, 1.0, 0, 0);
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 3.8;
    ctx.stroke();
    ctx.fillStyle = palette.base;
    ctx.fill();

    // 2. 裁切在丝带内部绘制立体 3D 圆柱上下明暗，边缘绝不溢出！
    ctx.save();
    traceRibbonPolygon(ctx, samples, 0.98, 0, 0);
    ctx.clip();

    // 底部暖暗红阴影边（向 +Y 偏移，模拟俯视天光自上而下照亮）
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y + 2.5);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(samples[i].x, samples[i].y + 2.5);
    }
    ctx.strokeStyle = palette.shade;
    ctx.lineWidth = 5.4;
    ctx.stroke();

    // 顶部蓬松亮绯红受光脊（向 -Y 偏移，呈现柔和绒毛立体感）
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y - 1.5);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(samples[i].x, samples[i].y - 1.5);
    }
    ctx.strokeStyle = palette.lit;
    ctx.lineWidth = 5.2;
    ctx.stroke();

    // 冲刺时沿围巾脊顶泛起一道丝绸暖金流光
    if (isDashing) {
      ctx.beginPath();
      ctx.moveTo(samples[0].x, samples[0].y - 2.0);
      for (let i = 1; i < samples.length; i++) {
        ctx.lineTo(samples[i].x, samples[i].y - 2.0);
      }
      ctx.strokeStyle = 'rgba(255, 236, 170, 0.55)';
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * 裁切在围巾丝带内部绘制【物理锚定】的手织斜向双股绒线纹理：
   * 每个绒节都包含柔和的弧形股缝暗线 + 饱满的珊瑚粉/金光绒峰高光，
   * 静止时纹丝不动、滑行时如真实毛线从线轴顺滑放出！
   */
  private drawAnchoredKnitTexture(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    palette: ScarfPalette,
    anchorFeedDist: number,
    isFireLine: boolean,
    timeSec: number
  ): void {
    const totalLen = samples[samples.length - 1].sFromTail;
    if (totalLen < 10) return;

    const stitchSpacing = 7.8;
    const minMaterial = anchorFeedDist - totalLen;
    const maxMaterial = anchorFeedDist;
    const firstIdx = Math.ceil(minMaterial / stitchSpacing);
    const lastIdx = Math.floor(maxMaterial / stitchSpacing);

    ctx.save();
    traceRibbonPolygon(ctx, samples, 0.94, 0, 0);
    ctx.clip();

    // 1. 批量绘制柔和扭绞股缝暗沟（弧形斜切，营造双股交错蓬松感）
    ctx.beginPath();
    for (let k = firstIdx; k <= lastIdx; k++) {
      const sFromHead = anchorFeedDist - k * stitchSpacing;
      if (sFromHead < 3 || sFromHead > totalLen - 3) continue;
      const p = sampleAtDistanceFromHead(samples, sFromHead);
      const w = p.halfW * 1.05;
      const slant = 3.0;
      const x1 = p.x - p.nx * w - p.tx * slant;
      const y1 = p.y - p.ny * w - p.ty * slant;
      const x2 = p.x + p.nx * w + p.tx * slant;
      const y2 = p.y + p.ny * w + p.ty * slant;
      const cx = p.x + p.tx * 1.1;
      const cy = p.y + p.ty * 1.1;
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
    }
    ctx.strokeStyle = palette.groove;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 2. 批量绘制每个扭绞绒股受光面的饱满暖粉/暖金绒峰
    ctx.beginPath();
    for (let k = firstIdx; k <= lastIdx; k++) {
      const sFromHead = anchorFeedDist - (k + 0.45) * stitchSpacing;
      if (sFromHead < 4 || sFromHead > totalLen - 4) continue;
      const p = sampleAtDistanceFromHead(samples, sFromHead);
      const w = p.halfW * 0.68;
      const slant = 2.0;
      const x1 = p.x - p.nx * w - p.tx * slant;
      const y1 = p.y - p.ny * w - p.ty * slant - 0.9;
      const x2 = p.x + p.nx * w + p.tx * slant;
      const y2 = p.y + p.ny * w + p.ty * slant - 0.9;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.strokeStyle = palette.plyHighlight;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // 3. 绒脊顶细腻暖白丝绒反光点（每隔一节微亮，暗夜火线时轻盈跳动！）
    ctx.beginPath();
    for (let k = firstIdx; k <= lastIdx; k++) {
      if (!isFireLine && (k & 1) !== 0) continue;
      const sFromHead = anchorFeedDist - (k + 0.48) * stitchSpacing;
      if (sFromHead < 5 || sFromHead > totalLen - 5) continue;
      const p = sampleAtDistanceFromHead(samples, sFromHead);
      const len = isFireLine ? 2.2 + Math.sin(timeSec * 11 + k) * 0.6 : 1.7;
      const ox = p.x - p.tx * 0.2;
      const oy = p.y - 1.5;
      ctx.moveTo(ox - p.nx * len - p.tx * 0.7, oy - p.ny * len - p.ty * 0.7);
      ctx.lineTo(ox + p.nx * len + p.tx * 0.7, oy + p.ny * len + p.ty * 0.7);
    }
    ctx.strokeStyle = palette.plySpec;
    ctx.lineWidth = 1.15;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * 围巾末端暖冬手织奶油金双条纹袖带 + 柔光封口提示 + 五股曲线飘动毛线流苏尾穗
   */
  private drawScarfCuffAndTassels(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    totalLen: number,
    palette: ScarfPalette,
    timeSec: number,
    isFireLine: boolean
  ): void {
    const tailScale = clamp((totalLen - 14) / 24, 0, 1);
    if (tailScale <= 0.05) return;

    const tip = samples[0];
    // 使用尾部前 18px 的平均方向，彻底防止流苏随采样微小摆动抖颤
    const ahead = sampleAtDistanceFromHead(samples, Math.max(0, totalLen - Math.min(18, totalLen * 0.6)));
    const backDx = tip.x - ahead.x;
    const backDy = tip.y - ahead.y;
    const backLen = Math.hypot(backDx, backDy) || 1;
    const bx = backDx / backLen;
    const by = backDy / backLen;
    const bnx = -by;
    const bny = bx;

    // 1. 末端轻微温暖呼吸光晕（一眼辨认封口点，取代丑陋黑边大黄球！）
    const glowR = (10 + Math.sin(timeSec * 5.2) * 1.6) * tailScale;
    const beacon = ctx.createRadialGradient(tip.x, tip.y, 1, tip.x, tip.y, glowR);
    beacon.addColorStop(0, isFireLine ? 'rgba(255, 240, 175, 0.72)' : 'rgba(255, 224, 160, 0.56)');
    beacon.addColorStop(0.55, isFireLine ? 'rgba(255, 145, 45, 0.25)' : 'rgba(255, 105, 130, 0.22)');
    beacon.addColorStop(1, 'rgba(255, 105, 130, 0)');
    ctx.fillStyle = beacon;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // 2. 五股柔和弯曲、带相位延迟随风轻拂的毛线流苏
    const strands = [
      { off: -3.4, spread: -0.34, len: 12.5, col: palette.tasselMain, phase: 0.0 },
      { off: -1.7, spread: -0.16, len: 14.2, col: palette.tasselLit, phase: 0.9 },
      { off: 0.0, spread: 0.0, len: 15.0, col: palette.tasselGold, phase: 1.8 },
      { off: 1.7, spread: 0.16, len: 14.0, col: palette.tasselLit, phase: 2.7 },
      { off: 3.4, spread: 0.34, len: 12.5, col: palette.tasselMain, phase: 3.6 },
    ];
    const baseAng = Math.atan2(by, bx);

    // 先画细暗红背衬描边，保证流苏在浅冰面与暗夜都清晰立体
    for (const st of strands) {
      const sx = tip.x + bnx * st.off * tailScale;
      const sy = tip.y + bny * st.off * tailScale;
      const flutter1 = Math.sin(timeSec * 7.2 + st.phase) * 0.12;
      const flutter2 = Math.sin(timeSec * 7.2 + st.phase - 1.1) * 0.22;
      const a1 = baseAng + st.spread * 0.6 + flutter1;
      const a2 = baseAng + st.spread + flutter2;
      const L = st.len * tailScale;
      const cx = sx + Math.cos(a1) * (L * 0.55);
      const cy = sy + Math.sin(a1) * (L * 0.55);
      const ex = sx + Math.cos(a2) * L;
      const ey = sy + Math.sin(a2) * L;

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.strokeStyle = st.col;
      ctx.lineWidth = 1.75;
      ctx.stroke();
    }

    // 3. 围巾尾端两条精致暖奶油金编织横纹袖带（完美呼应概念图的经典手织冬日围巾！）
    ctx.save();
    traceRibbonPolygon(ctx, samples, 0.96, 0, 0);
    ctx.clip();
    const stripeOffsets = [
      { distFromTail: 5.5, width: 2.6, col: palette.cuffGold },
      { distFromTail: 11.0, width: 2.2, col: palette.cuffStripe },
    ];
    for (const band of stripeOffsets) {
      if (totalLen <= band.distFromTail + 4) continue;
      const p = sampleAtDistanceFromHead(samples, totalLen - band.distFromTail);
      const w = p.halfW * 1.15;
      ctx.beginPath();
      ctx.moveTo(p.x - p.nx * w, p.y - p.ny * w);
      ctx.lineTo(p.x + p.nx * w, p.y + p.ny * w);
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = band.width + 1.4;
      ctx.stroke();

      ctx.strokeStyle = band.col;
      ctx.lineWidth = band.width;
      ctx.stroke();
    }
    ctx.restore();

    // 4. 围巾尾端小巧精致锁边针脚（干净利落收束流苏根部）
    const hemW = tip.halfW * 0.95 * tailScale;
    ctx.beginPath();
    ctx.moveTo(tip.x - bnx * hemW, tip.y - bny * hemW);
    ctx.lineTo(tip.x + bnx * hemW, tip.y + bny * hemW);
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 3.8;
    ctx.stroke();
    ctx.strokeStyle = palette.cuffGold;
    ctx.lineWidth = 1.9;
    ctx.stroke();
  }

  /**
   * 真 3D 螺旋缠绕金丝（仅绘制 cos(theta) > 0 的正面半周，真实环抱红毛线正反两面！）
   */
  private draw3DSpiralProtectionThread(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    anchorFeedDist: number,
    timeSec: number,
    outerColor: string,
    coreColor: string
  ): void {
    const freq = 0.19;
    const animShift = timeSec * 5.2;

    const strokeFrontHelix = (color: string, width: number) => {
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < samples.length; i++) {
        const p = samples[i];
        const theta = (anchorFeedDist - p.sFromHead) * freq - animShift;
        const depth = Math.cos(theta);
        if (depth > -0.08) {
          const offset = Math.sin(theta) * (p.halfW * 0.98);
          const x = p.x + p.nx * offset;
          const y = p.y + p.ny * offset - depth * 0.9;
          if (!drawing) {
            ctx.moveTo(x, y);
            drawing = true;
          } else {
            ctx.lineTo(x, y);
          }
        } else {
          drawing = false;
        }
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };

    strokeFrontHelix(outerColor, 2.6);
    strokeFrontHelix(coreColor, 1.15);
  }

  /**
   * 立体暖橡木黄铜护符吊牌：按平滑弧长精确插值定位，随滑行温柔摇曳
   */
  private drawCompanionPlaques(
    ctx: CanvasRenderingContext2D,
    world: GameWorld,
    samples: RibbonSample[],
    totalLen: number,
    timeSec: number
  ): void {
    const knotCount = world.knots.length;
    if (knotCount === 0 || totalLen < 42) return;

    for (let idx = 0; idx < knotCount; idx++) {
      const knot = world.knots[idx];
      const sFromHead = totalLen * ((idx + 1) / (knotCount + 1.25));
      const p = sampleAtDistanceFromHead(samples, sFromHead);
      const comp = COMPANION_MAP[knot.companionId];
      const bounce = knot.pulseTimer > 0 ? 1 + Math.sin(knot.pulseTimer * 18) * 0.32 : 1;
      const swing = Math.sin(timeSec * 5.6 + idx * 1.4) * 0.13;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(swing);
      ctx.scale(bounce, bounce);

      // 吊牌冰面柔影
      ctx.fillStyle = 'rgba(28, 36, 66, 0.26)';
      drawRoundedRectPath(ctx, -11, 6, 22, 24, 4);
      ctx.fill();

      // 抱住围巾的红金双绕细扣环 + 黄铜挂孔
      ctx.strokeStyle = '#4d121d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.lineTo(4, -3);
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#3e1f14';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 圆角暖橡木雕牌底座
      drawRoundedRectPath(ctx, -12, 3, 24, 25, 4);
      ctx.fillStyle = '#3e1f14';
      ctx.fill();

      drawRoundedRectPath(ctx, -10.5, 4.5, 21, 22, 3);
      ctx.fillStyle = '#c67d3b';
      ctx.fill();

      // 牌顶伙伴色带 + 羊皮纸浅底
      drawRoundedRectPath(ctx, -8.5, 6.5, 17, 18, 2);
      ctx.fillStyle = '#f8e9c8';
      ctx.fill();

      ctx.fillStyle = knot.pulseTimer > 0 ? '#ffd166' : comp.accentColor;
      ctx.fillRect(-10, 4.5, 20, 3);

      // 触发连乘时的柔金发光边框
      if (knot.pulseTimer > 0) {
        drawRoundedRectPath(ctx, -13, 2, 26, 27, 5);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.drawImage(getPixelIconCanvas(comp.icon, 1), -6, 9, 12, 12);

      // 多星级小金点（2星/3星护符在牌底闪烁）
      if (knot.stars > 1) {
        for (let s = 0; s < Math.min(3, knot.stars); s++) {
          const sx = (s - (Math.min(3, knot.stars) - 1) / 2) * 5;
          ctx.fillStyle = '#ffd166';
          ctx.fillRect(sx - 1.5, 22, 3, 2.5);
        }
      }

      ctx.restore();
    }
  }
}
