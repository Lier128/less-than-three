import { GameWorld } from '../game/gameWorld';

const DASH_CONSTELLATION_THREAD: number[] = [4, 9];
const DASH_NONE: number[] = [];

interface TitleSnowflake {
  x: number;
  y: number;
  speedY: number;
  speedX: number;
  size: number;
  layer: 0 | 1 | 2;
  phase: number;
  alpha: number;
}

interface TitleStar {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  tint: string;
}

interface TitleEmber {
  baseX: number;
  baseY: number;
  phase: number;
  riseSpeed: number;
  driftAmp: number;
  size: number;
  color: string;
}

// 坐标锚点：已按 Nano Banana 生成的 public/assets/title_bg.jpg（1280×720）精确校准
export const TITLE_SCENE_ANCHORS = {
  summitObservatory: { x: 456, y: 92 },
  streetLamp: { x: 190, y: 224 },
  courierLantern: { x: 491, y: 500 },
  constellationOrigin: { x: 534, y: 34 },
};

// 微型像素星心星座（避开右侧整备面板 x=650 边界，与天文台星束自然呼应）
const CONSTELLATION_PTS: ReadonlyArray<[number, number]> = [
  [30, 18],
  [14, 6],
  [2, 18],
  [30, 48],
  [58, 18],
  [46, 6],
];

const CONSTELLATION_EDGES: ReadonlyArray<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 0],
];

