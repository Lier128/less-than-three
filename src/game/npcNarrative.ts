import { sound } from '../audio/soundEngine';
import { COMPANION_MAP } from '../data/roguelikeData';
import { dist } from '../math/loopGeometry';
import {
  BoundKnot,
  CompanionFieldActor,
  CompanionId,
  Enemy,
  GamePhase,
  LoveSealState,
  StagePortalState,
  SystemLogEntry,
  TrappedVillager,
  Vec2,
  WorldSpeechAnchorKind,
  WorldSpeechBubble,
} from '../types';

export interface NpcNarrativeHost {
  phase: GamePhase;
  wave: number;
  isFinale: boolean;
  player: Vec2;
  playerVel: Vec2;
  herPos: Vec2;
  herWeavePos: Vec2;
  herWarmth: number;
  knots: BoundKnot[];
  villagers: TrappedVillager[];
  enemies: Enemy[];
  stagePortal: StagePortalState;
  fieldCompanions: CompanionFieldActor[];
  speechBubbles: WorldSpeechBubble[];
  loveSeals: LoveSealState;
  companionBarkCd: number;
  nextEntityId: number;
  isVillagerEmbraced: (v: TrappedVillager) => boolean;
  pushSystemLog: (codeLine: string, overrideLine?: string, tone?: SystemLogEntry['tone']) => void;
  onHudDirty: (() => void) | null;
}

export interface CompanionDialoguePack {
  frozenCries: [string, string];
  embracedLine: string;
  procCheers: [string, string];
  worryLine: string;
  portalCheer: string;
  summitArrival: string;
  summitPhaseCheer: string;
}

export const COMPANION_DIALOGUES: Record<CompanionId, CompanionDialoguePack> = {
  painter: {
    frozenCries: ['画布冻硬了…好冷…', '指尖失去颜色了…'],
    embracedLine: '红围巾好暖…再绕一圈！',
    procCheers: ['春色泼满冰面！', '红线又开花了！'],
    worryLine: '小心，心灯在晃！',
    portalCheer: '前方暖门开了，篝火边见！',
    summitArrival: '那就是她吧，星光替你照亮！',
    summitPhaseCheer: '暖色已备好，冲破永冬！',
  },
  match_girl: {
    frozenCries: ['最后根火柴要灭了…', '好冷呀，有人吗…'],
    embracedLine: '火苗又跳起来啦！',
    procCheers: ['炉火点着啦！', '把暖意传出去！'],
    worryLine: '小铁皮小心心灯呀！',
    portalCheer: '传送门亮了，我去篝火边等你！',
    summitArrival: '你一路护着火，原来是为了暖醒她！',
    summitPhaseCheer: '火柴全点亮啦，加油！',
  },
  shiba: {
    frozenCries: ['呜呜…（瑟瑟发抖）', '汪…呜…'],
    embracedLine: '汪！（尾巴摇起来了！）',
    procCheers: ['汪汪！', '汪呜！'],
    worryLine: '呜呜！（焦急蹭腿）',
    portalCheer: '汪汪！（朝暖门欢快摇尾）',
    summitArrival: '汪！（对着星盘轻声守望）',
    summitPhaseCheer: '汪汪！！',
  },
  grandpa: {
    frozenCries: ['口琴冻僵咯…', '熬不到天亮咯…'],
    embracedLine: '哎哟暖和！快绕过来！',
    procCheers: ['听老头子吹段暖调！', '曲子不断就不冷！'],
    worryLine: '慢点滑，别崩断发条！',
    portalCheer: '门开咯，前头篝火边歇脚！',
    summitArrival: '山顶到啦，老头子替你压阵！',
    summitPhaseCheer: '撑住，乐章不能断拍！',
  },
  sculptor: {
    frozenCries: ['……指尖结霜了……', '……冰花要碎了……'],
    embracedLine: '……好烫的红线……谢谢你。',
    procCheers: ['霜花护住红线。', '寒风止步于此。'],
    worryLine: '……你受伤了。',
    portalCheer: '……门开了，离她更近了。',
    summitArrival: '……她睡得好安静，护住她。',
    summitPhaseCheer: '……冰甲快碎了。',
  },
  forester: {
    frozenCries: ['灯全灭了…别管我…', '雪封山了，快走吧…'],
    embracedLine: '你居然真回头绕我！',
    procCheers: ['尽管往前冲！', '没人能剪断你的红线！'],
    worryLine: '铁壳子别硬扛！',
    portalCheer: '干得漂亮，穿过暖门去见她！',
    summitArrival: '林里的灯都为你亮着！',
    summitPhaseCheer: '把那三个字亲口送过去！',
  },
  postman: {
    frozenCries: ['加急信不能误时辰…', '雪埋膝盖了…拉一把！'],
    embracedLine: '好暖的红围巾，拉我出去！',
    procCheers: ['风雪无阻，加急开路！', '冲穿这片暴雪！'],
    worryLine: '小心脚下，信还没送到！',
    portalCheer: '下一站更近山顶，走！',
    summitArrival: '「我爱你」这封信马上送达！',
    summitPhaseCheer: '顶住最后这阵暴雪！',
  },
  diviner: {
    frozenCries: ['星盘停摆了…', '寒雾遮住了 <3 星轨…'],
    embracedLine: '命运重新开始转动了！',
    procCheers: ['星辉回响！', '轨迹正画向 <3！'],
    worryLine: '星象示警，稳住心灯！',
    portalCheer: '星门亮了，她在山顶等你。',
    summitArrival: '「我·爱·你」将在此汇合！',
    summitPhaseCheer: '把黑夜撕开吧！',
  },
};

