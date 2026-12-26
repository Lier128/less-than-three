import { sound } from '../audio/soundEngine';
import { COMPANION_MAP, KEEPSAKE_MAP } from '../data/roguelikeData';
import { dist, generateHeartPolygon, pointInPolygon } from '../math/loopGeometry';
import { getPlayerSpoolAnchor } from '../render/topDownSprites';
import {
  BossFrostWave,
  CompanionId,
  FinaleP2SubPhase,
  FinaleP3SubPhase,
  FinaleReturnComet,
  GamePhase,
  GiftedRecord,
  HeartGuideNode,
  KeepsakeId,
  SystemLogEntry,
  Vec2,
} from '../types';
import { LoopWorldContext, addPopup, pushPaintedZone, pushShockwave, spawnParticles } from './loopResolver';

const ALL_KEEPSAKE_IDS: KeepsakeId[] = [
  'lantern',
  'palette',
  'musicbox',
  'mirror',
  'watch',
  'diary',
  'map',
  'pen',
];

export interface FinaleHost extends LoopWorldContext {
  phase: GamePhase;
  herPos: Vec2;
  herWarmth: number;
  bossHp: number;
  bossMaxHp: number;
  bossFrostWaves: BossFrostWave[];
  bossWaveTimer: number;
  playerFrozenStatue: boolean;
  hearts: number;
  maxHearts: number;
  invulnTimer: number;
  trail: Vec2[];
  giftedHistory: GiftedRecord[];
  finaleP2Sub: FinaleP2SubPhase;
  finaleP3Sub: FinaleP3SubPhase;
  finaleShrinkFromLen: number;
  finaleShrinkElapsed: number;
  finaleShrinkDuration: number;
  finaleFrostTickAccum: number;
  finaleUninstallHold: number;
  finaleUninstallRequired: number;
  finaleSilenceTimer: number;
  finaleHeartDimTimer: number;
  finaleReturnQueue: Array<{ keepsakeId: KeepsakeId; companionId: CompanionId | null }>;
  finaleReturnTotal: number;
  finaleReturnDone: number;
  finaleReturnTimer: number;
  finaleReturnComets: FinaleReturnComet[];
  finaleReturnSpeaker: { name: string; line: string; color: string } | null;
  finaleHeartNodes: HeartGuideNode[];
  finaleHeartWeaveStarted: boolean;
  finaleHeartWeaveProgress: number;
  finaleDecodeTimer: number;
  heartSupernovaAnim: number;
  getMaxScarfLength: () => number;
  trimTrailToMaxLength: () => void;
  cancelDashCharge: () => void;
  syncAudioSense: () => void;
}

/**
 * 终局第 1 幕（P1）：永冬巨影周期性吹出极寒暴风雪扇形寒潮，玩家可冲入风口替她硬扛伤害！
 */
