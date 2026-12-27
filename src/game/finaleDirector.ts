import { sound } from '../audio/soundEngine';
import { COMPANION_MAP, KEEPSAKE_MAP } from '../data/roguelikeData';
import { getStageBounds } from '../data/stages';
import { dist, distToSegment, generateHeartPolygon, normalizeAngleDiff, pointInPolygon } from '../math/loopGeometry';
import { getPlayerSpoolAnchor } from '../render/topDownSprites';
import { spawnImpactLines, spawnStyledParticles } from '../render/vfxRenderer';
import {
  BossFrostWave,
  CompanionFieldActor,
  CompanionId,
  FinaleBossAction,
  FinaleBossShard,
  FinaleBossState,
  FinaleGatheredWitness,
  FinaleP2SubPhase,
  FinaleP3SubPhase,
  FinaleReturnComet,
  FinaleSpringFlower,
  GamePhase,
  GiftedRecord,
  HeartGuideNode,
  KeepsakeId,
  LoveSealState,
  Vec2,
  WorldSpeechBubble,
} from '../types';
import { CAPS, LoopWorldContext, addPopup, pushPaintedZone, pushShockwave, spawnParticles } from './loopResolver';
import { COMPANION_DIALOGUES, pushSpeechBubble, unlockLoveSeal } from './npcNarrative';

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
  herWeavePos: Vec2;
  herTrail: Vec2[];
  herWarmth: number;
  finaleSpringFlowers: FinaleSpringFlower[];
  finaleFlowersBrought: number;
  bossHp: number;
  bossMaxHp: number;
  finaleBoss: FinaleBossState;
  bossFrostWaves: BossFrostWave[];
  bossWaveTimer: number;
  playerFrozenStatue: boolean;
  hearts: number;
  maxHearts: number;
  invulnTimer: number;
  isInvincibleDashing: boolean;
  ghostSpeedTimer: number;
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
  finaleSilenceStage: 0 | 1 | 2;
  herAwakenStep: number;
  finaleHeartDimTimer: number;
  finaleIntroTimer: number;
  finaleBossCollapseTimer: number;
  finaleBossShards: FinaleBossShard[];
  finaleGatheredWitnesses: FinaleGatheredWitness[];
  finaleWeaveSettleTimer: number;
  finaleLoveWordStage: 0 | 1 | 2 | 3;
  finaleHerDreamCd: number;
  finaleUninstallThoughtStage: number;
  finaleDecodeChimePlayed: boolean;
  finaleReturnQueue: Array<{ keepsakeId: KeepsakeId | null; companionId: CompanionId | null }>;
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
  loveSeals: LoveSealState;
  fieldCompanions: CompanionFieldActor[];
  speechBubbles: WorldSpeechBubble[];
  companionBarkCd: number;
  stagePortal: { active: boolean; x: number; y: number; radius: number; openAnim: number; targetLabel: string };
  spawnTelegraphs: import('../types').SpawnTelegraph[];
  wave: number;
  isVillagerEmbraced: (v: import('../types').TrappedVillager) => boolean;
  getMaxScarfLength: () => number;
  trimTrailToMaxLength: () => void;
  cancelDashCharge: () => void;
  syncAudioSense: () => void;
  damagePlayerHeart: () => void;
  enterVictoryCurtain: () => void;
}

export function createInitialFinaleBossState(): FinaleBossState {
  return {
    phase: 1,
    armorShells: 4,
    maxArmorShells: 4,
    vulnerableTimer: 0,
    hitFlashTimer: 0,
    hitRecoilY: 0,
    action: 'idle',
    actionTimer: 1.5,
    actionDuration: 1.5,
    patternIndex: 0,
    clockAngle: 0,
    enrageBannerTimer: 0,
    enrageBannerText: undefined,
    beam: null,
    secondaryBeam: null,
    meteorWarns: [],
    shockRings: [],
    crossFissures: [],
    leftHandX: 518,
    leftHandY: 212,
    rightHandX: 762,
    rightHandY: 212,
    embeddedHand: null,
    handSlamFollowUp: 0,
  };
}

/**
 * 终局山顶 Boss 博弈：玩家轰击砸地嵌入冰面的【悬浮巨拳】直接传导伤害，击碎即剥落 1 层永冬冰甲！
 */
export function hitFinaleEmbeddedHand(
  host: FinaleHost,
  center: Vec2,
  radius: number,
  rawDamage: number,
  polygon?: Vec2[]
): number {
  const hand = host.finaleBoss.embeddedHand;
  if (!hand || hand.telegraphTimer > 0 || hand.embeddedTimer <= 0 || hand.shattered) return 0;
  const hit =
    (polygon && polygon.length >= 3 && pointInPolygon(hand, polygon)) ||
    dist(hand, center) <= radius + hand.radius + 14;
  if (!hit) return 0;

  const dmg = Math.max(20, Math.round(rawDamage));
  hand.hp = Math.max(0, hand.hp - dmg);
  hand.hitFlash = 0.16;
  const dealt = applyDamageToFinaleBoss(host, Math.round(dmg * 0.85), {
    armorPierce: 0,
    sourceLabel: 'embedded_hand',
  });
  spawnStyledParticles(host.particles, CAPS.PARTICLES, hand.x, hand.y, {
    color: '#ffd166',
    coreColor: '#ffffff',
    count: 12,
    speed: 220,
    size: 5.5,
    shape: 'shard',
  });
  if (hand.hp <= 0) {
    hand.shattered = true;
    hand.embeddedTimer = 0;
    const shatterBonus = applyDamageToFinaleBoss(host, 240, {
      armorPierce: 1,
      sourceLabel: 'hand_shatter',
    });
    sound.playArmorShatter();
    host.triggerHitstop?.(0.055, true);
    host.triggerImpactFlash?.('#ffd166', 0.2);
    host.shakeMag = Math.max(host.shakeMag, 9.5);
    pushShockwave(host, {
      x: hand.x,
      y: hand.y,
      radius: 18,
      maxRadius: 180,
      color: '#ffd166',
      life: 0.4,
      maxLife: 0.4,
    });
    if (host.impactLines) {
      spawnImpactLines(host.impactLines, hand.x, hand.y, '#ffd166', 12, 22, 82);
    }
    addPopup(host, hand.x, hand.y - 36, `★ 击碎嵌冰巨拳 · 传导破甲 -${shatterBonus}！`, '#ffd166', 1.32);
    return dealt + shatterBonus;
  }
  addPopup(host, hand.x, hand.y - 26, `重创巨拳 -${dealt}`, '#ffd166', 1.06);
  return dealt;
}

/**
 * 统一终局 Boss 受伤、冰甲削减、虚弱倍率与 55% 血二阶段「极夜永冬暴走」转换处理器
 */