export const LOVE_SEAL_META: Record<
  keyof LoveSealState,
  { char: string; title: string; unlockLog: string; unlockSub: string }
> = {
  wo: {
    char: '我',
    title: '心印【我】',
    unlockLog: '[心印觉醒 · 我] 超越「三格热能仅够自保」的出厂指令',
    unlockSub: '> 我不再只是编号 143——我学会了在风雪里停下来拥抱他人。',
  },
  ai: {
    char: '爱',
    title: '心印【爱】',
    unlockLog: '[心印觉醒 · 爱] 宁可自身残缺，也要把光与暖分出去',
    unlockSub: '> 失去越多，红围巾越长。原来这就是「爱」的算法。',
  },
  ni: {
    char: '你',
    title: '心印【你】',
    unlockLog: '[心印觉醒 · 你] 穿越五夜风雪，终于站在山顶的她身前',
    unlockSub: '> 无论还剩几件零件——「我 · 爱 · 你」，我把春天带回来了。',
  },
};

export function createInitialLoveSeals(): LoveSealState {
  return { wo: false, ai: false, ni: false };
}

export function unlockLoveSeal(
  host: NpcNarrativeHost,
  key: keyof LoveSealState,
  silent = false
): boolean {
  if (host.loveSeals[key]) return false;
  host.loveSeals[key] = true;
  const meta = LOVE_SEAL_META[key];
  if (!silent) {
    sound.playReturnChime(key === 'wo' ? 2 : key === 'ai' ? 5 : 7, 8);
    host.pushSystemLog(meta.unlockLog, meta.unlockSub, 'love');
  }
  host.onHudDirty?.();
  return true;
}

export function pushSpeechBubble(
  host: NpcNarrativeHost,
  opts: {
    anchorKind: WorldSpeechAnchorKind;
    anchorId?: string | number;
    x?: number;
    y?: number;
    speaker?: string;
    text: string;
    accentColor?: string;
    tone?: WorldSpeechBubble['tone'];
    duration?: number;
    priority?: number;
  }
): void {
  const priority = opts.priority ?? 1;
  const duration = opts.duration ?? 2.8;

  // 同锚点气泡直接优雅替换，避免叠字打架
  const existingIdx = host.speechBubbles.findIndex(
    (b) => b.anchorKind === opts.anchorKind && b.anchorId === opts.anchorId
  );
  if (existingIdx >= 0) {
    if (host.speechBubbles[existingIdx].priority > priority && host.speechBubbles[existingIdx].life > 0.6) {
      return;
    }
    host.speechBubbles.splice(existingIdx, 1);
  }

  // Spec 022 画面减噪：常规战斗全场至多 1 条精致气泡（终局剧情演出允许最多 2 条），杜绝满屏气泡遮挡！
  const maxBubbles = host.isFinale ? 2 : 1;
  while (host.speechBubbles.length >= maxBubbles) {
    let dropIdx = 0;
    for (let i = 1; i < host.speechBubbles.length; i++) {
      if (
        host.speechBubbles[i].priority < host.speechBubbles[dropIdx].priority ||
        (host.speechBubbles[i].priority === host.speechBubbles[dropIdx].priority &&
          host.speechBubbles[i].life < host.speechBubbles[dropIdx].life)
      ) {
        dropIdx = i;
      }
    }
    if (host.speechBubbles[dropIdx].priority > priority) return;
    host.speechBubbles.splice(dropIdx, 1);
  }

  const pos = resolveBubbleAnchorPosition(host, opts.anchorKind, opts.anchorId, opts.x, opts.y);
  host.speechBubbles.push({
    id: host.nextEntityId++,
    anchorKind: opts.anchorKind,
    anchorId: opts.anchorId,
    x: pos.x,
    y: pos.y,
    speaker: opts.speaker,
    text: opts.text,
    accentColor: opts.accentColor ?? '#ffd166',
    tone: opts.tone ?? 'warm',
    life: duration,
    maxLife: duration,
    priority,
  });
}

