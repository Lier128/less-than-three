import { Enemy, TrappedVillager, Vec2 } from '../types';
import { getPixelIconCanvas } from './pixelIcons';

/**
 * 纯正高俯视角（3/4 Top-Down Overhead）16-bit 立体像素精灵绘制器
 * 彻底解决“俯视冰场贴 2D 侧视贴纸、机器人肚子生硬拖线”的透视违和感：
 * - 主角采用冬日红绒帽发条信使俯视多层结构，背后背着【实时旋转放线的黄金红毛线纺锤轴】，红毛线直接从线轴自然垂落！
 * - 所有怪兽采用俯视圆顶/八足对称开合结构，带冰面真实接触投影。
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

/**
 * 计算主角背后毛线纺锤（Spool）的世界坐标锚点，让红毛线从线轴无缝接出！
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
 * 绘制高俯视角冬日红绒帽信使 UNIT-143 + 背部旋转黄金毛线轴
 */
export function drawTopDownCourier(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  vel: Vec2,
  timeSec: number,
  isDashing: boolean,
  isFrozenStatue: boolean,
  invulnBlink: boolean
): void {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  if (invulnBlink) ctx.globalAlpha = 0.45;
  if (isFrozenStatue) ctx.filter = 'hue-rotate(165deg) saturate(65%) brightness(135%)';

  const len = Math.hypot(vel.x, vel.y) || 1;
  const dx = vel.x / len;
  const dy = vel.y / len;
  const stride = Math.sin(timeSec * (isDashing ? 26 : 14));

  // 1. 冰面贴地椭圆阴影
  ctx.fillStyle = 'rgba(20, 28, 48, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 16, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. 双刃冰刀鞋交替蹬冰（俯视双脚）
  const perpX = -dy;
  const perpY = dx;
  for (const side of [-1, 1]) {
    const footOff = stride * 5 * side;
    const fx = perpX * 7 * side + dx * footOff;
    const fy = 7 + perpY * 4 * side + dy * footOff * 0.6;
    ctx.fillStyle = '#dce8f5';
    ctx.strokeStyle = '#2b160e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 5.5, 3.5, Math.atan2(dy, dx), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3. 若朝南/侧滑，先画在背后的【旋转黄金红毛线纺锤背架】，若朝北则后画盖在背上！
  const drawSpoolPack = () => {
    const sx = -dx * 11;
    const sy = -2 - dy * 8;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);

    // 黄铜纺锤支架
    ctx.fillStyle = '#eca95d';
    ctx.strokeStyle = '#2b160e';
    ctx.lineWidth = 2;
    ctx.fillRect(-10, -5, 20, 10);
    ctx.strokeRect(-10, -5, 20, 10);

    // 饱满缠绕的鲜红毛线滚筒（随滑行滚动条纹！）
    ctx.fillStyle = '#e84855';
    ctx.fillRect(-7, -6, 14, 12);
    ctx.strokeRect(-7, -6, 14, 12);
    const spinOffset = ((timeSec * 18) % 6) - 3;
    ctx.strokeStyle = '#ffd6dd';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5, spinOffset);
    ctx.lineTo(5, spinOffset);
    ctx.stroke();
    ctx.restore();
  };

  if (dy > 0.15) drawSpoolPack();

  // 4. 俯视圆润木质暖冬披风躯干
  fillPixelCircle(ctx, 0, 1, 13, '#2b160e');
  fillPixelCircle(ctx, 0, 1, 11, '#c67d3b');
  // 红毛线厚围巾领圈
  ctx.fillStyle = '#e84855';
  ctx.strokeStyle = '#2b160e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -3, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 胸前 <3 暖琥珀心灯（朝南/侧方时可见微光）
  if (dy >= -0.35 && !isFrozenStatue) {
    ctx.fillStyle = '#ffd166';
    ctx.shadowColor = '#ff9f1c';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(dx * 5, 3 + dy * 2, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // 5. 俯视圆脑袋 + 冬日毛绒邮差帽（随滑行方向转动帽檐与暖光护目镜）
  const hx = dx * 2.5;
  const hy = -9 + dy * 2;
  fillPixelCircle(ctx, hx, hy, 11.5, '#2b160e');
  fillPixelCircle(ctx, hx, hy, 9.5, '#e6b88a');

  // 红色毛线冬帽顶盖与帽檐
  ctx.fillStyle = '#d94350';
  ctx.strokeStyle = '#2b160e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hx - dx * 1.2, hy - 2, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 帽顶白色小毛球（随滑行轻轻晃动！）
  fillPixelCircle(ctx, hx - dx * 5 + Math.sin(timeSec * 12) * 1.5, hy - 8, 4.2, '#2b160e');
  fillPixelCircle(ctx, hx - dx * 5 + Math.sin(timeSec * 12) * 1.5, hy - 8, 3.0, '#fff8e7');

  // 面部朝向细节（发光琥珀圆眼睛）
  if (dy > -0.45) {
    const eyeY = hy + 2 + dy * 2.5;
    const eyeX = hx + dx * 4.5;
    fillPixelCircle(ctx, eyeX - 3, eyeY, 2.1, '#2b160e');
    fillPixelCircle(ctx, eyeX + 3, eyeY, 2.1, '#2b160e');
    fillPixelCircle(ctx, eyeX - 3, eyeY - 0.5, 1.0, '#fff8e7');
    fillPixelCircle(ctx, eyeX + 3, eyeY - 0.5, 1.0, '#fff8e7');
  }

  if (dy <= 0.15) drawSpoolPack();

  ctx.filter = 'none';
  ctx.restore();
}

/**
 * 绘制高俯视角立体怪兽（俯视果冻圆顶史莱姆 / 俯视双钳张合冰晶剪刀蟹 / 俯视旋转雪灵）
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

  const ang =
    e.kind === 'scissor_crab' && e.chargeTimer < 0.75
      ? Math.atan2(e.chargeDirY, e.chargeDirX)
      : Math.atan2(targetPos.y - e.y, targetPos.x - e.x);

  // 剪刀冰蟹红线蓄力冲锋轨道预警
  if (e.kind === 'scissor_crab' && e.chargeTimer < 0.85 && e.chargeTimer > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * 185, Math.sin(ang) * 185);
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = hasColor ? '#ff3355' : '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // 冰面接触阴影
  ctx.fillStyle = 'rgba(18, 26, 46, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, e.radius * 0.55, e.radius * 0.95, e.radius * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();

  if (e.flashTimer > 0) ctx.filter = 'brightness(250%)';
  else if (e.frozenTimer > 0) ctx.filter = 'hue-rotate(185deg) saturate(160%) brightness(125%)';

  if (e.kind === 'slime') {
    // 俯视半透明果冻圆顶史莱姆（随运动挤压呼吸）
    const pulse = 1 + Math.sin(timeSec * 8 + e.id) * 0.09;
    ctx.save();
    ctx.rotate(ang);
    ctx.scale(pulse, 2 - pulse);
    ctx.fillStyle = '#48cae4';
    ctx.strokeStyle = '#1d3557';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 俯视顶部冰高光与内核
    fillPixelCircle(ctx, -3, -4, 5.5, 'rgba(255,255,255,0.55)');
    fillPixelCircle(ctx, 5, -3.5, 2.2, '#1d3557');
    fillPixelCircle(ctx, 5, 3.5, 2.2, '#1d3557');
    ctx.restore();
  } else if (e.kind === 'scissor_crab') {
    // 俯视八足对称冰晶剪刀蟹 + 朝向目标真实开合的巨型红刃冰剪！
    ctx.save();
    ctx.rotate(ang);
    const snipAngle =
      e.chargeTimer <= 0
        ? Math.abs(Math.sin(timeSec * 35)) * 0.45
        : e.chargeTimer < 0.85
        ? 0.52
        : 0.22 + Math.sin(timeSec * 6) * 0.1;

    // 两侧 6 条俯视蟹腿
    ctx.strokeStyle = '#1d3557';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      for (const off of [-8, -1, 6]) {
        const legWiggle = Math.sin(timeSec * 14 + off) * 3;
        ctx.beginPath();
        ctx.moveTo(off, side * 10);
        ctx.lineTo(off - 4 + legWiggle, side * 20);
        ctx.stroke();
      }
    }

    // 两把巨型俯视红尖冰剪刀钳
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(10, side * 11);
      ctx.rotate(side * snipAngle);
      ctx.fillStyle = '#90e0ef';
      ctx.strokeStyle = '#1d3557';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(18, -2);
      ctx.lineTo(14, 4);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 剪刀刃口鲜红警示光
      fillPixelCircle(ctx, 15, 0, 3.2, '#ff2a54');
      ctx.restore();
    }

    // 俯视六角玄冰背甲
    ctx.fillStyle = '#00b4d8';
    ctx.strokeStyle = '#1d3557';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    fillPixelCircle(ctx, -3, 0, 7, '#caf0f8');
    fillPixelCircle(ctx, 7, -4.5, 2.3, '#ff2a54');
    fillPixelCircle(ctx, 7, 4.5, 2.3, '#ff2a54');
    ctx.restore();
  } else {
    // 俯视旋转六芒雪花冰灵 Wisp
    ctx.save();
    ctx.rotate(timeSec * 2.8 + e.id);
    ctx.strokeStyle = '#caf0f8';
    ctx.lineWidth = 2.6;
    for (let k = 0; k < 3; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
    }
    fillPixelCircle(ctx, 0, 0, 9, '#72efdd');
    fillPixelCircle(ctx, 0, 0, 4.5, '#ffffff');
    ctx.restore();
  }

  ctx.filter = 'none';

  // 画师彩墨印记（无视黑白素描 100% 鲜艳发光）
  if (e.paintMarked) {
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff5d8f';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 绘制高俯视角【冰封求救伙伴晶柱】+ 脚下金色绕圈引导环
 */
export function drawTopDownFrozenVillager(
  ctx: CanvasRenderingContext2D,
  v: TrappedVillager,
  companionName: string,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(v.x, v.y);

  // 外圈金色呼吸虚线引导环（一眼看懂“绕我画一圈破冰救人”）
  const ringR = 36 + Math.sin(timeSec * 5) * 3;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.setLineDash([9, 6]);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.setLineDash([]);

  // 体温进度实心弧
  ctx.beginPath();
  ctx.arc(0, 0, 27, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * v.warmth) / 100);
  ctx.strokeStyle = v.warmth > 38 ? '#ff9f1c' : '#ff4d6d';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // 俯视冬装伙伴小人 + 半透明六角求救冰晶罩
  const shiver = Math.sin(timeSec * 30) * 1.3;
  fillPixelCircle(ctx, shiver, 2, 12, '#3e1f14');
  fillPixelCircle(ctx, shiver, 2, 10, '#e09f3e');
  fillPixelCircle(ctx, shiver, -3, 7, '#f6e3ba');

  // 半透明冰封棱柱罩
  ctx.fillStyle = 'rgba(144, 224, 239, 0.38)';
  ctx.strokeStyle = '#caf0f8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 20;
    const py = Math.sin(a) * 18;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 像素图标徽章与清晰用途说明牌
  const iconCanvas = getPixelIconCanvas(v.companionId, 2);
  ctx.drawImage(iconCanvas, -12, -46, 24, 24);

  ctx.fillStyle = 'rgba(43, 22, 14, 0.92)';
  ctx.strokeStyle = '#eca95d';
  ctx.lineWidth = 2;
  ctx.fillRect(-62, 24, 124, 22);
  ctx.strokeRect(-62, 24, 124, 22);
  ctx.fillStyle = '#fff3b0';
  ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`绕圈破冰 ➔ ${companionName}参战`, 0, 39);

  ctx.restore();
}

