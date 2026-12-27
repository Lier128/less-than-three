import {
  FinaleP2SubPhase,
  FinaleP3SubPhase,
  GamePhase,
  StageId,
  VictoryCurtainStage,
} from '../types';

export type MusicCueId =
  | 'title'
  | 'battle_early'
  | 'battle_late'
  | 'boss'
  | 'finale_boss'
  | 'campfire'
  | 'sacrifice'
  | 'dawn_reunion'
  | 'defeat'
  | 'silence';

export type PlayableMusicCueId = Exclude<MusicCueId, 'silence'>;

export interface MusicTrackMeta {
  id: PlayableMusicCueId;
  url: string;
  titleCn: string;
  moodTag: string;
  /** 曲目基准响度校准（平衡交响摇滚战斗轨与独奏钢琴/八音盒轨的 RMS 响度差） */
  baseGain: number;
  /** 是否为无缝循环剪辑版（启用首尾微静音自动修剪） */
  seamlessLoop: boolean;
  composer: string;
}

export const MUSIC_TRACK_META: Record<PlayableMusicCueId, MusicTrackMeta> = {
  title: {
    id: 'title',
    url: './assets/audio/bgm_title.mp3',
    titleCn: '苍白微暖 · 冬夜序曲',
    moodTag: '清冷冬夜',
    baseGain: 0.86,
    seamlessLoop: true,
    composer: 'PeriTune',
  },
  battle_early: {
    id: 'battle_early',
    url: './assets/audio/bgm_battle_early.mp3',
    titleCn: '雪夜疾锋 · 初战',
    moodTag: '紧促战斗',
    baseGain: 0.56,
    seamlessLoop: true,
    composer: 'PeriTune',
  },
  battle_late: {
    id: 'battle_late',
    url: './assets/audio/bgm_battle_late.mp3',
    titleCn: '寒雷绝夜 · 深冬急战',
    moodTag: '高危暴雪',
    baseGain: 0.6,
    seamlessLoop: true,
    composer: 'PeriTune',
  },
  boss: {
    id: 'boss',
    url: './assets/audio/bgm_boss.mp3',
    titleCn: '不屈孤锋 · 强敌死斗',
    moodTag: '高燃 Boss',
    baseGain: 0.58,
    seamlessLoop: true,
    composer: 'PeriTune',
  },
  finale_boss: {
    id: 'finale_boss',
    url: './assets/audio/bgm_finale_boss.mp3',
    titleCn: '永冬时钟圣像 · 终局圣战',
    moodTag: '终局史诗',
    baseGain: 0.64,
    seamlessLoop: true,
    composer: 'PeriTune',
  },
  campfire: {
    id: 'campfire',
    url: './assets/audio/bgm_campfire.mp3',
    titleCn: '围炉拾忆 · 暖意倾心',
    moodTag: '篝火温情',
    baseGain: 0.8,
    seamlessLoop: true,
    composer: 'PeriTune',
  },
  sacrifice: {
    id: 'sacrifice',
    url: './assets/audio/bgm_sacrifice.mp3',
    titleCn: '孤寂八音盒 · 割爱死结',
    moodTag: '悲伤牺牲',
    baseGain: 0.88,
    seamlessLoop: true,
    composer: 'PeriTune',
  },
  dawn_reunion: {
    id: 'dawn_reunion',
    url: './assets/audio/bgm_dawn_reunion.mp3',
    titleCn: '破晓重逢 · 我爱你',
    moodTag: '含泪温情',
    baseGain: 0.78,
    seamlessLoop: true,
    composer: 'PeriTune',
  },
  defeat: {
    id: 'defeat',
    url: './assets/audio/bgm_defeat.mp3',
    titleCn: '心灯暂熄 · 冬夜挽歌',
    moodTag: '静谧哀伤',
    baseGain: 0.84,
    seamlessLoop: true,
    composer: 'PeriTune',
  },
};

