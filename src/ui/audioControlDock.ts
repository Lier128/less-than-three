import { AudioUiSnapshot, sound } from '../audio/soundEngine';
import { getPixelIconUrl } from '../render/pixelIcons';
import { GamePhase } from '../types';

/**
 * 轻量常驻黄铜音控胶囊（Spec 025）：
 * - 挂载于 #viewport-shell 外层，独立于 #hud-root 重建，拖动滑条绝不中断或闪屏；
 * - 标题/战败/通关全屏幕置左上静谧星空，战斗/篝火/终局置右下角零遮挡区域，死亡演出期间隐藏；
 * - 零 backdrop-filter、零 filter: drop-shadow、零动画 box-shadow，严格满足性能门禁。
 */
export class AudioControlDock {
  private el: HTMLElement | null = null;
  private popoverOpen = false;
  private unsubscribe: (() => void) | null = null;
  private lastPhase: GamePhase = 'title';
  private lastRenderedMuted: boolean | null = null;
  private lastTrackText = '';
  private lastMoodText = '';
  private lastTitleText = '';
  private lastBgmPct = -1;
  private lastSfxPct = -1;
  private refs: {
    pill: Element | null;
    muteBtn: HTMLButtonElement | null;
    panelBtn: HTMLButtonElement | null;
    popover: HTMLElement | null;
    trackLbl: Element | null;
    moodEl: Element | null;
    titleEl: Element | null;
    bgmSlider: HTMLInputElement | null;
    bgmVal: Element | null;
    sfxSlider: HTMLInputElement | null;
    sfxVal: Element | null;
  } = {
    pill: null,
    muteBtn: null,
    panelBtn: null,
    popover: null,
    trackLbl: null,
    moodEl: null,
    titleEl: null,
    bgmSlider: null,
    bgmVal: null,
    sfxSlider: null,
    sfxVal: null,
  };

  constructor(hostContainer: HTMLElement | null) {
    if (typeof document === 'undefined' || !hostContainer) return;

    const existing = hostContainer.querySelector('#audio-control-dock');
    if (existing) existing.remove();

    const dock = document.createElement('div');
    dock.id = 'audio-control-dock';
    dock.className = 'audio-dock pos-top-left';
    dock.innerHTML = this.buildInnerHtml(sound.getAudioSnapshot());
    hostContainer.appendChild(dock);
    this.el = dock;

    this.bindEvents();
    this.unsubscribe = sound.subscribeUi((snap) => this.syncFromSnapshot(snap));

    document.addEventListener('pointerdown', (ev) => {
      if (!this.popoverOpen || !this.el) return;
      const target = ev.target as Node | null;
      if (target && !this.el.contains(target)) {
        this.setPopoverOpen(false);
      }
    });
  }

  private safeMusicIcon(): string {
    if (typeof document === 'undefined') return '';
    return getPixelIconUrl('musicbox', 3);
  }

  private speakerSvg(muted: boolean): string {
    if (muted) {
      return `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M2 6H5.5L9.5 2.5V13.5L5.5 10H2V6Z" fill="currentColor"/>
        <path d="M11.5 5.5L14.5 10.5M14.5 5.5L11.5 10.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/>
      </svg>`;
    }
    return `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 6H5.5L9.5 2.5V13.5L5.5 10H2V6Z" fill="currentColor"/>
      <path d="M11.6 5.2C12.7 6.3 12.7 9.7 11.6 10.8M13.5 3.4C15.5 5.4 15.5 10.6 13.5 12.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/>
    </svg>`;
  }

  private buildInnerHtml(snap: AudioUiSnapshot): string {
    const bgmPct = Math.round(snap.bgmVolume * 100);
    const sfxPct = Math.round(snap.sfxVolume * 100);
    const shortTitle = snap.trackTitle.split('·')[0].trim();
    return `
      <div class="audio-dock-pill ${snap.muted ? 'is-muted' : ''}" id="audio-dock-pill">
        <button
          type="button"
          class="audio-mute-btn"
          id="btn-audio-mute"
          title="${snap.muted ? '取消静音 (M)' : '一键静音 (M)'}"
          aria-label="${snap.muted ? '取消静音' : '静音'}"
        >${this.speakerSvg(snap.muted)}</button>
        <button
          type="button"
          class="audio-track-btn"
          id="btn-audio-panel"
          title="点击展开音乐与音效音量调节"
          aria-expanded="false"
        >
          <img class="px-icon audio-mb-icon" src="${this.safeMusicIcon()}" width="12" height="12" alt="" />
          <span class="audio-track-label" id="audio-track-label">${snap.muted ? '已静音' : shortTitle}</span>
          <span class="audio-caret" aria-hidden="true">▾</span>
        </button>
      </div>
      <div class="audio-popover" id="audio-popover" style="display:none;">
        <div class="audio-pop-head">
          <span class="audio-pop-mood" id="audio-pop-mood">${snap.moodTag}</span>
          <span class="audio-pop-title" id="audio-pop-title">${snap.trackTitle}</span>
        </div>
        <label class="audio-slider-row">
          <span class="audio-slider-lbl">音乐 BGM</span>
          <input type="range" id="slider-bgm-vol" min="0" max="100" step="2" value="${bgmPct}" />
          <span class="audio-slider-val" id="val-bgm-vol">${bgmPct}%</span>
        </label>
        <label class="audio-slider-row">
          <span class="audio-slider-lbl">音效 SFX</span>
          <input type="range" id="slider-sfx-vol" min="0" max="100" step="2" value="${sfxPct}" />
          <span class="audio-slider-val" id="val-sfx-vol">${sfxPct}%</span>
        </label>
        <div class="audio-pop-foot">
          <span class="audio-pop-hint"><kbd>M</kbd> 快捷静音</span>
          <span class="audio-pop-credit">OST · PeriTune</span>
        </div>
      </div>`;
  }

