/**
 * 高性能离屏精灵着色与柔光贴图缓存（Spec 011）
 * - 彻底消除渲染主循环中的 `ctx.filter` 切换（避免 Windows Chromium Skia GPU 管线频繁冲洗导致掉帧或上下文崩溃）。
 * - 预渲染通用径向柔光贴图、暗夜挖光贴图及低分辨率全屏暗角/极光贴图，取代每帧数十次 `createRadialGradient`。
 */

export type SpriteTintMode = 'none' | 'flash' | 'grayscale' | 'frozen' | 'ash';

const tintedSpriteCache = new WeakMap<
  HTMLImageElement,
  Partial<Record<Exclude<SpriteTintMode, 'none'>, HTMLCanvasElement>>
>();

const glowStampCache = new Map<string, HTMLCanvasElement>();
const MAX_GLOW_STAMPS = 48;

let eraseLightStamp: HTMLCanvasElement | null = null;
const vignetteCache = new Map<'frost_tunnel' | 'heartbeat' | 'north_aurora', HTMLCanvasElement>();

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * 惰性生成并缓存纯像素转换后的离屏精灵（零 `ctx.filter` 依赖，跨浏览器稳定、仅首帧 0.2ms 开销）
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
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return img;

  ctx.drawImage(img, 0, 0, w, h);

  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      if (mode === 'flash') {
        d[i] = clampByte(r * 0.55 + 185);
        d[i + 1] = clampByte(g * 0.55 + 182);
        d[i + 2] = clampByte(b * 0.55 + 170);
      } else if (mode === 'grayscale') {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const c = (lum - 128) * 1.07 + 128;
        d[i] = clampByte(c * 1.04 + 4);
        d[i + 1] = clampByte(c * 0.99 + 2);
        d[i + 2] = clampByte(c * 0.9);
      } else if (mode === 'frozen') {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const hi = lum * 0.62 + 88;
        d[i] = clampByte(hi * 0.62);
        d[i + 1] = clampByte(hi * 1.06 + 18);
        d[i + 2] = clampByte(hi * 1.24 + 38);
      } else if (mode === 'ash') {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        d[i] = clampByte((r * 0.15 + lum * 0.85) * 0.58);
        d[i + 1] = clampByte((g * 0.15 + lum * 0.85) * 0.58);
        d[i + 2] = clampByte((b * 0.15 + lum * 0.85) * 0.6);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // 跨域或 file:// 降级：保持原图不抛异常
    return img;
  }

  bucket[mode] = canvas;
  return canvas;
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
    if (glowStampCache.size >= MAX_GLOW_STAMPS) {
      const oldest = glowStampCache.keys().next().value;
      if (oldest !== undefined) glowStampCache.delete(oldest);
    }
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (gctx) {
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
 * 预渲染 320×180（1/4 分辨率）全屏柔光/暗角层，每帧只需一次带 alpha 的 drawImage 拉伸
 */
export function getScreenOverlayCanvas(
  kind: 'frost_tunnel' | 'heartbeat' | 'north_aurora'
): HTMLCanvasElement | null {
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