export function applyDamageToFinaleBoss(
  host: FinaleHost,
  rawDamage: number,
  opts: { armorPierce?: number; bypassArmor?: boolean; sourceLabel?: string } = {}
): number {
  if (host.phase !== 'finale_p1' || host.bossHp <= 0) return 0;
  const boss = host.finaleBoss;
  let dmg = rawDamage;
  const pierce = opts.armorPierce ?? 0;

  if (boss.armorShells > 0 && !opts.bypassArmor) {
    if (pierce > 0) {
      const broken = Math.min(boss.armorShells, pierce);
      boss.armorShells -= broken;
      sound.playArmorShatter();
      spawnStyledParticles(host.particles, CAPS.PARTICLES, 640, 118, {
        color: '#90e0ef',
        coreColor: '#ffffff',
        count: 14,
        speed: 240,
        size: 6.5,
        shape: 'shard',
      });
      if (host.impactLines) {
        spawnImpactLines(host.impactLines, 640, 118, '#72efdd', 10, 32, 78);
      }
      if (boss.armorShells === 0) {
        boss.vulnerableTimer = Math.max(boss.vulnerableTimer, 4.5);
        boss.action = 'staggered';
        boss.actionTimer = 4.5;
        boss.actionDuration = 4.5;
        boss.beam = null;
        host.shakeMag = Math.max(host.shakeMag, 9.5);
        host.triggerImpactFlash?.('#ffd166', 0.2);
        addPopup(host, 640, 168, '★ 永冬冰甲碎裂 · 圣像瘫痪易伤 ×1.55！', '#ffd166', 1.32);
      } else {
        addPopup(host, 640, 152, `冰甲剥落！(剩 ${boss.armorShells} 层)`, '#72efdd', 1.05);
      }
    }
    if (boss.armorShells > 0) {
      dmg *= 0.42;
    }
  } else if (opts.bypassArmor && pierce >= 99 && boss.armorShells > 0) {
    boss.armorShells = 0;
    boss.vulnerableTimer = Math.max(boss.vulnerableTimer, 4.2);
    boss.action = 'staggered';
    boss.actionTimer = 4.2;
    boss.actionDuration = 4.2;
    boss.beam = null;
    boss.secondaryBeam = null;
    sound.playArmorShatter();
    spawnStyledParticles(host.particles, CAPS.PARTICLES, 640, 118, {
      color: '#ffd166',
      coreColor: '#ffffff',
      count: 20,
      speed: 280,
      size: 7,
      shape: 'shard',
    });
    if (host.impactLines) {
      spawnImpactLines(host.impactLines, 640, 118, '#ffd166', 14, 38, 105);
    }
  }

  if (boss.vulnerableTimer > 0) {
    dmg *= 1.5;
  }

  let finalDmg = Math.max(8, Math.round(dmg));
  const p2Threshold = Math.round(host.bossMaxHp * 0.66);
  const p3Threshold = Math.round(host.bossMaxHp * 0.32);

  // 防止单次巨额伤害直接跳过整个阶段：触达阶段门限时先停在门槛并触发阶段转换演出！
  if (boss.phase === 1 && host.bossHp > p2Threshold && host.bossHp - finalDmg <= p2Threshold) {
    finalDmg = Math.max(8, host.bossHp - p2Threshold);
  } else if (boss.phase === 2 && host.bossHp > p3Threshold && host.bossHp - finalDmg <= p3Threshold) {
    finalDmg = Math.max(8, host.bossHp - p3Threshold);
  }

  host.bossHp = Math.max(0, host.bossHp - finalDmg);
  boss.hitFlashTimer = 0.16;
  boss.hitRecoilY = -12;
  spawnStyledParticles(host.particles, CAPS.PARTICLES, 640, 112, {
    color: boss.vulnerableTimer > 0 ? '#ffd166' : boss.phase === 3 ? '#ff9f1c' : '#72efdd',
    count: 8,
    speed: 210,
    size: 5.5,
    shape: 'spark',
  });

  // 66% 血触发二阶段「极夜裂甲暴走」：再生 4 层甲 + 解锁零度射线、双拳连砸与十字冰裂！
  if (boss.phase === 1 && host.bossHp > 0 && host.bossHp <= p2Threshold) {
    boss.phase = 2;
    boss.armorShells = 4;
    boss.maxArmorShells = 4;
    boss.vulnerableTimer = 0;
    boss.enrageBannerTimer = 3.2;
    boss.enrageBannerText = '二阶段 · 极夜裂甲暴走';
    boss.action = 'shock_ring';
    boss.actionTimer = 1.05;
    boss.actionDuration = 1.05;
    boss.patternIndex = 0;
    boss.beam = null;
    boss.secondaryBeam = null;

    sound.playBossEnrage();
    host.shakeMag = Math.max(host.shakeMag, 12);
    host.triggerImpactFlash?.('#72efdd', 0.24);
    pushShockwave(host, {
      x: 640,
      y: 198,
      radius: 26,
      maxRadius: 460,
      color: '#72efdd',
      life: 0.65,
      maxLife: 0.65,
    });
    spawnStyledParticles(host.particles, CAPS.PARTICLES, 640, 198, {
      color: '#ffd166',
      coreColor: '#ffffff',
      count: 24,
      speed: 310,
      size: 7,
      shape: 'shard',
    });
    if (host.impactLines) {
      spawnImpactLines(host.impactLines, 640, 198, '#72efdd', 16, 44, 130);
    }
    addPopup(
      host,
      640,
      195,
      '二阶段 · 极夜裂甲暴走',
      '#72efdd',
      1.42,
      '零度射线、双拳连砸与十字寒裂已启动'
    );
    host.pushSystemLog(
      '[二阶段] 永冬圣像裂甲再生 · 零度射线与寒裂启动',
      '> 小心横扫射线，趁巨拳嵌冰或三镜聚焦破甲。',
      'warn'
    );
    pushSpeechBubble(host, {
      anchorKind: 'her',
      speaker: '沉睡的她',
      text: '……发条声好响……143，别受伤……',
      accentColor: '#ff8fa3',
      tone: 'love',
      duration: 3.2,
      priority: 3,
    });
    if (host.fieldCompanions.length > 0) {
      const c = host.fieldCompanions[0];
      c.hopTimer = 0.9;
      pushSpeechBubble(host, {
        anchorKind: 'companion',
        anchorId: c.companionId,
        speaker: COMPANION_MAP[c.companionId].name,
        text: COMPANION_DIALOGUES[c.companionId].summitPhaseCheer,
        accentColor: COMPANION_MAP[c.companionId].accentColor,
        tone: 'warm',
        duration: 2.8,
        priority: 2,
      });
    }
    host.onHudDirty?.();
  } else if (boss.phase === 2 && host.bossHp > 0 && host.bossHp <= p3Threshold) {
    // 32% 血触发全新三阶段「终焉时芯暴走」：切三阶段核心外观 + 再生 3 层甲 + 解锁双向对夹零度双射线！
    boss.phase = 3;
    boss.armorShells = 3;
    boss.maxArmorShells = 3;
    boss.vulnerableTimer = 0;
    boss.enrageBannerTimer = 3.6;
    boss.enrageBannerText = '三阶段 · 终焉时芯暴走';
    boss.action = 'shock_ring';
    boss.actionTimer = 1.0;
    boss.actionDuration = 1.0;
    boss.patternIndex = 0;
    boss.beam = null;
    boss.secondaryBeam = null;

    sound.playBossEnrage();
    host.shakeMag = Math.max(host.shakeMag, 14);
    host.triggerImpactFlash?.('#ff9f1c', 0.28);
    pushShockwave(host, {
      x: 640,
      y: 198,
      radius: 26,
      maxRadius: 520,
      color: '#ff9f1c',
      life: 0.72,
      maxLife: 0.72,
    });
    spawnStyledParticles(host.particles, CAPS.PARTICLES, 640, 198, {
      color: '#ff9f1c',
      coreColor: '#ffffff',
      count: 28,
      speed: 330,
      size: 7.5,
      shape: 'star',
    });
    if (host.impactLines) {
      spawnImpactLines(host.impactLines, 640, 198, '#ffd166', 18, 48, 145);
    }
    addPopup(
      host,
      640,
      195,
      '三阶段 · 终焉时芯觉醒！',
      '#ffd166',
      1.46,
      '双向零度双射线 · 逆旋双核弹幕 · 最后一搏！'
    );
    host.pushSystemLog(
      '[三阶段] 永冬圣像外壳崩解 · 赤金时芯进入绝对零度过载',
      '> 穿过双射线，弹回两枚时序陨核，把黎明带给她。',
      'override'
    );
    pushSpeechBubble(host, {
      anchorKind: 'her',
      speaker: '沉睡的她',
      text: '……快天亮了……红围巾在发烫……',
      accentColor: '#ffd166',
      tone: 'love',
      duration: 3.4,
      priority: 4,
    });
    if (host.fieldCompanions.length > 0) {
      const c = host.fieldCompanions[host.fieldCompanions.length - 1];
      c.hopTimer = 1.1;
      pushSpeechBubble(host, {
        anchorKind: 'companion',
        anchorId: c.companionId,
        speaker: COMPANION_MAP[c.companionId].name,
        text: '就差最后一点了！把大家的光全都带上去吧！',
        accentColor: COMPANION_MAP[c.companionId].accentColor,
        tone: 'love',
        duration: 3.0,
        priority: 3,
      });
    }
    host.onHudDirty?.();
  }

  return finalDmg;
}

const PHASE1_PATTERN: FinaleBossAction[] = [
  'frost_gale',
  'hand_slam',
  'spiral_barrage',
  'meteor_slam',
  'hand_slam',
  'shock_ring',
];

const PHASE2_PATTERN: FinaleBossAction[] = [
  'beam_charge',
  'hand_slam',
  'frost_gale',
  'spiral_barrage',
  'meteor_slam',
  'shock_ring',
  'hand_slam',
  'beam_charge',
];

const PHASE3_PATTERN: FinaleBossAction[] = [
  'beam_charge',
  'spiral_barrage',
  'hand_slam',
  'frost_gale',
  'meteor_slam',
  'beam_charge',
  'shock_ring',
];

function spawnCrossArenaFissures(host: FinaleHost, target: Vec2): void {
  const boss = host.finaleBoss;
  if (boss.crossFissures.length >= 6) boss.crossFissures.splice(0, 2);
  const cx = Math.max(220, Math.min(1060, target.x));
  const cy = Math.max(220, Math.min(545, target.y));
  boss.crossFissures.push(
    {
      id: host.nextEntityId++,
      x: cx,
      y: cy,
      horizontal: true,
      halfSpan: 480,
      halfWidth: 22,
      timer: 1.2,
      maxTimer: 1.2,
      erupted: false,
      afterglow: 0.45,
      hitPlayer: false,
    },
    {
      id: host.nextEntityId++,
      x: cx,
      y: cy,
      horizontal: false,
      halfSpan: 280,
      halfWidth: 22,
      timer: 1.2,
      maxTimer: 1.2,
      erupted: false,
      afterglow: 0.45,
      hitPlayer: false,
    }
  );
}

function launchFrostGaleWave(host: FinaleHost, isPhase2: boolean): void {
  const bossOrigin = { x: 640, y: 194 };
  const ang = Math.atan2(host.herPos.y - bossOrigin.y, host.herPos.x - bossOrigin.x);
  if (host.bossFrostWaves.length >= 8) host.bossFrostWaves.shift();
  host.bossFrostWaves.push({
    x: bossOrigin.x,
    y: bossOrigin.y,
    angle: ang,
    spread: isPhase2 ? 0.66 : 0.56,
    radius: 36,
    maxRadius: 310,
    life: isPhase2 ? 1.48 : 1.65,
    maxLife: isPhase2 ? 1.48 : 1.65,
    blockedByPlayer: false,
  });
  sound.playFrostShrinkTick();
  addPopup(host, 640, 270, '极寒风暴袭向她！迎风替她挡下充能！', '#90e0ef', 1.1);
}