export function updateFinalePhase1Boss(host: FinaleHost, dt: number): void {
  host.bossWaveTimer -= dt;
  if (host.bossWaveTimer <= 0) {
    host.bossWaveTimer = 5.2;
    const bossOrigin = { x: 640, y: 112 };
    const ang = Math.atan2(host.herPos.y - bossOrigin.y, host.herPos.x - bossOrigin.x);
    host.bossFrostWaves.push({
      x: bossOrigin.x,
      y: bossOrigin.y,
      angle: ang,
      spread: 0.56,
      radius: 36,
      maxRadius: 340,
      life: 1.65,
      maxLife: 1.65,
      blockedByPlayer: false,
    });
    sound.playFrostShrinkTick();
    addPopup(host, 640, 155, '极寒风暴袭向她！可迎风替她挡下！', '#90e0ef', 1.06);
  }

  const remaining: BossFrostWave[] = [];
  for (const w of host.bossFrostWaves) {
    w.life -= dt;
    const p = 1 - Math.max(0, w.life / w.maxLife);
    w.radius = 36 + p * (w.maxRadius - 36);

    // 检测机器人是否冲到 Boss 与 她 之间的风口路径上用身体挡风！
    if (!w.blockedByPlayer) {
      const dp = dist(host.player, { x: w.x, y: w.y });
      if (Math.abs(dp - w.radius) < 44 && host.player.y < host.herPos.y + 18) {
        const pang = Math.atan2(host.player.y - w.y, host.player.x - w.x);
        let diff = pang - w.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= w.spread * 0.65) {
          w.blockedByPlayer = true;
          w.life = Math.min(w.life, 0.16);
          host.shakeMag = Math.max(host.shakeMag, 6);
          sound.playChargeImpact();
          spawnParticles(host, host.player.x, host.player.y, '#ffd166', 18, 210, 5);
          if (host.hazards) {
            host.hazards.overchargeWarmTimer = 9.0;
          }
          addPopup(
            host,
            host.player.x,
            host.player.y - 30,
            '机身硬扛寒潮 · 暖能过载！',
            '#ffd166',
            1.18,
            '快滑过星辰透镜点亮聚焦反击！'
          );
          host.pushSystemLog(
            '[WARN] 外壳遭受 -180℃ 暴雪直击 · 系统建议立即回避',
            '> 指令覆写：拒绝回避。她在身后——暖能已充入星盘电路！',
            'override'
          );
          host.herWarmth = Math.min(100, host.herWarmth + 8);
          continue;
        }
      }

      // 落地陨冰临时掩体也能帮她挡下寒潮！
      if (host.hazards) {
        const shieldMeteor = host.hazards.meteorBlocks.find((mb) => {
          if (mb.life <= 0) return false;
          const dm = dist(mb, { x: w.x, y: w.y });
          if (Math.abs(dm - w.radius) >= 34) return false;
          const mang = Math.atan2(mb.y - w.y, mb.x - w.x);
          let mdiff = mang - w.angle;
          while (mdiff > Math.PI) mdiff -= Math.PI * 2;
          while (mdiff < -Math.PI) mdiff += Math.PI * 2;
          return Math.abs(mdiff) <= w.spread * 0.65;
        });
        if (shieldMeteor) {
          w.blockedByPlayer = true;
          w.life = Math.min(w.life, 0.14);
          shieldMeteor.life = 0;
          spawnParticles(host, shieldMeteor.x, shieldMeteor.y, '#caf0f8', 16, 180, 4.5);
          addPopup(host, shieldMeteor.x, shieldMeteor.y - 24, '陨冰挡下寒潮！', '#72efdd', 1.05);
          continue;
        }
      }

      // 若寒潮抵达她的位置且未被挡下，大幅削减她的温暖
      const dHer = dist(host.herPos, { x: w.x, y: w.y });
      if (w.radius >= dHer - 16) {
        w.blockedByPlayer = true;
        host.herWarmth = Math.max(15, host.herWarmth - 14);
        spawnParticles(host, host.herPos.x, host.herPos.y, '#90e0ef', 14, 160, 4.5);
      }
    }

    if (w.life > 0) remaining.push(w);
  }
  host.bossFrostWaves = remaining;
}

/**
 * 进入终局第 2 幕：极寒冻短红围巾 → 沉重绕她走完最后一圈 → 亲手长按 1.5s 卸载胸口 <3 核心！
 */
export function enterFinalePhase2Director(host: FinaleHost): void {
  host.finaleShrinkFromLen = Math.max(425, host.getMaxScarfLength());
  host.finaleShrinkElapsed = 0;
  host.finaleFrostTickAccum = 0;
  host.finaleUninstallHold = 0;
  host.finaleSilenceTimer = 0;
  host.finaleHeartDimTimer = 0;
  host.finaleP2Sub = 'shrinking';
  host.phase = 'finale_p2_knot';
  host.bossFrostWaves = [];
  host.enemies = [];
  host.enemyProjectiles = [];
  host.iceSilkWalls = [];
  host.cancelDashCharge();
  host.trail = [getPlayerSpoolAnchor(host.player, host.playerVel)];

  host.pushSystemLog(
    '[CRITICAL] 核心能源 12% · 无法同时保全双目标 · 建议立刻撤离',
    '> 覆写协议：抽出机舱最后 275px 红围巾——只够把她圈进来。',
    'warn'
  );
  addPopup(
    host,
    640,
    210,
    '极寒降临 · 能源即将耗尽……',
    '#caf0f8',
    1.26,
    '绕着沉睡的她，织完最后仅剩 275px 的守护红环'
  );
  host.onHudDirty?.();
}

/**
 * 终局第 2 幕闭合绕她圆环后：不直接变灰，而是进入【亲手长按 1.5s 卸载胸口 <3 核心做死结】的交互仪式！
 */
