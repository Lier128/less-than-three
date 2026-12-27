import { COMPANION_MAP, maskTextWithLovePreserved } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { getMaxShuttlePins } from '../game/weaponActions';
import { dist, generateHeartPolygon } from '../math/loopGeometry';
import { Vec2 } from '../types';
import { getCompanionSprite, sprites } from './assets';
import {
  drawFinaleBossAttacksLayer,
  drawFinaleBossBar,
  drawFinaleColossusBoss,
} from './bossRenderer';
import {
  drawFieldCompanions,
  drawFinaleGatheredWitnesses,
  drawFinaleLoveWordWeaveMarkers,
  drawObservatoryStoryDetails,
  drawPassingLoveLayer,
  drawWorldSpeechBubbles,
} from './npcAndLoveRenderer';
import { getPixelIconCanvas } from './pixelIcons';
import { ScarfRenderer } from './scarfRenderer';
import {
  drawGlowStamp,
  getEraseLightStamp,
  getScreenOverlayCanvas,
  getTintedSprite,
} from './spriteCache';
import {
  drawCombatVfxLayer,
  drawFinaleInteractiveLayer,
  drawMiniBossBar,
  drawStagePortal,
  drawStageTerrainAndHazards,
  resolveStageArenaImages,
} from './stageAndVfxRenderer';
import {
  drawRescuedCompanionCheer,
  drawTopDownCampfire,
  drawTopDownCourier,
  drawTopDownEnemy,
  drawTopDownFrozenVillager,
  drawWoodPillTag,
  getPlayerSpoolAnchor,
} from './topDownSprites';
import { DefeatSceneRenderer } from './defeatSceneRenderer';
import { TitleSceneRenderer } from './titleSceneRenderer';
import {
  drawEnhancedProjectilesAndParticles,
  drawEnhancedShockwaves,
  drawImpactLinesLayer,
  drawImpactScreenFlash,
  drawJuicyPopups,
} from './vfxRenderer';