  private bindEvents(): void {
    if (!this.el) return;
    this.refs = {
      pill: this.el.querySelector('#audio-dock-pill'),
      muteBtn: this.el.querySelector('#btn-audio-mute'),
      panelBtn: this.el.querySelector('#btn-audio-panel'),
      popover: this.el.querySelector('#audio-popover'),
      trackLbl: this.el.querySelector('#audio-track-label'),
      moodEl: this.el.querySelector('#audio-pop-mood'),
      titleEl: this.el.querySelector('#audio-pop-title'),
      bgmSlider: this.el.querySelector('#slider-bgm-vol'),
      bgmVal: this.el.querySelector('#val-bgm-vol'),
      sfxSlider: this.el.querySelector('#slider-sfx-vol'),
      sfxVal: this.el.querySelector('#val-sfx-vol'),
    };

    // 阻止音控区域鼠标事件穿透至战斗画布触发误击
    this.el.addEventListener('mousedown', (ev) => ev.stopPropagation());

    this.refs.muteBtn?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.refs.muteBtn?.blur();
      sound.toggleMute();
    });

    this.refs.panelBtn?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.refs.panelBtn?.blur();
      sound.unlock();
      sound.playUiHover();
      this.setPopoverOpen(!this.popoverOpen);
    });

    const bgmSlider = this.refs.bgmSlider;
    bgmSlider?.addEventListener('input', () => {
      sound.unlock();
      sound.setBgmVolume(Number(bgmSlider.value) / 100);
    });

    const sfxSlider = this.refs.sfxSlider;
    sfxSlider?.addEventListener('input', () => {
      sound.unlock();
      sound.setSfxVolume(Number(sfxSlider.value) / 100);
    });
    sfxSlider?.addEventListener('change', () => {
      sound.playUiConfirm();
    });
  }

  private setPopoverOpen(open: boolean): void {
    this.popoverOpen = open;
    if (!this.el) return;
    if (this.refs.popover) this.refs.popover.style.display = open ? 'flex' : 'none';
    if (this.refs.panelBtn) this.refs.panelBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    this.el.classList.toggle('is-open', open);
  }

  public syncPhase(phase: GamePhase): void {
    if (!this.el || phase === this.lastPhase) return;
    this.lastPhase = phase;
    const isTopLeft = phase === 'title' || phase === 'gameover' || phase === 'victory';
    const isHidden = phase === 'dying';
    this.el.classList.toggle('pos-top-left', isTopLeft);
    this.el.classList.toggle('pos-bottom-right', !isTopLeft);
    this.el.classList.toggle('is-hidden', isHidden);
    if (isHidden && this.popoverOpen) {
      this.setPopoverOpen(false);
    }
  }

  public syncFromSnapshot(snap: AudioUiSnapshot): void {
    if (!this.el) return;
    const r = this.refs;

    if (this.lastRenderedMuted !== snap.muted) {
      this.lastRenderedMuted = snap.muted;
      if (r.pill) r.pill.classList.toggle('is-muted', snap.muted);
      if (r.muteBtn) {
        r.muteBtn.innerHTML = this.speakerSvg(snap.muted);
        r.muteBtn.setAttribute('title', snap.muted ? '取消静音 (M)' : '一键静音 (M)');
      }
    }

    const shortTitle = snap.trackTitle.split('·')[0].trim();
    const trackTxt = snap.muted ? '已静音' : shortTitle;
    if (this.lastTrackText !== trackTxt) {
      this.lastTrackText = trackTxt;
      if (r.trackLbl) r.trackLbl.textContent = trackTxt;
    }

    if (this.lastMoodText !== snap.moodTag) {
      this.lastMoodText = snap.moodTag;
      if (r.moodEl) r.moodEl.textContent = snap.moodTag;
    }

    if (this.lastTitleText !== snap.trackTitle) {
      this.lastTitleText = snap.trackTitle;
      if (r.titleEl) r.titleEl.textContent = snap.trackTitle;
    }

    const bgmPct = Math.round(snap.bgmVolume * 100);
    if (this.lastBgmPct !== bgmPct) {
      this.lastBgmPct = bgmPct;
      if (r.bgmSlider && document.activeElement !== r.bgmSlider) r.bgmSlider.value = String(bgmPct);
      if (r.bgmVal) r.bgmVal.textContent = `${bgmPct}%`;
    }

    const sfxPct = Math.round(snap.sfxVolume * 100);
    if (this.lastSfxPct !== sfxPct) {
      this.lastSfxPct = sfxPct;
      if (r.sfxSlider && document.activeElement !== r.sfxSlider) r.sfxSlider.value = String(sfxPct);
      if (r.sfxVal) r.sfxVal.textContent = `${sfxPct}%`;
    }
  }

  public dispose(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.el?.remove();
    this.el = null;
  }
}
