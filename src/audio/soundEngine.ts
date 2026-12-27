import { CompanionId } from '../types';
import { BgmPlayer } from './bgmPlayer';
import {
  MUSIC_TRACK_META,
  MusicCueId,
  MusicSceneSnapshot,
  ResolvedMusicState,
  resolveMusicCue,
} from './musicDirector';

export interface AudioSettings {
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
}

export interface AudioUiSnapshot extends AudioSettings {
  cue: MusicCueId;
  trackTitle: string;
  moodTag: string;
  unlocked: boolean;
}

const STORAGE_KEY = 'weipai_audio_v1';

/**
 * 升级版全局音频引擎（Spec 025）：
 * - WebAudio 主总线带防削波压缩器 + 独立 BGM / SFX 音量总线（localStorage 持久化）
 * - 集成 BgmPlayer（9 轨情境无缝循环 BGM + 双轨交叉淡化 + 感官水底低通 + 终局三阶段增速）
 * - 预生成共享白噪/粉噪缓冲，打造高权重战斗打击 SFX（重拳下潜、冰甲爆裂、合环鞭抽、战号、火焰轰鸣）
 * - 完整保留并强化 1-4-3（I · LOVE · YOU）听觉母题与心跳暗码
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private whiteNoise: AudioBuffer | null = null;
  private pinkNoise: AudioBuffer | null = null;

  private bgm = new BgmPlayer();
  private heartbeatTimer: number | null = null;
  private heartbeatStep = 0;
  private visibilityBound = false;

  private settings: AudioSettings = {
    bgmVolume: 0.72,
    sfxVolume: 0.82,
    muted: false,
  };

  private muffled = false;
  private savedCompanionCount = 0;
  private lastSfxAt: Record<string, number> = {};
  private lastSceneSnapshot: MusicSceneSnapshot | null = null;
  private uiListeners = new Set<(snap: AudioUiSnapshot) => void>();
  private lastNotifiedUnlocked = false;

  constructor() {
    this.loadSettings();
  }

  private loadSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage?.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      if (typeof parsed.bgmVolume === 'number' && Number.isFinite(parsed.bgmVolume)) {
        this.settings.bgmVolume = Math.max(0, Math.min(1, parsed.bgmVolume));
      }
      if (typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)) {
        this.settings.sfxVolume = Math.max(0, Math.min(1, parsed.sfxVolume));
      }
      if (typeof parsed.muted === 'boolean') {
        this.settings.muted = parsed.muted;
      }
    } catch {
      // ignore storage errors
    }
  }

  private saveSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore storage errors
    }
  }

  public getAudioSnapshot(): AudioUiSnapshot {
    const cue = this.bgm.getCurrentCue();
    const meta = cue === 'silence' ? null : MUSIC_TRACK_META[cue];
    return {
      ...this.settings,
      cue,
      trackTitle: meta ? meta.titleCn : '静谧余韵',
      moodTag: meta ? meta.moodTag : '静默',
      unlocked: !!this.ctx && this.ctx.state === 'running',
    };
  }

  public subscribeUi(listener: (snap: AudioUiSnapshot) => void): () => void {
    this.uiListeners.add(listener);
    return () => {
      this.uiListeners.delete(listener);
    };
  }

  private notifyUi(): void {
    if (this.uiListeners.size === 0) return;
    const snap = this.getAudioSnapshot();
    for (const fn of this.uiListeners) {
      try {
        fn(snap);
      } catch {
        // safe no-op
      }
    }
  }

  public setBgmVolume(vol: number): void {
    this.settings.bgmVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.72));
    if (this.settings.bgmVolume > 0.01 && this.settings.muted) {
      this.settings.muted = false;
    }
    this.applyBusVolumes();
    this.saveSettings();
    this.notifyUi();
  }

  public setSfxVolume(vol: number): void {
    this.settings.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.82));
    if (this.settings.sfxVolume > 0.01 && this.settings.muted) {
      this.settings.muted = false;
    }
    this.applyBusVolumes();
    this.saveSettings();
    this.notifyUi();
  }

  public setMuted(muted: boolean): void {
    this.settings.muted = muted;
    this.applyBusVolumes();
    this.saveSettings();
    this.notifyUi();
  }

  public toggleMute(): boolean {
    this.unlock();
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  private applyBusVolumes(): void {
    this.bgm.setVolume(this.settings.bgmVolume, this.settings.muted);
    if (!this.ctx || !this.sfxGain) return;
    try {
      const now = this.ctx.currentTime;
      const targetSfx = this.settings.muted ? 0 : this.settings.sfxVolume * 0.68;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.04);
    } catch {
      // safe no-op
    }
  }

  private canPlay(key: string, minIntervalMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this.lastSfxAt[key] ?? 0) < minIntervalMs) return false;
    this.lastSfxAt[key] = now;
    return true;
  }

  private createNoiseBuffers(ctx: AudioContext): void {
    const sr = ctx.sampleRate;
    // 1s 白噪（脆响、冰碎、鞭抽、打击瞬态）
    const wBuf = ctx.createBuffer(1, sr, sr);
    const wData = wBuf.getChannelData(0);
    for (let i = 0; i < wData.length; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.whiteNoise = wBuf;

    // 3s 粉噪（冬夜微风、火焰轰鸣、篝火低吟）
    const pBuf = ctx.createBuffer(1, sr * 3, sr);
    const pData = pBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < pData.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
    this.pinkNoise = pBuf;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    // 早就解锁且运行中时 O(1) 直接返回，严禁在每次按键/点击时反复触发 notifyUi() 重绘 DOM！
    if (this.ctx && this.ctx.state === 'running') {
      if (!this.lastNotifiedUnlocked) {
        this.lastNotifiedUnlocked = true;
        this.notifyUi();
      }
      return;
    }
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 16;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.16;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.92;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.settings.muted ? 0 : this.settings.sfxVolume * 0.68;

        this.sfxGain.connect(this.compressor);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.createNoiseBuffers(this.ctx);
        this.bgm.setVolume(this.settings.bgmVolume, this.settings.muted);
        this.bgm.attach(this.ctx, this.compressor, this.pinkNoise!, () => this.notifyUi());

        if (this.lastSceneSnapshot) {
          this.bgm.applyState(resolveMusicCue(this.lastSceneSnapshot), true);
        }

        this.startHeartbeatLoop();
        this.bindVisibilityHandler();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => {
          if (this.ctx?.state === 'running' && !this.lastNotifiedUnlocked) {
            this.lastNotifiedUnlocked = true;
            this.notifyUi();
          }
        });
      } else if (!this.lastNotifiedUnlocked) {
        this.lastNotifiedUnlocked = true;
        this.notifyUi();
      }
    } catch {
      // 忽略浏览器音频策略限制，永不抛出未捕获异常
    }
  }

  private bindVisibilityHandler(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      try {
        if (document.hidden) {
          if (this.ctx.state === 'running') void this.ctx.suspend();
        } else if (this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
      } catch {
        // safe no-op
      }
    });
  }

  /**
   * 同步完整游戏场景状态至音乐导演（幂等、低开销，可安全高频调用）
   */
  public syncMusicState(snapshot: MusicSceneSnapshot): ResolvedMusicState {
    this.lastSceneSnapshot = snapshot;
    const resolved = resolveMusicCue(snapshot);
    this.muffled = resolved.senseMuffled;
    this.bgm.applyState(resolved);
    return resolved;
  }

  public setMuffled(isMuffled: boolean): void {
    if (this.muffled === isMuffled) return;
    this.muffled = isMuffled;
    if (this.lastSceneSnapshot) {
      this.syncMusicState({
        ...this.lastSceneSnapshot,
        musicboxActive: !isMuffled,
      });
      return;
    }
    const cur = this.bgm.getResolvedState();
    this.bgm.applyState({
      ...cur,
      senseMuffled: isMuffled,
      heartbeatActive: isMuffled || cur.heartbeatActive,
      heartbeatGain: isMuffled ? Math.max(cur.heartbeatGain, 0.72) : cur.heartbeatGain,
    });
  }

  public setCompanionLayers(count: number): void {
    this.savedCompanionCount = count;
  }

  public getCompanionLayers(): number {
    return this.savedCompanionCount;
  }

  private startHeartbeatLoop(): void {
    if (this.heartbeatTimer !== null || typeof window === 'undefined') return;
    // 1-4-3（I · LOVE · YOU）温柔低频心跳暗码节拍（仅在拆掉八音盒或终局卸载/关机时轻响）
    const heart143Pattern = [1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0];
    this.heartbeatTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
      const st = this.bgm.getResolvedState();
      if (!st.heartbeatActive || st.heartbeatGain <= 0.02) return;
      if (heart143Pattern[this.heartbeatStep % heart143Pattern.length] === 1) {
        this.playHeartbeatThump(this.ctx.currentTime, st.heartbeatGain);
      }
      this.heartbeatStep++;
    }, 360);
  }

  private playHeartbeatThump(t0: number, weight = 0.8): void {
    if (!this.ctx || !this.sfxGain) return;
    try {
      const w = Math.max(0.25, Math.min(1.2, weight));
      for (const [offset, fStart, fEnd, peak] of [
        [0, 78, 42, 0.22 * w],
        [0.095, 64, 36, 0.13 * w],
      ] as const) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(fStart, t0 + offset);
        osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + offset + 0.14);
        g.gain.setValueAtTime(0.001, t0 + offset);
        g.gain.exponentialRampToValueAtTime(peak, t0 + offset + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + offset + 0.19);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.onended = () => {
          try {
            osc.disconnect();
            g.disconnect();
          } catch {
            // safe no-op
          }
        };
        osc.start(t0 + offset);
        osc.stop(t0 + offset + 0.2);
      }
    } catch {
      // safe no-op
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    vol: number,
    startTime?: number,
    endFreq?: number
  ): void {
    if (!this.ctx || !this.sfxGain || !Number.isFinite(freq) || freq <= 0) return;
    try {
      const t0 = Math.max(this.ctx.currentTime, startTime ?? this.ctx.currentTime);
      const safeDur = Math.max(0.04, duration);
      const safeVol = Math.max(0.002, Math.min(0.65, vol));
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq && Number.isFinite(endFreq) && endFreq > 12) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + safeDur);
      }
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(safeVol, t0 + Math.min(0.015, safeDur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + safeDur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // safe no-op
        }
      };
      osc.start(t0);
      osc.stop(t0 + safeDur + 0.02);
    } catch {
      // safe no-op
    }
  }

  private playNoiseBurst(opts: {
    duration: number;
    vol: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    pink?: boolean;
    startTime?: number;
  }): void {
    if (!this.ctx || !this.sfxGain) return;
    const buf = opts.pink ? this.pinkNoise : this.whiteNoise;
    if (!buf) return;
    try {
      const t0 = Math.max(this.ctx.currentTime, opts.startTime ?? this.ctx.currentTime);
      const dur = Math.max(0.03, opts.duration);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = opts.filterType;
      filter.frequency.setValueAtTime(opts.freqStart, t0);
      if (opts.freqEnd && opts.freqEnd > 20) {
        filter.frequency.exponentialRampToValueAtTime(opts.freqEnd, t0 + dur);
      }
      filter.Q.value = opts.q ?? 1.2;

      const g = this.ctx.createGain();
      const safeVol = Math.max(0.002, Math.min(0.7, opts.vol));
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(safeVol, t0 + Math.min(0.01, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.onended = () => {
        try {
          src.disconnect();
          filter.disconnect();
          g.disconnect();
        } catch {
          // safe no-op
        }
      };
      const offset = Math.random() * Math.max(0.05, buf.duration - dur - 0.05);
      src.start(t0, offset, dur + 0.02);
    } catch {
      // safe no-op
    }
  }

  /**
   * 全程听觉母题：1 - 4 - 3（I · LOVE · YOU）音型，配合 BGM 柔和避让确保听感通透
   */
  public playMotif143(style: 'start' | 'heartbeat' | 'dawn' | 'gift'): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay(`motif_${style}`, 450)) return;
    const now = this.ctx.currentTime;
    if (style === 'heartbeat') {
      this.bgm.triggerDuck(0.55, 1.4, 0.6);
      const beats = [0, 0.34, 0.49, 0.64, 0.79, 1.14, 1.29, 1.44];
      for (const dt of beats) this.playHeartbeatThump(now + dt, 1.0);
      return;
    }
    if (style === 'gift') {
      this.bgm.triggerDuck(0.42, 1.2, 0.7);
      // 割爱剥离：温情却带酸涩的下行滑音 + 1-4-3 暖钟尾韵
      this.playTone(659.25, 0.5, 'triangle', 0.22, now);
      this.playTone(523.25, 0.55, 'sine', 0.2, now + 0.14);
      this.playTone(392.0, 0.72, 'sine', 0.22, now + 0.32);
      this.playTone(523.25, 0.6, 'triangle', 0.13, now + 0.55);
      return;
    }
    this.bgm.triggerDuck(0.68, 1.1, 0.65);
    const notes: Array<[number, number]> =
      style === 'dawn'
        ? [
            [0.0, 523.25],
            [0.24, 659.25],
            [0.36, 783.99],
            [0.48, 880.0],
            [0.6, 1046.5],
            [0.86, 783.99],
            [1.0, 880.0],
            [1.14, 1046.5],
          ]
        : [
            [0.0, 523.25],
            [0.22, 659.25],
            [0.32, 783.99],
            [0.42, 659.25],
            [0.52, 783.99],
            [0.74, 659.25],
            [0.86, 587.33],
            [0.98, 523.25],
          ];
    for (const [dt, freq] of notes) {
      this.playTone(freq, style === 'dawn' ? 0.62 : 0.34, 'triangle', style === 'dawn' ? 0.22 : 0.15, now + dt);
      if (style === 'dawn') {
        this.playTone(freq * 1.5, 0.48, 'sine', 0.1, now + dt + 0.02);
      }
    }
  }

  public playUiHover(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('ui_hov', 60)) return;
    const now = this.ctx.currentTime;
    this.playTone(620, 0.045, 'triangle', 0.09, now, 740);
  }

  public playUiConfirm(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('ui_ok', 90)) return;
    const now = this.ctx.currentTime;
    this.playTone(523.25, 0.09, 'triangle', 0.15, now);
    this.playTone(783.99, 0.14, 'sine', 0.14, now + 0.04);
  }

  public playGraze(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('graze', 90)) return;
    const now = this.ctx.currentTime;
    this.playTone(780 + Math.random() * 220, 0.075, 'sine', 0.11, now, 1180);
    this.playNoiseBurst({ duration: 0.04, vol: 0.06, filterType: 'highpass', freqStart: 3200, startTime: now });
  }

  public playDash(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('dash', 110)) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst({
      duration: 0.13,
      vol: 0.22,
      filterType: 'bandpass',
      freqStart: 950,
      freqEnd: 2800,
      q: 1.5,
      pink: true,
      startTime: now,
    });
    this.playTone(280, 0.12, 'triangle', 0.18, now, 560);
  }

  public playChargeFull(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('cfull', 200)) return;
    const now = this.ctx.currentTime;
    this.playTone(880, 0.15, 'triangle', 0.2, now);
    this.playTone(1318.5, 0.26, 'sine', 0.22, now + 0.05);
    this.playTone(1760, 0.22, 'sine', 0.11, now + 0.09);
  }

  public playChargeRush(power: number): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('crush', 140)) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.2, Math.min(1, power));
    this.playNoiseBurst({
      duration: 0.22,
      vol: 0.28 + p * 0.14,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 2400,
      q: 1.1,
      pink: true,
      startTime: now,
    });
    this.playTone(185 + p * 75, 0.22, 'sawtooth', 0.18, now, 88);
    this.playTone(440, 0.2, 'triangle', 0.18, now + 0.02, 740);
  }

  public playChargeImpact(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('cimp', 75)) return;
    const now = this.ctx.currentTime;
    this.playTone(155, 0.14, 'triangle', 0.3, now, 46);
    this.playNoiseBurst({
      duration: 0.085,
      vol: 0.26,
      filterType: 'bandpass',
      freqStart: 1200,
      freqEnd: 380,
      q: 1.0,
      startTime: now,
    });
  }

  public playLoopSnap(knotCount: number, isMega: boolean, companionIds?: CompanionId[]): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('snap', 100)) return;
    const now = this.ctx.currentTime;
    // 丝线绷紧瞬斩鞭响 + 低频收束冲击
    this.playNoiseBurst({
      duration: isMega ? 0.14 : 0.09,
      vol: isMega ? 0.28 : 0.19,
      filterType: 'highpass',
      freqStart: 1900,
      freqEnd: 5200,
      q: 1.6,
      startTime: now,
    });
    this.playTone(isMega ? 160 : 210, 0.15, 'triangle', isMega ? 0.32 : 0.22, now, 58);
    this.playTone(523.25, 0.22, 'triangle', 0.22, now + 0.02);

    const scale = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const steps = Math.max(1, Math.min(6, knotCount + (isMega ? 1 : 0)));
    for (let i = 0; i < steps; i++) {
      const t = now + 0.06 + i * 0.055;
      const comp = companionIds?.[i];
      const f = scale[i];
      if (comp === 'grandpa') {
        this.playTone(f, 0.32, 'triangle', 0.2, t);
        this.playTone(f * 1.498, 0.3, 'sine', 0.12, t + 0.01);
      } else if (comp === 'painter') {
        this.playTone(f, 0.28, 'sine', 0.2, t);
        this.playTone(f * 1.25, 0.24, 'sine', 0.13, t + 0.02);
      } else if (comp === 'match_girl') {
        this.playTone(f * 1.5, 0.22, 'triangle', 0.18, t);
      } else {
        this.playTone(f, 0.26, 'triangle', 0.2, t);
      }
    }
  }

  public playFrostShrinkTick(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('frost', 170)) return;
    const now = this.ctx.currentTime;
    const base = 1360 + Math.random() * 240;
    this.playTone(base, 0.08, 'sine', 0.08, now);
    this.playNoiseBurst({ duration: 0.04, vol: 0.07, filterType: 'highpass', freqStart: 4200, startTime: now });
  }

  public playReturnChime(stepIndex: number, totalSteps: number): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('return', 110)) return;
    const now = this.ctx.currentTime;
    const ladder = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
    const ratio = totalSteps <= 1 ? 1 : stepIndex / Math.max(1, totalSteps - 1);
    const idx = Math.min(ladder.length - 1, Math.round(ratio * (ladder.length - 1)));
    const f = ladder[idx];
    this.playTone(f, 0.52, 'triangle', 0.23, now);
    this.playTone(f * 1.25, 0.46, 'sine', 0.15, now + 0.04);
    this.playTone(f * 1.5, 0.5, 'sine', 0.14, now + 0.08);
  }

  public playSnapBreak(isHurt = false): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('break', 110)) return;
    const now = this.ctx.currentTime;
    if (isHurt) {
      // 玩家扣心受击：沉重闷击 + 玻璃/金属脆裂 + 不协和警告
      this.playTone(142, 0.24, 'sawtooth', 0.3, now, 42);
      this.playTone(218, 0.19, 'square', 0.16, now + 0.01, 118);
      this.playNoiseBurst({
        duration: 0.16,
        vol: 0.34,
        filterType: 'bandpass',
        freqStart: 1450,
        freqEnd: 290,
        q: 0.9,
        startTime: now,
      });
    } else {
      this.playTone(420, 0.14, 'square', 0.18, now, 180);
      this.playNoiseBurst({
        duration: 0.08,
        vol: 0.22,
        filterType: 'highpass',
        freqStart: 2200,
        startTime: now,
      });
    }
  }

  public playFireBurst(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('fire', 200)) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst({
      duration: 0.34,
      vol: 0.36,
      filterType: 'bandpass',
      freqStart: 780,
      freqEnd: 210,
      q: 0.85,
      pink: true,
      startTime: now,
    });
    this.playTone(155, 0.26, 'sawtooth', 0.22, now, 56);
    this.playTone(440, 0.24, 'triangle', 0.18, now + 0.03, 620);
  }

  public playGadgetCast(slotKey: number): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('gadget', 100)) return;
    const now = this.ctx.currentTime;
    const base = 440 + slotKey * 46;
    this.playNoiseBurst({
      duration: 0.12,
      vol: 0.22,
      filterType: 'highpass',
      freqStart: 2400,
      freqEnd: 5800,
      startTime: now,
    });
    this.playTone(base, 0.16, 'triangle', 0.22, now, base * 1.4);
    this.playTone(base * 1.5, 0.24, 'sine', 0.19, now + 0.045);
  }

  public playRescueChime(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('rescue', 180)) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 0.38, 'triangle', 0.21, now + idx * 0.065);
      this.playTone(f * 2, 0.24, 'sine', 0.07, now + idx * 0.065 + 0.015);
    });
  }

  public playPortalOpen(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('portal', 400)) return;
    const now = this.ctx.currentTime;
    this.bgm.triggerDuck(0.62, 0.9, 0.65);
    this.playNoiseBurst({
      duration: 0.45,
      vol: 0.18,
      filterType: 'bandpass',
      freqStart: 600,
      freqEnd: 2400,
      q: 1.5,
      pink: true,
      startTime: now,
    });
    [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, 0.58, 'triangle', 0.18, now + i * 0.075);
      this.playTone(f * 1.5, 0.42, 'sine', 0.09, now + i * 0.075 + 0.02);
    });
  }

  public playArmorShatter(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('shatter', 85)) return;
    const now = this.ctx.currentTime;
    this.playTone(138, 0.18, 'triangle', 0.3, now, 44);
    this.playNoiseBurst({
      duration: 0.17,
      vol: 0.32,
      filterType: 'highpass',
      freqStart: 2800,
      freqEnd: 6200,
      q: 1.4,
      startTime: now,
    });
    this.playTone(1244.5, 0.14, 'sine', 0.18, now + 0.018);
    this.playTone(1661.2, 0.18, 'triangle', 0.17, now + 0.05);
    this.playTone(2093.0, 0.14, 'sine', 0.12, now + 0.08);
  }

  public playBossIntro(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('bintro', 700)) return;
    const now = this.ctx.currentTime;
    this.bgm.triggerDuck(0.55, 0.85, 0.55);
    // 史诗低沉战号五度 + 次低音震荡鼓点
    this.playTone(98.0, 0.92, 'sawtooth', 0.24, now, 92.5);
    this.playTone(146.83, 0.85, 'sawtooth', 0.18, now + 0.03, 146.0);
    this.playTone(73.42, 0.65, 'triangle', 0.32, now, 42);
    this.playNoiseBurst({
      duration: 0.38,
      vol: 0.26,
      filterType: 'lowpass',
      freqStart: 520,
      freqEnd: 140,
      pink: true,
      startTime: now,
    });
  }

  public playBossLaserCharge(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('blaser_c', 280)) return;
    const now = this.ctx.currentTime;
    this.playTone(146.83, 0.6, 'sawtooth', 0.16, now, 440);
    this.playTone(293.66, 0.55, 'triangle', 0.17, now + 0.12, 880);
    this.playNoiseBurst({
      duration: 0.5,
      vol: 0.18,
      filterType: 'bandpass',
      freqStart: 420,
      freqEnd: 3200,
      q: 3.0,
      startTime: now + 0.08,
    });
  }

  public playBossLaserSweep(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('blaser_s', 280)) return;
    const now = this.ctx.currentTime;
    this.playTone(123.47, 0.78, 'sawtooth', 0.24, now, 98);
    this.playTone(587.33, 0.7, 'triangle', 0.15, now + 0.03, 466);
    this.playNoiseBurst({
      duration: 0.72,
      vol: 0.3,
      filterType: 'bandpass',
      freqStart: 1900,
      freqEnd: 650,
      q: 1.3,
      pink: true,
      startTime: now,
    });
  }

  public playBossEnrage(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('benrage', 480)) return;
    const now = this.ctx.currentTime;
    this.bgm.triggerDuck(0.62, 0.75, 0.5);
    this.playTone(110, 0.9, 'sawtooth', 0.26, now, 98);
    this.playTone(164.81, 0.82, 'sawtooth', 0.2, now + 0.05);
    this.playTone(65.41, 0.55, 'triangle', 0.34, now, 38);
    this.playTone(880, 0.42, 'sine', 0.17, now + 0.14);
    this.playTone(1174.66, 0.58, 'triangle', 0.18, now + 0.22);
    this.playNoiseBurst({
      duration: 0.42,
      vol: 0.3,
      filterType: 'bandpass',
      freqStart: 950,
      freqEnd: 260,
      pink: true,
      startTime: now,
    });
  }

  /**
   * 立体打击重锤音效：次低音下潜 + 物理冲击噪声瞬态 + 脆亮金属泛音
   */
  public playImpactPunch(intensity: 'light' | 'medium' | 'heavy' = 'medium'): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay(`imp_${intensity}`, intensity === 'light' ? 50 : 80)) {
      return;
    }
    const now = this.ctx.currentTime;
    const fStart = intensity === 'heavy' ? 162 : intensity === 'medium' ? 185 : 225;
    const fEnd = intensity === 'heavy' ? 36 : intensity === 'medium' ? 48 : 74;
    const dur = intensity === 'heavy' ? 0.16 : intensity === 'medium' ? 0.105 : 0.07;
    const peak = intensity === 'heavy' ? 0.42 : intensity === 'medium' ? 0.29 : 0.18;

    this.playTone(fStart, dur, intensity === 'heavy' ? 'triangle' : 'sine', peak, now, fEnd);
    this.playNoiseBurst({
      duration: intensity === 'heavy' ? 0.095 : intensity === 'medium' ? 0.06 : 0.038,
      vol: intensity === 'heavy' ? 0.32 : intensity === 'medium' ? 0.2 : 0.11,
      filterType: 'bandpass',
      freqStart: intensity === 'heavy' ? 1650 : 1250,
      freqEnd: 340,
      q: 1.1,
      startTime: now,
    });
    const snapFreq = intensity === 'heavy' ? 1320 : intensity === 'medium' ? 980 : 840;
    this.playTone(snapFreq, 0.048, 'triangle', intensity === 'heavy' ? 0.18 : 0.11, now);
    if (intensity === 'heavy') {
      this.playTone(82, 0.19, 'sine', 0.28, now + 0.015, 34);
    }
  }

  public playKillPop(combo: number, isElite = false): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('kpop', 60)) return;
    const now = this.ctx.currentTime;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
    const idx = Math.min(pentatonic.length - 1, Math.max(0, combo));
    const f = pentatonic[idx];
    this.playTone(f, isElite ? 0.24 : 0.12, 'triangle', isElite ? 0.24 : 0.16, now);
    this.playTone(f * 1.5, isElite ? 0.26 : 0.1, 'sine', isElite ? 0.17 : 0.1, now + 0.022);
    this.playNoiseBurst({
      duration: isElite ? 0.1 : 0.045,
      vol: isElite ? 0.22 : 0.09,
      filterType: 'highpass',
      freqStart: 2600,
      startTime: now,
    });
    if (isElite) {
      this.playImpactPunch('heavy');
    }
  }

  public playNeedlePin(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('npin', 50)) return;
    const now = this.ctx.currentTime;
    this.playTone(1480, 0.06, 'triangle', 0.15, now, 1180);
    this.playTone(740, 0.075, 'sine', 0.13, now + 0.01);
    this.playNoiseBurst({ duration: 0.035, vol: 0.12, filterType: 'highpass', freqStart: 3800, startTime: now });
  }

  public playThreadSnap(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('tsnap', 110)) return;
    const now = this.ctx.currentTime;
    this.playTone(660, 0.09, 'triangle', 0.17, now, 280);
    this.playTone(330, 0.12, 'sawtooth', 0.13, now + 0.025, 165);
    this.playNoiseBurst({ duration: 0.055, vol: 0.14, filterType: 'highpass', freqStart: 2400, startTime: now });
  }

  /**
   * 人物最后一格心灯熄灭的死亡演出音效：发条崩停 + 落雪沉响 + 哀伤下行八音盒残音 + 两声余搏
   */
  public playPlayerDeath(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('pdeath', 600)) return;
    const now = this.ctx.currentTime;
    // 1. 低沉机械发条绷断减速下潜 + 沉重倒地闷响
    this.playTone(195, 0.45, 'sawtooth', 0.26, now, 42);
    this.playNoiseBurst({
      duration: 0.24,
      vol: 0.28,
      filterType: 'lowpass',
      freqStart: 620,
      freqEnd: 140,
      pink: true,
      startTime: now,
    });
    // 2. 哀伤小调（D minor）缓缓下行的八音盒残音
    this.playTone(587.33, 0.42, 'triangle', 0.17, now + 0.16);
    this.playTone(523.25, 0.48, 'triangle', 0.14, now + 0.46);
    this.playTone(440.0, 0.72, 'sine', 0.13, now + 0.8);
    // 3. 胸口心灯最后两声微弱余搏
    this.playHeartbeatThump(now + 0.56, 0.9);
    this.playHeartbeatThump(now + 0.94, 0.65);
  }

  /**
   * 「传递爱」暖意接力上行和弦（温暖、清亮、直击心灵）
   */
  public playLoveRelay(): void {
    if (!this.ctx || !this.sfxGain || !this.canPlay('lrelay', 240)) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (let i = 0; i < chord.length; i++) {
      this.playTone(chord[i], 0.46, i % 2 === 0 ? 'triangle' : 'sine', 0.18, now + i * 0.055);
    }
  }
}

export const sound = new SoundEngine();