/**
 * 绘制高俯视角【圆环石砌篝火坑】+ 红线靠近时的借火共鸣电弧提示
 */
export function drawTopDownCampfire(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flareTimer: number,
  nearTrailPoint: Vec2 | null,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // 若玩家红毛线滑到篝火附近，自动拉出一条噼啪跳动的火焰连线 + 直觉提示！
  if (nearTrailPoint) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(nearTrailPoint.x - x, nearTrailPoint.y - y);
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#ff9f1c';
    ctx.shadowColor = '#ff5400';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(43, 22, 14, 0.92)';
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 2;
    ctx.fillRect(-68, -48, 136, 21);
    ctx.strokeRect(-68, -48, 136, 21);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('包入圈内：引爆火海 ×1.5', 0, -34);
  }

  // 暖橘呼吸地面火圈虚线
  ctx.beginPath();
  ctx.arc(0, 0, 31 + Math.sin(timeSec * 6) * 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 159, 28, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 俯视一圈鹅卵石火塘
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    fillPixelCircle(ctx, Math.cos(a) * 17, Math.sin(a) * 15, 5.5, '#2b160e');
    fillPixelCircle(ctx, Math.cos(a) * 17, Math.sin(a) * 15, 4.0, '#7f7979');
  }

  // 俯视交叉木柴
  ctx.strokeStyle = '#6f3b18';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-11, -9);
  ctx.lineTo(11, 9);
  ctx.moveTo(11, -9);
  ctx.lineTo(-11, 9);
  ctx.stroke();

  // 俯视多层跳动像素火苗心
  const s = flareTimer > 0 ? 1.35 : 1 + Math.sin(timeSec * 14) * 0.1;
  ctx.scale(s, s);
  fillPixelCircle(ctx, 0, 0, 12, '#ff5400');
  fillPixelCircle(ctx, Math.sin(timeSec * 18) * 1.5, -1, 8.5, '#ff9f1c');
  fillPixelCircle(ctx, 0, 0, 4.5, '#fff3b0');

  ctx.restore();
}
