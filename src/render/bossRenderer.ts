import { maskTextWithLovePreserved } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { Enemy } from '../types';
import { sprites } from './assets';
import { getPixelIconCanvas } from './pixelIcons';
import { SpriteTintMode, drawGlowStamp, getTintedSprite } from './spriteCache';

const DASH_NONE: number[] = [];
const DASH_10_8: number[] = [10, 8];
const DASH_14_10: number[] = [14, 10];
const DASH_8_5: number[] = [8, 5];

/**
 * v5.2 高质感 Boss 多部件关节演出渲染器（零 ctx.filter / 零 ctx.shadowBlur / 零每帧 createRadialGradient）
 * 1. 山顶终局 Boss「永冬时钟圣像」：双层逆旋黄铜星盘环 + 一/二阶段裂甲形态切换 + 活体走时时钟指针 +
 *    独立左右悬浮冰钢巨拳（待机/吹风/螺旋/砸地/合掌射线/瘫痪姿态插值）+ 零度扫射射线/落冰预警/震地霜环 + 专属血甲与她的体温条。
 * 2. 四大守门小 Boss 动态质感叠层：寒螭多节蛇形冰尾、雪崩巨像旋转黄铜肩齿与立体风核、裁缝蛛王双剪寒光开合、吞火霜兽熔火吐息流。
 */

function drawBrassGear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  teeth: number,
  rot: number,
  fill: string,
  stroke: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const innerR = outerR * 0.72;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : innerR;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#24160f';
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制终局山顶 Boss「永冬时钟圣像」完整多组件本体 + 独立双臂巨拳 + 实时走时指针与星盘环
 */
