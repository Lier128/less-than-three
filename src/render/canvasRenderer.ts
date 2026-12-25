import { COMPANION_MAP } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { generateHeartPolygon } from '../math/loopGeometry';
import { Enemy, Vec2 } from '../types';
import { sprites } from './assets';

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

    // 方向性阻尼震屏
    if (world.shakeMag > 0.4) {
      const sx = (Math.random() - 0.5) * world.shakeMag * 1.6;
      const sy = (Math.random() - 0.5) * world.shakeMag * 1.6;
      ctx.translate(sx, sy);
    }

    const hasColor = world.hasSenseActive('palette');
    const hasLight = world.hasSenseActive('lantern');
    const colorBg = world.isFinale
      ? sprites.arenaFinaleColor ?? sprites.arenaVillageColor
      : sprites.arenaVillageColor;
    const sketchBg = world.isFinale
      ? sprites.arenaFinaleSketch ?? sprites.arenaVillageSketch
      : sprites.arenaVillageSketch;

    // 1. 绘制圈外基础世界底图（若拆掉调色盘则渲染复古炭笔淡墨素描底图！）
    this.drawArenaBackground(hasColor ? colorBg : sketchBg ?? colorBg, !hasColor && !sketchBg);

    // 2. 若拆掉煤油灯：叠加星夜暗幕（保留主角心灯、篝火与红毛线火光照明）
    if (!hasLight) {
      this.drawNightDarknessOverlay(world);
    }

    // 3. 核心视觉奇观：用 ctx.clip() 在每个闭合红毛线圆圈内撕开黑白黑夜，绽放 100% 绚丽全彩世界！
    this.drawClippedColorfulLoopZones(world, colorBg, timeSec);

    // 4. 终局北侧「长夜巨像」与第 2 阶段无视一切滤镜的星霜必见引导环
    if (world.isFinale) {
      this.drawFinaleBossAndHer(world, timeSec);
    }

    // 5. 绘制场地篝火与受困居民
    this.drawCampfiresAndVillagers(world, timeSec);

    // 6. 绘制程序化物理编织红毛线围巾 + 随风摆动的发光伙伴绳结挂件！
    this.drawRedScarfAndKnots(world, timeSec, !hasLight);

    // 7. 绘制怪物群（含剪刀冰蟹红光蓄力预警）与小木偶 UNIT-143
    this.drawEnemies(world, timeSec, hasColor);
    this.drawPlayerUnit143(world, timeSec);

    // 8. 绘制星弹、粒子与《Balatro》式燃烧连乘大跳字
    this.drawProjectilesAndParticles(world);
    this.drawBalatroPopups(world, timeSec);

    // 9. 拆掉八音盒时的屏幕四角温暖心跳脉冲暗角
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
      const grad = ctx.createRadialGradient(640, 360, 80, 640, 360, 680);
      grad.addColorStop(0, fallbackGrayscale ? '#d9d4c7' : '#d8e8f8');
      grad.addColorStop(1, fallbackGrayscale ? '#4e4b46' : '#3a4a6b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private drawNightDarknessOverlay(world: GameWorld): void {
    const ctx = this.ctx;
    ctx.save();
    // 离屏混合或柔和径向打孔遮罩
    ctx.fillStyle = 'rgba(13, 18, 34, 0.72)';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.globalCompositeOperation = 'destination-out';
    const punchLight = (x: number, y: number, r: number, strength = 0.85) => {
      const g = ctx.createRadialGradient(x, y, r * 0.12, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    // 主角心灯、篝火、以及燃烧的红毛线本身在黑夜中照亮道路！
    punchLight(world.player.x, world.player.y, 135, 0.92);
    if (world.isFinale) punchLight(world.herPos.x, world.herPos.y, 145, 0.95);
    for (const c of world.campfires) punchLight(c.x, c.y, 150, 0.9);
    for (let i = 0; i < world.trail.length; i += 4) {
      punchLight(world.trail[i].x, world.trail[i].y, 68, 0.55);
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
      for (let i = 1; i < z.polygon.length; i++) {
        ctx.lineTo(z.polygon[i].x, z.polygon[i].y);
      }
      ctx.closePath();
      ctx.clip();

      // 在闭合多边形内部直接透出 100% 绚丽全彩暖光底图！
      if (colorBg) {
        ctx.drawImage(colorBg, 0, 0, this.width, this.height);
      }
      // 叠加水彩/烈焰绚丽柔光晕染
      const g = ctx.createRadialGradient(
        z.centroid.x,
        z.centroid.y,
        12,
        z.centroid.x,
        z.centroid.y,
        240
      );
      if (z.isFireZone) {
        g.addColorStop(0, 'rgba(255, 195, 75, 0.44)');
        g.addColorStop(0.6, 'rgba(255, 95, 109, 0.30)');
        g.addColorStop(1, 'rgba(255, 209, 102, 0.14)');
      } else {
        g.addColorStop(0, 'rgba(255, 105, 155, 0.36)');
        g.addColorStop(0.5, 'rgba(100, 223, 223, 0.28)');
        g.addColorStop(1, 'rgba(255, 209, 102, 0.18)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.width, this.height);

      // 圈边发光毛线金环描边
      ctx.strokeStyle = z.isFireZone ? '#ffb703' : '#ff758f';
      ctx.lineWidth = 5 + Math.sin(timeSec * 12) * 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawRedScarfAndKnots(world: GameWorld, timeSec: number, isFireLine: boolean): void {
    const ctx = this.ctx;
    const pts = world.trail;
    if (pts.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 底层投影
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + 5);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y + 5);
      ctx.strokeStyle = 'rgba(30, 14, 18, 0.38)';
      ctx.lineWidth = 10;
      ctx.stroke();

      // 主红毛线层（拆掉煤油灯后化作燃烧暖金火线！）
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = isFireLine ? '#ff7b00' : '#e84855';
      ctx.lineWidth = 8;
      ctx.shadowColor = isFireLine ? '#ffb703' : '#ff4d6d';
      ctx.shadowBlur = isFireLine ? 16 : 9;
      ctx.stroke();

      // 毛线针织纹理高光虚线
      ctx.shadowBlur = 0;
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = isFireLine ? '#fff3b0' : '#ffd6dd';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);

      // [4] 水晶镜在身时：绘制早段线尾柔和磁吸封口提示环
      if (world.hasSenseActive('mirror') && pts.length >= 14) {
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, 20 + Math.sin(timeSec * 7) * 3, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 225, 130, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 在红毛线上真实串起 1 ▸ N 号发光伙伴绳结挂件！
      const knotCount = world.knots.length;
      for (let idx = 0; idx < knotCount; idx++) {
        const knot = world.knots[idx];
        const ratio = 1 - (idx + 1) / (knotCount + 1.2);
        const ptIdx = Math.max(0, Math.min(pts.length - 1, Math.floor(pts.length * ratio)));
        const p = pts[ptIdx];
        const comp = COMPANION_MAP[knot.companionId];
        const bounce = knot.pulseTimer > 0 ? 1 + Math.sin(knot.pulseTimer * 18) * 0.42 : 1;

        ctx.save();
        ctx.translate(p.x, p.y + Math.sin(timeSec * 6 + idx) * 2.5);
        ctx.scale(bounce, bounce);
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#3e1f14';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = knot.pulseTimer > 0 ? '#ffd166' : comp.accentColor;
        ctx.stroke();
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(comp.icon, 0, 1);
        ctx.restore();
      }
      ctx.restore();
    }

    // 终局第3阶段：全屏巨型 <3 像素红毛线编织冲击波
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

  private drawCampfiresAndVillagers(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    for (const c of world.campfires) {
      const scale = c.flareTimer > 0 ? 1.25 : 1 + Math.sin(timeSec * 8) * 0.04;
      if (c.flareTimer > 0) c.flareTimer -= 0.016;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(scale, scale);
      if (sprites.campfire) {
        ctx.drawImage(sprites.campfire, -32, -36, 64, 64);
      } else {
        ctx.fillStyle = '#ff9f1c';
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const v of world.villagers) {
      if (v.saved || v.frozenLost) continue;
      const comp = COMPANION_MAP[v.companionId];
      const shiver = Math.sin(timeSec * 36) * 1.6;
      ctx.save();
      ctx.translate(v.x + shiver, v.y);

      // 温暖求救光圈
      ctx.beginPath();
      ctx.arc(0, 4, 28, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * v.warmth) / 100);
      ctx.strokeStyle = v.warmth > 40 ? '#ffd166' : '#ff4d6d';
      ctx.lineWidth = 4;
      ctx.stroke();

      if (sprites.villager) {
        ctx.drawImage(sprites.villager, -28, -32, 56, 56);
      } else {
        ctx.fillStyle = '#f6e3ba';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      // 头顶求救小气泡（无视黑白清晰提示画圈救我）
      ctx.fillStyle = '#3e1f14';
      ctx.fillRect(-38, -50, 76, 20);
      ctx.strokeStyle = '#eca95d';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-38, -50, 76, 20);
      ctx.fillStyle = '#fff3b0';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${comp.icon} 画圈救我`, 0, -36);
      ctx.restore();
    }
  }

  private drawEnemies(world: GameWorld, timeSec: number, hasColor: boolean): void {
    const ctx = this.ctx;
    for (const e of world.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);

      // 剪刀冰蟹蓄力剪线预警轨（即使拆掉调色盘也有闪烁几何虚线公平提示！）
      if (e.kind === 'scissor_crab' && e.chargeTimer < 0.75 && e.chargeTimer > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(e.chargeDirX * 190, e.chargeDirY * 190);
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = hasColor ? '#ff3355' : '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      const bounceY = Math.abs(Math.sin(timeSec * 6 + e.id)) * -4;
      const img =
        e.kind === 'scissor_crab'
          ? sprites.scissorCrab
          : e.kind === 'wisp'
          ? sprites.wisp
          : sprites.slime;
      const sz = e.kind === 'scissor_crab' ? 62 : 48;

      if (e.flashTimer > 0) ctx.filter = 'brightness(260%)';
      else if (e.frozenTimer > 0) ctx.filter = 'hue-rotate(175deg) brightness(135%)';

      if (img) {
        ctx.drawImage(img, -sz / 2, -sz / 2 + bounceY, sz, sz);
      } else {
        ctx.fillStyle = e.kind === 'scissor_crab' ? '#ff4d6d' : '#72efdd';
        ctx.beginPath();
        ctx.arc(0, bounceY, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.filter = 'none';

      // 盲眼女画师的【彩墨印记】：即使全屏黑白也 100% 绚丽全彩发光！
      if (e.paintMarked) {
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#ff5d8f';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawPlayerUnit143(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    const chargeRatio = world.chargeRatio;
    const isChargeRushing = world.chargeDashTimer > 0;

    // 1. 蓄力无敌冲锋态：在主角身后绘制炽金红残影拖尾
    if (isChargeRushing && !world.playerFrozenStatue) {
      const steps = 3;
      for (let i = steps; i >= 1; i--) {
        const backDist = i * 16;
        const gx = world.player.x - world.playerVel.x * backDist;
        const gy = world.player.y - world.playerVel.y * backDist;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.globalAlpha = 0.28 - i * 0.06;
        ctx.beginPath();
        ctx.arc(0, 0, 22 - i * 2, 0, Math.PI * 2);
        ctx.fillStyle = i === 1 ? '#ffd166' : '#ff4d6d';
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. 长按左键/空格蓄力中：绘制蓄力指向箭头与环形能量进度条
    if (chargeRatio > 0 && !world.playerFrozenStatue) {
      const ang = world.chargeAimAngle;
      const arrowLen = 58 + chargeRatio * 88;
      const isFull = chargeRatio >= 0.99;
      ctx.save();
      ctx.translate(world.player.x, world.player.y);

      // 冲锋方向指示线 + 箭头
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(arrowLen, 0);
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = isFull ? '#fff3b0' : '#ffd166';
      ctx.shadowColor = isFull ? '#ffd166' : '#ff4d6d';
      ctx.shadowBlur = isFull ? 16 : 8;
      ctx.lineWidth = isFull ? 4 : 3;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.moveTo(arrowLen + 10, 0);
      ctx.lineTo(arrowLen - 4, -8);
      ctx.lineTo(arrowLen - 4, 8);
      ctx.closePath();
      ctx.fillStyle = isFull ? '#fff3b0' : '#ffd166';
      ctx.fill();
      ctx.restore();

      // 底层环形槽 + 实时蓄力弧
      const ringR = 30 + (isFull ? Math.sin(timeSec * 22) * 2.5 : 0);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 243, 176, 0.25)';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeRatio);
      ctx.strokeStyle = isFull ? '#fff3b0' : '#ffd166';
      ctx.shadowColor = '#ff9f1c';
      ctx.shadowBlur = isFull ? 18 : 10;
      ctx.lineWidth = isFull ? 5 : 4;
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(world.player.x, world.player.y);

    // 蓄力无敌冲锋期间用金色护盾表达无敌，不触发受伤闪烁
    if (!isChargeRushing && world.invulnTimer > 0 && Math.floor(timeSec * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // 蓄力微震 + 蓄势压缩；冲锋拉长速度感
    if (chargeRatio > 0 && !world.playerFrozenStatue) {
      const jitter = chargeRatio >= 0.99 ? Math.sin(timeSec * 55) * 1.6 : 0;
      ctx.translate(jitter, 0);
      ctx.scale(1 - chargeRatio * 0.08, 1 + chargeRatio * 0.08);
    }

    // 压弯溜冰倾斜动感
    const tilt = Math.max(-0.28, Math.min(0.28, world.playerVel.x * 0.24));
    ctx.rotate(tilt);

    if (world.playerFrozenStatue) {
      ctx.filter = 'hue-rotate(160deg) saturate(60%) brightness(135%)';
    } else if (isChargeRushing) {
      ctx.filter = 'brightness(128%) saturate(135%)';
    }

    if (sprites.unit143) {
      ctx.drawImage(sprites.unit143, -31, -34, 62, 62);
    } else {
      ctx.fillStyle = '#c67d3b';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.filter = 'none';

    // 胸口 <3 琥珀心灯跳动微光
    if (!world.playerFrozenStatue) {
      ctx.fillStyle = isChargeRushing ? '#fff3b0' : '#ff4d6d';
      ctx.shadowColor = '#ffb703';
      ctx.shadowBlur = isChargeRushing ? 18 : 12;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('♥', 0, 4);
    }
    ctx.restore();

    // 3. 蓄力无敌冲锋护盾光环（覆盖在角色外层，黑白/黑夜下同样清晰发光）
    if (isChargeRushing && !world.playerFrozenStatue) {
      const remainRatio =
        world.chargeDashDuration > 0 ? world.chargeDashTimer / world.chargeDashDuration : 1;
      ctx.save();
      ctx.translate(world.player.x, world.player.y);
      ctx.globalAlpha = Math.min(1, 0.45 + remainRatio * 0.55);

      ctx.beginPath();
      ctx.arc(0, 0, 31 + Math.sin(timeSec * 28) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166';
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = 20;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 26, timeSec * 10, timeSec * 10 + Math.PI * 1.35);
      ctx.strokeStyle = '#fff8e7';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawFinaleBossAndHer(world: GameWorld, timeSec: number): void {
    const ctx = this.ctx;
    // 北侧深渊悬浮 Boss「长夜巨像」
    if (world.phase !== 'finale_p3_heart') {
      ctx.save();
      ctx.translate(640, 88 + Math.sin(timeSec * 2.2) * 6);
      if (sprites.bossColossus) {
        ctx.drawImage(sprites.bossColossus, -78, -68, 156, 136);
      }
      ctx.restore();
    }

    // 正中央 (640, 375) 沉睡的她
    ctx.save();
    ctx.translate(world.herPos.x, world.herPos.y);
    if (sprites.sleepingGirl) {
      ctx.drawImage(sprites.sleepingGirl, -34, -36, 68, 68);
    } else {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // 终局第2阶段：四重防吞纯白星霜必见引导环（哪怕全黑全黑白也 100% 清晰可见！）
    if (world.phase === 'finale_p2_knot' && !world.playerFrozenStatue) {
      ctx.beginPath();
      ctx.arc(0, 0, 56 + Math.sin(timeSec * 6) * 4, 0, Math.PI * 2);
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fff3b0';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ 绕着她闭合最后一圈红毛线 ★', 0, -72);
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
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      const wobble = Math.sin(timeSec * 18 + pop.x) * 0.04;
      ctx.translate(pop.x, pop.y);
      ctx.rotate(wobble);
      ctx.scale(pop.scale, pop.scale);

      ctx.font = '900 24px "Trebuchet MS", "Microsoft YaHei", sans-serif';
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