function resolveBubbleAnchorPosition(
  host: NpcNarrativeHost,
  kind: WorldSpeechAnchorKind,
  anchorId?: string | number,
  fallbackX?: number,
  fallbackY?: number
): Vec2 {
  if (kind === 'player') return { x: host.player.x, y: host.player.y - 44 };
  if (kind === 'her') {
    const p = host.phase === 'finale_p3_heart' ? host.herWeavePos : host.herPos;
    return { x: p.x, y: p.y - 54 };
  }
  if (kind === 'companion' && typeof anchorId === 'string') {
    const actor = host.fieldCompanions.find((a) => a.companionId === anchorId);
    if (actor) return { x: actor.x, y: actor.y - 34 };
    const v = host.villagers.find((vi) => vi.companionId === anchorId && vi.saved);
    if (v) return { x: v.x, y: v.y - 44 };
  }
  if (kind === 'villager' && typeof anchorId === 'number') {
    const v = host.villagers.find((vi) => vi.id === anchorId);
    if (v) return { x: v.x, y: v.y - 46 };
  }
  if (kind === 'enemy' && typeof anchorId === 'number') {
    const e = host.enemies.find((en) => en.id === anchorId && en.hp > 0);
    if (e) return { x: e.x, y: e.y - e.radius - 28 };
  }
  return { x: fallbackX ?? 640, y: fallbackY ?? 300 };
}

/**
 * 同步场内随行旅人名单（与 world.knots 实时保持一致）
 */
export function syncFieldCompanions(host: NpcNarrativeHost): void {
  const activeIds = new Set(host.knots.map((k) => k.companionId));
  host.fieldCompanions = host.fieldCompanions.filter((a) => activeIds.has(a.companionId));

  for (let i = 0; i < host.knots.length; i++) {
    const cid = host.knots[i].companionId;
    if (host.fieldCompanions.some((a) => a.companionId === cid)) continue;
    const savedV = host.villagers.find((v) => v.companionId === cid && v.saved);
    const angle = -Math.PI * 0.7 + i * 0.65;
    const spawnX = savedV ? savedV.x : host.player.x + Math.cos(angle) * 76;
    const spawnY = savedV ? savedV.y : host.player.y + Math.sin(angle) * 68;
    host.fieldCompanions.push({
      companionId: cid,
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      facingX: 1,
      hopTimer: 0.75,
      animPhase: i * 1.4,
      mood: host.isFinale ? 'summit' : 'escort',
      emoteTimer: 1.2,
    });
  }
}

/**
 * 触发一次同行心火萤光共鸣轻闪（Spec 022：常规战斗不刷聊天气泡，仅让心火萤光轻盈闪耀响应！）
 */
export function triggerCompanionProcCheer(host: NpcNarrativeHost, companionId?: CompanionId): void {
  if (host.fieldCompanions.length === 0) return;
  const target = companionId
    ? host.fieldCompanions.find((a) => a.companionId === companionId)
    : host.fieldCompanions[Math.floor(Math.random() * host.fieldCompanions.length)];
  if (!target) return;

  target.hopTimer = Math.max(target.hopTimer, 0.72);
  target.emoteTimer = 1.1;
  target.mood = host.isFinale ? 'summit' : 'cheer';
}

/**
 * 主角掉心受击时，同行心火萤光急闪护主（不弹杂乱闲聊气泡，保留清晰战场视野）
 */
