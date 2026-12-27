import {
  MUSIC_TRACK_META,
  MusicCueId,
  PlayableMusicCueId,
  ResolvedMusicState,
  getPrefetchCueIds,
} from './musicDirector';

interface ActiveDeck {
  cue: PlayableMusicCueId;
  source: AudioBufferSourceNode;
  gain: GainNode;
  baseGain: number;
}

/**
 * 计算音频缓冲首尾极小静音区间，规避 MP3 编码帧头尾 20~60ms 停顿，
 * 让官方 _loop.mp3 在 WebAudio 中实现真正零间隙无缝循环。
 */
export function computeTrimmedLoopBounds(
  buffer: AudioBuffer,
  maxTrimSec = 0.12
): { loopStart: number; loopEnd: number } {
  const sr = buffer.sampleRate;
  const total = buffer.length;
  const dur = buffer.duration;
  if (total < 1024 || sr <= 0) return { loopStart: 0, loopEnd: dur };

  const ch0 = buffer.getChannelData(0);
  const maxSamples = Math.min(Math.floor(maxTrimSec * sr), Math.floor(total * 0.15));
  const threshold = 0.0028;

  let startSample = 0;
  for (let i = 0; i < maxSamples; i++) {
    if (Math.abs(ch0[i]) >= threshold) {
      startSample = Math.max(0, i - 16);
      break;
    }
  }

  let endSample = total;
  for (let i = total - 1; i >= total - maxSamples; i--) {
    if (Math.abs(ch0[i]) >= threshold) {
      endSample = Math.min(total, i + 16);
      break;
    }
  }

  const loopStart = startSample / sr;
  const loopEnd = endSample / sr;
  if (loopEnd - loopStart < 2.0) return { loopStart: 0, loopEnd: dur };
  return { loopStart, loopEnd };
}

/**
 * WebAudio 双轨等功率交叉淡化 BGM 播放引擎：
 * - 支持真实 MP3 懒加载、解码缓存、智能预热与零间隙无缝循环；
 * - 完整联动 [3] 发条八音盒水底低通滤镜、终局卸载渐暗滤镜与 Boss 阶段微提速；
 * - 集成超轻量冬夜微风 / 篝火暖意氛围纹理；
 * - 极端离线/解码失败时自动优雅回退至分情境多声部程序化配乐（绝不退回旧版欢快 C 大调）。
 */
export class BgmPlayer {
  private ctx: AudioContext | null = null;
  private senseFilter: BiquadFilterNode | null = null;
  private moodFilter: BiquadFilterNode | null = null;
  private moodGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private bgmBusGain: GainNode | null = null;

  // 超轻量环境底噪（冬风 + 炉火微鸣）
  private ambientSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private fireGain: GainNode | null = null;

  private activeDeck: ActiveDeck | null = null;
  private fadingDecks: Array<{ deck: ActiveDeck; stopTimer: number }> = [];
  private bufferCache = new Map<PlayableMusicCueId, AudioBuffer>();
  private readonly maxCachedBuffers = 4;
  private inFlight = new Map<PlayableMusicCueId, Promise<AudioBuffer | null>>();
  private failedCues = new Set<PlayableMusicCueId>();
  private prefetchTimer: number | null = null;

  private currentState: ResolvedMusicState = {
    cue: 'title',
    crossfadeSec: 1.0,
    gainScale: 0.94,
    playbackRate: 1.0,
    moodCutoffHz: 20000,
    senseMuffled: false,
    heartbeatActive: false,
    heartbeatGain: 0,
    ambientWind: 0.2,
    ambientFire: 0,
  };

  private transitionToken = 0;
  private bgmVolume = 0.72;
  private muted = false;
  private fallbackTimer: number | null = null;
  private fallbackStep = 0;
  private fallbackActiveCue: PlayableMusicCueId | null = null;
  private onStateChanged?: (cue: MusicCueId) => void;

  public attach(
    ctx: AudioContext,
    destination: AudioNode,
    pinkNoiseBuffer: AudioBuffer,
    onStateChanged?: (cue: MusicCueId) => void
  ): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    this.onStateChanged = onStateChanged;