export function drawFinaleColossusBoss(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number,
  hasColor: boolean
): void {
  if (world.phase === 'finale_p3_heart' || world.phase === 'victory') return;
  // v6.1 修复：进入 P2 后永冬圣像真实裂解消散（1.85s 内剧烈闪烁缩放淡出，之后彻底消失，不再残留原地！）
  let collapseAlpha = 1;
  let collapseShake = 0;
  let collapseScale = 1;
  if (world.phase === 'finale_p2_knot') {
    if (world.finaleBossCollapseTimer <= 0.02) return;
    const t = Math.max(0, Math.min(1, world.finaleBossCollapseTimer / 1.85));
    collapseAlpha = t;
    collapseShake = (1 - t) * 14;
    collapseScale = 0.72 + t * 0.28;
  }
  const boss = world.finaleBoss;
  const isP2 = boss.phase >= 2;
  const isP3 = boss.phase === 3;
  const isP1Fight = world.phase === 'finale_p1';

  const hoverY = Math.sin(timeSec * (isP2 ? 3.4 : 2.1)) * (isP2 ? 7 : 5.5);
  const chargeJitterX =
    collapseShake > 0
      ? Math.sin(timeSec * 68) * collapseShake
      : boss.action === 'beam_charge' || boss.action === 'staggered'
      ? Math.sin(timeSec * 44) * (boss.action === 'beam_charge' ? 3.5 : 2.2)
      : 0;
  const cx = 640 + chargeJitterX;
  const cy = 198 + hoverY + boss.hitRecoilY;

  ctx.save();
  ctx.globalAlpha = collapseAlpha;

  // 1. 地面北侧圣像冰环投影域（提示贴近此处爆圈/重拳可直接轰击圣像核心并破甲！）
  if (isP1Fight) {
    ctx.save();
    ctx.translate(640, 224);
    drawGlowStamp(
      ctx,
      0,
      0,
      142,
      isP2 ? 'rgba(114, 239, 221, 0.28)' : 'rgba(144, 224, 239, 0.20)',
      isP2 ? 'rgba(255, 117, 143, 0.14)' : undefined
    );
    ctx.strokeStyle = boss.vulnerableTimer > 0
      ? 'rgba(255, 209, 102, 0.72)'
      : isP2
      ? 'rgba(114, 239, 221, 0.52)'
      : 'rgba(144, 224, 239, 0.36)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash(DASH_10_8);
    ctx.beginPath();
    ctx.ellipse(0, 22, 134, 42, 0, 0, Math.PI);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    ctx.restore();
  }

  // 2. 后景双层逆向旋转黄铜星盘光环（随二阶段提速并绽放寒金光晕！）
  ctx.save();
  ctx.translate(cx, cy - 2);
  drawGlowStamp(
    ctx,
    0,
    0,
    isP2 ? 132 : 112,
    boss.vulnerableTimer > 0
      ? 'rgba(255, 209, 102, 0.44)'
      : isP2
      ? 'rgba(0, 245, 212, 0.38)'
      : 'rgba(144, 224, 239, 0.28)',
    isP2 ? 'rgba(255, 209, 102, 0.16)' : undefined
  );

  // 外星盘刻度环
  ctx.save();
  ctx.rotate(timeSec * (isP2 ? 0.85 : 0.35));
  ctx.strokeStyle = hasColor
    ? isP2
      ? 'rgba(255, 209, 102, 0.72)'
      : 'rgba(217, 154, 82, 0.56)'
    : 'rgba(210, 205, 198, 0.45)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 78, Math.sin(a) * 78);
    ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 92);
    ctx.stroke();
  }
  ctx.restore();

  // 内星盘反向弧环
  ctx.save();
  ctx.rotate(-timeSec * (isP2 ? 1.45 : 0.65));
  ctx.strokeStyle = isP2 ? 'rgba(114, 239, 221, 0.78)' : 'rgba(144, 224, 239, 0.52)';
  ctx.lineWidth = 2;
  ctx.setLineDash(DASH_14_10);
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash(DASH_NONE);
  ctx.restore();
  ctx.restore();

  // 3. 永冬时钟圣像主躯体（一阶段常规 / 二阶段裂甲 / 三阶段终焉核心切换 + 受击亮白闪光 + 呼吸微缩）
  const rawImg =
    isP3 && sprites.bossColossusPhase3 && sprites.bossColossusPhase3.complete
      ? sprites.bossColossusPhase3
      : isP2 && sprites.bossColossusEnraged && sprites.bossColossusEnraged.complete
      ? sprites.bossColossusEnraged
      : sprites.bossColossus;
  const tint: SpriteTintMode =
    collapseShake > 0
      ? Math.floor(timeSec * 22) % 2 === 0
        ? 'flash'
        : 'none'
      : boss.hitFlashTimer > 0
      ? 'flash'
      : !hasColor
      ? 'grayscale'
      : 'none';

  if (rawImg && rawImg.complete && rawImg.naturalWidth > 0) {
    const breathScale = (1 + Math.sin(timeSec * (isP3 ? 6.2 : isP2 ? 4.8 : 2.6)) * 0.025) * collapseScale;
    const hitSquash = boss.hitRecoilY < -1 ? 1 + Math.abs(boss.hitRecoilY) * 0.008 : 1;
    const drawSize = isP3 ? 178 : 166;
    ctx.save();
    ctx.translate(cx, cy);
    if (boss.action === 'staggered') {
      ctx.rotate(Math.sin(timeSec * 14) * 0.045);
    }
    ctx.scale(breathScale * hitSquash, breathScale / hitSquash);
    ctx.drawImage(
      getTintedSprite(rawImg, tint),
      -drawSize * 0.5,
      -drawSize * 0.5,
      drawSize,
      drawSize
    );
    ctx.restore();
  }

  // 4. 胸口天文钟表盘实时旋转指针 + 充能核心光晕！
  const dialX = cx;
  const dialY = cy - 4;
  ctx.save();
  ctx.translate(dialX, dialY);
  drawGlowStamp(
    ctx,
    0,
    0,
    boss.action === 'beam_charge' || boss.action === 'beam_sweep' ? 48 : isP2 ? 30 : 20,
    boss.action === 'beam_charge' || boss.action === 'beam_sweep'
      ? 'rgba(255, 255, 255, 0.92)'
      : isP2
      ? 'rgba(114, 239, 221, 0.65)'
      : 'rgba(144, 224, 239, 0.42)',
    isP2 ? 'rgba(255, 209, 102, 0.25)' : undefined
  );

  // 分针 & 时针（随招式倒转或狂转！）
  ctx.lineCap = 'round';
  ctx.strokeStyle = isP2 ? '#fff8d6' : '#1b3048';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(boss.clockAngle) * 14, Math.sin(boss.clockAngle) * 14);
  ctx.stroke();

  ctx.strokeStyle = isP2 ? '#ffd166' : '#d99a52';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(boss.clockAngle * 0.22 - 1.2) * 9.5, Math.sin(boss.clockAngle * 0.22 - 1.2) * 9.5);
  ctx.stroke();

  ctx.fillStyle = '#fffdf5';
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5. 绕身悬浮的永冬冰甲菱晶护盾（剩余几层就悬浮几枚！）
  if (isP1Fight && boss.armorShells > 0) {
    for (let i = 0; i < boss.armorShells; i++) {
      const a = timeSec * 1.45 + (i / boss.armorShells) * Math.PI * 2;
      const sx = cx + Math.cos(a) * 96;
      const sy = cy + 8 + Math.sin(a) * 34;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.fillStyle = 'rgba(29, 53, 87, 0.86)';
      ctx.strokeStyle = '#90e0ef';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8.5, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e0fbfc';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(0, 6.5);
      ctx.lineTo(-4.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // 6. 独立左右悬浮冰钢黄铜巨拳（随招式真实推掌、举拳砸地、合掌射线、瘫痪垂落！）
  const handImg = sprites.bossColossusHand;
  if (handImg && handImg.complete && handImg.naturalWidth > 0) {
    const tintedHand = getTintedSprite(handImg, tint);
    const handBobL = Math.sin(timeSec * 3.1 + 0.6) * 5;
    const handBobR = Math.sin(timeSec * 3.1 + 2.5) * 5;
    const handDim = 86;

    const handTilt =
      boss.action === 'frost_gale'
        ? 0.28
        : boss.action === 'meteor_slam' || boss.action === 'shock_ring'
        ? -0.35
        : boss.action === 'beam_charge' || boss.action === 'beam_sweep'
        ? -0.52
        : boss.action === 'staggered'
        ? 0.42
        : Math.sin(timeSec * 2.2) * 0.08;

    const drawSingleHand = (hx: number, hy: number, isRight: boolean, bob: number) => {
      ctx.save();
      ctx.translate(hx, hy + bob + boss.hitRecoilY * 0.6);

      // 招式释放时的巨拳能量聚光
      if (
        isP1Fight &&
        (boss.action === 'frost_gale' ||
          boss.action === 'meteor_slam' ||
          boss.action === 'shock_ring' ||
          boss.action === 'beam_charge' ||
          boss.action === 'beam_sweep')
      ) {
        drawGlowStamp(
          ctx,
          0,
          6,
          44,
          boss.action === 'beam_charge' || boss.action === 'beam_sweep'
            ? 'rgba(114, 239, 221, 0.72)'
            : 'rgba(144, 224, 239, 0.52)',
          isP2 ? 'rgba(255, 209, 102, 0.22)' : undefined
        );
      }

      if (isRight) {
        ctx.scale(-1, 1);
      }
      ctx.rotate(handTilt);
      ctx.drawImage(tintedHand, -handDim * 0.5, -handDim * 0.5, handDim, handDim);
      ctx.restore();
    };

    drawSingleHand(boss.leftHandX, boss.leftHandY, false, handBobL);
    drawSingleHand(boss.rightHandX, boss.rightHandY, true, handBobR);
  }

  // 7. 瘫痪虚弱金色眩晕星环
  if (isP1Fight && boss.vulnerableTimer > 0) {
    for (let s = 0; s < 5; s++) {
      const sa = timeSec * 4.2 + (s / 5) * Math.PI * 2;
      const sx = cx + Math.cos(sa) * 54;
      const sy = cy - 64 + Math.sin(sa) * 14;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * 绘制终局 Boss 专属攻势层：落冰雨预警、双拳震地扩散霜环、二阶段零度扫射射线
 */
export function drawFinaleBossAttacksLayer(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  if (world.phase !== 'finale_p1') return;
  const boss = world.finaleBoss;

  // 0. 终局 Boss 巨拳砸地嵌冰破绽（预警砸落圈 → 冰裂嵌地发光弱点环 + 击碎进度条！）
  const eh = boss.embeddedHand;
  if (eh && !eh.shattered) {
    ctx.save();
    ctx.translate(eh.x, eh.y);
    if (eh.telegraphTimer > 0) {
      const p = 1 - Math.max(0, eh.telegraphTimer / Math.max(0.1, eh.maxTelegraph));
      ctx.fillStyle = `rgba(255, 77, 109, ${0.14 + p * 0.28})`;
      ctx.beginPath();
      ctx.arc(0, 0, eh.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = p > 0.7 ? '#ff4d6d' : '#ffd166';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, eh.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, eh.radius * (1 - p)), 0, Math.PI * 2);
      ctx.stroke();
    } else if (eh.embeddedTimer > 0) {
      const pulse = 1 + Math.sin(timeSec * 14) * 0.08;
      drawGlowStamp(ctx, 0, 0, eh.radius * 1.65 * pulse, 'rgba(255, 214, 102, 0.56)', 'rgba(255, 93, 143, 0.22)');

      // 冰面放射状龟裂纹
      ctx.strokeStyle = '#caf0f8';
      ctx.lineWidth = 2.4;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.25;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.lineTo(Math.cos(a) * (eh.radius + 10), Math.sin(a) * (eh.radius + 10));
        ctx.stroke();
      }

      // 黄金弱点瞄准环
      ctx.strokeStyle = eh.hitFlash > 0 ? '#ffffff' : '#ffd166';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(0, 0, eh.radius * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // 下方巨拳击碎耐久条（打破即传导破甲！）
      const hpR = Math.max(0, eh.hp / Math.max(1, eh.maxHp));
      ctx.fillStyle = 'rgba(38, 18, 12, 0.9)';
      ctx.beginPath();
      ctx.roundRect(-36, eh.radius + 6, 72, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.roundRect(-34.5, eh.radius + 7.5, Math.max(4, 69 * hpR), 5, 2.5);
      ctx.fill();
    }
    ctx.restore();
  }

  // 1. 寒渊落冰雨预警圈 + 落地前 0.28s 垂直冰陨坠落光柱！
  for (const mw of boss.meteorWarns) {
    const p = 1 - Math.max(0, mw.timer / Math.max(0.1, mw.maxTimer));
    ctx.save();
    ctx.translate(mw.x, mw.y);
    ctx.fillStyle = `rgba(255, 77, 109, ${0.12 + p * 0.26})`;
    ctx.beginPath();
    ctx.arc(0, 0, mw.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = p > 0.72 ? '#ff4d6d' : '#90e0ef';
    ctx.lineWidth = 2.8;
    ctx.setLineDash(DASH_8_5);
    ctx.beginPath();
    ctx.arc(0, 0, mw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash(DASH_NONE);

    // 收缩倒计时圆
    ctx.strokeStyle = '#fff8e7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, mw.radius * (1 - p)), 0, Math.PI * 2);
    ctx.stroke();

    // 落地最后 0.26s：高速坠落巨型冰棱影迹！
    if (mw.timer < 0.26) {
      const dropY = -(mw.timer / 0.26) * 260;
      ctx.fillStyle = '#caf0f8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, dropY + 26);
      ctx.lineTo(-14, dropY - 12);
      ctx.lineTo(0, dropY - 46);
      ctx.lineTo(14, dropY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. 双拳震地扩散霜环（双层高对比亮带，便于精准轻跃穿环！）
  for (const ring of boss.shockRings) {
    const fade = Math.max(0, 1 - ring.radius / Math.max(1, ring.maxRadius));
    ctx.save();
    ctx.globalAlpha = 0.28 + fade * 0.5;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.thickness;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.55 + fade * 0.45;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius + ring.thickness * 0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2.5 二/三阶段十字寒渊冰裂封场预警与喷发！
  for (const cf of boss.crossFissures) {
    ctx.save();
    if (!cf.erupted) {
      const p = 1 - Math.max(0, cf.timer / Math.max(0.1, cf.maxTimer));
      ctx.fillStyle = `rgba(255, 77, 109, ${0.12 + p * 0.24})`;
      ctx.strokeStyle = p > 0.7 ? '#ff4d6d' : '#72efdd';
      ctx.lineWidth = 2.4;
      if (cf.horizontal) {
        ctx.fillRect(cf.x - cf.halfSpan, cf.y - cf.halfWidth, cf.halfSpan * 2, cf.halfWidth * 2);
        ctx.strokeRect(cf.x - cf.halfSpan, cf.y - cf.halfWidth, cf.halfSpan * 2, cf.halfWidth * 2);
      } else {
        ctx.fillRect(cf.x - cf.halfWidth, cf.y - cf.halfSpan, cf.halfWidth * 2, cf.halfSpan * 2);
        ctx.strokeRect(cf.x - cf.halfWidth, cf.y - cf.halfSpan, cf.halfWidth * 2, cf.halfSpan * 2);
      }
    } else {
      const a = Math.max(0, cf.afterglow / 0.45);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#caf0f8';
      if (cf.horizontal) {
        ctx.fillRect(cf.x - cf.halfSpan, cf.y - cf.halfWidth * 0.9, cf.halfSpan * 2, cf.halfWidth * 1.8);
      } else {
        ctx.fillRect(cf.x - cf.halfWidth * 0.9, cf.y - cf.halfSpan, cf.halfWidth * 1.8, cf.halfSpan * 2);
      }
    }
    ctx.restore();
  }

  // 3. 二/三阶段「零度极寒扫射射线」（支持三阶段双向对夹双射线！）
  const drawSingleBeam = (bm: NonNullable<GameWorld['finaleBoss']['beam']>) => {
    const endX = bm.originX + Math.cos(bm.angle) * 880;
    const endY = bm.originY + Math.sin(bm.angle) * 880;

    ctx.save();
    if (bm.chargeTimer > 0) {
      const p = 1 - bm.chargeTimer / Math.max(0.1, bm.maxCharge);
      ctx.save();
      ctx.translate(bm.originX, bm.originY);
      ctx.rotate(timeSec * 4.5);
      ctx.strokeStyle = boss.phase === 3 ? '#ffd166' : '#72efdd';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + (1 - p) * 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      drawGlowStamp(ctx, bm.originX, bm.originY, 32 + p * 36, 'rgba(114, 239, 221, 0.78)', 'rgba(255, 77, 109, 0.32)');

      ctx.strokeStyle = p > 0.75 ? '#ff4d6d' : boss.phase === 3 ? '#ffd166' : '#72efdd';
      ctx.lineWidth = 2.5 + p * 4;
      ctx.setLineDash(DASH_14_10);
      ctx.beginPath();
      ctx.moveTo(bm.originX, bm.originY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash(DASH_NONE);
    } else {
      const pulse = 1 + Math.sin(timeSec * 42) * 0.14;
      const w = bm.width * pulse;
      ctx.lineCap = 'round';

      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = boss.phase === 3 ? '#ff9f1c' : '#00b4d8';
      ctx.lineWidth = w * 2.1;
      ctx.beginPath();
      ctx.moveTo(bm.originX, bm.originY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = boss.phase === 3 ? '#ffd166' : '#72efdd';
      ctx.lineWidth = w * 1.1;
      ctx.beginPath();
      ctx.moveTo(bm.originX, bm.originY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = w * 0.44;
      ctx.beginPath();
      ctx.moveTo(bm.originX, bm.originY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      drawGlowStamp(ctx, bm.originX, bm.originY, 54 * pulse, 'rgba(255, 255, 255, 0.96)', 'rgba(114, 239, 221, 0.55)');
    }
    ctx.restore();
  };
  if (boss.beam) drawSingleBeam(boss.beam);
  if (boss.secondaryBeam) drawSingleBeam(boss.secondaryBeam);
}

/**
 * 绘制终局 Boss 专属顶部雕花橡木黄铜血甲条 + 她的暖心体温条（位于 y = 94，零遮挡左上护符牌！）
 */
export function drawFinaleBossBar(
  ctx: CanvasRenderingContext2D,
  world: GameWorld,
  timeSec: number
): void {
  if (world.phase !== 'finale_p1') return;
  const boss = world.finaleBoss;
  const w = 420;
  const x = (1280 - w) / 2;
  const y = 84;
  const hpRatio = Math.max(0, world.bossHp / Math.max(1, world.bossMaxHp));
  const penActive = world.hasSenseActive('pen');

  ctx.save();
  // 外层 Nano Banana 精绘雕花胡桃木黄铜 Boss 血条框
  const frameImg = sprites.bossBarFrame;
  if (frameImg && frameImg.complete && frameImg.naturalWidth > 0) {
    ctx.drawImage(frameImg, x - 44, y - 38, w + 88, 92);
    ctx.fillStyle = 'rgba(32, 16, 10, 0.72)';
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 22, w + 12, 56, 7);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(46, 22, 14, 0.94)';
    ctx.strokeStyle = boss.vulnerableTimer > 0
      ? '#ffd166'
      : boss.phase === 3
      ? '#ff9f1c'
      : boss.phase === 2
      ? '#72efdd'
      : '#c67d3b';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(x - 14, y - 20, w + 28, 52, 10);
    ctx.fill();
    ctx.stroke();
  }

  // 左侧 Boss 标题
  ctx.fillStyle = boss.vulnerableTimer > 0 ? '#ffd166' : boss.phase === 3 ? '#ffe082' : boss.phase === 2 ? '#caf0f8' : '#fff5dc';
  ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  const title = boss.vulnerableTimer > 0
    ? '永冬时钟圣像 · 护甲崩裂易伤'
    : boss.phase === 3
    ? '永冬时钟圣像 · 三阶段 终焉时芯'
    : boss.phase === 2
    ? '永冬时钟圣像 · 二阶段 极夜暴走'
    : '永冬时钟圣像 · 一阶段 守望时序';
  ctx.fillText(maskTextWithLovePreserved(title, penActive), x, y - 9);

  // 右侧永冬冰甲徽章
  if (boss.armorShells > 0) {
    const icon = getPixelIconCanvas('shield_ice', 1);
    for (let i = 0; i < boss.armorShells; i++) {
      ctx.drawImage(icon, x + w - 14 - i * 16, y - 21, 13, 13);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#90e0ef';
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.fillText('永冬冰甲', x + w - 18 - boss.armorShells * 16 + 12, y - 9);
  } else {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.fillText('护甲碎裂！', x + w, y - 9);
  }

  // 主血槽
  ctx.fillStyle = '#22100b';
  ctx.beginPath();
  ctx.roundRect(x, y + 2, w, 12, 5);
  ctx.fill();

  if (hpRatio > 0) {
    ctx.fillStyle =
      boss.vulnerableTimer > 0
        ? '#ffd166'
        : boss.phase === 3
        ? '#ff9f1c'
        : boss.phase === 2
        ? '#48cae4'
        : '#e84855';
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 3, Math.max(6, (w - 2) * hpRatio), 10, 4);
    ctx.fill();
  }

  // 66% 二阶段 & 32% 三阶段刻度线
  ctx.strokeStyle = 'rgba(255, 248, 220, 0.78)';
  ctx.lineWidth = 1.8;
  for (const frac of [0.66, 0.32]) {
    const phaseX = x + w * frac;
    ctx.beginPath();
    ctx.moveTo(phaseX, y + 1);
    ctx.lineTo(phaseX, y + 15);
    ctx.stroke();
  }

  // 下排：沉睡的她 · 体温守护进度条
  const warmRatio = Math.max(0, Math.min(1, world.herWarmth / 100));
  const lowWarm = world.herWarmth < 40;
  ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = lowWarm && Math.sin(timeSec * 14) > 0 ? '#ff4d6d' : '#ffd6dd';
  ctx.fillText(maskTextWithLovePreserved(`她的体温 ${Math.round(world.herWarmth)}%`, penActive), x, y + 28);

  const barX = x + 98;
  const barW = w - 98;
  ctx.fillStyle = '#22100b';
  ctx.beginPath();
  ctx.roundRect(barX, y + 20, barW, 8, 4);
  ctx.fill();
  ctx.fillStyle = lowWarm ? '#ff4d6d' : '#ff8fa3';
  ctx.beginPath();
  ctx.roundRect(barX + 1, y + 21, Math.max(4, (barW - 2) * warmRatio), 6, 3);
  ctx.fill();
  ctx.restore();
}

/**
 * 守门小 Boss 前置层次（绘制在精灵下方）：
 * - 裂湖寒螭：7 节蜿蜒蛇形冰鳞尾迹（告别单图刚体旋转！）+ 潜冰水面暗影龟裂波纹
 */
export function drawMiniBossPreLayer(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  timeSec: number,
  hasColor: boolean
): void {
  if (!e.isMiniBoss) return;

  if (e.kind === 'abyssal_ice_eel') {
    if (e.submerged) {
      // 冰面下的暗影游弋波纹
      ctx.save();
      ctx.strokeStyle = 'rgba(114, 239, 221, 0.55)';
      ctx.lineWidth = 2.4;
      const r1 = 26 + ((timeSec * 36) % 24);
      ctx.beginPath();
      ctx.arc(0, 0, r1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (e.tailTrail && e.tailTrail.length > 1) {
      ctx.save();
      if (e.submerged) ctx.globalAlpha = 0.28;
      for (let i = e.tailTrail.length - 1; i >= 0; i--) {
        const pt = e.tailTrail[i];
        const frac = 1 - i / e.tailTrail.length;
        const rx = pt.x - e.x;
        const ry = pt.y - e.y;
        const segR = 8 + frac * 17;
        const sway = Math.sin(timeSec * 8 + i * 0.9) * (3 + (1 - frac) * 4);
        ctx.fillStyle = hasColor ? (i % 2 === 0 ? '#1b6ca8' : '#48cae4') : '#7a7874';
        ctx.strokeStyle = hasColor ? '#caf0f8' : '#d8d2c6';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(rx + sway * 0.4, ry + sway * 0.4, segR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 冰脊背鳍高光
        ctx.fillStyle = '#e0fbfc';
        ctx.beginPath();
        ctx.arc(rx - 2, ry - 3, segR * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/**
 * 守门小 Boss 后置精细关节与材质动效叠层（绘制在精灵上方）：
 * - 吞火霜兽：熔火过热炉心发光 + 扇形冰焰吐息流
 * - 裁缝蛛王：双剪前端实时开合闪烁寒钢剪刃高光 + 蓝晶腹甲光脉
 * - 雪崩巨像：双肩实时旋转黄铜齿轮 + 立体旋转冰青风核漩涡
 * - 全部小 Boss：虚弱瘫痪金色眩晕星环
 */
export function drawMiniBossPostLayer(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  ang: number,
  timeSec: number,
  hasColor: boolean
): void {
  if (!e.isMiniBoss) return;

  // 1. 吞火霜兽：过热熔火胸腹光晕 + 动态火焰吐息锥
  if (e.kind === 'fire_eater_yeti' && (e.breathTimer ?? 0) > 0) {
    const ba = e.breathAngle ?? ang;
    ctx.save();
    drawGlowStamp(ctx, 0, -4, 48, 'rgba(255, 130, 35, 0.56)', 'rgba(255, 209, 102, 0.22)');
    ctx.rotate(ba);
    const flicker = 0.85 + Math.sin(timeSec * 28) * 0.15;
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.arc(22, 0, 128 * flicker, -0.34, 0.34);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.68;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.arc(24, 0, 82 * flicker, -0.18, 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 2. 永冬裁缝蛛王：双剪寒钢开合高光 + 腹甲核心微光
  if (e.kind === 'tailor_spider') {
    ctx.save();
    ctx.rotate(ang - Math.PI / 2);
    // 蓝晶腹甲发条光核脉动
    const pulse = 0.65 + Math.sin(timeSec * 5.2) * 0.35;
    drawGlowStamp(ctx, 0, -16, 26, 'rgba(144, 224, 239, 0.55)', undefined, pulse);

    // 冲锋蓄力或剪击瞬间：双剪前方亮起交叉寒钢剪光！
    const isSnipping = e.chargeTimer < 0.92;
    const snipOpen = isSnipping
      ? Math.max(0.06, Math.abs(Math.sin(timeSec * 16)) * 0.42)
      : 0.2 + Math.sin(e.animPhase * 2) * 0.08;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 16, 30);
      ctx.rotate(side * snipOpen);
      ctx.strokeStyle = isSnipping ? '#ffd6dd' : 'rgba(224, 251, 252, 0.72)';
      ctx.lineWidth = isSnipping ? 3.2 : 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(-side * 8, 14);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // 3. 永冬雪崩巨像（纯俯视 360° 实转向）：背后双旋转黄铜齿轮弱点 + 吸聚旋涡！
  if (e.kind === 'avalanche_warden') {
    const spin = timeSec * ((e.suctionTimer ?? 0) > 0 ? 7.5 : 2.4);
    const gearFill = hasColor ? '#d69943' : '#8e8880';
    const gearStroke = hasColor ? '#fff3b0' : '#d8d2c6';
    ctx.save();
    ctx.rotate(ang - Math.PI / 2);
    drawBrassGear(ctx, -15, -24, 10.5, 8, spin, gearFill, gearStroke);
    drawBrassGear(ctx, 15, -24, 10.5, 8, -spin, gearFill, gearStroke);
    if ((e.suctionTimer ?? 0) > 0) {
      drawGlowStamp(ctx, 0, 8, 36, 'rgba(114, 239, 221, 0.72)', 'rgba(0, 180, 216, 0.25)');
    }
    ctx.restore();
  }

  // 3.5 v6.0 新 Boss 专属动态质感层（霜灯钟守灯笼光 / 镜影冰心脉动 / 霜镰双刃旋斩流光）
  if (e.kind === 'lantern_warden') {
    ctx.save();
    ctx.rotate(ang - Math.PI / 2);
    const pulse = 0.72 + Math.sin(timeSec * 6.5) * 0.28;
    drawGlowStamp(ctx, -22, 26, 28, 'rgba(114, 239, 221, 0.68)', 'rgba(255, 209, 102, 0.22)', pulse);
    ctx.restore();
  } else if (e.kind === 'mirror_self') {
    const pulse = 0.65 + Math.sin(timeSec * 8.5) * 0.35;
    drawGlowStamp(ctx, 0, 0, 28, 'rgba(0, 245, 212, 0.48)', 'rgba(114, 239, 221, 0.2)', pulse);
  } else if (e.kind === 'frost_executioner' && e.duelStance === 'guard_counter') {
    ctx.save();
    ctx.rotate(timeSec * 14);
    ctx.strokeStyle = 'rgba(202, 240, 248, 0.85)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 0.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 48, Math.PI, Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();
  }

  // 4. v5.7 全守门小 Boss 攻防博弈架势可视化（正面格挡盾弧 / 背后黄金弱点弧 / 黄金拼招环 / 破防眩晕星环）
  const stance = e.duelStance ?? 'none';
  const lockFace = e.duelFacingLock ?? ang;
  if (stance === 'guard_counter') {
    // 正面 130° 绯红寒钢格挡盾弧 + 背后绕背提示金弧
    const r = e.radius + 14;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 77, 109, 0.36)';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, r, lockFace - 1.15, lockFace + 1.15);
    ctx.stroke();

    ctx.strokeStyle = '#ffccd5';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, lockFace - 1.12, lockFace + 1.12);
    ctx.stroke();

    // 背后绕背破防提示柔和金弧
    const backAng = lockFace + Math.PI;
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, backAng - 0.65, backAng + 0.65);
    ctx.stroke();
    ctx.restore();
  } else if (stance === 'back_exposed') {
    // 正面重盾冷蓝弧 + 背后耀眼黄金发条弱点暴击弧！
    const r = e.radius + 15;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(144, 224, 239, 0.72)';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, lockFace - 1.15, lockFace + 1.15);
    ctx.stroke();

    const backAng = lockFace + Math.PI;
    const pulse = 1 + Math.sin(timeSec * 14) * 0.12;
    drawGlowStamp(ctx, Math.cos(backAng) * r, Math.sin(backAng) * r, 24 * pulse, 'rgba(255, 214, 102, 0.78)');
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, backAng - 0.85, backAng + 0.85);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, backAng - 0.65, backAng + 0.65);
    ctx.stroke();
    ctx.restore();
  } else if (stance === 'clash_ready') {
    // 黄金拼招破防光环（脉冲星环：重击/织步/扯线即可完美截停！）
    const pulse = 1 + Math.sin(timeSec * 18) * 0.1;
    const r = (e.radius + 18) * pulse;
    ctx.save();
    drawGlowStamp(ctx, 0, 0, r * 1.45, 'rgba(255, 214, 102, 0.42)');
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    for (let k = 0; k < 4; k++) {
      const ca = timeSec * 4 + (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ca) * (r - 6), Math.sin(ca) * (r - 6));
      ctx.lineTo(Math.cos(ca) * (r + 10), Math.sin(ca) * (r + 10));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. 全部小 Boss 虚弱易伤 / 博弈破防态：头顶金色星环提示集火窗口！
  if (e.vulnerableTimer > 0 || stance === 'staggered') {
    for (let k = 0; k < 4; k++) {
      const a = timeSec * 5 + (k / 4) * Math.PI * 2;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 28, -e.radius - 14 + Math.sin(a) * 7, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