export function enterFinaleUninstallRitual(
  host: FinaleHost,
  closed: { polygon: Vec2[]; centroid: Vec2 }
): void {
  host.finaleP2Sub = 'await_uninstall_hold';
  host.finaleUninstallHold = 0;
  host.shakeMag = 0;
  pushPaintedZone(host, {
    id: host.nextEntityId++,
    polygon: closed.polygon,
    centroid: closed.centroid,
    createdAt: performance.now(),
    duration: 90,
    isFireZone: true,
    isFullColor: true,
    alpha: 0.72,
  });
  sound.playGraze();
  host.pushSystemLog(
    '[ERROR] 红线长度不足 12px 无法打结 · 检测到唯一可用锚点：胸口核心 <3',
    '> 长按 [空格] 或 [鼠标左键] 1.5s，亲手摘下你的心灯扣上最后的死结。',
    'love'
  );
  host.onHudDirty?.();
}

/**
 * 每帧驱动 P2：缩线 → 等待并计量长按卸载核心 → 2.0s 关机绝对寂静留白！
 */
export function updateFinalePhase2Director(
  host: FinaleHost,
  rawDt: number,
  isHoldingConfirm: boolean
): void {
  const dt = Math.min(0.05, rawDt);

  if (host.finaleP2Sub === 'shrinking') {
    if (host.finaleShrinkElapsed < host.finaleShrinkDuration) {
      host.finaleShrinkElapsed = Math.min(
        host.finaleShrinkDuration,
        host.finaleShrinkElapsed + dt
      );
      host.trimTrailToMaxLength();
      host.finaleFrostTickAccum += dt;
      if (host.finaleFrostTickAccum >= 0.24) {
        host.finaleFrostTickAccum = 0;
        const tail = host.trail[0] ?? host.player;
        spawnParticles(host, tail.x, tail.y, '#caf0f8', 5, 105, 4);
        sound.playFrostShrinkTick();
      }
    }
    return;
  }

  if (host.finaleP2Sub === 'await_uninstall_hold') {
    if (isHoldingConfirm) {
      host.finaleUninstallHold = Math.min(
        host.finaleUninstallRequired,
        host.finaleUninstallHold + dt
      );
      host.shakeMag = 2.5 + (host.finaleUninstallHold / host.finaleUninstallRequired) * 5;
      if (Math.random() < 0.35) {
        spawnParticles(host, host.player.x, host.player.y, '#ff5d8f', 2, 95, 3.8);
      }
      if (host.finaleUninstallHold >= host.finaleUninstallRequired) {
        completeUninstallCoreShutdown(host);
      }
    } else {
      host.finaleUninstallHold = Math.max(0, host.finaleUninstallHold - dt * 1.6);
    }
    return;
  }

  if (host.finaleP2Sub === 'silence_shutdown') {
    host.finaleHeartDimTimer = Math.min(1.4, host.finaleHeartDimTimer + dt);
    host.finaleSilenceTimer += dt;
    // 静默留白 2.2 秒后，圈里的她睁开眼睛，自动牵线开启第 3 幕（或玩家 1.5s 后主动点击也可开启）
    if (host.finaleSilenceTimer >= 2.2) {
      beginFinalePhase3Return(host);
    }
  }
}

export function completeUninstallCoreShutdown(host: FinaleHost): void {
  host.finaleP2Sub = 'silence_shutdown';
  host.playerFrozenStatue = true;
  host.finaleSilenceTimer = 0;
  host.finaleHeartDimTimer = 0;
  host.hearts = 0; // 核心归零：< 3！
  host.shakeMag = 0;
  sound.setMuffled(true); // 进入寂静水底心跳
  sound.playSnapBreak(false);

  spawnParticles(host, host.herPos.x, host.herPos.y, '#ffd166', 32, 200, 6);
  spawnParticles(host, host.player.x, host.player.y, '#caf0f8', 22, 120, 4.5);
  host.pushSystemLog(
    '[UNIT-143 关机] 核心读数：0（ERROR: < 3）—— 自保任务失败。',
    '> ……但我好像，解析出 <3 的意思了。',
    'love'
  );
  addPopup(host, host.player.x, host.player.y - 28, '已将 <3 核心扣进她的红结……', '#caf0f8', 1.15);
  host.onHudDirty?.();
}

/**
 * 开启终局第 3 幕：她苏醒握住红线 → 旅人逐一归还感官 → 交还操作权让玩家亲手织就全屏 <3！
 */
