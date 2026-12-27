/**
 * 高性能离屏精灵着色与柔光贴图缓存（Spec 011 / Spec 017 深度优化）
 * - 彻底消除渲染主循环中的 `ctx.filter` 切换。
 * - 关键修复：仅在单一临时 `scratchCanvas`（CPU `willReadFrequently: true`）上做一次性像素变换，
 *   随即拷贝到普通 GPU 加速离屏 `<canvas>` 缓存返回，彻底根治每帧 `drawImage` 触发 CPU→GPU 纹理同步上传造成的严重掉帧！
 * - 预渲染通用径向柔光贴图（扩容至 160 防缓存抖动）、暗夜挖光贴图、冰窟印章及 1/4 分辨率全屏覆层，消除全部每帧全屏 `createRadialGradient`。
 */

export type SpriteTintMode = 'none' | 'flash' | 'grayscale' | 'frozen' | 'ash';

const tintedSpriteCache = new WeakMap<
  HTMLImageElement,
  Partial<Record<Exclude<SpriteTintMode, 'none'>, HTMLCanvasElement>>
>();

const glowStampCache = new Map<string, HTMLCanvasElement>();
const MAX_GLOW_STAMPS = 160;

let eraseLightStamp: HTMLCanvasElement | null = null;
let thinIceHoleStamp: HTMLCanvasElement | null = null;
let cpuScratchCanvas: HTMLCanvasElement | null = null;
let cpuScratchCtx: CanvasRenderingContext2D | null = null;

export type ScreenOverlayKind =
  | 'frost_tunnel'
  | 'heartbeat'
  | 'north_aurora'
  | 'blizzard_cold'
  | 'blizzard_warm'
  | 'p2_frost'
  | 'ceremony_vig';

const vignetteCache = new Map<ScreenOverlayKind, HTMLCanvasElement>();

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function getCpuScratch(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  if (!cpuScratchCanvas) {
    cpuScratchCanvas = document.createElement('canvas');
    cpuScratchCtx = cpuScratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!cpuScratchCtx) return null;
  if (cpuScratchCanvas.width < w) cpuScratchCanvas.width = w;
  if (cpuScratchCanvas.height < h) cpuScratchCanvas.height = h;
  return { canvas: cpuScratchCanvas, ctx: cpuScratchCtx };
}

/**
 * 惰性生成并缓存 GPU 加速离屏着色精灵（Spec 022 深度提速）：
 * - 'flash' / 'frozen' / 'ash' 100% 走 GPU `source-atop` 合成，零 `getImageData`、零 CPU 像素循环、零战斗首击卡顿！
 * - 仅 'grayscale' 使用单一共享 CPU 临时画布做一次灰度转换，随即拷入 GPU 加速画布永久缓存。
 */
export function getTintedSprite(
  img: HTMLImageElement,
  mode: SpriteTintMode
): HTMLImageElement | HTMLCanvasElement {
  if (mode === 'none' || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return img;
  }
  if (typeof document === 'undefined') return img;

  let bucket = tintedSpriteCache.get(img);
  if (!bucket) {
    bucket = {};
    tintedSpriteCache.set(img, bucket);
  }
  const hit = bucket[mode];
  if (hit) return hit;

  const w = img.naturalWidth;
  const h = img.naturalHeight;

  // 1. 高频战斗着色（受击亮白 / 冰封 / 灰烬）：纯 GPU source-atop 合成，彻底零 CPU 回传！
  if (mode === 'flash' || mode === 'frozen' || mode === 'ash') {
    const gpuCanvas = document.createElement('canvas');
    gpuCanvas.width = w;
    gpuCanvas.height = h;
    const gctx = gpuCanvas.getContext('2d');
    if (!gctx) return img;
    gctx.drawImage(img, 0, 0, w, h);
    gctx.globalCompositeOperation = 'source-atop';
    if (mode === 'flash') {
      gctx.fillStyle = 'rgba(255, 250, 236, 0.72)';
    } else if (mode === 'frozen') {
      gctx.fillStyle = 'rgba(130, 224, 255, 0.56)';
    } else {
      gctx.fillStyle = 'rgba(56, 52, 50, 0.68)';
    }
    gctx.fillRect(0, 0, w, h);
    gctx.globalCompositeOperation = 'source-over';
    bucket[mode] = gpuCanvas;
    return gpuCanvas;
  }

  // 2. 低频素描灰度：仅在共享 CPU 临时画布做一次性像素亮度变换后立刻拷贝至 GPU 画布
  const scratch = getCpuScratch(w, h);
  if (!scratch) return img;

  const sctx = scratch.ctx;
  sctx.clearRect(0, 0, w, h);
  sctx.drawImage(img, 0, 0, w, h);

  try {
    const imgData = sctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const c = (lum - 128) * 1.07 + 128;
      d[i] = clampByte(c * 1.04 + 4);
      d[i + 1] = clampByte(c * 0.99 + 2);
      d[i + 2] = clampByte(c * 0.9);
    }
    sctx.putImageData(imgData, 0, 0);
  } catch {
    return img;
  }

  // 拷贝至默认 GPU 加速离屏画布（严禁传 willReadFrequently: true！）
  const gpuCanvas = document.createElement('canvas');
  gpuCanvas.width = w;
  gpuCanvas.height = h;
  const gctx = gpuCanvas.getContext('2d');
  if (!gctx) return img;
  gctx.drawImage(scratch.canvas, 0, 0, w, h, 0, 0, w, h);

  bucket[mode] = gpuCanvas;
  return gpuCanvas;
}

