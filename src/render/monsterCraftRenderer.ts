import { Enemy, Vec2 } from '../types';
import { drawGlowStamp } from './spriteCache';

/**
 * v5.2 全场 17 种生态怪物专属精细动作与材质动效层（零 ctx.filter / 零 ctx.shadowBlur）
 * 让每一只普通怪与精英怪都拥有鲜明的机械/冰晶/生物次级动画，彻底告别静态贴图平移：
 * - 前置层 drawMonsterPreLayer：绘制在精灵下方的尾迹、滑冰残影、雪浪涟漪、潜雪雪脊
 * - 后置层 drawMonsterPostLayer：绘制在精灵上方的活体发条钥匙、走时盾针、剪刃寒光、晶盾折射、铃波、充能角芒与短路电弧
 */

export function drawMonsterPreLayer(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  ang: number,
  phase: number,
  timeSec: number,
  hasColor: boolean
): void {
  if (e.isMiniBoss) return;

  // 1. 冰霜史莱姆：落地弹性霜水波纹
  if (e.kind === 'slime') {
    const hopSin = Math.sin(phase);
    if (hopSin < -0.45) {
      const landP = Math.min(1, (-hopSin - 0.45) / 0.55);
      ctx.save();
      ctx.globalAlpha = (1 - landP) * 0.55;
      ctx.strokeStyle = hasColor ? '#90e0ef' : '#e0dcd2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 12, 14 + landP * 14, 7 + landP * 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // 2. 霜火雪灵 & 冰刃滑行者 & 拟态机兵 UNIT-089：动态平滑拖尾（火焰尾/幽灵斗篷/撕裂冰围巾！）
  if (
    (e.kind === 'wisp' || e.kind === 'ice_skater_wraith' || e.kind === 'mirror_husk') &&
    e.tailTrail &&
    e.tailTrail.length >= 2
  ) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const isHusk = e.kind === 'mirror_husk';
    const isWisp = e.kind === 'wisp';
    const chargingHusk = isHusk && e.chargeTimer <= 0;

    for (let i = e.tailTrail.length - 1; i >= 1; i--) {
      const p0 = e.tailTrail[i];
      const p1 = e.tailTrail[i - 1];
      const frac = 1 - i / e.tailTrail.length;
      ctx.globalAlpha = frac * (chargingHusk ? 0.65 : isWisp ? 0.48 : 0.42);
      ctx.strokeStyle = !hasColor
        ? '#d8d2c6'
        : isHusk
        ? chargingHusk
          ? '#00f5d4'
          : '#90e0ef'
        : isWisp
        ? '#72efdd'
        : '#caf0f8';
      ctx.lineWidth = (isHusk ? 6.5 : isWisp ? 9 : 11) * frac + 1.5;
      ctx.beginPath();
      ctx.moveTo(p0.x - e.x, p0.y - e.y);
      ctx.lineTo(p1.x - e.x, p1.y - e.y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 3. 霜壳重犀 / 剪刀冰蟹：冲锋高速尾流 V 形风切线！
  if (
    (e.kind === 'frost_rhino' || e.kind === 'scissor_crab') &&
    e.chargeTimer <= 0
  ) {
    ctx.save();
    ctx.rotate(ang);
    ctx.strokeStyle = e.kind === 'scissor_crab' ? 'rgba(255, 77, 109, 0.72)' : 'rgba(144, 224, 239, 0.78)';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 2; i++) {
      const ox = -18 - i * 11;
      ctx.globalAlpha = 0.75 - i * 0.25;
      ctx.beginPath();
      ctx.moveTo(ox - 8, -14 + i * 3);
      ctx.lineTo(ox + 4, 0);
      ctx.lineTo(ox - 8, 14 - i * 3);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 4. 钻雪雪貂（潜行态）：生动翻涌的多节积雪隧道波纹
  if (e.kind === 'pine_burrower' && e.burrowed) {
    ctx.save();
    ctx.rotate(ang);
    for (let k = 0; k < 3; k++) {
      const mx = -k * 12;
      const my = Math.sin(timeSec * 18 + k * 1.6) * 2.5;
      const r = 13 - k * 2.5;
      ctx.fillStyle = hasColor ? '#dff2ff' : '#ddd6c8';
      ctx.strokeStyle = hasColor ? '#6fa8cc' : '#8a837a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(mx, my, r * 1.15, r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawMonsterPostLayer(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  targetPos: Vec2,
  ang: number,
  phase: number,
  timeSec: number,
  hasColor: boolean
): void {
  if (e.isMiniBoss) return;

  // 1. 冰霜史莱姆：跳跃顶点冰晶微闪星芒
  if (e.kind === 'slime') {
    const hopSin = Math.sin(phase);
    if (hopSin > 0.72) {
      const s = (hopSin - 0.72) * 16;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -24 - hopSin * 6, 3, s);
      ctx.fillRect(-s * 0.5, -22.5 - hopSin * 6 + s * 0.5, s, 2.2);
    }
    return;
  }

  // 2. 霜火雪灵：胸口微光星核脉动
  if (e.kind === 'wisp') {
    const pulse = 0.65 + Math.sin(timeSec * 7 + e.id) * 0.35;
    drawGlowStamp(ctx, 0, -4, 22, hasColor ? 'rgba(114, 239, 221, 0.52)' : 'rgba(235, 230, 220, 0.42)', undefined, pulse);
    return;
  }

  // 3. 裂影雪团：残血时内部裂隙加速闪亮，清晰预告即将三分裂！
  if (e.kind === 'split_snowball') {
    const hpRatio = e.hp / Math.max(1, e.maxHp);
    if (hpRatio < 0.72) {
      const urg = 1 - hpRatio;
      const blink = 0.45 + Math.abs(Math.sin(timeSec * (8 + urg * 16))) * 0.55;
      ctx.save();
      ctx.globalAlpha = blink * (0.45 + urg * 0.5);
      ctx.strokeStyle = '#72efdd';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(-1, 1);
      ctx.lineTo(8, -7);
      ctx.moveTo(-1, 1);
      ctx.lineTo(2, 11);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // 4. 滚雪球小妖：旋转滚雪纹路 + 滚大高危暖红冰芒（背面推球时不盖住小妖身体！）
  if (e.kind === 'snow_roller') {
    const sc = e.snowballScale ?? 1.0;
    const isBack = Math.sin(ang) < -0.62 && Math.abs(Math.cos(ang)) < 0.785;
    if (!isBack) {
      const ballR = Math.max(6, 9 + (sc - 0.8) * 12);
      const bx = Math.cos(ang) * (15 + ballR * 0.58);
      const by = Math.sin(ang) * (15 + ballR * 0.58);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(phase * 2.4);
      ctx.strokeStyle = hasColor ? 'rgba(130, 185, 220, 0.68)' : 'rgba(145, 140, 132, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, ballR * 0.58, 0.3, 2.2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-ballR * 0.28, -ballR * 0.28, ballR * 0.24, 0, Math.PI * 2);
      ctx.fill();
      if (sc >= 1.55) {
        ctx.strokeStyle = 'rgba(255, 117, 143, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, ballR + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    return;
  }

  // 5. 霜壳重犀：蓄力顶撞时犀角绽放锐利炽白红芒 + 刨地气环
  if (e.kind === 'frost_rhino') {
    if ((e.lungeTelegraph ?? 0) > 0) {
      const p = e.lungeTelegraph ?? 0;
      const hx = Math.cos(ang) * 24;
      const hy = Math.sin(ang) * 24;
      drawGlowStamp(ctx, hx, hy, 18 + p * 14, 'rgba(255, 110, 72, 0.85)', 'rgba(255, 255, 255, 0.6)');
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(timeSec * 8);
      ctx.fillStyle = '#ffffff';
      const s = 5 + p * 6;
      ctx.fillRect(-s, -1.3, s * 2, 2.6);
      ctx.fillRect(-1.3, -s, 2.6, s * 2);
      ctx.restore();
    }
    return;
  }

  // 6. 霜铃歌者：摇铃蓄力时扩散冰铃声波环 + 手提灯微光
  if (e.kind === 'frost_priest') {
    const lanternX = Math.cos(ang) * 14 + 6;
    const lanternY = -4 + Math.sin(timeSec * 6 + e.id) * 3;
    drawGlowStamp(ctx, lanternX, lanternY, 16, 'rgba(114, 239, 221, 0.52)');
    if (e.skillTimer < 0.85) {
      const p = 1 - Math.max(0, e.skillTimer / 0.85);
      ctx.save();
      ctx.strokeStyle = `rgba(114, 239, 221, ${(1 - p) * 0.9})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(lanternX, lanternY, 10 + p * 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // 7. 剪刀冰蟹：冲锋前摇双钳红芒开合闪烁
  if (e.kind === 'scissor_crab') {
    if (e.chargeTimer < 0.9) {
      ctx.save();
      ctx.rotate(ang + Math.PI / 2);
      const snap = Math.abs(Math.sin(timeSec * 22));
      drawGlowStamp(ctx, -14, -18, 12 + snap * 6, 'rgba(255, 51, 85, 0.72)');
      drawGlowStamp(ctx, 14, -18, 12 + snap * 6, 'rgba(255, 51, 85, 0.72)');
      ctx.restore();
    }
    return;
  }

  // 8. 霜锥投射灵：瞄准锁定时的几何聚能准星环
  if (e.kind === 'icicle_caster' && (e.aimTelegraph ?? 0) > 0) {
    const p = e.aimTelegraph ?? 0;
    ctx.save();
    ctx.rotate(timeSec * 5);
    ctx.strokeStyle = p > 0.7 ? '#ff4d6d' : '#72efdd';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 26 - p * 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 9. 食火寒蛾：双翼暖金眼斑闪烁 + 晶尘光晕
  if (e.kind === 'lantern_moth') {
    const pulse = 0.6 + Math.sin(timeSec * 12 + e.id) * 0.4;
    drawGlowStamp(ctx, 0, 0, 24, hasColor ? 'rgba(255, 209, 102, 0.42)' : 'rgba(235, 230, 220, 0.32)', undefined, pulse);
    return;
  }

  // 10. 冰刃滑行者：脚下闪亮双冰刀划光
  if (e.kind === 'ice_skater_wraith') {
    const spd = Math.hypot(e.vx, e.vy);
    if (spd > 65) {
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 251, 252, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(ang) * 14, 15 - Math.sin(ang) * 8);
      ctx.lineTo(Math.cos(ang) * 8, 15 + Math.sin(ang) * 5);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // 11. 折射冰镜龟：正面流光折射盾扫描线 / 翻壳时晕眩星环
  if (e.kind === 'glacier_turtle') {
    if ((e.flippedTimer ?? 0) > 0) {
      for (let k = 0; k < 3; k++) {
        const a = timeSec * 7 + (k * Math.PI * 2) / 3;
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 18, -18 + Math.sin(a) * 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.save();
      ctx.rotate(ang - Math.PI / 2);
      const scan = Math.sin(timeSec * 5 + e.id) * 0.6;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 14, 20, Math.PI * 0.5 + scan - 0.35, Math.PI * 0.5 + scan + 0.35);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // 12. 发条双子冰犬：背部活体 3D 旋转黄铜发条钥匙 + 冰蓝双瞳尾芒！
  if (e.kind === 'clockwork_hound') {
    ctx.save();
    ctx.rotate(ang - Math.PI / 2);
    const keySpan = Math.abs(Math.cos(phase * 2.8)) * 8.5 + 2;
    ctx.strokeStyle = '#4a2511';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-keySpan * 0.5, -2, Math.max(1.6, keySpan * 0.45), 3, 0, 0, Math.PI * 2);
    ctx.ellipse(keySpan * 0.5, -2, Math.max(1.6, keySpan * 0.45), 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hasColor ? '#ffd166' : '#ddd6c8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 13. 报时铜傀：方向感知黄铜钟盾指针 + 敲钟前摇金环 + 碎盾爆电火花！
  if (e.kind === 'pendulum_golem') {
    const sin = Math.sin(ang);
    const cos = Math.cos(ang);
    const isFront = sin > 0.62 && Math.abs(cos) < 0.785;
    const isBack = sin < -0.62 && Math.abs(cos) < 0.785;
    const sideSign = cos < 0 ? -1 : 1;
    const shieldX = isFront ? 15 : isBack ? -15 : sideSign * 17;
    const shieldY = isFront ? -2 : 0;
    if (!e.shieldBroken) {
      ctx.save();
      ctx.translate(shieldX, shieldY);
      if (isFront) {
        ctx.strokeStyle = '#3b1e0e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(timeSec * 3.2) * 7.5, Math.sin(timeSec * 3.2) * 7.5);
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(timeSec * 0.7) * 5.0, Math.sin(timeSec * 0.7) * 5.0);
        ctx.stroke();
      }
      if (e.skillTimer < 0.85) {
        const p = 1 - Math.max(0, e.skillTimer / 0.85);
        ctx.strokeStyle = `rgba(255, 209, 102, ${0.4 + p * 0.6})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 12 + p * 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (Math.sin(timeSec * 32 + e.id) > 0) {
      ctx.save();
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(-4, -2);
      ctx.lineTo(10, -8);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // 14. 风雪唤潮者：方向感知法杖风铃暖金脉动 + 绕身漂浮鸦羽冰屑
  if (e.kind === 'storm_herald') {
    const sin = Math.sin(ang);
    const cos = Math.cos(ang);
    const isFront = sin > 0.62 && Math.abs(cos) < 0.785;
    const isBack = sin < -0.62 && Math.abs(cos) < 0.785;
    const sideSign = cos < 0 ? -1 : 1;
    const staffX = isFront || isBack ? -17 : sideSign * 19;
    const staffY = -5 + Math.sin(timeSec * 5.6 + e.id) * 4;
    drawGlowStamp(
      ctx,
      staffX,
      staffY,
      e.skillTimer < 0.9 ? 28 : 16,
      e.skillTimer < 0.9 ? 'rgba(114, 239, 221, 0.82)' : 'rgba(255, 209, 102, 0.48)'
    );
    for (let k = 0; k < 2; k++) {
      const fa = timeSec * 2.6 + k * Math.PI + e.id;
      const fx = Math.cos(fa) * 24;
      const fy = Math.sin(fa) * 11 - 6;
      ctx.fillStyle = hasColor ? '#3a5a78' : '#706c66';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 4.5, 1.8, fa, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // 15. 拟态残响机兵 UNIT-089：方向感知裂冰电青胸核脉动 + 过载故障闪弧！
  if (e.kind === 'mirror_husk') {
    const sin = Math.sin(ang);
    const cos = Math.cos(ang);
    const isBack = sin < -0.62 && Math.abs(cos) < 0.785;
    const isFront = sin > 0.62 && Math.abs(cos) < 0.785;
    const pulse = 0.55 + Math.sin(timeSec * 9 + e.id) * 0.45;
    if (!isBack) {
      const cx = isFront ? 0 : (cos < 0 ? -10 : 10);
      drawGlowStamp(
        ctx,
        cx,
        -4,
        e.chargeTimer <= 0 ? 30 : 19,
        'rgba(0, 245, 212, 0.65)',
        'rgba(144, 224, 239, 0.25)',
        pulse
      );
    }
    if ((e.lungeTelegraph ?? 0) > 0) {
      const p = e.lungeTelegraph ?? 0;
      ctx.save();
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 24 - p * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    void targetPos;
  }
}
