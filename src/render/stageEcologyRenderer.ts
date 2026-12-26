import { getStageBounds } from '../data/stages';
import { GameWorld } from '../game/gameWorld';
import { getActiveLanternChains, isPlayerWarmSheltered } from '../game/stageHazards';
import { drawWoodPillTag } from './topDownSprites';

/**
 * v5.0 地面层地形机关渲染：
 * 雪镇镇心暖灯塔 / 雪堆、松林灯柱暖金灯索 / 灌木、冰湖可裂薄冰与极寒冰窟、
 * 古桥破损坠桥缺口 / 发条齿轮砖 / 摆锤阴影预警、绝岭悬雪岩檐 / 暖能塔庇护圈、
 * 天文台星辰透镜 / 陨冰掩体、以及冰刃寒痕 / 唤潮旋风 / 拟态残线 / 延迟冰松果。
 */
export function drawStageEcologyGroundLayer(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number,
  hasColor: boolean
): void {
  const hz = world.hazards;

  // ── 1. 第 1 夜雪镇：屋檐浅雪堆 & 镇心暖灯塔 ──
  for (const sd of hz.snowdrifts) {
    ctx.save();
    ctx.translate(sd.x, sd.y);
    const ready = sd.cooldown <= 0;
    ctx.globalAlpha = ready ? 0.92 : 0.35;
    ctx.fillStyle = hasColor ? '#eef7ff' : '#e6dfd0';
    ctx.strokeStyle = hasColor ? 'rgba(130, 178, 212, 0.75)' : 'rgba(120, 114, 106, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 4, sd.radius, sd.radius * 0.64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (ready) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-10, -4, sd.radius * 0.48, sd.radius * 0.32, -0.2, 0, Math.PI * 2);
      ctx.ellipse(12, 2, sd.radius * 0.38, sd.radius * 0.25, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (hz.hearthBeacon) {
    const hb = hz.hearthBeacon;
    const isLit = hb.litTimer > 0;
    ctx.save();
    ctx.translate(hb.x, hb.y);

    if (isLit) {
      const pulse = 0.85 + Math.sin(timeSec * 5) * 0.15;
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 130);
      g.addColorStop(0, `rgba(255, 209, 102, ${0.42 * pulse})`);
      g.addColorStop(1, 'rgba(255, 159, 28, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 130, 0, Math.PI * 2);
      ctx.fill();
    } else if (hz.carryEmberTimer > 0) {
      // 玩家携火时给出明显暖金传火脉冲环！
      ctx.beginPath();
      ctx.arc(0, 0, 36 + Math.sin(timeSec * 8) * 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 石砌圆台 + 锻铁暖灯塔
    ctx.fillStyle = hasColor ? '#6e7e91' : '#7a756e';
    ctx.strokeStyle = '#251a14';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 2, hb.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3b2419';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isLit ? '#ffd166' : '#58697a';
    ctx.beginPath();
    ctx.arc(0, -1, isLit ? 8.5 + Math.sin(timeSec * 12) * 1.1 : 7, 0, Math.PI * 2);
    ctx.fill();

    if (isLit) {
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath();
      ctx.arc(0, -1, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (hz.carryEmberTimer > 0 || hz.villageDimActive) {
      drawWoodPillTag(ctx, 0, -34, hz.carryEmberTimer > 0 ? '滑过点亮暖塔！' : '镇心暖灯塔', '#ffd166', '#d99a52');
    }
    ctx.restore();
  }

  // ── 2. 第 2 夜松林：灌木丛（燃烧变火荆棘） & 亮柱暖金防寒灯索 ──
  for (const b of hz.bushes) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const burning = b.burnTimer > 0;
    ctx.fillStyle = burning
      ? 'rgba(255, 107, 43, 0.36)'
      : hasColor
      ? 'rgba(34, 86, 68, 0.56)'
      : 'rgba(84, 82, 78, 0.48)';
    ctx.strokeStyle = burning ? '#ffd166' : hasColor ? '#1f4d3d' : '#4a4844';
    ctx.lineWidth = 2.4;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 18, Math.sin(a) * 14, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (burning) {
      ctx.fillStyle = '#ffd166';
      for (let k = 0; k < 4; k++) {
        const fx = Math.sin(timeSec * 8 + k * 2.1) * 18;
        const fy = Math.cos(timeSec * 9 + k * 1.7) * 14;
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  const lanternChains = getActiveLanternChains(hz);
  for (const [la, lb] of lanternChains) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 159, 28, 0.32)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(la.x, la.y);
    ctx.lineTo(lb.x, lb.y);
    ctx.stroke();

    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(la.x, la.y);
    ctx.lineTo(lb.x, lb.y);
    ctx.stroke();

    // 沿灯索流动的暖金火珠
    for (let i = 0; i < 4; i++) {
      const t = ((timeSec * 0.45 + i * 0.25) % 1);
      const px = la.x + (lb.x - la.x) * t;
      const py = la.y + (lb.y - la.y) * t;
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ── 3. 第 3 夜暗裂冰湖：可炸塌薄冰区 & 深蓝极寒冰窟 ──
  for (const tz of hz.thinIceZones) {
    ctx.save();
    ctx.translate(tz.x, tz.y);
    if (tz.collapsedTimer > 0) {
      // 深邃寒渊冰窟（小怪坠入秒杀！）
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, tz.radius);
      g.addColorStop(0, '#071b2e');
      g.addColorStop(0.72, '#0d3b66');
      g.addColorStop(1, '#48cae4');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, tz.radius, 0, Math.PI * 2);
      ctx.fill();

      // 锯齿破冰边沿
      ctx.strokeStyle = '#caf0f8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const rr = tz.radius + (i % 2 === 0 ? 4 : -4);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.stroke();

      // 水波涟漪
      const rip = ((timeSec * 28) % (tz.radius * 0.72)) + 10;
      ctx.strokeStyle = 'rgba(144, 224, 239, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, rip, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // 薄冰板块（随踩踏进度显现龟裂纹）
      ctx.fillStyle = hasColor
        ? `rgba(114, 214, 240, ${0.14 + tz.crackProgress * 0.24})`
        : `rgba(210, 210, 210, ${0.12 + tz.crackProgress * 0.2})`;
      ctx.beginPath();
      ctx.arc(0, 0, tz.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = tz.crackProgress > 0.55 ? '#ff758f' : 'rgba(202, 240, 248, 0.62)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      const crackRays = 6;
      const len = tz.radius * (0.35 + tz.crackProgress * 0.62);
      ctx.strokeStyle = tz.crackProgress > 0.55 ? '#ffd6dd' : 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.8;
      for (let k = 0; k < crackRays; k++) {
        const a = (k / crackRays) * Math.PI * 2 + tz.id * 0.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a + 0.16) * len * 0.55, Math.sin(a + 0.16) * len * 0.55);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ── 4. 第 4 夜钟楼古桥：护栏坠桥缺口 + 黄铜发条齿轮地砖 + 巨钟摆锤阴影预警 ──
  if (world.stage.bridgeGaps) {
    const b = getStageBounds(world.stage);
    for (const gap of world.stage.bridgeGaps) {
      const y = gap.edge === 'top' ? b.minY - 6 : b.maxY + 6;
      const x0 = gap.x - gap.width / 2;
      ctx.save();
      // 深渊寒气豁口槽
      ctx.fillStyle = 'rgba(10, 18, 34, 0.62)';
      ctx.beginPath();
      ctx.roundRect(x0, y - 9, gap.width, 18, 5);
      ctx.fill();
      ctx.strokeStyle = '#e9c46a';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 向外推落箭头提示
      const dir = gap.edge === 'top' ? -1 : 1;
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.72)';
      ctx.lineWidth = 2;
      for (const ox of [-34, 0, 34]) {
        const ax = gap.x + ox;
        ctx.beginPath();
        ctx.moveTo(ax, y - dir * 2);
        ctx.lineTo(ax, y + dir * 9);
        ctx.lineTo(ax - 5, y + dir * 4);
        ctx.moveTo(ax, y + dir * 9);
        ctx.lineTo(ax + 5, y + dir * 4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (world.stage.gearPads) {
    for (const gp of world.stage.gearPads) {
      ctx.save();
      ctx.translate(gp.x, gp.y);
      ctx.rotate(timeSec * 1.15 * gp.spinDir * (hz.pendulum.midnightMode ? 1.6 : 1));
      ctx.fillStyle = hasColor ? 'rgba(186, 134, 62, 0.24)' : 'rgba(160, 154, 146, 0.22)';
      ctx.strokeStyle = hasColor ? 'rgba(233, 196, 106, 0.62)' : 'rgba(210, 204, 196, 0.5)';
      ctx.lineWidth = 2.4;
      const teeth = 10;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const r = i % 2 === 0 ? gp.radius : gp.radius - 8;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, gp.radius * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (hz.pendulum.active && (hz.pendulum.telegraphTimer > 0 || hz.pendulum.sweepTimer > 0)) {
    const p = hz.pendulum;
    const b = getStageBounds(world.stage);
    const minX = p.centerX - p.halfWidth;
    const w = p.halfWidth * 2;
    ctx.save();
    if (p.telegraphTimer > 0) {
      const prog = 1 - p.telegraphTimer / 2.0;
      ctx.fillStyle = `rgba(233, 196, 106, ${0.10 + prog * 0.24})`;
      ctx.fillRect(minX, b.minY - 8, w, b.maxY - b.minY + 16);
      ctx.strokeStyle = prog > 0.7 ? '#ff4d6d' : '#ffd166';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(minX, b.minY - 8, w, b.maxY - b.minY + 16);
      ctx.setLineDash([]);
    } else {
      const alpha = Math.max(0, p.sweepTimer / 0.42);
      ctx.fillStyle = `rgba(255, 209, 102, ${0.52 * alpha})`;
      ctx.fillRect(minX, b.minY - 8, w, b.maxY - b.minY + 16);
      // 巨型黄铜摆锤盘影划过桥心
      const swingY = b.minY + (1 - alpha) * (b.maxY - b.minY);
      ctx.fillStyle = '#c98a3a';
      ctx.strokeStyle = '#fff5dc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.centerX, swingY, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ── 5. 第 5 夜绝岭：暖能信标塔暖光庇护圈 & 山壁悬雪岩檐 ──
  for (const l of hz.lanterns) {
    if (l.kind === 'heat_beacon' && l.litTimer > 0) {
      ctx.save();
      const pulse = 0.88 + Math.sin(timeSec * 4.5 + l.x) * 0.12;
      const g = ctx.createRadialGradient(l.x, l.y, 18, l.x, l.y, 168);
      g.addColorStop(0, `rgba(255, 198, 92, ${0.32 * pulse})`);
      g.addColorStop(0.75, 'rgba(255, 145, 58, 0.12)');
      g.addColorStop(1, 'rgba(255, 145, 58, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 168, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(l.x, l.y, 165, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  for (const ledge of hz.avalancheLedges) {
    ctx.save();
    const ready = ledge.cooldown <= 0;
    ctx.fillStyle = ready ? 'rgba(232, 246, 255, 0.85)' : 'rgba(130, 155, 180, 0.35)';
    ctx.strokeStyle = ready ? '#72efdd' : 'rgba(180, 200, 220, 0.4)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(ledge.x - ledge.width / 2, ledge.y - 14, ledge.width, 28, 12);
    ctx.fill();
    ctx.stroke();

    if (ready) {
      drawWoodPillTag(ctx, ledge.x, ledge.y + 24, '爆破触发雪崩 ↓', '#caf0f8', '#72efdd');
    }
    ctx.restore();
  }

  // ── 6. 冰刃寒痕 / 小寒旋风 / 拟态机兵 UNIT-089 冰蓝残线 / 延迟爆裂物 ──
  for (const fp of hz.frostPatches) {
    const a = Math.min(1, fp.life / Math.max(0.2, fp.maxLife));
    ctx.save();
    if (fp.kind === 'skate_frost') {
      ctx.fillStyle = `rgba(144, 224, 239, ${0.32 * a})`;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, fp.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (fp.kind === 'cyclone') {
      ctx.translate(fp.x, fp.y);
      ctx.rotate(timeSec * 7.5);
      ctx.strokeStyle = `rgba(144, 224, 239, ${0.8 * a})`;
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(0, 0, fp.radius * (0.45 + k * 0.25), k * 2, k * 2 + 2.3);
        ctx.stroke();
      }
    } else if (fp.kind === 'mirror_wire' && fp.x2 !== undefined && fp.y2 !== undefined) {
      ctx.strokeStyle = `rgba(0, 245, 212, ${0.85 * a})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fp.x, fp.y);
      ctx.lineTo(fp.x2, fp.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const bm of hz.delayedBombs) {
    const p = 1 - bm.timer / Math.max(0.1, bm.maxTimer);
    ctx.save();
    ctx.translate(bm.x, bm.y);
    ctx.fillStyle = `rgba(255, 77, 109, ${0.12 + p * 0.25})`;
    ctx.beginPath();
    ctx.arc(0, 0, bm.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p > 0.7 ? '#ff4d6d' : '#72efdd';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, bm.radius * Math.max(0.08, 1 - p), 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // ── 7. 山顶星穹天文台 P1：3 枚星辰透镜 + 陨冰临时掩体 ──
  if (world.phase === 'finale_p1') {
    for (const lens of hz.starLenses) {
      ctx.save();
      ctx.translate(lens.x, lens.y);
      const pulse = 1 + Math.sin(timeSec * 5 + lens.x) * 0.08;
      if (lens.lit) {
        const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 56);
        g.addColorStop(0, 'rgba(255, 224, 128, 0.65)');
        g.addColorStop(1, 'rgba(255, 195, 75, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.fill();
      } else if (hz.overchargeWarmTimer > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, (lens.radius + 10) * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = lens.lit ? '#ffd166' : 'rgba(54, 72, 102, 0.78)';
      ctx.strokeStyle = '#e9c46a';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, lens.radius * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const mb of hz.meteorBlocks) {
      ctx.save();
      ctx.translate(mb.x, mb.y);
      ctx.fillStyle = '#48cae4';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const r = mb.radius * (i % 2 === 0 ? 1.0 : 0.82);
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * v5.0 战斗覆盖层特效：双犬寒霜绊索、蛛王钩墩牵引丝、雪崩白浪、白化暴风雪霜幕、天文台三镜聚焦光柱、玩家携火/暖能光环
 */
export function drawStageEcologyOverlayLayer(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  const hz = world.hazards;

  // 1. 第 4 夜发条双子冰犬之间的寒霜绊索
  for (const e of world.enemies) {
    if (e.kind === 'clockwork_hound' && e.hp > 0 && e.partnerId && e.id < e.partnerId) {
      const mate = world.enemies.find((o) => o.id === e.partnerId && o.hp > 0);
      if (mate) {
        ctx.save();
        ctx.strokeStyle = 'rgba(114, 239, 221, 0.36)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(mate.x, mate.y);
        ctx.stroke();

        ctx.strokeStyle = '#e0fbfc';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([8, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 裁缝蛛王钩墩牵引丝
    if (e.kind === 'tailor_spider' && e.hp > 0 && e.hookTarget) {
      ctx.save();
      ctx.strokeStyle = '#ffccd5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.hookTarget.x, e.hookTarget.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. 第 5 夜绝岭：定向雪崩滚落白浪
  for (const wave of hz.avalancheWaves) {
    ctx.save();
    ctx.translate(wave.x, wave.y);
    ctx.fillStyle = 'rgba(232, 246, 255, 0.88)';
    ctx.strokeStyle = '#90e0ef';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-wave.width / 2, -26, wave.width, 52, 22);
    ctx.fill();
    ctx.stroke();
    for (let k = -2; k <= 2; k++) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(k * (wave.width * 0.18), Math.sin(timeSec * 16 + k) * 7, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. 第 5 夜绝岭：极夜白化暴风雪全屏斜风霜幕 + 暖流过载边框提示
  if (hz.blizzard.intensity > 0.05) {
    const inten = hz.blizzard.intensity;
    ctx.save();
    const sheltered = isPlayerWarmSheltered(world);
    const g = ctx.createRadialGradient(640, 360, 210, 640, 360, 740);
    g.addColorStop(0, 'rgba(220, 240, 255, 0)');
    g.addColorStop(1, sheltered ? `rgba(255, 209, 102, ${0.18 * inten})` : `rgba(210, 238, 255, ${0.42 * inten})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1280, 720);

    // 高速斜刮雪丝
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.52 * inten})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      const sx = (((i * 97 + timeSec * 520 * hz.blizzard.windX) % 1340) + 1340) % 1340 - 30;
      const sy = (((i * 61 + timeSec * 520 * hz.blizzard.windY) % 760) + 760) % 760 - 20;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + hz.blizzard.windX * 36, sy + hz.blizzard.windY * 36);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. 第 1 夜雪镇：镇灯初暗微寒雾
  if (hz.villageDimActive) {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 32, 56, 0.22)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.restore();
  }

  // 5. 山顶星穹天文台 P1：三镜全亮聚焦暖金光柱直射永冬巨影！
  if (hz.starBeamTimer > 0) {
    const a = Math.min(1, hz.starBeamTimer / 0.5);
    ctx.save();
    ctx.globalAlpha = a;
    for (const lens of hz.starLenses) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(lens.x, lens.y);
      ctx.lineTo(640, 112);
      ctx.stroke();

      ctx.strokeStyle = '#fff9e6';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. 玩家身上的环境增益光环（携火传温 / 天文台暖能过载 / 古桥发条上弦）
  if (hz.carryEmberTimer > 0 || hz.overchargeWarmTimer > 0 || hz.gearHasteTimer > 0) {
    ctx.save();
    ctx.translate(world.player.x, world.player.y);
    const col =
      hz.overchargeWarmTimer > 0
        ? '#ffd166'
        : hz.carryEmberTimer > 0
        ? '#ff9f1c'
        : '#72efdd';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(timeSec * 12) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