export function triggerCompanionWorryReaction(host: NpcNarrativeHost): void {
  if (host.fieldCompanions.length === 0) return;
  for (const actor of host.fieldCompanions) {
    actor.hopTimer = 0.65;
    actor.mood = 'worry';
    actor.emoteTimer = 1.25;
  }
}

/**
 * 清怪开启破晓传送门时，全体同行旅人涌向传送门两侧欢呼送行
 */
export function triggerPortalCompanionFarewell(host: NpcNarrativeHost): void {
  syncFieldCompanions(host);
  if (host.fieldCompanions.length === 0) return;
  for (const a of host.fieldCompanions) {
    a.mood = 'portal';
    a.hopTimer = 1.1;
    a.emoteTimer = 2.4;
  }
  const speaker = host.fieldCompanions[host.fieldCompanions.length - 1];
  const def = COMPANION_MAP[speaker.companionId];
  pushSpeechBubble(host, {
    anchorKind: 'companion',
    anchorId: speaker.companionId,
    speaker: def.name,
    text: COMPANION_DIALOGUES[speaker.companionId].portalCheer,
    accentColor: def.accentColor,
    tone: 'love',
    duration: 3.4,
    priority: 3,
  });
}

/**
 * 第 4 夜「镜影 · UNIT-143Ω」专属主题对白（把「我爱你」从对立面正面叩问出来！）
 */
export function triggerMirrorSelfDialogue(
  host: NpcNarrativeHost,
  boss: Enemy,
  stage: 'spawn' | 'enrage' | 'defeat',
  giftedCount: number
): void {
  let text = '';
  if (stage === 'spawn') {
    text =
      giftedCount > 0
        ? '自保协议完整。把零件白白分给陌生人，你已经是个残次品了。'
        : '你也舍不得交出胸口的零件吧？那就别假装读懂了「我爱你」。';
  } else if (stage === 'enrage') {
    text = '胸口越来越空还硬往山顶滑？算不出回报的事，毫无意义！';
  } else {
    text = '……原来把光分出去之后，红围巾真的会变长……替我去见她吧。';
  }
  pushSpeechBubble(host, {
    anchorKind: stage === 'defeat' ? 'point' : 'enemy',
    anchorId: stage === 'defeat' ? undefined : boss.id,
    x: boss.x,
    y: boss.y - 54,
    speaker: '镜影 · UNIT-143Ω',
    text,
    accentColor: '#72efdd',
    tone: 'mirror',
    duration: stage === 'defeat' ? 4.2 : 3.6,
    priority: 4,
  });
  if (stage === 'defeat') {
    host.pushSystemLog(
      '[UNIT-143Ω 停机] 同源校验改写：ERROR < 3 ≠ 残缺',
      '> 镜影散作星尘：“替我把那三个字，好好送到山顶吧。”',
      'love'
    );
    unlockLoveSeal(host, 'ai');
    pushSpeechBubble(host, {
      anchorKind: 'player',
      speaker: 'UNIT-143',
      text: '我记住了。往山顶走。',
      accentColor: '#ff5d8f',
      tone: 'love',
      duration: 2.8,
      priority: 3,
    });
  }
}

/**
 * 每帧驱动：活态 NPC 位置跟滑 / 传送门汇聚 / 天文台守望、受困旅人呼救与环抱反应、所有气泡锚点追踪
 */
