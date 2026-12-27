import { COMPANION_MAP, maskTextWithLovePreserved } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { dist } from '../math/loopGeometry';
import { WorldSpeechBubble } from '../types';
import { getCompanionSprite } from './assets';
import { perfGovernor } from './perfGuard';
import { getPixelIconCanvas } from './pixelIcons';
import { drawGlowStamp } from './spriteCache';
import { drawWoodPillTag } from './topDownSprites';

const DASH_WARM_LINK: number[] = [6, 5];
const DASH_GUIDE: number[] = [10, 9];
const DASH_EMPTY: number[] = [];

/**
 * 绘制极其轻盈的「心火萤光（Warmth Wisps）」（Spec 022）：
 * - 彻底告别救人后一堆大尺寸小人排长队跟在机器人屁股后面滑行的违和与性能开销！
 * - 每位已获救旅人已先行奔赴前方暖炉歇脚，仅将一缕专属色「心火微光」留伴 UNIT-143 左右：
 *   柔和微光豆 + 淡雅拖尾丝 + 协同触发时瞬间星芒绽放！
 * - 山顶终局 P3 归来见证破晓时，全体旅人再以完整真人像素形象重逢！
 */
export function drawFieldCompanions(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  if (world.phase === 'title' || world.phase === 'finale_p3_heart' || world.phase === 'victory') return;
  if (world.fieldCompanions.length === 0) return;

  const lite = perfGovernor.liteVfx;
  ctx.save();
  for (let i = 0; i < world.fieldCompanions.length; i++) {
    const a = world.fieldCompanions[i];
    const def = COMPANION_MAP[a.companionId];
    const flared = a.hopTimer > 0.04 || a.emoteTimer > 0.05;
    const pulse = 1 + Math.sin(timeSec * 6.4 + i * 1.7) * 0.16 + (flared ? 0.35 : 0);
    const coreR = (flared ? 4.4 : 3.2) * pulse;

    const tailX = a.x - a.vx * 3.2;
    const tailY = a.y - a.vy * 3.2;
    ctx.globalAlpha = flared ? 0.65 : 0.38;
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = flared ? 2.6 : 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(a.x, a.y);
    ctx.stroke();

    if (!lite || flared) {
      drawGlowStamp(
        ctx,
        a.x,
        a.y,
        flared ? 18 : 12,
        def.accentColor,
        undefined,
        flared ? 0.56 : 0.34
      );
    }

    ctx.globalAlpha = 0.96;
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - coreR);
    ctx.lineTo(a.x + coreR * 0.85, a.y);
    ctx.lineTo(a.x, a.y + coreR);
    ctx.lineTo(a.x - coreR * 0.85, a.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(a.x, a.y, Math.max(1.4, coreR * 0.42), 0, Math.PI * 2);
    ctx.fill();

    if (flared && !lite) {
      const arm = 7.5 + Math.sin(timeSec * 20 + i) * 2;
      ctx.globalAlpha = Math.min(0.9, a.emoteTimer * 0.9);
      ctx.strokeStyle = '#fff9d6';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(a.x - arm, a.y);
      ctx.lineTo(a.x + arm, a.y);
      ctx.moveTo(a.x, a.y - arm);
      ctx.lineTo(a.x, a.y + arm);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * 「传递爱」专属视觉层（Spec 022）：
 * 1) 靠近冰封旅人（< 175px 或红线环抱）时：从 UNIT-143 胸口 <3 拉出温暖玫瑰金「递暖心丝」，光点流向旅人融化寒冰；
 * 2) 救出后触发的「传爱星丝（LoveRelayPulse）」：可见的暖金玫瑰星丝把收到的爱传给下一位旅人、灯火、北方山顶的她与主角；
 * 3) 「传爱炽光（loveEmpowerTimer > 0）」：环绕主角的玫瑰金心瓣光晕，预告下一击将绽放「传爱一击」！
 */
