import { COMPANION_MAP, maskTextWithLovePreserved } from '../data/roguelikeData';
import { getStageBounds } from '../data/stages';
import { GameWorld } from '../game/gameWorld';
import {
  LoopWeaveSlidePreview,
  computeLoopWeaveSlideTarget,
  getMaxShuttlePins,
  getShuttleMaxCastDist,
  getShuttleMaxTetherLength,
} from '../game/weaponActions';
import { sprites } from './assets';
import { getPixelIconCanvas } from './pixelIcons';
import { drawGlowStamp } from './spriteCache';
import { drawStageEcologyGroundLayer, drawStageEcologyOverlayLayer } from './stageEcologyRenderer';
import { drawWoodPillTag, getPlayerSpoolAnchor } from './topDownSprites';
import {
  drawEnhancedEnemyProjectiles,
  drawEnhancedLightningBolts,
  drawEnhancedMeleeArcs,
  drawEnhancedThreadSlashes,
} from './vfxRenderer';

const DASH_NONE: number[] = [];
const DASH_12_10: number[] = [12, 10];
const DASH_7_5: number[] = [7, 5];
const DASH_5_9: number[] = [5, 9];
const DASH_8_6: number[] = [8, 6];
const DASH_6_6: number[] = [6, 6];
const DASH_16_10: number[] = [16, 10];
const DASH_10_8: number[] = [10, 8];

let cachedWeavePreviewKey = '';
let cachedWeavePreview: LoopWeaveSlidePreview | null = null;

/**
 * 选出当前舞台对应的双态底图（优先使用 Nano Banana 生成的专属场景底图，缺失时以风格化色调叠层过渡）
 */
export function resolveStageArenaImages(world: GameWorld): {
  colorBg: HTMLImageElement | null;
  sketchBg: HTMLImageElement | null;
  fallbackTint: string | null;
} {
  switch (world.stage.id) {
    case 'pine_forest':
      return {
        colorBg: sprites.arenaPineColor ?? sprites.arenaVillageColor,
        sketchBg: sprites.arenaPineSketch ?? sprites.arenaVillageSketch,
        fallbackTint: sprites.arenaPineColor ? null : 'rgba(20, 62, 52, 0.24)',
      };
    case 'frozen_lake':
      return {
        colorBg: sprites.arenaLakeColor ?? sprites.arenaVillageColor,
        sketchBg: sprites.arenaLakeSketch ?? sprites.arenaVillageSketch,
        fallbackTint: sprites.arenaLakeColor ? null : 'rgba(22, 92, 138, 0.26)',
      };
    case 'clocktower_bridge':
      return {
        colorBg: sprites.arenaBridgeColor ?? sprites.arenaFinaleColor ?? sprites.arenaVillageColor,
        sketchBg: sprites.arenaBridgeSketch ?? sprites.arenaFinaleSketch ?? sprites.arenaVillageSketch,
        fallbackTint: sprites.arenaBridgeColor ? null : 'rgba(42, 26, 58, 0.28)',
      };
    case 'blizzard_ridge':
      return {
        colorBg: sprites.arenaRidgeColor ?? sprites.arenaLakeColor ?? sprites.arenaVillageColor,
        sketchBg: sprites.arenaRidgeSketch ?? sprites.arenaLakeSketch ?? sprites.arenaVillageSketch,
        fallbackTint: sprites.arenaRidgeColor ? null : 'rgba(32, 66, 98, 0.26)',
      };
    case 'observatory':
      return {
        colorBg: sprites.arenaFinaleColor ?? sprites.arenaVillageColor,
        sketchBg: sprites.arenaFinaleSketch ?? sprites.arenaVillageSketch,
        fallbackTint: null,
      };
    default:
      return {
        colorBg: sprites.arenaVillageColor,
        sketchBg: sprites.arenaVillageSketch,
        fallbackTint: null,
      };
  }
}

/**
 * 绘制舞台地形特征：冰湖风带、松林灯柱、钟楼石桥墩、以及蛛王拉出的冰丝封锁墙
 */
