import { CompanionId } from '../types';

/**
 * WebAudio 程序化冬日八音盒与连乘升调音效合成器（带发声频控与异常安全护栏，杜绝节点暴涨闪退）
 * 主题暗线：拆掉 [3]发条八音盒后，水底闷响中轻奏 1-4-3（I·LOVE·YOU）温柔低频心跳；
 * 闭合成圈时按同行伙伴序位叠加多音色和声；终局归还时逐层奏响破晓升调钟鸣。
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private stepIdx = 0;
  private muffled = false;
  private savedCompanionCount = 0;
  private lastSfxAt: Record<string, number> = {};

  private canPlay(key: string, minIntervalMs: number): boolean {
    const now = performance.now();
    if (now - (this.lastSfxAt[key] ?? 0) < minIntervalMs) return false;
    this.lastSfxAt[key] = now;
    return true;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.4;
        this.masterGain.connect(this.ctx.destination);

        this.bgmFilter = this.ctx.createBiquadFilter();
        this.bgmFilter.type = 'lowpass';
        this.bgmFilter.frequency.value = 18000;
        this.bgmFilter.Q.value = 1.2;

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.22;
        this.bgmFilter.connect(this.bgmGain);
        this.bgmGain.connect(this.masterGain);

        this.startMusicBoxLoop();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // 忽略浏览器音频策略限制，永不抛出未捕获异常
    }
  }

  public setMuffled(isMuffled: boolean): void {
    if (this.muffled === isMuffled) return;
    this.muffled = isMuffled;
    if (!this.ctx || !this.bgmFilter || !this.bgmGain) return;
    try {
      const now = this.ctx.currentTime;
      this.bgmFilter.frequency.cancelScheduledValues(now);
      this.bgmFilter.frequency.setTargetAtTime(isMuffled ? 310 : 18000, now, 0.25);
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(isMuffled ? 0.1 : 0.22, now, 0.25);
    } catch {
      // safe no-op
    }
  }

  public setCompanionLayers(count: number): void {
    this.savedCompanionCount = count;
  }

  private startMusicBoxLoop(): void {
    if (this.bgmTimer !== null) return;
    const melody = [523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 440.0, 523.25, 659.25, 587.33];
    const bass = [261.63, 261.63, 220.0, 220.0, 174.61, 174.61, 196.0, 196.0, 220.0, 220.0, 196.0, 196.0];

    // 1-4-3（I · LOVE · YOU）温柔低频心跳暗码节拍（仅在拆掉八音盒后的水底寂静中轻响）
    const heart143Pattern = [1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0];

    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmFilter || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freq = melody[this.stepIdx % melody.length];
      this.playTone(freq, 0.34, 'triangle', 0.15, this.bgmFilter, now);

      if (this.savedCompanionCount >= 1 && this.stepIdx % 2 === 0) {
        this.playTone(bass[this.stepIdx % bass.length], 0.52, 'sine', 0.14, this.bgmFilter, now);
      }
      if (this.savedCompanionCount >= 3 && this.stepIdx % 3 === 0) {
        this.playTone(freq * 1.5, 0.26, 'sine', 0.08, this.bgmFilter, now + 0.06);
      }
      if (
        this.muffled &&
        this.masterGain &&
        heart143Pattern[this.stepIdx % heart143Pattern.length] === 1
      ) {
        this.playHeartbeatThump(now);
      }
      this.stepIdx++;
    }, 350);
  }

  private playHeartbeatThump(t0: number): void {
    if (!this.ctx || !this.masterGain) return;
    try {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(66, t0);
      osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.14);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(0.085, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.18);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.19);
    } catch {
      // safe no-op
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    vol: number,
    dest: AudioNode,
    startTime?: number
  ): void {
    if (!this.ctx || !Number.isFinite(freq) || freq <= 0) return;
    try {
      const t0 = Math.max(this.ctx.currentTime, startTime ?? this.ctx.currentTime);
      const safeVol = Math.max(0.002, Math.min(0.6, vol));
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(safeVol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + Math.max(0.05, duration));
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + Math.max(0.05, duration) + 0.02);
    } catch {
      // safe no-op
    }
  }

  public playGraze(): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('graze', 95)) return;
    this.playTone(740 + Math.random() * 240, 0.08, 'sine', 0.1, this.masterGain);
  }

  public playDash(): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('dash', 120)) return;
    this.playTone(320, 0.13, 'triangle', 0.15, this.masterGain);
    this.playTone(540, 0.11, 'sine', 0.12, this.masterGain, this.ctx.currentTime + 0.03);
  }

  public playChargeFull(): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('cfull', 200)) return;
    const now = this.ctx.currentTime;
    this.playTone(880, 0.14, 'triangle', 0.18, this.masterGain, now);
    this.playTone(1318.5, 0.24, 'sine', 0.2, this.masterGain, now + 0.055);
  }

  public playChargeRush(power: number): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('crush', 150)) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.2, Math.min(1, power));
    this.playTone(220 + p * 80, 0.22, 'sawtooth', 0.18, this.masterGain, now);
    this.playTone(523.25, 0.22, 'triangle', 0.2, this.masterGain, now + 0.02);
    this.playTone(783.99, 0.26, 'triangle', 0.18, this.masterGain, now + 0.05);
  }

  public playChargeImpact(): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('cimp', 80)) return;
    const now = this.ctx.currentTime;
    this.playTone(145, 0.12, 'triangle', 0.24, this.masterGain, now);
    this.playTone(960, 0.08, 'sine', 0.12, this.masterGain, now);
  }

  public playLoopSnap(knotCount: number, isMega: boolean, companionIds?: CompanionId[]): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('snap', 110)) return;
    const now = this.ctx.currentTime;
    this.playTone(392, 0.18, 'triangle', 0.25, this.masterGain, now);
    this.playTone(523.25, 0.24, 'triangle', 0.26, this.masterGain, now + 0.03);

    const scale = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const steps = Math.max(1, Math.min(6, knotCount + (isMega ? 1 : 0)));
    for (let i = 0; i < steps; i++) {
      const t = now + 0.07 + i * 0.065;
      const comp = companionIds?.[i];
      const f = scale[i];
      if (comp === 'grandpa') {
        this.playTone(f, 0.32, 'triangle', 0.2, this.masterGain, t);
        this.playTone(f * 1.498, 0.3, 'sine', 0.11, this.masterGain, t + 0.01);
      } else if (comp === 'painter') {
        this.playTone(f, 0.28, 'sine', 0.2, this.masterGain, t);
        this.playTone(f * 1.25, 0.24, 'sine', 0.12, this.masterGain, t + 0.025);
      } else if (comp === 'match_girl') {
        this.playTone(f * 1.5, 0.22, 'triangle', 0.18, this.masterGain, t);
      } else {
        this.playTone(f, 0.28, 'triangle', 0.22, this.masterGain, t);
      }
    }
  }

  public playFrostShrinkTick(): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('frost', 180)) return;
    const now = this.ctx.currentTime;
    const base = 1320 + Math.random() * 220;
    this.playTone(base, 0.08, 'sine', 0.06, this.masterGain, now);
  }

  public playReturnChime(stepIndex: number, totalSteps: number): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('return', 120)) return;
    const now = this.ctx.currentTime;
    const ladder = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
    const ratio = totalSteps <= 1 ? 1 : stepIndex / Math.max(1, totalSteps - 1);
    const idx = Math.min(ladder.length - 1, Math.round(ratio * (ladder.length - 1)));
    const f = ladder[idx];
    this.playTone(f, 0.48, 'triangle', 0.22, this.masterGain, now);
    this.playTone(f * 1.25, 0.44, 'sine', 0.14, this.masterGain, now + 0.04);
    this.playTone(f * 1.5, 0.48, 'sine', 0.13, this.masterGain, now + 0.08);
  }

  public playSnapBreak(isHurt = false): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('break', 120)) return;
    const now = this.ctx.currentTime;
    this.playTone(isHurt ? 180 : 380, 0.22, isHurt ? 'sawtooth' : 'square', 0.22, this.masterGain, now);
  }

  public playFireBurst(): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('fire', 220)) return;
    const now = this.ctx.currentTime;
    this.playTone(165, 0.28, 'sawtooth', 0.2, this.masterGain, now);
    this.playTone(440, 0.26, 'triangle', 0.22, this.masterGain, now + 0.03);
    this.playTone(659.25, 0.3, 'triangle', 0.22, this.masterGain, now + 0.08);
  }

  public playGadgetCast(slotKey: number): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('gadget', 100)) return;
    const now = this.ctx.currentTime;
    const base = 440 + slotKey * 50;
    this.playTone(base, 0.16, 'triangle', 0.2, this.masterGain, now);
    this.playTone(base * 1.5, 0.22, 'sine', 0.18, this.masterGain, now + 0.05);
  }

  public playRescueChime(): void {
    if (!this.ctx || !this.masterGain || !this.canPlay('rescue', 180)) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 0.34, 'triangle', 0.2, this.masterGain!, now + idx * 0.07);
    });
  }
}

export const sound = new SoundEngine();