function fireClockworkSpiralBurst(host: FinaleHost, count: number, spinOffset: number, speed: number, twinOrbs = false): void {
  const origin = { x: 640, y: 198 };
  for (let i = 0; i < count; i++) {
    if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
    const a = spinOffset + (i / count) * Math.PI * 2;
    if (Math.sin(a) < -0.25) continue;
    host.enemyProjectiles.push({
      x: origin.x + Math.cos(a) * 38,
      y: origin.y + Math.sin(a) * 28,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      radius: 8.5,
      color: '#72efdd',
      life: 3.1,
      fromBoss: true,
    });
  }
  sound.playFrostShrinkTick();
  // 伴随螺旋弹幕发射 1~2 枚发光可弹反【时序陨核球】供主角三武器反拍破甲！
  const orbOffsets = twinOrbs ? [-0.26, 0.26] : [0];
  const baseCa = Math.atan2(host.player.y - origin.y, host.player.x - origin.x);
  for (const off of orbOffsets) {
    if (host.enemyProjectiles.length >= CAPS.ENEMY_PROJECTILES) break;
    const ca = baseCa + off;
    host.enemyProjectiles.push({
      x: origin.x + Math.cos(ca) * 44,
      y: origin.y + Math.sin(ca) * 32,
      vx: Math.cos(ca) * 240,
      vy: Math.sin(ca) * 240,
      radius: 18,
      color: '#ffd166',
      life: 3.6,
      fromBoss: true,
      deflectable: true,
      deflectDamage: 290,
      deflectLabel: '时序逆转回击 · 破甲！',
      visualKind: 'orb',
    });
  }
  spawnStyledParticles(host.particles, CAPS.PARTICLES, origin.x, origin.y, {
    color: '#72efdd',
    count: 10,
    speed: 190,
    size: 5,
    shape: 'spark',
  });
}

function spawnGlacialMeteorVolley(host: FinaleHost, count: number): void {
  const boss = host.finaleBoss;
  const b = getStageBounds(host.stage);
  const targets: Vec2[] = [
    {
      x: Math.max(b.minX + 65, Math.min(b.maxX - 65, host.player.x + host.playerVel.x * 85)),
      y: Math.max(b.minY + 95, Math.min(b.maxY - 65, host.player.y + host.playerVel.y * 85)),
    },
  ];
  for (let i = 1; i < count; i++) {
    let px = 300 + Math.random() * 680;
    let py = 205 + Math.random() * 320;
    // 避开沉睡的她正中心以免不公平叠炸
    if (dist({ x: px, y: py }, host.herPos) < 95) {
      px = px < 640 ? 440 : 840;
    }
    targets.push({ x: px, y: py });
  }
  for (let i = 0; i < targets.length; i++) {
    if (boss.meteorWarns.length >= 8) boss.meteorWarns.shift();
    const dur = 1.18 + i * 0.18;
    boss.meteorWarns.push({
      id: host.nextEntityId++,
      x: targets[i].x,
      y: targets[i].y,
      radius: 62,
      timer: dur,
      maxTimer: dur,
    });
  }
  sound.playChargeImpact();
  host.shakeMag = Math.max(host.shakeMag, 6.5);
  addPopup(host, 640, 165, '巨拳砸空 · 寒渊落冰雨！', '#caf0f8', 1.15);
}

function spawnColossusShockRing(host: FinaleHost, isPhase2: boolean): void {
  const boss = host.finaleBoss;
  if (boss.shockRings.length >= 4) boss.shockRings.shift();
  boss.shockRings.push({
    id: host.nextEntityId++,
    x: 640,
    y: 204,
    radius: 42,
    maxRadius: 620,
    speed: isPhase2 ? 290 : 245,
    thickness: 22,
    color: isPhase2 ? '#ff758f' : '#72efdd',
    hitPlayer: false,
  });
  sound.playFireBurst();
  host.shakeMag = Math.max(host.shakeMag, 8.5);
  spawnStyledParticles(host.particles, CAPS.PARTICLES, 640, 128, {
    color: isPhase2 ? '#ffd166' : '#90e0ef',
    count: 16,
    speed: 250,
    size: 6,
    shape: 'shard',
  });
  addPopup(host, 640, 168, '双拳震地霜环 · 轻跃穿环！', isPhase2 ? '#ffd166' : '#72efdd', 1.16);
}

/**
 * 终局第 1 幕（P1）：永冬时钟圣像双阶段多招式编排 + 双臂巨拳运动学插值 + 守护她真实压力！
 */