export function drawStageTerrainAndHazards(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number,
  hasColor: boolean
): void {
  // 1. 暗裂冰湖动态轮转极风带（敌我双向受力，随 windPhase 实时旋转流向！）
  const windZones = world.hazards?.activeWindZones ?? world.stage.windZones;
  for (const wz of windZones) {
    ctx.save();
    ctx.fillStyle = hasColor ? 'rgba(114, 239, 221, 0.10)' : 'rgba(220, 220, 220, 0.08)';
    ctx.fillRect(wz.x, wz.y, wz.w, wz.h);
    ctx.strokeStyle = hasColor ? 'rgba(144, 224, 239, 0.35)' : 'rgba(230, 230, 230, 0.28)';
    ctx.setLineDash(DASH_12_10);
    ctx.lineWidth = 2;
    ctx.strokeRect(wz.x, wz.y, wz.w, wz.h);
    ctx.setLineDash(DASH_NONE);

    // 按任意矢量 (fx, fy) 绘制动态风向流光箭头
    const fmag = Math.hypot(wz.fx, wz.fy) || 1;
    const ux = wz.fx / fmag;
    const uy = wz.fy / fmag;
    const px = -uy;
    const py = ux;
    ctx.strokeStyle = hasColor ? 'rgba(202, 240, 248, 0.58)' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      const t = ((timeSec * 0.36 + i / 6) % 1);
      const sx = wz.x + (Math.abs(ux) >= Math.abs(uy) ? (ux >= 0 ? t : 1 - t) * wz.w : ((i + 0.5) / 6) * wz.w);
      const sy = wz.y + (Math.abs(uy) > Math.abs(ux) ? (uy >= 0 ? t : 1 - t) * wz.h : (((i % 3) + 0.5) / 3) * wz.h);
      ctx.beginPath();
      ctx.moveTo(sx - ux * 20, sy - uy * 20);
      ctx.lineTo(sx + ux * 20, sy + uy * 20);
      ctx.lineTo(sx + ux * 12 + px * 6, sy + uy * 12 + py * 6);
      ctx.moveTo(sx + ux * 20, sy + uy * 20);
      ctx.lineTo(sx + ux * 12 - px * 6, sy + uy * 12 - py * 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 1.5 绘制 v5.0 六大舞台双向地面生态机关
  drawStageEcologyGroundLayer(ctx, world, timeSec, hasColor);

  // 2. 冰封松林雪顶灯柱 / 绝岭暖能信标塔 / 钟楼古桥雕石火盆桥墩
  for (let pi = 0; pi < world.stage.pillars.length; pi++) {
    const p = world.stage.pillars[pi];
    const lanternState = world.hazards.lanterns.find((l) => l.pillarIndex === pi);
    const isLit = (lanternState?.litTimer ?? 0) > 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    // 接地雪影
    ctx.fillStyle = 'rgba(18, 24, 42, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, p.radius * 0.55, p.radius * 1.18, p.radius * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.kind === 'lantern_post' || p.kind === 'heat_beacon') {
      const r = p.radius;
      // 底层积雪石墩基座
      ctx.fillStyle = hasColor ? (p.kind === 'heat_beacon' ? '#6c7a89' : '#8ea3b8') : '#858078';
      ctx.strokeStyle = '#261812';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 3, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 积雪厚檐边
      ctx.fillStyle = hasColor ? '#eaf4fc' : '#e6dfd0';
      ctx.beginPath();
      ctx.arc(-2, -1, r * 0.86, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();

      // 原木柱身 / 绝岭黄铜信标柱身
      ctx.fillStyle = hasColor ? (p.kind === 'heat_beacon' ? '#8c5a2b' : '#6d3e1e') : '#5e5852';
      ctx.strokeStyle = '#2b160e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -2, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hasColor ? (p.kind === 'heat_beacon' ? '#c98a3a' : '#a0612f') : '#847d75';
      ctx.beginPath();
      ctx.arc(-1, -4, r * 0.52, 0, Math.PI * 2);
      ctx.fill();

      // 柱顶暖金风灯 / 暖能炉（点亮时绽放强暖光，使用缓存柔光贴图零渐变分配！）
      const pulse = 0.78 + Math.sin(timeSec * 5.2 + p.x) * 0.22;
      if (isLit) {
        drawGlowStamp(ctx, 0, -5, r * 2.3, 'rgba(255, 218, 120, 0.65)', undefined, pulse);
      }

      ctx.fillStyle = '#3a1f14';
      ctx.beginPath();
      ctx.roundRect(-9, -13, 18, 15, 4);
      ctx.fill();
      ctx.fillStyle = isLit ? (hasColor ? '#ffd166' : '#f2ece0') : '#465463';
      ctx.beginPath();
      ctx.roundRect(-6.5, -10.5, 13, 10, 2);
      ctx.fill();
      if (isLit) {
        ctx.fillStyle = '#fff9e6';
        ctx.fillRect(-3, -8.5, 6, 5);
      }
    } else {
      // 钟楼古桥：雕石砌块火盆桥墩（带冰霜檐边、砌石接缝与铁框燃火盆！）
      const r = p.radius;
      ctx.fillStyle = hasColor ? '#4a5768' : '#585450';
      ctx.strokeStyle = '#1f2530';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-r, -r, r * 2, r * 2, 9);
      ctx.fill();
      ctx.stroke();

      // 上层浅色石台 + 砌砖刻线
      ctx.fillStyle = hasColor ? '#728499' : '#827c74';
      ctx.beginPath();
      ctx.roundRect(-r + 6, -r + 5, (r - 6) * 2, (r - 6) * 2, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(30, 38, 52, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r + 6, 0);
      ctx.lineTo(r - 6, 0);
      ctx.moveTo(0, -r + 5);
      ctx.lineTo(0, r - 7);
      ctx.stroke();

      // 边角积雪块
      ctx.fillStyle = hasColor ? 'rgba(225, 240, 252, 0.86)' : 'rgba(232, 226, 214, 0.82)';
      ctx.beginPath();
      ctx.roundRect(-r + 4, -r + 3, 18, 9, 4);
      ctx.roundRect(r - 20, r - 12, 16, 8, 4);
      ctx.fill();

      // 中央锻铁火盆 + 摇曳暖橙火苗与暖光晕
      const flk = 1 + Math.sin(timeSec * 11 + p.y) * 0.1;
      drawGlowStamp(ctx, 0, -2, r * 1.3, 'rgba(255, 168, 65, 0.36)');

      ctx.fillStyle = '#252126';
      ctx.strokeStyle = '#3d3436';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -1, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hasColor ? '#ff6b2b' : '#b8b0a4';
      ctx.beginPath();
      ctx.arc(0, -1, 10.5 * flk, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hasColor ? '#ffd166' : '#e6dfd0';
      ctx.beginPath();
      ctx.arc(0, -2, 6 * flk, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath();
      ctx.arc(0, -2.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. 第 3/5 夜：周期性薄冰裂隙预警与寒泉喷发（禁止原地绕小圈！）
  for (const cr of world.iceCracks) {
    ctx.save();
    ctx.translate(cr.x, cr.y);
    if (!cr.erupted) {
      const p = 1 - cr.timer / Math.max(0.1, cr.maxTimer);
      ctx.fillStyle = `rgba(72, 202, 228, ${0.12 + p * 0.22})`;
      ctx.beginPath();
      ctx.arc(0, 0, cr.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = p > 0.72 ? '#ff4d6d' : '#90e0ef';
      ctx.lineWidth = 2.2 + p * 1.6;
      ctx.setLineDash(DASH_7_5);
      ctx.beginPath();
      ctx.arc(0, 0, cr.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);

      // 蔓延冰裂纹
      ctx.strokeStyle = p > 0.72 ? '#ffd6dd' : '#e0fbfc';
      ctx.lineWidth = 2;
      const crackLen = cr.radius * (0.25 + p * 0.7);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + cr.id * 0.7;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a + 0.14) * crackLen * 0.55, Math.sin(a + 0.14) * crackLen * 0.55);
        ctx.lineTo(Math.cos(a) * crackLen, Math.sin(a) * crackLen);
        ctx.stroke();
      }
      // 收拢倒计时内环
      ctx.beginPath();
      ctx.arc(0, 0, cr.radius * Math.max(0.08, 1 - p), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else {
      const a = Math.max(0, cr.afterglowTimer / 0.55);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(144, 224, 239, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, cr.radius * (1.12 - a * 0.12), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. 古桥窄道护栏边界提示线（当舞台收窄活动区域时清晰界定）
  if (world.stage.arenaBounds) {
    const b = getStageBounds(world.stage);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.24)';
    ctx.lineWidth = 2;
    ctx.setLineDash(DASH_12_10);
    ctx.beginPath();
    ctx.moveTo(b.minX, b.minY - 8);
    ctx.lineTo(b.maxX, b.minY - 8);
    ctx.moveTo(b.minX, b.maxY + 8);
    ctx.lineTo(b.maxX, b.maxY + 8);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    ctx.restore();
  }

  // 5. 永冬裁缝蛛王拉出的真·实体冰丝封锁墙（触碰强减速、轻跃/铁拳可劈碎！）
  for (const wall of world.iceSilkWalls) {
    const alpha = Math.min(1, wall.life / 1.2);
    const stressed = world.iceSilkYarnStress > 0.05;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha * 0.38;
    ctx.strokeStyle = stressed ? '#ff4d6d' : '#00b4d8';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = stressed ? '#ffd6dd' : '#e0fbfc';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
    ctx.stroke();

    // 两端冰晶锚桩
    for (const [ax, ay] of [
      [wall.x1, wall.y1],
      [wall.x2, wall.y2],
    ]) {
      ctx.fillStyle = '#1d3557';
      ctx.beginPath();
      ctx.arc(ax, ay, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#90e0ef';
      ctx.beginPath();
      ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * 绘制铁拳弧光、高压落雷、敌方冰锥弹幕、自律发条浮游炮星体
 */
export function drawCombatVfxLayer(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  // 0. 飞梭牵线织针：绷紧的红毛线连线 + 金针 + 五针织网灼热绊索！
  if (world.tetheredNeedles.length > 0) {
    const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
    ctx.save();
    ctx.lineCap = 'round';

    // 五针织网：相邻插针之间的灼热红线绊索（棱彩阶首尾闭合织成全网！）
    const loomRank = world.getRelicRank('five_needle_loom');
    if (loomRank > 0 && world.tetheredNeedles.length >= 2) {
      const segs =
        loomRank >= 3 && world.tetheredNeedles.length >= 3
          ? world.tetheredNeedles.length
          : world.tetheredNeedles.length - 1;
      for (let i = 0; i < segs; i++) {
        const a = world.tetheredNeedles[i];
        const b = world.tetheredNeedles[(i + 1) % world.tetheredNeedles.length];
        ctx.strokeStyle = loomRank >= 3 ? 'rgba(255, 93, 143, 0.45)' : 'rgba(255, 107, 53, 0.36)';
        ctx.lineWidth = loomRank >= 3 ? 9 : 8;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = loomRank >= 3 ? '#ffd166' : '#ff9f1c';
        ctx.lineWidth = 2.6;
        ctx.setLineDash(DASH_7_5);
        ctx.stroke();
        ctx.setLineDash(DASH_NONE);
      }
    }

    const flashBoost = world.shuttleFullPinFlash > 0 ? 1 : 0;
    const maxTetherLen = getShuttleMaxTetherLength(world);
    let maxStretchRatio = 0;
    const needleSpr = sprites.weaponShuttleNeedle;
    for (const n of world.tetheredNeedles) {
      const tetherDist = Math.hypot(n.x - spool.x, n.y - spool.y);
      const stretchRatio = tetherDist / Math.max(1, maxTetherLen);
      if (stretchRatio > maxStretchRatio) maxStretchRatio = stretchRatio;
      const isStrained = stretchRatio >= 0.72;
      const isCritical = stretchRatio >= 0.88;
      const strainPulse = isCritical && Math.sin(timeSec * 28 + n.id) > 0;

      // 从主角线轴连向织针的双层编织红金拉线（接近最大线长时亮起琥珀/炽白紧绷预警！）
      ctx.strokeStyle = isCritical
        ? 'rgba(255, 77, 109, 0.85)'
        : flashBoost
        ? 'rgba(0, 245, 212, 0.76)'
        : 'rgba(66, 16, 28, 0.78)';
      ctx.lineWidth = isCritical ? 6.4 : flashBoost ? 6.8 : 5.6;
      ctx.beginPath();
      ctx.moveTo(spool.x, spool.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();

      ctx.strokeStyle = strainPulse
        ? '#fff8e7'
        : isStrained
        ? '#ff9f1c'
        : flashBoost
        ? '#ffd166'
        : world.relics.has('ember_thread')
        ? '#ff6b35'
        : '#e84855';
      ctx.lineWidth = isStrained ? 3.2 : 3.0;
      ctx.beginPath();
      ctx.moveTo(spool.x, spool.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();

      ctx.strokeStyle = isCritical || flashBoost ? '#ffffff' : 'rgba(255, 226, 150, 0.85)';
      ctx.lineWidth = isStrained ? 1.6 : 1.3;
      ctx.setLineDash(DASH_5_9);
      ctx.lineDashOffset = (timeSec * (isStrained ? 72 : 46)) % 14;
      ctx.beginPath();
      ctx.moveTo(spool.x, spool.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);
      ctx.lineDashOffset = 0;

      // 高精细 16-bit 黄铜红玉织梭长针本体 + 钉地冰裂锚环
      const ang = Math.atan2(n.vy, n.vx);
      ctx.save();
      ctx.translate(n.x, n.y);
      if (n.state === 'pinned') {
        const pinPulse = 1 + Math.sin(timeSec * 12 + n.id) * 0.16;
        drawGlowStamp(ctx, 0, 0, 22 * pinPulse, flashBoost ? 'rgba(0, 245, 212, 0.55)' : 'rgba(255, 209, 102, 0.45)');
        ctx.strokeStyle = flashBoost ? '#00f5d4' : 'rgba(255, 209, 102, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 12 * pinPulse, 0, Math.PI * 2);
        ctx.stroke();
        // 四角小冰裂定位芒
        ctx.strokeStyle = 'rgba(224, 251, 252, 0.78)';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) {
          const ka = k * (Math.PI / 2) + Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ka) * 8, Math.sin(ka) * 8);
          ctx.lineTo(Math.cos(ka) * 15, Math.sin(ka) * 15);
          ctx.stroke();
        }
      } else {
        drawGlowStamp(ctx, 0, 0, 18, 'rgba(255, 224, 130, 0.55)');
      }
      ctx.rotate(ang);
      if (needleSpr && needleSpr.complete && needleSpr.naturalWidth > 0) {
        ctx.drawImage(needleSpr, -22, -11, 44, 22);
      } else {
        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#3a1c11';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-10, -4.5);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-10, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 当任意飞梭红线接近最大牵引半径（>= 68%）时，在玩家四周显现柔和虚线最大线长提示环，清晰感知拉断边界
    if (maxStretchRatio >= 0.68) {
      const ringAlpha = Math.min(0.45, (maxStretchRatio - 0.68) * 1.4);
      ctx.strokeStyle =
        maxStretchRatio >= 0.88
          ? `rgba(255, 117, 143, ${ringAlpha.toFixed(2)})`
          : `rgba(255, 209, 102, ${ringAlpha.toFixed(2)})`;
      ctx.lineWidth = maxStretchRatio >= 0.88 ? 2.2 : 1.6;
      ctx.setLineDash(DASH_10_8);
      ctx.beginPath();
      ctx.arc(spool.x, spool.y, maxTetherLen, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);
    }
    ctx.restore();
  }

  // 0.5 扯线回抽 / 绷弦突进绯红菱形丝刃斩痕特效（v5.2 升级）
  drawEnhancedThreadSlashes(ctx, world);

  // 0.8 v6.0 高可见度【织绒护盾】：Nano Banana 定制俯视编织护盾环 + 立体柔光罩 + 剩余时间外圈弧，一眼看清！
  if (world.yarnShieldTimer > 0 && !world.playerFrozenStatue) {
    const pulse = 1 + Math.sin(timeSec * 9) * 0.05;
    const r = 37 * pulse;
    const shieldFrac = Math.min(1, world.yarnShieldTimer / 6.0);
    ctx.save();
    ctx.translate(world.player.x, world.player.y);

    // 1. 醒目暖金-冰青半透明立体护盾穹顶底光（无论白雪/黑夜/素描都能一眼辨认！）
    drawGlowStamp(ctx, 0, 0, r * 1.55, 'rgba(255, 214, 102, 0.42)', 'rgba(0, 245, 212, 0.24)');
    ctx.fillStyle = 'rgba(255, 214, 102, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.fill();

    // 2. Nano Banana 定制俯视金红织绒护盾纹章环（缓慢旋转）
    const shieldSpr = sprites.vfxYarnShieldRing;
    if (shieldSpr && shieldSpr.complete && shieldSpr.naturalWidth > 0) {
      ctx.save();
      ctx.rotate(timeSec * 1.45);
      const sz = r * 2.18;
      ctx.drawImage(shieldSpr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    } else {
      ctx.strokeStyle = '#e84855';
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. 外圈清晰倒计时进度弧（随剩余时间缩减，临到期闪烁提示；删除高频变动文字牌杜绝缓存抖动与字噪！）
    const lowBlink = world.yarnShieldTimer < 1.2 && Math.sin(timeSec * 24) > 0;
    ctx.strokeStyle = lowBlink ? '#ff4d6d' : '#fff5cc';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shieldFrac);
    ctx.stroke();
    ctx.restore();
  }

  // 0.82 【织环 · 完美织闪】金红电光反切态光环（提示玩家下一次合环可正面直切破 Boss 架势！）
  if (
    world.weapon === 'loop_scarf' &&
    world.perfectWeaveTimer > 0 &&
    !world.playerFrozenStatue &&
    (world.phase === 'playing' || world.phase === 'finale_p1')
  ) {
    const pulse = 1 + Math.sin(timeSec * 16) * 0.1;
    const r = 27 * pulse;
    ctx.save();
    ctx.translate(world.player.x, world.player.y);
    drawGlowStamp(ctx, 0, 0, r * 1.45, 'rgba(255, 209, 102, 0.42)');
    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, timeSec * 4.2, timeSec * 4.2 + Math.PI * 1.55);
    ctx.stroke();

    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.2;
    ctx.setLineDash(DASH_7_5);
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, -timeSec * 5.0, -timeSec * 5.0 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    ctx.restore();
  }

  // 0.85 【织环 · 织步滑闪】实时闭环瞬斩预览：按玩家/鼠标/红线签名缓存结果，避免静止帧重复扫描几何！
  if (
    world.weapon === 'loop_scarf' &&
    world.weaveSlideCd <= 0 &&
    !world.playerFrozenStatue &&
    (world.phase === 'playing' || world.phase === 'finale_p1')
  ) {
    const tLast = world.trail[world.trail.length - 1];
    const pKey = `${Math.round(world.player.x)}|${Math.round(world.player.y)}|${Math.round(world.mousePos.x)}|${Math.round(world.mousePos.y)}|${world.trail.length}|${tLast ? Math.round(tLast.x) : 0}|${world.yarnBrokenTimer > 0 ? 1 : 0}`;
    if (pKey !== cachedWeavePreviewKey || !cachedWeavePreview) {
      cachedWeavePreviewKey = pKey;
      cachedWeavePreview = computeLoopWeaveSlideTarget(world);
    }
    const preview = cachedWeavePreview;
    if (preview.closedLoop) {
      const poly = preview.closedLoop.polygon;
      ctx.save();
      if (poly.length >= 3) {
        ctx.fillStyle = 'rgba(255, 209, 102, 0.11)';
        ctx.beginPath();
        ctx.moveTo(poly[0].x, poly[0].y);
        for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#48121e';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(preview.start.x, preview.start.y);
      ctx.lineTo(preview.end.x, preview.end.y);
      ctx.stroke();

      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.8;
      ctx.setLineDash(DASH_8_6);
      ctx.lineDashOffset = -((timeSec * 36) % 14);
      ctx.beginPath();
      ctx.moveTo(preview.start.x, preview.start.y);
      ctx.lineTo(preview.end.x, preview.end.y);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);
      ctx.lineDashOffset = 0;

      // 沿闭环瞬斩路线绘制流动金红箭头
      const leapAng = Math.atan2(preview.end.y - preview.start.y, preview.end.x - preview.start.x);
      const leapDist = Math.hypot(preview.end.x - preview.start.x, preview.end.y - preview.start.y);
      if (leapDist > 36) {
        const midX = (preview.start.x + preview.end.x) * 0.5;
        const midY = (preview.start.y + preview.end.y) * 0.5;
        ctx.save();
        ctx.translate(midX, midY);
        ctx.rotate(leapAng);
        ctx.strokeStyle = '#fff5cc';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-6, -6);
        ctx.lineTo(4, 0);
        ctx.lineTo(-6, 6);
        ctx.stroke();
        ctx.restore();
      }

      const pulse = 1 + Math.sin(timeSec * 14) * 0.14;
      ctx.translate(preview.end.x, preview.end.y);
      drawGlowStamp(ctx, 0, 0, 22 * pulse, 'rgba(255, 209, 102, 0.42)');
      ctx.strokeStyle = '#e84855';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 12.5 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.rotate(timeSec * 2.8);
      for (let k = 0; k < 4; k++) {
        const ka = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ka) * 5, Math.sin(ka) * 5);
        ctx.lineTo(Math.cos(ka) * 14, Math.sin(ka) * 14);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff8e7';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 0.9 【绷弦 · 缠臂红拳】按住左键拉弦蓄力：多层红金张力扇形 + 绷弦放射筋线 + 冲击脉冲箭头！
  if (
    world.weapon === 'taut_fist' &&
    world.isChargingFist &&
    world.fistChargeTime >= 0.08 &&
    !world.playerFrozenStatue &&
    (world.phase === 'playing' || world.phase === 'finale_p1')
  ) {
    const ratio = world.fistChargeRatio;
    const isFull = ratio >= 0.99;
    const isSweetSpot = world.fistSweetSpotTimer > 0 && isFull;
    const ang = world.fistAimAngle;
    const arcSpan = Math.PI * 0.61;
    const previewR = 104 + Math.max(0.25, ratio) * 32;

    ctx.save();
    ctx.translate(world.player.x, world.player.y);
    if (isSweetSpot) {
      const sp = 1 + Math.sin(timeSec * 28) * 0.14;
      drawGlowStamp(ctx, 0, 0, 42 * sp, 'rgba(255, 249, 230, 0.68)');
      ctx.strokeStyle = '#fff9e6';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(0, 0, 26 * sp, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = isSweetSpot
      ? 'rgba(255, 224, 120, 0.30)'
      : isFull
      ? 'rgba(255, 77, 109, 0.24)'
      : 'rgba(255, 132, 64, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, previewR, ang - arcSpan * 0.5, ang + arcSpan * 0.5);
    ctx.closePath();
    ctx.fill();

    // 内部放射红弦张力线 + 冲击前推波纹弧
    ctx.strokeStyle = isFull ? 'rgba(255, 224, 120, 0.55)' : 'rgba(255, 93, 143, 0.36)';
    ctx.lineWidth = 1.6;
    for (const frac of [-0.28, 0, 0.28]) {
      const ra = ang + arcSpan * frac;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ra) * 24, Math.sin(ra) * 24);
      ctx.lineTo(Math.cos(ra) * previewR, Math.sin(ra) * previewR);
      ctx.stroke();
    }
    const waveR = 32 + ((timeSec * 140) % Math.max(24, previewR - 32));
    ctx.strokeStyle = isFull ? 'rgba(255, 245, 200, 0.72)' : 'rgba(255, 209, 102, 0.48)';
    ctx.lineWidth = isFull ? 2.8 : 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, waveR, ang - arcSpan * 0.44, ang + arcSpan * 0.44);
    ctx.stroke();

    // 外缘双层深棕+红金描边
    ctx.strokeStyle = '#48121e';
    ctx.lineWidth = isFull ? 5.2 : 3.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, previewR, ang - arcSpan * 0.5, ang + arcSpan * 0.5);
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = isFull ? '#ffd166' : '#ff6b57';
    ctx.lineWidth = isFull ? 3.2 : 2.2;
    ctx.stroke();

    // 脚下紧绷蓄力进度条
    ctx.fillStyle = 'rgba(42, 18, 11, 0.84)';
    ctx.beginPath();
    ctx.roundRect(-24, 22, 48, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = isFull ? '#ffd166' : '#ff5d8f';
    ctx.beginPath();
    ctx.roundRect(-22.5, 23.5, 45 * Math.min(1, world.fistChargeTime / world.fistChargeMaxHold), 4, 2);
    ctx.fill();
    ctx.restore();
  }

  // 0.95 【飞梭 · 牵线织针】纯双摇杆 360° 精准黄铜织梭准星 + 中距有效射程刻度 + 实时余针指示豆！
  if (world.isShuttleDualStick && !world.playerFrozenStatue) {
    const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
    const mx = world.mousePos.x;
    const my = world.mousePos.y;
    const maxPins = getMaxShuttlePins(world);
    const readyPins = Math.max(0, maxPins - world.tetheredNeedles.length);
    const hasPinned = world.tetheredNeedles.length > 0;
    const maxCast = getShuttleMaxCastDist(world);
    const rdx = mx - spool.x;
    const rdy = my - spool.y;
    const rDist = Math.hypot(rdx, rdy);
    const clampX = rDist > maxCast && rDist > 0.01 ? spool.x + (rdx / rDist) * maxCast : mx;
    const clampY = rDist > maxCast && rDist > 0.01 ? spool.y + (rdy / rDist) * maxCast : my;

    ctx.save();
    ctx.strokeStyle = hasPinned ? 'rgba(0, 245, 212, 0.34)' : 'rgba(255, 209, 102, 0.30)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash(DASH_6_6);
    ctx.lineDashOffset = -((timeSec * 22) % 12);
    ctx.beginPath();
    ctx.moveTo(spool.x, spool.y);
    ctx.lineTo(clampX, clampY);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    ctx.lineDashOffset = 0;

    // 当光标超出中距最大射程时，在射程末端标出柔和黄铜锚点，提示飞梭落地止点
    if (rDist > maxCast + 14) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.56)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(clampX, clampY, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(mx, my);
    // 旋转黄铜外圈
    ctx.save();
    ctx.rotate(timeSec * 1.4);
    ctx.strokeStyle = '#3a1c11';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = readyPins === 0 ? '#00f5d4' : '#ffd166';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const ka = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ka) * 7, Math.sin(ka) * 7);
      ctx.lineTo(Math.cos(ka) * 16.5, Math.sin(ka) * 16.5);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    // 准星下方紧凑余针刻度豆（亮金 = 剩余可射针，青色空圈 = 已钉场待收针）
    const pipGap = 7;
    const startX = -((maxPins - 1) * pipGap) / 2;
    for (let i = 0; i < maxPins; i++) {
      const px = startX + i * pipGap;
      const py = 22;
      const isReady = i < readyPins;
      ctx.fillStyle = '#3a1c11';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isReady ? '#ffd166' : '#00f5d4';
      ctx.beginPath();
      ctx.arc(px, py, isReady ? 2.2 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 1. 【发条伴星】改件：同行旅人化作绕身星体（鎏金 +1 颗 / 棱彩 +2 颗星核！）
  const starsRank = world.getRelicRank('clockwork_stars');
  if (starsRank > 0 && (world.phase === 'playing' || world.phase === 'finale_p1')) {
    const bonusStars = starsRank >= 3 ? 2 : starsRank === 2 ? 1 : 0;
    const starCount = Math.max(1, world.knots.length) + bonusStars;
    const orbitR = 58;
    ctx.save();
    ctx.beginPath();
    ctx.arc(world.player.x, world.player.y, orbitR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    for (let i = 0; i < starCount; i++) {
      const a = world.turretOrbitAngle + (i / starCount) * Math.PI * 2;
      const sx = world.player.x + Math.cos(a) * orbitR;
      const sy = world.player.y + Math.sin(a) * orbitR;
      const knot = world.knots[i];
      const col = knot ? COMPANION_MAP[knot.companionId].accentColor : '#ffd166';
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(sx, sy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#2b160e';
      ctx.beginPath();
      ctx.arc(sx, sy, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      if (knot) {
        ctx.drawImage(getPixelIconCanvas(knot.companionId, 1), sx - 6, sy - 6, 12, 12);
      } else {
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2. 绷弦红拳近战多层次月牙拳风涂抹（v5.2 升级）
  drawEnhancedMeleeArcs(ctx, world);

  // 3. 多段分叉锯齿高压落雷（v5.2 升级）
  drawEnhancedLightningBolts(ctx, world, timeSec);

  // 3.5 [7] 手绘羊皮图：横贯 1280×720 全屏的巨型黄金十字星轨激光柱！
  for (const sb of world.starBeams) {
    const a = Math.max(0, sb.life / sb.maxLife);
    ctx.save();
    ctx.globalAlpha = a * 0.34;
    ctx.fillStyle = sb.color;
    ctx.fillRect(0, sb.y - 24 * a, 1280, 48 * a);
    ctx.fillRect(sb.x - 24 * a, 0, 48 * a, 720);

    ctx.globalAlpha = a * 0.92;
    ctx.fillStyle = '#fff8e7';
    ctx.fillRect(0, sb.y - 7 * a, 1280, 14 * a);
    ctx.fillRect(sb.x - 7 * a, 0, 14 * a, 720);
    ctx.restore();
  }

  // 3.6 [5] 金色怀表：展开全屏金色时钟刻度波纹（视觉直感全屏凝时！）
  for (const tf of world.timeFreezePulses) {
    const p = 1 - Math.max(0, tf.life / tf.maxLife);
    const a = Math.max(0, tf.life / tf.maxLife);
    const r = 45 + p * 540;
    ctx.save();
    ctx.translate(tf.x, tf.y);
    ctx.globalAlpha = a * 0.55;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 12 枚钟表刻度线
    ctx.lineWidth = 2.6;
    for (let h = 0; h < 12; h++) {
      const ang = (h / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * (r - 16), Math.sin(ang) * (r - 16));
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      ctx.stroke();
    }
    // 中心指针凝停虚影
    ctx.globalAlpha = a * 0.72;
    ctx.strokeStyle = '#fff8e7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -Math.min(72, r * 0.45));
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.min(48, r * 0.3), -12);
    ctx.stroke();
    ctx.restore();
  }

  // 4. 敌方带寒雾拖尾与晶棱反光的冰锥弹幕（v5.2 升级）
  drawEnhancedEnemyProjectiles(ctx, world);

  // 5. v5.0 生态覆层（双犬绊索、定向雪崩白浪、绝岭白化暴风雪、天文台聚焦光柱）
  drawStageEcologyOverlayLayer(ctx, world, timeSec);
}

/**
 * v5.7 清怪开启的【破晓传送门】渲染：
 * 旋转黄铜星盘门环 + 暖金绯红红线漩涡 + 柔和升腾光柱 + 指向玩家的箭头引导，
 * 即使卸载煤油灯/调色盘也在夜色中清晰瞩目！
 */
export function drawStagePortal(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  const portal = world.stagePortal;
  if (!portal.active || world.phase !== 'playing') return;

  const scale = Math.max(0.1, Math.min(1, portal.openAnim));
  const eased = 1 - Math.pow(1 - scale, 3);
  const r = portal.radius * eased;
  const pulse = 1 + Math.sin(timeSec * 5.2) * 0.06;

  ctx.save();
  ctx.translate(portal.x, portal.y);

  // 1. 外围暖金破晓柔光晕（使用缓存柔光印章，零每帧渐变分配）
  drawGlowStamp(
    ctx,
    0,
    0,
    r * 2.5 * pulse,
    'rgba(255, 224, 130, 0.72)',
    'rgba(255, 93, 143, 0.28)',
    eased
  );

  // 2. Nano Banana 俯视旋转破晓星盘传送门主体
  const portalSpr = sprites.stagePortal;
  if (portalSpr && portalSpr.complete && portalSpr.naturalWidth > 0) {
    ctx.save();
    ctx.rotate(timeSec * 0.85);
    const sz = r * 2.35 * pulse;
    ctx.drawImage(portalSpr, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(26, 16, 36, 0.74)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. 上方精简门牌标签
  if (eased > 0.4) {
    const penActive = world.hasSenseActive('pen');
    const shortTarget = portal.targetLabel.replace(/^前往\s*·\s*/, '');
    const tag = maskTextWithLovePreserved(shortTarget, penActive);
    drawWoodPillTag(ctx, 0, -r - 20, tag, '#fff5dc', '#ffd166', 'bold 11.5px "Microsoft YaHei", sans-serif');
  }
  ctx.restore();

  // 7. 若主角距离传送门较远，在主角脚边画一枚轻盈暖金方向指引箭头！
  const dx = portal.x - world.player.x;
  const dy = portal.y - world.player.y;
  const d = Math.hypot(dx, dy);
  if (d > portal.radius + 78) {
    const ang = Math.atan2(dy, dx);
    const gx = world.player.x + Math.cos(ang) * 44;
    const gy = world.player.y + Math.sin(ang) * 44;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#3e1f14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * 绘制小 Boss 顶部雕花橡木黄铜纹章血条（彻底替代扁平黑底条！）
 */
export function drawMiniBossBar(ctx: CanvasRenderingContext2D, world: GameWorld): void {
  const activeBosses = world.enemies.filter((e) => e.isMiniBoss && e.hp > 0);
  if (activeBosses.length === 0) return;

  const penActive = world.hasSenseActive('pen');
  const frameImg = sprites.bossBarFrame;

  activeBosses.slice(0, 2).forEach((boss, idx) => {
    const w = activeBosses.length > 1 ? 350 : 410;
    const x =
      activeBosses.length > 1
        ? idx === 0
          ? 275
          : 655
        : (1280 - w) / 2;
    const y = 96;
    const hpRatio = Math.max(0, boss.hp / Math.max(1, boss.maxHp));

    ctx.save();
    if (frameImg && frameImg.complete && frameImg.naturalWidth > 0) {
      ctx.drawImage(frameImg, x - 38, y - 34, w + 76, 74);
      ctx.fillStyle = 'rgba(34, 17, 10, 0.68)';
      ctx.beginPath();
      ctx.roundRect(x - 6, y - 22, w + 12, 42, 6);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(54, 27, 16, 0.92)';
      ctx.strokeStyle = boss.vulnerableTimer > 0 ? '#ffd166' : '#c67d3b';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(x - 14, y - 24, w + 28, 46, 10);
      ctx.fill();
      ctx.stroke();
    }

    // 左侧 Boss 名称与虚弱/狂暴标记
    ctx.fillStyle = boss.vulnerableTimer > 0 ? '#ffd166' : boss.kind === 'mirror_self' ? '#72efdd' : '#fff5dc';
    ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    const statusTag = boss.vulnerableTimer > 0
      ? ' · 破防易伤'
      : boss.enragedPhase
      ? ' · 狂暴'
      : '';
    const rawBossTitle = `${boss.bossName ?? '寒潮巨兽'}${statusTag}`;
    ctx.fillText(maskTextWithLovePreserved(rawBossTitle, penActive), x, y - 9);

    // 右侧像素冰甲盾徽章
    if (boss.armorShells > 0) {
      const icon = getPixelIconCanvas('shield_ice', 1);
      for (let i = 0; i < boss.armorShells; i++) {
        ctx.drawImage(icon, x + w - 14 - i * 15, y - 20, 13, 13);
      }
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
      ctx.fillText('护甲已破', x + w, y - 9);
    }

    // 圆角内嵌血槽
    ctx.fillStyle = '#26120c';
    ctx.beginPath();
    ctx.roundRect(x, y + 4, w, 11, 5);
    ctx.fill();

    if (hpRatio > 0) {
      ctx.fillStyle =
        boss.vulnerableTimer > 0
          ? '#f59e0b'
          : boss.kind === 'mirror_self'
          ? '#00b4d8'
          : '#d63344';
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 5, Math.max(6, (w - 2) * hpRatio), 9, 4);
      ctx.fill();
      ctx.fillStyle =
        boss.vulnerableTimer > 0
          ? '#ffe082'
          : boss.kind === 'mirror_self'
          ? '#72efdd'
          : '#ff7585';
      ctx.fillRect(x + 3, y + 6, Math.max(2, (w - 6) * hpRatio), 3);
    }
    ctx.restore();
  });
}

/**
 * 绘制终局增强交互特效：
 * - P1 永冬巨影吹向她的暴风雪扇形寒潮
 * - P2 长按 1.5s 卸载胸口 <3 核心进度环
 * - P3 玩家亲手织就全屏 <3 的 10 颗星光爱心引导节点
 * - P3 终极解码：ERROR: < 3 旋转 90° 化成跳动红心 ♥ + 1(I) · 4(LOVE) · 3(YOU)
 */
export function drawFinaleInteractiveLayer(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  // P1：多层次暴风雪扇形寒潮（内流弧 + 锐利白霜前沿 + 奔涌风丝）
  if (world.phase === 'finale_p1') {
    for (const w of world.bossFrostWaves) {
      const alpha = Math.max(0, w.life / w.maxLife);
      const startA = w.angle - w.spread * 0.5;
      const endA = w.angle + w.spread * 0.5;
      const innerR = Math.max(24, w.radius - 74);
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.globalAlpha = alpha * (w.blockedByPlayer ? 0.22 : 0.44);
      ctx.fillStyle = '#72efdd';
      ctx.beginPath();
      ctx.arc(0, 0, w.radius, startA, endA);
      ctx.arc(0, 0, innerR, endA, startA, true);
      ctx.closePath();
      ctx.fill();

      // 奔涌风雪弧带
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = '#caf0f8';
      ctx.lineWidth = 3.2;
      ctx.setLineDash(DASH_16_10);
      ctx.beginPath();
      ctx.arc(0, 0, w.radius * 0.86, startA + 0.05, endA - 0.05);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);

      // 前沿炽白寒潮锋面
      ctx.globalAlpha = alpha * 0.96;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(0, 0, w.radius, startA, endA);
      ctx.stroke();
      ctx.restore();
    }
  }

  // P2：长按 1.5s 亲手卸载胸口 <3 核心的圆环读条
  if (world.phase === 'finale_p2_knot' && world.finaleP2Sub === 'await_uninstall_hold') {
    const ratio = world.finaleUninstallHold / Math.max(0.1, world.finaleUninstallRequired);
    ctx.save();
    ctx.translate(world.player.x, world.player.y);
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 6;
    ctx.stroke();

    drawWoodPillTag(
      ctx,
      0,
      54,
      ratio > 0 ? '正在卸载胸口 <3 核心…' : '长按 [空格/左键] 卸载 <3 做死结',
      '#ffd6dd',
      '#ff5d8f',
      'bold 12px "Microsoft YaHei", sans-serif'
    );
    ctx.restore();
  }

  // P3：玩家亲手滑过 10 颗星光 <3 节点织出全屏红心！
  if (world.phase === 'finale_p3_heart' && world.finaleP3Sub === 'player_weave_heart') {
    ctx.save();
    const nodes = world.finaleHeartNodes;
    if (nodes.length > 2) {
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y);
      for (let i = 1; i < nodes.length; i++) ctx.lineTo(nodes[i].x, nodes[i].y);
      ctx.closePath();
      ctx.setLineDash(DASH_10_8);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);
    }
    for (const n of nodes) {
      const pulse = 1 + Math.sin(timeSec * 6 + n.x) * 0.16;
      const isLeftSide = n.x <= 640;
      ctx.fillStyle = n.visited ? '#ff5d8f' : isLeftSide ? '#ffd166' : '#ff9ebb';
      ctx.globalAlpha = n.visited ? 0.95 : 0.78;
      ctx.beginPath();
      ctx.arc(n.x, n.y, (n.visited ? 10 : 8) * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff8e7';
      ctx.beginPath();
      ctx.arc(n.x, n.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // 心尖双人相拥汇合指引（静态标签零缓存抖动）
    drawWoodPillTag(
      ctx,
      640,
      548,
      '你滑左半心 · 她沿右半心镜像奔来 · 合织 <3',
      '#ffd6dd',
      '#ff5d8f',
      'bold 12px "Microsoft YaHei", sans-serif'
    );
    ctx.restore();
  }

  // P3 终极高潮：ERROR: < 3 缓缓旋转 90° 化作跳动红心 ♥ + 1(I)·4(LOVE)·3(YOU) + 逐字璀璨点亮「我」「爱」「你」！
  if (world.phase === 'finale_p3_heart' && world.finaleP3Sub === 'heart_decode') {
    const dtNow = world.finaleDecodeTimer;
    const t = Math.min(1, dtNow / 2.2);
    const rotProgress = Math.min(1, Math.max(0, (dtNow - 0.4) / 1.15));
    const easedRot = 1 - Math.pow(1 - rotProgress, 3);
    const angle = easedRot * (Math.PI / 2);

    ctx.save();
    ctx.fillStyle = `rgba(22, 10, 18, ${0.38 * Math.min(1, t * 2)})`;
    ctx.fillRect(0, 0, 1280, 720);

    // 中央上方：旋转中的 <3（初始横写 <3 → 顺时针旋转 90° 变成正立跳动红心 ♥！）
    ctx.save();
    ctx.translate(640, 206);
    if (rotProgress >= 0.7) {
      drawGlowStamp(ctx, 0, 0, 88, 'rgba(255, 93, 143, 0.56)', 'rgba(255, 209, 102, 0.28)');
    }
    const beat = rotProgress >= 1 ? 1 + Math.sin(timeSec * 7.5) * 0.08 : 1;
    ctx.scale(beat, beat);
    ctx.rotate(angle);
    ctx.font = '900 72px "Trebuchet MS", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#2b1016';
    ctx.strokeText('<3', 0, 0);
    ctx.fillStyle = rotProgress > 0.5 ? '#ff4d6d' : '#90e0ef';
    ctx.fillText('<3', 0, 0);
    ctx.restore();

    // 逐字盛放的「我」「爱」「你」三字破晓金印（于 1.4s / 1.95s / 2.5s 依次绽放！）
    const words: Array<{ ch: string; x: number; startAt: number; col: string }> = [
      { ch: '我', x: 520, startAt: 1.35, col: '#ffd166' },
      { ch: '爱', x: 640, startAt: 1.9, col: '#ff5d8f' },
      { ch: '你', x: 760, startAt: 2.45, col: '#ffd166' },
    ];
    for (const wd of words) {
      const wp = Math.min(1, Math.max(0, (dtNow - wd.startAt) / 0.52));
      if (wp <= 0) continue;
      const pop = 0.72 + Math.sin(wp * Math.PI * 0.65) * 0.34;
      ctx.save();
      ctx.translate(wd.x, 304);
      ctx.globalAlpha = wp;
      drawGlowStamp(ctx, 0, 0, 52 * wp, 'rgba(255, 214, 120, 0.52)', 'rgba(255, 93, 143, 0.24)');
      ctx.scale(pop, pop);
      ctx.font = '900 44px "Microsoft YaHei", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#2b1016';
      ctx.strokeText(wd.ch, 0, 0);
      ctx.fillStyle = wd.col;
      ctx.fillText(wd.ch, 0, 0);
      ctx.restore();
    }

    // 1(I) · 4(LOVE) · 3(YOU) 密码解码行与诗意结语（避开中心相拥的两人 y ≈ 426）
    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0, (dtNow - 1.65) / 0.8));
    ctx.font = '900 22px "Trebuchet MS", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2b1016';
    const decodeText = 'UNIT - 1 (I) · 4 (LOVE) · 3 (YOU)';
    ctx.strokeText(decodeText, 640, 504);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(decodeText, 640, 504);

    ctx.globalAlpha = Math.min(1, Math.max(0, (dtNow - 2.65) / 0.85));
    ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
    const poetic = '你不是因为小于三才残缺——你是为了把爱分出去，才成为 <3';
    ctx.strokeText(poetic, 640, 540);
    ctx.fillStyle = '#fff8e7';
    ctx.fillText(poetic, 640, 540);

    if (dtNow >= 3.4) {
      const hintPulse = 0.68 + Math.sin(timeSec * 5.2) * 0.32;
      ctx.globalAlpha = hintPulse;
      drawWoodPillTag(
        ctx,
        640,
        594,
        '点击画面或按 [空格] 步入终章落幕 ▸',
        '#fff5dc',
        '#ffd166',
        'bold 12px "Microsoft YaHei", sans-serif'
      );
    }
    ctx.restore();
    ctx.restore();
  }
}
