import { maskTextWithLovePreserved } from '../data/roguelikeData';
import { Enemy, PlayerAfterimage, TrappedVillager, Vec2, WeaponFormId } from '../types';
import { getCompanionSprite, sprites } from './assets';
import { drawMiniBossPostLayer, drawMiniBossPreLayer } from './bossRenderer';
import { drawMonsterPostLayer, drawMonsterPreLayer } from './monsterCraftRenderer';
import { getPixelIconCanvas } from './pixelIcons';
import { SpriteTintMode, drawGlowStamp, getTintedSprite } from './spriteCache';

const DASH_NONE: number[] = [];
const DASH_4_5: number[] = [4, 5];
const DASH_5_4: number[] = [5, 4];
const DASH_6_4: number[] = [6, 4];
const DASH_6_5: number[] = [6, 5];
const DASH_7_5: number[] = [7, 5];
const DASH_8_6: number[] = [8, 6];
const DASH_8_7: number[] = [8, 7];

export interface CourierMotionOpts {
  bankAngle?: number;
  squash?: number;
  recoilX?: number;
  recoilY?: number;
  windupAngle?: number;
  scarfTip?: Vec2[];
  afterimages?: PlayerAfterimage[];
  fistChargeRatio?: number;
  isChargingFist?: boolean;
  fistAimAngle?: number;
  fistPunchAnimRatio?: number;
  fistPunchSide?: -1 | 1;
  fistPunchHeavy?: boolean;
  fistPunchAngle?: number;
  weapon?: WeaponFormId;
  usesScarf?: boolean;
  aimAngle?: number;
  shuttleReadyCount?: number;
  shuttleMaxCount?: number;
  shuttleFullPinFlash?: number;
  weaveSlideReady?: boolean;
  loopFlowActive?: boolean;
  comboCount?: number;
  deathProgress?: number;
  deathFallSide?: -1 | 1;
}

/**
 * 16-bit 统一手绘像素精灵与多朝向行走动画渲染器
 * - 3/4 俯视人形/立绘角色（主角 + 全部 11 种立绘 Boss/小怪：吞火霜兽、雪崩狱卒、霜铃歌者、
 *   史莱姆、裂影雪团、雪灵、滚雪小妖、冰刃滑魂、钟摆傀儡、风暴传令官、镜像残躯 UNIT-089）：
 *   驱动 3×2 多朝向行走帧精灵表（正面/侧面+镜像/背面 × 2 步态帧）+ 迈步弹跳/挤压拉伸/蓄力前摇。
 * - 纯俯视多足/冲撞/潜游怪（霜壳重犀、裁缝蛛王、剪刀冰蟹、霜锥投射灵、松林钻地兽、灯笼蛾、冰川龟、发条猎犬、深渊冰鳗）：
 *   按平滑追踪角 facingAngle 360° 实转向直面玩家 + 步态摆动/独立绕轴冰锥。
 * - 篝火与冰封旅人全面回归精致 16-bit 像素精灵，彻底消灭粗糙矢量圆与生硬黑底矩形。
 */

function fillPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

interface WoodPillEntry {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

const woodPillCache = new Map<string, WoodPillEntry>();
const MAX_WOOD_PILL_CACHE = 56;
let woodPillMeasureCtx: CanvasRenderingContext2D | null = null;

function getWoodPillMeasureCtx(): CanvasRenderingContext2D | null {
  if (woodPillMeasureCtx) return woodPillMeasureCtx;
  if (typeof document === 'undefined') return null;
  const mc = document.createElement('canvas');
  mc.width = 1;
  mc.height = 1;
  woodPillMeasureCtx = mc.getContext('2d');
  return woodPillMeasureCtx;
}

export function drawWoodPillTag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string,
  textColor = '#fff5dc',
  borderColor = '#d99a52',
  font = 'bold 11px "Microsoft YaHei", sans-serif'
): void {
  if (typeof document !== 'undefined') {
    const key = `${text}|${textColor}|${borderColor}|${font}`;
    let entry = woodPillCache.get(key);
    if (!entry) {
      const mctx = getWoodPillMeasureCtx();
      if (mctx) {
        let recycledCanvas: HTMLCanvasElement | null = null;
        if (woodPillCache.size >= MAX_WOOD_PILL_CACHE) {
          const oldest = woodPillCache.keys().next().value;
          if (oldest !== undefined) {
            recycledCanvas = woodPillCache.get(oldest)?.canvas ?? null;
            woodPillCache.delete(oldest);
          }
        }
        mctx.font = font;
        const tw = mctx.measureText(text).width;
        const pillW = Math.max(46, Math.ceil(tw) + 18);
        const pillH = 20;
        const pad = 2;
        const c = recycledCanvas ?? document.createElement('canvas');
        c.width = pillW + pad * 2;
        c.height = pillH + pad * 2;
        const g2 = c.getContext('2d');
        if (g2) {
          g2.clearRect(0, 0, c.width, c.height);
          g2.font = font;
          g2.fillStyle = 'rgba(48, 25, 16, 0.88)';
          g2.beginPath();
          g2.roundRect(pad, pad, pillW, pillH, 9);
          g2.fill();
          g2.strokeStyle = borderColor;
          g2.lineWidth = 1.6;
          g2.stroke();
          g2.fillStyle = textColor;
          g2.textAlign = 'center';
          g2.textBaseline = 'middle';
          g2.fillText(text, pad + pillW * 0.5, pad + pillH * 0.5 + 0.5);
          entry = { canvas: c, w: c.width, h: c.height };
          woodPillCache.set(key, entry);
        }
      }
    }
    if (entry) {
      ctx.drawImage(entry.canvas, Math.round(cx - entry.w * 0.5), Math.round(cy - entry.h * 0.5));
      return;
    }
  }

  ctx.save();
  ctx.font = font;
  const tw = ctx.measureText(text).width;
  const w = Math.max(46, Math.ceil(tw) + 18);
  const h = 20;
  const x = cx - w / 2;
  const y = cy - h / 2;

  ctx.fillStyle = 'rgba(48, 25, 16, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 0.5);
  ctx.restore();
}

/**
 * 统一均衡四象限朝向判定（正面 ~78° / 背面 ~78° / 左右侧面各 ~102°），
 * 让全部 3×2 多朝向精灵表在绕玩家 360° 运动时丝滑切换正/侧/背视角！
 */
export function getWalkSheetFacing(angle: number): {
  row: 0 | 1 | 2;
  dir: 'front' | 'side' | 'back';
  flipX: boolean;
} {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  if (sin > 0.62 && Math.abs(cos) < 0.785) {
    return { row: 0, dir: 'front', flipX: false };
  }
  if (sin < -0.62 && Math.abs(cos) < 0.785) {
    return { row: 2, dir: 'back', flipX: false };
  }
  return { row: 1, dir: 'side', flipX: cos < 0 };
}

/**
 * 从 3 行 × 2 列多朝向精灵表中按朝向角与步态相位切出对应帧：
 * Row 0 = 朝下正面 | Row 1 = 朝右侧面（朝左自动镜像） | Row 2 = 朝上背面
 */
function drawWalkSheetFrame(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement | HTMLCanvasElement,
  angle: number,
  animPhase: number,
  drawW: number,
  drawH: number,
  offsetY = 0,
  scaleX = 1,
  scaleY = 1,
  tilt = 0
): void {
  const { row, flipX } = getWalkSheetFacing(angle);

  const col = Math.floor(Math.abs(animPhase) / 1.45) % 2;
  const srcW = sheet instanceof HTMLImageElement ? sheet.naturalWidth : sheet.width;
  const srcH = sheet instanceof HTMLImageElement ? sheet.naturalHeight : sheet.height;
  if (srcW <= 0 || srcH <= 0) return;
  const cellW = srcW / 2;
  const cellH = srcH / 3;

  ctx.save();
  ctx.translate(0, offsetY);
  if (tilt !== 0) ctx.rotate(tilt);
  ctx.scale(flipX ? -scaleX : scaleX, scaleY);
  ctx.drawImage(
    sheet,
    col * cellW,
    row * cellH,
    cellW,
    cellH,
    -drawW / 2,
    -drawH * 0.62,
    drawW,
    drawH
  );
  ctx.restore();
}

/**
 * 计算主角背后毛线纺锤（Spool）的世界坐标锚点，让红毛线从线轴自然垂落
 */
export function getPlayerSpoolAnchor(player: Vec2, vel: Vec2): Vec2 {
  const len = Math.hypot(vel.x, vel.y) || 1;
  const nx = vel.x / len;
  const ny = vel.y / len;
  return {
    x: player.x - nx * 13,
    y: player.y - ny * 11 - 2,
  };
}

/**
 * 绘制缠线红弦（用于绷弦重拳双弦拉弓与飞梭织针细丝连接）
 */
function drawTautYarnCord(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tension: number,
  timeSec: number,
  isHot = false
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  // 常态下微微自然下垂弧度，蓄力/出拳拉紧时绷直并产生高频弦震！
  const sag = (1 - Math.min(1, tension)) * Math.min(7, len * 0.16);
  const vib = tension > 0.15 ? Math.sin(timeSec * 58 + x1 * 0.2) * (1.2 + tension * 1.4) : 0;
  const cx = (x1 + x2) * 0.5 + nx * (sag + vib);
  const cy = (y1 + y2) * 0.5 + ny * (sag + vib) + sag * 0.4;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3d1019';
  ctx.lineWidth = isHot ? 6.4 : 5.2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();

  ctx.strokeStyle = isHot ? '#ff5d8f' : '#e84855';
  ctx.lineWidth = isHot ? 3.8 : 2.9;
  ctx.stroke();

  ctx.strokeStyle = isHot ? '#fff3b0' : '#ff9ebb';
  ctx.lineWidth = isHot ? 1.6 : 1.1;
  ctx.setLineDash(DASH_4_5);
  ctx.lineDashOffset = -((timeSec * (tension > 0.2 ? 42 : 16)) % 9);
  ctx.stroke();
  ctx.setLineDash(DASH_NONE);
  ctx.lineDashOffset = 0;
  ctx.restore();
}

