/**
 * WebAudio 程序化冬日八音盒与《Balatro》式升调连乘音效合成器
 * 支持：拆掉 [3]发条八音盒（或悬停1秒试穿）时，BiquadFilter 实时潜入 320Hz 水底闷响；
 * 成圈爆破瞬间破水而出炸出清脆高亢交响和弦！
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

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;
      this.masterGain.connect(this.ctx.destination);

      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 18000;
      this.bgmFilter.Q.value = 1.2;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.24;
      this.bgmFilter.connect(this.bgmGain);
      this.bgmGain.connect(this.masterGain);

      this.startMusicBoxLoop();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setMuffled(isMuffled: boolean): void {
    if (this.muffled === isMuffled) return;
    this.muffled = isMuffled;
    if (!this.ctx || !this.bgmFilter || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setTargetAtTime(isMuffled ? 310 : 18000, now, 0.25);
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(isMuffled ? 0.11 : 0.24, now, 0.25);
  }

  public setCompanionLayers(count: number): void {
    this.savedCompanionCount = count;
  }

  private startMusicBoxLoop(): void {
    if (this.bgmTimer !== null) return;
    // 温暖冬日大调五声八音盒旋律 (F大调/D小调温暖叙事感)
    const melody = [523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 440.0, 523.25, 659.25, 587.33];
    const bass = [261.63, 261.63, 220.0, 220.0, 174.61, 174.61, 196.0, 196.0, 220.0, 220.0, 196.0, 196.0];

    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmFilter || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freq = melody[this.stepIdx % melody.length];
      this.playTone(freq, 0.36, 'triangle', 0.16, this.bgmFilter, now);

      // 救下的伙伴越多，解锁越丰富的和声声部
      if (this.savedCompanionCount >= 1 && this.stepIdx % 2 === 0) {
        this.playTone(bass[this.stepIdx % bass.length], 0.55, 'sine', 0.15, this.bgmFilter, now);
      }
      if (this.savedCompanionCount >= 3 && this.stepIdx % 3 === 0) {
        this.playTone(freq * 1.5, 0.28, 'sine', 0.08, this.bgmFilter, now + 0.06);
      }
      this.stepIdx++;
    }, 340);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    vol: number,
    dest: AudioNode,
    startTime?: number
  ): void {
    if (!this.ctx) return;
    const t0 = startTime ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  /** 杂兵擦红线火星清脆拨弦 */
  public playGraze(): void {
    if (!this.ctx || !this.masterGain) return;
    const base = 740 + Math.random() * 260;
    this.playTone(base, 0.09, 'sine', 0.11, this.masterGain);
  }

  /** 发条喷气冲刺 */
  public playDash(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** 蓄力达到 100% 满蓄的清脆金铃提示 */
  public playChargeFull(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.playTone(880, 0.14, 'triangle', 0.18, this.masterGain, now);
    this.playTone(1318.5, 0.24, 'sine', 0.2, this.masterGain, now + 0.055);
  }

  /** 释放蓄力无敌冲锋：厚重破风推进 + 金属和弦 */
  public playChargeRush(power: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.2, Math.min(1, power));
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180 + p * 80, now);
    osc.frequency.exponentialRampToValueAtTime(760 + p * 240, now + 0.22);
    g.gain.setValueAtTime(0.2 + p * 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);

    this.playTone(523.25, 0.22, 'triangle', 0.2, this.masterGain, now + 0.02);
    this.playTone(783.99 * (0.95 + p * 0.1), 0.28, 'triangle', 0.18, this.masterGain, now + 0.05);
  }

  /** 蓄力无敌冲锋撞飞怪物时的厚实打击感 */
  public playChargeImpact(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.12);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
    this.playTone(980, 0.08, 'sine', 0.12, this.masterGain, now);
  }

  /** 画圈闭合爆破 + Balatro式绳结依次升调叮咚和弦！（无视水底闷响直穿云霄！） */
  public playLoopSnap(knotCount: number, isMega: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // 收紧脆响
    this.playTone(392, 0.18, 'triangle', 0.28, this.masterGain, now);
    this.playTone(523.25, 0.25, 'triangle', 0.3, this.masterGain, now + 0.03);

    // 绳结依次升调叮咚
    const scale = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
    const steps = Math.max(1, Math.min(7, knotCount + (isMega ? 2 : 0)));
    for (let i = 0; i < steps; i++) {
      const t = now + 0.07 + i * 0.065;
      this.playTone(scale[i], 0.32, 'triangle', 0.26, this.masterGain, t);
      this.playTone(scale[i] * 2, 0.2, 'sine', 0.1, this.masterGain, t);
    }
  }

  /** 红线被剪断 / 受伤警示 */
  public playSnapBreak(isHurt = false): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isHurt ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(isHurt ? 190 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.26);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  /** 篝火借火大喷发：低沉轰鸣火浪 + 明亮爆燃和弦 */
  public playFireBurst(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.35);

    this.playTone(440, 0.28, 'triangle', 0.22, this.masterGain, now + 0.03);
    this.playTone(659.25, 0.32, 'triangle', 0.24, this.masterGain, now + 0.08);
  }

  /** 触发底部 1~8 主动信物道具音效 */
  public playGadgetCast(slotKey: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const base = 440 + slotKey * 55;
    this.playTone(base, 0.16, 'triangle', 0.22, this.masterGain, now);
    this.playTone(base * 1.5, 0.24, 'sine', 0.2, this.masterGain, now + 0.05);
  }

  /** 温暖救起居民 / 结绳成功 */
  public playRescueChime(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 0.38, 'triangle', 0.22, this.masterGain!, now + idx * 0.07);
    });
  }
}

export const sound = new SoundEngine();