const DASH_GUIDE_RING: number[] = [9, 7];
const DASH_CEREMONY_ARC: number[] = [8, 6];
const DASH_NONE: number[] = [];

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private scarfRenderer = new ScarfRenderer();
  private titleScene = new TitleSceneRenderer();
  private defeatScene = new DefeatSceneRenderer();
  private nightCanvas: HTMLCanvasElement;
  private nightCtx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private readonly nightW = 320;
  private readonly nightH = 180;
  private readonly nightScale = 0.25;

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;

    // 暗夜遮罩仅含低频柔光梯度，降采样至 1/4 分辨率（320×180）可降低 93.75% 填充开销且光边更柔润
    this.nightCanvas = document.createElement('canvas');
    this.nightCanvas.width = this.nightW;
    this.nightCanvas.height = this.nightH;
    this.nightCtx = this.nightCanvas.getContext('2d')!;
  }

  public render(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    ctx.save();

    if (world.phase === 'title') {
      this.titleScene.render(ctx, world, timeSec);
      ctx.restore();
      return;
    }

    if (world.phase === 'gameover') {
      this.defeatScene.render(ctx, world, timeSec);
      ctx.restore();
      return;
    }

    const allowShake =
      world.phase === 'playing' ||
      world.phase === 'dying' ||
      world.phase === 'finale_p1' ||
      world.phase === 'finale_p2_knot' ||
      world.phase === 'finale_p3_heart';
    if (allowShake) {
      const dyingProgress =
        world.phase === 'dying'
          ? Math.max(0, Math.min(1, world.deathAnimTimer / Math.max(0.1, world.deathAnimDuration)))
          : 0;
      const dyingZoom = dyingProgress > 0 ? (1 - Math.pow(1 - dyingProgress, 2.2)) * 0.08 : 0;
      const totalZoom = world.camZoomPunch + dyingZoom;
      const hasZoom = totalZoom > 0.0005;
      const sx =
        (world.shakeMag > 0.4 ? (Math.random() - 0.5) * world.shakeMag * 1.4 : 0) + world.camKickX;
      const sy =
        (world.shakeMag > 0.4 ? (Math.random() - 0.5) * world.shakeMag * 1.4 : 0) + world.camKickY;
      if (hasZoom) {
        const z = 1 + totalZoom;
        // 死亡演出时焦点温柔向主角略微推近，聚焦发条停摆倒地一幕
        const focusX =
          dyingProgress > 0
            ? this.width * 0.5 + (world.player.x - this.width * 0.5) * 0.28 * dyingProgress
            : this.width * 0.5;
        const focusY =
          dyingProgress > 0
            ? this.height * 0.5 + (world.player.y - this.height * 0.5) * 0.28 * dyingProgress
            : this.height * 0.5;
        ctx.translate(focusX + sx, focusY + sy);
        ctx.scale(z, z);
        ctx.translate(-focusX, -focusY);
      } else if (Math.abs(sx) > 0.1 || Math.abs(sy) > 0.1) {
        ctx.translate(sx, sy);
      }
    }

    const hasColor = world.hasSenseActive('palette');
    const hasLight = world.hasSenseActive('lantern');
    const { colorBg, sketchBg, fallbackTint } = resolveStageArenaImages(world);

    this.drawArenaBackground(hasColor ? colorBg : sketchBg ?? colorBg, !hasColor && !sketchBg);
    if (fallbackTint && hasColor) {
      ctx.fillStyle = fallbackTint;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    this.drawSkateTracks(world);
    drawStageTerrainAndHazards(ctx, world, timeSec, hasColor);

    if (!hasLight) {
      this.drawNightDarknessOverlay(world);
    }

    // 北方山顶极光微光：每过一夜越发明亮温暖，即使拆掉煤油灯也能看见她在山顶引路！（title 态已在顶部短路返回）
    this.drawNorthSummitAurora(world, timeSec);

    this.drawClippedColorfulLoopZones(world, colorBg, timeSec, hasColor, hasLight);
    drawEnhancedShockwaves(ctx, world);

    if (world.phase === 'playing' && !world.isFinale && world.wave === 1 && world.tutorialStep < 3) {
      this.drawLiveOnboardingGuide(world, timeSec);
    }

    this.drawSpawnTelegraphs(world, timeSec);

    if (world.isFinale) {
      this.drawFinaleBossAndHer(world, timeSec, hasColor);
    }

    this.drawCampfiresAndVillagers(world, timeSec);
    drawPassingLoveLayer(ctx, world, timeSec);
    drawFieldCompanions(ctx, world, timeSec);
    drawStagePortal(ctx, world, timeSec);
    this.drawBraidedWoolScarfAndPlaques(world, timeSec, !hasLight || world.relics.has('ember_thread'));

    const foeTarget = world.isFinale ? world.herPos : world.player;
    let enemyById: Map<number, (typeof world.enemies)[number]> | undefined;
    for (let i = 0; i < world.enemies.length; i++) {
      if (world.enemies[i].kind === 'prism_weaver' && world.enemies[i].beamTargetId) {
        enemyById = new Map();
        for (let j = 0; j < world.enemies.length; j++) {
          enemyById.set(world.enemies[j].id, world.enemies[j]);
        }
        break;
      }
    }
    for (const e of world.enemies) {
      drawTopDownEnemy(ctx, e, foeTarget, timeSec, hasColor, world.enemies, enemyById);
    }

    if (world.phase !== 'victory') {
      drawCombatVfxLayer(ctx, world, timeSec);
    }
    this.drawChargeVfxAndCourier(world, timeSec);
    this.drawFlyingThreads(world);
    this.drawFlyingFlowers(world, timeSec);
    drawEnhancedProjectilesAndParticles(ctx, world);
    drawImpactLinesLayer(ctx, world);
    if (world.isFinale) {
      drawObservatoryStoryDetails(ctx, world, timeSec);
      drawFinaleGatheredWitnesses(ctx, world, timeSec);
      drawFinaleBossAttacksLayer(ctx, world, timeSec);
      drawFinaleInteractiveLayer(ctx, world, timeSec);
      drawFinaleLoveWordWeaveMarkers(ctx, world, timeSec);
    }
    if (world.phase !== 'dying') {
      drawMiniBossBar(ctx, world);
      drawFinaleBossBar(ctx, world, timeSec);
    }
    if (world.phase !== 'victory') {
      drawWorldSpeechBubbles(ctx, world);
      drawJuicyPopups(ctx, world, timeSec);
    }
    drawImpactScreenFlash(ctx, world);

    // [4] 占星水晶镜失明感官：外围凝起冰霜星雾隧道暗边！
    if (!world.hasSenseActive('mirror')) {
      this.drawMirrorFrostTunnel(timeSec);
    }

    // [3] 发条八音盒失声感官：与 1-4-3 节拍同步的暖红心跳暗角！
    if (!world.hasSenseActive('musicbox')) {
      this.drawHeartbeatVignette(timeSec);
    }

    // 篝火割爱 1.75s 沉浸剥离演出：直接在当前雪地舞台展示把信物递给旅人的一幕！
    if (world.phase === 'draft' && world.draftStep === 'gift_ceremony' && world.giftCeremony) {
      this.drawGiftCeremonyOverlay(world, timeSec);
    }

    // 人物心灯熄灭死亡幕布：倒地后夜幕柔和收拢为深靛，无缝衔接到「心灯暂熄」战败画卷
    if (world.phase === 'dying') {
      this.drawDeathCurtainOverlay(world);
    }

    // 终局通关全屏电影级星穹幕布（为全屏游戏标题浮现 → 逐渐消失 → 游戏结束铺陈静谧破晓画卷）
    if (world.phase === 'victory') {
      this.drawVictoryCurtainBackdrop(world, timeSec);
    }
    ctx.restore();
  }

  private drawArenaBackground(img: HTMLImageElement | null, fallbackGrayscale: boolean): void {
    const ctx = this.ctx;
    if (img && img.complete && img.naturalWidth > 0) {
      const src = fallbackGrayscale ? getTintedSprite(img, 'grayscale') : img;
      ctx.drawImage(src, 0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = fallbackGrayscale ? '#cfc8b8' : '#cfe2f3';
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private drawSkateTracks(world: GameWorld): void {
    const tracks = world.skateTracks;
    if (tracks.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.lineWidth = 1.5;
    // 按 4 档透明度合批绘制（最多 4 次 stroke 替代 72 次逐段描边！）
    const alphas = [0.09, 0.18, 0.27, 0.36];
    for (let b = 0; b < 4; b++) {
      const lo = b * 0.25;
      const hi = b === 3 ? 9 : (b + 1) * 0.25;
      let any = false;
      ctx.beginPath();
      for (let i = 0; i < tracks.length; i++) {
        const st = tracks[i];
        if (st.life >= lo && st.life < hi) {
          ctx.moveTo(st.x1 - 3, st.y1);
          ctx.lineTo(st.x2 - 3, st.y2);
          ctx.moveTo(st.x1 + 3, st.y1);
          ctx.lineTo(st.x2 + 3, st.y2);
          any = true;
        }
      }
      if (any) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${alphas[b]})`;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawNightDarknessOverlay(world: GameWorld): void {
    const nctx = this.nightCtx;
    const s = this.nightScale;
    nctx.globalAlpha = 1;
    nctx.globalCompositeOperation = 'source-over';
    nctx.clearRect(0, 0, this.nightW, this.nightH);
    nctx.fillStyle = 'rgba(13, 18, 34, 0.72)';
    nctx.fillRect(0, 0, this.nightW, this.nightH);

    const stamp = getEraseLightStamp();
    nctx.globalCompositeOperation = 'destination-out';
    const punchLight = (x: number, y: number, r: number, strength = 0.88) => {
      if (!Number.isFinite(x) || !Number.isFinite(y) || r <= 0) return;
      const sx = x * s;
      const sy = y * s;
      const sr = r * s;
      if (stamp) {
        nctx.globalAlpha = strength;
        nctx.drawImage(stamp, sx - sr, sy - sr, sr * 2, sr * 2);
      } else {
        const g = nctx.createRadialGradient(sx, sy, sr * 0.12, sx, sy, sr);
        g.addColorStop(0, `rgba(0,0,0,${strength})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        nctx.fillStyle = g;
        nctx.beginPath();
        nctx.arc(sx, sy, sr, 0, Math.PI * 2);
        nctx.fill();
      }
    };

    punchLight(world.player.x, world.player.y, 145, 0.92);
    // 即使在黑夜里，北方山顶她的方向与冰封求救旅人的微光依然柔和可辨（看不清路，却看得清需要我的人）
    punchLight(640, 26, 175, 0.65);
    for (const v of world.villagers) {
      if (!v.saved && !v.frozenLost) punchLight(v.x, v.y, 92, 0.78);
    }
    if (world.stagePortal.active) {
      punchLight(world.stagePortal.x, world.stagePortal.y, 195, 0.96);
    }
    if (world.isFinale) punchLight(world.herPos.x, world.herPos.y, 150, 0.95);
    for (const c of world.campfires) {
      if (!c.extinguished && c.cooldown <= 0 && c.usesLeft > 0) punchLight(c.x, c.y, 155, 0.9);
    }
    // v5.0 舞台自发光体：雪镇亮起的镇心暖灯塔、松林亮灯柱与绝岭暖能信标塔均能在星夜中真实破暗发光！
    if (world.hazards.hearthBeacon && world.hazards.hearthBeacon.litTimer > 0) {
      punchLight(world.hazards.hearthBeacon.x, world.hazards.hearthBeacon.y, 185, 0.92);
    }
    for (const l of world.hazards.lanterns) {
      if (l.litTimer > 0) punchLight(l.x, l.y, l.kind === 'heat_beacon' ? 185 : 155, 0.9);
    }
    for (let i = 0; i < world.trail.length; i += 8) {
      punchLight(world.trail[i].x, world.trail[i].y, 72, 0.56);
    }
    nctx.globalAlpha = 1;

    const prevSmooth = this.ctx.imageSmoothingEnabled;
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.drawImage(this.nightCanvas, 0, 0, this.width, this.height);
    this.ctx.imageSmoothingEnabled = prevSmooth;
  }

  private drawClippedColorfulLoopZones(
    world: GameWorld,
    colorBg: HTMLImageElement | null,
    timeSec: number,
    hasColor: boolean,
    hasLight: boolean
  ): void {
    const ctx = this.ctx;
    const needBgReveal = (!hasColor || !hasLight) && !!colorBg && colorBg.complete && colorBg.naturalWidth > 0;
    const lineW = 4.5 + Math.sin(timeSec * 12) * 1.0;

    for (const z of world.paintedZones) {
      if (z.polygon.length < 3 || z.alpha <= 0.02) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, z.alpha * 1.12);
      ctx.beginPath();
      ctx.moveTo(z.polygon[0].x, z.polygon[0].y);
      let minX = z.polygon[0].x;
      let maxX = z.polygon[0].x;
      let minY = z.polygon[0].y;
      let maxY = z.polygon[0].y;
      for (let i = 1; i < z.polygon.length; i++) {
        const pt = z.polygon[i];
        ctx.lineTo(pt.x, pt.y);
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      ctx.closePath();

      // 仅在素描/星夜状态下执行 clip 并在包围盒内局部撕开全彩春色（全彩昼间直接填充多边形，省去 7× 全屏重绘！）
      if (needBgReveal && colorBg) {
        const bx = Math.max(0, Math.floor(minX));
        const by = Math.max(0, Math.floor(minY));
        const bw = Math.min(this.width - bx, Math.ceil(maxX - bx));
        const bh = Math.min(this.height - by, Math.ceil(maxY - by));
        if (bw > 2 && bh > 2) {
          ctx.save();
          ctx.clip();
          const sx = (bx / this.width) * colorBg.naturalWidth;
          const sy = (by / this.height) * colorBg.naturalHeight;
          const sw = (bw / this.width) * colorBg.naturalWidth;
          const sh = (bh / this.height) * colorBg.naturalHeight;
          ctx.drawImage(colorBg, sx, sy, sw, sh, bx, by, bw, bh);
          ctx.restore();
        }
      }

      ctx.fillStyle = z.isFireZone ? 'rgba(255, 132, 36, 0.30)' : 'rgba(255, 122, 165, 0.24)';
      ctx.fill();
      if (Number.isFinite(z.centroid.x) && Number.isFinite(z.centroid.y)) {
        drawGlowStamp(
          ctx,
          z.centroid.x,
          z.centroid.y,
          Math.min(180, Math.max(60, Math.max(maxX - minX, maxY - minY) * 0.55)),
          z.isFireZone ? 'rgba(255, 195, 75, 0.42)' : 'rgba(100, 223, 223, 0.28)',
          z.isFireZone ? 'rgba(255, 84, 0, 0.16)' : 'rgba(255, 209, 102, 0.14)'
        );
      }

      ctx.strokeStyle = z.isFireZone ? '#ff9f1c' : '#ff758f';
      ctx.lineWidth = lineW;
      ctx.stroke();

      // 闭合后前 0.26s 弹性白热瞬闪边缘（增强画圈收网的爽感拍点！）
      const ageSec = (performance.now() - z.createdAt) / 1000;
      if (ageSec < 0.26) {
        const snapT = 1 - ageSec / 0.26;
        ctx.globalAlpha = snapT * 0.92;
        ctx.strokeStyle = '#fffdf5';
        ctx.lineWidth = lineW + 6 * snapT;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawSpawnTelegraphs(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    const hasMapRadar = world.hasSenseActive('map');
    for (const tg of world.spawnTelegraphs) {
      const progress = 1 - tg.timer / tg.maxTimer;
      const isElite =
        tg.kind === 'scissor_crab' ||
        tg.kind === 'frost_rhino' ||
        tg.kind === 'frost_priest' ||
        tg.kind === 'pendulum_golem' ||
        tg.kind === 'storm_herald' ||
        tg.kind === 'mirror_husk' ||
        tg.kind === 'frost_bomber' ||
        tg.kind === 'prism_weaver';
      const col = isElite ? '#ff3355' : '#00b4d8';

      ctx.save();
      if (!hasMapRadar) ctx.globalAlpha = 0.24;
      ctx.translate(tg.x, tg.y);
      ctx.fillStyle = isElite ? 'rgba(255, 51, 85, 0.20)' : 'rgba(0, 180, 216, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, isElite ? 24 : 20, 0, Math.PI * 2);
      ctx.fill();

      const outerR = 22 + (1 - progress) * 32;
      ctx.strokeStyle = col;
      ctx.lineWidth = isElite ? 3.0 : 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, timeSec * 4, timeSec * 4 + Math.PI * 1.7);
      ctx.stroke();

      // 纯视觉危险菱核与感叹符号（Spec 022：彻底去掉每圈汉字标签，画面更干净且零字噪）
      ctx.fillStyle = isElite ? '#ffccd5' : '#caf0f8';
      if (isElite) {
        ctx.fillRect(-4, -7, 2.6, 8);
        ctx.fillRect(1.4, -7, 2.6, 8);
        ctx.fillRect(-4, 3.5, 2.6, 2.6);
        ctx.fillRect(1.4, 3.5, 2.6, 2.6);
      } else {
        ctx.fillRect(-1.4, -7, 2.8, 8);
        ctx.fillRect(-1.4, 3.5, 2.8, 2.8);
      }
      ctx.restore();
    }
  }

  private drawLiveOnboardingGuide(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    ctx.save();
    let targetX = 640;
    let targetY = 215;
    let r = 64;
    let msg = '绕怪画圈 · 左键滑闪 · 右键封口';
    let col = '#ffd166';
    let pillLabel = '绕一圈';
    let showOrbitArrows = world.weapon === 'loop_scarf';

    if (world.tutorialStep === 0 && world.enemies.length > 0) {
      targetX = world.enemies[0].x;
      targetY = world.enemies[0].y;
      if (world.weapon === 'taut_fist') {
        msg = '按住左键蓄力重拳 · 右键雷拳';
        pillLabel = '蓄力重拳';
        showOrbitArrows = false;
      } else if (world.weapon === 'shuttle_needle') {
        msg = 'WASD 移动 · 左键射针 · 右键收线';
        pillLabel = '射针收线';
        showOrbitArrows = false;
      } else {
        msg = '绕怪画圈 · 左键滑闪 · 右键封口';
        pillLabel = '绕一圈';
      }
    } else if (world.tutorialStep === 1) {
      const v = world.villagers.find((x) => !x.saved && !x.frozenLost);
      if (!v) {
        ctx.restore();
        return;
      }
      targetX = v.x;
      targetY = v.y;
      r = 54;
      col = '#ff8fa3';
      pillLabel = '传递暖意';
      msg =
        world.weapon === 'taut_fist'
          ? '击碎寒冰，把胸口的暖意传给旅人'
          : world.weapon === 'shuttle_needle'
          ? '射针扯线破冰，把暖意传给旅人'
          : '绕冰晶画圈，把胸口的暖意传给旅人';
    } else if (world.tutorialStep === 2 && world.campfires.length > 0) {
      targetX = world.campfires[0].x;
      targetY = world.campfires[0].y;
      r = 56;
      col = '#ff9f1c';
      pillLabel = '借火破甲';
      msg = '借篝火命中寒影，灼烧破甲并获护盾';
    } else {
      ctx.restore();
      return;
    }

    const ringR = r + Math.sin(timeSec * 4.5) * 3.5;
    ctx.save();
    ctx.translate(targetX, targetY);
    ctx.rotate(timeSec * 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.setLineDash(DASH_GUIDE_RING);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);

    if (showOrbitArrows) {
      ctx.fillStyle = col;
      for (let i = 0; i < 2; i++) {
        const a = i * Math.PI;
        ctx.save();
        ctx.rotate(a);
        ctx.translate(ringR, 0);
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.lineTo(-4.8, -3.5);
        ctx.lineTo(4.8, -3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();

    drawWoodPillTag(
      ctx,
      targetX,
      targetY - ringR - 14,
      pillLabel,
      '#fff5dc',
      col,
      'bold 11px "Microsoft YaHei", sans-serif'
    );

    // 改用离屏缓存的紧凑暖木飘带（零每帧 measureText / fillText！）
    drawWoodPillTag(
      ctx,
      640,
      74,
      msg,
      '#fff5dc',
      col,
      'bold 12px "Microsoft YaHei", sans-serif'
    );
    ctx.restore();
  }

  private drawCampfiresAndVillagers(world: GameWorld, timeSec: number): void {
    for (const c of world.campfires) {
      let nearPt: Vec2 | null = null;
      if (!c.extinguished && c.cooldown <= 0 && c.usesLeft > 0) {
        let bestD = 135;
        for (let i = Math.max(0, world.trail.length - 30); i < world.trail.length; i += 2) {
          const d = dist(c, world.trail[i]);
          if (d < bestD) {
            bestD = d;
            nearPt = world.trail[i];
          }
        }
      }
      drawTopDownCampfire(
        this.ctx,
        c.x,
        c.y,
        c.flareTimer,
        c.cooldown,
        c.maxCooldown,
        nearPt,
        timeSec,
        c.usesLeft,
        c.maxUses,
        c.extinguished,
        c.respawnTimer
      );
    }

    const penActive = world.hasSenseActive('pen');
    for (const v of world.villagers) {
      if (v.saved) {
        drawRescuedCompanionCheer(this.ctx, v, timeSec);
        continue;
      }
      if (v.frozenLost) continue;
      drawTopDownFrozenVillager(
        this.ctx,
        v,
        COMPANION_MAP[v.companionId].name,
        timeSec,
        world.isVillagerEmbraced(v),
        penActive
      );
    }
  }

  private drawBraidedWoolScarfAndPlaques(
    world: GameWorld,
    timeSec: number,
    isFireLine: boolean
  ): void {
    const ctx = this.ctx;
    if (world.usesScarf) {
      this.scarfRenderer.drawMainScarfAndPlaques(ctx, world, timeSec, isFireLine);
    }

    // 终局第3阶段：逆序飞回的发光信物彗星 + 对应旅人真实像素形象现身送光 + 编织全屏 <3 破晓红丝带！
    if (world.phase === 'finale_p3_heart') {
      for (const c of world.finaleReturnComets) {
        ctx.save();
        // 在彗星出发点显现送出暖光的对应旅人真实像素精灵！
        if (c.companionId) {
          const sp = getCompanionSprite(c.companionId);
          if (sp && sp.complete && sp.naturalWidth > 0) {
            ctx.globalAlpha = Math.max(0.15, 1 - c.progress * 0.72);
            ctx.drawImage(sp, c.startX - 24, c.startY - 26, 48, 48);
          }
        }
        ctx.globalAlpha = 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(
          c.x - (world.herPos.x - c.startX) * 0.14,
          c.y - (world.herPos.y - c.startY) * 0.14
        );
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 3.5;
        ctx.stroke();

        ctx.fillStyle = '#2b160e';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffd166';
        ctx.stroke();
        ctx.drawImage(getPixelIconCanvas(c.keepsakeId ?? 'heart', 2), c.x - 11, c.y - 11, 22, 22);
        ctx.restore();
      }

      if (world.finaleHeartWeaveStarted && world.finaleHeartWeaveProgress > 0) {
        const heartPts = generateHeartPolygon(
          640,
          355,
          20.5 * Math.min(1.06, 0.72 + world.finaleHeartWeaveProgress * 0.34)
        );
        this.scarfRenderer.drawWovenHeartRibbon(
          ctx,
          heartPts,
          Math.min(1, world.finaleHeartWeaveProgress),
          timeSec
        );
      }
    }
  }

  private drawChargeVfxAndCourier(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    const chargeRatio = world.chargeRatio;
    const isChargeRushing = world.chargeDashTimer > 0;

    if (isChargeRushing && !world.playerFrozenStatue) {
      const rushAng = Math.atan2(world.playerVel.y, world.playerVel.x);
      ctx.save();
      ctx.translate(world.player.x, world.player.y);
      ctx.rotate(rushAng);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.78)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const ox = -18 - i * 14;
        ctx.globalAlpha = 0.72 - i * 0.2;
        ctx.beginPath();
        ctx.moveTo(ox + 12, -16 + i * 3);
        ctx.lineTo(ox + 22, 0);
        ctx.lineTo(ox + 12, 16 - i * 3);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (chargeRatio > 0 && !world.playerFrozenStatue) {
      const ang = world.chargeAimAngle;
      const arrowLen = 54 + chargeRatio * 84;
      const isFull = chargeRatio >= 0.99;
      ctx.save();
      ctx.translate(world.player.x, world.player.y);
      ctx.beginPath();
      ctx.arc(0, 0, 27, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeRatio);
      ctx.strokeStyle = isFull ? '#fff3b0' : '#ffd166';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(arrowLen, 0);
      ctx.strokeStyle = isFull ? '#fff3b0' : '#ffd166';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(arrowLen + 10, 0);
      ctx.lineTo(arrowLen - 4, -7);
      ctx.lineTo(arrowLen - 4, 7);
      ctx.closePath();
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      ctx.restore();
    }

    const aimDx = world.mousePos.x - world.player.x;
    const aimDy = world.mousePos.y - world.player.y;
    const aimAngle = Math.hypot(aimDx, aimDy) > 8 ? Math.atan2(aimDy, aimDx) : world.playerAngle;
    const shuttleMaxCount = getMaxShuttlePins(world);
    const shuttleReadyCount = Math.max(0, shuttleMaxCount - world.tetheredNeedles.length);
    const fistPunchAnimRatio =
      world.fistPunchAnimTimer > 0 && world.fistPunchDuration > 0
        ? Math.min(1, world.fistPunchAnimTimer / world.fistPunchDuration)
        : 0;

    const isDying = world.phase === 'dying';
    const deathProgress = isDying
      ? Math.max(0.01, Math.min(1, world.deathAnimTimer / Math.max(0.1, world.deathAnimDuration)))
      : 0;

    drawTopDownCourier(
      ctx,
      world.player,
      world.playerVel,
      timeSec,
      !isDying && (world.dashTimer > 0 || isChargeRushing || world.weaveSlideDashTimer > 0),
      world.playerFrozenStatue,
      !isDying && world.invulnTimer > 0 && !isChargeRushing && Math.floor(timeSec * 16) % 2 === 0,
      world.weapon === 'taut_fist',
      8 - world.bodyKeepsakes.size,
      world.playerAnimPhase,
      !isDying && world.hearts > 0 && world.hearts < 3 && world.phase === 'playing',
      !isDying && world.playerIsMoving,
      {
        bankAngle: world.playerBankAngle,
        squash: world.playerSquash,
        recoilX: world.playerRecoilX,
        recoilY: world.playerRecoilY,
        windupAngle: world.playerWindupAngle,
        scarfTip: world.playerScarfTip,
        afterimages: world.playerAfterimages,
        fistChargeRatio: world.fistChargeRatio,
        isChargingFist: !isDying && world.isChargingFist,
        fistAimAngle: world.fistAimAngle,
        fistPunchAnimRatio: isDying ? 0 : fistPunchAnimRatio,
        fistPunchSide: world.fistPunchSide,
        fistPunchHeavy: world.fistPunchHeavy,
        fistPunchAngle: world.fistPunchAngle,
        weapon: world.weapon,
        usesScarf: world.usesScarf,
        aimAngle,
        shuttleReadyCount,
        shuttleMaxCount,
        shuttleFullPinFlash: world.shuttleFullPinFlash,
        weaveSlideReady: world.weaveSlideCd <= 0,
        loopFlowActive: world.loopFlowTimer > 0,
        comboCount: world.comboCount,
        deathProgress,
        deathFallSide: world.deathFallSide,
      }
    );

    if (isChargeRushing && !world.playerFrozenStatue) {
      ctx.save();
      ctx.translate(world.player.x, world.player.y);
      ctx.beginPath();
      ctx.arc(0, 0, 29 + Math.sin(timeSec * 26) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawFlyingThreads(world: GameWorld): void {
    const ctx = this.ctx;
    const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
    for (const ft of world.flyingThreads) {
      const dx = spool.x - ft.x;
      const dy = spool.y - ft.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d;
      const ny = dx / d;
      const tailX = ft.x - (dx / d) * Math.min(26, d * 0.32);
      const tailY = ft.y - (dy / d) * Math.min(26, d * 0.32);
      const ctrlX = (ft.x + tailX) * 0.5 + nx * 6;
      const ctrlY = (ft.y + tailY) * 0.5 + ny * 6;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, ft.x, ft.y);
      ctx.strokeStyle = '#48121e';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = ft.color;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.fillStyle = '#fff8e7';
      ctx.beginPath();
      ctx.arc(ft.x, ft.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFlyingFlowers(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    const icon = getPixelIconCanvas('flower', 2);
    for (const fl of world.flyingFlowers) {
      const pulse = 1 + Math.sin(timeSec * 12 + fl.id) * 0.14;
      drawGlowStamp(ctx, fl.x, fl.y, 18 * pulse, 'rgba(255, 220, 120, 0.72)');
      ctx.drawImage(icon, fl.x - 11, fl.y - 11, 22, 22);
    }
  }

  private drawFinaleBossAndHer(world: GameWorld, timeSec: number, hasColor: boolean): void {
    const ctx = this.ctx;

    // 终局 P2 寒潮降临：1/4 分辨率预渲染覆层，零每帧全屏径向渐变分配
    if (world.phase === 'finale_p2_knot') {
      const frostRatio = Math.min(1, world.finaleShrinkElapsed / world.finaleShrinkDuration);
      const alpha = world.playerFrozenStatue ? 0.42 : 0.14 + frostRatio * 0.28;
      const ov = getScreenOverlayCanvas('p2_frost');
      if (ov) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(ov, 0, 0, this.width, this.height);
        ctx.restore();
      }
    }

    drawFinaleColossusBoss(ctx, world, timeSec, hasColor);

    // 终局 P2 冰封瞬间：阶段 1 起圈内的她苏醒，阶段 2 跨出暖环半步，向圈外化作冰雕的你牵出一道流光金红丝线！
    const awakenedInP2 =
      world.phase === 'finale_p2_knot' &&
      world.playerFrozenStatue &&
      world.finaleSilenceStage >= 1;
    const herSteppedPos = awakenedInP2
      ? {
          x: world.herPos.x + (world.player.x - world.herPos.x) * 0.28 * world.herAwakenStep,
          y: world.herPos.y + (world.player.y - world.herPos.y) * 0.28 * world.herAwakenStep,
        }
      : world.herPos;

    if (world.phase === 'finale_p2_knot' && world.playerFrozenStatue) {
      ctx.save();
      if (awakenedInP2) {
        const mx = (herSteppedPos.x + world.player.x) / 2;
        const my = (herSteppedPos.y + world.player.y) / 2 - 28;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(herSteppedPos.x, herSteppedPos.y);
        ctx.quadraticCurveTo(mx, my, world.player.x, world.player.y);
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = '#ff5d8f';
        ctx.lineWidth = 11;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        for (let k = 0; k < 3; k++) {
          const u = (timeSec * 0.55 + k / 3) % 1;
          const bx =
            (1 - u) * (1 - u) * herSteppedPos.x +
            2 * (1 - u) * u * mx +
            u * u * world.player.x;
          const by =
            (1 - u) * (1 - u) * herSteppedPos.y +
            2 * (1 - u) * u * my +
            u * u * world.player.y;
          ctx.fillStyle = '#fff8e7';
          ctx.beginPath();
          ctx.arc(bx, by, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 圈外小木偶胸口余温渐熄的微弱琥珀红点
      const ember = Math.max(0, 1 - world.finaleHeartDimTimer / 1.45);
      if (ember > 0.02) {
        ctx.globalAlpha = ember * 0.36;
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(world.player.x, world.player.y, 17 * ember, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = ember * 0.88;
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath();
        ctx.arc(world.player.x, world.player.y, 9 * ember, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 终局 P3 / 通关落幕 结余干花春绽：一路舍不得花掉的冬日干花，在山顶全部开成真实春花！
    if (
      (world.phase === 'finale_p3_heart' || world.phase === 'victory') &&
      world.finaleSpringFlowers.length > 0
    ) {
      ctx.save();
      for (const fl of world.finaleSpringFlowers) {
        const bloom = Math.min(1, Math.max(0, (world.heartSupernovaAnim + world.finaleHeartWeaveProgress + 0.35 - fl.delay * 0.35)));
        if (bloom <= 0.05) continue;
        ctx.save();
        ctx.translate(fl.x, fl.y);
        const s = fl.scale * (0.45 + bloom * 0.55) * (1 + Math.sin(timeSec * 3.5 + fl.x) * 0.05);
        ctx.scale(s, s);
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2 + timeSec * 0.25;
          ctx.fillStyle = fl.petalColor;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 4.8, 3.3, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = fl.color;
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 终局 P3 双向镜像织心：绘制苏醒的她牵引的右半颗心暖金红丝带！
    if (
      world.phase === 'finale_p3_heart' &&
      world.finaleP3Sub === 'player_weave_heart' &&
      world.herTrail.length > 1
    ) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(world.herTrail[0].x, world.herTrail[0].y);
      for (let i = 1; i < world.herTrail.length; i++) {
        ctx.lineTo(world.herTrail[i].x, world.herTrail[i].y);
      }
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#ff5d8f';
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.globalAlpha = 0.96;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 5.5;
      ctx.stroke();
      ctx.restore();
    }

    const drawHerAt =
      world.phase === 'victory' ||
      (world.phase === 'finale_p3_heart' &&
        (world.finaleP3Sub === 'player_weave_heart' || world.finaleP3Sub === 'heart_decode'))
        ? world.herWeavePos
        : herSteppedPos;

    ctx.save();
    const coldShiverX =
      world.phase === 'finale_p1' && world.herWarmth < 55
        ? Math.sin(timeSec * 28) * 1.4
        : 0;
    ctx.translate(drawHerAt.x + coldShiverX, drawHerAt.y);

    const herAwakeVisual =
      awakenedInP2 || world.phase === 'finale_p3_heart' || world.phase === 'victory';
    if (herAwakeVisual) {
      drawGlowStamp(
        ctx,
        0,
        0,
        68 + Math.sin(timeSec * 4) * 6,
        'rgba(255, 225, 140, 0.55)',
        'rgba(255, 117, 143, 0.24)'
      );
    }

    const herSprite =
      herAwakeVisual && sprites.awakenedGirl
        ? sprites.awakenedGirl
        : sprites.sleepingGirl;
    if (herSprite) ctx.drawImage(herSprite, -32, -34, 64, 64);

    if (world.phase === 'finale_p2_knot' && world.finaleP2Sub === 'shrinking') {
      ctx.beginPath();
      ctx.arc(0, 0, 56 + Math.sin(timeSec * 6) * 4, 0, Math.PI * 2);
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      const shrinking = world.finaleShrinkElapsed < world.finaleShrinkDuration;
      drawWoodPillTag(
        ctx,
        0,
        -76,
        shrinking
          ? '寒霜冻短围巾 · 仅够绕她织完最后一圈'
          : '仅剩 275px · 绕着她闭合最后的守护红环',
        '#fff3b0',
        '#ffd166',
        'bold 12px "Microsoft YaHei", sans-serif'
      );
    }
    ctx.restore();
  }

  private drawNorthSummitAurora(world: GameWorld, timeSec: number): void {
    const overlay = getScreenOverlayCanvas('north_aurora');
    if (!overlay) return;
    const progress = world.isFinale ? 1 : Math.min(0.88, 0.22 + (world.wave - 1) * 0.16);
    const shimmer = 0.78 + Math.sin(timeSec * 2.2) * 0.22;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = (0.24 + progress * 0.26) * shimmer;
    ctx.drawImage(overlay, 0, 0, this.width, this.height);
    ctx.restore();
  }

  private drawMirrorFrostTunnel(timeSec: number): void {
    const overlay = getScreenOverlayCanvas('frost_tunnel');
    if (!overlay) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.92 + Math.sin(timeSec * 2.4) * 0.08;
    ctx.drawImage(overlay, 0, 0, this.width, this.height);
    ctx.restore();
  }

  private drawGiftCeremonyOverlay(world: GameWorld, timeSec: number): void {
    const cer = world.giftCeremony;
    if (!cer) return;
    const ctx = this.ctx;
    const comp = COMPANION_MAP[cer.companionId];
    const p = Math.min(1, cer.elapsed / Math.max(0.1, cer.duration));
    const flyP = Math.min(1, p / 0.45);
    const ease = 1 - Math.pow(1 - flyP, 3);

    const robotPos = { x: 470, y: 350 };
    const compPos = { x: 810, y: 350 };
    const orbX = robotPos.x + (compPos.x - robotPos.x) * ease;
    const orbY = robotPos.y - Math.sin(ease * Math.PI) * 72;

    ctx.save();
    // 柔暗四周，突出中央递出信物的舞台焦点（预渲染覆层，零每帧渐变）
    const vigOv = getScreenOverlayCanvas('ceremony_vig');
    if (vigOv) {
      ctx.drawImage(vigOv, 0, 0, this.width, this.height);
    }

    // 中央暖石篝火与围坐观礼的其他已获救同行旅人，营造围炉割爱温度！
    drawTopDownCampfire(ctx, 640, 392, 0.65, 0, 3.2, null, timeSec, 3, 3, false, 0);
    const watchers = world.knots
      .map((k) => k.companionId)
      .filter((cid) => cid !== cer.companionId)
      .slice(0, 4);
    for (let wi = 0; wi < watchers.length; wi++) {
      const wsp = getCompanionSprite(watchers[wi]);
      if (!wsp || !wsp.complete || wsp.naturalWidth <= 0) continue;
      const wx = 530 + wi * 74;
      const wy = 264 + (wi % 2) * 10;
      const bounce = flyP >= 0.9 ? Math.abs(Math.sin(timeSec * 8 + wi)) * 4 : 0;
      drawGlowStamp(ctx, wx, wy, 28, 'rgba(255, 214, 130, 0.35)');
      ctx.drawImage(wsp, wx - 20, wy - 24 - bounce, 40, 40);
      if (flyP >= 0.92) {
        ctx.drawImage(getPixelIconCanvas('heart', 1), wx - 6, wy - 36 - bounce, 12, 12);
      }
    }

    // 左侧 UNIT-143 俯身递出信物
    drawTopDownCourier(ctx, robotPos, { x: 1, y: 0 }, timeSec, false, false, false, false, 8 - world.bodyKeepsakes.size, 0, false, false);

    // 右侧对应旅人真实像素精灵：收到信物瞬间被暖金/专属光晕彻底点亮！
    if (flyP >= 0.85) {
      const lit = Math.max(0, Math.min(1, (p - 0.38) / 0.28));
      drawGlowStamp(
        ctx,
        compPos.x,
        compPos.y,
        76 * lit + 16,
        'rgba(255, 232, 150, 0.72)',
        `${comp.accentColor}55`
      );
    }
    const sp = getCompanionSprite(cer.companionId);
    if (sp && sp.complete && sp.naturalWidth > 0) {
      const hop = flyP >= 0.9 ? Math.abs(Math.sin(timeSec * 12)) * 6 : 0;
      ctx.drawImage(sp, compPos.x - 32, compPos.y - 36 - hop, 64, 64);
      if (flyP >= 0.88) {
        ctx.drawImage(getPixelIconCanvas('heart', 2), compPos.x - 8, compPos.y - 54 - hop, 16, 16);
      }
    }

    // 从胸口飞向旅人的流光信物轨迹
    ctx.beginPath();
    ctx.moveTo(robotPos.x, robotPos.y - 6);
    ctx.quadraticCurveTo(640, 275, compPos.x, compPos.y - 6);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 4;
    ctx.setLineDash(DASH_CEREMONY_ARC);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);

    ctx.fillStyle = '#2b160e';
    ctx.beginPath();
    ctx.arc(orbX, orbY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = cer.matched ? '#ff5d8f' : '#ffd166';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.drawImage(getPixelIconCanvas(cer.keepsakeId, 2), orbX - 12, orbY - 12, 24, 24);
    ctx.restore();
  }

  private drawDeathCurtainOverlay(world: GameWorld): void {
    const ctx = this.ctx;
    const t = Math.max(0, world.deathAnimTimer);
    const dur = Math.max(0.2, world.deathAnimDuration);
    const p = Math.min(1, t / dur);

    ctx.save();
    // 1. 0.18..1.0 期间使用预渲染暗角柔化四周，聚光主角倒地位置（零每帧渐变分配）
    if (p > 0.14) {
      const vigOv = getScreenOverlayCanvas('ceremony_vig');
      if (vigOv) {
        ctx.globalAlpha = Math.min(0.82, (p - 0.14) * 1.15);
        ctx.drawImage(vigOv, 0, 0, this.width, this.height);
      }
    }

    // 2. 0.96s..1.65s 柔和深靛合幕，与 DefeatSceneRenderer 的 #090d1c 淡入无缝衔接
    const fadeStart = dur * 0.58;
    if (t > fadeStart) {
      const fadeT = Math.min(1, (t - fadeStart) / Math.max(0.1, dur - fadeStart));
      const eased = fadeT * fadeT * (3 - 2 * fadeT);
      ctx.globalAlpha = eased;
      ctx.fillStyle = '#090d1c';
      ctx.fillRect(0, 0, this.width, this.height);

      // 幕布将合之际在主角位置留下一丝极轻的暖红心灯余光渐隐
      const emberAlpha = Math.max(0, (1 - fadeT) * 0.65);
      if (emberAlpha > 0.02) {
        drawGlowStamp(
          ctx,
          world.player.x,
          world.player.y + 4,
          44,
          'rgba(255, 93, 143, 0.55)',
          'rgba(255, 209, 102, 0.22)',
          emberAlpha
        );
      }
    }
    ctx.restore();
  }

  private drawVictoryCurtainBackdrop(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    const t = Math.max(0, world.victoryCurtainTimer);
    // 幕布由破晓微暗柔和渐深至沉静星穹（保留山顶春花与相拥剪影的淡淡温度）
    const veilAlpha = Math.min(0.82, 0.42 + Math.min(1, t / 2.2) * 0.4);

    ctx.save();
    ctx.fillStyle = `rgba(11, 13, 27, ${veilAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, this.width, this.height);

    // 柔和中心暖金破晓光晕（随标题淡出而收束成静谧星辉）
    const titleGlowWeight =
      world.victoryCurtainStage === 'title_in'
        ? Math.min(1, t / 1.4)
        : world.victoryCurtainStage === 'title_out'
        ? Math.max(0.28, 1 - (t - 3.4) / 2.4)
        : 0.42;
    const breath = 1 + Math.sin(timeSec * 1.6) * 0.05;
    drawGlowStamp(
      ctx,
      640,
      344,
      360 * breath,
      'rgba(255, 214, 128, 0.24)',
      'rgba(255, 108, 138, 0.12)',
      titleGlowWeight
    );

    // 极轻盈的星穹闪烁星点（零重绘压力，营造冬去春来的片尾夜空氛围）
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 197 + 83) % 1200) + 40;
      const sy = ((i * 131 + 47) % 620) + 40;
      const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * (1.2 + (i % 4) * 0.45) + i * 1.7));
      ctx.globalAlpha = tw * 0.55;
      ctx.fillStyle = i % 3 === 0 ? '#ffd884' : i % 3 === 1 ? '#ffd0dc' : '#e4f2ff';
      const sz = i % 5 === 0 ? 3 : 2;
      ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.restore();
  }

  private drawHeartbeatVignette(timeSec: number): void {
    const overlay = getScreenOverlayCanvas('heartbeat');
    if (!overlay) return;
    // 与 SoundEngine 1-4-3 节拍同步的 16 步暖红搏动！
    const step = Math.floor(timeSec / 0.35) % 16;
    const beat143 = [1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0];
    const frac = (timeSec % 0.35) / 0.35;
    const pulse = beat143[step] ? Math.pow(1 - frac, 1.8) * 0.34 : 0.04;
    if (pulse <= 0.01) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.drawImage(overlay, 0, 0, this.width, this.height);
    ctx.restore();
  }
}
