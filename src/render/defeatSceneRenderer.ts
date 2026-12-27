import { GameWorld } from '../game/gameWorld';

interface DefeatSnowflake {
  x: number;
  y: number;
  speedY: number;
  speedX: number;
  size: number;
  layer: 0 | 1 | 2;
  phase: number;
  alpha: number;
}

interface DefeatStar {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  tint: string;
}

interface DefeatSmokeWisp {
  phase: number;
  riseSpeed: number;
  driftAmp: number;
  size: number;
}

interface DefeatEmberSpark {
  phase: number;
  riseSpeed: number;
  driftAmp: number;
  offsetX: number;
  size: number;
  color: string;
}

// 坐标锚点：已按 Nano Banana 生成并导出至 public/assets/defeat_bg.jpg（1280×720）像素峰值精确校准
export const DEFEAT_SCENE_ANCHORS = {
  lanternFlame: { x: 484, y: 593 },
  lanternSmokeOrigin: { x: 486, y: 518 },
  summitObservatory: { x: 400, y: 151 },
  villageCottage: { x: 642, y: 490 },
};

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
  grad.addColorStop(0.45, midRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export class DefeatSceneRenderer {
  private readonly width = 1280;
  private readonly height = 720;
  private bgImg: HTMLImageElement | null = null;
  private bgReady = false;

  private emberGlow: HTMLCanvasElement | null = null;
  private coolBeaconGlow: HTMLCanvasElement | null = null;
  private scrimCanvas: HTMLCanvasElement | null = null;

  private flakes: DefeatSnowflake[] = [];
  private stars: DefeatStar[] = [];
  private smokeWisps: DefeatSmokeWisp[] = [];
  private embers: DefeatEmberSpark[] = [];

  private parallaxX = 0;
  private parallaxY = 0;
  private lastTimeSec = 0;

  constructor() {
    this.initAmbientEntities();
    this.initOffscreenStamps();
    this.loadDefeatBackground();
  }

  private loadDefeatBackground(): void {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.onload = () => {
      this.bgImg = img;
      this.bgReady = true;
    };
    img.onerror = () => {
      this.bgReady = false;
    };
    img.src = './assets/defeat_bg.jpg';
  }

  private initOffscreenStamps(): void {
    this.emberGlow = createGlowStamp('rgba(255, 192, 108, 0.74)', 'rgba(226, 94, 62, 0.22)', 96);
    this.coolBeaconGlow = createGlowStamp('rgba(255, 226, 152, 0.62)', 'rgba(130, 212, 200, 0.16)', 80);

    if (typeof document === 'undefined') return;
    const sc = document.createElement('canvas');
    sc.width = this.width;
    sc.height = this.height;
    const sg = sc.getContext('2d');
    if (sg) {
      // 右侧柔和深靛压暗层：承托无框战报与操作菜单，左侧雪坡与 UNIT-143 保持完全清透
      const rightGrad = sg.createLinearGradient(this.width * 0.45, 0, this.width, 0);
      rightGrad.addColorStop(0, 'rgba(9, 13, 28, 0)');
      rightGrad.addColorStop(0.24, 'rgba(9, 13, 28, 0.42)');
      rightGrad.addColorStop(0.58, 'rgba(8, 12, 25, 0.72)');
      rightGrad.addColorStop(1, 'rgba(7, 10, 22, 0.82)');
      sg.fillStyle = rightGrad;
      sg.fillRect(0, 0, this.width, this.height);

      // 底部轻暗边，确保左下角提示与右下角键帽自然可读
      const bottomGrad = sg.createLinearGradient(0, this.height * 0.82, 0, this.height);
      bottomGrad.addColorStop(0, 'rgba(8, 11, 22, 0)');
      bottomGrad.addColorStop(1, 'rgba(6, 9, 19, 0.58)');
      sg.fillStyle = bottomGrad;
      sg.fillRect(0, 0, this.width, this.height);
    }
    this.scrimCanvas = sc;
  }

  private initAmbientEntities(): void {
    let seed = 1430143;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    // 比标题页更缓、更静谧的三层冬夜飘雪
    for (let i = 0; i < 64; i++) {
      const layer: 0 | 1 | 2 = i < 30 ? 0 : i < 52 ? 1 : 2;
      this.flakes.push({
        x: rand() * (this.width + 60) - 30,
        y: rand() * this.height,
        speedY: layer === 0 ? 10 + rand() * 8 : layer === 1 ? 18 + rand() * 12 : 28 + rand() * 14,
        speedX: layer === 0 ? -5 - rand() * 5 : layer === 1 ? -10 - rand() * 8 : -16 - rand() * 10,
        size: layer === 0 ? 2 : layer === 1 ? 3 : 4,
        layer,
        phase: rand() * Math.PI * 2,
        alpha: layer === 0 ? 0.28 + rand() * 0.2 : layer === 1 ? 0.46 + rand() * 0.2 : 0.64 + rand() * 0.18,
      });
    }

    const starTints = ['#e6f1ff', '#fff4d4', '#cfe2ff', '#ffe2b8'];
    for (let i = 0; i < 28; i++) {
      this.stars.push({
        x: 32 + rand() * (this.width - 64),
        y: 18 + rand() * 235,
        size: rand() > 0.78 ? 3 : 2,
        phase: rand() * Math.PI * 2,
        speed: 0.7 + rand() * 1.4,
        tint: starTints[i % starTints.length],
      });
    }

    // 从提灯口缓缓升起的细微青灰余烟
    for (let i = 0; i < 7; i++) {
      this.smokeWisps.push({
        phase: i * 0.9,
        riseSpeed: 15 + rand() * 7,
        driftAmp: 7 + rand() * 6,
        size: 5 + Math.floor(rand() * 4),
      });
    }

    // 提灯将熄未熄时偶尔飘起的微小琥珀余星
    for (let i = 0; i < 8; i++) {
      this.embers.push({
        phase: rand() * 6.28,
        riseSpeed: 12 + rand() * 10,
        driftAmp: 8 + rand() * 10,
        offsetX: (rand() - 0.5) * 28,
        size: rand() > 0.6 ? 3 : 2,
        color: i % 3 === 0 ? '#ff6f7d' : '#ffca78',
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, world: GameWorld, timeSec: number): void {
    const dt =
      this.lastTimeSec > 0 ? Math.min(0.05, Math.max(0, timeSec - this.lastTimeSec)) : 0.016;
    this.lastTimeSec = timeSec;

    // 极克制鼠标微视差（±7px，保持静谧呼吸感）
    const normX = (world.mousePos.x / this.width - 0.5) * 2;
    const normY = (world.mousePos.y / this.height - 0.5) * 2;
    const targetPx = -normX * 7;
    const targetPy = -normY * 4;
    const ease = 1 - Math.exp(-dt * 3.8);
    this.parallaxX += (targetPx - this.parallaxX) * ease;
    this.parallaxY += (targetPy - this.parallaxY) * ease;

    // 1. 全屏 Nano Banana 冬夜休眠像素背景
    if (this.bgReady && this.bgImg && this.bgImg.naturalWidth > 0) {
      const bleed = 14;
      ctx.drawImage(
        this.bgImg,
        -bleed + this.parallaxX * 0.65,
        -bleed + this.parallaxY * 0.65,
        this.width + bleed * 2,
        this.height + bleed * 2
      );
    } else {
      const fallback = ctx.createLinearGradient(0, 0, 0, this.height);
      fallback.addColorStop(0, '#0c1226');
      fallback.addColorStop(0.56, '#17233f');
      fallback.addColorStop(1, '#202e4c');
      ctx.fillStyle = fallback;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 2. 静谧星空与远山极光轻呼吸
    this.drawNightSky(ctx, timeSec);

    // 3. 将熄未熄的提灯余烬暖光与远山微灯
    this.drawDyingEmberGlow(ctx, timeSec);

    // 4. 提灯细烟、余星火星与三层像素慢雪
    this.drawSmokeEmbersAndSnow(ctx, dt, timeSec);

    // 5. 右侧柔边夜幕压暗层（无边框承托文字与操作列）
    if (this.scrimCanvas) {
      ctx.drawImage(this.scrimCanvas, 0, 0);
    }

    // 6. 从人物死亡演出深靛幕布平滑淡入战败画卷（告别生硬瞬切！）
    if (world.defeatFadeInTimer > 0.005) {
      const t = Math.max(0, Math.min(1, world.defeatFadeInTimer / 0.42));
      const eased = t * t;
      ctx.save();
      ctx.fillStyle = '#090d1c';
      ctx.globalAlpha = eased;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }
  }

  private drawNightSky(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const ox = this.parallaxX * 0.35;
    const oy = this.parallaxY * 0.35;

    ctx.save();
    for (let band = 0; band < 2; band++) {
      const yBase = band === 0 ? 94 : 124;
      const alpha = (band === 0 ? 0.024 : 0.016) * (0.76 + 0.24 * Math.sin(timeSec * 0.45 + band * 1.6));
      ctx.beginPath();
      for (let x = 140; x <= 640; x += 40) {
        const wave =
          Math.sin(x * 0.008 + timeSec * (0.24 + band * 0.08) + band) * 14 +
          Math.cos(x * 0.014 - timeSec * 0.18) * 6;
        const px = x + ox;
        const py = yBase + wave + oy;
        if (x === 140) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = band === 0 ? `rgba(118, 224, 200, ${alpha})` : `rgba(244, 212, 146, ${alpha})`;
      ctx.lineWidth = band === 0 ? 22 : 14;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    for (const s of this.stars) {
      const pulse = 0.24 + 0.76 * (0.5 + 0.5 * Math.sin(timeSec * s.speed + s.phase));
      ctx.globalAlpha = pulse * 0.65;
      ctx.fillStyle = s.tint;
      const sx = Math.round(s.x + ox);
      const sy = Math.round(s.y + oy);
      ctx.fillRect(sx, sy, s.size, s.size);
    }
    ctx.restore();
  }

  private drawDyingEmberGlow(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const ox = this.parallaxX * 0.65;
    const oy = this.parallaxY * 0.65;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 心形提灯将熄未熄的琥珀微光（缓慢呼吸 + 极轻摇曳，保留一缕暖意）
    if (this.emberGlow) {
      const breath =
        0.48 +
        0.16 * Math.sin(timeSec * 1.9) +
        0.07 * Math.sin(timeSec * 5.3 + 0.7) +
        0.04 * Math.cos(timeSec * 9.1);
      const r = 68 + Math.sin(timeSec * 2.1) * 6;
      const lx = DEFEAT_SCENE_ANCHORS.lanternFlame.x + ox;
      const ly = DEFEAT_SCENE_ANCHORS.lanternFlame.y + oy;
      ctx.globalAlpha = Math.max(0.22, breath * 0.56);
      ctx.drawImage(this.emberGlow, lx - r, ly - r, r * 2, r * 2);
    }

    // 远山天文台与山谷小屋的极淡守望微光
    if (this.coolBeaconGlow) {
      const obsPulse = 0.32 + 0.16 * Math.sin(timeSec * 1.1);
      const rObs = 34 + Math.sin(timeSec * 1.1) * 3;
      const sx = DEFEAT_SCENE_ANCHORS.summitObservatory.x + ox;
      const sy = DEFEAT_SCENE_ANCHORS.summitObservatory.y + oy;
      ctx.globalAlpha = obsPulse * 0.45;
      ctx.drawImage(this.coolBeaconGlow, sx - rObs, sy - rObs, rObs * 2, rObs * 2);

      const cotPulse = 0.36 + 0.08 * Math.sin(timeSec * 2.7);
      const rCot = 26;
      const cx = DEFEAT_SCENE_ANCHORS.villageCottage.x + ox;
      const cy = DEFEAT_SCENE_ANCHORS.villageCottage.y + oy;
      ctx.globalAlpha = cotPulse * 0.34;
      ctx.drawImage(this.coolBeaconGlow, cx - rCot, cy - rCot, rCot * 2, rCot * 2);
    }

    ctx.restore();
  }

  private drawSmokeEmbersAndSnow(ctx: CanvasRenderingContext2D, dt: number, timeSec: number): void {
    const ox = this.parallaxX * 0.65;
    const oy = this.parallaxY * 0.65;

    ctx.save();

    // 提灯口袅袅升腾的极淡像素细烟
    for (const w of this.smokeWisps) {
      const cycle = ((timeSec * w.riseSpeed + w.phase * 22) % 108) / 108;
      const sx =
        DEFEAT_SCENE_ANCHORS.lanternSmokeOrigin.x +
        ox +
        Math.sin(timeSec * 1.15 + w.phase + cycle * 2.4) * w.driftAmp;
      const sy = DEFEAT_SCENE_ANCHORS.lanternSmokeOrigin.y + oy - cycle * 108;
      const fade = Math.sin(cycle * Math.PI);
      ctx.globalAlpha = fade * 0.18;
      ctx.fillStyle = '#c8d7eb';
      const sz = Math.round(w.size + cycle * 4);
      ctx.fillRect(Math.round(sx - sz * 0.5), Math.round(sy - sz * 0.5), sz, sz);
    }

    // 提灯周身偶发升起的暖金/绯红微星
    for (const em of this.embers) {
      const cycle = ((timeSec * em.riseSpeed + em.phase * 26) % 116) / 116;
      const ex =
        DEFEAT_SCENE_ANCHORS.lanternFlame.x +
        em.offsetX +
        ox +
        Math.sin(timeSec * 1.2 + em.phase) * em.driftAmp;
      const ey = DEFEAT_SCENE_ANCHORS.lanternFlame.y - 12 + oy - cycle * 116;
      const fade = Math.sin(cycle * Math.PI);
      ctx.globalAlpha = fade * 0.56;
      ctx.fillStyle = em.color;
      ctx.fillRect(Math.round(ex), Math.round(ey), em.size, em.size);
    }

    // 三层像素慢雪
    for (const f of this.flakes) {
      f.y += f.speedY * dt;
      f.x += (f.speedX + Math.sin(timeSec * 0.72 + f.phase) * (5 + f.layer * 4)) * dt;
      if (f.y > this.height + 12) {
        f.y = -8;
        f.x = (((f.x + 179) % (this.width + 60)) + (this.width + 60)) % (this.width + 60) - 30;
      }
      if (f.x < -30) f.x = this.width + 24;
      if (f.x > this.width + 30) f.x = -24;

      const pScale = f.layer === 0 ? 0.25 : f.layer === 1 ? 0.65 : 1.1;
      const drawX = Math.round(f.x + this.parallaxX * pScale);
      const drawY = Math.round(f.y + this.parallaxY * pScale);

      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = f.layer === 2 ? '#f4f8ff' : '#d6e6fa';
      ctx.fillRect(drawX, drawY, f.size, f.size);
    }

    ctx.restore();
  }
}