function createGlowStamp(
  innerRgba: string,
  midRgba: string,
  size = 96
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return null;
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.42, midRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export class TitleSceneRenderer {
  private readonly width = 1280;
  private readonly height = 720;
  private bgImg: HTMLImageElement | null = null;
  private bgReady = false;

  private amberGlow: HTMLCanvasElement | null = null;
  private goldGlow: HTMLCanvasElement | null = null;
  private scrimCanvas: HTMLCanvasElement | null = null;

  private flakes: TitleSnowflake[] = [];
  private stars: TitleStar[] = [];
  private embers: TitleEmber[] = [];

  private parallaxX = 0;
  private parallaxY = 0;
  private lastTimeSec = 0;

  constructor() {
    this.initAmbientEntities();
    this.initOffscreenStamps();
    this.loadTitleBackground();
  }

  private loadTitleBackground(): void {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.onload = () => {
      this.bgImg = img;
      this.bgReady = true;
    };
    img.onerror = () => {
      this.bgReady = false;
    };
    img.src = './assets/title_bg.jpg';
  }

  private initOffscreenStamps(): void {
    this.amberGlow = createGlowStamp('rgba(255, 214, 128, 0.72)', 'rgba(255, 148, 66, 0.24)', 96);
    this.goldGlow = createGlowStamp('rgba(255, 240, 178, 0.85)', 'rgba(255, 198, 102, 0.22)', 96);

    if (typeof document === 'undefined') return;
    const sc = document.createElement('canvas');
    sc.width = this.width;
    sc.height = this.height;
    const sg = sc.getContext('2d');
    if (sg) {
      // 右侧渐隐夜空压暗层：为右侧标题与端游菜单提供高对比度舞台，同时让左侧主角与雪山 100% 清透
      const rightGrad = sg.createLinearGradient(this.width * 0.44, 0, this.width, 0);
      rightGrad.addColorStop(0, 'rgba(10, 15, 30, 0)');
      rightGrad.addColorStop(0.36, 'rgba(10, 15, 30, 0.28)');
      rightGrad.addColorStop(0.72, 'rgba(9, 13, 27, 0.54)');
      rightGrad.addColorStop(1, 'rgba(8, 12, 24, 0.66)');
      sg.fillStyle = rightGrad;
      sg.fillRect(0, 0, this.width, this.height);

      // 极克制底部与顶边暗角，让边角铭牌与键帽自然可读
      const bottomGrad = sg.createLinearGradient(0, this.height * 0.78, 0, this.height);
      bottomGrad.addColorStop(0, 'rgba(9, 12, 24, 0)');
      bottomGrad.addColorStop(1, 'rgba(8, 11, 22, 0.42)');
      sg.fillStyle = bottomGrad;
      sg.fillRect(0, 0, this.width, this.height);
    }
    this.scrimCanvas = sc;
  }

  private initAmbientEntities(): void {
    // 确定性伪随机，保证每次打开首屏构图均均衡优雅
    let seed = 1430520;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let i = 0; i < 76; i++) {
      const layer: 0 | 1 | 2 = i < 36 ? 0 : i < 62 ? 1 : 2;
      this.flakes.push({
        x: rand() * (this.width + 60) - 30,
        y: rand() * this.height,
        speedY: layer === 0 ? 14 + rand() * 12 : layer === 1 ? 26 + rand() * 18 : 42 + rand() * 20,
        speedX: layer === 0 ? -8 - rand() * 8 : layer === 1 ? -16 - rand() * 12 : -26 - rand() * 16,
        size: layer === 0 ? 2 : layer === 1 ? 3 : 4,
        layer,
        phase: rand() * Math.PI * 2,
        alpha: layer === 0 ? 0.36 + rand() * 0.25 : layer === 1 ? 0.58 + rand() * 0.24 : 0.76 + rand() * 0.2,
      });
    }

    const starTints = ['#fff7dd', '#dceeff', '#ffdca8', '#c8f0ff'];
    for (let i = 0; i < 34; i++) {
      this.stars.push({
        x: 36 + rand() * (this.width - 72),
        y: 18 + rand() * 245,
        size: rand() > 0.74 ? 3 : 2,
        phase: rand() * Math.PI * 2,
        speed: 1.1 + rand() * 2.1,
        tint: starTints[i % starTints.length],
      });
    }

    for (let i = 0; i < 14; i++) {
      this.embers.push({
        baseX: 240 + rand() * 230,
        baseY: 420 + rand() * 170,
        phase: rand() * 6,
        riseSpeed: 12 + rand() * 14,
        driftAmp: 10 + rand() * 14,
        size: rand() > 0.5 ? 3 : 2,
        color: i % 3 === 0 ? '#ff6b78' : '#ffd178',
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, world: GameWorld, timeSec: number): void {
    const dt =
      this.lastTimeSec > 0 ? Math.min(0.05, Math.max(0, timeSec - this.lastTimeSec)) : 0.016;
    this.lastTimeSec = timeSec;

    // 柔和鼠标微视差（不晕眩、零黑边）
    const normX = (world.mousePos.x / this.width - 0.5) * 2;
    const normY = (world.mousePos.y / this.height - 0.5) * 2;
    const targetPx = -normX * 10;
    const targetPy = -normY * 6;
    const ease = 1 - Math.exp(-dt * 4.5);
    this.parallaxX += (targetPx - this.parallaxX) * ease;
    this.parallaxY += (targetPy - this.parallaxY) * ease;

    // 1. 全屏冬夜 16-bit 像素主视觉底图（带 18px 视差安全溢出边）
    if (this.bgReady && this.bgImg && this.bgImg.naturalWidth > 0) {
      const bleed = 18;
      ctx.drawImage(
        this.bgImg,
        -bleed + this.parallaxX * 0.65,
        -bleed + this.parallaxY * 0.65,
        this.width + bleed * 2,
        this.height + bleed * 2
      );
    } else {
      // 加载瞬间的静谧冬夜渐层兜底（绝不闪现战斗地图）
      const fallback = ctx.createLinearGradient(0, 0, 0, this.height);
      fallback.addColorStop(0, '#121a32');
      fallback.addColorStop(0.58, '#1f2d4d');
      fallback.addColorStop(1, '#2a3958');
      ctx.fillStyle = fallback;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 2. 极克制远空星辰、隐约 <3 星座与轻纱极光
    this.drawSkyAmbiance(ctx, timeSec);

    // 3. 山顶天文台暖灯、铁艺街灯与主角手提煤油灯呼吸光晕
    this.drawWarmLightBeacons(ctx, timeSec);

    // 4. 三层景深像素飘雪与提灯暖星火
    this.drawSnowAndEmbers(ctx, dt, timeSec);

    // 5. 右侧柔边夜空压暗层（承托标题徽标与菜单的高对比度舞台）
    if (this.scrimCanvas) {
      ctx.drawImage(this.scrimCanvas, 0, 0);
    }
  }

  private drawSkyAmbiance(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const ox = this.parallaxX * 0.4;
    const oy = this.parallaxY * 0.4;

    ctx.save();
    // 柔薄极光呼吸微动（与底图像素极光柔和叠加，不糊化原始点阵质感）
    for (let band = 0; band < 2; band++) {
      const yBase = band === 0 ? 86 : 118;
      const alpha = (band === 0 ? 0.032 : 0.022) * (0.78 + 0.22 * Math.sin(timeSec * 0.65 + band * 1.7));
      ctx.beginPath();
      for (let x = 140; x <= 680; x += 36) {
        const wave =
          Math.sin(x * 0.0075 + timeSec * (0.35 + band * 0.12) + band) * 18 +
          Math.cos(x * 0.015 - timeSec * 0.25) * 8;
        const px = x + ox;
        const py = yBase + wave + oy;
        if (x === 180) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = band === 0 ? `rgba(116, 232, 206, ${alpha})` : `rgba(255, 224, 152, ${alpha})`;
      ctx.lineWidth = band === 0 ? 26 : 18;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // 像素闪烁星点
    for (const s of this.stars) {
      const pulse = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(timeSec * s.speed + s.phase));
      ctx.globalAlpha = pulse * 0.78;
      ctx.fillStyle = s.tint;
      const sx = Math.round(s.x + ox);
      const sy = Math.round(s.y + oy);
      ctx.fillRect(sx, sy, s.size, s.size);
      if (s.size >= 3 && pulse > 0.72) {
        ctx.globalAlpha = (pulse - 0.72) * 1.4;
        ctx.fillRect(sx - 2, sy + 1, 7, 1);
        ctx.fillRect(sx + 1, sy - 2, 1, 7);
      }
    }

    // 藏在夜空中的微弱 <3 星座彩蛋（按 1 - 4 - 3 心跳节拍轻盈呼吸，并与山顶灯塔牵出微弱星轨！）
    const beat143Step = Math.floor(timeSec / 0.35) % 16;
    const beat143Mask = [1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0];
    const beatBoost = beat143Mask[beat143Step] ? 0.16 : 0;
    const cx = TITLE_SCENE_ANCHORS.constellationOrigin.x + ox;
    const cy = TITLE_SCENE_ANCHORS.constellationOrigin.y + oy;
    const conPulse = 0.24 + 0.14 * Math.sin(timeSec * 0.9) + beatBoost;
    ctx.globalAlpha = conPulse;
    ctx.strokeStyle = beatBoost > 0 ? '#ff9ebb' : '#ffdca8';
    ctx.lineWidth = beatBoost > 0 ? 1.4 : 1;
    ctx.beginPath();
    for (const [a, b] of CONSTELLATION_EDGES) {
      const pa = CONSTELLATION_PTS[a];
      const pb = CONSTELLATION_PTS[b];
      ctx.moveTo(cx + pa[0], cy + pa[1]);
      ctx.lineTo(cx + pb[0], cy + pb[1]);
    }
    ctx.stroke();

    // 从提灯缓缓牵向山顶天文台灯塔的极淡红金思念星丝
    const lanX = TITLE_SCENE_ANCHORS.courierLantern.x + this.parallaxX * 0.65;
    const lanY = TITLE_SCENE_ANCHORS.courierLantern.y + this.parallaxY * 0.65;
    const sumX = TITLE_SCENE_ANCHORS.summitObservatory.x + this.parallaxX * 0.65;
    const sumY = TITLE_SCENE_ANCHORS.summitObservatory.y + this.parallaxY * 0.65;
    ctx.globalAlpha = 0.14 + beatBoost * 0.45;
    ctx.strokeStyle = '#ff8fa3';
    ctx.lineWidth = 1.4;
    ctx.setLineDash(DASH_CONSTELLATION_THREAD);
    ctx.lineDashOffset = -((timeSec * 14) % 13);
    ctx.beginPath();
    ctx.moveTo(lanX, lanY);
    ctx.quadraticCurveTo(lanX + 46, (lanY + sumY) * 0.5, sumX, sumY);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    ctx.lineDashOffset = 0;

    ctx.globalAlpha = conPulse + 0.26;
    ctx.fillStyle = '#fff3cf';
    for (const [px, py] of CONSTELLATION_PTS) {
      ctx.fillRect(Math.round(cx + px - 1), Math.round(cy + py - 1), 2, 2);
    }

    ctx.restore();
  }

  private drawWarmLightBeacons(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const ox = this.parallaxX * 0.65;
    const oy = this.parallaxY * 0.65;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 山顶天文台暖金守望灯塔
    if (this.goldGlow) {
      const pulse = 0.55 + 0.22 * Math.sin(timeSec * 1.6);
      const r = 46 + Math.sin(timeSec * 1.6) * 5;
      const sx = TITLE_SCENE_ANCHORS.summitObservatory.x + ox;
      const sy = TITLE_SCENE_ANCHORS.summitObservatory.y + oy;
      ctx.globalAlpha = pulse * 0.62;
      ctx.drawImage(this.goldGlow, sx - r, sy - r, r * 2, r * 2);
    }

    // 左侧铁艺路灯与主角煤油灯温暖摇曳光
    if (this.amberGlow) {
      const lampFlicker = 0.58 + 0.12 * Math.sin(timeSec * 3.1 + 0.8) + 0.06 * Math.sin(timeSec * 7.4);
      const lr = 78 + Math.sin(timeSec * 2.4) * 4;
      const lx = TITLE_SCENE_ANCHORS.streetLamp.x + ox;
      const ly = TITLE_SCENE_ANCHORS.streetLamp.y + oy;
      ctx.globalAlpha = lampFlicker * 0.42;
      ctx.drawImage(this.amberGlow, lx - lr, ly - lr, lr * 2, lr * 2);

      const lanternFlicker =
        0.64 + 0.14 * Math.sin(timeSec * 3.8) + 0.07 * Math.cos(timeSec * 8.2);
      const cr = 74 + Math.sin(timeSec * 3.2) * 5;
      const cx = TITLE_SCENE_ANCHORS.courierLantern.x + ox;
      const cy = TITLE_SCENE_ANCHORS.courierLantern.y + oy;
      ctx.globalAlpha = lanternFlicker * 0.48;
      ctx.drawImage(this.amberGlow, cx - cr, cy - cr, cr * 2, cr * 2);
    }

    ctx.restore();
  }

  private drawSnowAndEmbers(ctx: CanvasRenderingContext2D, dt: number, timeSec: number): void {
    ctx.save();

    // 提灯与红围巾周围缓缓升腾的暖金/绯红小火星
    for (const em of this.embers) {
      const cycle = ((timeSec * em.riseSpeed + em.phase * 28) % 150) / 150;
      const x =
        em.baseX +
        Math.sin(timeSec * 1.4 + em.phase) * em.driftAmp +
        this.parallaxX * 0.85;
      const y = em.baseY - cycle * 150 + this.parallaxY * 0.85;
      const fade = Math.sin(cycle * Math.PI);
      ctx.globalAlpha = fade * 0.68;
      ctx.fillStyle = em.color;
      ctx.fillRect(Math.round(x), Math.round(y), em.size, em.size);
    }

    // 三层像素飘雪
    for (const f of this.flakes) {
      f.y += f.speedY * dt;
      f.x += (f.speedX + Math.sin(timeSec * 0.9 + f.phase) * (8 + f.layer * 6)) * dt;
      if (f.y > this.height + 12) {
        f.y = -8;
        f.x = ((f.x + 193) % (this.width + 60) + (this.width + 60)) % (this.width + 60) - 30;
      }
      if (f.x < -30) f.x = this.width + 24;
      if (f.x > this.width + 30) f.x = -24;

      const pScale = f.layer === 0 ? 0.3 : f.layer === 1 ? 0.75 : 1.3;
      const drawX = Math.round(f.x + this.parallaxX * pScale);
      const drawY = Math.round(f.y + this.parallaxY * pScale);

      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = f.layer === 2 ? '#fff7e8' : '#e6f1ff';
      ctx.fillRect(drawX, drawY, f.size, f.size);
    }

    ctx.restore();
  }
}