export function beginFinalePhase3Return(host: FinaleHost): void {
  if (host.phase === 'finale_p3_heart') return;
  host.phase = 'finale_p3_heart';
  host.finaleP3Sub = 'returning_senses';
  host.heartSupernovaAnim = 0.01;
  host.finaleHeartWeaveStarted = false;
  host.finaleHeartWeaveProgress = 0;
  host.finaleDecodeTimer = 0;
  host.finaleReturnComets = [];
  host.finaleReturnSpeaker = null;

  const seen = new Set<KeepsakeId>();
  const queue: Array<{ keepsakeId: KeepsakeId; companionId: CompanionId | null }> = [];
  for (let i = host.giftedHistory.length - 1; i >= 0; i--) {
    const rec = host.giftedHistory[i];
    if (!host.bodyKeepsakes.has(rec.keepsakeId) && !seen.has(rec.keepsakeId)) {
      seen.add(rec.keepsakeId);
      queue.push({ keepsakeId: rec.keepsakeId, companionId: rec.companionId });
    }
  }
  for (const id of ALL_KEEPSAKE_IDS) {
    if (!host.bodyKeepsakes.has(id) && !seen.has(id)) {
      seen.add(id);
      const owner = host.knots.find((k) => k.keepsakeId === id)?.companionId ?? null;
      queue.push({ keepsakeId: id, companionId: owner });
    }
  }

  // 若本局未送出任何信物，也安排已救伙伴带着微光来回应，凸显因果反差
  host.finaleReturnQueue = queue;
  host.finaleReturnTotal = queue.length;
  host.finaleReturnDone = 0;
  host.finaleReturnTimer = 0.25;

  sound.playRescueChime();
  host.pushSystemLog(
    '[SIGNAL] 外部红线传来微弱牵引力……检测到熟悉的心跳频率！',
    '> 圈里的她睁开了双眼，正牵着红线的另一端。',
    'love'
  );
  host.onHudDirty?.();
}

export function buildStarlightHeartGuideNodes(): HeartGuideNode[] {
  const poly = generateHeartPolygon(640, 355, 16.5);
  const nodes: HeartGuideNode[] = [];
  const step = Math.max(1, Math.floor(poly.length / 10));
  for (let i = 0; i < poly.length && nodes.length < 10; i += step) {
    nodes.push({ x: poly[i].x, y: poly[i].y, visited: false });
  }
  return nodes;
}

export function completePlayerHeartWeave(host: FinaleHost): void {
  if (host.finaleP3Sub === 'heart_decode') return;
  host.finaleP3Sub = 'heart_decode';
  host.finaleHeartWeaveStarted = true;
  host.finaleHeartWeaveProgress = 1;
  host.finaleDecodeTimer = 0;
  host.heartSupernovaAnim = 1.05;
  host.shakeMag = 8;

  const heartPoly = generateHeartPolygon(640, 355, 20.5);
  pushPaintedZone(host, {
    id: host.nextEntityId++,
    polygon: heartPoly,
    centroid: { x: 640, y: 355 },
    createdAt: performance.now(),
    duration: 30,
    isFireZone: true,
    isFullColor: true,
    alpha: 1,
  });
  pushShockwave(host, {
    x: 640,
    y: 355,
    radius: 30,
    maxRadius: 650,
    color: '#ff5d8f',
    life: 0.75,
    maxLife: 0.75,
  });
  sound.playLoopSnap(
    Math.max(5, host.knots.length),
    true,
    host.knots.map((k) => k.companionId)
  );
  spawnParticles(host, 640, 355, '#ff5d8f', 56, 330, 7);
  spawnParticles(host, host.player.x, host.player.y, '#ffd166', 30, 220, 5.5);
  host.pushSystemLog(
    '[DECODED] ERROR: < 3  ⟶  ♥  (UNIT-143 = I · LOVE · YOU)',
    '> 原来你不是因为小于三才残缺；你是为了把爱分出去，才成为 <3。',
    'love'
  );
  host.onHudDirty?.();
}

