import { COMPANION_MAP } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { dist, generateHeartPolygon } from '../math/loopGeometry';
import { Vec2 } from '../types';
import { sprites } from './assets';
import { getPixelIconCanvas } from './pixelIcons';
import {
  drawTopDownCampfire,
  drawTopDownCourier,
  drawTopDownEnemy,
  drawTopDownFrozenVillager,
  getPlayerSpoolAnchor,
} from './topDownSprites';

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
  }

  public render(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    ctx.save();

    // 仅在战斗进行中允许微震屏，战败/结算态绝对静止不抖动！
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
    const colorBg = world.isFinale
      ? sprites.arenaFinaleColor ?? sprites.arenaVillageColor
      : sprites.arenaVillageColor;
    const sketchBg = world.isFinale
      ? sprites.arenaFinaleSketch ?? sprites.arenaVillageSketch
      : sprites.arenaVillageSketch;

    this.drawArenaBackground(hasColor ? colorBg : sketchBg ?? colorBg, !hasColor && !sketchBg);
    this.drawSkateTracks(world);

    if (!hasLight) {
      this.drawNightDarknessOverlay(world);
    }

    this.drawClippedColorfulLoopZones(world, colorBg, timeSec);
    this.drawShockwaveRings(world);

    if (!world.isFinale && world.wave === 1 && world.tutorialStep < 3) {
      this.drawLiveOnboardingGuide(world, timeSec);
    }

    this.drawSpawnTelegraphs(world, timeSec);

    if (world.isFinale) {
      this.drawFinaleBossAndHer(world, timeSec);
    }

    this.drawCampfiresAndVillagers(world, timeSec);

    // 真·立体双股麻花交织红毛线（带流苏尾穗、5s免剪金丝护盾与木雕护符吊牌！）
    this.drawBraidedWoolScarfAndPlaques(world, timeSec, !hasLight);

    const foeTarget = world.isFinale ? world.herPos : world.player;
    for (const e of world.enemies) {
      drawTopDownEnemy(ctx, e, foeTarget, timeSec, hasColor);
    }

    // 绘制蓄力冲锋瞄准环/残影 + 360° 俯视角信使
    this.drawChargeVfxAndCourier(world, timeSec);

    this.drawFlyingThreads(world);
    this.drawProjectilesAndParticles(world);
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
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.42, st.life * 0.36)})`;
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
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 6 * alpha + 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawNightDarknessOverlay(world: GameWorld): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(13, 18, 34, 0.72)';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.globalCompositeOperation = 'destination-out';
    const punchLight = (x: number, y: number, r: number, strength = 0.88) => {
      const g = ctx.createRadialGradient(x, y, r * 0.12, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    punchLight(world.player.x, world.player.y, 145, 0.92);
    if (world.isFinale) punchLight(world.herPos.x, world.herPos.y, 150, 0.95);
    for (const c of world.campfires) punchLight(c.x, c.y, 160, 0.92);
    for (let i = 0; i < world.trail.length; i += 4) {
      punchLight(world.trail[i].x, world.trail[i].y, 68, 0.56);
    }
    ctx.restore();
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
      ctx.globalAlpha = Math.min(1, z.alpha * 1.15);
      ctx.beginPath();
      ctx.moveTo(z.polygon[0].x, z.polygon[0].y);
      for (let i = 1; i < z.polygon.length; i++) ctx.lineTo(z.polygon[i].x, z.polygon[i].y);
      ctx.closePath();
      ctx.clip();

      if (colorBg) ctx.drawImage(colorBg, 0, 0, this.width, this.height);
      const g = ctx.createRadialGradient(z.centroid.x, z.centroid.y, 10, z.centroid.x, z.centroid.y, 240);
      if (z.isFireZone) {
        g.addColorStop(0, 'rgba(255, 195, 75, 0.50)');
        g.addColorStop(0.6, 'rgba(255, 84, 0, 0.34)');
        g.addColorStop(1, 'rgba(255, 209, 102, 0.16)');
      } else {
        g.addColorStop(0, 'rgba(255, 105, 155, 0.36)');
        g.addColorStop(0.5, 'rgba(100, 223, 223, 0.28)');
        g.addColorStop(1, 'rgba(255, 209, 102, 0.18)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.strokeStyle = z.isFireZone ? '#ff9f1c' : '#ff758f';
      ctx.lineWidth = 5 + Math.sin(timeSec * 12) * 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSpawnTelegraphs(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    for (const tg of world.spawnTelegraphs) {
      const progress = 1 - tg.timer / tg.maxTimer;
      const isElite = tg.kind === 'scissor_crab';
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

      ctx.fillStyle = isElite ? '#ffccd5' : '#caf0f8';
      ctx.font = '900 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isElite ? '!!剪蟹' : '!', 0, 0);
      ctx.restore();
    }
  }

  private drawLiveOnboardingGuide(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    ctx.save();
    let targetX = 640;
    let targetY = 220;
    let r = 74;
    let msg = '① 绕怪群滑一圈首尾相撞 ➔ 绞杀吸取毛线变长提速！';
    let col = '#ff4d6d';

    if (world.tutorialStep === 0 && world.enemies.length > 0) {
      targetX = world.enemies[0].x;
      targetY = world.enemies[0].y;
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
      msg = '② 绕冰晶画圈破冰 ➔ 伙伴当场跃上围巾助战！';
    } else if (world.tutorialStep === 2 && world.campfires.length > 0) {
      targetX = world.campfires[0].x;
      targetY = world.campfires[0].y;
      r = 58;
      col = '#ff9f1c';
      msg = '③ 把篝火包进圈内 ➔ 触发篝火大喷发（全场火环 + 8连追踪火球）！';
    } else {
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.arc(targetX, targetY, r + Math.sin(timeSec * 6) * 5, 0, Math.PI * 2);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(43, 22, 14, 0.92)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.fillRect(390, 74, 500, 28);
    ctx.strokeRect(390, 74, 500, 28);
    ctx.fillStyle = '#fff8e7';
    ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(msg, 640, 93);
    ctx.restore();
  }

  private drawCampfiresAndVillagers(world: GameWorld, timeSec: number): void {
    for (const c of world.campfires) {
      if (c.flareTimer > 0) c.flareTimer -= 0.016;
      let nearPt: Vec2 | null = null;
      let bestD = 135;
      for (let i = Math.max(0, world.trail.length - 30); i < world.trail.length; i += 2) {
        const d = dist(c, world.trail[i]);
        if (d < bestD) {
          bestD = d;
          nearPt = world.trail[i];
        }
      }
      drawTopDownCampfire(this.ctx, c.x, c.y, c.flareTimer, nearPt, timeSec);
    }

    for (const v of world.villagers) {
      if (v.saved || v.frozenLost) continue;
      drawTopDownFrozenVillager(this.ctx, v, COMPANION_MAP[v.companionId].name, timeSec);
    }
  }

  /**
   * 真·立体双股麻花交织红毛线（彻底告别简陋虚线！）+ 毛线流苏尾穗 + 5s免剪金丝护罩 + 木雕护符牌
   */
  private drawBraidedWoolScarfAndPlaques(
    world: GameWorld,
    timeSec: number,
    isFireLine: boolean
  ): void {
    const ctx = this.ctx;
    const spoolAnchor = getPlayerSpoolAnchor(world.player, world.playerVel);
    const pts = world.trail.length >= 2 ? [...world.trail, spoolAnchor] : [];

    if (pts.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. 冰面贴地柔和阴影
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + 6);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y + 6);
      ctx.strokeStyle = 'rgba(22, 12, 18, 0.36)';
      ctx.lineWidth = 10;
      ctx.stroke();

      // 2. 若处于 5 秒金丝免剪豁免期（或带守林人防剪），外裹一层流光金丝护线光晕！
      const hasForester = world.knots.some((k) => k.companionId === 'forester');
      if (world.yarnCutImmunityTimer > 0 || hasForester) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.strokeStyle = world.yarnCutImmunityTimer > 0 ? '#ffd166' : '#90be6d';
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 12 + Math.sin(timeSec * 14) * 1.5;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // 3. 深暗红毛线底芯（塑造立体圆柱厚度感）
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = isFireLine ? '#9e2a0b' : '#6e1423';
      ctx.lineWidth = 9.5;
      ctx.stroke();

      // 4. 计算法线，交织绘制双股正弦麻花毛线股（Strand A & Strand B）！
      const strandA: Vec2[] = [];
      const strandB: Vec2[] = [];
      let arcLen = 0;
      for (let i = 0; i < pts.length; i++) {
        if (i > 0) arcLen += dist(pts[i], pts[i - 1]);
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const len = Math.hypot(tx, ty) || 1;
        const nx = -ty / len;
        const ny = tx / len;
        const twist = Math.sin(arcLen * 0.24 - timeSec * 4) * 2.2;
        strandA.push({ x: pts[i].x + nx * twist, y: pts[i].y + ny * twist });
        strandB.push({ x: pts[i].x - nx * twist, y: pts[i].y - ny * twist });
      }

      // 麻花股 B（深绯绒股）
      ctx.beginPath();
      ctx.moveTo(strandB[0].x, strandB[0].y);
      for (let i = 1; i < strandB.length; i++) ctx.lineTo(strandB[i].x, strandB[i].y);
      ctx.strokeStyle = isFireLine ? '#f77f00' : '#c92a3b';
      ctx.lineWidth = 4.6;
      ctx.stroke();

      // 麻花股 A（亮朱红主绒股 + 绒毛柔光）
      ctx.beginPath();
      ctx.moveTo(strandA[0].x, strandA[0].y);
      for (let i = 1; i < strandA.length; i++) ctx.lineTo(strandA[i].x, strandA[i].y);
      ctx.strokeStyle = isFireLine ? '#fcbf49' : '#f04e5e';
      ctx.lineWidth = 4.6;
      ctx.stroke();

      // 麻花脊顶细腻高光丝（连续丝绒质感，绝非虚线！）
      ctx.beginPath();
      ctx.moveTo(strandA[0].x, strandA[0].y - 0.8);
      for (let i = 1; i < strandA.length; i++) ctx.lineTo(strandA[i].x, strandA[i].y - 0.8);
      ctx.strokeStyle = isFireLine ? 'rgba(255,248,220,0.75)' : 'rgba(255,205,213,0.68)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 5. 红围巾末端 pts[0] 的三股飘动毛线流苏尾穗 + 打结金环（一眼认出围巾尾端封口点！）
      if (pts.length >= 4) {
        const tip = pts[0];
        const nxt = pts[2];
        const backAng = Math.atan2(tip.y - nxt.y, tip.x - nxt.x);
        ctx.save();
        ctx.translate(tip.x, tip.y);
        for (const spread of [-0.38, 0, 0.38]) {
          const flutter = Math.sin(timeSec * 12 + spread * 5) * 0.14;
          const a = backAng + spread + flutter;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
          ctx.strokeStyle = '#ff6b7b';
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }
        // 尾穗收束黄铜毛线球结
        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#2b160e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 6. 悬挂在麻花红毛线上的立体木雕护符方牌
      const knotCount = world.knots.length;
      for (let idx = 0; idx < knotCount; idx++) {
        const knot = world.knots[idx];
        const ratio = 1 - (idx + 1) / (knotCount + 1.25);
        const ptIdx = Math.max(0, Math.min(pts.length - 1, Math.floor(pts.length * ratio)));
        const p = pts[ptIdx];
        const comp = COMPANION_MAP[knot.companionId];
        const bounce = knot.pulseTimer > 0 ? 1 + Math.sin(knot.pulseTimer * 18) * 0.36 : 1;
        const swing = Math.sin(timeSec * 6.5 + idx * 1.4) * 0.15;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(swing);
        ctx.scale(bounce, bounce);

        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#2b160e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, -1, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#3e1f14';
        ctx.fillRect(-12, 2, 24, 25);
        ctx.fillStyle = '#c67d3b';
        ctx.fillRect(-10, 4, 20, 21);
        ctx.fillStyle = '#f6e3ba';
        ctx.fillRect(-8, 6, 16, 17);

        ctx.fillStyle = knot.pulseTimer > 0 ? '#ffd166' : comp.accentColor;
        ctx.fillRect(-10, 4, 20, 3);
        ctx.drawImage(getPixelIconCanvas(comp.icon, 1), -6, 8, 12, 12);
        ctx.restore();
      }
      ctx.restore();
    }

    if (world.phase === 'finale_p3_heart') {
      const heartPts = generateHeartPolygon(640, 355, 19.5 * Math.min(1.08, world.heartSupernovaAnim));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(heartPts[0].x, heartPts[0].y);
      for (let i = 1; i < heartPts.length; i++) ctx.lineTo(heartPts[i].x, heartPts[i].y);
      ctx.closePath();
      ctx.strokeStyle = '#ffd166';
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = 28;
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawChargeVfxAndCourier(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    const chargeRatio = world.chargeRatio;
    const isChargeRushing = world.chargeDashTimer > 0;

    // 蓄力冲锋残影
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

    // 长按左键蓄力环与冲锋瞄准箭头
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
      world.dashTimer > 0 || isChargeRushing,
      world.playerFrozenStatue,
      world.invulnTimer > 0 && !isChargeRushing && Math.floor(timeSec * 16) % 2 === 0
    );

    if (isChargeRushing && !world.playerFrozenStatue) {
      ctx.save();
      ctx.translate(world.player.x, world.player.y);
      ctx.beginPath();
      ctx.arc(0, 0, 29 + Math.sin(timeSec * 26) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166';
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawFlyingThreads(world: GameWorld): void {
    const ctx = this.ctx;
    const spool = getPlayerSpoolAnchor(world.player, world.playerVel);
    for (const ft of world.flyingThreads) {
      ctx.save();
      ctx.strokeStyle = ft.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ft.x, ft.y);
      ctx.lineTo(ft.x + (spool.x - ft.x) * 0.28, ft.y + (spool.y - ft.y) * 0.28);
      ctx.stroke();
      ctx.fillStyle = '#fff8e7';
      ctx.beginPath();
      ctx.arc(ft.x, ft.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFinaleBossAndHer(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    if (world.phase !== 'finale_p3_heart') {
      ctx.save();
      ctx.translate(640, 88 + Math.sin(timeSec * 2.2) * 6);
      if (sprites.bossColossus) ctx.drawImage(sprites.bossColossus, -76, -66, 152, 132);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(world.herPos.x, world.herPos.y);
    if (sprites.sleepingGirl) ctx.drawImage(sprites.sleepingGirl, -32, -34, 64, 64);

    if (world.phase === 'finale_p2_knot' && !world.playerFrozenStatue) {
      ctx.beginPath();
      ctx.arc(0, 0, 56 + Math.sin(timeSec * 6) * 4, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#fff3b0';
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ 绕着她闭合最后一圈红毛线 ★', 0, -70);
    }
    ctx.restore();
  }

  private drawProjectilesAndParticles(world: GameWorld): void {
    const ctx = this.ctx;
    for (const p of world.projectiles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const pt of world.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }
  }

  private drawBalatroPopups(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    for (const pop of world.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.translate(pop.x, pop.y);
      ctx.rotate(Math.sin(timeSec * 18 + pop.x) * 0.04);
      ctx.scale(pop.scale, pop.scale);

      ctx.font = '900 23px "Trebuchet MS", "Microsoft YaHei", sans-serif';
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