export function drawPassingLoveLayer(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  if (world.phase !== 'playing' && world.phase !== 'finale_p1') return;

  if (world.phase === 'playing') {
    for (const v of world.villagers) {
      if (v.saved || v.frozenLost) continue;
      const d = dist(world.player, v);
      const embraced = world.isVillagerEmbraced(v);
      if (d > 175 && !embraced) continue;

      const strength = embraced ? 1 : Math.max(0.25, 1 - (d - 70) / 115);
      const sx = world.player.x;
      const sy = world.player.y - 4;
      const tx = v.x;
      const ty = v.y - 4;
      const mx = (sx + tx) * 0.5;
      const my = (sy + ty) * 0.5 - 22 - Math.sin(timeSec * 5 + v.id) * 6;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.28 * strength;
      ctx.strokeStyle = '#ff5d8f';
      ctx.lineWidth = embraced ? 9 : 6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, tx, ty);
      ctx.stroke();

      ctx.globalAlpha = 0.85 * strength;
      ctx.strokeStyle = embraced ? '#ffd166' : '#ff8fa3';
      ctx.lineWidth = embraced ? 2.6 : 1.9;
      ctx.setLineDash(DASH_WARM_LINK);
      ctx.lineDashOffset = -((timeSec * 36) % 11);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, tx, ty);
      ctx.stroke();
      ctx.setLineDash(DASH_EMPTY);

      for (let k = 0; k < 3; k++) {
        const u = (timeSec * 0.95 + k / 3) % 1;
        const inv = 1 - u;
        const px = inv * inv * sx + 2 * inv * u * mx + u * u * tx;
        const py = inv * inv * sy + 2 * inv * u * my + u * u * ty;
        ctx.globalAlpha = Math.sin(u * Math.PI) * strength;
        ctx.fillStyle = k === 1 ? '#ffd166' : '#ff8fa3';
        ctx.beginPath();
        ctx.arc(px, py, embraced ? 3.8 : 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffdf5';
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  if (world.loveRelayPulses.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const p of world.loveRelayPulses) {
      const u = Math.max(0, Math.min(1, p.progress));
      const fade = u > 0.82 ? Math.max(0, (1 - u) / 0.18) : 1;
      const uTail = Math.max(0, u - 0.24);
      const invT = 1 - uTail;
      const tailX = invT * invT * p.fromX + 2 * invT * uTail * p.ctrlX + uTail * uTail * p.targetX;
      const tailY = invT * invT * p.fromY + 2 * invT * uTail * p.ctrlY + uTail * uTail * p.targetY;

      ctx.globalAlpha = 0.36 * fade;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.globalAlpha = 0.95 * fade;
      ctx.strokeStyle = '#fff5dc';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      drawGlowStamp(ctx, p.x, p.y, 20, p.color, 'rgba(255, 224, 130, 0.5)', fade);
      ctx.globalAlpha = fade;
      ctx.drawImage(getPixelIconCanvas('heart', 1), p.x - 6, p.y - 6, 12, 12);
    }
    ctx.restore();
  }

  if (world.loveEmpowerTimer > 0.05 && !world.playerFrozenStatue) {
    const pulse = 1 + Math.sin(timeSec * 8) * 0.08;
    ctx.save();
    ctx.translate(world.player.x, world.player.y);
    drawGlowStamp(ctx, 0, 0, 32 * pulse, 'rgba(255, 117, 143, 0.38)', 'rgba(255, 214, 102, 0.2)');
    for (let k = 0; k < 2; k++) {
      const a = timeSec * 3.8 + k * Math.PI;
      const hx = Math.cos(a) * 24;
      const hy = Math.sin(a) * 18 - 4;
      ctx.drawImage(getPixelIconCanvas('heart', 1), hx - 5, hy - 5, 10, 10);
    }
    ctx.restore();
  }
}

/**
 * 绘制终局 P3 已归来留在星盘圆周见证破晓的全体旅人！
 */
export function drawFinaleGatheredWitnesses(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  if (
    (world.phase !== 'finale_p3_heart' && world.phase !== 'victory') ||
    world.finaleGatheredWitnesses.length === 0
  ) {
    return;
  }
  const isClimax = world.phase === 'victory' || world.finaleP3Sub === 'heart_decode';

  for (let i = 0; i < world.finaleGatheredWitnesses.length; i++) {
    const w = world.finaleGatheredWitnesses[i];
    const sp = getCompanionSprite(w.companionId);
    if (!sp || !sp.complete || sp.naturalWidth <= 0) continue;

    const hop = Math.abs(Math.sin(w.cheerPhase + timeSec * (isClimax ? 3.5 : 1.4))) * (isClimax ? 11 : 4.5);
    ctx.save();
    ctx.translate(w.x, w.y);

    drawGlowStamp(ctx, 0, 0, isClimax ? 44 : 34, `${w.color}80`, 'rgba(255, 224, 130, 0.28)');
    ctx.fillStyle = 'rgba(24, 18, 34, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 17, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.drawImage(sp, -26, -30 - hop, 52, 52);

    // 高潮定格时每位见证旅人头顶升起暖心像素红心！
    if (isClimax) {
      const heartCycle = ((timeSec * 0.9 + i * 0.27) % 1);
      ctx.globalAlpha = Math.sin(heartCycle * Math.PI);
      ctx.drawImage(getPixelIconCanvas('heart', 2), -8, -42 - heartCycle * 26, 16, 16);
    }
    ctx.restore();
  }
}

/**
 * 山顶星穹天文台专属故事细节层（P1 她的呼吸暖环 / 低体温发抖白雾 / 近身红线暖意羁绊 / 迎风挡寒指引弧 / P2 圣像崩解碎片与绕圈指引）
 */
export function drawObservatoryStoryDetails(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  if (!world.isFinale) return;

  // 1. P1 沉睡的她：暖光呼吸环 + 近身红线回温丝 + 极寒风暴迎风挡风指引弧！
  if (world.phase === 'finale_p1') {
    const her = world.herPos;
    const warmRatio = Math.max(0, Math.min(1, world.herWarmth / 100));
    const coldShiver = warmRatio < 0.55;

    ctx.save();
    ctx.translate(her.x, her.y);

    // 柔和体温光环（温暖时玫瑰暖金，受寒时转冷蓝脉冲提醒守护！）
    const breath = 1 + Math.sin(timeSec * (coldShiver ? 8 : 3.2)) * 0.06;
    drawGlowStamp(
      ctx,
      0,
      0,
      (42 + warmRatio * 24) * breath,
      coldShiver ? 'rgba(144, 224, 239, 0.42)' : 'rgba(255, 198, 132, 0.52)',
      coldShiver ? undefined : 'rgba(255, 117, 143, 0.20)'
    );

    ctx.beginPath();
    ctx.arc(0, 0, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * warmRatio);
    ctx.strokeStyle = coldShiver ? '#ff4d6d' : '#ffd166';
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // 低体温时吐出微微寒气白雾
    if (coldShiver) {
      for (let m = 0; m < 2; m++) {
        const cyc = (timeSec * 0.8 + m * 0.5) % 1;
        ctx.fillStyle = `rgba(218, 242, 255, ${(1 - cyc) * 0.55})`;
        ctx.beginPath();
        ctx.arc(-6 + cyc * 14, -14 - cyc * 18, 3.5 + cyc * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 登顶前 2.4 秒开场凝视高亮标签：让玩家第一时间认出「她就在这里」
    if (world.finaleIntroTimer > 0) {
      const a = Math.min(1, world.finaleIntroTimer * 1.2);
      ctx.globalAlpha = a;
      drawWoodPillTag(
        ctx,
        0,
        46,
        '♥ 山顶沉睡的她 · 替她挡下风雪',
        '#ffd6dd',
        '#ff8fa3',
        'bold 11.5px "Microsoft YaHei", sans-serif'
      );
    }
    ctx.restore();

    // 当 UNIT-143 贴近沉睡的她（< 118px）时，拉起一道温柔的红金体温细丝！
    if (dist(world.player, her) < 118) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 117, 143, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash(DASH_WARM_LINK);
      ctx.lineDashOffset = -timeSec * 24;
      ctx.beginPath();
      ctx.moveTo(world.player.x, world.player.y);
      ctx.lineTo(her.x, her.y);
      ctx.stroke();
      ctx.setLineDash(DASH_EMPTY);
      ctx.restore();
    }

    // 有未阻挡的极寒风暴吹来时，在她正北方绘出清晰金色迎风护盾指引弧！
    const incomingGale = world.bossFrostWaves.some((w) => !w.blockedByPlayer && w.life > 0.15);
    if (incomingGale) {
      ctx.save();
      ctx.translate(her.x, her.y - 54);
      const pulse = 0.72 + Math.sin(timeSec * 16) * 0.28;
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 40, 56, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
      drawWoodPillTag(
        ctx,
        0,
        -24,
        '站到她身前挡下寒潮！',
        '#fff5dc',
        '#ffd166',
        'bold 11.5px "Microsoft YaHei", sans-serif'
      );
      ctx.restore();
    }
  }

  // 2. P2 永冬圣像崩解飞散的黄铜齿轮与冰晶碎片！
  if (world.phase === 'finale_p2_knot' && world.finaleBossShards.length > 0) {
    ctx.save();
    for (const sh of world.finaleBossShards) {
      const a = Math.max(0, Math.min(1, sh.life / Math.max(0.1, sh.maxLife * 0.75)));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      if (sh.kind === 'gear') {
        ctx.fillStyle = sh.color;
        ctx.strokeStyle = '#3a1c11';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let t = 0; t < 12; t++) {
          const ang = (t / 12) * Math.PI * 2;
          const rr = t % 2 === 0 ? sh.size : sh.size * 0.68;
          if (t === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = sh.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -sh.size);
        ctx.lineTo(sh.size * 0.65, 0);
        ctx.lineTo(0, sh.size);
        ctx.lineTo(-sh.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // 3. P2 缩线完毕：围绕沉睡的她绘出顺时针红金环绕脚印指引箭，彻底避免玩家不知所措！
  if (
    world.phase === 'finale_p2_knot' &&
    world.finaleP2Sub === 'shrinking' &&
    world.finaleShrinkElapsed >= world.finaleShrinkDuration * 0.65
  ) {
    const her = world.herPos;
    ctx.save();
    ctx.translate(her.x, her.y);
    const guideR = 66;
    ctx.rotate(timeSec * 0.65);
    ctx.strokeStyle = 'rgba(255, 117, 143, 0.78)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash(DASH_GUIDE);
    ctx.beginPath();
    ctx.arc(0, 0, guideR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash(DASH_EMPTY);
    ctx.fillStyle = '#ffd166';
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.translate(guideR, 0);
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(-5, -4);
      ctx.lineTo(5, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}

/**
 * 绘制终局 P2 正在从胸口剥离的 <3 核心 & P3 织心阶段渐进点亮的星辉书法三字「我」「爱」「你」！
 */
export function drawFinaleLoveWordWeaveMarkers(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  // P2 长按卸载 <3 核心时：一颗发热的 <3 像素心核随进度从主角胸口飘向红线未封死的缺口！
  if (world.phase === 'finale_p2_knot' && world.finaleP2Sub === 'await_uninstall_hold') {
    const ratio = world.finaleUninstallHold / Math.max(0.1, world.finaleUninstallRequired);
    const knotX = world.player.x + (world.herPos.x - world.player.x) * 0.42;
    const knotY = world.player.y + (world.herPos.y - world.player.y) * 0.42;

    ctx.save();
    // 画出两截还差 12px 够不到一起的颤抖红毛线线头
    const shiver = Math.sin(timeSec * 22) * 1.8;
    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(knotX - 24, knotY - 6);
    ctx.lineTo(knotX - 7 + shiver, knotY);
    ctx.moveTo(knotX + 24, knotY + 6);
    ctx.lineTo(knotX + 7 - shiver, knotY);
    ctx.stroke();

    // 随长按进度从主角胸口缓缓飞向线结缺口的炽红 <3 核心！
    const coreX = world.player.x + (knotX - world.player.x) * ratio;
    const coreY = world.player.y - 4 + (knotY - (world.player.y - 4)) * ratio - Math.sin(ratio * Math.PI) * 24;
    const pulse = 1 + Math.sin(timeSec * 14) * 0.14;
    drawGlowStamp(ctx, coreX, coreY, (24 + ratio * 22) * pulse, 'rgba(255, 93, 143, 0.85)', 'rgba(255, 209, 102, 0.42)');
    ctx.fillStyle = '#3a1219';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(coreX, coreY, 13 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffccd5';
    ctx.font = '900 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('<3', coreX, coreY + 0.5);
    ctx.restore();
  }

  // P3 双向镜像织心：随着左/右心形点亮，「我」→「爱」→「你」三字在星盘上渐次绽放！
  if (world.phase === 'finale_p3_heart' && world.finaleP3Sub === 'player_weave_heart') {
    const glyphs: Array<{ char: string; x: number; y: number; unlocked: boolean; col: string }> = [
      { char: '我', x: 505, y: 295, unlocked: world.finaleLoveWordStage >= 1, col: '#ffd166' },
      { char: '爱', x: 775, y: 295, unlocked: world.finaleLoveWordStage >= 2, col: '#ff8fa3' },
      { char: '你', x: 640, y: 468, unlocked: world.finaleLoveWordStage >= 3, col: '#fff5dc' },
    ];
    ctx.save();
    for (const g of glyphs) {
      const pulse = g.unlocked ? 1 + Math.sin(timeSec * 5.2 + g.x) * 0.08 : 1;
      if (g.unlocked) {
        drawGlowStamp(ctx, g.x, g.y, 48 * pulse, 'rgba(255, 195, 110, 0.52)', 'rgba(255, 93, 143, 0.25)');
      }
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.scale(pulse, pulse);
      ctx.font = '900 34px "Microsoft YaHei", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = g.unlocked ? 0.96 : 0.28;
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#3a141c';
      ctx.strokeText(g.char, 0, 0);
      ctx.fillStyle = g.unlocked ? g.col : '#e2d6c4';
      ctx.fillText(g.char, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}

interface SpeechBubbleBitmap {
  canvas: HTMLCanvasElement;
  boxW: number;
  boxH: number;
  pad: number;
}

const speechBubbleCache = new Map<string, SpeechBubbleBitmap>();
const MAX_SPEECH_BUBBLE_CACHE = 20;
let bubbleMeasureCtx: CanvasRenderingContext2D | null = null;

function getBubbleMeasureCtx(): CanvasRenderingContext2D | null {
  if (bubbleMeasureCtx) return bubbleMeasureCtx;
  if (typeof document === 'undefined') return null;
  const mc = document.createElement('canvas');
  mc.width = 1;
  mc.height = 1;
  bubbleMeasureCtx = mc.getContext('2d');
  return bubbleMeasureCtx;
}

function getSpeechBubbleBitmap(
  shownSpeaker: string,
  shownText: string,
  tone: WorldSpeechBubble['tone'],
  accentColor: string
): SpeechBubbleBitmap | null {
  if (typeof document === 'undefined') return null;
  const key = `${shownSpeaker}|${shownText}|${tone ?? 'warm'}|${accentColor}`;
  const hit = speechBubbleCache.get(key);
  if (hit) return hit;

  const mctx = getBubbleMeasureCtx();
  if (!mctx) return null;

  let recycledCanvas: HTMLCanvasElement | null = null;
  if (speechBubbleCache.size >= MAX_SPEECH_BUBBLE_CACHE) {
    const oldest = speechBubbleCache.keys().next().value;
    if (oldest !== undefined) {
      recycledCanvas = speechBubbleCache.get(oldest)?.canvas ?? null;
      speechBubbleCache.delete(oldest);
    }
  }

  mctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
  const textW = Math.min(280, Math.ceil(mctx.measureText(shownText).width));
  mctx.font = '900 10px "Microsoft YaHei", sans-serif';
  const speakerW = shownSpeaker ? Math.ceil(mctx.measureText(shownSpeaker).width) + 14 : 0;

  const boxW = Math.max(98, Math.max(textW, speakerW) + 20);
  const boxH = shownSpeaker ? 36 : 25;
  const pad = 4;
  const c = recycledCanvas ?? document.createElement('canvas');
  c.width = boxW + pad * 2 + 2;
  c.height = boxH + pad * 2 + 9;

  const g = c.getContext('2d');
  if (!g) return null;
  g.clearRect(0, 0, c.width, c.height);
  const style = resolveBubblePalette(tone);

  g.fillStyle = 'rgba(20, 12, 10, 0.26)';
  g.beginPath();
  g.roundRect(pad + 2, pad + 3, boxW, boxH, 8);
  g.fill();

  g.fillStyle = style.bg;
  g.strokeStyle = style.border;
  g.lineWidth = 2.0;
  g.beginPath();
  g.roundRect(pad, pad, boxW, boxH, 8);
  g.fill();
  g.stroke();

  const tailX = pad + boxW * 0.5;
  g.fillStyle = style.bg;
  g.beginPath();
  g.moveTo(tailX - 5, pad + boxH - 1);
  g.lineTo(tailX + 5, pad + boxH - 1);
  g.lineTo(tailX, pad + boxH + 6);
  g.closePath();
  g.fill();
  g.strokeStyle = style.border;
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(tailX - 5, pad + boxH);
  g.lineTo(tailX, pad + boxH + 6);
  g.lineTo(tailX + 5, pad + boxH);
  g.stroke();

  g.textAlign = 'left';
  g.textBaseline = 'middle';
  if (shownSpeaker) {
    g.fillStyle = accentColor;
    g.beginPath();
    g.arc(pad + 10, pad + 10.5, 3.2, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = style.speakerCol;
    g.font = '900 10px "Microsoft YaHei", sans-serif';
    g.fillText(shownSpeaker, pad + 18, pad + 11);

    g.fillStyle = style.textCol;
    g.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
    g.fillText(shownText, pad + 10, pad + 25.5, boxW - 20);
  } else {
    g.fillStyle = style.textCol;
    g.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
    g.fillText(shownText, pad + 10, pad + boxH * 0.5 + 0.5, boxW - 20);
  }

  const entry: SpeechBubbleBitmap = { canvas: c, boxW, boxH, pad };
  speechBubbleCache.set(key, entry);
  return entry;
}

/**
 * 统一绘制全场所有绘本风羊皮纸对话气泡（Spec 022 离屏位图缓存：每帧零 measureText / 零 fillText！）
 */
export function drawWorldSpeechBubbles(
  ctx: CanvasRenderingContext2D,
  world: GameWorld
): void {
  if (world.phase === 'title' || world.speechBubbles.length === 0) return;
  const penActive = world.hasSenseActive('pen');
  const placed: Array<{ x: number; y: number; w: number; h: number }> = [];

  for (const b of world.speechBubbles) {
    const fadeIn = Math.min(1, (b.maxLife - b.life) / 0.18);
    const fadeOut = Math.min(1, b.life / 0.32);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    if (alpha <= 0.02) continue;

    const shownSpeaker = b.speaker ? maskTextWithLovePreserved(b.speaker, penActive) : '';
    const shownText = maskTextWithLovePreserved(b.text, penActive);
    const bmp = getSpeechBubbleBitmap(shownSpeaker, shownText, b.tone, b.accentColor);
    if (!bmp) continue;

    let bx = Math.max(24, Math.min(1280 - 24 - bmp.boxW, b.x - bmp.boxW * 0.5));
    let by = Math.max(78, Math.min(626 - bmp.boxH, b.y - bmp.boxH));

    for (let tries = 0; tries < 3; tries++) {
      const clash = placed.find(
        (p) =>
          bx < p.x + p.w + 8 &&
          bx + bmp.boxW + 8 > p.x &&
          by < p.y + p.h + 6 &&
          by + bmp.boxH + 6 > p.y
      );
      if (!clash) break;
      by = by > 130 ? clash.y - bmp.boxH - 8 : clash.y + clash.h + 8;
      by = Math.max(78, Math.min(626 - bmp.boxH, by));
    }
    placed.push({ x: bx, y: by, w: bmp.boxW, h: bmp.boxH });

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(bmp.canvas, Math.round(bx - bmp.pad), Math.round(by - bmp.pad));
    ctx.restore();
  }
}

function resolveBubblePalette(tone: WorldSpeechBubble['tone']): {
  bg: string;
  border: string;
  speakerCol: string;
  textCol: string;
} {
  switch (tone) {
    case 'mirror':
      return {
        bg: 'rgba(14, 34, 48, 0.94)',
        border: '#72efdd',
        speakerCol: '#72efdd',
        textCol: '#eefbff',
      };
    case 'cold':
      return {
        bg: 'rgba(236, 248, 255, 0.94)',
        border: '#3b6d8c',
        speakerCol: '#245270',
        textCol: '#1b3142',
      };
    case 'love':
      return {
        bg: 'rgba(255, 243, 240, 0.96)',
        border: '#c9384a',
        speakerCol: '#b82937',
        textCol: '#42191e',
      };
    default:
      return {
        bg: 'rgba(252, 238, 206, 0.95)',
        border: '#4a2315',
        speakerCol: '#8c3f19',
        textCol: '#3a1c11',
      };
  }
}