export function updateNpcNarrative(host: NpcNarrativeHost, dt: number): void {
  if (host.companionBarkCd > 0) host.companionBarkCd = Math.max(0, host.companionBarkCd - dt);

  syncFieldCompanions(host);

  // 1. 驱动所有轻量「心火萤光」伴飞微光（Spec 022：告别大块小人排长队跟在机器人屁股后面！）
  const count = host.fieldCompanions.length;
  for (let i = 0; i < count; i++) {
    const a = host.fieldCompanions[i];
    if (a.hopTimer > 0) a.hopTimer = Math.max(0, a.hopTimer - dt);
    if (a.emoteTimer > 0) a.emoteTimer = Math.max(0, a.emoteTimer - dt);

    const knot = host.knots.find((k) => k.companionId === a.companionId);
    if (knot && knot.pulseTimer > 0.45 && a.hopTimer <= 0.05) {
      a.hopTimer = 0.65;
      a.emoteTimer = Math.max(a.emoteTimer, 1.0);
    }

    let tx = host.player.x;
    let ty = host.player.y;

    if (host.isFinale) {
      // 山顶天文台 P1/P2：心火萤光轻盈环绕沉睡的她形成星辉守护弧（不遮挡三镜与主战场）
      a.mood = 'summit';
      const orbAng = a.animPhase * 0.35 + (i / Math.max(1, count)) * Math.PI * 2;
      tx = host.herPos.x + Math.cos(orbAng) * 58;
      ty = host.herPos.y + Math.sin(orbAng) * 42;
    } else if (host.stagePortal.active) {
      // 破晓传送门已开：心火萤光轻快环绕传送门指引方向！
      a.mood = 'portal';
      const orbAng = a.animPhase * 0.55 + (i / Math.max(1, count)) * Math.PI * 2;
      tx = host.stagePortal.x + Math.cos(orbAng) * 54;
      ty = host.stagePortal.y + Math.sin(orbAng) * 46;
    } else {
      // 常规战斗：极轻量的 6px 心火萤光在主角肩侧外环 36~44px 温柔流转伴飞！
      if (a.mood === 'portal' || a.mood === 'summit') a.mood = 'escort';
      const orbitAng = a.animPhase * 0.48 + (i / Math.max(1, count)) * Math.PI * 2;
      const orbitR = 36 + (i % 2) * 8;
      tx = host.player.x + Math.cos(orbitAng) * orbitR;
      ty = host.player.y - 6 + Math.sin(orbitAng) * (orbitR * 0.68);
    }

    tx = Math.max(100, Math.min(1180, tx));
    ty = Math.max(106, Math.min(620, ty));

    const dx = tx - a.x;
    const dy = ty - a.y;
    const lerpSpeed = host.stagePortal.active || host.isFinale ? 5.2 : 9.5;
    const step = Math.min(1, dt * lerpSpeed);
    a.vx = dx * step;
    a.vy = dy * step;
    a.x += a.vx;
    a.y += a.vy;
    if (Math.abs(dx) > 2) a.facingX = dx >= 0 ? 1 : -1;
    a.animPhase += dt * (a.hopTimer > 0 ? 5.2 : 2.6);
  }

  // 2. 驱动受困冰晶旅人的呼救气泡与“被红围巾环抱回暖”惊喜反应！
  if (host.phase === 'playing') {
    for (const v of host.villagers) {
      if (v.saved || v.frozenLost) continue;
      const embraced = host.isVillagerEmbraced(v);
      const pack = COMPANION_DIALOGUES[v.companionId];
      const def = COMPANION_MAP[v.companionId];

      if (embraced && !v.wasEmbraced) {
        v.wasEmbraced = true;
        pushSpeechBubble(host, {
          anchorKind: 'villager',
          anchorId: v.id,
          speaker: def.name,
          text: pack.embracedLine,
          accentColor: '#ff8fa3',
          tone: 'love',
          duration: 2.3,
          priority: 3,
        });
      } else if (!embraced) {
        v.wasEmbraced = false;
        v.cryCd = (v.cryCd ?? 1.8) - dt;
        const nearPlayer = dist(host.player, v) < 255;
        if (v.cryCd <= 0 && (nearPlayer || v.warmth < 68)) {
          v.cryCd = 7.8 + Math.random() * 2.5;
          const line = v.warmth < 55 ? pack.frozenCries[1] : pack.frozenCries[0];
          pushSpeechBubble(host, {
            anchorKind: 'villager',
            anchorId: v.id,
            speaker: def.name,
            text: line,
            accentColor: def.accentColor,
            tone: 'cold',
            duration: 2.6,
            priority: 1,
          });
        }
      }
    }
  }

  // 3. 更新所有场内气泡生命周期并平滑吸附到各自活动锚点
  let write = 0;
  for (let i = 0; i < host.speechBubbles.length; i++) {
    const b = host.speechBubbles[i];
    b.life -= dt;
    if (b.life <= 0) continue;
    if (b.anchorKind !== 'point') {
      const target = resolveBubbleAnchorPosition(host, b.anchorKind, b.anchorId, b.x, b.y);
      b.x += (target.x - b.x) * Math.min(1, dt * 12);
      b.y += (target.y - b.y) * Math.min(1, dt * 12);
    }
    if (write !== i) host.speechBubbles[write] = b;
    write++;
  }
  if (write < host.speechBubbles.length) host.speechBubbles.length = write;
}