export function updateFinalePhase1Boss(host: FinaleHost, dt: number): void {
  const boss = host.finaleBoss;
  const isP2 = boss.phase >= 2;
  const isP3 = boss.phase === 3;
  const idleRecovery = isP3 ? 0.95 : isP2 ? 1.25 : 1.65;

  // 0. 登顶开场呼吸缓冲 & 贴近沉睡的她时自动传递红围巾余温！
  if (host.finaleHerDreamCd > 0) host.finaleHerDreamCd = Math.max(0, host.finaleHerDreamCd - dt);
  if (dist(host.player, host.herPos) < 118) {
    host.herWarmth = Math.min(100, host.herWarmth + 3.2 * dt);
    if (Math.random() < 0.2) {
      spawnParticles(host, host.herPos.x + (Math.random() - 0.5) * 28, host.herPos.y - 12, '#ff8fa3', 1, 40, 3.2);
    }
  }

  // 1. 衰减视觉弹性与计时器
  if (boss.hitFlashTimer > 0) boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  if (boss.enrageBannerTimer > 0) boss.enrageBannerTimer = Math.max(0, boss.enrageBannerTimer - dt);
  boss.hitRecoilY += (0 - boss.hitRecoilY) * Math.min(1, dt * 11);
  if (boss.vulnerableTimer > 0) {
    boss.vulnerableTimer = Math.max(0, boss.vulnerableTimer - dt);
    if (boss.vulnerableTimer <= 0 && boss.action === 'staggered') {
      boss.action = 'idle';
      boss.actionTimer = 0.95;
      boss.actionDuration = 0.95;
    }
  }

  // 时钟指针运转（三阶段加速狂转！）
  const clockSpeed =
    boss.action === 'staggered'
      ? 0.25
      : boss.action === 'spiral_barrage'
      ? isP3
        ? -6.4
        : -4.8
      : boss.action === 'beam_charge' || boss.action === 'beam_sweep'
      ? 7.2
      : isP3
      ? 3.4
      : isP2
      ? 2.2
      : 1.05;
  boss.clockAngle += dt * clockSpeed;

  // 登顶前 2.4 秒开场凝视幕：仅延迟 Boss 首招起手（不阻断已有风暴波/陨冰/巨拳的物理更新！）
  if (host.finaleIntroTimer > 0) {
    host.finaleIntroTimer = Math.max(0, host.finaleIntroTimer - dt);
  }

  // 2. Boss 招式状态机调度
  const prevTimer = boss.actionTimer;
  if (!(host.finaleIntroTimer > 0 && boss.action === 'idle' && boss.actionTimer > 0.2)) {
    boss.actionTimer -= dt;
  }

  if (boss.action === 'idle') {
    if (boss.actionTimer <= 0) {
      const seq = isP3 ? PHASE3_PATTERN : isP2 ? PHASE2_PATTERN : PHASE1_PATTERN;
      const nextAct = seq[boss.patternIndex % seq.length];
      boss.patternIndex++;
      boss.action = nextAct;

      if (nextAct === 'frost_gale') {
        boss.actionDuration = isP3 ? 1.35 : isP2 ? 1.5 : 1.65;
        boss.actionTimer = boss.actionDuration;
        launchFrostGaleWave(host, isP2);
      } else if (nextAct === 'spiral_barrage') {
        boss.actionDuration = isP3 ? 2.2 : isP2 ? 2.0 : 1.85;
        boss.actionTimer = boss.actionDuration;
        fireClockworkSpiralBurst(host, isP3 ? 16 : isP2 ? 14 : 11, boss.clockAngle, isP3 ? 285 : isP2 ? 255 : 225, isP3);
        addPopup(host, 640, 165, isP3 ? '终焉逆旋 · 双核星环弹幕！' : '时序逆转 · 碎星冰环弹幕！', '#72efdd', 1.14);
      } else if (nextAct === 'meteor_slam') {
        boss.actionDuration = 1.3;
        boss.actionTimer = boss.actionDuration;
        spawnGlacialMeteorVolley(host, isP3 ? 6 : isP2 ? 5 : 4);
        if (isP2) spawnCrossArenaFissures(host, host.player);
      } else if (nextAct === 'hand_slam') {
        boss.actionDuration = 3.4;
        boss.actionTimer = boss.actionDuration;
        boss.handSlamFollowUp = isP2 ? 1 : 0;
        const side: 'left' | 'right' = boss.patternIndex % 2 === 0 ? 'left' : 'right';
        let tx = Math.max(280, Math.min(1000, host.player.x));
        let ty = Math.max(280, Math.min(460, host.player.y));
        if (dist({ x: tx, y: ty }, host.herPos) < 95) {
          tx = tx < 640 ? 485 : 795;
        }
        boss.embeddedHand = {
          side,
          x: tx,
          y: ty,
          radius: 52,
          telegraphTimer: isP3 ? 0.85 : 0.96,
          maxTelegraph: isP3 ? 0.85 : 0.96,
          embeddedTimer: isP2 ? 1.5 : 2.55,
          maxEmbedded: isP2 ? 1.5 : 2.55,
          hp: isP3 ? 340 : isP2 ? 280 : 220,
          maxHp: isP3 ? 340 : isP2 ? 280 : 220,
          shattered: false,
          hitFlash: 0,
        };
        sound.playFrostShrinkTick();
        addPopup(host, tx, ty - 44, isP2 ? '双拳连环砸落 · 躲开后碎拳破甲！' : '巨拳砸落 · 趁嵌冰痛击破甲！', '#ffd166', 1.2);
      } else if (nextAct === 'shock_ring') {
        boss.actionDuration = isP2 ? 1.6 : 1.15;
        boss.actionTimer = boss.actionDuration;
        spawnColossusShockRing(host, isP2);
      } else if (nextAct === 'beam_charge') {
        boss.actionDuration = isP3 ? 1.25 : 1.32;
        boss.actionTimer = boss.actionDuration;
        const leftToRight = boss.patternIndex % 2 === 0;
        const startA = leftToRight ? Math.PI * 0.18 : Math.PI * 0.82;
        const endA = leftToRight ? Math.PI * 0.82 : Math.PI * 0.18;
        boss.beam = {
          originX: 640,
          originY: 202,
          angle: startA,
          startAngle: startA,
          endAngle: endA,
          chargeTimer: boss.actionDuration,
          maxCharge: boss.actionDuration,
          sweepTimer: isP3 ? 1.85 : 1.65,
          maxSweep: isP3 ? 1.85 : 1.65,
          width: 34,
          hitCooldown: 0,
        };
        if (isP3) {
          // 三阶段解锁：双向对夹零度双射线！
          boss.secondaryBeam = {
            originX: 640,
            originY: 202,
            angle: endA,
            startAngle: endA,
            endAngle: startA,
            chargeTimer: boss.actionDuration,
            maxCharge: boss.actionDuration,
            sweepTimer: 1.85,
            maxSweep: 1.85,
            width: 30,
            hitCooldown: 0,
          };
        } else {
          boss.secondaryBeam = null;
        }
        sound.playBossLaserCharge();
        addPopup(
          host,
          640,
          175,
          isP3 ? '双向零度极寒双射线蓄力 · 轻跃穿束！' : '零度极寒射线蓄力 · 准备穿束闪避！',
          '#ff758f',
          1.26
        );
      }
    }
  } else if (boss.action === 'spiral_barrage') {
    const midPoint = boss.actionDuration * 0.48;
    if (prevTimer > midPoint && boss.actionTimer <= midPoint) {
      fireClockworkSpiralBurst(host, isP3 ? 16 : isP2 ? 14 : 11, -boss.clockAngle + 0.28, isP3 ? 305 : isP2 ? 275 : 240, isP3);
    }
    if (boss.actionTimer <= 0) {
      boss.action = 'idle';
      boss.actionDuration = idleRecovery;
      boss.actionTimer = idleRecovery;
    }
  } else if (boss.action === 'shock_ring') {
    const secondWave = boss.actionDuration * 0.45;
    if (isP2 && prevTimer > secondWave && boss.actionTimer <= secondWave) {
      spawnColossusShockRing(host, true);
    }
    if (boss.actionTimer <= 0) {
      boss.action = 'idle';
      boss.actionDuration = idleRecovery;
      boss.actionTimer = idleRecovery;
    }
  } else if (boss.action === 'beam_charge' && boss.beam) {
    boss.beam.chargeTimer = Math.max(0, boss.beam.chargeTimer - dt);
    if (boss.secondaryBeam) {
      boss.secondaryBeam.chargeTimer = Math.max(0, boss.secondaryBeam.chargeTimer - dt);
    }
    if (Math.random() < 0.65) {
      const a = Math.random() * Math.PI * 2;
      spawnStyledParticles(host.particles, CAPS.PARTICLES, 640 + Math.cos(a) * 58, 122 + Math.sin(a) * 58, {
        color: isP3 ? '#ffd166' : '#72efdd',
        count: 1,
        speed: 95,
        size: 4.5,
        shape: 'spark',
        dirAngle: a + Math.PI,
        spread: 0.3,
      });
    }
    if (boss.beam.chargeTimer <= 0) {
      boss.action = 'beam_sweep';
      boss.actionDuration = boss.beam.maxSweep;
      boss.actionTimer = boss.beam.maxSweep;
      sound.playBossLaserSweep();
      host.shakeMag = Math.max(host.shakeMag, 8.5);
    }
  } else if (boss.action === 'beam_sweep' && boss.beam) {
    const updateSingleBeam = (bm: NonNullable<FinaleBossState['beam']>) => {
      bm.sweepTimer = Math.max(0, bm.sweepTimer - dt);
      if (bm.hitCooldown > 0) bm.hitCooldown = Math.max(0, bm.hitCooldown - dt);
      const sweepProgress = 1 - bm.sweepTimer / Math.max(0.05, bm.maxSweep);
      const eased =
        sweepProgress < 0.5
          ? 2 * sweepProgress * sweepProgress
          : 1 - Math.pow(-2 * sweepProgress + 2, 2) / 2;
      bm.angle = bm.startAngle + (bm.endAngle - bm.startAngle) * eased;

      const endPt = {
        x: bm.originX + Math.cos(bm.angle) * 880,
        y: bm.originY + Math.sin(bm.angle) * 880,
      };
      if (
        bm.hitCooldown <= 0 &&
        host.invulnTimer <= 0 &&
        !host.isInvincibleDashing &&
        distToSegment(host.player, { x: bm.originX, y: bm.originY }, endPt) < bm.width * 0.62
      ) {
        bm.hitCooldown = 0.65;
        host.damagePlayerHeart();
      }
    };
    updateSingleBeam(boss.beam);
    if (boss.secondaryBeam) updateSingleBeam(boss.secondaryBeam);

    if (boss.beam.sweepTimer <= 0) {
      boss.beam = null;
      boss.secondaryBeam = null;
      boss.action = 'idle';
      boss.actionDuration = idleRecovery;
      boss.actionTimer = idleRecovery;
    }
  } else if (boss.action !== 'staggered' && boss.actionTimer <= 0) {
    boss.action = 'idle';
    boss.actionDuration = idleRecovery;
    boss.actionTimer = idleRecovery;
  }

  // 3.5 更新【巨拳砸地嵌冰破绽】状态机（二/三阶段首拳砸落后紧跟另一只巨拳连砸嵌冰！）
  if (boss.embeddedHand) {
    const eh = boss.embeddedHand;
    if (eh.hitFlash > 0) eh.hitFlash = Math.max(0, eh.hitFlash - dt);
    if (eh.telegraphTimer > 0) {
      eh.telegraphTimer = Math.max(0, eh.telegraphTimer - dt);
      if (eh.telegraphTimer <= 0) {
        sound.playFireBurst();
        host.shakeMag = Math.max(host.shakeMag, 9.5);
        pushShockwave(host, {
          x: eh.x,
          y: eh.y,
          radius: 16,
          maxRadius: eh.radius + 48,
          color: '#90e0ef',
          life: 0.4,
          maxLife: 0.4,
        });
        spawnStyledParticles(host.particles, CAPS.PARTICLES, eh.x, eh.y, {
          color: '#caf0f8',
          coreColor: '#ffffff',
          count: 16,
          speed: 230,
          size: 6,
          shape: 'shard',
        });
        if (
          host.invulnTimer <= 0 &&
          !host.isInvincibleDashing &&
          dist(host.player, eh) < eh.radius + 12
        ) {
          host.damagePlayerHeart();
        }
        addPopup(host, eh.x, eh.y - 38, '巨拳嵌冰暴露 · 快轰碎它破甲！', '#ffd166', 1.18);
      }
    } else if (!eh.shattered && eh.embeddedTimer > 0) {
      eh.embeddedTimer = Math.max(0, eh.embeddedTimer - dt);
      if (eh.embeddedTimer <= 0) {
        if (boss.handSlamFollowUp > 0) {
          boss.handSlamFollowUp--;
          const nextSide: 'left' | 'right' = eh.side === 'left' ? 'right' : 'left';
          let tx = Math.max(280, Math.min(1000, host.player.x));
          let ty = Math.max(280, Math.min(460, host.player.y));
          if (dist({ x: tx, y: ty }, host.herPos) < 95) tx = tx < 640 ? 485 : 795;
          boss.embeddedHand = {
            side: nextSide,
            x: tx,
            y: ty,
            radius: 52,
            telegraphTimer: 0.85,
            maxTelegraph: 0.85,
            embeddedTimer: 2.35,
            maxEmbedded: 2.35,
            hp: isP3 ? 320 : 260,
            maxHp: isP3 ? 320 : 260,
            shattered: false,
            hitFlash: 0,
          };
          boss.actionTimer = Math.max(boss.actionTimer, 3.2);
          sound.playFrostShrinkTick();
        } else {
          boss.embeddedHand = null;
        }
      }
    } else {
      boss.embeddedHand = null;
    }
  }

  // 3.6 更新二/三阶段十字寒渊冰裂封场
  const nextFissures = [];
  for (const cf of boss.crossFissures) {
    if (!cf.erupted) {
      cf.timer -= dt;
      if (cf.timer <= 0) {
        cf.erupted = true;
        sound.playSnapBreak(false);
        host.shakeMag = Math.max(host.shakeMag, 6.5);
        const hitLine = cf.horizontal
          ? Math.abs(host.player.y - cf.y) < cf.halfWidth && Math.abs(host.player.x - cf.x) < cf.halfSpan
          : Math.abs(host.player.x - cf.x) < cf.halfWidth && Math.abs(host.player.y - cf.y) < cf.halfSpan;
        if (!cf.hitPlayer && hitLine && host.invulnTimer <= 0 && !host.isInvincibleDashing) {
          cf.hitPlayer = true;
          host.damagePlayerHeart();
        }
      }
      nextFissures.push(cf);
    } else {
      cf.afterglow -= dt;
      if (cf.afterglow > 0) nextFissures.push(cf);
    }
  }
  boss.crossFissures = nextFissures;

  // 3. 独立左右悬浮冰钢巨拳目标位插值（丝滑关节运动感！）
  const prog = boss.actionDuration > 0 ? 1 - Math.max(0, boss.actionTimer / boss.actionDuration) : 0;
  let targetLX = 518;
  let targetLY = 212;
  let targetRX = 762;
  let targetRY = 212;
  if (boss.action === 'frost_gale') {
    const thrust = Math.sin(Math.min(1, prog * 1.4) * Math.PI);
    targetLX = 542 - thrust * 24;
    targetLY = 216 + thrust * 42;
    targetRX = 738 + thrust * 24;
    targetRY = 216 + thrust * 42;
  } else if (boss.action === 'spiral_barrage') {
    targetLX = 474;
    targetLY = 196 + Math.sin(boss.clockAngle * 2.5) * 20;
    targetRX = 806;
    targetRY = 196 - Math.sin(boss.clockAngle * 2.5) * 20;
  } else if (boss.action === 'meteor_slam' || boss.action === 'shock_ring') {
    const raise = prog < 0.28 ? -44 : 40;
    targetLX = 508;
    targetLY = 204 + raise;
    targetRX = 772;
    targetRY = 204 + raise;
  } else if (boss.action === 'beam_charge' || boss.action === 'beam_sweep') {
    targetLX = 596;
    targetLY = 224;
    targetRX = 684;
    targetRY = 224;
  } else if (boss.action === 'hand_slam' && boss.embeddedHand) {
    const eh = boss.embeddedHand;
    const hoverOffset = eh.telegraphTimer > 0 ? -90 * (eh.telegraphTimer / Math.max(0.1, eh.maxTelegraph)) - 20 : 0;
    if (eh.side === 'left') {
      targetLX = eh.x;
      targetLY = eh.y + hoverOffset;
    } else {
      targetRX = eh.x;
      targetRY = eh.y + hoverOffset;
    }
  } else if (boss.action === 'staggered') {
    targetLX = 502;
    targetLY = 248;
    targetRX = 778;
    targetRY = 248;
  }
  const handLerp = Math.min(1, dt * 8.5);
  boss.leftHandX += (targetLX - boss.leftHandX) * handLerp;
  boss.leftHandY += (targetLY - boss.leftHandY) * handLerp;
  boss.rightHandX += (targetRX - boss.rightHandX) * handLerp;
  boss.rightHandY += (targetRY - boss.rightHandY) * handLerp;

  // 4. 更新落冰雨预警 → 砸落爆破 + 生成可反砸陨冰掩体！
  const nextWarns = [];
  for (const mw of boss.meteorWarns) {
    mw.timer -= dt;
    if (mw.timer <= 0) {
      sound.playSnapBreak(false);
      host.shakeMag = Math.max(host.shakeMag, 6);
      pushShockwave(host, {
        x: mw.x,
        y: mw.y,
        radius: 14,
        maxRadius: mw.radius + 24,
        color: '#90e0ef',
        life: 0.38,
        maxLife: 0.38,
      });
      spawnStyledParticles(host.particles, CAPS.PARTICLES, mw.x, mw.y, {
        color: '#caf0f8',
        coreColor: '#ffffff',
        count: 14,
        speed: 220,
        size: 6,
        shape: 'shard',
      });
      if (
        host.invulnTimer <= 0 &&
        !host.isInvincibleDashing &&
        dist(host.player, mw) < mw.radius - 2
      ) {
        host.damagePlayerHeart();
      }
      // 在上半场落冰会凝结成可挡寒潮/反砸 Boss 的陨冰块！
      if (host.hazards && host.hazards.meteorBlocks.length < 3 && mw.y < 410) {
        host.hazards.meteorBlocks.push({
          id: host.nextEntityId++,
          x: mw.x,
          y: mw.y,
          radius: 26,
          life: 7.5,
          maxLife: 7.5,
          hp: 1,
        });
      }
    } else {
      nextWarns.push(mw);
    }
  }
  boss.meteorWarns = nextWarns;

  // 5. 更新双拳震地扩散霜环（轻跃/滑闪无敌帧可帅气穿环！）
  const nextRings = [];
  for (const ring of boss.shockRings) {
    ring.radius += ring.speed * dt;
    if (
      !ring.hitPlayer &&
      host.invulnTimer <= 0 &&
      !host.isInvincibleDashing
    ) {
      const dp = dist(host.player, { x: ring.x, y: ring.y });
      if (Math.abs(dp - ring.radius) < ring.thickness * 0.72) {
        ring.hitPlayer = true;
        host.damagePlayerHeart();
      }
    }
    if (ring.radius < ring.maxRadius) nextRings.push(ring);
  }
  boss.shockRings = nextRings;

  // 6. 更新极寒风暴扇（替她挡风充能 + 漏防失温真实惩罚）
  const remaining: BossFrostWave[] = [];
  for (const w of host.bossFrostWaves) {
    w.life -= dt;
    const p = 1 - Math.max(0, w.life / w.maxLife);
    w.radius = 36 + p * (w.maxRadius - 36);

    if (!w.blockedByPlayer) {
      const dp = dist(host.player, { x: w.x, y: w.y });
      if (Math.abs(dp - w.radius) < 46 && host.player.y < host.herPos.y + 18) {
        const pang = Math.atan2(host.player.y - w.y, host.player.x - w.x);
        const diff = normalizeAngleDiff(pang, w.angle);
        if (Math.abs(diff) <= w.spread * 0.68) {
          w.blockedByPlayer = true;
          w.life = Math.min(w.life, 0.16);
          host.shakeMag = Math.max(host.shakeMag, 7);
          host.triggerImpactFlash?.('#ffd166', 0.16);
          sound.playChargeImpact();
          spawnStyledParticles(host.particles, CAPS.PARTICLES, host.player.x, host.player.y, {
            color: '#ffd166',
            coreColor: '#ffffff',
            count: 18,
            speed: 240,
            size: 5.5,
            shape: 'spark',
          });
          if (host.impactLines) {
            spawnImpactLines(host.impactLines, host.player.x, host.player.y, '#ffd166', 10, 22, 68);
          }
          if (host.hazards) {
            host.hazards.overchargeWarmTimer = 9.0;
          }
          addPopup(
            host,
            host.player.x,
            host.player.y - 30,
            '机身硬扛寒潮 · 暖能过载！',
            '#ffd166',
            1.2,
            '快滑过星辰透镜点亮聚焦反击！'
          );
          host.pushSystemLog(
            '[WARN] 外壳遭受 -180℃ 暴雪直击 · 系统建议立即回避',
            '> 指令覆写：拒绝回避。她在身后——暖能已充入星盘电路！',
            'override'
          );
          unlockLoveSeal(host, 'ni');
          if (host.finaleHerDreamCd <= 0) {
            host.finaleHerDreamCd = 4.5;
            pushSpeechBubble(host, {
              anchorKind: 'her',
              speaker: '沉睡的她',
              text: '……好暖……是谁挡在我前面？是红围巾的味道……',
              accentColor: '#ffd166',
              tone: 'love',
              duration: 3.1,
              priority: 4,
            });
          }
          host.herWarmth = Math.min(100, host.herWarmth + 10);
          continue;
        }
      }

      if (host.hazards) {
        const shieldMeteor = host.hazards.meteorBlocks.find((mb) => {
          if (mb.life <= 0) return false;
          const dm = dist(mb, { x: w.x, y: w.y });
          if (Math.abs(dm - w.radius) >= 34) return false;
          const mang = Math.atan2(mb.y - w.y, mb.x - w.x);
          const mdiff = normalizeAngleDiff(mang, w.angle);
          return Math.abs(mdiff) <= w.spread * 0.65;
        });
        if (shieldMeteor) {
          w.blockedByPlayer = true;
          w.life = Math.min(w.life, 0.14);
          shieldMeteor.life = 0;
          spawnStyledParticles(host.particles, CAPS.PARTICLES, shieldMeteor.x, shieldMeteor.y, {
            color: '#caf0f8',
            count: 14,
            speed: 200,
            size: 5.5,
            shape: 'shard',
          });
          addPopup(host, shieldMeteor.x, shieldMeteor.y - 24, '陨冰挡下寒潮！', '#72efdd', 1.06);
          continue;
        }
      }

      const dHer = dist(host.herPos, { x: w.x, y: w.y });
      if (w.radius >= dHer - 16) {
        w.blockedByPlayer = true;
        host.herWarmth = Math.max(0, host.herWarmth - (isP2 ? 22 : 18));
        spawnStyledParticles(host.particles, CAPS.PARTICLES, host.herPos.x, host.herPos.y, {
          color: '#90e0ef',
          count: 16,
          speed: 190,
          size: 5.5,
          shape: 'shard',
        });
        addPopup(host, host.herPos.x, host.herPos.y - 34, '寒潮吹中了她！体温骤降！', '#ff758f', 1.15);
        if (host.finaleHerDreamCd <= 0) {
          host.finaleHerDreamCd = 4.0;
          pushSpeechBubble(host, {
            anchorKind: 'her',
            speaker: '沉睡的她',
            text: '……好冷……星盘快冻住了……',
            accentColor: '#90e0ef',
            tone: 'cold',
            duration: 2.6,
            priority: 2,
          });
        }
        if (host.herWarmth <= 0) {
          host.herWarmth = 34;
          host.shakeMag = Math.max(host.shakeMag, 10);
          host.triggerImpactFlash?.('#90e0ef', 0.22);
          addPopup(host, host.herPos.x, host.herPos.y - 54, '她快被冻僵了！极寒反噬！', '#ff4d6d', 1.3);
          host.pushSystemLog(
            '[CRITICAL] 目标体温跌破临界 · 核心应急透支供暖！',
            '> 强行抽出 1 格心灯热能替她暖身——快迎风挡下下一波寒潮！',
            'warn'
          );
          if (host.invulnTimer <= 0) {
            host.damagePlayerHeart();
          }
        }
      }
    }

    if (w.life > 0) remaining.push(w);
  }
  host.bossFrostWaves = remaining;
}