/**
 * 武器样式 1：绷弦 · 缠臂红拳（双侧大尺寸缠红线黄铜机械拳套 + 实时绷紧红弦 + 蓄力后拉弓弦 + 出拳轰击）
 */
function drawTautFistWeaponLayer(
  ctx: CanvasRenderingContext2D,
  layer: 'back' | 'front',
  timeSec: number,
  bodyAngle: number,
  strideBob: number,
  motion?: CourierMotionOpts
): void {
  const chargeR = motion?.isChargingFist ? motion.fistChargeRatio ?? 0.25 : 0;
  const punchR = motion?.fistPunchAnimRatio ?? 0;
  const isHeavyPunch = Boolean(motion?.fistPunchHeavy);
  const punchSide = motion?.fistPunchSide ?? 1;
  const weaponAng =
    punchR > 0
      ? motion?.fistPunchAngle ?? motion?.aimAngle ?? bodyAngle
      : motion?.isChargingFist
      ? motion?.fistAimAngle ?? motion?.aimAngle ?? bodyAngle
      : motion?.aimAngle ?? bodyAngle;

  const fxDir = Math.cos(weaponAng);
  const fyDir = Math.sin(weaponAng);
  const px = -fyDir;
  const py = fxDir;

  // 出拳抛物弹射曲线（前半段高速前冲，后半段随弹力红弦拉回护卫位）
  const punchCurve = punchR > 0 ? Math.sin(Math.min(1, punchR) * Math.PI) : 0;
  const tension = Math.max(chargeR, punchCurve);
  const isHot = chargeR >= 0.92 || (punchR > 0 && isHeavyPunch);

  interface FistPose {
    side: -1 | 1;
    x: number;
    y: number;
    eyeX: number;
    eyeY: number;
    anchorX: number;
    anchorY: number;
    scale: number;
    isStriking: boolean;
  }

  const poses: FistPose[] = [];
  for (const side of [-1, 1] as const) {
    const isStriking = punchR > 0 && (isHeavyPunch || side === punchSide);
    const guardBob = Math.sin(timeSec * 5.2 + (side === 1 ? 0 : Math.PI)) * 3.0;
    const baseSideDist = 27.5;
    let sideDist = baseSideDist + chargeR * 4.5;
    let fwd = 7 + (side === 1 ? 2.5 : -1.5) + guardBob;

    if (chargeR > 0) {
      const tremble = Math.sin(timeSec * 52 + side * 2) * (0.8 + chargeR * 1.4);
      fwd = -9 - chargeR * 13 + tremble;
    }
    if (isStriking) {
      fwd += punchCurve * (isHeavyPunch ? 34 : 26);
      sideDist -= punchCurve * (isHeavyPunch ? 9 : 4);
    } else if (punchR > 0 && !isHeavyPunch) {
      // 轻拳单臂出击时，另一只拳顺势后撤蓄势！
      fwd -= punchCurve * 8;
    }

    const x = fxDir * fwd + px * side * sideDist;
    const y = fyDir * fwd + py * side * sideDist - 3 - strideBob * 0.55;
    const scale = 1 + chargeR * 0.16 + (isStriking ? punchCurve * (isHeavyPunch ? 0.24 : 0.15) : 0);
    // 拳套尾端黄铜拉环坐标（水平精灵左侧边缘 -14px）
    const eyeX = x - fxDir * (14 * scale);
    const eyeY = y - fyDir * (14 * scale);
    // 机器人肩部线轴挂点
    const anchorX = -fxDir * 7 + px * side * 10;
    const anchorY = -fyDir * 7 + py * side * 8 - 4 - strideBob * 0.65;

    poses.push({ side, x, y, eyeX, eyeY, anchorX, anchorY, scale, isStriking });
  }

  // 蓄力时在两只后撤巨拳之间绷起一条耀眼红金弓弦（绘于背面层避免盖脸）
  if (layer === 'back' && chargeR > 0.12) {
    drawTautYarnCord(ctx, poses[0].eyeX, poses[0].eyeY, poses[1].eyeX, poses[1].eyeY, chargeR, timeSec, chargeR >= 0.92);
  }

  for (const p of poses) {
    // 按 3/4 俯视纵深分前后层：位于身体后上方（y < 1）绘于机器人之后，其余绘于前方，绝不突兀糊脸！
    const belongsToLayer = p.y < 1 ? 'back' : 'front';
    if (belongsToLayer !== layer) continue;

    // 1. 先拉出连接肩部线轴与巨拳尾环的【绷紧红毛线】
    drawTautYarnCord(ctx, p.anchorX, p.anchorY, p.eyeX, p.eyeY, tension, timeSec, isHot || p.isStriking);

    // 2. 巨拳蓄力/轰击炽热光晕
    drawGlowStamp(
      ctx,
      p.x,
      p.y,
      (isHot || p.isStriking ? 28 : 19) * p.scale,
      isHot ? 'rgba(255, 218, 102, 0.72)' : 'rgba(255, 92, 108, 0.42)'
    );

    // 3. 渲染 16-bit 定制【缠红线黄铜重拳套】精灵（左/右拳按 side 纵向镜像，拇指始终自然朝内！）
    const spr = sprites.weaponTautGauntlet;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(weaponAng);
    const flipY = p.side === 1 ? -1 : 1;
    ctx.scale(p.scale, p.scale * flipY);
    if (spr && spr.complete && spr.naturalWidth > 0) {
      const sz = 36;
      const drawSrc = chargeR >= 0.95 && Math.sin(timeSec * 24) > 0.25 ? getTintedSprite(spr, 'flash') : spr;
      ctx.drawImage(drawSrc, -sz / 2, -sz / 2, sz, sz);
    } else {
      ctx.fillStyle = '#c98a3a';
      ctx.strokeStyle = '#3a1a10';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-14, -10, 28, 20, 7);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#e84855';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, -9);
      ctx.lineTo(4, 9);
      ctx.moveTo(4, -9);
      ctx.lineTo(-6, 9);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * 武器样式 2：飞梭 · 牵线织针（身后弧形悬浮余针列阵，全部实时指向光标并连细红丝；满针时亮起青金收线环！）
 */
function drawShuttleNeedleWeaponLayer(
  ctx: CanvasRenderingContext2D,
  layer: 'back' | 'front',
  timeSec: number,
  bodyAngle: number,
  strideBob: number,
  motion?: CourierMotionOpts
): void {
  const readyCount = Math.max(0, motion?.shuttleReadyCount ?? 3);
  const aimAng = motion?.aimAngle ?? bodyAngle;
  const fullFlash = motion?.shuttleFullPinFlash ?? 0;

  // 全部织针均已钉入战场时：在机器人四周显示旋转青金「右键收线」张力光环！
  if (readyCount === 0) {
    if (layer === 'back') {
      const pulse = 1 + Math.sin(timeSec * (fullFlash > 0 ? 18 : 8)) * 0.08;
      ctx.save();
      ctx.strokeStyle = fullFlash > 0 ? 'rgba(0, 245, 212, 0.92)' : 'rgba(255, 209, 102, 0.65)';
      ctx.lineWidth = fullFlash > 0 ? 3.2 : 2.2;
      ctx.setLineDash(DASH_8_6);
      ctx.beginPath();
      ctx.arc(0, -2 - strideBob * 0.5, 26 * pulse, timeSec * 3.4, timeSec * 3.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);
      ctx.restore();
    }
    return;
  }

  const spread = Math.min(1.85, 0.52 * (readyCount - 1));
  const baseBackAng = aimAng + Math.PI;
  const spr = sprites.weaponShuttleNeedle;

  for (let i = 0; i < readyCount; i++) {
    const t = readyCount === 1 ? 0 : i / (readyCount - 1) - 0.5;
    const slotAng = baseBackAng + t * spread;
    const hover = Math.sin(timeSec * 4.8 + i * 1.35) * 2.8;
    const orbitR = 30 + Math.abs(t) * 3;
    const nx = Math.cos(slotAng) * orbitR;
    const ny = Math.sin(slotAng) * orbitR - 4 - strideBob * 0.5 + hover;

    const belongsToLayer = ny < 2 ? 'back' : 'front';
    if (belongsToLayer !== layer) continue;

    // 细红丝从机器人背部线轴连至每枚悬浮金针的针尾
    const tailX = nx - Math.cos(aimAng) * 11;
    const tailY = ny - Math.sin(aimAng) * 11;
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 72, 85, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -4 - strideBob * 0.5);
    ctx.quadraticCurveTo((tailX) * 0.5, (tailY - 4) * 0.5 + 4, tailX, tailY);
    ctx.stroke();
    ctx.restore();

    drawGlowStamp(ctx, nx, ny, 14, 'rgba(255, 214, 110, 0.36)');

    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(aimAng);
    if (spr && spr.complete && spr.naturalWidth > 0) {
      ctx.drawImage(spr, -16, -8, 32, 16);
    } else {
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#3a1c11';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -4.5);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * 武器样式 3：织环 · 冰舞围巾（绕身旋转鎏金织梭挂坠 + 淡金织环光轨，随织步就绪/冰舞心流加速律动！）
 */
function drawLoopScarfCharmLayer(
  ctx: CanvasRenderingContext2D,
  layer: 'back' | 'front',
  timeSec: number,
  strideBob: number,
  motion?: CourierMotionOpts
): void {
  const flowBoost = motion?.loopFlowActive ? 1.85 : 1.0;
  const slideReady = Boolean(motion?.weaveSlideReady);
  const orbitAng = timeSec * 2.4 * flowBoost;
  const ox = Math.cos(orbitAng) * 26;
  const oy = Math.sin(orbitAng) * 14 - 5 - strideBob * 0.5;

  // 淡金环绕丝轨（绘于底层）
  if (layer === 'back') {
    ctx.save();
    ctx.strokeStyle = slideReady ? 'rgba(255, 209, 102, 0.34)' : 'rgba(232, 72, 85, 0.22)';
    ctx.lineWidth = slideReady ? 1.8 : 1.3;
    ctx.beginPath();
    ctx.ellipse(0, -5 - strideBob * 0.5, 26, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const belongsToLayer = oy < 0 ? 'back' : 'front';
  if (belongsToLayer !== layer) return;

  // 短尾淡金红轨迹弧
  ctx.save();
  ctx.strokeStyle = slideReady ? 'rgba(255, 214, 110, 0.65)' : 'rgba(255, 117, 143, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let s = 0; s <= 5; s++) {
    const a = orbitAng - s * 0.14;
    const tx = Math.cos(a) * 26;
    const ty = Math.sin(a) * 14 - 5 - strideBob * 0.5;
    if (s === 0) ctx.moveTo(tx, ty);
    else ctx.lineTo(tx, ty);
  }
  ctx.stroke();
  ctx.restore();

  drawGlowStamp(
    ctx,
    ox,
    oy,
    slideReady ? 16 : 11,
    slideReady ? 'rgba(255, 209, 102, 0.55)' : 'rgba(255, 93, 143, 0.36)'
  );

  const spr = sprites.weaponLoopCharm;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(Math.sin(timeSec * 3.2) * 0.25);
  if (spr && spr.complete && spr.naturalWidth > 0) {
    ctx.drawImage(spr, -11, -11, 22, 22);
  } else {
    fillPixelCircle(ctx, 0, 0, 5.5, '#ffd166');
    fillPixelCircle(ctx, 0, 0, 3.0, '#e84855');
  }
  ctx.restore();
}

/**
 * 绘制高俯视角铜壳发条机器人 UNIT-143（v5.4 全面武器美学升级）：
 * - 冲刺/滑闪 4 帧铜金像素残影 + 真实角速度压弯倾侧 + 弹性挤压拉伸/后坐力
 * - 彻底移除突兀直线短红绳，保留精灵自带手绘红围巾与背部线轴
 * - 三把红毛线武器专属在身 3D 纵深样式：绷弦缠红线黄铜巨拳、飞梭弧形悬浮金针列阵、织环绕身鎏金织梭挂坠
 */
export function drawTopDownCourier(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  vel: Vec2,
  timeSec: number,
  isDashing: boolean,
  isFrozenStatue: boolean,
  invulnBlink: boolean,
  isIronFistMode = false,
  missingModulesCount = 0,
  animPhase = 0,
  isLowHeartOverdrive = false,
  isMoving = true,
  motion?: CourierMotionOpts
): void {
  const len = Math.hypot(vel.x, vel.y) || 1;
  const dx = vel.x / len;
  const dy = vel.y / len;
  const angle = Math.atan2(dy, dx);
  const sheet = sprites.unit143Sheet;
  const activeWeapon: WeaponFormId = motion?.weapon ?? (isIronFistMode ? 'taut_fist' : 'loop_scarf');
  const deathProgress = Math.max(0, Math.min(1, motion?.deathProgress ?? 0));
  const isDying = deathProgress > 0;
  const deathFallSide: -1 | 1 = motion?.deathFallSide ?? (dx < -0.15 ? -1 : 1);

  // 1. 冲刺/滑闪铜金像素轮廓残影（世界坐标层，位于本体下方）
  if (motion?.afterimages && motion.afterimages.length > 0 && !isFrozenStatue && !isDying) {
    for (const ai of motion.afterimages) {
      const t = Math.max(0, ai.life / Math.max(0.01, ai.maxLife));
      ctx.save();
      ctx.translate(ai.x, ai.y);
      drawGlowStamp(ctx, 0, -2, 24 * t + 8, ai.tint, undefined, t * 0.34);
      ctx.globalAlpha = t * 0.42;
      if (sheet && sheet.complete && sheet.naturalWidth > 0) {
        drawWalkSheetFrame(
          ctx,
          getTintedSprite(sheet, 'flash'),
          ai.angle,
          ai.animPhase,
          56,
          56,
          -2,
          1.05,
          0.95,
          ai.bankAngle
        );
      }
      ctx.restore();
    }
  }

  ctx.save();
  const rx = motion?.recoilX ?? 0;
  const ry = motion?.recoilY ?? 0;
  ctx.translate(pos.x + rx, pos.y + ry);
  if (invulnBlink && !isDying) ctx.globalAlpha = 0.45;
  const tintMode: SpriteTintMode = isDying
    ? deathProgress < 0.14
      ? 'flash'
      : deathProgress >= 0.46
      ? 'ash'
      : 'none'
    : isFrozenStatue
    ? 'frozen'
    : 'none';

  // 人物心灯熄灭专属死亡动作（0..0.18 颤抖失衡 → 0.18..0.52 倾倒落雪 → 0.52..1.0 余搏熄灭 + 细烟升起）
  if (isDying) {
    const recoilT = Math.min(1, deathProgress / 0.18);
    const fallRaw = Math.max(0, Math.min(1, (deathProgress - 0.16) / 0.36));
    const fallEase = 1 - Math.pow(1 - fallRaw, 3);
    const staggerWobble =
      deathProgress < 0.22 ? Math.sin(deathProgress * 95) * 0.24 * (1 - recoilT * 0.65) : 0;
    const collapseTilt = deathFallSide * fallEase * 1.16 + staggerWobble;
    const dropY = fallEase * 11 - (deathProgress < 0.18 ? Math.sin(recoilT * Math.PI) * 5.5 : 0);
    const bodySx = 1 + fallEase * 0.1;
    const bodySy = 1 - fallEase * 0.16;

    // 倒地压平的雪地阴影
    ctx.fillStyle = 'rgba(12, 18, 34, 0.44)';
    ctx.beginPath();
    ctx.ellipse(deathFallSide * fallEase * 6, 14 + fallEase * 2, 19 + fallEase * 9, 9.5 + fallEase * 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 散落在身侧雪面上的那缕红围巾尾（即便发条停摆，红围巾仍在风雪里留着一点暖色）
    if (fallEase > 0.18) {
      const scarfAlpha = Math.min(0.92, fallEase * 1.1);
      const flutter = Math.sin(timeSec * 3.8) * 2.4;
      ctx.save();
      ctx.globalAlpha = scarfAlpha;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#48121e';
      ctx.lineWidth = 7.2;
      ctx.beginPath();
      ctx.moveTo(-deathFallSide * 4, 8 + fallEase * 4);
      ctx.quadraticCurveTo(
        -deathFallSide * (18 + fallEase * 10),
        12 + flutter * 0.5,
        -deathFallSide * (28 + fallEase * 14),
        15 + flutter
      );
      ctx.stroke();
      ctx.strokeStyle = '#e84855';
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.restore();
    }

    // 主体倾倒机壳（零 ctx.filter，按阶段平滑切至 flash → normal → ash）
    if (sheet && sheet.complete && sheet.naturalWidth > 0) {
      drawWalkSheetFrame(
        ctx,
        getTintedSprite(sheet, tintMode),
        Math.PI / 2,
        0,
        60,
        60,
        dropY,
        bodySx,
        bodySy,
        collapseTilt
      );
    } else if (sprites.unit143Robot) {
      ctx.save();
      ctx.translate(0, dropY);
      ctx.rotate(collapseTilt);
      ctx.scale(bodySx, bodySy);
      ctx.drawImage(getTintedSprite(sprites.unit143Robot, tintMode), -28, -34, 56, 56);
      ctx.restore();
    }

    // 胸口 <3 心灯最后两声微弱余搏（~0.35 & ~0.57），随后彻底熄灭化作青灰细烟
    const beat1 = Math.max(0, 1 - Math.abs(deathProgress - 0.35) / 0.11);
    const beat2 = Math.max(0, 1 - Math.abs(deathProgress - 0.57) / 0.11) * 0.62;
    const emberLevel = Math.max(beat1, beat2, Math.max(0, 1 - deathProgress / 0.25) * 0.85);
    const chestX = deathFallSide * (fallEase * 12);
    const chestY = 3 + fallEase * 7;

    if (emberLevel > 0.04) {
      drawGlowStamp(
        ctx,
        chestX,
        chestY,
        14 + emberLevel * 18,
        'rgba(255, 93, 143, 0.72)',
        'rgba(255, 209, 102, 0.34)',
        emberLevel
      );
      fillPixelCircle(ctx, chestX, chestY, 3.2 + emberLevel * 2.2, '#ff5d8f');
      fillPixelCircle(ctx, chestX, chestY, 1.8 + emberLevel * 1.1, '#fff3b0');
    } else {
      fillPixelCircle(ctx, chestX, chestY, 4.2, 'rgba(54, 66, 86, 0.82)');
    }

    // 熄灯后从胸口缓缓升起的像素余烟（纯几何零渐变）
    if (deathProgress > 0.42) {
      const smokeT = (deathProgress - 0.42) / 0.58;
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const wispP = (smokeT * 1.4 + i * 0.31) % 1;
        const wx = chestX + Math.sin(timeSec * 2.6 + i * 2.1) * (4 + wispP * 8);
        const wy = chestY - 6 - wispP * 34;
        const wr = 2.6 + wispP * 3.8;
        ctx.globalAlpha = (1 - wispP) * 0.42 * (1 - smokeT * 0.45);
        fillPixelCircle(ctx, wx, wy, wr, '#cbd8e8');
      }
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // 残心炽热 (<3 Overdrive)：当心灯 < 3 时，脚下泛起温暖的绯红心跳脉冲光环！
  if (isLowHeartOverdrive && !isFrozenStatue) {
    const beat = 0.55 + Math.pow(Math.max(0, Math.sin(timeSec * 5.2)), 4) * 0.45;
    drawGlowStamp(ctx, 0, 2, 36 * beat + 10, 'rgba(255, 93, 143, 0.36)', 'rgba(255, 209, 102, 0.18)');
  }

  const movingNow = !isFrozenStatue && (isMoving || isDashing);
  const phase = movingNow ? (animPhase > 0 ? animPhase : timeSec * (isDashing ? 16 : 9)) : 0;
  const idleBreath = !movingNow && !isFrozenStatue ? Math.sin(timeSec * 3.4) * 0.028 : 0;
  const strideBob = movingNow
    ? Math.abs(Math.sin(phase)) * (isDashing ? 4.8 : 3.1)
    : !isFrozenStatue
    ? Math.sin(timeSec * 3.4) * 0.9
    : 0;

  const bank = motion?.bankAngle ?? (movingNow ? dx * (isDashing ? 0.17 : 0.09) : 0);
  const chargeShake = motion?.isChargingFist ? Math.sin(timeSec * 46) * (0.04 + (motion.fistChargeRatio ?? 0) * 0.06) : 0;
  const leanTilt = isFrozenStatue ? 0 : bank + chargeShake;

  const sq = motion?.squash ?? 0;
  const strideSquash = movingNow ? Math.sin(phase * 2) * 0.045 : 0;
  const sx = (isDashing ? 1.08 : 1) * (1 - sq * 0.55 - strideSquash - idleBreath * 0.6);
  const sy = (isDashing ? 0.93 : 1) * (1 + sq * 0.65 + strideSquash + idleBreath);

  // 冰面接触阴影 + 冰刀反光刃芒
  const shScale = 1 - Math.max(0, strideBob) * 0.028;
  ctx.fillStyle = 'rgba(18, 26, 46, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 18 * shScale, 9.5 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (movingNow && !isFrozenStatue) {
    ctx.strokeStyle = isDashing ? 'rgba(255, 243, 176, 0.85)' : 'rgba(224, 251, 252, 0.55)';
    ctx.lineWidth = isDashing ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(-dx * 16 - dy * 4, 12 - dy * 12 + dx * 4);
    ctx.lineTo(-dx * 4 - dy * 4, 12 - dy * 3 + dx * 4);
    ctx.moveTo(-dx * 16 + dy * 4, 12 - dy * 12 - dx * 4);
    ctx.lineTo(-dx * 4 + dy * 4, 12 - dy * 3 - dx * 4);
    ctx.stroke();
  }

  // 2. 三武器【背面纵深层】（位于机器人后方的拳套、悬浮针、绕身织梭与拉弓红弦，绝不糊脸！）
  if (!isFrozenStatue) {
    if (activeWeapon === 'taut_fist') {
      drawTautFistWeaponLayer(ctx, 'back', timeSec, angle, strideBob, motion);
    } else if (activeWeapon === 'shuttle_needle') {
      drawShuttleNeedleWeaponLayer(ctx, 'back', timeSec, angle, strideBob, motion);
    } else {
      drawLoopScarfCharmLayer(ctx, 'back', timeSec, strideBob, motion);
    }
  }

  // 主体机器人精灵（自带精致手绘红围巾、头顶黄铜发条钥匙与背部红线轴）
  if (sheet && sheet.complete && sheet.naturalWidth > 0) {
    drawWalkSheetFrame(
      ctx,
      getTintedSprite(sheet, tintMode),
      isFrozenStatue ? Math.PI / 2 : angle,
      phase,
      60,
      60,
      -strideBob,
      sx,
      sy,
      leanTilt
    );
  } else if (sprites.unit143Robot) {
    ctx.save();
    ctx.translate(0, -strideBob);
    ctx.rotate(leanTilt);
    ctx.scale((dx < -0.18 ? -1 : 1) * sx, sy);
    ctx.drawImage(getTintedSprite(sprites.unit143Robot, tintMode), -28, -34, 56, 56);
    ctx.restore();
  }

  // 3. 头顶原生黄铜发条钥匙的精致流光闪烁（不再叠加第二把粗黑描边假发条）
  if (!isFrozenStatue) {
    const keyAng = motion?.windupAngle ?? timeSec * 4;
    const glint = Math.sin(keyAng * 2);
    if (glint > 0.45 || isDashing) {
      const gx = Math.cos(keyAng) * 7 + Math.sin(leanTilt) * 12;
      const gy = -32 - strideBob;
      const r = isDashing ? 3.2 : 2.2;
      ctx.save();
      ctx.strokeStyle = '#fff9d6';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx - r * 1.5, gy);
      ctx.lineTo(gx + r * 1.5, gy);
      ctx.moveTo(gx, gy - r * 1.5);
      ctx.lineTo(gx, gy + r * 1.5);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. 胸口活体 <3 心炉暖光脉动（正面/侧面可见，连击/残心时更炽热！）
  if (!isFrozenStatue && dy > -0.45) {
    const beatRate = isLowHeartOverdrive ? 7.2 : 3.8 + Math.min(3, (motion?.comboCount ?? 0) * 0.6);
    const beatPulse = 0.55 + Math.pow(Math.max(0, Math.sin(timeSec * beatRate)), 3) * 0.45;
    const chestX = dx * 5;
    const chestY = -1 - strideBob;
    drawGlowStamp(
      ctx,
      chestX,
      chestY,
      15 + beatPulse * 8,
      isLowHeartOverdrive ? 'rgba(255, 93, 143, 0.58)' : 'rgba(255, 209, 102, 0.44)',
      undefined,
      beatPulse
    );
  }

  // 5. 三武器【前景纵深层】（位于机器人前方的巨拳、悬浮织针与绕身鎏金织梭挂坠）
  if (!isFrozenStatue) {
    if (activeWeapon === 'taut_fist') {
      drawTautFistWeaponLayer(ctx, 'front', timeSec, angle, strideBob, motion);
    } else if (activeWeapon === 'shuttle_needle') {
      drawShuttleNeedleWeaponLayer(ctx, 'front', timeSec, angle, strideBob, motion);
    } else {
      drawLoopScarfCharmLayer(ctx, 'front', timeSec, strideBob, motion);
    }
  }

  // 终局 P2 关机冰封态：覆盖熄灭心灯暗霜
  if (isFrozenStatue) {
    fillPixelCircle(ctx, 0, 2, 5.5, 'rgba(65, 92, 118, 0.85)');
  }

  // 卸载零件越多，机身越容易迸出细微残缺火星
  if (missingModulesCount >= 2 && !isFrozenStatue && Math.sin(timeSec * 18 + pos.x) > 0.68) {
    fillPixelCircle(ctx, 11, -6, 2.5, '#72efdd');
    fillPixelCircle(ctx, -11, 2, 2.1, '#ffd166');
  }

  ctx.restore();
}

/**
 * 绘制全部 10 类高俯视像素怪兽（全部面朝追踪目标 + 真实步态/弹跳/攻击前摇）
 */
export function drawTopDownEnemy(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  targetPos: Vec2,
  timeSec: number,
  hasColor: boolean,
  allEnemies?: Enemy[],
  enemyById?: Map<number, Enemy>
): void {
  ctx.save();
  ctx.translate(e.x + (e.hitRecoilX ?? 0), e.y + (e.hitRecoilY ?? 0));

  const ang = e.facingAngle ?? Math.atan2(targetPos.y - e.y, targetPos.x - e.x);
  const phase = e.animPhase ?? timeSec * 6 + e.id;
  const hitSq = e.squashAmt ?? 0;

  // v6.0 棱镜折光蛛卫：向连线队友拉出致伤寒晶激光束（O(1) 哈希表查找替代 O(N²) 遍历）
  if (e.kind === 'prism_weaver' && e.beamTargetId) {
    const mate = enemyById
      ? enemyById.get(e.beamTargetId)
      : allEnemies?.find((o) => o.id === e.beamTargetId && o.hp > 0);
    if (mate && mate.hp > 0) {
      const mx = mate.x - e.x;
      const my = mate.y - e.y;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0, 245, 212, 0.34)';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(mx, my);
      ctx.stroke();

      ctx.strokeStyle = '#72efdd';
      ctx.lineWidth = 3.6;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.setLineDash(DASH_8_6);
      ctx.lineDashOffset = -((timeSec * 42) % 14);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);
      ctx.lineDashOffset = 0;
      ctx.restore();
    }
  }

  // v6.0 镜影自我（自己打自己）：绘制它的幽蓝冰霜围巾轨迹、蓝色重拳蓄力扇形与钉场冰蓝飞针！
  if (e.kind === 'mirror_self') {
    if (e.mirrorScarfTrail && e.mirrorScarfTrail.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0, 180, 216, 0.38)';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(e.mirrorScarfTrail[0].x - e.x, e.mirrorScarfTrail[0].y - e.y);
      for (let i = 1; i < e.mirrorScarfTrail.length; i++) {
        ctx.lineTo(e.mirrorScarfTrail[i].x - e.x, e.mirrorScarfTrail[i].y - e.y);
      }
      ctx.lineTo(0, 0);
      ctx.stroke();

      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.strokeStyle = '#e0fbfc';
      ctx.lineWidth = 2;
      ctx.setLineDash(DASH_7_5);
      ctx.lineDashOffset = -((timeSec * 38) % 12);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);
      ctx.lineDashOffset = 0;
      ctx.restore();
    }

    if ((e.mirrorFistTelegraph ?? 0) > 0) {
      const p = 1 - Math.min(1, (e.mirrorFistTelegraph ?? 0) / 1.08);
      const fang = e.mirrorFistAngle ?? ang;
      ctx.save();
      ctx.fillStyle = `rgba(0, 245, 212, ${0.14 + p * 0.24})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 144, fang - Math.PI * 0.32, fang + Math.PI * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = p > 0.72 ? '#ff4d6d' : '#72efdd';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();
    }

    if (e.mirrorNeedles && e.mirrorNeedles.length > 0) {
      ctx.save();
      for (const mn of e.mirrorNeedles) {
        const nx = mn.x - e.x;
        const ny = mn.y - e.y;
        const p = 1 - Math.max(0, mn.timer / Math.max(0.1, mn.maxTimer));
        ctx.strokeStyle = p > 0.7 ? 'rgba(255, 77, 109, 0.85)' : 'rgba(0, 245, 212, 0.78)';
        ctx.lineWidth = 2.6 + p * 2.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        ctx.fillStyle = '#00f5d4';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(nx, ny, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(nx, ny, 16 * Math.max(0.25, 1 - p * 0.75), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // v6.0 寒晶自爆甲虫：引信倒计时爆破圈预警！
  if (e.kind === 'frost_bomber' && (e.bomberFuseTimer ?? 0) > 0) {
    const p = 1 - Math.max(0, (e.bomberFuseTimer ?? 0) / Math.max(0.1, e.bomberFuseMax ?? 0.85));
    ctx.save();
    ctx.fillStyle = `rgba(255, 107, 53, ${0.16 + p * 0.34})`;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p > 0.65 ? '#ff3355' : '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(10, 96 * (1 - p)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // v6.0 蓄力震波/拖曳红金预警环（报时铜傀 / 霜灯钟守 / 霜镰行刑官）
  if ((e.bellTelegraph ?? 0) > 0) {
    const maxT = e.kind === 'pendulum_golem' ? 0.72 : 1.05;
    const p = 1 - Math.max(0, (e.bellTelegraph ?? 0) / maxT);
    const rad = e.kind === 'frost_executioner' ? 130 : 114;
    ctx.save();
    ctx.fillStyle = `rgba(255, 77, 109, ${0.1 + p * 0.24})`;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p > 0.7 ? '#ff4d6d' : '#ffd166';
    ctx.lineWidth = 2.8;
    ctx.setLineDash(DASH_8_6);
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    ctx.restore();
  }

  // 守门小 Boss / 17 类生态怪前置动态层（蛇形冰尾、幽灵飘带、重犀/剪蟹风切、史莱姆涟漪、雪貂潜雪隧道）
  if (e.isMiniBoss) {
    drawMiniBossPreLayer(ctx, e, timeSec, hasColor);
  } else {
    drawMonsterPreLayer(ctx, e, ang, phase, timeSec, hasColor);
  }

  // 1. 攻击/冲锋红线预警（剪刀蟹、裁缝蛛王、霜壳重犀、霜锥投射灵）
  if (
    (e.kind === 'scissor_crab' || e.kind === 'tailor_spider') &&
    e.chargeTimer < 0.9 &&
    e.chargeTimer > 0
  ) {
    const cAng = Math.atan2(e.chargeDirY, e.chargeDirX);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(cAng) * 205, Math.sin(cAng) * 205);
    ctx.setLineDash(DASH_8_6);
    ctx.strokeStyle = hasColor ? '#ff3355' : '#ffffff';
    ctx.lineWidth = e.kind === 'tailor_spider' ? 4 : 3;
    ctx.stroke();
    ctx.restore();
  }

  if ((e.kind === 'frost_rhino' || e.kind === 'mirror_husk') && e.lungeTelegraph && e.lungeTelegraph > 0) {
    const cAng = Math.atan2(e.chargeDirY, e.chargeDirX);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(cAng) * 185, Math.sin(cAng) * 185);
    ctx.setLineDash(DASH_6_5);
    ctx.strokeStyle =
      e.kind === 'mirror_husk'
        ? `rgba(0, 245, 212, ${0.45 + e.lungeTelegraph * 0.52})`
        : `rgba(255, 110, 72, ${0.42 + e.lungeTelegraph * 0.55})`;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();
  }

  // 裂湖寒螭破冰跃击预警法阵
  if (e.kind === 'abyssal_ice_eel' && e.submerged && e.emergePos) {
    ctx.save();
    ctx.translate(e.emergePos.x - e.x, e.emergePos.y - e.y);
    const p = 1 - Math.max(0, (e.submergeTimer ?? 0) / 1.1);
    ctx.fillStyle = `rgba(72, 202, 228, ${0.18 + p * 0.25})`;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 56 * Math.max(0.15, 1 - p * 0.8), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 雪崩巨像风核吸聚向心漩涡
  if (e.kind === 'avalanche_warden' && (e.suctionTimer ?? 0) > 0) {
    ctx.save();
    for (let r = 0; r < 3; r++) {
      const rr = Math.max(8, 140 - ((((timeSec * 120 + r * 46) % 120) + 120) % 120));
      ctx.strokeStyle = 'rgba(114, 239, 221, 0.52)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, rr, timeSec * 4 + r, timeSec * 4 + r + 2.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (e.kind === 'icicle_caster' && e.aimTelegraph && e.aimTelegraph > 0) {
    const aimAng = Math.atan2(
      (e.aimTargetY ?? targetPos.y) - e.y,
      (e.aimTargetX ?? targetPos.x) - e.x
    );
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(aimAng) * 265, Math.sin(aimAng) * 265);
    ctx.setLineDash(DASH_6_5);
    ctx.strokeStyle = `rgba(255, 77, 109, ${0.4 + e.aimTelegraph * 0.6})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  // 2. 冰面贴地接触阴影（史莱姆/雪团腾空跳起时阴影动态缩小！）
  const hopAir =
    e.kind === 'slime'
      ? Math.max(0, Math.sin(phase)) * 7.5
      : e.kind === 'split_snowball' || e.kind === 'mini_snowball'
      ? Math.abs(Math.sin(phase)) * 4.8
      : e.kind === 'fire_eater_yeti'
      ? Math.abs(Math.sin(phase)) * 4.5
      : 0;
  const shadowScale = Math.max(0.72, 1 - hopAir * 0.032);
  ctx.fillStyle = 'rgba(18, 26, 46, 0.30)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    e.radius * 0.62,
    e.radius * 0.96 * shadowScale,
    e.radius * 0.56 * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // 离屏像素着色模式（彻底告别每帧 ctx.filter GPU 管线冲洗掉帧与闪退！）
  const tint: SpriteTintMode =
    e.flashTimer > 0 ? 'flash' : !hasColor ? 'grayscale' : e.frozenTimer > 0 ? 'frozen' : 'none';

  // 3. 统一纯俯视 360° 平滑旋转精灵渲染（全部怪物与 Boss 随 facingAngle 实转向，告别单调 2D 纸片感！）
  const drawRotatedTopDown = (
    img: HTMLImageElement | null,
    dim: number,
    rotOffset = -Math.PI / 2,
    wiggle = 0,
    scaleX = 1,
    scaleY = 1,
    liftY = 0
  ) => {
    if (!img || !img.complete || img.naturalWidth <= 0) return false;
    ctx.save();
    if (liftY !== 0) ctx.translate(0, liftY);
    ctx.rotate(ang + rotOffset + wiggle);
    ctx.scale(scaleX * (1 - hitSq * 0.45), scaleY * (1 + hitSq * 0.45));
    ctx.drawImage(getTintedSprite(img, tint), -dim * 0.5, -dim * 0.5, dim, dim);
    ctx.restore();
    return true;
  };

  if (e.kind === 'slime') {
    const hopSin = Math.sin(phase);
    const sx = hopSin > 0 ? 0.92 : 1.08;
    const sy = hopSin > 0 ? 1.09 : 0.92;
    if (!drawRotatedTopDown(sprites.slimeTd, 44, -Math.PI / 2, Math.sin(phase) * 0.08, sx, sy, -hopAir)) {
      if (sprites.slimeSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.slimeSheet, tint), ang, phase, 42, 42, -hopAir, sx, sy, 0);
    }
  } else if (e.kind === 'wisp') {
    const hover = Math.sin(timeSec * 6.5 + e.id) * 3.2;
    if (!drawRotatedTopDown(sprites.wispTd, 48, -Math.PI / 2, Math.sin(phase * 1.4) * 0.1, 1, 1, hover - 2)) {
      if (sprites.wispSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.wispSheet, tint), ang, phase, 44, 44, hover - 2, 1, 1, 0);
    }
  } else if (e.kind === 'split_snowball' || e.kind === 'mini_snowball') {
    const dim = e.kind === 'mini_snowball' ? 30 : 52;
    const sq = Math.sin(phase * 1.2) * 0.07;
    if (!drawRotatedTopDown(sprites.splitSnowballTd, dim, -Math.PI / 2, Math.sin(phase) * 0.12, 1 - sq, 1 + sq, -hopAir)) {
      if (sprites.splitSnowballSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.splitSnowballSheet, tint), ang, phase, dim, dim, -hopAir, 1 - sq, 1 + sq, 0);
    }
  } else if (e.kind === 'frost_priest') {
    const hover = Math.sin(timeSec * 5.2 + e.id) * 3.2;
    const castPulse = e.skillTimer < 0.8 ? 1 + Math.sin(timeSec * 28) * 0.08 : 1;
    if (!drawRotatedTopDown(sprites.frostPriestTd, 58, -Math.PI / 2, Math.sin(phase) * 0.08, castPulse, castPulse, hover - 2)) {
      if (sprites.frostPriestSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.frostPriestSheet, tint), ang, phase, 58, 58, hover - 3, castPulse, castPulse, 0);
    }
  } else if (e.kind === 'fire_eater_yeti') {
    const stompSway = Math.sin(phase) * 0.1;
    if (!drawRotatedTopDown(sprites.fireEaterYetiTd, 110, -Math.PI / 2, stompSway, 1, 1, -hopAir)) {
      if (sprites.fireEaterYetiSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.fireEaterYetiSheet, tint), ang, phase, 108, 108, -hopAir, 1, 1, stompSway);
    }
  } else if (e.kind === 'lantern_warden') {
    const sway = (e.bellTelegraph ?? 0) > 0 ? Math.sin(timeSec * 36) * 0.1 : Math.sin(phase) * 0.08;
    drawRotatedTopDown(sprites.lanternWarden, 106, -Math.PI / 2, sway, 1, 1, -Math.abs(Math.sin(phase)) * 2.8);
  } else if (e.kind === 'mirror_self') {
    const tilt = e.mirrorMode === 'loop' ? Math.sin(phase * 1.4) * 0.14 : (e.mirrorFistTelegraph ?? 0) > 0 ? Math.sin(timeSec * 40) * 0.08 : Math.sin(phase) * 0.08;
    const stretch = (e.mirrorFistTelegraph ?? 0) > 0 ? 1.08 : 1.0;
    drawRotatedTopDown(sprites.mirrorSelf, 78, -Math.PI / 2, tilt, stretch, 1 / stretch, -Math.abs(Math.sin(phase)) * 2.5);
  } else if (e.kind === 'frost_executioner') {
    const spinExtra = e.duelStance === 'guard_counter' ? timeSec * 12 : Math.sin(phase * 1.4) * 0.12;
    drawRotatedTopDown(sprites.frostExecutioner, 112, -Math.PI / 2, spinExtra, 1, 1, Math.sin(timeSec * 6) * 3);
  } else if (e.kind === 'frost_bomber') {
    const fusePulse = (e.bomberFuseTimer ?? 0) > 0 ? 1 + Math.sin(timeSec * 34) * 0.14 : 1;
    drawRotatedTopDown(sprites.frostBomber, 54, -Math.PI / 2, Math.sin(phase * 2.2) * 0.12, fusePulse, fusePulse, 0);
  } else if (e.kind === 'prism_weaver') {
    drawRotatedTopDown(sprites.prismWeaver, 58, -Math.PI / 2, Math.sin(phase * 1.8) * 0.09, 1, 1, 0);
  } else if (e.kind === 'frost_rhino' && sprites.frostRhino) {
    // v5.2 高质感霜钢黄铜战犀：蓄力剧烈刨地抖动 + 冲锋拉长 + 360° 实转向！
    ctx.save();
    const waddle = e.lungeTelegraph ? Math.sin(timeSec * 44) * 0.14 : Math.sin(phase * 1.4) * 0.11;
    const strideShift = Math.sin(phase * 2.8) * 2.0;
    ctx.rotate(ang - Math.PI / 2 + waddle);
    const stretch = e.chargeTimer <= 0 ? 1.15 : 1;
    ctx.scale((1 / stretch) * (1 - hitSq * 0.45), stretch * (1 + hitSq * 0.45));
    ctx.drawImage(getTintedSprite(sprites.frostRhino, tint), -32, -32 + strideShift, 64, 64);
    ctx.restore();
  } else if (e.kind === 'tailor_spider' && sprites.tailorSpider) {
    // v5.2 高质感冰晶黄铜裁缝蛛王：蓄力蜷伏压缩 + 冲刺前倾拉伸 + 360° 实转向锁敌！
    ctx.save();
    const isCharging = e.chargeTimer < 0.92 && e.chargeTimer > 0;
    const isLunging = e.chargeTimer <= 0;
    const crawlWiggle = isCharging
      ? Math.sin(timeSec * 38) * 0.11
      : Math.sin(phase * 1.9) * 0.08;
    const coilX = isCharging ? 1.09 : isLunging ? 0.9 : 1 + Math.sin(phase * 2) * 0.04;
    const coilY = isCharging ? 0.91 : isLunging ? 1.12 : 1 - Math.sin(phase * 2) * 0.04;
    ctx.rotate(ang - Math.PI / 2 + crawlWiggle);
    ctx.scale(coilX * (1 - hitSq * 0.5), coilY * (1 + hitSq * 0.5));
    ctx.drawImage(getTintedSprite(sprites.tailorSpider, tint), -53, -53, 106, 106);
    if (isCharging) {
      fillPixelCircle(ctx, -18, 38, 4.5, 'rgba(255, 51, 85, 0.88)');
      fillPixelCircle(ctx, 18, 38, 4.5, 'rgba(255, 51, 85, 0.88)');
    }
    ctx.restore();
  } else if (e.kind === 'scissor_crab' && sprites.scissorCrab) {
    // scissor_crab.png 双钳朝正北 (-Y) → 按 (facingAngle + PI/2) 360° 实转向对准玩家！
    ctx.save();
    const scuttle = e.chargeTimer < 0.9 && e.chargeTimer > 0
      ? Math.sin(timeSec * 40) * 0.14
      : Math.sin(phase * 2.1) * 0.12;
    const lungeScale = e.chargeTimer <= 0 ? 1.1 : 1;
    ctx.rotate(ang + Math.PI / 2 + scuttle);
    ctx.scale(1 / lungeScale, lungeScale);
    ctx.drawImage(getTintedSprite(sprites.scissorCrab, tint), -26, -26, 52, 52);
    ctx.restore();
  } else if (e.kind === 'icicle_caster') {
    // v5.2 高质感黄铜星盘棱镜炮台：陀螺自旋悬浮 + 4 枚外围带光尾冰锥公转（蓄力瞄准齐刷刷锁死玩家！）
    const hover = Math.sin(timeSec * 5.8 + e.id) * 3.4;
    ctx.save();
    ctx.translate(0, hover);
    if (sprites.icicleCaster) {
      ctx.save();
      ctx.rotate(timeSec * ((e.aimTelegraph ?? 0) > 0 ? 3.2 : 0.9) + e.id);
      ctx.scale(1 - hitSq * 0.45, 1 + hitSq * 0.45);
      ctx.drawImage(getTintedSprite(sprites.icicleCaster, tint), -26, -26, 52, 52);
      ctx.restore();
    }
    const aimTele = e.aimTelegraph ?? 0;
    const orbitR = aimTele > 0 ? 25 - aimTele * 5 : 25;
    for (let k = 0; k < 4; k++) {
      const orbA = timeSec * (aimTele > 0 ? 7.2 : 2.8) + (k * Math.PI) / 2;
      const sx = Math.cos(orbA) * orbitR;
      const sy = Math.sin(orbA) * orbitR;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(aimTele > 0 ? ang : orbA + Math.PI / 2);
      ctx.fillStyle = aimTele > 0 ? '#ffccd5' : '#caf0f8';
      ctx.strokeStyle = aimTele > 0 ? '#ff3355' : '#1d3557';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4.5, -3.6);
      ctx.lineTo(-4.5, 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (e.kind === 'snow_roller') {
    const sc = e.snowballScale ?? 1.0;
    const ballR = Math.max(6, 9 + (sc - 0.8) * 12);
    const bx = Math.cos(ang) * (16 + ballR * 0.62);
    const by = Math.sin(ang) * (16 + ballR * 0.62);
    const dim = e.isStageElite ? 60 : 50;
    if (!drawRotatedTopDown(sprites.snowRollerTd, dim, -Math.PI / 2, Math.sin(phase * 1.4) * 0.1, 1, 1, 0)) {
      if (sprites.snowRollerSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.snowRollerSheet, tint), ang, phase, dim, dim, 0, 1, 1, 0);
    }
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = hasColor ? '#eef7ff' : '#e6dfd0';
    ctx.strokeStyle = hasColor ? '#7bb0d4' : '#858078';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, ballR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'pine_burrower' && sprites.pineBurrower) {
    if (e.burrowed) {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#6fa8cc';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(3, -7);
      ctx.lineTo(5, 0);
      ctx.lineTo(3, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      const pounceStretch = Math.hypot(e.vx, e.vy) > 90 ? 1.15 : 1 + Math.sin(phase * 2) * 0.06;
      ctx.save();
      ctx.rotate(ang - Math.PI / 2 + Math.sin(phase * 1.8) * 0.12);
      ctx.scale((1 / pounceStretch) * (1 - hitSq * 0.45), pounceStretch * (1 + hitSq * 0.45));
      ctx.drawImage(getTintedSprite(sprites.pineBurrower, tint), -26, -26, 52, 52);
      ctx.restore();
    }
  } else if (e.kind === 'lantern_moth' && sprites.lanternMoth) {
    ctx.save();
    const wingFlap = 0.78 + Math.abs(Math.sin(timeSec * 17 + e.id)) * 0.34;
    const flutterHover = Math.sin(timeSec * 8 + e.id) * 3.5;
    ctx.translate(0, flutterHover - 2);
    ctx.rotate(ang - Math.PI / 2);
    ctx.scale(wingFlap * (1 - hitSq * 0.4), (1.06 - wingFlap * 0.08) * (1 + hitSq * 0.4));
    ctx.drawImage(getTintedSprite(sprites.lanternMoth, tint), -27, -27, 54, 54);
    ctx.restore();
  } else if (e.kind === 'ice_skater_wraith') {
    const hover = Math.sin(timeSec * 7 + e.id) * 2.8;
    if (!drawRotatedTopDown(sprites.iceSkaterWraithTd, 58, -Math.PI / 2, Math.sin(phase) * 0.1, 1, 1, hover - 2)) {
      if (sprites.iceSkaterWraithSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.iceSkaterWraithSheet, tint), ang, phase, 58, 58, hover - 2, 1, 1, 0);
    }
  } else if (e.kind === 'glacier_turtle' && sprites.glacierTurtle) {
    ctx.save();
    if ((e.flippedTimer ?? 0) > 0 && sprites.glacierTurtleFlipped) {
      ctx.rotate(Math.sin(timeSec * 16) * 0.18);
      ctx.scale(1 - hitSq * 0.4, 1 + hitSq * 0.4);
      ctx.drawImage(getTintedSprite(sprites.glacierTurtleFlipped, tint), -29, -29, 58, 58);
    } else {
      ctx.rotate(ang - Math.PI / 2 + Math.sin(phase) * 0.07);
      ctx.scale(1 - hitSq * 0.4, 1 + hitSq * 0.4);
      ctx.drawImage(getTintedSprite(sprites.glacierTurtle, tint), -29, -29, 58, 58);
      ctx.strokeStyle = 'rgba(202, 240, 248, 0.88)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 14, 19, 0.25, Math.PI - 0.25);
      ctx.stroke();
    }
    ctx.restore();
  } else if (e.kind === 'clockwork_hound' && sprites.clockworkHound) {
    ctx.save();
    const gallop = 1 + Math.sin(phase * 2.6) * 0.09;
    ctx.rotate(ang - Math.PI / 2 + Math.sin(phase * 2.2) * 0.11);
    ctx.scale((1 / gallop) * (1 - hitSq * 0.4), gallop * (1 + hitSq * 0.4));
    ctx.drawImage(getTintedSprite(sprites.clockworkHound, tint), -26, -26, 52, 52);
    ctx.restore();
  } else if (e.kind === 'pendulum_golem') {
    const marchWiggle = Math.sin(phase) * 0.09;
    if (!drawRotatedTopDown(sprites.pendulumGolemTd, 66, -Math.PI / 2, marchWiggle, 1, 1, 0)) {
      if (sprites.pendulumGolemSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.pendulumGolemSheet, tint), ang, phase, 68, 68, 0, 1, 1, marchWiggle);
    }
  } else if (e.kind === 'storm_herald') {
    const hover = Math.sin(timeSec * 5.6 + e.id) * 3.6;
    if (!drawRotatedTopDown(sprites.stormHeraldTd, 62, -Math.PI / 2, Math.sin(phase) * 0.08, 1, 1, hover - 2)) {
      if (sprites.stormHeraldSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.stormHeraldSheet, tint), ang, phase, 62, 62, hover - 3, 1, 1, 0);
    }
  } else if (e.kind === 'mirror_husk') {
    const glitchRot = (e.lungeTelegraph ?? 0) > 0 ? Math.sin(timeSec * 44) * 0.12 : Math.sin(phase) * 0.09;
    const rushStretch = e.chargeTimer <= 0 ? 1.12 : 1;
    if (!drawRotatedTopDown(sprites.mirrorHuskTd, 60, -Math.PI / 2, glitchRot, 1 / rushStretch, rushStretch, 0)) {
      if (sprites.mirrorHuskSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.mirrorHuskSheet, tint), ang, phase, 60, 60, 0, 1, 1, 0);
    }
  } else if (e.kind === 'abyssal_ice_eel' && sprites.abyssalIceEel) {
    ctx.save();
    if (e.submerged) ctx.globalAlpha = 0.42;
    const slither = Math.sin(phase * 1.6) * 0.12;
    ctx.rotate(ang - Math.PI / 2 + slither);
    ctx.scale(1 - hitSq * 0.45, 1 + hitSq * 0.45);
    ctx.drawImage(getTintedSprite(sprites.abyssalIceEel, tint), -58, -58, 116, 116);
    ctx.restore();
  } else if (e.kind === 'avalanche_warden') {
    const sucWiggle = (e.suctionTimer ?? 0) > 0 ? Math.sin(timeSec * 36) * 0.08 : Math.sin(phase) * 0.07;
    if (!drawRotatedTopDown(sprites.avalancheWardenTd, 118, -Math.PI / 2, sucWiggle, 1, 1, -Math.abs(Math.sin(phase)) * 3)) {
      if (sprites.avalancheWardenSheet) drawWalkSheetFrame(ctx, getTintedSprite(sprites.avalancheWardenSheet, tint), ang, phase, 124, 124, 0, 1, 1, sucWiggle);
    }
  } else {
    // 兜底透明单帧精灵（防止异步加载瞬帧空白）
    const fallback = sprites.splitSnowball ?? sprites.slime;
    if (fallback) {
      const dim = e.radius * 2.5;
      ctx.drawImage(getTintedSprite(fallback, tint), -dim / 2, -dim / 2, dim, dim);
    }
  }

  // 守门小 Boss 与全场 17 类生态怪后置精细关节与材质动效层
  if (e.isMiniBoss) {
    drawMiniBossPostLayer(ctx, e, ang, timeSec, hasColor);
  } else {
    drawMonsterPostLayer(ctx, e, targetPos, ang, phase, timeSec, hasColor);
  }

  // 4. 清晰直观的状态反馈叠层（冰甲菱盾、护盾、灼烧、电弧、彩墨、迷你血条）
  if (e.armorShells > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(144, 224, 239, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    for (let i = 0; i < e.armorShells; i++) {
      const px = -((e.armorShells - 1) * 9) / 2 + i * 9;
      const py = -e.radius - 11;
      ctx.fillStyle = '#1d3557';
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px + 4.5, py);
      ctx.lineTo(px, py + 5);
      ctx.lineTo(px - 4.5, py);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#90e0ef';
      ctx.beginPath();
      ctx.moveTo(px, py - 3.2);
      ctx.lineTo(px + 2.8, py);
      ctx.lineTo(px, py + 3.2);
      ctx.lineTo(px - 2.8, py);
      ctx.closePath();
      ctx.fill();
    }
  }
  // 衔花精英金色干花光环（Spec 007：每夜至多 1 只，一眼锁定目标！）
  if (e.carriesFlower) {
    const pulse = 1 + Math.sin(timeSec * 6.5) * 0.1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, (e.radius + 9) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.92)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash(DASH_6_4);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    const flCanvas = getPixelIconCanvas('flower', 2);
    ctx.drawImage(flCanvas, -10, -e.radius - 27 + Math.sin(timeSec * 5) * 2.5, 20, 20);
    ctx.restore();
  }
  if (e.shieldedTimer > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(114, 239, 221, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  if (e.burnTimer > 0) {
    fillPixelCircle(ctx, Math.sin(timeSec * 16 + e.id) * 6, -e.radius - 2, 4.2, '#ff6b35');
    fillPixelCircle(ctx, Math.sin(timeSec * 16 + e.id) * 6, -e.radius - 3, 2.2, '#ffd166');
  }
  if (e.sparkStacks > 0) {
    for (let s = 0; s < e.sparkStacks; s++) {
      fillPixelCircle(ctx, e.radius + 5, -6 + s * 7, 3, '#00f5d4');
    }
  }
  if (e.paintMarked) {
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff5d8f';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  if ((e.soakedTimer ?? 0) > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 8, 0, Math.PI * 2);
    ctx.strokeStyle = '#48cae4';
    ctx.lineWidth = 2.2;
    ctx.setLineDash(DASH_5_4);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);
  }
  if ((e.stunTimer ?? 0) > 0) {
    for (let st = 0; st < 3; st++) {
      const sa = timeSec * 6 + (st * Math.PI * 2) / 3;
      fillPixelCircle(ctx, Math.cos(sa) * 14, -e.radius - 12 + Math.sin(sa) * 4, 2.8, '#ffd166');
    }
  }
  if (!e.isMiniBoss && e.hp < e.maxHp && e.maxHp >= 65) {
    const bw = Math.max(26, e.radius * 1.55);
    ctx.fillStyle = 'rgba(42, 22, 14, 0.84)';
    ctx.beginPath();
    ctx.roundRect(-bw / 2 - 1, e.radius + 7, bw + 2, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#e84855';
    ctx.beginPath();
    ctx.roundRect(-bw / 2, e.radius + 8, bw * Math.max(0, e.hp / e.maxHp), 4, 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 绘制高俯视角【冰封求救旅人】：按 companionId 使用 8 位旅人专属 16-bit 像素精灵 + 晶莹冰晶棱柱 + 紧凑暖木小名签
 */
export function drawTopDownFrozenVillager(
  ctx: CanvasRenderingContext2D,
  v: TrappedVillager,
  companionName: string,
  timeSec: number,
  isEmbraced = false,
  penSenseActive = true
): void {
  ctx.save();
  ctx.translate(v.x, v.y);

  // 被红毛线贴近环抱时提前泛开暖金玫瑰光晕
  if (isEmbraced) {
    drawGlowStamp(ctx, 0, 0, 50, 'rgba(255, 195, 110, 0.48)', 'rgba(255, 117, 143, 0.25)');
  }

  // 外圈旋转绕圈虚线环
  const ringR = 38 + Math.sin(timeSec * 4.5) * 2.5;
  ctx.save();
  ctx.rotate(timeSec * 0.7);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.setLineDash(DASH_8_7);
  ctx.strokeStyle = isEmbraced ? '#ff8fa3' : '#ffd166';
  ctx.lineWidth = isEmbraced ? 3 : 2.4;
  ctx.stroke();
  ctx.setLineDash(DASH_NONE);
  ctx.restore();

  // 体温进度环
  ctx.beginPath();
  ctx.arc(0, 0, 29, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * v.warmth) / 100);
  ctx.strokeStyle = isEmbraced ? '#ffd166' : v.warmth > 38 ? '#ff9f1c' : '#ff4d6d';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 冰面柔和投影 + 8 位旅人专属 16-bit 像素精灵（彻底告别全员小男孩！）
  ctx.fillStyle = 'rgba(20, 28, 48, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 17, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const shiver = isEmbraced ? 0 : Math.sin(timeSec * 28) * 1.15;
  const embraceHop = isEmbraced ? Math.abs(Math.sin(timeSec * 9 + v.id)) * 3.5 : 0;
  const charSprite = getCompanionSprite(v.companionId);
  if (charSprite && charSprite.complete && charSprite.naturalWidth > 0) {
    ctx.drawImage(charSprite, -24 + shiver, -29 - embraceHop, 48, 48);
  } else {
    fillPixelCircle(ctx, shiver, 0, 10, '#e09f3e');
  }

  // 未被环抱时受困旅人定期吐出微小寒气白雾，强化雪夜冻僵实感
  if (!isEmbraced) {
    const breathCyc = (timeSec * 0.72 + v.id * 0.37) % 1;
    if (breathCyc < 0.65) {
      const bf = breathCyc / 0.65;
      ctx.fillStyle = `rgba(225, 246, 255, ${(1 - bf) * 0.55})`;
      ctx.beginPath();
      ctx.arc(6 + bf * 10, -14 - bf * 13, 2.6 + bf * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 晶莹清透冰封六角棱柱罩（高透明让不同人物形象一眼清晰可见！）
  ctx.fillStyle = isEmbraced ? 'rgba(255, 224, 195, 0.16)' : 'rgba(144, 224, 239, 0.21)';
  ctx.strokeStyle = isEmbraced ? '#ffd6dd' : '#d8f3ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const px = Math.cos(a) * 25;
    const py = Math.sin(a) * 24 - 2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 环抱暖心提示
  if (isEmbraced) {
    const floatY = -44 - Math.abs(Math.sin(timeSec * 5)) * 4;
    ctx.drawImage(getPixelIconCanvas('heart', 2), -8, floatY, 16, 16);
  }

  // 精简暖木短名签（仅展示旅人本名；环抱暖意交由传爱红金丝与融冰心光直觉传达，零字噪！）
  const shownLabel = maskTextWithLovePreserved(companionName, penSenseActive);
  drawWoodPillTag(
    ctx,
    0,
    36,
    shownLabel,
    isEmbraced ? '#ffd6dd' : '#fff5dc',
    isEmbraced ? '#ff8fa3' : '#d99a52'
  );

  ctx.restore();
}

/**
 * 破冰传爱欢跃停留演出（1.15s）：展现旅人挣脱寒冰、绽放暖春涟漪与升空红心并奔赴暖炉的轻盈身影
 */
export function drawRescuedCompanionCheer(
  ctx: CanvasRenderingContext2D,
  v: TrappedVillager,
  timeSec: number
): void {
  if (!v.saved || v.saveAnim <= 0.01) return;
  const p = 1 - v.saveAnim; // 0 -> 1
  const alpha = p < 0.68 ? 1 : Math.max(0, (1 - p) / 0.32);
  const hop = Math.abs(Math.sin(timeSec * 14 + v.id)) * 10 * v.saveAnim;
  // 后半程轻盈向北方暖意处漂升隐去（前往篝火候你，而非死跟着你打架）
  const driftY = p > 0.45 ? -(p - 0.45) * 44 : 0;
  ctx.save();
  ctx.translate(v.x, v.y + driftY);
  ctx.globalAlpha = alpha;

  drawGlowStamp(ctx, 0, -4, 46, 'rgba(255, 224, 130, 0.65)', 'rgba(255, 117, 143, 0.28)');

  const charSprite = getCompanionSprite(v.companionId);
  if (charSprite && charSprite.complete && charSprite.naturalWidth > 0) {
    ctx.drawImage(charSprite, -25, -31 - hop, 50, 50);
  }
  const rise = p * 38;
  ctx.drawImage(getPixelIconCanvas('heart', 2), -9, -46 - rise, 18, 18);
  for (let k = 0; k < 4; k++) {
    const a = timeSec * 4.5 + (k * Math.PI) / 2;
    const px = Math.cos(a) * (18 + p * 26);
    const py = -12 + Math.sin(a) * 12 - rise * 0.55;
    ctx.fillStyle = k % 2 === 0 ? '#ff8fa3' : '#ffd166';
    ctx.fillRect(px - 2, py - 2, 4, 4);
  }
  ctx.restore();
}

/**
 * 绘制高俯视角【暖石篝火】：使用精致 16-bit campfire.png + 动态火焰暖晕 + 清晰木柴燃料格
 */
export function drawTopDownCampfire(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flareTimer: number,
  cooldown: number,
  maxCooldown: number,
  nearTrailPoint: Vec2 | null,
  timeSec: number,
  usesLeft = 3,
  maxUses = 3,
  extinguished = false,
  respawnTimer = 0
): void {
  ctx.save();
  ctx.translate(x, y);

  const isCooling = !extinguished && cooldown > 0;
  const isOut = extinguished || usesLeft <= 0 || isCooling;

  if (!isOut && nearTrailPoint) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(nearTrailPoint.x - x, nearTrailPoint.y - y);
    ctx.strokeStyle = 'rgba(255, 159, 28, 0.85)';
    ctx.lineWidth = 2.8;
    ctx.setLineDash(DASH_6_4);
    ctx.stroke();
    ctx.restore();
  }

  // 地面暖光晕 / 冷却进度弧
  if (!isOut) {
    const glowR = 46 + Math.sin(timeSec * 6) * 4;
    drawGlowStamp(ctx, 0, 0, glowR, 'rgba(255, 175, 65, 0.34)', 'rgba(255, 115, 35, 0.14)');
  } else if (isCooling) {
    const progress = 1 - cooldown / Math.max(0.1, maxCooldown);
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(130, 140, 155, 0.32)';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.strokeStyle = '#eca95d';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }

  // 精致 16-bit 像素篝火精灵（熄灭/冷却时使用离屏灰烬缓存，零 ctx.filter！）
  if (sprites.campfire && sprites.campfire.complete && sprites.campfire.naturalWidth > 0) {
    ctx.save();
    if (isOut) {
      ctx.drawImage(getTintedSprite(sprites.campfire, 'ash'), -26, -30, 52, 52);
    } else {
      const fuelScale = 0.84 + (usesLeft / Math.max(1, maxUses)) * 0.22;
      const flicker = flareTimer > 0 ? 1.24 : 1 + Math.sin(timeSec * 13) * 0.045;
      ctx.scale(fuelScale * flicker, fuelScale * (2 - flicker * 0.98 + 0.02));
      ctx.drawImage(sprites.campfire, -28, -32, 56, 56);
    }
    ctx.restore();
  }

  if (isOut) {
    for (let s = 0; s < 3; s++) {
      const p = (timeSec * 0.85 + s * 0.33) % 1;
      const sx = Math.sin(timeSec * 3 + s * 2) * 5;
      const sy = -6 - p * 22;
      ctx.fillStyle = `rgba(218, 226, 236, ${(1 - p) * 0.45})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2 + p * 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // 熄灭/复燃状态由上方圆形进度弧与升腾余烟直观表达，取消每 0.1s 变动文字木牌防缓存抖动与字噪！
    void respawnTimer;
  } else {
    // 精致圆角暖木柴薪计数条（3 颗琥珀火珠）
    for (let i = 0; i < maxUses; i++) {
      const lx = -((maxUses - 1) * 10) / 2 + i * 10;
      fillPixelCircle(ctx, lx, 25, 4.2, '#3e1f14');
      fillPixelCircle(ctx, lx, 25, 2.7, i < usesLeft ? '#ffb703' : '#554947');
    }
  }

  ctx.restore();
}
