import { COMPANION_MAP } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { dist, generateHeartPolygon } from '../math/loopGeometry';
import { Vec2 } from '../types';
import { sprites } from './assets';
import { getPixelIconCanvas } from './pixelIcons';
import { ScarfRenderer } from './scarfRenderer';
import {
  drawCombatVfxLayer,
  drawFinaleInteractiveLayer,
  drawMiniBossBar,
  drawStageTerrainAndHazards,
  resolveStageArenaImages,
} from './stageAndVfxRenderer';
import {
  drawTopDownCampfire,
  drawTopDownCourier,
  drawTopDownEnemy,
  drawTopDownFrozenVillager,
  drawWoodPillTag,
  getPlayerSpoolAnchor,
} from './topDownSprites';

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private scarfRenderer = new ScarfRenderer();
  private nightCanvas: HTMLCanvasElement;
  private nightCtx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;

    this.nightCanvas = document.createElement('canvas');
    this.nightCanvas.width = this.width;
    this.nightCanvas.height = this.height;
    this.nightCtx = this.nightCanvas.getContext('2d')!;
  }

  public render(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    ctx.save();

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

    this.drawClippedColorfulLoopZones(world, colorBg, timeSec);
    this.drawShockwaveRings(world);

    if (world.phase === 'playing' && !world.isFinale && world.wave === 1 && world.tutorialStep < 3) {
      this.drawLiveOnboardingGuide(world, timeSec);
    }

    this.drawSpawnTelegraphs(world, timeSec);

    if (world.isFinale) {
      this.drawFinaleBossAndHer(world, timeSec);
    }

    this.drawCampfiresAndVillagers(world, timeSec);
    this.drawBraidedWoolScarfAndPlaques(world, timeSec, !hasLight || world.relics.has('ember_thread'));

    const foeTarget = world.isFinale ? world.herPos : world.player;
    for (const e of world.enemies) {
      drawTopDownEnemy(ctx, e, foeTarget, timeSec, hasColor);
    }

    drawCombatVfxLayer(ctx, world, timeSec);
    this.drawChargeVfxAndCourier(world, timeSec);
    this.drawFlyingThreads(world);
    this.drawFlyingFlowers(world, timeSec);
    this.drawProjectilesAndParticles(world);
    if (world.isFinale) drawFinaleInteractiveLayer(ctx, world, timeSec);
    drawMiniBossBar(ctx, world);
    this.drawBalatroPopups(world, timeSec);

    if (!world.hasSenseActive('musicbox')) {
      this.drawHeartbeatVignette(timeSec);
    }
    ctx.restore();
  }

  private drawArenaBackground(img: HTMLImageElement | null, fallbackGrayscale: boolean): void {
    const ctx = this.ctx;
    if (img) {
      if (fallbackGrayscale) ctx.filter = 'grayscale(100%) contrast(108%) sepia(14%)';
      ctx.drawImage(img, 0, 0, this.width, this.height);
      if (fallbackGrayscale) ctx.filter = 'none';
    } else {
      ctx.fillStyle = fallbackGrayscale ? '#cfc8b8' : '#cfe2f3';
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private drawSkateTracks(world: GameWorld): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineWidth = 1.5;
    for (const st of world.skateTracks) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.4, st.life * 0.35)})`;
      ctx.beginPath();
      ctx.moveTo(st.x1 - 3, st.y1);
      ctx.lineTo(st.x2 - 3, st.y2);
      ctx.moveTo(st.x1 + 3, st.y1);
      ctx.lineTo(st.x2 + 3, st.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawShockwaveRings(world: GameWorld): void {
    const ctx = this.ctx;
    for (const sw of world.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.36;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 14 * alpha + 4;
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4 * alpha + 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawNightDarknessOverlay(world: GameWorld): void {
    const nctx = this.nightCtx;
    nctx.clearRect(0, 0, this.width, this.height);
    nctx.globalCompositeOperation = 'source-over';
    nctx.fillStyle = 'rgba(13, 18, 34, 0.72)';
    nctx.fillRect(0, 0, this.width, this.height);

    nctx.globalCompositeOperation = 'destination-out';
    const punchLight = (x: number, y: number, r: number, strength = 0.88) => {
      const g = nctx.createRadialGradient(x, y, r * 0.12, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nctx.fillStyle = g;
      nctx.beginPath();
      nctx.arc(x, y, r, 0, Math.PI * 2);
      nctx.fill();
    };

    punchLight(world.player.x, world.player.y, 145, 0.92);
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
    for (let i = 0; i < world.trail.length; i += 6) {
      punchLight(world.trail[i].x, world.trail[i].y, 68, 0.56);
    }

    this.ctx.drawImage(this.nightCanvas, 0, 0);
  }

  private drawClippedColorfulLoopZones(
    world: GameWorld,
    colorBg: HTMLImageElement | null,
    timeSec: number
  ): void {
    const ctx = this.ctx;
    for (const z of world.paintedZones) {
      if (z.polygon.length < 3 || z.alpha <= 0.02) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, z.alpha * 1.12);
      ctx.beginPath();
      ctx.moveTo(z.polygon[0].x, z.polygon[0].y);
      for (let i = 1; i < z.polygon.length; i++) ctx.lineTo(z.polygon[i].x, z.polygon[i].y);
      ctx.closePath();
      ctx.clip();

      if (colorBg) ctx.drawImage(colorBg, 0, 0, this.width, this.height);
      const g = ctx.createRadialGradient(z.centroid.x, z.centroid.y, 10, z.centroid.x, z.centroid.y, 240);
      if (z.isFireZone) {
        g.addColorStop(0, 'rgba(255, 195, 75, 0.48)');
        g.addColorStop(0.6, 'rgba(255, 84, 0, 0.30)');
        g.addColorStop(1, 'rgba(255, 209, 102, 0.14)');
      } else {
        g.addColorStop(0, 'rgba(255, 105, 155, 0.34)');
        g.addColorStop(0.5, 'rgba(100, 223, 223, 0.25)');
        g.addColorStop(1, 'rgba(255, 209, 102, 0.16)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.strokeStyle = z.isFireZone ? '#ff9f1c' : '#ff758f';
      ctx.lineWidth = 4.5 + Math.sin(timeSec * 12) * 1.0;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSpawnTelegraphs(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    for (const tg of world.spawnTelegraphs) {
      const progress = 1 - tg.timer / tg.maxTimer;
      const isElite =
        tg.kind === 'scissor_crab' ||
        tg.kind === 'frost_rhino' ||
        tg.kind === 'frost_priest' ||
        tg.kind === 'pendulum_golem' ||
        tg.kind === 'storm_herald' ||
        tg.kind === 'mirror_husk';
      const col = isElite ? '#ff3355' : '#00b4d8';

      ctx.save();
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
      };
      const tag = tagMap[tg.kind] ?? '!';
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
    let r = 74;
    let msg = '① 绕寒影滑一圈首尾相撞 ➔ 驱散寒潮并吸取红毛线变长提速';
    let col = '#ff4d6d';

    if (world.tutorialStep === 0 && world.enemies.length > 0) {
      targetX = world.enemies[0].x;
      targetY = world.enemies[0].y;
      if (world.weapon === 'taut_fist') {
        msg = '① 按住左键减速拉弦蓄力 ➔ 松手向前方窄扇形突进重拳（撞柱/撞怪破甲）！';
      } else if (world.weapon === 'shuttle_needle') {
        msg = '① WASD 独立走位 · 鼠标瞄准左键射针 ➔ 右键随时一键猛扯收线割裂！';
      } else {
        msg = '① 绕寒影画圈一锅端 · 左键【织步滑闪】与红线闭环即瞬斩闪烁！';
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
      msg =
        world.weapon === 'taut_fist'
          ? '② 对准冰晶按住左键拉弦蓄力重拳 ➔ 破冰救出同行旅人'
          : world.weapon === 'shuttle_needle'
          ? '② 鼠标瞄准冰晶左键钉针后右键收线 ➔ 破冰救出同行旅人'
          : '② 绕冰晶画圈（或左键织步闭环瞬斩）➔ 旅人即刻系上红围巾同行';
    } else if (world.tutorialStep === 2 && world.campfires.length > 0) {
      targetX = world.campfires[0].x;
      targetY = world.campfires[0].y;
      r = 58;
      col = '#ff9f1c';
      msg = '③ 借随机篝火命中敌人 ➔ 灼烧破甲 + 获得限时【织绒护盾】（限3薪）';
    } else {
      ctx.restore();
      return;
    }

    // 柔光引导环
    ctx.beginPath();
    ctx.arc(targetX, targetY, r + Math.sin(timeSec * 5.5) * 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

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

    for (const v of world.villagers) {
      if (v.saved || v.frozenLost) continue;
      drawTopDownFrozenVillager(
        this.ctx,
        v,
        COMPANION_MAP[v.companionId].name,
        timeSec,
        world.isVillagerEmbraced(v)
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

    // 终局第3阶段：逆序飞回的发光信物彗星（双层半透明辉光，零 shadowBlur）+ 编织全屏 <3 破晓红丝带！
    if (world.phase === 'finale_p3_heart') {
      for (const c of world.finaleReturnComets) {
        ctx.save();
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
      for (let i = 3; i >= 1; i--) {
        const gx = world.player.x - world.playerVel.x * i * 16;
        const gy = world.player.y - world.playerVel.y * i * 16;
        ctx.save();
        ctx.globalAlpha = 0.28 - i * 0.06;
        ctx.fillStyle = i === 1 ? '#ffd166' : '#ff4d6d';
        ctx.beginPath();
        ctx.arc(gx, gy, 20 - i * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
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
      world.playerAnimPhase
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
      ctx.save();
      const pulse = 1 + Math.sin(timeSec * 12 + fl.id) * 0.14;
      const glow = ctx.createRadialGradient(fl.x, fl.y, 2, fl.x, fl.y, 18 * pulse);
      glow.addColorStop(0, 'rgba(255, 220, 120, 0.72)');
      glow.addColorStop(1, 'rgba(255, 165, 65, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, 18 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(icon, fl.x - 11, fl.y - 11, 22, 22);
      ctx.restore();
    }
  }

  private drawFinaleBossAndHer(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;

    // 终局 P2 寒潮降临：边缘渐进收拢的冷霜幕布，强化红围巾逐寸冻短的紧迫感
    if (world.phase === 'finale_p2_knot') {
      const frostRatio = Math.min(1, world.finaleShrinkElapsed / world.finaleShrinkDuration);
      const alpha = world.playerFrozenStatue ? 0.42 : 0.14 + frostRatio * 0.28;
      const g = ctx.createRadialGradient(640, 375, 165, 640, 375, 700);
      g.addColorStop(0, 'rgba(144, 224, 239, 0)');
      g.addColorStop(1, `rgba(144, 224, 239, ${alpha})`);
      ctx.save();
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    if (world.phase !== 'finale_p3_heart') {
      ctx.save();
      ctx.translate(640, 88 + Math.sin(timeSec * 2.2) * 6);
      if (sprites.bossColossus) ctx.drawImage(sprites.bossColossus, -76, -66, 152, 132);
      ctx.restore();
    }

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

    ctx.save();
    ctx.translate(world.herPos.x, world.herPos.y);

    if (world.playerFrozenStatue || world.phase === 'finale_p3_heart') {
      const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 68 + Math.sin(timeSec * 4) * 6);
      aura.addColorStop(0, 'rgba(255, 225, 140, 0.55)');
      aura.addColorStop(0.6, 'rgba(255, 117, 143, 0.24)');
      aura.addColorStop(1, 'rgba(255, 117, 143, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.fill();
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

  private drawProjectilesAndParticles(world: GameWorld): void {
    const ctx = this.ctx;
    for (const p of world.projectiles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8e7';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  private drawBalatroPopups(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    for (const pop of world.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.translate(pop.x, pop.y);
      ctx.rotate(Math.sin(timeSec * 18 + pop.x) * 0.04);
      ctx.scale(pop.scale, pop.scale);

      ctx.font = '900 22px "Trebuchet MS", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#2a120b';
      ctx.strokeText(pop.label, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.label, 0, 0);

      if (pop.subLabel) {
        ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
        ctx.lineWidth = 3.5;
        ctx.strokeText(pop.subLabel, 0, 19);
        ctx.fillStyle = '#fff8e7';
        ctx.fillText(pop.subLabel, 0, 19);
      }
      ctx.restore();
    }
  }

  private drawHeartbeatVignette(timeSec: number): void {
    const ctx = this.ctx;
    const pulse = Math.pow(Math.max(0, Math.sin(timeSec * 4.2)), 4) * 0.28;
    if (pulse <= 0.01) return;
    const g = ctx.createRadialGradient(640, 360, 340, 640, 360, 740);
    g.addColorStop(0, 'rgba(232, 72, 85, 0)');
    g.addColorStop(1, `rgba(232, 72, 85, ${pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.width, this.height);
  }
}
