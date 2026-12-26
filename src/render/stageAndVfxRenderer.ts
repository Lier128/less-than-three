import { COMPANION_MAP } from '../data/roguelikeData';
import { getStageBounds } from '../data/stages';
import { GameWorld } from '../game/gameWorld';
import { computeLoopWeaveSlideTarget } from '../game/weaponActions';
import { sprites } from './assets';
import { getPixelIconCanvas } from './pixelIcons';
import { drawStageEcologyGroundLayer, drawStageEcologyOverlayLayer } from './stageEcologyRenderer';
import { drawWoodPillTag, getPlayerSpoolAnchor } from './topDownSprites';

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
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 2;
    ctx.strokeRect(wz.x, wz.y, wz.w, wz.h);
    ctx.setLineDash([]);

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

      // 柱顶暖金风灯 / 暖能炉（点亮时绽放强暖光，熄灭时呈暗冷铁色！）
      const pulse = 0.78 + Math.sin(timeSec * 5.2 + p.x) * 0.22;
      if (isLit) {
        const g = ctx.createRadialGradient(0, -5, 2, 0, -5, r * 2.3);
        g.addColorStop(0, `rgba(255, 218, 120, ${0.65 * pulse})`);
        g.addColorStop(1, 'rgba(255, 160, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, -5, r * 2.3, 0, Math.PI * 2);
        ctx.fill();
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
      const g = ctx.createRadialGradient(0, -2, 4, 0, -2, r * 1.3);
      g.addColorStop(0, 'rgba(255, 168, 65, 0.36)');
      g.addColorStop(1, 'rgba(255, 120, 35, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -2, r * 1.3, 0, Math.PI * 2);
      ctx.fill();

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
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, cr.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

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
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(b.minX, b.minY - 8);
    ctx.lineTo(b.maxX, b.minY - 8);
    ctx.moveTo(b.minX, b.maxY + 8);
    ctx.lineTo(b.maxX, b.maxY + 8);
    ctx.stroke();
    ctx.setLineDash([]);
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
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    const flashBoost = world.shuttleFullPinFlash > 0 ? 1 : 0;
    for (const n of world.tetheredNeedles) {
      // 从主角线轴连向织针的绷紧红毛线（满针脉冲时泛青金亮提示右键收线！）
      ctx.strokeStyle = flashBoost ? 'rgba(0, 245, 212, 0.72)' : 'rgba(66, 16, 28, 0.72)';
      ctx.lineWidth = flashBoost ? 6.4 : 5.2;
      ctx.beginPath();
      ctx.moveTo(spool.x, spool.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();

      ctx.strokeStyle = flashBoost
        ? '#ffd166'
        : world.relics.has('ember_thread')
        ? '#ff6b35'
        : '#e84855';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(spool.x, spool.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();

      // 金色织针本体 + 锚点脉冲环
      const ang = Math.atan2(n.vy, n.vx);
      ctx.save();
      ctx.translate(n.x, n.y);
      if (n.state === 'pinned') {
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10 + Math.sin(timeSec * 12 + n.id) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.rotate(ang);
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#3a1c11';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -4.2);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // 0.5 扯线回抽 / 绷弦突进绯红斩痕特效
  for (const ts of world.threadSlashes) {
    const alpha = Math.max(0, ts.life / ts.maxLife);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha * 0.42;
    ctx.strokeStyle = ts.color;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(ts.x1, ts.y1);
    ctx.lineTo(ts.x2, ts.y2);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#fff8e7';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();
  }

  // 0.8 地形互动限时【织绒护盾】：缠绕机身的金红毛线守护环！
  if (world.yarnShieldTimer > 0 && !world.playerFrozenStatue) {
    const pulse = 1 + Math.sin(timeSec * 10) * 0.06;
    const r = 31 * pulse;
    ctx.save();
    ctx.translate(world.player.x, world.player.y);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#e84855';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, timeSec * 2.2, timeSec * 2.2 + Math.PI * 1.65);
    ctx.stroke();

    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, -timeSec * 3.1, -timeSec * 3.1 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 0.85 【织环 · 织步滑闪】实时闭环瞬斩预览：就绪且当前光标方向可闭环时亮起金红虚线与闪烁终点光环！
  if (
    world.weapon === 'loop_scarf' &&
    world.weaveSlideCd <= 0 &&
    !world.playerFrozenStatue &&
    (world.phase === 'playing' || world.phase === 'finale_p1')
  ) {
    const preview = computeLoopWeaveSlideTarget(world);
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
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(preview.start.x, preview.start.y);
      ctx.lineTo(preview.end.x, preview.end.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const pulse = 1 + Math.sin(timeSec * 14) * 0.14;
      ctx.translate(preview.end.x, preview.end.y);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 14 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 11 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff8e7';
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 0.9 【绷弦 · 缠臂红拳】按住左键拉弦蓄力：实时绘制前方 110° 窄扇形瞄准域与满蓄金光提示！
  if (
    world.weapon === 'taut_fist' &&
    world.isChargingFist &&
    world.fistChargeTime >= 0.08 &&
    !world.playerFrozenStatue &&
    (world.phase === 'playing' || world.phase === 'finale_p1')
  ) {
    const ratio = world.fistChargeRatio;
    const isFull = ratio >= 0.99;
    const ang = world.fistAimAngle;
    const arcSpan = Math.PI * 0.61;
    const previewR = 104 + Math.max(0.25, ratio) * 32;

    ctx.save();
    ctx.translate(world.player.x, world.player.y);
    ctx.fillStyle = isFull ? 'rgba(255, 77, 109, 0.22)' : 'rgba(255, 159, 28, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, previewR, ang - arcSpan * 0.5, ang + arcSpan * 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isFull ? '#ffd166' : 'rgba(255, 159, 28, 0.85)';
    ctx.lineWidth = isFull ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, previewR, ang - arcSpan * 0.5, ang + arcSpan * 0.5);
    ctx.closePath();
    ctx.stroke();

    // 脚下紧绷蓄力进度条
    ctx.fillStyle = 'rgba(42, 18, 11, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-22, 20, 44, 6, 3);
    ctx.fill();
    ctx.fillStyle = isFull ? '#ffd166' : '#ff5d8f';
    ctx.beginPath();
    ctx.roundRect(-21, 21, 42 * Math.min(1, world.fistChargeTime / world.fistChargeMaxHold), 4, 2);
    ctx.fill();
    ctx.restore();
  }

  // 0.95 【飞梭 · 牵线织针】纯双摇杆 360° 精准红金准星与微淡引线！
  if (world.isShuttleDualStick && !world.playerFrozenStatue) {
    const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
    const mx = world.mousePos.x;
    const my = world.mousePos.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(spool.x, spool.y);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.translate(mx, my);
    ctx.strokeStyle = world.tetheredNeedles.length > 0 ? '#00f5d4' : '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0);
    ctx.lineTo(15, 0);
    ctx.moveTo(0, -15);
    ctx.lineTo(0, -6);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 15);
    ctx.stroke();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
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

  // 2. 绷弦红拳近战定向扇形拳风弧光（与 110° 真实判定完全一致！）
  for (const ma of world.meleeArcs) {
    const p = 1 - ma.life / ma.maxLife;
    const alpha = Math.max(0, ma.life / ma.maxLife);
    const drawR = ma.isHeavy ? ma.radius * (0.62 + p * 0.38) : ma.radius;
    ctx.save();
    ctx.translate(ma.x, ma.y);
    ctx.globalAlpha = alpha * (ma.isHeavy ? 0.38 : 0.3);
    ctx.fillStyle = ma.color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, drawR, ma.angle - ma.arcSpan * 0.5, ma.angle + ma.arcSpan * 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = ma.isHeavy ? '#fff3b0' : ma.color;
    ctx.lineWidth = ma.isHeavy ? 6 : 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, drawR * 0.95, ma.angle - ma.arcSpan * 0.5, ma.angle + ma.arcSpan * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // 3. 连锁高压落雷弧线
  for (const lb of world.lightningBolts) {
    const alpha = Math.max(0, lb.life / lb.maxLife);
    ctx.save();
    ctx.lineCap = 'round';
    const midX = (lb.x1 + lb.x2) * 0.5 + Math.sin(timeSec * 45 + lb.x1) * 18;
    const midY = (lb.y1 + lb.y2) * 0.5 + Math.cos(timeSec * 45 + lb.y1) * 18;
    ctx.globalAlpha = alpha * 0.4;
    ctx.strokeStyle = lb.color;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(lb.x1, lb.y1);
    ctx.lineTo(midX, midY);
    ctx.lineTo(lb.x2, lb.y2);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // 4. 敌方冰锥弹幕
  for (const ep of world.enemyProjectiles) {
    ctx.save();
    ctx.translate(ep.x, ep.y);
    ctx.rotate(Math.atan2(ep.vy, ep.vx));
    ctx.fillStyle = '#00b4d8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ep.radius + 5, 0);
    ctx.lineTo(-ep.radius, -ep.radius * 0.65);
    ctx.lineTo(-ep.radius * 0.4, 0);
    ctx.lineTo(-ep.radius, ep.radius * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 5. v5.0 生态覆层（双犬绊索、定向雪崩白浪、绝岭白化暴风雪、天文台聚焦光柱）
  drawStageEcologyOverlayLayer(ctx, world, timeSec);
}

/**
 * 绘制小 Boss 顶部雕花橡木黄铜纹章血条（彻底替代扁平黑底条！）
 */
export function drawMiniBossBar(ctx: CanvasRenderingContext2D, world: GameWorld): void {
  const boss = world.enemies.find((e) => e.isMiniBoss && e.hp > 0);
  if (!boss) return;

  const w = 400;
  const x = (1280 - w) / 2;
  const y = 94;
  const hpRatio = Math.max(0, boss.hp / Math.max(1, boss.maxHp));

  ctx.save();
  // 外层深胡桃木底座 + 暖金内描边
  ctx.fillStyle = 'rgba(54, 27, 16, 0.92)';
  ctx.strokeStyle = boss.vulnerableTimer > 0 ? '#ffd166' : '#c67d3b';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(x - 14, y - 24, w + 28, 46, 10);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(236, 169, 93, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x - 10, y - 20, w + 20, 38, 7);
  ctx.stroke();

  // 左侧 Boss 名称与虚弱/加时标记
  ctx.fillStyle = boss.vulnerableTimer > 0 ? '#ffd166' : '#fff5dc';
  ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  const statusTag = boss.vulnerableTimer > 0
    ? ' · 虚弱易伤 ×1.8'
    : world.overtimeBossLock
    ? ' · 极夜加时守门'
    : '';
  ctx.fillText(`${boss.bossName ?? '寒潮巨兽'}${statusTag}`, x, y - 7);

  // 右侧像素冰甲盾徽章
  if (boss.armorShells > 0) {
    const icon = getPixelIconCanvas('shield_ice', 1);
    for (let i = 0; i < boss.armorShells; i++) {
      ctx.drawImage(icon, x + w - 14 - i * 16, y - 19, 13, 13);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#90e0ef';
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.fillText('冰甲', x + w - 18 - boss.armorShells * 16 + 12, y - 7);
  } else {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.fillText('护甲已破', x + w, y - 7);
  }

  // 圆角内嵌血槽
  ctx.fillStyle = '#26120c';
  ctx.beginPath();
  ctx.roundRect(x, y + 2, w, 12, 5);
  ctx.fill();

  if (hpRatio > 0) {
    const grad = ctx.createLinearGradient(x, y + 2, x, y + 14);
    if (boss.vulnerableTimer > 0) {
      grad.addColorStop(0, '#ffd166');
      grad.addColorStop(1, '#f48c06');
    } else {
      grad.addColorStop(0, '#ff6b78');
      grad.addColorStop(1, '#c92a38');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 3, Math.max(6, (w - 2) * hpRatio), 10, 4);
    ctx.fill();
  }
  ctx.restore();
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
  // P1：暴风雪扇形寒潮
  if (world.phase === 'finale_p1') {
    for (const w of world.bossFrostWaves) {
      const alpha = Math.max(0, w.life / w.maxLife);
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.globalAlpha = alpha * (w.blockedByPlayer ? 0.25 : 0.48);
      ctx.fillStyle = '#90e0ef';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, w.radius, w.angle - w.spread * 0.5, w.angle + w.spread * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, w.radius, w.angle - w.spread * 0.5, w.angle + w.spread * 0.5);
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
      -58,
      ratio > 0 ? `正在卸载 <3 核心… ${Math.round(ratio * 100)}%` : '长按 [空格/左键] 卸载胸口 <3 做死结',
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
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const n of nodes) {
      const pulse = 1 + Math.sin(timeSec * 6 + n.x) * 0.16;
      ctx.fillStyle = n.visited ? '#ff5d8f' : '#ffd166';
      ctx.globalAlpha = n.visited ? 0.95 : 0.72;
      ctx.beginPath();
      ctx.arc(n.x, n.y, (n.visited ? 10 : 8) * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff8e7';
      ctx.beginPath();
      ctx.arc(n.x, n.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // P3 终极高潮：ERROR: < 3 缓缓旋转 90° 化作跳动红心 ♥ + 1(I) · 4(LOVE) · 3(YOU)！
  if (world.phase === 'finale_p3_heart' && world.finaleP3Sub === 'heart_decode') {
    const t = Math.min(1, world.finaleDecodeTimer / 2.2);
    const rotProgress = Math.min(1, Math.max(0, (world.finaleDecodeTimer - 0.35) / 1.0));
    const easedRot = 1 - Math.pow(1 - rotProgress, 3);
    const angle = easedRot * (Math.PI / 2);

    ctx.save();
    ctx.fillStyle = `rgba(22, 10, 18, ${0.42 * Math.min(1, t * 2)})`;
    ctx.fillRect(0, 0, 1280, 720);

    ctx.translate(640, 320);
    // 旋转中的 <3（初始横写 <3 → 顺时针旋转 90° 变成正立爱心 ♥！）
    ctx.save();
    const beat = rotProgress >= 1 ? 1 + Math.sin(timeSec * 8) * 0.08 : 1;
    ctx.scale(beat, beat);
    ctx.rotate(angle);
    ctx.font = '900 76px "Trebuchet MS", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#2b1016';
    ctx.strokeText('<3', 0, 0);
    ctx.fillStyle = rotProgress > 0.5 ? '#ff4d6d' : '#90e0ef';
    ctx.fillText('<3', 0, 0);
    ctx.restore();

    // 下方解码文字
    ctx.globalAlpha = Math.min(1, Math.max(0, (world.finaleDecodeTimer - 0.8) / 0.8));
    ctx.font = '900 26px "Trebuchet MS", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2b1016';
    const decodeText = 'UNIT - 1 (I) · 4 (LOVE) · 3 (YOU)';
    ctx.strokeText(decodeText, 0, 88);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(decodeText, 0, 88);

    ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
    const poetic = '你不是因为小于三才残缺——你是为了把爱分出去，才成为 <3';
    ctx.strokeText(poetic, 0, 126);
    ctx.fillStyle = '#fff8e7';
    ctx.fillText(poetic, 0, 126);
    ctx.restore();
  }
}