export function updateFinalePhase3Director(host: FinaleHost, rawDt: number): void {
  const dt = Math.min(0.05, rawDt);

  // 更新飞回彗星
  const activeComets: FinaleReturnComet[] = [];
  for (const c of host.finaleReturnComets) {
    c.progress = Math.min(1, c.progress + dt * 2.2);
    const ease = 1 - Math.pow(1 - c.progress, 2);
    c.x = c.startX + (host.herPos.x - c.startX) * ease;
    c.y = c.startY + (host.herPos.y - c.startY) * ease;
    if (Math.random() < 0.55) {
      spawnParticles(host, c.x, c.y, c.color, 1, 60, 3.5);
    }
    if (c.progress < 1) {
      activeComets.push(c);
    } else {
      spawnParticles(host, host.herPos.x, host.herPos.y, c.color, 12, 180, 5);
    }
  }
  host.finaleReturnComets = activeComets;

  if (host.finaleP3Sub === 'returning_senses') {
    host.finaleReturnTimer -= dt;
    if (host.finaleReturnQueue.length > 0 && host.finaleReturnTimer <= 0) {
      const next = host.finaleReturnQueue.shift()!;
      host.bodyKeepsakes.add(next.keepsakeId);
      host.syncAudioSense();

      const ks = KEEPSAKE_MAP[next.keepsakeId];
      const comp = next.companionId ? COMPANION_MAP[next.companionId] : null;
      const angle =
        (host.finaleReturnDone / Math.max(1, host.finaleReturnTotal)) * Math.PI * 2 - Math.PI / 2;
      const startX = 640 + Math.cos(angle) * 470;
      const startY = 360 + Math.sin(angle) * 245;
      const color = comp?.accentColor ?? '#ffd166';

      host.finaleReturnComets.push({
        keepsakeId: next.keepsakeId,
        companionId: next.companionId,
        x: startX,
        y: startY,
        startX,
        startY,
        progress: 0,
        color,
      });
      host.finaleReturnSpeaker = {
        name: comp ? `${comp.name} · 归还【${ks.name}】` : `记忆归还 ·【${ks.name}】`,
        line: comp ? comp.finaleReturnLine : `“她缝进你胸口的${ks.name}，重新亮起来了。”`,
        color,
      };

      pushShockwave(host, {
        x: host.herPos.x,
        y: host.herPos.y,
        radius: 24,
        maxRadius: 460,
        color,
        life: 0.52,
        maxLife: 0.52,
      });
      sound.playReturnChime(host.finaleReturnDone, Math.max(1, host.finaleReturnTotal));
      addPopup(
        host,
        host.herPos.x,
        host.herPos.y - 70 - (host.finaleReturnDone % 2) * 22,
        comp ? `${comp.name} 归还了【${ks.name}】` : `归还了【${ks.name}】`,
        '#ffd166',
        1.08
      );
      host.finaleReturnDone++;
      host.finaleReturnTimer = 0.62;
      host.onHudDirty?.();
    } else if (
      host.finaleReturnQueue.length === 0 &&
      host.finaleReturnComets.length === 0 &&
      host.finaleReturnTimer <= 0
    ) {
      // 全部感官恢复，融化冰雕，交还操作权让玩家亲手画出全屏 <3！
      host.playerFrozenStatue = false;
      host.hearts = host.maxHearts;
      host.finaleP3Sub = 'player_weave_heart';
      host.finaleHeartNodes = buildStarlightHeartGuideNodes();
      host.trail = [getPlayerSpoolAnchor(host.player, host.playerVel)];
      host.finaleReturnSpeaker = {
        name: '山顶的她 · 牵起了红线',
        line: '“现在全部的光、色彩和声音都回来了——沿着星轨，和我一起亲手画出那颗 <3 吧！”',
        color: '#ff5d8f',
      };
      spawnParticles(host, host.player.x, host.player.y, '#ffd166', 24, 210, 5.5);
      sound.playRescueChime();
      host.onHudDirty?.();
    }
    return;
  }

  if (host.finaleP3Sub === 'player_weave_heart') {
    // 玩家亲手滑过星光爱心节点（点亮 >= 7 个星轨节点 或 绕她闭合大圈即完成！）
    let visitedCount = 0;
    for (const n of host.finaleHeartNodes) {
      if (!n.visited && dist(host.player, n) < 62) {
        n.visited = true;
        sound.playReturnChime(visitedCount, host.finaleHeartNodes.length);
        spawnParticles(host, n.x, n.y, '#ff5d8f', 10, 150, 4.5);
      }
      if (n.visited) visitedCount++;
    }
    host.finaleHeartWeaveProgress = visitedCount / Math.max(1, host.finaleHeartNodes.length);
    if (visitedCount >= Math.max(6, host.finaleHeartNodes.length - 2)) {
      completePlayerHeartWeave(host);
    }
    return;
  }

  if (host.finaleP3Sub === 'heart_decode') {
    host.finaleDecodeTimer += dt;
    if (host.finaleDecodeTimer >= 3.2) {
      host.shakeMag = 0;
      host.phase = 'victory';
      host.onHudDirty?.();
    }
  }
}

export function checkPlayerHeartLoopClose(
  host: FinaleHost,
  closed: { polygon: Vec2[]; centroid: Vec2; area: number }
): boolean {
  if (host.phase !== 'finale_p3_heart' || host.finaleP3Sub !== 'player_weave_heart') return false;
  if (pointInPolygon(host.herPos, closed.polygon) && closed.area > 18000) {
    completePlayerHeartWeave(host);
    return true;
  }
  return false;
}
