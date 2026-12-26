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
import { TitleSceneRenderer } from './titleSceneRenderer';
import {
  drawEnhancedProjectilesAndParticles,
  drawEnhancedShockwaves,
  drawImpactLinesLayer,
  drawImpactScreenFlash,
  drawJuicyPopups,
} from './vfxRenderer';

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private scarfRenderer = new ScarfRenderer();
  private titleScene = new TitleSceneRenderer();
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

    const allowShake =
      world.phase === 'playing' ||
      world.phase === 'finale_p1' ||
      world.phase === 'finale_p2_knot' ||
      world.phase === 'finale_p3_heart';
    if (allowShake && world.shakeMag > 0.4) {
      ctx.translate(
        (Math.random() - 0.5) * world.shakeMag * 1.5,
        (Math.random() - 0.5) * world.shakeMag * 1.5
      );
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
    drawStagePortal(ctx, world, timeSec);
    this.drawBraidedWoolScarfAndPlaques(world, timeSec, !hasLight || world.relics.has('ember_thread'));

    const foeTarget = world.isFinale ? world.herPos : world.player;
    for (const e of world.enemies) {
      drawTopDownEnemy(ctx, e, foeTarget, timeSec, hasColor, world.enemies);
    }

    drawCombatVfxLayer(ctx, world, timeSec);
    this.drawChargeVfxAndCourier(world, timeSec);
    this.drawFlyingThreads(world);
    this.drawFlyingFlowers(world, timeSec);
    drawEnhancedProjectilesAndParticles(ctx, world);
    drawImpactLinesLayer(ctx, world);
    if (world.isFinale) {
      drawFinaleBossAttacksLayer(ctx, world, timeSec);
      drawFinaleInteractiveLayer(ctx, world, timeSec);
    }
    drawMiniBossBar(ctx, world);
    drawFinaleBossBar(ctx, world, timeSec);
    drawJuicyPopups(ctx, world, timeSec);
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
    const penActive = world.hasSenseActive('pen');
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
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      const outerR = 22 + (1 - progress) * 34;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, timeSec * 4, timeSec * 4 + Math.PI * 1.7);
      ctx.stroke();

      const tagMap: Partial<Record<typeof tg.kind, string>> = {
        scissor_crab: '!剪蟹',
        frost_rhino: '!重犀',
        frost_priest: '!歌者',
        icicle_caster: '!冰弓',
        split_snowball: '!雪团',
        snow_roller: '!滚球',
        pine_burrower: '!雪貂',
        lantern_moth: '!寒蛾',
        ice_skater_wraith: '!冰刃',
        glacier_turtle: '!冰龟',
        clockwork_hound: '!双犬',
        pendulum_golem: '!铜傀',
        storm_herald: '!唤潮',
        mirror_husk: '!089',
        frost_bomber: '!甲虫',
        prism_weaver: '!折光',
      };
      const tag = maskTextWithLovePreserved(tagMap[tg.kind] ?? '!', penActive);
      ctx.fillStyle = isElite ? '#ffccd5' : '#caf0f8';
      ctx.font = '900 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, 0, 0);
      ctx.restore();
    }
  }

  private drawLiveOnboardingGuide(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    ctx.save();
    let targetX = 640;
    let targetY = 215;
    let r = 64;
    let msg = '绕怪画圈收网 · 左键织步滑闪 · 右键闪电封口';
    let col = '#ffd166';
    let pillLabel = '绕一圈';
    let showOrbitArrows = world.weapon === 'loop_scarf';

    if (world.tutorialStep === 0 && world.enemies.length > 0) {
      targetX = world.enemies[0].x;
      targetY = world.enemies[0].y;
      if (world.weapon === 'taut_fist') {
        msg = '按住左键蓄力松手出重拳 · 右键闪现雷拳破防';
        pillLabel = '蓄力重拳';
        showOrbitArrows = false;
      } else if (world.weapon === 'shuttle_needle') {
        msg = 'WASD 移动 · 左键瞄准射针 · 右键随时扯线收割';
        pillLabel = '射针收线';
        showOrbitArrows = false;
      } else {
        msg = '绕怪画圈收网 · 左键织步滑闪 · 右键闪电封口';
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
      col = '#ffd166';
      pillLabel =
        world.weapon === 'taut_fist'
          ? '重拳破冰'
          : world.weapon === 'shuttle_needle'
          ? '钉针救人'
          : '绕圈救人';
      msg =
        world.weapon === 'taut_fist'
          ? '对准冰晶蓄力出拳，把旅人救出来'
          : world.weapon === 'shuttle_needle'
          ? '朝冰晶射针再右键扯线，把旅人救出来'
          : '绕着冰晶画一圈，旅人就会系上红线跟你走';
    } else if (world.tutorialStep === 2 && world.campfires.length > 0) {
      targetX = world.campfires[0].x;
      targetY = world.campfires[0].y;
      r = 56;
      col = '#ff9f1c';
      pillLabel = '借火破甲';
      msg = '借篝火命中敌人可灼烧破甲，还能拿到一层织绒护盾';
    } else {
      ctx.restore();
      return;
    }

    // 暖金旋转虚线引导环 + 顺时针绕圈小箭头（避免红圈被误判为怪物爆炸预警！）
    const ringR = r + Math.sin(timeSec * 4.5) * 3.5;
    ctx.save();
    ctx.translate(targetX, targetY);
    ctx.rotate(timeSec * 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([9, 7]);
    ctx.stroke();
    ctx.setLineDash([]);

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

    // 精致暖羊皮纸橡木卷轴引导飘带（彻底替换丑陋的霓虹粉黑框！）
    ctx.font = 'bold 12.5px "Microsoft YaHei", sans-serif';
    const textW = ctx.measureText(msg).width;
    const boxW = Math.min(540, Math.ceil(textW) + 34);
    const boxH = 28;
    const bx = 640 - boxW / 2;
    const by = 68;

    ctx.fillStyle = 'rgba(246, 227, 186, 0.94)';
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 8);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#4a2315';
    ctx.stroke();

    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#c67d3b';
    ctx.beginPath();
    ctx.roundRect(bx + 2.5, by + 2.5, boxW - 5, boxH - 5, 6);
    ctx.stroke();

    ctx.fillStyle = '#3e1f14';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg, 640, by + boxH / 2 + 0.5);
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
        ctx.drawImage(getPixelIconCanvas(c.keepsakeId, 2), c.x - 11, c.y - 11, 22, 22);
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

    drawTopDownCourier(
      ctx,
      world.player,
      world.playerVel,
      timeSec,
      world.dashTimer > 0 || isChargeRushing || world.weaveSlideDashTimer > 0,
      world.playerFrozenStatue,
      world.invulnTimer > 0 && !isChargeRushing && Math.floor(timeSec * 16) % 2 === 0,
      world.weapon === 'taut_fist',
      8 - world.bodyKeepsakes.size,
      world.playerAnimPhase,
      world.hearts > 0 && world.hearts < 3 && world.phase === 'playing',
      world.playerIsMoving,
      {
        bankAngle: world.playerBankAngle,
        squash: world.playerSquash,
        recoilX: world.playerRecoilX,
        recoilY: world.playerRecoilY,
        windupAngle: world.playerWindupAngle,
        scarfTip: world.playerScarfTip,
        afterimages: world.playerAfterimages,
        fistChargeRatio: world.fistChargeRatio,
        isChargingFist: world.isChargingFist,
        fistAimAngle: world.fistAimAngle,
        fistPunchAnimRatio,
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

    // 终局 P2 冰封瞬间：圈内的她苏醒，向圈外化作冰雕的你牵出一道双层流光金红丝线（零 shadowBlur）
    if (world.phase === 'finale_p2_knot' && world.playerFrozenStatue) {
      ctx.save();
      const mx = (world.herPos.x + world.player.x) / 2;
      const my = (world.herPos.y + world.player.y) / 2 - 28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(world.herPos.x, world.herPos.y);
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
          (1 - u) * (1 - u) * world.herPos.x +
          2 * (1 - u) * u * mx +
          u * u * world.player.x;
        const by =
          (1 - u) * (1 - u) * world.herPos.y +
          2 * (1 - u) * u * my +
          u * u * world.player.y;
        ctx.fillStyle = '#fff8e7';
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 圈外小木偶胸口余温渐熄的微弱琥珀红点
      const ember = Math.max(0, 1 - world.finaleHeartDimTimer / 1.2);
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

    // 终局 P3 结余干花春绽：一路舍不得花掉的冬日干花，在山顶全部开成真实春花！
    if (world.phase === 'finale_p3_heart' && world.finaleSpringFlowers.length > 0) {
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
      world.phase === 'finale_p3_heart' && world.finaleP3Sub === 'player_weave_heart'
        ? world.herWeavePos
        : world.herPos;

    ctx.save();
    ctx.translate(drawHerAt.x, drawHerAt.y);

    if (world.playerFrozenStatue || world.phase === 'finale_p3_heart') {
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
      (world.playerFrozenStatue || world.phase === 'finale_p3_heart') && sprites.awakenedGirl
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
      const curLen = world.getMaxScarfLength();
      drawWoodPillTag(
        ctx,
        0,
        -76,
        shrinking
          ? `寒霜冻短围巾 (${curLen}px) · 仅够绕她织完最后一圈`
          : '仅剩 275px · 绕着她闭合最后的守护红环',
        '#fff3b0',
        '#ffd166',
        'bold 12.5px "Microsoft YaHei", sans-serif'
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
    }

    // 从胸口飞向旅人的流光信物轨迹
    ctx.beginPath();
    ctx.moveTo(robotPos.x, robotPos.y - 6);
    ctx.quadraticCurveTo(640, 275, compPos.x, compPos.y - 6);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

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