/**
 * 进入终局第 2 幕：永冬圣像崩解 → 极寒冻短红围巾 → 沉重绕她走完最后一圈 → 亲手长按 1.5s 卸载胸口 <3 核心！
 */
export function enterFinalePhase2Director(host: FinaleHost): void {
  const prevWeapon = host.weapon;
  host.finaleShrinkFromLen = Math.max(425, host.getMaxScarfLength());
  host.finaleShrinkElapsed = 0;
  host.finaleFrostTickAccum = 0;
  host.finaleUninstallHold = 0;
  host.finaleUninstallThoughtStage = 0;
  host.finaleSilenceTimer = 0;
  host.finaleSilenceStage = 0;
  host.herAwakenStep = 0;
  host.finaleHeartDimTimer = 0;
  host.finaleBossCollapseTimer = 1.85;
  host.finaleBossShards = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.random() * 0.25;
    const spd = 115 + Math.random() * 240;
    const kind: FinaleBossShard['kind'] =
      i % 4 === 0 ? 'gear' : i % 5 === 0 ? 'hand_chunk' : 'crystal';
    host.finaleBossShards.push({
      x: 640 + Math.cos(a) * (18 + Math.random() * 34),
      y: 198 + Math.sin(a) * (12 + Math.random() * 26),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 45,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 9,
      size: kind === 'gear' ? 11 + Math.random() * 6 : kind === 'hand_chunk' ? 10 : 6 + Math.random() * 6,
      kind,
      color: kind === 'gear' ? '#ffd166' : kind === 'hand_chunk' ? '#d99a52' : '#90e0ef',
      life: 1.45 + Math.random() * 0.7,
      maxLife: 2.15,
    });
  }

  host.finaleP2Sub = 'shrinking';
  host.phase = 'finale_p2_knot';
  host.bossFrostWaves = [];
  host.finaleBoss.beam = null;
  host.finaleBoss.secondaryBeam = null;
  host.finaleBoss.embeddedHand = null;
  host.finaleBoss.meteorWarns = [];
  host.finaleBoss.shockRings = [];
  host.finaleBoss.crossFissures = [];
  host.enemies = [];
  host.enemyProjectiles = [];
  host.spawnTelegraphs = [];
  host.popups = [];
  host.iceSilkWalls = [];
  host.tetheredNeedles = [];
  host.cancelDashCharge();
  host.trail = [getPlayerSpoolAnchor(host.player, host.playerVel)];

  unlockLoveSeal(host, 'ni');
  sound.playBossEnrage();
  sound.playArmorShatter();
  host.shakeMag = Math.max(host.shakeMag, 12);
  host.triggerImpactFlash?.('#caf0f8', 0.26);
  pushShockwave(host, {
    x: 640,
    y: 198,
    radius: 24,
    maxRadius: 520,
    color: '#ffd166',
    life: 0.72,
    maxLife: 0.72,
  });
  spawnStyledParticles(host.particles, CAPS.PARTICLES, 640, 198, {
    color: '#ffd166',
    coreColor: '#ffffff',
    count: 26,
    speed: 310,
    size: 7,
    shape: 'shard',
  });

  const unwrapNote =
    prevWeapon === 'taut_fist'
      ? '圣像崩碎了……你解开缠在双臂上的最后一段红毛线，只够围住她。'
      : prevWeapon === 'shuttle_needle'
      ? '圣像崩碎了……你收起所有织针，抽出最后一段红毛线，只够围住她。'
      : '圣像崩碎了……余寒正把红围巾冻短到 275px，只够围住她一人。';

  host.pushSystemLog(
    '[永冬圣像崩解 · 最终寒潮] 核心能源 12% · 无法同时保全双目标',
    `> ${unwrapNote}`,
    'warn'
  );
  addPopup(
    host,
    640,
    185,
    '★ 永冬圣像碎裂 · 最终寒潮降临',
    '#ffd166',
    1.34,
    '红围巾冻短至 275px —— 贴着沉睡的她绕完最后这一圈'
  );
  pushSpeechBubble(host, {
    anchorKind: 'player',
    speaker: 'UNIT-143',
    text:
      prevWeapon === 'loop_scarf'
        ? '围巾越来越短了……只够把她一个人围进暖环里。'
        : '我解下武器上最后的红线……只够把她一个人围进暖环里。',
    accentColor: '#ff5d8f',
    tone: 'love',
    duration: 4.2,
    priority: 4,
  });
  if (host.fieldCompanions.length > 0) {
    const c = host.fieldCompanions[0];
    c.hopTimer = 0.8;
    pushSpeechBubble(host, {
      anchorKind: 'companion',
      anchorId: c.companionId,
      speaker: COMPANION_MAP[c.companionId].name,
      text: '圣像碎了！可小铁皮的发条快冻停了——别硬撑啊！',
      accentColor: COMPANION_MAP[c.companionId].accentColor,
      tone: 'cold',
      duration: 3.6,
      priority: 3,
    });
  }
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
  host.finaleUninstallThoughtStage = 0;
  host.shakeMag = 0;
  pushPaintedZone(host, {
    id: host.nextEntityId++,
    polygon: closed.polygon,
    centroid: closed.centroid,
    createdAt: performance.now(),
    duration: 90,
    isFireZone: true,
    isFullColor: true,
    alpha: 0.78,
  });
  sound.playGraze();
  host.pushSystemLog(
    '[ERROR] 红线长度差 12px 无法打结 · 检测到唯一可用锚点：胸口核心 <3',
    '> 长按 [空格] 或 [鼠标左键] 1.5s，亲手摘下你的心灯扣上最后的死结。',
    'love'
  );
  pushSpeechBubble(host, {
    anchorKind: 'player',
    speaker: 'UNIT-143',
    text: '差一点就够打结了……只能摘下胸口的 <3 核心扣上。',
    accentColor: '#ff5d8f',
    tone: 'love',
    duration: 3.6,
    priority: 4,
  });
  host.onHudDirty?.();
}