    this.senseFilter = ctx.createBiquadFilter();
    this.senseFilter.type = 'lowpass';
    this.senseFilter.frequency.value = 20000;
    this.senseFilter.Q.value = 0.9;

    this.moodFilter = ctx.createBiquadFilter();
    this.moodFilter.type = 'lowpass';
    this.moodFilter.frequency.value = 20000;
    this.moodFilter.Q.value = 0.75;

    this.moodGain = ctx.createGain();
    this.moodGain.gain.value = 1.0;

    this.duckGain = ctx.createGain();
    this.duckGain.gain.value = 1.0;

    this.bgmBusGain = ctx.createGain();
    this.bgmBusGain.gain.value = this.muted ? 0 : this.bgmVolume * 0.52;

    this.senseFilter.connect(this.moodFilter);
    this.moodFilter.connect(this.moodGain);
    this.moodGain.connect(this.duckGain);
    this.duckGain.connect(this.bgmBusGain);
    this.bgmBusGain.connect(destination);

    this.initAmbientBed(ctx, pinkNoiseBuffer);
    this.applyState(this.currentState, true);
  }

  private initAmbientBed(ctx: AudioContext, pinkNoiseBuffer: AudioBuffer): void {
    if (!this.bgmBusGain) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = pinkNoiseBuffer;
      src.loop = true;

      // 1. 冬夜微风通道（柔和带通 420Hz，绝不刺耳）
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 1.8;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.0001;

      src.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(this.bgmBusGain);

      // 2. 篝火低频暖融通道（175Hz 低通）
      const fireFilter = ctx.createBiquadFilter();
      fireFilter.type = 'lowpass';
      fireFilter.frequency.value = 175;
      fireFilter.Q.value = 0.8;

      const fireGain = ctx.createGain();
      fireGain.gain.value = 0.0001;

      src.connect(fireFilter);
      fireFilter.connect(fireGain);
      fireGain.connect(this.bgmBusGain);

      src.start();
      this.ambientSource = src;
      this.windGain = windGain;
      this.fireGain = fireGain;
    } catch {
      // ignore ambient bed errors
    }
  }

  public getCurrentCue(): MusicCueId {
    return this.currentState.cue;
  }

  public getResolvedState(): ResolvedMusicState {
    return this.currentState;
  }

  public setVolume(vol: number, muted: boolean): void {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    if (!this.ctx || !this.bgmBusGain) return;
    try {
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : this.bgmVolume * 0.52;
      this.bgmBusGain.gain.cancelScheduledValues(now);
      this.bgmBusGain.gain.setTargetAtTime(target, now, 0.06);
    } catch {
      // safe no-op
    }
  }

  /**
   * 短暂优雅避让（用于 1-4-3 主题回响 / Boss 登场战号 / 割爱瞬间）
   */
  public triggerDuck(duckTo: number, holdSec: number, releaseSec = 0.55): void {
    if (!this.ctx || !this.duckGain) return;
    try {
      const now = this.ctx.currentTime;
      const safeTarget = Math.max(0.18, Math.min(1, duckTo));
      this.duckGain.gain.cancelScheduledValues(now);
      this.duckGain.gain.setTargetAtTime(safeTarget, now, 0.08);
      this.duckGain.gain.setTargetAtTime(1.0, now + Math.max(0.12, holdSec), Math.max(0.15, releaseSec));
    } catch {
      // safe no-op
    }
  }

  public applyState(next: ResolvedMusicState, forceStart = false): void {
    const prevCue = this.currentState.cue;
    this.currentState = next;

    if (!this.ctx || !this.senseFilter || !this.moodFilter || !this.moodGain) {
      return;
    }

    const now = this.ctx.currentTime;

    // 1. 实时平滑更新感官低通（[3] 发条八音盒）与场景情绪滤镜/增益
    try {
      const senseFreq = next.senseMuffled ? 340 : 20000;
      this.senseFilter.frequency.cancelScheduledValues(now);
      this.senseFilter.frequency.setTargetAtTime(senseFreq, now, 0.24);

      const moodFreq = Math.max(260, Math.min(20000, next.moodCutoffHz));
      this.moodFilter.frequency.cancelScheduledValues(now);
      this.moodFilter.frequency.setTargetAtTime(moodFreq, now, 0.22);

      const targetScale = next.senseMuffled ? next.gainScale * 0.62 : next.gainScale;
      this.moodGain.gain.cancelScheduledValues(now);
      this.moodGain.gain.setTargetAtTime(Math.max(0, targetScale), now, 0.22);

      if (this.windGain) {
        this.windGain.gain.cancelScheduledValues(now);
        this.windGain.gain.setTargetAtTime(Math.max(0.0001, next.ambientWind * 0.048), now, 0.35);
      }
      if (this.fireGain) {
        this.fireGain.gain.cancelScheduledValues(now);
        this.fireGain.gain.setTargetAtTime(Math.max(0.0001, next.ambientFire * 0.042), now, 0.35);
      }
    } catch {
      // safe no-op
    }

    // 2. 若仍在同一首曲目上，仅丝滑调节速度（如终局圣像 1→2→3 阶段提速）
    if (!forceStart && prevCue === next.cue && this.activeDeck && this.activeDeck.cue === next.cue) {
      try {
        this.activeDeck.source.playbackRate.cancelScheduledValues(now);
        this.activeDeck.source.playbackRate.setTargetAtTime(next.playbackRate, now, 0.35);
      } catch {
        // safe no-op
      }
      return;
    }

    // 3. 切轨或首次起播
    const cueChanged = prevCue !== next.cue || forceStart;
    if (!cueChanged) return;

    if (next.cue === 'silence') {
      this.transitionToken++;
      this.stopFallbackSynth();
      this.fadeOutActiveDeck(next.crossfadeSec);
      this.onStateChanged?.('silence');
      return;
    }

    const targetCue = next.cue;
    const token = ++this.transitionToken;
    this.onStateChanged?.(targetCue);

    // 后台静默预热下一个可能切换的场景曲目
    this.prefetchNeighbors(targetCue);

    const cached = this.bufferCache.get(targetCue);
    if (cached) {
      this.crossfadeToBuffer(targetCue, cached, next.crossfadeSec, next.playbackRate);
      return;
    }

    void this.loadBuffer(targetCue).then((buf) => {
      if (token !== this.transitionToken) return;
      if (buf) {
        this.crossfadeToBuffer(
          targetCue,
          buf,
          this.currentState.crossfadeSec,
          this.currentState.playbackRate
        );
      } else {
        this.fadeOutActiveDeck(0.5);
        this.startFallbackSynth(targetCue);
      }
    });
  }

  private touchCachedBuffer(cue: PlayableMusicCueId, buf: AudioBuffer): void {
    this.bufferCache.delete(cue);
    this.bufferCache.set(cue, buf);
    // 严格封顶已解码 PCM AudioBuffer 数量，避免长局多场景切换累积 260MB+ 内存引发闪退或 GC 卡顿
    if (this.bufferCache.size > this.maxCachedBuffers) {
      const protectedCues = new Set<PlayableMusicCueId>([cue]);
      if (this.activeDeck) protectedCues.add(this.activeDeck.cue);
      for (const f of this.fadingDecks) protectedCues.add(f.deck.cue);
      for (const oldest of Array.from(this.bufferCache.keys())) {
        if (this.bufferCache.size <= this.maxCachedBuffers) break;
        if (!protectedCues.has(oldest)) {
          this.bufferCache.delete(oldest);
        }
      }
    }
  }

  private prefetchNeighbors(cue: PlayableMusicCueId): void {
    if (typeof window === 'undefined') return;
    if (this.prefetchTimer !== null) {
      window.clearTimeout(this.prefetchTimer);
      this.prefetchTimer = null;
    }
    const nextCues = getPrefetchCueIds(cue);
    const primaryNext = nextCues.find(
      (cid) => !this.bufferCache.has(cid) && !this.inFlight.has(cid) && !this.failedCues.has(cid)
    );
    if (!primaryNext) return;
    // 错峰延迟 2.4s 仅预热最可能的 1 首邻轨，杜绝切场景瞬间并发解码 3 首 MP3 导致 90ms+ 掉帧卡顿！
    const tokenAtSchedule = this.transitionToken;
    this.prefetchTimer = window.setTimeout(() => {
      this.prefetchTimer = null;
      if (tokenAtSchedule !== this.transitionToken) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!this.bufferCache.has(primaryNext) && !this.inFlight.has(primaryNext)) {
        void this.loadBuffer(primaryNext);
      }
    }, 2400);
  }

  private async loadBuffer(cue: PlayableMusicCueId): Promise<AudioBuffer | null> {
    if (!this.ctx || typeof fetch === 'undefined') return null;
    const hit = this.bufferCache.get(cue);
    if (hit) {
      this.touchCachedBuffer(cue, hit);
      return hit;
    }
    if (this.failedCues.has(cue)) return null;

    const existing = this.inFlight.get(cue);
    if (existing) return existing;

    const meta = MUSIC_TRACK_META[cue];
    const ctxRef = this.ctx;
    const promise = (async () => {
      try {
        const res = await fetch(meta.url);
        if (!res.ok) {
          this.failedCues.add(cue);
          return null;
        }
        const arr = await res.arrayBuffer();
        const decoded = await ctxRef.decodeAudioData(arr);
        this.touchCachedBuffer(cue, decoded);
        return decoded;
      } catch {
        this.failedCues.add(cue);
        return null;
      } finally {
        this.inFlight.delete(cue);
      }
    })();

    this.inFlight.set(cue, promise);
    return promise;
  }

  private crossfadeToBuffer(
    cue: PlayableMusicCueId,
    buffer: AudioBuffer,
    fadeSec: number,
    playbackRate: number
  ): void {
    if (!this.ctx || !this.senseFilter) return;
    this.stopFallbackSynth();

    if (this.activeDeck && this.activeDeck.cue === cue) {
      try {
        this.activeDeck.source.playbackRate.setTargetAtTime(playbackRate, this.ctx.currentTime, 0.35);
      } catch {
        // safe no-op
      }
      return;
    }

    const safeFade = Math.max(0.18, Math.min(2.6, fadeSec));
    this.fadeOutActiveDeck(safeFade);

    try {
      const now = this.ctx.currentTime;
      const meta = MUSIC_TRACK_META[cue];
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      if (meta.seamlessLoop) {
        const { loopStart, loopEnd } = computeTrimmedLoopBounds(buffer);
        src.loopStart = loopStart;
        src.loopEnd = loopEnd;
        src.start(now, loopStart);
      } else {
        src.start(now);
      }

      src.playbackRate.setValueAtTime(playbackRate, now);

      const deckGain = this.ctx.createGain();
      deckGain.gain.setValueAtTime(0.0001, now);
      deckGain.gain.linearRampToValueAtTime(meta.baseGain, now + safeFade);

      src.connect(deckGain);
      deckGain.connect(this.senseFilter);

      this.activeDeck = {
        cue,
        source: src,
        gain: deckGain,
        baseGain: meta.baseGain,
      };
    } catch {
      this.startFallbackSynth(cue);
    }
  }

  private fadeOutActiveDeck(fadeSec: number): void {
    if (!this.ctx || !this.activeDeck) return;
    const deck = this.activeDeck;
    this.activeDeck = null;

    const safeFade = Math.max(0.15, Math.min(2.4, fadeSec));
    try {
      const now = this.ctx.currentTime;
      const curVal = Math.max(0.0001, deck.gain.gain.value);
      deck.gain.gain.cancelScheduledValues(now);
      deck.gain.gain.setValueAtTime(curVal, now);
      deck.gain.gain.linearRampToValueAtTime(0.0001, now + safeFade);
      const stopTimer = window.setTimeout(() => {
        try {
          deck.source.stop();
          deck.source.disconnect();
          deck.gain.disconnect();
        } catch {
          // safe no-op
        }
        this.fadingDecks = this.fadingDecks.filter((f) => f.deck !== deck);
      }, Math.round((safeFade + 0.14) * 1000));
      this.fadingDecks.push({ deck, stopTimer });
    } catch {
      // safe no-op
    }
  }

  /**
   * 仅当离线或 MP3 无法解码时启用的分情境程序化兜底配乐：
   * 战斗有紧促小调低音与鼓点脉冲，悲伤为慢板小调钢琴，温情为大七暖和弦。
   */
  private startFallbackSynth(cue: PlayableMusicCueId): void {
    if (typeof window === 'undefined' || !this.ctx || !this.senseFilter) return;
    if (this.fallbackActiveCue === cue && this.fallbackTimer !== null) return;
    this.stopFallbackSynth();
    this.fallbackActiveCue = cue;
    this.fallbackStep = 0;

    const isBattle =
      cue === 'battle_early' || cue === 'battle_late' || cue === 'boss' || cue === 'finale_boss';
    const isSad = cue === 'sacrifice' || cue === 'defeat';
    const stepMs = isBattle ? (cue === 'boss' || cue === 'finale_boss' ? 165 : 190) : isSad ? 520 : 410;

    // D minor for battle/sad; F major / D minor relative warmth for title/campfire/dawn
    const battleBass = [146.83, 146.83, 174.61, 146.83, 130.81, 130.81, 116.54, 130.81];
    const battleLead = [587.33, 659.25, 698.46, 587.33, 880.0, 783.99, 698.46, 659.25];
    const sadNotes = [440.0, 523.25, 587.33, 523.25, 349.23, 440.0, 392.0, 329.63];
    const warmNotes = [349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0];

    this.fallbackTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!this.ctx || !this.senseFilter || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const idx = this.fallbackStep++;

      if (isBattle) {
        const b = battleBass[idx % battleBass.length];
        this.synthNote(b, 0.16, 'sawtooth', 0.14, now);
        if (idx % 2 === 0) {
          this.synthNote(b * 0.5, 0.12, 'triangle', 0.2, now);
        }
        if (idx % 2 === 1) {
          const lead = battleLead[Math.floor(idx / 2) % battleLead.length];
          this.synthNote(lead, 0.22, 'triangle', 0.12, now);
        }
      } else if (isSad) {
        const f = sadNotes[idx % sadNotes.length];
        this.synthNote(f, 0.85, 'sine', 0.14, now);
        if (idx % 2 === 0) {
          this.synthNote(f * 0.5, 1.1, 'triangle', 0.1, now);
        }
      } else {
        const f = warmNotes[idx % warmNotes.length];
        this.synthNote(f, 0.65, 'triangle', 0.13, now);
        if (idx % 2 === 0) {
          this.synthNote(f * 0.5, 0.8, 'sine', 0.11, now);
        }
      }
    }, stepMs);
  }

  private synthNote(freq: number, dur: number, type: OscillatorType, vol: number, t0: number): void {
    if (!this.ctx || !this.senseFilter) return;
    try {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0008, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
      osc.connect(g);
      g.connect(this.senseFilter);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // safe no-op
        }
      };
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // safe no-op
    }
  }

  private stopFallbackSynth(): void {
    if (this.fallbackTimer !== null) {
      window.clearInterval(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    this.fallbackActiveCue = null;
  }

  public dispose(): void {
    this.stopFallbackSynth();
    if (this.prefetchTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.prefetchTimer);
      this.prefetchTimer = null;
    }
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
        this.ambientSource.disconnect();
      } catch {
        // safe no-op
      }
      this.ambientSource = null;
    }
    for (const f of this.fadingDecks) {
      window.clearTimeout(f.stopTimer);
      try {
        f.deck.source.stop();
        f.deck.source.disconnect();
        f.deck.gain.disconnect();
      } catch {
        // safe no-op
      }
    }
    this.fadingDecks = [];
  }
}