export interface MusicSceneSnapshot {
  phase: GamePhase;
  stageId: StageId;
  wave: number;
  quickJudgeMode: boolean;
  hasActiveMiniBoss: boolean;
  stagePortalActive: boolean;
  draftStep: 'augment' | 'campfire' | 'gift_ceremony' | 'skip_farewell';
  finaleBossPhase: 1 | 2 | 3;
  finaleP2Sub: FinaleP2SubPhase;
  finaleUninstallRatio: number;
  finaleP3Sub: FinaleP3SubPhase;
  victoryCurtainStage: VictoryCurtainStage;
  /** [3] 发条八音盒是否仍在身上（赠出后为 false，触发水底低通 + 1-4-3 心跳） */
  musicboxActive: boolean;
  playerHearts: number;
  maxHearts: number;
}

export interface ResolvedMusicState {
  cue: MusicCueId;
  crossfadeSec: number;
  gainScale: number;
  playbackRate: number;
  moodCutoffHz: number;
  senseMuffled: boolean;
  heartbeatActive: boolean;
  heartbeatGain: number;
  ambientWind: number;
  ambientFire: number;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

/**
 * 纯函数音乐导演：根据完整游戏状态，唯一决定当前应当播放的情绪曲目、
 * 淡入淡出时长、动态滤镜、语速张力、感官低通与 1-4-3 心跳氛围。
 */
export function resolveMusicCue(s: MusicSceneSnapshot): ResolvedMusicState {
  const base: ResolvedMusicState = {
    cue: 'title',
    crossfadeSec: 1.0,
    gainScale: 1.0,
    playbackRate: 1.0,
    moodCutoffHz: 20000,
    senseMuffled: false,
    heartbeatActive: false,
    heartbeatGain: 0,
    ambientWind: 0,
    ambientFire: 0,
  };

  if (s.phase === 'title') {
    return {
      ...base,
      cue: 'title',
      crossfadeSec: 1.2,
      gainScale: 0.94,
      ambientWind: 0.22,
    };
  }

  if (s.phase === 'dying') {
    return {
      ...base,
      cue: 'silence',
      crossfadeSec: 0.55,
      gainScale: 0,
      moodCutoffHz: 480,
      ambientWind: 0.16,
    };
  }

  if (s.phase === 'gameover') {
    return {
      ...base,
      cue: 'defeat',
      crossfadeSec: 1.6,
      gainScale: 0.94,
      ambientWind: 0.26,
    };
  }

  if (s.phase === 'victory') {
    return {
      ...base,
      cue: 'dawn_reunion',
      crossfadeSec: 1.4,
      gainScale: s.victoryCurtainStage === 'ended' ? 0.76 : 0.94,
      ambientWind: 0.04,
    };
  }

  if (s.phase === 'finale_p3_heart') {
    const gainScale =
      s.finaleP3Sub === 'heart_decode'
        ? 1.08
        : s.finaleP3Sub === 'player_weave_heart'
        ? 0.98
        : 0.86;
    return {
      ...base,
      cue: 'dawn_reunion',
      crossfadeSec: 1.5,
      gainScale,
      ambientWind: s.finaleP3Sub === 'returning_senses' ? 0.14 : 0.04,
    };
  }

  const senseMuffled = !s.musicboxActive;

  if (s.phase === 'finale_p2_knot') {
    if (s.finaleP2Sub === 'silence_shutdown') {
      return {
        ...base,
        cue: 'sacrifice',
        crossfadeSec: 1.0,
        gainScale: 0.34,
        moodCutoffHz: 460,
        senseMuffled,
        heartbeatActive: true,
        heartbeatGain: 0.9,
        ambientWind: 0.34,
      };
    }
    if (s.finaleP2Sub === 'await_uninstall_hold') {
      const r = clamp01(s.finaleUninstallRatio);
      const moodCutoffHz = Math.round(14500 * Math.pow(0.052, r));
      return {
        ...base,
        cue: 'sacrifice',
        crossfadeSec: 0.9,
        gainScale: 0.9 - r * 0.44,
        moodCutoffHz,
        senseMuffled,
        heartbeatActive: senseMuffled || r > 0.04,
        heartbeatGain: Math.max(senseMuffled ? 0.65 : 0, 0.45 + r * 0.55),
        ambientWind: 0.28 + r * 0.08,
      };
    }
    return {
      ...base,
      cue: 'sacrifice',
      crossfadeSec: 1.1,
      gainScale: 0.94,
      senseMuffled,
      heartbeatActive: senseMuffled,
      heartbeatGain: senseMuffled ? 0.68 : 0,
      ambientWind: 0.28,
    };
  }

  if (s.phase === 'finale_p1') {
    const phaseRate = s.finaleBossPhase === 3 ? 1.06 : s.finaleBossPhase === 2 ? 1.03 : 1.0;
    const gainScale = s.finaleBossPhase === 3 ? 1.06 : s.finaleBossPhase === 2 ? 1.02 : 0.96;
    return {
      ...base,
      cue: 'finale_boss',
      crossfadeSec: 0.65,
      gainScale,
      playbackRate: phaseRate,
      senseMuffled,
      heartbeatActive: senseMuffled,
      heartbeatGain: senseMuffled ? 0.7 : 0,
      ambientWind: 0.24,
    };
  }

  if (s.phase === 'draft') {
    const isCeremony = s.draftStep === 'gift_ceremony';
    const isFarewell = s.draftStep === 'skip_farewell';
    const isAugment = s.draftStep === 'augment';
    return {
      ...base,
      cue: 'campfire',
      crossfadeSec: 1.15,
      gainScale: isCeremony ? 0.46 : isFarewell ? 0.72 : isAugment ? 0.96 : 0.9,
      moodCutoffHz: isCeremony ? 2600 : 20000,
      senseMuffled,
      heartbeatActive: senseMuffled,
      heartbeatGain: senseMuffled ? 0.65 : 0,
      ambientWind: 0.08,
      ambientFire: isAugment ? 0.16 : 0.42,
    };
  }

  // phase === 'playing'
  if (s.stagePortalActive) {
    return {
      ...base,
      cue: 'campfire',
      crossfadeSec: 1.35,
      gainScale: 0.84,
      senseMuffled,
      heartbeatActive: senseMuffled,
      heartbeatGain: senseMuffled ? 0.65 : 0,
      ambientWind: 0.12,
      ambientFire: 0.14,
    };
  }

  if (s.hasActiveMiniBoss) {
    return {
      ...base,
      cue: 'boss',
      crossfadeSec: 0.52,
      gainScale: 1.0,
      senseMuffled,
      heartbeatActive: senseMuffled,
      heartbeatGain: senseMuffled ? 0.72 : 0,
      ambientWind: s.stageId === 'blizzard_ridge' ? 0.28 : 0.14,
    };
  }

  const isEarlyStage = s.stageId === 'village' || s.stageId === 'pine_forest';
  return {
    ...base,
    cue: isEarlyStage ? 'battle_early' : 'battle_late',
    crossfadeSec: 0.75,
    gainScale: isEarlyStage ? 0.96 : 1.0,
    senseMuffled,
    heartbeatActive: senseMuffled,
    heartbeatGain: senseMuffled ? 0.72 : 0,
    ambientWind:
      s.stageId === 'blizzard_ridge'
        ? 0.32
        : s.stageId === 'frozen_lake' || s.stageId === 'clocktower_bridge'
        ? 0.18
        : 0.1,
  };
}

/**
 * 预测下一个大概率切换的情境曲目用于静默后台预加载（避免切换瞬间等待网络解码）
 */
export function getPrefetchCueIds(current: MusicCueId): PlayableMusicCueId[] {
  switch (current) {
    case 'title':
      return ['battle_early', 'campfire'];
    case 'battle_early':
      return ['boss', 'campfire', 'battle_late'];
    case 'battle_late':
      return ['boss', 'campfire', 'finale_boss'];
    case 'boss':
      return ['campfire', 'battle_late', 'defeat'];
    case 'campfire':
      return ['battle_early', 'battle_late', 'finale_boss'];
    case 'finale_boss':
      return ['sacrifice', 'dawn_reunion', 'defeat'];
    case 'sacrifice':
      return ['dawn_reunion'];
    case 'dawn_reunion':
      return ['title'];
    case 'defeat':
      return ['title', 'battle_early', 'finale_boss'];
    default:
      return ['defeat'];
  }
}