/**
 * 每帧驱动 P2：圣像崩解碎片 → 缩线 → 等待并计量长按卸载核心（三段独白）→ 4.4s 三幕关机与她苏醒伸手！
 */
export function updateFinalePhase2Director(
  host: FinaleHost,
  rawDt: number,
  isHoldingConfirm: boolean
): void {
  const dt = Math.min(0.05, rawDt);

  // 更新永冬圣像崩解余波碎片
  if (host.finaleBossCollapseTimer > 0) {
    host.finaleBossCollapseTimer = Math.max(0, host.finaleBossCollapseTimer - dt);
  }
  if (host.finaleBossShards.length > 0) {
    const aliveShards: FinaleBossShard[] = [];
    for (const sh of host.finaleBossShards) {
      sh.life -= dt;
      if (sh.life <= 0) continue;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vx *= Math.exp(-1.5 * dt);
      sh.vy = sh.vy * Math.exp(-1.2 * dt) + 125 * dt;
      sh.rot += sh.vrot * dt;
      aliveShards.push(sh);
    }
    host.finaleBossShards = aliveShards;
  }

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
      if (host.finaleUninstallHold === 0) {
        sound.playMotif143('heartbeat');
      }
      host.finaleUninstallHold = Math.min(
        host.finaleUninstallRequired,
        host.finaleUninstallHold + dt
      );
      const ratio = host.finaleUninstallHold / Math.max(0.1, host.finaleUninstallRequired);
      host.shakeMag = 2.0 + ratio * 5.2;
      if (Math.random() < 0.42) {
        spawnParticles(host, host.player.x, host.player.y, '#ff5d8f', 2, 95, 3.8);
      }
      if (ratio >= 0.35 && host.finaleUninstallThoughtStage < 1) {
        host.finaleUninstallThoughtStage = 1;
        pushSpeechBubble(host, {
          anchorKind: 'player',
          speaker: 'UNIT-143',
          text: '她曾经把光、颜色和旋律都缝进了我的胸口……',
          accentColor: '#ffd166',
          tone: 'love',
          duration: 2.4,
          priority: 5,
        });
      } else if (ratio >= 0.72 && host.finaleUninstallThoughtStage < 2) {
        host.finaleUninstallThoughtStage = 2;
        pushSpeechBubble(host, {
          anchorKind: 'player',
          speaker: 'UNIT-143',
          text: '这一次，换我把最后的 <3 留给她。',
          accentColor: '#ff5d8f',
          tone: 'love',
          duration: 2.2,
          priority: 5,
        });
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
    host.finaleHeartDimTimer = Math.min(1.6, host.finaleHeartDimTimer + dt);
    host.finaleSilenceTimer += dt;

    // 阶段 1 (1.6s): 圈里的她苏醒睁眼，看见圈外冰封的小铁皮
    if (host.finaleSilenceTimer >= 1.6 && host.finaleSilenceStage < 1) {
      host.finaleSilenceStage = 1;
      sound.playReturnChime(1, 6);
      pushShockwave(host, {
        x: host.herPos.x,
        y: host.herPos.y,
        radius: 16,
        maxRadius: 210,
        color: '#ffd166',
        life: 0.65,
        maxLife: 0.65,
      });
      pushSpeechBubble(host, {
        anchorKind: 'her',
        speaker: '苏醒的她',
        text: '……143？……你把围巾和心灯全留给我了……笨蛋……',
        accentColor: '#ff8fa3',
        tone: 'love',
        duration: 2.8,
        priority: 5,
      });
      host.onHudDirty?.();
    }

    // 阶段 2 (3.0s): 她跨出暖环半步，拉起金红丝线向风雪里的旅人们呼唤借光
    if (host.finaleSilenceTimer >= 3.0 && host.finaleSilenceStage < 2) {
      host.finaleSilenceStage = 2;
      sound.playReturnChime(3, 6);
      pushSpeechBubble(host, {
        anchorKind: 'her',
        speaker: '苏醒的她',
        text: '大家——他一路借给你们的光，能借我一下吗？',
        accentColor: '#ffd166',
        tone: 'love',
        duration: 2.6,
        priority: 5,
      });
      host.onHudDirty?.();
    }

    if (host.finaleSilenceStage >= 2) {
      host.herAwakenStep = Math.min(1, host.herAwakenStep + dt * 1.15);
    }

    // 4.4s 留白充分演完三拍后自然进入第 3 幕（玩家 2.6s 后点击/按空格也可主动唤醒）
    if (host.finaleSilenceTimer >= 4.4) {
      beginFinalePhase3Return(host);
    }
  }
}