export function getGlowStampCacheSize(): number {
  return glowStampCache.size;
}

/**
 * 获取或创建 64×64 径向柔光缓存贴图，避免在战斗循环内反复分配 CanvasGradient
 */
export function drawGlowStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  innerColor: string,
  midColor?: string,
  alpha = 1
): void {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius) || radius <= 0.5 || alpha <= 0.005) {
    return;
  }
  const key = midColor ? `${innerColor}|${midColor}` : innerColor;
  let stamp = glowStampCache.get(key);
  if (!stamp && typeof document !== 'undefined') {
    let recycledCanvas: HTMLCanvasElement | null = null;
    if (glowStampCache.size >= MAX_GLOW_STAMPS) {
      const oldest = glowStampCache.keys().next().value;
      if (oldest !== undefined) {
        recycledCanvas = glowStampCache.get(oldest) ?? null;
        glowStampCache.delete(oldest);
      }
    }
    const size = 64;
    const c = recycledCanvas ?? document.createElement('canvas');
    if (c.width !== size || c.height !== size) {
      c.width = size;
      c.height = size;
    }
    const gctx = c.getContext('2d');
    if (gctx) {
      gctx.clearRect(0, 0, size, size);
      const half = size / 2;
      const g = gctx.createRadialGradient(half, half, 2, half, half, half);
      g.addColorStop(0, innerColor);
      if (midColor) g.addColorStop(0.55, midColor);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, size, size);
      stamp = c;
      glowStampCache.set(key, c);
    }
  }
  if (!stamp) return;

  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * Math.max(0, Math.min(1, alpha));
  ctx.drawImage(stamp, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = prevAlpha;
}

/**
 * 暗夜遮罩专用 64×64 柔和挖光印章（配合 destination-out 与 1/4 分辨率 nightCanvas 使用）
 */
export function getEraseLightStamp(): HTMLCanvasElement | null {
  if (eraseLightStamp) return eraseLightStamp;
  if (typeof document === 'undefined') return null;
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (!gctx) return null;
  const half = size / 2;
  const g = gctx.createRadialGradient(half, half, half * 0.12, half, half, half);
  g.addColorStop(0, 'rgba(0, 0, 0, 1)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  eraseLightStamp = c;
  return c;
}

/**
 * 暗裂冰湖极寒冰窟预渲染印章（取代每帧径向渐变分配）
 */
export function getThinIceHoleStamp(): HTMLCanvasElement | null {
  if (thinIceHoleStamp) return thinIceHoleStamp;
  if (typeof document === 'undefined') return null;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 8, half, half, half - 2);
  g.addColorStop(0, '#071b2e');
  g.addColorStop(0.72, '#0d3b66');
  g.addColorStop(1, '#48cae4');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(half, half, half - 2, 0, Math.PI * 2);
  ctx.fill();
  thinIceHoleStamp = c;
  return c;
}

/**
 * 预渲染 320×180（1/4 分辨率）全屏柔光/暗角/暴风雪层，每帧只需一次带 alpha 的 drawImage 拉伸
 */
export function getScreenOverlayCanvas(kind: ScreenOverlayKind): HTMLCanvasElement | null {
  const hit = vignetteCache.get(kind);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;

  const w = 320;
  const h = 180;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  if (kind === 'frost_tunnel') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 70, w * 0.5, h * 0.5, 185);
    g.addColorStop(0, 'rgba(180, 228, 250, 0)');
    g.addColorStop(0.62, 'rgba(144, 210, 240, 0.24)');
    g.addColorStop(1, 'rgba(22, 46, 76, 0.74)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (kind === 'heartbeat') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 80, w * 0.5, h * 0.5, 185);
    g.addColorStop(0, 'rgba(232, 72, 85, 0)');
    g.addColorStop(1, 'rgba(232, 72, 85, 1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (kind === 'blizzard_cold') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 52, w * 0.5, h * 0.5, 185);
    g.addColorStop(0, 'rgba(220, 240, 255, 0)');
    g.addColorStop(1, 'rgba(210, 238, 255, 0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (kind === 'blizzard_warm') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 52, w * 0.5, h * 0.5, 185);
    g.addColorStop(0, 'rgba(255, 220, 140, 0)');
    g.addColorStop(1, 'rgba(255, 209, 102, 0.22)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (kind === 'p2_frost') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.52, 42, w * 0.5, h * 0.52, 175);
    g.addColorStop(0, 'rgba(144, 224, 239, 0)');
    g.addColorStop(1, 'rgba(144, 224, 239, 1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (kind === 'ceremony_vig') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.49, 38, w * 0.5, h * 0.49, 170);
    g.addColorStop(0, 'rgba(14, 18, 30, 0.08)');
    g.addColorStop(1, 'rgba(14, 18, 30, 0.48)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else {
    const g = ctx.createRadialGradient(w * 0.5, -4, 4, w * 0.5, 6, 98);
    g.addColorStop(0, 'rgba(255, 224, 140, 0.95)');
    g.addColorStop(0.55, 'rgba(255, 130, 165, 0.45)');
    g.addColorStop(1, 'rgba(255, 130, 165, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  vignetteCache.set(kind, c);
  return c;
}
