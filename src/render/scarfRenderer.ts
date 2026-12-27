import { COMPANION_MAP } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { dist } from '../math/loopGeometry';
import { Vec2 } from '../types';
import { sprites } from './assets';
import { perfGovernor } from './perfGuard';
import { getPixelIconCanvas } from './pixelIcons';
import { drawGlowStamp } from './spriteCache';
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
  iceTint: string;
  shadow: string;
  auraColor: string;
}

const WOOL_PALETTE: ScarfPalette = {
  outline: '#48121e',
  base: '#d62a3e',
  lit: '#fc7686',
  shade: '#9c172b',
  iceTint: 'rgba(220, 48, 72, 0.15)',
  shadow: 'rgba(32, 46, 86, 0.24)',
  auraColor: 'rgba(255, 118, 138, 0.14)',
};

const FIRE_PALETTE: ScarfPalette = {
  outline: '#56180a',
  base: '#ec5a12',
  lit: '#ffc652',
  shade: '#a32406',
  iceTint: 'rgba(255, 132, 34, 0.24)',
  shadow: 'rgba(20, 10, 8, 0.34)',
  auraColor: 'rgba(255, 148, 42, 0.30)',
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function positiveMod(v: number, m: number): number {
  return ((v % m) + m) % m;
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
 * 从线轴端（head）向尾端做亚像素精确截取，消除 7.5px 离散裁切导致的尾端跳格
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
 * 过滤过近冗余点并执行单轮保端点 Chaikin 切角平滑（7.5px 采样间距下单轮即足够顺滑，减少 50% 冗余顶点分配）
 */
function smoothPolyline(pts: Vec2[]): Vec2[] {
  if (pts.length <= 2) return pts.slice();

  const dedup: Vec2[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    if (dist(dedup[dedup.length - 1], pts[i]) >= 2.6) {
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

  const next: Vec2[] = [dedup[0]];
  for (let i = 0; i < dedup.length - 1; i++) {
    const a = dedup[i];
    const b = dedup[i + 1];
    next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
    next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
  }
  next.push(dedup[dedup.length - 1]);
  return next;
}

/**
 * 沿平滑曲线等弧长重采样，输出丝滑切线/法线与线轴出口收细曲线
 */
export function buildRibbonSamples(
  rawPts: Vec2[],
  maxLen: number | null,
  step = 3.6,
  baseHalfWidth = 6.8,
  taperHead = true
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

    const sFromTail = resampled[i].s;
    const sFromHead = totalLen - sFromTail;
    let halfW = baseHalfWidth;
    if (taperHead && sFromHead < 16) {
      const u = sFromHead / 16;
      halfW = baseHalfWidth * (0.72 + 0.28 * (1 - (1 - u) * (1 - u)));
    }

    samples.push({
      x: resampled[i].x,
      y: resampled[i].y,
      tx,
      ty,
      nx: -ty,
      ny: tx,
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
 * 16-bit 像素绘风手织红毛线围巾渲染器
 * - 使用无缝编织像素贴图（scarf_tile.png / scarf_tail.png 及暗夜烈焰版）沿平滑曲线切片贴合
 * - 纹理坐标物理锚定在冰面上（静止不蠕动、裁尾不频闪），并带柔影、冰面倒影、真 3D 螺旋金丝与平滑弧长木雕吊牌
 * - 全程零 ctx.shadowBlur，保证 60FPS 丝滑性能
 */
export class ScarfRenderer {
  private lastSpool: Vec2 | null = null;
  private totalFeedDist = 0;
  private cachedSamplesKey = '';
  private cachedSamples: RibbonSample[] = [];
  private cachedTotalLen = 0;

  public drawMainScarfAndPlaques(
    ctx: CanvasRenderingContext2D,
    world: GameWorld,
    timeSec: number,
    isFireLine: boolean
  ): void {
    const spoolAnchor = getPlayerSpoolAnchor(world.player, world.playerVel);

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
    const maxLen = world.getMaxScarfLength();
    const t0 = world.trail[0];
    const tLast = world.trail[world.trail.length - 1];
    const key = `${world.trail.length}|${maxLen}|${t0.x.toFixed(1)},${t0.y.toFixed(1)}|${tLast.x.toFixed(1)},${tLast.y.toFixed(1)}|${spoolAnchor.x.toFixed(1)},${spoolAnchor.y.toFixed(1)}`;
    const ribbonHalfH = 6.9; // 13.8px 逻辑高度（对应 28px 2x 像素贴图，清晰又不过宽）
    let samples: RibbonSample[];
    let totalLen: number;
    if (key === this.cachedSamplesKey && this.cachedSamples.length >= 2) {
      samples = this.cachedSamples;
      totalLen = this.cachedTotalLen;
    } else {
      const rawPts = [...world.trail, spoolAnchor];
      const stepPx = perfGovernor.liteVfx ? 14.5 : 11.0;
      const built = buildRibbonSamples(rawPts, maxLen, stepPx, ribbonHalfH, true);
      samples = built.samples;
      totalLen = built.totalLen;
      this.cachedSamplesKey = key;
      this.cachedSamples = samples;
      this.cachedTotalLen = totalLen;
    }
    if (samples.length < 2) return;

    const palette = isFireLine ? FIRE_PALETTE : WOOL_PALETTE;
    const tileImg = isFireLine
      ? sprites.scarfTileFire ?? sprites.scarfTile
      : sprites.scarfTile;
    const tailImg = isFireLine
      ? sprites.scarfTailFire ?? sprites.scarfTail
      : sprites.scarfTail;

    const hasImmunity = world.yarnCutImmunityTimer > 0;
    const hasForester = world.knots.some((k) => k.companionId === 'forester');
    const isDashing = world.dashTimer > 0 || world.chargeDashTimer > 0;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. 冰面柔和冷蓝投影 + 暖红/火光冰面倒影 + 状态柔晕
    this.drawIceShadowAndAura(
      ctx,
      samples,
      palette,
      isFireLine,
      hasImmunity,
      hasForester,
      isDashing,
      timeSec
    );

    // 2. 沿平滑曲线切片贴合 16-bit 手织毛线贴图（若贴图未就绪则平滑降级到矢量绒带）
    if (tileImg && tileImg.complete && tileImg.naturalWidth > 0) {
      this.drawTexturedWoolRibbon(
        ctx,
        samples,
        tileImg,
        this.totalFeedDist,
        ribbonHalfH * 2,
        totalLen > 16 ? 2.5 : 0
      );
    } else {
      this.drawFallbackVectorRibbon(ctx, samples, palette);
    }

    // 3. 尾端暖金条纹袖带 + 轻拂毛线流苏尾穗 + 柔光封口提示
    if (totalLen > 14) {
      this.drawTailSpriteAndBeacon(
        ctx,
        samples,
        totalLen,
        tailImg,
        ribbonHalfH * 2,
        timeSec,
        isFireLine
      );
    }

    // 4. 5 秒免剪金丝 / 守林人护线：真 3D 前半周螺旋金丝缠绕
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

    // 5. 沿平滑弧长丝滑悬挂的立体暖橡木护符吊牌
    this.drawCompanionPlaques(ctx, world, samples, totalLen, timeSec);

    ctx.restore();
  }

  /**
   * 终局 P3 全屏 <3 破晓爱心编织：沿用同款 16-bit 手织毛线贴图 + 螺旋金丝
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
    const ribbonHalfH = 7.6;
    const { samples } = buildRibbonSamples(slice, null, 7.0, ribbonHalfH, false);
    if (samples.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 破晓双层暖金粉外晕（无 shadowBlur，极速渲染）
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
    ctx.strokeStyle = 'rgba(255, 110, 145, 0.24)';
    ctx.lineWidth = 24;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 214, 112, 0.36)';
    ctx.lineWidth = 17;
    ctx.stroke();

    const tileImg = sprites.scarfTile;
    if (tileImg && tileImg.complete && tileImg.naturalWidth > 0) {
      this.drawTexturedWoolRibbon(ctx, samples, tileImg, timeSec * 16, ribbonHalfH * 2, 0);
    } else {
      this.drawFallbackVectorRibbon(ctx, samples, WOOL_PALETTE);
    }
    this.draw3DSpiralProtectionThread(ctx, samples, timeSec * 24, timeSec, '#ffd166', '#fff8e7');

    // 编织光针星芒尖端（复用预渲染柔光贴图）
    const tip = samples[samples.length - 1];
    const pulse = 9 + Math.sin(timeSec * 14) * 1.8;
    drawGlowStamp(ctx, tip.x, tip.y, pulse * 2.5, '#fffdf5', 'rgba(255, 214, 112, 0.85)');

    ctx.restore();
  }

  private drawIceShadowAndAura(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    palette: ScarfPalette,
    isFireLine: boolean,
    hasImmunity: boolean,
    hasForester: boolean,
    isDashing: boolean,
    timeSec: number
  ): void {
    // 1. 冰面贴地冷蓝柔影
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y + 4.4);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(samples[i].x, samples[i].y + 4.4);
    }
    ctx.strokeStyle = palette.shadow;
    ctx.lineWidth = 11.5;
    ctx.stroke();

    // 2. 冰面微弱红绒/烈焰漫反射倒影
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y + 2.0);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(samples[i].x, samples[i].y + 2.0);
    }
    ctx.strokeStyle = palette.iceTint;
    ctx.lineWidth = 15.5;
    ctx.stroke();

    // 3. 状态外晕（免剪金晕 / 暗夜火晕 / 冲刺流光 / 柔和暖粉光边）
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) {
      ctx.lineTo(samples[i].x, samples[i].y);
    }
    if (hasImmunity || hasForester) {
      ctx.strokeStyle = hasImmunity ? 'rgba(255, 214, 102, 0.28)' : 'rgba(144, 212, 128, 0.24)';
      ctx.lineWidth = 18 + Math.sin(timeSec * 10) * 1.4;
      ctx.stroke();
    } else if (isFireLine) {
      ctx.strokeStyle = 'rgba(255, 118, 28, 0.22)';
      ctx.lineWidth = 22 + Math.sin(timeSec * 12) * 1.8;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 212, 102, 0.24)';
      ctx.lineWidth = 15.5;
      ctx.stroke();
    } else if (isDashing) {
      ctx.strokeStyle = 'rgba(255, 224, 140, 0.34)';
      ctx.lineWidth = 16.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = palette.auraColor;
      ctx.lineWidth = 15.5;
      ctx.stroke();
    }
  }

  /**
   * 沿 Chaikin 平滑采样段将无缝编织像素贴图切片旋转贴合，
   * U 坐标按 (anchorFeedDist - sFromHead) 物理锚定在冰面上，丝滑无裂缝！
   */
  private drawTexturedWoolRibbon(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    tileImg: HTMLImageElement,
    anchorFeedDist: number,
    ribbonHeight: number,
    skipFromTailPx: number
  ): void {
    const imgW = tileImg.naturalWidth;
    const imgH = tileImg.naturalHeight;
    if (imgW <= 0 || imgH <= 0) return;

    // 严格保持 1:1 像素纵横比，杜绝拉伸变形！
    const scale = ribbonHeight / imgH;
    const tileWorldLen = imgW * scale;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    const baseTx = ctx.getTransform();

    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      if (b.sFromTail < skipFromTailPx) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 0.25) continue;

      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;
      const cos = dx / segLen;
      const sin = dy / segLen;
      const halfH = (a.halfW + b.halfW) * 0.5;

      // 物理锚定在冰面上的纹理横坐标
      const uWorld = positiveMod(anchorFeedDist - a.sFromHead, tileWorldLen);
      const sx = (uWorld / tileWorldLen) * imgW;
      const sw = Math.max(1.5, (segLen / tileWorldLen) * imgW);

      // 两侧微扩 1.15px 消除急弯外侧的亚像素接缝
      const overlap = 1.15;
      const drawW = segLen + overlap * 2;
      const drawH = halfH * 2;

      // 直接写入复合变换矩阵，避免每帧数百次 ctx.save()/ctx.restore() 状态栈拷贝！
      ctx.setTransform(
        baseTx.a * cos + baseTx.c * sin,
        baseTx.b * cos + baseTx.d * sin,
        baseTx.c * cos - baseTx.a * sin,
        baseTx.d * cos - baseTx.b * sin,
        baseTx.a * midX + baseTx.c * midY + baseTx.e,
        baseTx.b * midX + baseTx.d * midY + baseTx.f
      );

      if (sx + sw <= imgW) {
        ctx.drawImage(tileImg, sx, 0, sw, imgH, -drawW * 0.5, -halfH, drawW, drawH);
      } else {
        const part1Src = imgW - sx;
        const part2Src = sw - part1Src;
        const splitRatio = part1Src / sw;
        const part1Dst = drawW * splitRatio;
        const part2Dst = drawW - part1Dst;
        if (part1Src > 0.2) {
          ctx.drawImage(
            tileImg,
            sx,
            0,
            part1Src,
            imgH,
            -drawW * 0.5,
            -halfH,
            part1Dst + 0.5,
            drawH
          );
        }
        if (part2Src > 0.2) {
          ctx.drawImage(
            tileImg,
            0,
            0,
            part2Src,
            imgH,
            -drawW * 0.5 + part1Dst,
            -halfH,
            part2Dst + 0.5,
            drawH
          );
        }
      }
    }

    ctx.restore();
  }

  private drawFallbackVectorRibbon(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    palette: ScarfPalette
  ): void {
    ctx.beginPath();
    ctx.moveTo(samples[0].x, samples[0].y);
    for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 11.5;
    ctx.stroke();
    ctx.strokeStyle = palette.base;
    ctx.lineWidth = 8.2;
    ctx.stroke();
    ctx.strokeStyle = palette.lit;
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }

  /**
   * 围巾末端 16-bit 奶油金条纹袖带 + 轻拂五股流苏贴图（以袖带接缝为轴轻柔随风摇曳）
   */
  private drawTailSpriteAndBeacon(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    totalLen: number,
    tailImg: HTMLImageElement | null,
    ribbonHeight: number,
    timeSec: number,
    isFireLine: boolean
  ): void {
    const tailScale = clamp((totalLen - 14) / 26, 0, 1);
    if (tailScale <= 0.05) return;

    const tip = samples[0];
    // 取尾端前 18px 的平均方向，防止流苏随采样微颤
    const ahead = sampleAtDistanceFromHead(
      samples,
      Math.max(0, totalLen - Math.min(18, totalLen * 0.6))
    );
    const forwardAng = Math.atan2(ahead.y - tip.y, ahead.x - tip.x);

    // 1. 尾端柔和呼吸光晕（一眼辨认封口端，使用缓存贴图零渐变分配）
    const glowR = (12 + Math.sin(timeSec * 5.0) * 1.8) * tailScale;
    drawGlowStamp(
      ctx,
      tip.x,
      tip.y,
      glowR,
      isFireLine ? 'rgba(255, 240, 175, 0.68)' : 'rgba(255, 226, 168, 0.54)',
      isFireLine ? 'rgba(255, 145, 45, 0.24)' : 'rgba(255, 108, 134, 0.20)'
    );

    if (tailImg && tailImg.complete && tailImg.naturalWidth > 0) {
      // scarf_tail.png = 96x44 (2x 像素贴图):
      // x=0..40 为流苏, x=40..58 为奶油金条纹袖带, x=58..96 为红绒衔接段
      // 截取 x=0..68 避免急弯时刚性过长，并以 x=59 为轴心精准压合在尾端 tip 上！
      const srcW = Math.min(68, tailImg.naturalWidth);
      const srcH = tailImg.naturalHeight;
      const pivotSrcX = 58;
      const scale = (ribbonHeight / 28) * tailScale;
      const dstW = srcW * scale;
      const dstH = srcH * scale;
      const pivotDstX = pivotSrcX * scale;
      const sway = Math.sin(timeSec * 5.4) * 0.085;

      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(forwardAng + sway);
      ctx.drawImage(tailImg, 0, 0, srcW, srcH, -pivotDstX, -dstH * 0.5, dstW, dstH);
      ctx.restore();
    }
  }

  /**
   * 真 3D 螺旋缠绕金丝（仅绘制 cos(theta) > 0 的正面半周，真实环抱毛线正反面！）
   */
  private draw3DSpiralProtectionThread(
    ctx: CanvasRenderingContext2D,
    samples: RibbonSample[],
    anchorFeedDist: number,
    timeSec: number,
    outerColor: string,
    coreColor: string
  ): void {
    const freq = 0.18;
    const animShift = timeSec * 5.0;

    const strokeFrontHelix = (color: string, width: number) => {
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < samples.length; i++) {
        const p = samples[i];
        const theta = (anchorFeedDist - p.sFromHead) * freq - animShift;
        const depth = Math.cos(theta);
        if (depth > -0.06) {
          const offset = Math.sin(theta) * (p.halfW * 0.88);
          const x = p.x + p.nx * offset;
          const y = p.y + p.ny * offset - depth * 0.8;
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

    strokeFrontHelix(outerColor, 2.7);
    strokeFrontHelix(coreColor, 1.2);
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

      // 抱住围巾的金线扣环 + 黄铜挂孔
      ctx.strokeStyle = '#48121e';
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

      // 羊皮纸浅底 + 伙伴色带
      drawRoundedRectPath(ctx, -8.5, 6.5, 17, 18, 2);
      ctx.fillStyle = '#f8e9c8';
      ctx.fill();

      ctx.fillStyle = knot.pulseTimer > 0 ? '#ffd166' : comp.accentColor;
      ctx.fillRect(-10, 4.5, 20, 3);

      if (knot.pulseTimer > 0) {
        drawRoundedRectPath(ctx, -13, 2, 26, 27, 5);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.drawImage(getPixelIconCanvas(comp.icon, 1), -6, 9, 12, 12);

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
