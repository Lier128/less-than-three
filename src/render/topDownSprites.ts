import { Enemy, TrappedVillager, Vec2 } from '../types';
import { sprites } from './assets';
import { getPixelIconCanvas } from './pixelIcons';

/**
 * 16-bit 统一手绘像素精灵与多朝向行走动画渲染器
 * - 3/4 俯视立绘角色（主角、吞火霜兽、霜铃歌者、史莱姆、裂影雪团、雪灵）：
 *   驱动 3×2 多朝向行走帧精灵表（正面/侧面+镜像/背面 × 2 步态帧）+ 迈步弹跳/挤压拉伸/蓄力前摇。
 * - 纯俯视多足/冲撞怪（霜壳重犀、裁缝蛛王、剪刀冰蟹、霜锥投射灵）：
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

export function drawWoodPillTag(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string,
  textColor = '#fff5dc',
  borderColor = '#d99a52',
  font = 'bold 11px "Microsoft YaHei", sans-serif'
): void {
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
 * 从 3 行 × 2 列（256×384，每格 128×128）多朝向精灵表中按朝向角与步态相位切出对应帧：
 * Row 0 = 朝下正面 | Row 1 = 朝右侧面（朝左自动镜像） | Row 2 = 朝上背面
 */
function drawWalkSheetFrame(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  angle: number,
  animPhase: number,
  drawW: number,
  drawH: number,
  offsetY = 0,
  scaleX = 1,
  scaleY = 1,
  tilt = 0
): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let row = 1;
  let flipX = false;

  if (sin > 0.48 && Math.abs(cos) < 0.84) {
    row = 0; // 正面朝下
  } else if (sin < -0.48 && Math.abs(cos) < 0.84) {
    row = 2; // 背面朝上
  } else {
    row = 1; // 侧面奔跑
    flipX = cos < 0;
  }

  const col = Math.floor(Math.abs(animPhase) / 1.45) % 2;
  const cellW = sheet.naturalWidth / 2;
  const cellH = sheet.naturalHeight / 3;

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
 * 绘制高俯视角铜壳发条机器人 UNIT-143（三朝向滑行行走帧 + 铁拳拳气 + 缺件电弧）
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
  animPhase = 0
): void {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  if (invulnBlink) ctx.globalAlpha = 0.45;
  if (isFrozenStatue) ctx.filter = 'hue-rotate(165deg) saturate(55%) brightness(125%)';

  const len = Math.hypot(vel.x, vel.y) || 1;
  const dx = vel.x / len;
  const dy = vel.y / len;
  const angle = Math.atan2(dy, dx);
  const phase = animPhase > 0 ? animPhase : timeSec * (isDashing ? 16 : 9);
  const strideBob = isFrozenStatue ? 0 : Math.abs(Math.sin(phase)) * (isDashing ? 4.2 : 2.6);
  const leanTilt = isFrozenStatue ? 0 : dx * (isDashing ? 0.17 : 0.09);

  // 冰面接触阴影（随迈步起伏微妙缩放）
  const shScale = 1 - strideBob * 0.03;
  ctx.fillStyle = 'rgba(20, 28, 48, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 17 * shScale, 9 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const sheet = sprites.unit143Sheet;
  if (sheet && sheet.complete && sheet.naturalWidth > 0) {
    drawWalkSheetFrame(
      ctx,
      sheet,
      isFrozenStatue ? Math.PI / 2 : angle,
      isFrozenStatue ? 0 : phase,
      58,
      58,
      -strideBob,
      isDashing ? 1.06 : 1,
      isDashing ? 0.95 : 1,
      leanTilt
    );
  } else if (sprites.unit143Robot) {
    ctx.save();
    ctx.translate(0, -strideBob);
    ctx.rotate(leanTilt);
    if (dx < -0.18) ctx.scale(-1, 1);
    ctx.drawImage(sprites.unit143Robot, -28, -34, 56, 56);
    ctx.restore();
  }

  // 铁拳燃芯模式：双拳炽热黄金能量气场
  if (isIronFistMode && !isFrozenStatue) {
    const px = -dy;
    const py = dx;
    const pulse = 7.5 + Math.sin(timeSec * 14) * 1.5;
    ctx.fillStyle = 'rgba(255, 159, 28, 0.42)';
    ctx.beginPath();
    ctx.arc(dx * 10 + px * 15, dy * 10 + py * 12, pulse, 0, Math.PI * 2);
    ctx.arc(dx * 10 - px * 15, dy * 10 - py * 12, pulse, 0, Math.PI * 2);
    ctx.fill();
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

  ctx.filter = 'none';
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
  hasColor: boolean
): void {
  ctx.save();
  ctx.translate(e.x, e.y);

  const ang = e.facingAngle ?? Math.atan2(targetPos.y - e.y, targetPos.x - e.x);
  const phase = e.animPhase ?? timeSec * 6 + e.id;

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
    ctx.setLineDash([8, 6]);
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
    ctx.setLineDash([6, 5]);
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
      const rr = 140 - (((timeSec * 120 + r * 46) % 120));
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
    ctx.setLineDash([6, 5]);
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

  if (e.flashTimer > 0) ctx.filter = 'brightness(250%)';
  else if (e.frozenTimer > 0) ctx.filter = 'hue-rotate(185deg) saturate(160%) brightness(125%)';

  // 3. 统一 16-bit 像素精灵渲染（多朝向行走帧 / 360° 实转向）
  if (e.kind === 'slime' && sprites.slimeSheet) {
    const hopSin = Math.sin(phase);
    const sx = hopSin > 0 ? 0.93 : 1.07;
    const sy = hopSin > 0 ? 1.08 : 0.92;
    drawWalkSheetFrame(ctx, sprites.slimeSheet, ang, phase, 42, 42, -hopAir, sx, sy, Math.cos(ang) * 0.08);
  } else if (e.kind === 'wisp' && sprites.wispSheet) {
    const hover = Math.sin(timeSec * 6.5 + e.id) * 3.8;
    drawWalkSheetFrame(ctx, sprites.wispSheet, ang, phase, 44, 44, hover - 2, 1, 1, Math.cos(ang) * 0.1);
  } else if ((e.kind === 'split_snowball' || e.kind === 'mini_snowball') && sprites.splitSnowballSheet) {
    const dim = e.kind === 'mini_snowball' ? 28 : 50;
    const sq = Math.sin(phase * 1.1) * 0.07;
    drawWalkSheetFrame(
      ctx,
      sprites.splitSnowballSheet,
      ang,
      phase,
      dim,
      dim,
      -hopAir,
      1 - sq,
      1 + sq,
      Math.cos(ang) * 0.1
    );
  } else if (e.kind === 'frost_priest' && sprites.frostPriestSheet) {
    const hover = Math.sin(timeSec * 5.2 + e.id) * 3.5;
    const castPulse = e.skillTimer < 0.7 ? 1 + Math.sin(timeSec * 28) * 0.07 : 1;
    drawWalkSheetFrame(
      ctx,
      sprites.frostPriestSheet,
      ang,
      phase,
      52,
      52,
      hover - 3,
      castPulse,
      castPulse,
      Math.cos(ang) * 0.08
    );
  } else if (e.kind === 'fire_eater_yeti' && sprites.fireEaterYetiSheet) {
    const stompSway = Math.sin(phase) * 0.07;
    drawWalkSheetFrame(
      ctx,
      sprites.fireEaterYetiSheet,
      ang,
      phase,
      94,
      94,
      -hopAir,
      1,
      1,
      stompSway
    );
  } else if (e.kind === 'frost_rhino' && sprites.frostRhino) {
    // 纯俯视朝南贴图 → 按 (facingAngle - PI/2) 360° 实转向直面玩家 + 重踏步摇摆 + 蓄力刨地抖动！
    ctx.save();
    const waddle = e.lungeTelegraph ? Math.sin(timeSec * 42) * 0.14 : Math.sin(phase * 1.4) * 0.11;
    const strideShift = Math.sin(phase * 2.8) * 1.8;
    ctx.rotate(ang - Math.PI / 2 + waddle);
    const stretch = e.chargeTimer <= 0 ? 1.12 : 1;
    ctx.scale(1 / stretch, stretch);
    ctx.drawImage(sprites.frostRhino, -28, -28 + strideShift, 56, 56);
    ctx.restore();
  } else if (e.kind === 'tailor_spider' && sprites.tailorSpider) {
    // 纯俯视朝南贴图 → 按 (facingAngle - PI/2) 360° 实转向让双剪永远锁死玩家！
    ctx.save();
    const crawlWiggle = e.chargeTimer < 0.9 && e.chargeTimer > 0
      ? Math.sin(timeSec * 38) * 0.12
      : Math.sin(phase * 1.9) * 0.09;
    const pulse = 1 + Math.sin(phase * 2) * 0.04;
    ctx.rotate(ang - Math.PI / 2 + crawlWiggle);
    ctx.scale(pulse, 2 - pulse);
    ctx.drawImage(sprites.tailorSpider, -46, -46, 92, 92);
    // 冲锋前摇双剪红芒
    if (e.chargeTimer < 0.9) {
      fillPixelCircle(ctx, -16, 33, 4.2, 'rgba(255, 51, 85, 0.85)');
      fillPixelCircle(ctx, 16, 33, 4.2, 'rgba(255, 51, 85, 0.85)');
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
    ctx.drawImage(sprites.scissorCrab, -26, -26, 52, 52);
    ctx.restore();
  } else if (e.kind === 'icicle_caster') {
    // 中心冰核自旋悬浮 + 4 枚外围独立冰锥公转（蓄力瞄准时齐刷刷转向锁定玩家！）
    const hover = Math.sin(timeSec * 5.8 + e.id) * 3;
    ctx.save();
    ctx.translate(0, hover);
    if (sprites.icicleCaster) {
      ctx.save();
      ctx.rotate(ang - Math.PI / 2);
      ctx.drawImage(sprites.icicleCaster, -24, -24, 48, 48);
      ctx.restore();
    }
    const aimTele = e.aimTelegraph ?? 0;
    const orbitR = aimTele > 0 ? 22 - aimTele * 5 : 22;
    for (let k = 0; k < 4; k++) {
      const orbA = timeSec * (aimTele > 0 ? 6.5 : 2.6) + (k * Math.PI) / 2;
      const sx = Math.cos(orbA) * orbitR;
      const sy = Math.sin(orbA) * orbitR;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(aimTele > 0 ? ang : orbA + Math.PI / 2);
      ctx.fillStyle = aimTele > 0 ? '#ffccd5' : '#caf0f8';
      ctx.strokeStyle = aimTele > 0 ? '#ff3355' : '#1d3557';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-4, -3.2);
      ctx.lineTo(-4, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (e.kind === 'snow_roller' && sprites.snowRoller) {
    const sc = e.snowballScale ?? 1.0;
    const ballR = 8 + (sc - 0.7) * 12;
    const bx = Math.cos(ang) * (14 + ballR * 0.55);
    const by = Math.sin(ang) * (14 + ballR * 0.55);
    if (sc > 1.12) {
      ctx.fillStyle = '#eef7ff';
      ctx.strokeStyle = '#7bb0d4';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(bx, by, ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const dim = e.isStageElite ? 60 : 48;
    const bob = Math.abs(Math.sin(phase)) * 3.5;
    ctx.save();
    ctx.translate(0, -bob);
    if (Math.cos(ang) < -0.15) ctx.scale(-1, 1);
    ctx.drawImage(sprites.snowRoller, -dim / 2, -dim / 2, dim, dim);
    ctx.restore();
  } else if (e.kind === 'pine_burrower' && sprites.pineBurrower) {
    if (e.burrowed) {
      ctx.fillStyle = '#e8f6ff';
      ctx.strokeStyle = '#72b6d9';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 3, 21 + Math.sin(timeSec * 16) * 2, 12, ang, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      fillPixelCircle(ctx, Math.cos(ang) * 8, Math.sin(ang) * 5, 4.5, '#ffffff');
    } else {
      ctx.save();
      ctx.rotate(ang - Math.PI / 2 + Math.sin(phase * 1.8) * 0.12);
      ctx.drawImage(sprites.pineBurrower, -24, -24, 48, 48);
      ctx.restore();
    }
  } else if (e.kind === 'lantern_moth' && sprites.lanternMoth) {
    ctx.save();
    const wingFlap = 0.84 + Math.abs(Math.sin(timeSec * 14 + e.id)) * 0.28;
    ctx.rotate(ang - Math.PI / 2);
    ctx.scale(wingFlap, 1);
    ctx.drawImage(sprites.lanternMoth, -26, -26, 52, 52);
    ctx.restore();
  } else if (e.kind === 'ice_skater_wraith' && sprites.iceSkaterWraith) {
    ctx.save();
    const hover = Math.sin(timeSec * 7 + e.id) * 3;
    ctx.translate(0, hover - 2);
    ctx.rotate(Math.cos(ang) * 0.18);
    if (Math.cos(ang) < -0.1) ctx.scale(-1, 1);
    ctx.drawImage(sprites.iceSkaterWraith, -26, -28, 52, 52);
    ctx.restore();
  } else if (e.kind === 'glacier_turtle' && sprites.glacierTurtle) {
    ctx.save();
    if ((e.flippedTimer ?? 0) > 0 && sprites.glacierTurtleFlipped) {
      ctx.rotate(Math.sin(timeSec * 14) * 0.14);
      ctx.drawImage(sprites.glacierTurtleFlipped, -28, -28, 56, 56);
    } else {
      ctx.rotate(ang - Math.PI / 2 + Math.sin(phase) * 0.07);
      ctx.drawImage(sprites.glacierTurtle, -28, -28, 56, 56);
      ctx.strokeStyle = 'rgba(202, 240, 248, 0.88)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 14, 18, 0.25, Math.PI - 0.25);
      ctx.stroke();
    }
    ctx.restore();
  } else if (e.kind === 'clockwork_hound' && sprites.clockworkHound) {
    ctx.save();
    ctx.rotate(ang - Math.PI / 2 + Math.sin(phase * 2.2) * 0.11);
    ctx.drawImage(sprites.clockworkHound, -25, -25, 50, 50);
    ctx.restore();
  } else if (e.kind === 'pendulum_golem' && sprites.pendulumGolem) {
    ctx.save();
    ctx.translate(0, -Math.abs(Math.sin(phase)) * 2.5);
    ctx.rotate(Math.sin(phase) * 0.06);
    if (Math.cos(ang) < -0.15) ctx.scale(-1, 1);
    ctx.drawImage(sprites.pendulumGolem, -31, -33, 62, 62);
    ctx.restore();
    if (e.shieldBroken && Math.sin(timeSec * 24 + e.id) > 0) {
      fillPixelCircle(ctx, 14, -6, 3.5, '#ffd166');
      fillPixelCircle(ctx, -14, 4, 3, '#00f5d4');
    }
  } else if (e.kind === 'storm_herald' && sprites.stormHerald) {
    ctx.save();
    const hover = Math.sin(timeSec * 5.6 + e.id) * 4;
    ctx.translate(0, hover - 3);
    if (Math.cos(ang) < -0.15) ctx.scale(-1, 1);
    ctx.drawImage(sprites.stormHerald, -28, -30, 56, 56);
    ctx.restore();
  } else if (e.kind === 'mirror_husk' && sprites.mirrorHusk) {
    ctx.save();
    const bob = Math.abs(Math.sin(phase)) * 3;
    ctx.translate(0, -bob);
    ctx.rotate(Math.cos(ang) * 0.12);
    if (Math.cos(ang) < -0.15) ctx.scale(-1, 1);
    ctx.drawImage(sprites.mirrorHusk, -28, -30, 56, 56);
    ctx.restore();
  } else if (e.kind === 'abyssal_ice_eel' && sprites.abyssalIceEel) {
    ctx.save();
    if (e.submerged) ctx.globalAlpha = 0.38;
    const slither = Math.sin(phase * 1.4) * 0.14;
    ctx.rotate(ang - Math.PI / 2 + slither);
    ctx.drawImage(sprites.abyssalIceEel, -56, -56, 112, 112);
    ctx.restore();
  } else if (e.kind === 'avalanche_warden' && sprites.avalancheWarden) {
    ctx.save();
    const stomp = Math.abs(Math.sin(phase)) * 4;
    ctx.translate(0, -stomp);
    ctx.rotate(Math.sin(phase) * 0.05);
    if (Math.cos(ang) < -0.18) ctx.scale(-1, 1);
    ctx.drawImage(sprites.avalancheWarden, -58, -62, 116, 116);
    ctx.restore();
  } else {
    // 兜底透明单帧精灵（防止异步加载瞬帧空白）
    const fallback =
      e.kind === 'slime'
        ? sprites.slime
        : e.kind === 'wisp'
        ? sprites.wisp
        : e.kind === 'frost_priest'
        ? sprites.frostPriest
        : e.kind === 'fire_eater_yeti'
        ? sprites.fireEaterYeti
        : sprites.splitSnowball;
    if (fallback) {
      const dim = e.radius * 2.5;
      ctx.drawImage(fallback, -dim / 2, -dim / 2, dim, dim);
    }
  }

  ctx.filter = 'none';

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
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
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
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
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
 * 绘制高俯视角【冰封求救旅人】：使用精致 16-bit villager.png + 半透明冰晶棱柱 + 紧凑暖木小名签
 */
export function drawTopDownFrozenVillager(
  ctx: CanvasRenderingContext2D,
  v: TrappedVillager,
  companionName: string,
  timeSec: number,
  isEmbraced = false
): void {
  ctx.save();
  ctx.translate(v.x, v.y);

  // 被红毛线贴近环抱时提前泛开暖金玫瑰光晕
  if (isEmbraced) {
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 48);
    glow.addColorStop(0, 'rgba(255, 195, 110, 0.45)');
    glow.addColorStop(0.6, 'rgba(255, 117, 143, 0.24)');
    glow.addColorStop(1, 'rgba(255, 117, 143, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
  }

  // 外圈旋转绕圈虚线环 + 小箭头（直观传达“绕一圈破冰”，无需大块黑字说明！）
  const ringR = 36 + Math.sin(timeSec * 4.5) * 2.5;
  ctx.save();
  ctx.rotate(timeSec * 0.7);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = isEmbraced ? '#ff8fa3' : '#ffd166';
  ctx.lineWidth = isEmbraced ? 3 : 2.4;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 体温进度环
  ctx.beginPath();
  ctx.arc(0, 0, 27, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * v.warmth) / 100);
  ctx.strokeStyle = isEmbraced ? '#ffd166' : v.warmth > 38 ? '#ff9f1c' : '#ff4d6d';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 冰面柔和投影 + 精致 16-bit 瑟瑟发抖旅人像素精灵
  ctx.fillStyle = 'rgba(20, 28, 48, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 16, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const shiver = isEmbraced ? 0 : Math.sin(timeSec * 28) * 1.25;
  if (sprites.villager) {
    ctx.drawImage(sprites.villager, -20 + shiver, -24, 40, 40);
  } else {
    fillPixelCircle(ctx, shiver, 0, 10, '#e09f3e');
  }

  // 半透明冰封六角棱柱罩（被围巾温暖时渐融透暖）
  ctx.fillStyle = isEmbraced ? 'rgba(255, 224, 195, 0.22)' : 'rgba(144, 224, 239, 0.30)';
  ctx.strokeStyle = isEmbraced ? '#ffd6dd' : '#d8f3ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const px = Math.cos(a) * 22;
    const py = Math.sin(a) * 21 - 2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 头顶精致像素伙伴徽章 + 环抱爱心
  const iconCanvas = getPixelIconCanvas(v.companionId, 2);
  ctx.drawImage(iconCanvas, -11, -48, 22, 22);
  if (isEmbraced) {
    const floatY = -54 - Math.abs(Math.sin(timeSec * 5)) * 4;
    ctx.drawImage(getPixelIconCanvas('heart', 2), 10, floatY, 16, 16);
  }

  // 简洁精致暖木小名签（彻底干掉 144px 硬黑大长条！）
  drawWoodPillTag(
    ctx,
    0,
    34,
    isEmbraced ? `闭合拥抱 · ${companionName}` : companionName,
    isEmbraced ? '#ffd6dd' : '#fff5dc',
    isEmbraced ? '#ff8fa3' : '#d99a52'
  );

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
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();

    drawWoodPillTag(ctx, 0, -40, `借火融甲 (${usesLeft}/${maxUses})`, '#ffd166', '#ff9f1c');
  }

  // 地面暖光晕 / 冷却进度弧
  if (!isOut) {
    const glowR = 46 + Math.sin(timeSec * 6) * 4;
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, glowR);
    glow.addColorStop(0, 'rgba(255, 175, 65, 0.34)');
    glow.addColorStop(0.65, 'rgba(255, 115, 35, 0.14)');
    glow.addColorStop(1, 'rgba(255, 115, 35, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();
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

  // 精致 16-bit 像素篝火精灵（熄灭/冷却时切换低饱和灰烬态 + 轻烟）
  if (sprites.campfire) {
    ctx.save();
    if (isOut) {
      ctx.filter = 'grayscale(85%) brightness(58%)';
      ctx.drawImage(sprites.campfire, -26, -30, 52, 52);
      ctx.filter = 'none';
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
    drawWoodPillTag(
      ctx,
      0,
      28,
      extinguished ? `燃尽 ${Math.ceil(respawnTimer)}s移` : `复燃 ${cooldown.toFixed(1)}s`,
      '#e5ca96',
      '#8d6542',
      'bold 10px "Microsoft YaHei", sans-serif'
    );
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