export function completeUninstallCoreShutdown(host: FinaleHost): void {
  host.finaleP2Sub = 'silence_shutdown';
  host.finaleSilenceStage = 0;
  host.herAwakenStep = 0;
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
    '> ……但我好像，终于读懂「我爱你」了。',
    'love'
  );
  pushSpeechBubble(host, {
    anchorKind: 'player',
    speaker: 'UNIT-143 · 休眠',
    text: '……核心归零。可我好像，读懂 <3 的意思了……',
    accentColor: '#caf0f8',
    tone: 'cold',
    duration: 2.8,
    priority: 5,
  });
  addPopup(host, host.player.x, host.player.y - 28, '已将 <3 核心扣进她的红结……', '#caf0f8', 1.18);
  host.onHudDirty?.();
}

/**
 * 开启终局第 3 幕：她苏醒握住红线 → 旅人逐一留场归还感官（0赠礼亦保底现身送光！）→ 12节点「我·爱·你」双向织心 → 破晓定格！
 */
export function beginFinalePhase3Return(host: FinaleHost): void {
  if (host.phase === 'finale_p3_heart') return;
  host.phase = 'finale_p3_heart';
  host.finaleP3Sub = 'returning_senses';
  host.heartSupernovaAnim = 0.01;
  host.finaleHeartWeaveStarted = false;
  host.finaleHeartWeaveProgress = 0;
  host.finaleDecodeTimer = 0;
  host.finaleDecodeChimePlayed = false;
  host.finaleLoveWordStage = 0;
  host.finaleWeaveSettleTimer = 0.65;
  host.finaleReturnComets = [];
  host.finaleGatheredWitnesses = [];
  host.finaleReturnSpeaker = null;
  host.enemies = [];
  host.enemyProjectiles = [];
  host.spawnTelegraphs = [];
  host.popups = [];

  const seen = new Set<KeepsakeId>();
  const queue: Array<{ keepsakeId: KeepsakeId | null; companionId: CompanionId | null }> = [];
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

  // 保底旅人归来：哪怕玩家一局 0 赠礼，也由同行的旅人（或至少 2 位风雪旅人）踏雪现身送出同行暖光，绝不 0.25s 空跳！
  if (queue.length === 0) {
    const fallbackIds: CompanionId[] =
      host.knots.length > 0
        ? host.knots.slice(0, 4).map((k) => k.companionId)
        : ['match_girl', 'painter'];
    for (const cid of fallbackIds) {
      queue.push({ keepsakeId: null, companionId: cid });
    }
  }

  host.finaleReturnQueue = queue;
  host.finaleReturnTotal = queue.length;
  host.finaleReturnDone = 0;
  host.finaleReturnTimer = 0.3;
  host.herWeavePos = { x: host.herPos.x, y: host.herPos.y };
  host.herTrail = [];
  host.finaleFlowersBrought = Math.max(0, host.driedFlowers);
  host.finaleSpringFlowers = buildFinaleSpringFlowers(host.finaleFlowersBrought);

  unlockLoveSeal(host, 'wo', true);
  unlockLoveSeal(host, 'ai', true);
  unlockLoveSeal(host, 'ni', true);
  sound.playMotif143('dawn');
  host.pushSystemLog(
    '[SIGNAL] 四面风雪传来微弱回声……大家带着你的光赶来山顶了！',
    '> 圈里的她牵住红线，一座座曾被你照亮的灯火正汇向冰雕。',
    'love'
  );
  host.onHudDirty?.();
}

export function buildFinaleSpringFlowers(broughtFlowers: number): FinaleSpringFlower[] {
  const total = Math.min(18, 4 + Math.max(0, broughtFlowers));
  const palette: Array<[string, string]> = [
    ['#ffd166', '#ff8fa3'],
    ['#fff3b0', '#ff6b6b'],
    ['#ffd166', '#f78fb3'],
    ['#ffe5ec', '#ff9f1c'],
    ['#fff8e7', '#c77dff'],
  ];
  const out: FinaleSpringFlower[] = [];
  for (let i = 0; i < total; i++) {
    const ang = (i / total) * Math.PI * 2 + (i % 2) * 0.22;
    const rad = 128 + (i % 3) * 44;
    const [core, petal] = palette[i % palette.length];
    out.push({
      x: 640 + Math.cos(ang) * rad * 1.18,
      y: 365 + Math.sin(ang) * rad * 0.78,
      color: core,
      petalColor: petal,
      scale: 0.85 + (i % 3) * 0.22,
      delay: i * 0.08,
    });
  }
  return out;
}

export function buildStarlightHeartGuideNodes(): HeartGuideNode[] {
  // 12 颗左右对称星光心形节点（左 6 颗由你牵线滑行，右 6 颗由苏醒的她镜像呼应，杜绝 1 秒误触结束！）
  const poly = generateHeartPolygon(640, 355, 17.2);
  const nodes: HeartGuideNode[] = [];
  const targetCount = 12;
  for (let i = 0; i < targetCount; i++) {
    const idx = Math.floor((i / targetCount) * poly.length) % poly.length;
    nodes.push({ x: poly[idx].x, y: poly[idx].y, visited: false });
  }
  return nodes;
}

export function completePlayerHeartWeave(host: FinaleHost): void {
  if (host.finaleP3Sub === 'heart_decode') return;
  host.finaleP3Sub = 'heart_decode';
  host.finaleLoveWordStage = 3;
  host.finaleHeartWeaveStarted = true;
  host.finaleHeartWeaveProgress = 1;
  host.finaleDecodeTimer = 0;
  host.finaleDecodeChimePlayed = false;
  host.heartSupernovaAnim = 1.05;
  host.shakeMag = 8;
  host.trail = [];
  host.herTrail = [];

  const heartPoly = generateHeartPolygon(640, 355, 20.8);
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
    maxRadius: 680,
    color: '#ff5d8f',
    life: 0.85,
    maxLife: 0.85,
  });
  sound.playLoopSnap(
    Math.max(5, host.knots.length),
    true,
    host.knots.map((k) => k.companionId)
  );
  sound.playMotif143('dawn');
  spawnParticles(host, 640, 355, '#ff5d8f', 64, 340, 7.2);
  spawnParticles(host, 640, 420, '#ffd166', 36, 230, 5.8);
  pushSpeechBubble(host, {
    anchorKind: 'her',
    speaker: '她 · 与你相拥',
    text: '欢迎回来，143。我听见那三个字了。',
    accentColor: '#ff5d8f',
    tone: 'love',
    duration: 5.2,
    priority: 5,
  });
  host.pushSystemLog(
    '[DECODED] ERROR: < 3  ⟶  ♥  (UNIT-143 = 我 · 爱 · 你)',
    '> 原来你不是因为小于三才残缺；你是为了把爱分出去，才成为 <3。',
    'love'
  );
  host.onHudDirty?.();
}

/**
 * 玩家在 P3 点击或按空格时，可从容快进单个归还停顿或在高潮定格 3.4s 后手动翻开破晓手记
 */
export function nudgeFinalePhase3Advance(host: FinaleHost): boolean {
  if (host.phase !== 'finale_p3_heart') return false;
  if (host.finaleP3Sub === 'returning_senses' && host.finaleReturnTimer > 0.15 && host.finaleReturnTimer < 1.1) {
    host.finaleReturnTimer = 0.02;
    return true;
  }
  if (host.finaleP3Sub === 'heart_decode' && host.finaleDecodeTimer >= 3.4) {
    host.enterVictoryCurtain();
    return true;
  }
  return false;
}

export function updateFinalePhase3Director(host: FinaleHost, rawDt: number): void {
  const dt = Math.min(0.05, rawDt);

  for (const w of host.finaleGatheredWitnesses) {
    w.cheerPhase += dt * 6.5;
  }

  // 更新飞回彗星
  const activeComets: FinaleReturnComet[] = [];
  for (const c of host.finaleReturnComets) {
    c.progress = Math.min(1, c.progress + dt * 1.45);
    const ease = 1 - Math.pow(1 - c.progress, 2);
    c.x = c.startX + (host.player.x - c.startX) * ease;
    c.y = c.startY + (host.player.y - c.startY) * ease;
    if (Math.random() < 0.55) {
      spawnParticles(host, c.x, c.y, c.color, 1, 60, 3.5);
    }
    if (c.progress < 1) {
      activeComets.push(c);
    } else {
      spawnParticles(host, host.player.x, host.player.y, c.color, 14, 185, 5.2);
    }
  }
  host.finaleReturnComets = activeComets;

  if (host.finaleP3Sub === 'returning_senses') {
    host.finaleReturnTimer -= dt;
    if (host.finaleReturnQueue.length > 0 && host.finaleReturnTimer <= 0) {
      const next = host.finaleReturnQueue.shift()!;
      if (next.keepsakeId) {
        host.bodyKeepsakes.add(next.keepsakeId);
        host.syncAudioSense();
      } else {
        sound.setMuffled(false);
      }

      const ks = next.keepsakeId ? KEEPSAKE_MAP[next.keepsakeId] : null;
      const comp = next.companionId ? COMPANION_MAP[next.companionId] : null;
      const angle =
        (host.finaleReturnDone / Math.max(1, host.finaleReturnTotal)) * Math.PI * 1.65 -
        Math.PI * 0.82;
      const startX = 640 + Math.cos(angle) * 455;
      const startY = 355 + Math.sin(angle) * 230;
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

      if (next.companionId) {
        host.finaleGatheredWitnesses.push({
          companionId: next.companionId,
          keepsakeId: next.keepsakeId,
          x: startX,
          y: startY,
          color,
          cheerPhase: host.finaleReturnDone * 1.1,
          arrivedAt: performance.now(),
        });
      }

      const spokenLine = comp
        ? comp.finaleReturnLine
        : ks
        ? `“她缝进你胸口的${ks.name}，重新亮起来了。”`
        : '“风雪里的暖光，全都回到你身旁了。”';

      host.finaleReturnSpeaker = {
        name: comp
          ? ks
            ? `${comp.name} · 归还【${ks.name}】`
            : `${comp.name} · 携暖光归来`
          : ks
          ? `记忆归还 ·【${ks.name}】`
          : '风雪同行 · 暖光归流',
        line: spokenLine,
        color,
      };

      pushSpeechBubble(host, {
        anchorKind: 'point',
        x: startX,
        y: startY - 46,
        speaker: comp?.name ?? '山顶星辉',
        text: spokenLine.replace(/[“”]/g, ''),
        accentColor: color,
        tone: 'love',
        duration: 2.2,
        priority: 4,
      });

      pushShockwave(host, {
        x: host.player.x,
        y: host.player.y,
        radius: 22,
        maxRadius: 420,
        color,
        life: 0.56,
        maxLife: 0.56,
      });
      sound.playReturnChime(host.finaleReturnDone, Math.max(1, host.finaleReturnTotal));
      addPopup(
        host,
        host.player.x,
        host.player.y - 68 - (host.finaleReturnDone % 2) * 24,
        comp
          ? ks
            ? `${comp.name} 归还了【${ks.name}】`
            : `${comp.name} 送来同行暖光！`
          : ks
          ? `归还了【${ks.name}】`
          : '暖光归来！',
        '#ffd166',
        1.12
      );
      host.finaleReturnDone++;
      host.finaleReturnTimer = 1.4;
      host.onHudDirty?.();
    } else if (
      host.finaleReturnQueue.length === 0 &&
      host.finaleReturnComets.length === 0 &&
      host.finaleReturnTimer <= 0
    ) {
      // 全部感官恢复，融化冰雕，交还操作权：你滑左半颗心，她牵线沿右半颗心镜像奔向你，逐字点亮「我·爱·你」！
      host.playerFrozenStatue = false;
      host.hearts = host.maxHearts;
      sound.setMuffled(false);
      host.finaleP3Sub = 'player_weave_heart';
      host.finaleWeaveSettleTimer = 0.55;
      host.finaleLoveWordStage = 0;
      host.finaleHeartNodes = buildStarlightHeartGuideNodes();
      host.player = { x: 540, y: 292 };
      host.herWeavePos = { x: 740, y: 292 };
      host.herTrail = [{ ...host.herWeavePos }];
      host.trail = [getPlayerSpoolAnchor(host.player, host.playerVel)];
      host.finaleReturnSpeaker = {
        name: '山顶的她 · 与你各执红线一端',
        line: '“这一次不用把我单独留在圈里了——你沿左半颗星心滑行，我沿右半颗奔向你，一起把「我·爱·你」画完！”',
        color: '#ff5d8f',
      };
      pushSpeechBubble(host, {
        anchorKind: 'her',
        speaker: '苏醒的她',
        text: '伸手拉住红线！你滑左半心，我滑右半心，在心尖汇合！',
        accentColor: '#ff5d8f',
        tone: 'love',
        duration: 4.0,
        priority: 5,
      });
      spawnParticles(host, host.player.x, host.player.y, '#ffd166', 28, 220, 5.8);
      sound.playMotif143('dawn');
      host.onHudDirty?.();
    }
    return;
  }

  if (host.finaleP3Sub === 'player_weave_heart') {
    if (host.finaleWeaveSettleTimer > 0) {
      host.finaleWeaveSettleTimer = Math.max(0, host.finaleWeaveSettleTimer - dt);
    }

    // 双向镜像织心：她沿中轴 x = 640 镜像同步向你滑行并拉出另一半暖金红线！
    const targetHerX = Math.max(150, Math.min(1130, 1280 - host.player.x));
    const targetHerY = Math.max(135, Math.min(585, host.player.y));
    host.herWeavePos.x += (targetHerX - host.herWeavePos.x) * Math.min(1, dt * 11);
    host.herWeavePos.y += (targetHerY - host.herWeavePos.y) * Math.min(1, dt * 11);
    const lastHer = host.herTrail[host.herTrail.length - 1];
    if (!lastHer || dist(lastHer, host.herWeavePos) >= 7.5) {
      host.herTrail.push({ x: host.herWeavePos.x, y: host.herWeavePos.y });
      if (host.herTrail.length > 110) host.herTrail.shift();
    }

    // 你或镜像的她任意一人滑过星光节点即同步点亮，并渐进点亮「我」→「爱」→「你」！
    let visitedCount = 0;
    for (const n of host.finaleHeartNodes) {
      if (
        !n.visited &&
        (dist(host.player, n) < 58 || dist(host.herWeavePos, n) < 58)
      ) {
        n.visited = true;
        sound.playReturnChime(visitedCount, host.finaleHeartNodes.length);
        spawnParticles(host, n.x, n.y, '#ff5d8f', 12, 160, 4.8);
      }
      if (n.visited) visitedCount++;
    }
    host.finaleHeartWeaveProgress = visitedCount / Math.max(1, host.finaleHeartNodes.length);

    if (visitedCount >= 4 && host.finaleLoveWordStage < 1) {
      host.finaleLoveWordStage = 1;
      sound.playReturnChime(3, 8);
      addPopup(host, 495, 290, '「我」', '#ffd166', 1.48, '不再只是冰冷的编号');
    }
    if (visitedCount >= 8 && host.finaleLoveWordStage < 2) {
      host.finaleLoveWordStage = 2;
      sound.playReturnChime(5, 8);
      addPopup(host, 785, 290, '「爱」', '#ff8fa3', 1.48, '宁可残缺也要送出的暖意');
      pushSpeechBubble(host, {
        anchorKind: 'her',
        speaker: '苏醒的她',
        text: '往心尖滑过来，最后这一笔「你」我们一起画完！',
        accentColor: '#ffd166',
        tone: 'love',
        duration: 3.0,
        priority: 5,
      });
    }

    if (visitedCount >= Math.max(10, host.finaleHeartNodes.length - 2)) {
      completePlayerHeartWeave(host);
    }
    return;
  }

  if (host.finaleP3Sub === 'heart_decode') {
    host.finaleDecodeTimer += dt;
    // 在高潮定格期间，UNIT-143 与苏醒的她缓缓相拥靠拢在心中央，周围春花盛放、众旅人鼓掌欢呼！
    host.player.x += (614 - host.player.x) * Math.min(1, dt * 4.2);
    host.player.y += (426 - host.player.y) * Math.min(1, dt * 4.2);
    host.herWeavePos.x += (666 - host.herWeavePos.x) * Math.min(1, dt * 4.2);
    host.herWeavePos.y += (426 - host.herWeavePos.y) * Math.min(1, dt * 4.2);

    if (host.finaleDecodeTimer >= 1.45 && !host.finaleDecodeChimePlayed) {
      host.finaleDecodeChimePlayed = true;
      sound.playMotif143('dawn');
      spawnParticles(host, 640, 315, '#ff5d8f', 26, 220, 5.5);
    }

    // 充裕的 6.2 秒高潮定格（3.4s 后允许点击/空格提前步入全屏终章落幕），绝不再匆匆切走！
    if (host.finaleDecodeTimer >= 6.2) {
      host.enterVictoryCurtain();
    }
  }
}

export function checkPlayerHeartLoopClose(
  host: FinaleHost,
  closed: { polygon: Vec2[]; centroid: Vec2; area: number }
): boolean {
  if (host.phase !== 'finale_p3_heart' || host.finaleP3Sub !== 'player_weave_heart') return false;
  const visitedCount = host.finaleHeartNodes.filter((n) => n.visited).length;
  if (visitedCount >= 6 && pointInPolygon(host.herPos, closed.polygon) && closed.area > 20000) {
    completePlayerHeartWeave(host);
    return true;
  }
  return false;
}
