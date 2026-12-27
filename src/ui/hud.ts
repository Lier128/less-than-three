import { sound } from '../audio/soundEngine';
import { AudioControlDock } from './audioControlDock';
import {
  AUGMENT_TIER_META,
  DUO_RESONANCE_MAP,
  SYNERGY_TAG_LABEL,
  WEAPON_FORM_MAP,
  WEAVE_RELIC_MAP,
  getNextAugmentTier,
} from '../data/buildTree';
import {
  COMPANION_MAP,
  KEEPSAKE_MAP,
  maskTextWithLovePreserved,
} from '../data/roguelikeData';
import { describeKnotBond } from '../data/knotSynergy';
import { TEST_STAGE_OPTIONS } from '../data/stages';
import { GameWorld } from '../game/gameWorld';
import { getMaxShuttlePins } from '../game/weaponActions';
import { KeepsakeId, StageId, WeaponFormId, WeaveRelicId } from '../types';
import {
  DraftTabId,
  buildDraftPreviewRibbonContent,
  buildModalHtml,
  pxImg,
} from './hudModals';
import {
  DefeatActionHandlers,
  DefeatScreenState,
  bindDefeatScreenEvents,
  createInitialDefeatState,
  handleDefeatKeyDown,
} from './defeatScreen';
import {
  PauseMenuHandlers,
  PauseMenuState,
  bindPauseMenuEvents,
  buildPauseMenuHtml,
  createInitialPauseState,
  handlePauseKeyDown,
} from './pauseMenu';
import {
  TestBenchTabId,
  TestWorkbenchState,
  applyStagePresetToWorkbench,
  bindTestWorkbenchEvents,
  buildTestWorkbenchHtml,
  createInitialTestWorkbenchState,
  syncWorkbenchFromWorld,
} from './testWorkbench';
import {
  TitleScreenState,
  bindTitleScreenEvents,
  createInitialTitleState,
  handleTitleKeyDown,
} from './titleScreen';

export class HudController {
  private root: HTMLElement;
  private world: GameWorld;
  private hoveredKeepsake: KeepsakeId | null = null;
  private hoveredRelic: WeaveRelicId | null = null;
  private selectedKnotForSwap: number | null = null;
  private draftTab: DraftTabId = 'gift';
  private titleState: TitleScreenState = createInitialTitleState();
  private defeatState: DefeatScreenState = createInitialDefeatState();
  private audioDock: AudioControlDock | null = null;
  private pauseState: PauseMenuState = createInitialPauseState();
  private ingameBenchState: TestWorkbenchState = createInitialTestWorkbenchState();
  private lastPhase = '';
  private lastPaused = false;
  private lastWorkbenchOpen = false;
  private lastStructuralKey = '';

  // 缓存高频局部刷新 DOM 引用，避免每 0.15s 执行多次 querySelector 与冗余 DOM 写操作
  private domCache: {
    timerEl: Element | null;
    progressFill: HTMLElement | null;
    subEl: Element | null;
    spoolEl: Element | null;
    shieldHeartBadge: HTMLElement | null;
    shieldHeartVal: Element | null;
    loveEmpowerBadge: HTMLElement | null;
    rmbSkillPill: HTMLElement | null;
    logBox: HTMLElement | null;
    logCode: Element | null;
    silkEl: HTMLElement | null;
    dashPill: HTMLElement | null;
    tapeEl: HTMLElement | null;
    whisperEl: HTMLElement | null;
  } = {
    timerEl: null,
    progressFill: null,
    subEl: null,
    spoolEl: null,
    shieldHeartBadge: null,
    shieldHeartVal: null,
    loveEmpowerBadge: null,
    rmbSkillPill: null,
    logBox: null,
    logCode: null,
    silkEl: null,
    dashPill: null,
    tapeEl: null,
    whisperEl: null,
  };

  constructor(root: HTMLElement, world: GameWorld) {
    this.root = root;
    this.world = world;
    this.audioDock = new AudioControlDock(root.parentElement ?? root);
    this.world.onHudDirty = () => this.onWorldHudDirty();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        try {
          // 过滤长按自动连发，防止战斗中按住 W/S/Space 在切幕瞬间连环触发菜单切换或返回主画面
          if (e.repeat) return;
          if (this.world.phase === 'title') {
            const res = handleTitleKeyDown(e.code, this.world, this.titleState);
            if (res.handled) {
              e.preventDefault();
              e.stopImmediatePropagation();
              if (res.needsRender) this.render();
            }
            return;
          }
          if (this.world.phase === 'gameover') {
            const res = handleDefeatKeyDown(
              e.code,
              this.world,
              this.defeatState,
              this.getDefeatHandlers()
            );
            if (res.handled) {
              e.preventDefault();
              e.stopImmediatePropagation();
              if (res.needsRender) this.render();
            }
            return;
          }
          if (this.world.testWorkbenchOpen) {
            if (e.code === 'Escape') {
              e.preventDefault();
              e.stopImmediatePropagation();
              this.world.setTestWorkbenchOpen(false);
              return;
            }
            if (e.code === 'Tab') {
              e.preventDefault();
              e.stopImmediatePropagation();
              const order: TestBenchTabId[] = ['stage', 'talents', 'blessings'];
              this.ingameBenchState.tab =
                order[(order.indexOf(this.ingameBenchState.tab) + 1) % order.length];
              sound.playGraze();
              this.render();
              return;
            }
            if (e.code === 'KeyG') {
              e.preventDefault();
              e.stopImmediatePropagation();
              this.ingameBenchState.godMode = !this.ingameBenchState.godMode;
              sound.playGraze();
              this.render();
              return;
            }
            if (e.code === 'Enter') {
              e.preventDefault();
              e.stopImmediatePropagation();
              this.applyIngameWorkbenchAndClose();
              return;
            }
            return;
          }
          if (this.world.paused) {
            const res = handlePauseKeyDown(
              e.code,
              this.world,
              this.pauseState,
              this.getPauseHandlers()
            );
            if (res.handled) {
              e.preventDefault();
              e.stopImmediatePropagation();
              if (res.needsRender) this.render();
            }
            return;
          }
          if (this.world.canOpenPauseMenu()) {
            if (e.code === 'Escape') {
              e.preventDefault();
              e.stopImmediatePropagation();
              this.pauseState.focusIndex = 0;
              this.world.setPaused(true);
              return;
            }
            if (e.code === 'KeyB' && this.world.testMode && this.world.phase !== 'draft') {
              e.preventDefault();
              e.stopImmediatePropagation();
              this.openIngameWorkbench();
            }
          }
        } catch (err) {
          console.error('[WEIPAI] HUD keydown recovered:', err);
        }
      });
    }
    this.render();
  }

  private computeStructuralKey(): string {
    const w = this.world;
    const knotsSig = w.knots.map((k) => `${k.companionId}:${k.keepsakeId ?? ''}:${k.stars}`).join(',');
    const ksSig = Array.from(w.bodyKeepsakes).join(',');
    const relSig = Array.from(w.relics)
      .map((r) => `${r}:${w.getRelicTier(r) ?? 's'}`)
      .join(',');
    const duoSig = w.activeDuos.join(',');
    const draftSig =
      w.phase === 'draft'
        ? `${w.draftStep}|${this.draftTab}|${w.draftTier}|${w.draftRelicPicksLeft}|${w.draftRelicChoices.join(',')}|${w.draftCardRerolled.join(',')}|${w.workshopBoughtThisNight}|${w.currentDraftCompanion ?? ''}|${w.giftCeremony?.keepsakeId ?? ''}`
        : '';
    const finSig =
      w.phase === 'finale_p2_knot' || w.phase === 'finale_p3_heart'
        ? `${w.finaleP2Sub}|${w.finaleSilenceStage}|${w.finaleP3Sub}|${w.finaleLoveWordStage}|${w.finaleReturnSpeaker?.name ?? ''}`
        : '';
    const sealSig = `${w.loveSeals.wo ? 1 : 0}${w.loveSeals.ai ? 1 : 0}${w.loveSeals.ni ? 1 : 0}`;
    const testSig = `${w.testMode ? 1 : 0}${w.godMode ? 1 : 0}${w.testKeepSenses ? 1 : 0}${w.paused ? 1 : 0}${w.testWorkbenchOpen ? 1 : 0}`;
    return `${w.phase}|${w.wave}|${w.stage.id}|${w.hearts}/${w.maxHearts}|${w.driedFlowers}|${w.weapon}|${w.stagePortal.active ? 1 : 0}|${w.overtimeBossLock ? 1 : 0}|${this.selectedKnotForSwap ?? -1}|${w.hasSenseActive('pen') ? 1 : 0}|${w.hasSenseActive('watch') ? 1 : 0}|${sealSig}|${testSig}|${w.nightMemoryBanner?.text ?? ''}|${knotsSig}|${ksSig}|${relSig}|${duoSig}|${draftSig}|${finSig}`;
  }

  private syncVictoryCurtainClassInPlace(): boolean {
    const curtainEl = this.root.querySelector('#victory-curtain-screen') as HTMLElement | null;
    if (!curtainEl) return false;
    const expected = `victory-curtain-screen stage-${this.world.victoryCurtainStage}`;
    if (curtainEl.className !== expected) {
      curtainEl.className = expected;
    }
    return true;
  }

  private onWorldHudDirty(): void {
    const w = this.world;
    // 通关全屏落幕阶段切变时原地切换 class，杜绝 DOM 重建闪烁、确保标题渐隐过渡丝滑！
    if (w.phase === 'victory' && this.lastPhase === 'victory') {
      if (this.syncVictoryCurtainClassInPlace()) return;
    }
    // 战斗中若仅发生射针/收线/滑闪/护盾/冷却等高频数值变化（结构签名未变），仅做零重建就地刷新！
    if (w.phase === 'playing' || w.phase === 'finale_p1') {
      const nextKey = this.computeStructuralKey();
      if (nextKey === this.lastStructuralKey) {
        this.tickClockOnly();
        return;
      }
    }
    this.render();
  }

  private refreshDomCache(): void {
    const logBox = this.root.querySelector('#robot-terminal-box') as HTMLElement | null;
    const shieldHeartBadge = this.root.querySelector('#yarn-shield-heart-badge') as HTMLElement | null;
    this.domCache = {
      timerEl: this.root.querySelector('#clock-timer-val'),
      progressFill: this.root.querySelector('#dawn-progress-fill') as HTMLElement | null,
      subEl: this.root.querySelector('#clock-sub-val'),
      spoolEl: this.root.querySelector('#live-spool-growth'),
      shieldHeartBadge,
      shieldHeartVal: shieldHeartBadge?.querySelector('.shield-heart-sec') ?? null,
      loveEmpowerBadge: this.root.querySelector('#love-empower-badge') as HTMLElement | null,
      rmbSkillPill: this.root.querySelector('#rmb-skill-pill') as HTMLElement | null,
      logBox,
      logCode: logBox?.querySelector('#robot-log-code') ?? null,
      silkEl: this.root.querySelector('#silk-immunity-box') as HTMLElement | null,
      dashPill: this.root.querySelector('#dash-live-pill') as HTMLElement | null,
      tapeEl: this.root.querySelector('#night-memory-tape') as HTMLElement | null,
      whisperEl: this.root.querySelector('#opening-whisper-bar') as HTMLElement | null,
    };
  }

  private formatRmbSkillLabel(): { text: string; ready: boolean } {
    const w = this.world;
    const cd = w.activeCds.pen;
    const ready = cd <= 0.06;
    if (w.weapon === 'loop_scarf' || w.usesScarf) {
      return {
        text: ready ? '右键 封口' : `封口 ${cd.toFixed(1)}s`,
        ready,
      };
    }
    if (w.weapon === 'taut_fist') {
      return {
        text: ready ? '右键 雷拳' : `雷拳 ${cd.toFixed(1)}s`,
        ready,
      };
    }
    if (w.tetheredNeedles.length > 0) {
      return {
        text: ready ? '右键 雷收' : `右键 收线`,
        ready: true,
      };
    }
    return {
      text: ready ? '右键 雷收' : `雷收 ${cd.toFixed(1)}s`,
      ready,
    };
  }

  private formatSingleLineLog(codeLine: string, overrideLine?: string): string {
    if (overrideLine && overrideLine.trim().length > 0) {
      return overrideLine.replace(/^>\s*/, '').trim();
    }
    return codeLine.replace(/^\[[^\]]+\]\s*/, '').trim();
  }

  public tickClockOnly(): void {
    const w = this.world;
    if (w.phase === 'victory') {
      this.syncVictoryCurtainClassInPlace();
      return;
    }
    const c = this.domCache;

    if (c.timerEl) {
      let txt = '';
      let isOvertime = false;
      if (w.phase === 'gameover') {
        txt = this.maskText('长夜微寒 · 休眠');
      } else if (w.phase === 'finale_p2_knot') {
        txt =
          w.finaleP2Sub === 'await_uninstall_hold'
            ? '长按卸载 <3 核心'
            : w.playerFrozenStatue
            ? 'UNIT-143 已关机'
            : '绕她织完最后圆环';
      } else if (w.phase === 'finale_p3_heart') {
        txt =
          w.finaleP3Sub === 'player_weave_heart'
            ? '亲手画出全屏 <3'
            : w.finaleP3Sub === 'heart_decode'
            ? '我 爱 你 <3'
            : '众爱归流 · 复苏';
      } else if (w.phase === 'finale_p1') {
        const pct = Math.max(0, Math.ceil((w.bossHp / Math.max(1, w.bossMaxHp)) * 100));
        const pLabel =
          w.finaleBoss.phase === 3
            ? `终幕圣像 ${pct}%`
            : w.finaleBoss.phase === 2
            ? `二阶圣像 ${pct}%`
            : `永冬圣像 ${pct}%`;
        txt = this.maskText(pLabel);
        isOvertime = w.finaleBoss.phase >= 2;
      } else if (w.stagePortal.active) {
        txt = this.maskText('★ 步入传送门');
        isOvertime = false;
      } else {
        const rem = w.getRemainingEnemiesCount();
        const liveBossCount = w.enemies.filter((e) => e.isMiniBoss && e.hp > 0).length;
        const bossTag = liveBossCount >= 2 ? '双强敌' : liveBossCount === 1 ? '强敌' : '寒影';
        if (!w.hasSenseActive('watch')) {
          txt = this.maskText(`${bossTag} ??`);
        } else {
          txt = this.maskText(`${bossTag} ${rem}`);
        }
        isOvertime = liveBossCount > 0;
      }
      if (c.timerEl.textContent !== txt) c.timerEl.textContent = txt;
      c.timerEl.classList.toggle('overtime', isOvertime);
      c.timerEl.classList.toggle('portal-ready', w.stagePortal.active);
    }

    if (c.progressFill) {
      const ratio =
        w.phase === 'finale_p3_heart'
          ? 1
          : w.phase === 'finale_p2_knot'
          ? 0.94
          : w.getStageClearRatio();
      const nextTransform = `scaleX(${ratio.toFixed(3)})`;
      if (c.progressFill.style.transform !== nextTransform) {
        c.progressFill.style.transform = nextTransform;
      }
    }

    if (c.subEl) {
      const comboTxt = w.comboCount >= 2 ? ` · ×${w.comboCount}` : '';
      const txt = `驱散 ${w.totalKills}${comboTxt}`;
      if (c.subEl.textContent !== txt) c.subEl.textContent = txt;
    }

    if (c.spoolEl) {
      let txt = '';
      if (w.weapon === 'loop_scarf' || w.usesScarf) {
        txt = w.weaveSlideCd > 0.08 ? `织步 ${w.weaveSlideCd.toFixed(1)}s` : '织步就绪';
      } else if (w.weapon === 'taut_fist') {
        if (w.isChargingFist) {
          const pct = Math.round(
            Math.min(1, w.fistChargeTime / Math.max(0.1, w.fistChargeMaxHold)) * 100
          );
          txt = pct >= 100 ? '★ 满蓄!' : `蓄力 ${pct}%`;
        } else {
          txt = w.fistAttackCd > 0.08 ? `收拳 ${w.fistAttackCd.toFixed(1)}s` : '左键蓄拳';
        }
      } else {
        const maxPins = getMaxShuttlePins(w);
        txt = `针 ${w.tetheredNeedles.length}/${maxPins}`;
      }
      if (c.spoolEl.textContent !== txt) c.spoolEl.textContent = txt;
    }

    const hasShield = w.yarnShieldTimer > 0.05;
    if (c.shieldHeartBadge) {
      if (hasShield) {
        if (c.shieldHeartBadge.style.display !== 'inline-flex') {
          c.shieldHeartBadge.style.display = 'inline-flex';
        }
        const secTxt = `盾 ${w.yarnShieldTimer.toFixed(1)}s`;
        if (c.shieldHeartVal && c.shieldHeartVal.textContent !== secTxt) {
          c.shieldHeartVal.textContent = secTxt;
        }
      } else if (c.shieldHeartBadge.style.display !== 'none') {
        c.shieldHeartBadge.style.display = 'none';
      }
    }

    if (c.loveEmpowerBadge) {
      const hasLove = w.loveEmpowerTimer > 0.05;
      const wantDisplay = hasLove ? 'inline-flex' : 'none';
      if (c.loveEmpowerBadge.style.display !== wantDisplay) {
        c.loveEmpowerBadge.style.display = wantDisplay;
      }
    }

    if (c.rmbSkillPill) {
      const rmb = this.formatRmbSkillLabel();
      const masked = this.maskText(rmb.text);
      if (c.rmbSkillPill.textContent !== masked) c.rmbSkillPill.textContent = masked;
      c.rmbSkillPill.classList.toggle('ready', rmb.ready);
      c.rmbSkillPill.classList.toggle('cooling', !rmb.ready);
    }

    // 精简单行暖木讯息条（悬停信物时自动退让）
    if (c.logBox) {
      const latest = w.systemLogs[w.systemLogs.length - 1];
      if (
        latest &&
        !this.hoveredKeepsake &&
        w.phase !== 'title' &&
        w.phase !== 'draft' &&
        w.phase !== 'dying' &&
        w.phase !== 'gameover' &&
        !(w.phase === 'finale_p2_knot' && w.finaleP2Sub !== 'shrinking') &&
        !(w.phase === 'finale_p3_heart' && w.finaleReturnSpeaker)
      ) {
        if (c.logBox.style.display !== 'flex') c.logBox.style.display = 'flex';
        const op = Math.min(1, latest.life / 0.7).toFixed(2);
        if (c.logBox.style.opacity !== op) c.logBox.style.opacity = op;
        const cls = `brass-ticker-strip ${latest.tone}`;
        if (c.logBox.className !== cls) c.logBox.className = cls;
        const singleTxt = this.maskText(this.formatSingleLineLog(latest.codeLine, latest.overrideLine));
        if (c.logCode && c.logCode.textContent !== singleTxt) c.logCode.textContent = singleTxt;
      } else if (c.logBox.style.display !== 'none') {
        c.logBox.style.display = 'none';
      }
    }

    if (c.silkEl) {
      if (w.yarnCutImmunityTimer > 0) {
        if (c.silkEl.style.display !== 'flex') c.silkEl.style.display = 'flex';
        const txt = `金丝护线 ${w.yarnCutImmunityTimer.toFixed(1)}s`;
        if (c.silkEl.textContent !== txt) c.silkEl.textContent = txt;
      } else if (c.silkEl.style.display !== 'none') {
        c.silkEl.style.display = 'none';
      }
    }

    if (c.dashPill) {
      let show = false;
      let txt = '';
      let cls = 'dash-live-pill';
      if (w.chargeDashTimer > 0) {
        show = true;
        cls = 'dash-live-pill invincible';
        txt = '破阵无敌冲锋！';
      } else if (w.chargeRatio > 0) {
        show = true;
        cls = 'dash-live-pill charging';
        const pct = Math.round(w.chargeRatio * 100);
        txt = pct >= 100 ? '满蓄！松开冲锋' : `蓄力 ${pct}%`;
      } else if (w.dashCd > 0.08) {
        show = true;
        txt = `轻跃 ${w.dashCd.toFixed(1)}s`;
      }
      if (show) {
        if (c.dashPill.style.display !== 'flex') c.dashPill.style.display = 'flex';
        if (c.dashPill.className !== cls) c.dashPill.className = cls;
        if (c.dashPill.textContent !== txt) c.dashPill.textContent = txt;
      } else if (c.dashPill.style.display !== 'none') {
        c.dashPill.style.display = 'none';
      }
    }

    if (c.tapeEl) {
      if (
        w.nightMemoryBanner &&
        (w.phase === 'playing' || w.phase === 'finale_p1') &&
        w.systemLogs.length === 0 &&
        !this.hoveredKeepsake
      ) {
        if (c.tapeEl.style.display !== 'flex') c.tapeEl.style.display = 'flex';
        const fade = Math.min(1, w.nightMemoryBanner.timer / 0.8).toFixed(2);
        if (c.tapeEl.style.opacity !== fade) c.tapeEl.style.opacity = fade;
      } else if (c.tapeEl.style.display !== 'none') {
        c.tapeEl.style.display = 'none';
      }
    }

    if (c.whisperEl) {
      if (
        w.phase === 'playing' &&
        w.wave === 1 &&
        w.openingWhisperTimer > 0 &&
        w.systemLogs.length === 0 &&
        !this.hoveredKeepsake
      ) {
        if (c.whisperEl.style.display !== 'flex') c.whisperEl.style.display = 'flex';
        const op = Math.min(1, w.openingWhisperTimer / 0.85).toFixed(2);
        if (c.whisperEl.style.opacity !== op) c.whisperEl.style.opacity = op;
      } else if (c.whisperEl.style.display !== 'none') {
        c.whisperEl.style.display = 'none';
      }
    }
  }

  private maskText(text: string): string {
    return maskTextWithLovePreserved(text, this.world.hasSenseActive('pen'));
  }

  public render(): void {
    const w = this.world;
    if (w.phase === 'draft' && this.lastPhase !== 'draft') {
      this.draftTab = 'gift';
      this.hoveredRelic = null;
    }
    if (w.phase === 'gameover' && this.lastPhase !== 'gameover') {
      this.defeatState.focusIndex = 0;
    }
    if (w.paused && !this.lastPaused) {
      this.pauseState.focusIndex = 0;
    }
    if (w.testWorkbenchOpen && !this.lastWorkbenchOpen) {
      syncWorkbenchFromWorld(w, this.ingameBenchState);
    }
    this.lastPhase = w.phase;
    this.lastPaused = w.paused;
    this.lastWorkbenchOpen = w.testWorkbenchOpen;
    this.audioDock?.syncPhase(w.phase);
    const emptyCount = 8 - w.bodyKeepsakes.size;

    // 纯像素红心（彻底告别系统字符 ♥♡！）
    let heartsHtml = '';
    for (let i = 0; i < w.maxHearts; i++) {
      heartsHtml += pxImg(i < w.hearts ? 'heart' : 'heart_empty', 16);
    }

    // 顶栏同行护符：精简为头像 + 短名 + 星级 + 信物宝石，悬停展示完整羁绊详情
    let plaquesHtml = '';
    for (let i = 0; i < 5; i++) {
      const knot = w.knots[i];
      if (knot) {
        const comp = COMPANION_MAP[knot.companionId];
        const ks = knot.keepsakeId ? KEEPSAKE_MAP[knot.keepsakeId] : null;
        const bond = ks ? describeKnotBond(knot.companionId, ks.id) : null;
        const isSelected = this.selectedKnotForSwap === i;
        plaquesHtml += `
          <div class="talisman-plaque ${isSelected ? 'selected' : ''}" data-knot-idx="${i}"
               title="${comp.name}：${comp.effectDesc}${bond && ks ? ` | ${ks.name} ${bond.detailDesc}` : ''}">
            <span class="talisman-rivet"></span>
            <div class="talisman-icon-frame"><img class="talisman-char-img" src="${comp.spriteUrl}" width="24" height="24" alt="${comp.name}" /></div>
            <div class="talisman-meta">
              <div class="talisman-name">${this.maskText(comp.name)}</div>
            </div>
            ${
              ks
                ? `<div class="talisman-socket-gem" title="已赠信物：${ks.name}">${pxImg(ks.icon, 12)}</div>`
                : ''
            }
            <span class="talisman-stars">${'★'.repeat(knot.stars)}</span>
          </div>`;
      } else {
        plaquesHtml += `<div class="talisman-ring-dot" title="同行空扣 ${i + 1}：破冰传递暖意后挂牌"></div>`;
      }
    }

    const weaponDef = WEAPON_FORM_MAP[w.weapon];
    const rmbInfo = this.formatRmbSkillLabel();
    const hasShieldNow = w.yarnShieldTimer > 0.05;
    const latestLog = w.systemLogs[w.systemLogs.length - 1];
    const showLogNow =
      !!latestLog &&
      w.phase !== 'title' &&
      w.phase !== 'draft' &&
      w.phase !== 'dying' &&
      w.phase !== 'victory' &&
      w.phase !== 'gameover';

    const showOpeningWhisper =
      w.phase === 'playing' &&
      w.wave === 1 &&
      w.openingWhisperTimer > 0 &&
      w.systemLogs.length === 0 &&
      !this.hoveredKeepsake;

    const dawnRatio =
      w.phase === 'finale_p3_heart'
        ? 1
        : w.phase === 'finale_p2_knot'
        ? 0.94
        : w.getStageClearRatio();
    const hasBossMarker = !w.isFinale && !!w.stage.miniBossKind;
    const hasSecondBossMarker = !w.isFinale && !!w.stage.secondMiniBossKind;
    const stageStars = '★'.repeat(w.stage.difficultyStars);
    const liveWeaponMetric =
      w.weapon === 'loop_scarf' || w.usesScarf
        ? w.weaveSlideCd > 0.08
          ? `织步 ${w.weaveSlideCd.toFixed(1)}s`
          : '织步就绪'
        : w.weapon === 'taut_fist'
        ? w.isChargingFist
          ? `蓄力 ${Math.round(
              Math.min(1, w.fistChargeTime / Math.max(0.1, w.fistChargeMaxHold)) * 100
            )}%`
          : '左键蓄拳'
        : `针 ${w.tetheredNeedles.length}/${getMaxShuttlePins(w)}`;

    const ownedRelicIconsHtml = Array.from(w.relics)
      .map((rId) => {
        const def = WEAVE_RELIC_MAP[rId];
        const tier = w.getRelicTier(rId) ?? 'silver';
        const tMeta = AUGMENT_TIER_META[tier];
        return `
          <div class="hud-aug-badge tier-${tier}" data-hud-relic="${rId}">
            <img src="${def.iconImg}" width="24" height="24" alt="${def.name}" />
            <span class="hud-aug-pip tier-${tier}">${tMeta.roman}</span>
          </div>`;
      })
      .join('');

    const duoHudRow =
      w.activeDuos.length > 0 || w.relics.size > 0
        ? `<div class="relic-hud-row">
             <div class="hud-augment-tray">${ownedRelicIconsHtml}</div>
             ${w.activeDuos
               .map(
                 (id) =>
                   `<span class="duo-mini-tag" title="${DUO_RESONANCE_MAP[id].desc}">★${DUO_RESONANCE_MAP[id].name}</span>`
               )
               .join('')}
           </div>`
        : '';

    const testDockHtml =
      w.testMode &&
      (w.phase === 'playing' ||
        w.phase === 'finale_p1' ||
        w.phase === 'finale_p2_knot' ||
        w.phase === 'finale_p3_heart')
        ? `
      <div class="oak-panel test-mode-dock" id="test-mode-dock">
        <div class="test-dock-row">
          <button
            type="button"
            class="test-dock-btn workbench"
            id="btn-test-workbench"
            title="随时调整天赋（红线织法）与旅人/信物祝福（快捷键 B）"
          >
            <img class="test-dock-emblem" src="./assets/ui/test_bench_emblem.png" width="14" height="14" alt="" />
            <span>天赋/祝福</span>
          </button>
          <button
            type="button"
            class="test-dock-btn ${w.godMode ? 'is-god-on' : ''}"
            id="btn-test-toggle-god"
            title="点击随时开关无敌模式（免疫一切伤害与失温反噬）"
          >${w.godMode ? '★ 无敌：开' : '无敌：关'}</button>
        </div>
        <div class="test-dock-row">
          <select class="test-dock-select" id="select-test-stage" aria-label="切换测试关卡">
            ${TEST_STAGE_OPTIONS.map(
              (opt) =>
                `<option value="${opt.stageId}" ${w.stage.id === opt.stageId ? 'selected' : ''}>${opt.nightLabel} · ${opt.name}</option>`
            ).join('')}
          </select>
          ${
            w.phase === 'finale_p1'
              ? `<button type="button" class="test-dock-btn accent" id="btn-test-defeat-boss" title="直接击碎终局圣像以体验 Boss 击败后的全屏落幕演出">⚡ 破圣像</button>`
              : ''
          }
        </div>
      </div>`
        : '';

    const exitBtnHtml = (extraClass = '') => `
      <button
        type="button"
        class="hud-exit-btn ${extraClass}"
        id="btn-hud-exit"
        title="暂停与退出 · 切换游玩模式或选择其他关卡 (ESC)"
        aria-label="退出与切换菜单"
      >
        <img class="hud-exit-icon" src="./assets/ui/hud_exit_btn.png" width="34" height="34" alt="" />
        <span class="hud-exit-label">${this.maskText('退出')}</span>
        <span class="hud-exit-esc">ESC</span>
      </button>`;

    const combatHudHtml =
      w.phase === 'title' || w.phase === 'dying' || w.phase === 'victory' || w.phase === 'gameover'
        ? ''
        : `
      <div class="hud-top-left">
        <div class="oak-panel status-badge">
          <div class="status-top-line">
            <div class="hearts-shield-group">
              <div class="hearts-px-row" title="心灯生命 ${w.hearts}/${w.maxHearts}">${heartsHtml}</div>
              ${
                w.godMode
                  ? `<span class="god-mode-heart-badge" title="测试无敌模式生效中：免疫一切伤害">★ 无敌</span>`
                  : ''
              }
              <div class="shield-heart-badge" id="yarn-shield-heart-badge" style="display:${
                hasShieldNow ? 'inline-flex' : 'none'
              };" title="织绒护盾激活中：抵挡下一次伤害">
                ${pxImg('shield_silk', 12)}<span class="shield-heart-sec">盾 ${w.yarnShieldTimer.toFixed(1)}s</span>
              </div>
              <span class="love-empower-pill" id="love-empower-badge" style="display:${
                w.loveEmpowerTimer > 0.05 ? 'inline-flex' : 'none'
              };" title="传爱炽光：下次核心爆发附带玫瑰暖金破甲爆破">♥ 传爱</span>
            </div>
            <div class="flower-purse-badge" title="冬日干花：用于织法重随与篝火补给">
              ${pxImg('flower', 14)}<span>×${w.driedFlowers}</span>
            </div>
          </div>
          <div class="status-mid-line">
            <span class="doctrine-crest" title="${weaponDef.name}">
              ${pxImg(weaponDef.icon, 12)} ${weaponDef.name.split('·')[0].trim()}
            </span>
            <span class="spool-metric" id="live-spool-growth">${liveWeaponMetric}</span>
            <div class="rmb-skill-pill ${rmbInfo.ready ? 'ready' : 'cooling'}" id="rmb-skill-pill" title="右键触发武器专属雷切特技">
              ${this.maskText(rmbInfo.text)}
            </div>
            ${
              emptyCount > 0
                ? `<span class="keepsake-mini-pill lit" title="已赠出 ${emptyCount}/8 件信物">${pxImg('heart', 10)}+${emptyCount}</span>`
                : ''
            }
          </div>
          ${duoHudRow}
          <div class="silk-immunity-pill" id="silk-immunity-box" style="display:${
            w.yarnCutImmunityTimer > 0 ? 'flex' : 'none'
          };">
            金丝护线 ${w.yarnCutImmunityTimer.toFixed(1)}s
          </div>
          <div class="dash-live-pill" id="dash-live-pill" style="display:none;"></div>
        </div>

        <div class="talisman-rack ${w.knots.length > 0 ? 'has-knots' : ''}">
          ${plaquesHtml}
        </div>
      </div>

      <div class="brass-ticker-strip ${latestLog?.tone ?? 'boot'}" id="robot-terminal-box" style="display:${
        showLogNow ? 'flex' : 'none'
      };">
        <div class="brass-ticker-icon">${pxImg(latestLog?.tone === 'love' ? 'heart' : 'gear', 12)}</div>
        <div class="brass-ticker-copy">
          <div class="robot-log-code" id="robot-log-code">${
            latestLog ? this.maskText(this.formatSingleLineLog(latestLog.codeLine, latestLog.overrideLine)) : ''
          }</div>
        </div>
      </div>

      <div class="hud-top-right-cluster">
        <div class="oak-panel hud-top-right">
          <div class="stage-meta-line">
            <span class="stage-name-txt" title="${w.stage.mechanicHint}">${this.maskText(w.isFinale ? '山顶天文台' : `第 ${w.wave} 夜 · ${w.stage.name}`)}</span>
            <span class="stage-diff-stars" title="当夜险境等级">${stageStars}</span>
          </div>
          <div class="clock-main-line">
            <span class="clock-timer ${w.stagePortal.active ? 'portal-ready' : w.enemies.some((e) => e.isMiniBoss && e.hp > 0) ? 'overtime' : ''}" id="clock-timer-val">${
              this.maskText(
                w.phase === 'finale_p3_heart'
                  ? w.finaleP3Sub === 'heart_decode'
                    ? '我 爱 你 <3'
                    : '众爱归流'
                  : w.phase === 'finale_p2_knot'
                  ? w.finaleP2Sub === 'await_uninstall_hold'
                    ? '长按卸载 <3'
                    : '最后红环'
                  : w.phase === 'finale_p1'
                  ? `永冬圣像 ${Math.max(0, Math.ceil((w.bossHp / Math.max(1, w.bossMaxHp)) * 100))}%`
                  : w.stagePortal.active
                  ? '★ 步入传送门'
                  : !w.hasSenseActive('watch')
                  ? '寒影 ??'
                  : `寒影 ${w.getRemainingEnemiesCount()}`
              )
            }</span>
            <span class="clock-sub" id="clock-sub-val">${this.maskText(`驱散 ${w.totalKills}`)}</span>
          </div>
          <div class="dawn-progress-row" title="清剿进度 · 全歼寒影开启破晓传送门">
            <div class="dawn-progress-track">
              <div class="dawn-progress-fill" id="dawn-progress-fill" style="transform:scaleX(${dawnRatio.toFixed(3)});"></div>
              ${hasBossMarker ? `<span class="dawn-boss-tick" style="left:${hasSecondBossMarker ? '36%' : '42%'};"></span>` : ''}
              ${hasSecondBossMarker ? '<span class="dawn-boss-tick second" style="left:72%;"></span>' : ''}
            </div>
            <div class="love-seal-inline" title="三字心印：我 · 爱 · 你">
              <span class="love-seal-chip ${w.loveSeals.wo ? 'lit' : ''}">我</span>
              <span class="love-seal-chip ${w.loveSeals.ai ? 'lit' : ''}">爱</span>
              <span class="love-seal-chip ${w.loveSeals.ni ? 'lit' : ''}">你</span>
            </div>
          </div>
        </div>
        ${w.phase !== 'draft' ? exitBtnHtml() : ''}
      </div>

      <div class="night-memory-tape" id="night-memory-tape" style="display:${
        w.nightMemoryBanner &&
        (w.phase === 'playing' || w.phase === 'finale_p1') &&
        w.systemLogs.length === 0
          ? 'flex'
          : 'none'
      };">
        ${pxImg('heart', 13)}
        <span>${w.nightMemoryBanner ? this.maskText(w.nightMemoryBanner.text) : ''}</span>
      </div>

      <div class="opening-whisper-bar" id="opening-whisper-bar" style="display:${
        showOpeningWhisper ? 'flex' : 'none'
      };">
        ${pxImg('heart', 13)}
        <span>裹紧红围巾，一圈一圈把暖意带回山顶吧。</span>
      </div>`;

    const draftFloatingExitHtml =
      w.phase === 'draft' && !w.paused && !w.testWorkbenchOpen ? exitBtnHtml('draft-floating') : '';
    const ingameWorkbenchHtml = w.testWorkbenchOpen
      ? buildTestWorkbenchHtml(w, this.ingameBenchState, 'ingame')
      : '';
    const pauseOverlayHtml = w.paused ? buildPauseMenuHtml(w, this.pauseState) : '';

    this.root.innerHTML = `
      ${combatHudHtml}
      ${testDockHtml}
      ${buildModalHtml(w, this.draftTab, this.hoveredKeepsake, this.titleState, this.defeatState)}
      ${draftFloatingExitHtml}
      ${ingameWorkbenchHtml}
      ${pauseOverlayHtml}
    `;

    this.lastStructuralKey = this.computeStructuralKey();
    this.refreshDomCache();
    this.bindEvents();
  }

  private openIngameWorkbench(): void {
    if (!this.world.testMode || !this.world.canOpenPauseMenu()) return;
    syncWorkbenchFromWorld(this.world, this.ingameBenchState);
    this.world.setTestWorkbenchOpen(true);
  }

  private applyIngameWorkbenchAndClose(): void {
    const b = this.ingameBenchState;
    this.world.applyTestBuildLive({
      weapon: this.world.weapon,
      godMode: b.godMode,
      customRelics: b.relics.map((r) => ({ ...r })),
      customBlessings: b.blessings.map((k) => ({ ...k })),
      keepSensesIntact: b.keepSensesIntact,
      maxHearts: b.maxHearts,
      driedFlowers: b.driedFlowers,
      stageId: b.stageId,
    });
    this.world.setTestWorkbenchOpen(false);
  }

  private getPauseHandlers(): PauseMenuHandlers {
    const w = this.world;
    return {
      onResume: () => {
        w.setPaused(false);
      },
      onOpenWorkbench: () => {
        this.openIngameWorkbench();
      },
      onRestart: () => {
        w.paused = false;
        if (w.testMode) {
          const cfg = w.lastTestConfig ?? w.snapshotTestConfig();
          w.startTestRun(cfg);
        } else {
          w.startNewRun(w.quickJudgeMode);
        }
      },
      onGotoTest: () => {
        if (w.testMode) {
          syncWorkbenchFromWorld(w, this.titleState.testBench);
          this.titleState.testStageId = this.titleState.testBench.stageId;
          this.titleState.testGodMode = this.titleState.testBench.godMode;
        }
        this.titleState.view = 'test';
        w.exitToTitle();
      },
      onGotoLoadout: () => {
        this.titleState.selectedQuickMode = w.quickJudgeMode;
        this.titleState.view = 'loadout';
        w.exitToTitle();
      },
      onGotoHome: () => {
        this.titleState.view = 'home';
        this.titleState.focusIndex = 0;
        w.exitToTitle();
      },
      rerender: () => this.render(),
    };
  }

  private getDefeatHandlers(): DefeatActionHandlers {
    const w = this.world;
    return {
      onRetryFinale: () => {
        w.hearts = Math.max(3, w.maxHearts);
        w.beginWave(w.maxWaves + 1);
      },
      onRetrySame: () => {
        if (w.testMode) {
          const cfg = w.lastTestConfig ?? {
            stageId: w.testStartStage,
            godMode: w.godMode,
            weapon: w.weapon,
          };
          w.startTestRun(cfg);
        } else {
          w.startNewRun(w.quickJudgeMode);
        }
      },
      onBackTitle: () => {
        this.titleState.view = 'home';
        this.titleState.focusIndex = 0;
        w.exitToTitle();
      },
      rerender: () => this.render(),
    };
  }

  private bindEvents(): void {
    const w = this.world;
    bindTitleScreenEvents(this.root, w, this.titleState, {
      rerender: () => this.render(),
    });
    bindDefeatScreenEvents(this.root, w, this.defeatState, this.getDefeatHandlers());
    bindPauseMenuEvents(this.root, w, this.pauseState, this.getPauseHandlers());
    if (w.testWorkbenchOpen) {
      bindTestWorkbenchEvents(this.root, w, this.ingameBenchState, {
        rerender: () => this.render(),
        onLaunchOrApply: () => this.applyIngameWorkbenchAndClose(),
        onCloseIngame: () => w.setTestWorkbenchOpen(false),
        onOpenPauseFromIngame: () => {
          this.pauseState.focusIndex = 0;
          w.setPaused(true);
        },
      });
    }

    // 全局局内退出键
    this.root.querySelector('#btn-hud-exit')?.addEventListener('click', () => {
      sound.unlock();
      this.pauseState.focusIndex = 0;
      w.setPaused(true);
    });
    this.root.querySelector('#btn-start-standard')?.addEventListener('click', () => {
      sound.unlock();
      w.startNewRun(false);
    });
    this.root.querySelector('#btn-start-quick')?.addEventListener('click', () => {
      sound.unlock();
      w.startNewRun(true);
    });
    if (w.phase !== 'gameover') {
      this.root.querySelector('#btn-retry-same')?.addEventListener('click', () => {
        this.getDefeatHandlers().onRetrySame();
      });
      this.root.querySelector('#btn-retry-finale')?.addEventListener('click', () => {
        this.getDefeatHandlers().onRetryFinale();
      });
      this.root.querySelector('#btn-back-title')?.addEventListener('click', () => {
        this.getDefeatHandlers().onBackTitle();
      });
    }
    this.root.querySelector('#btn-finale-awaken')?.addEventListener('click', () => w.triggerFinaleHeartSupernova());

    // 全屏电影落幕：在标题浮现/渐隐期点击屏幕可平滑快进至「游戏结束」（不阻断终幕按钮点击）
    this.root.querySelector('#victory-curtain-screen')?.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('button')) return;
      w.skipVictoryCurtainToEnd();
    });

    // 测试模式局内控制条交互
    this.root.querySelector('#btn-test-workbench')?.addEventListener('click', () => {
      sound.unlock();
      this.openIngameWorkbench();
    });
    this.root.querySelector('#btn-test-toggle-god')?.addEventListener('click', () => {
      w.toggleGodMode();
    });
    this.root.querySelector('#select-test-stage')?.addEventListener('change', (ev) => {
      const sel = ev.target as HTMLSelectElement;
      const stageId = sel.value as StageId;
      sel.blur();
      w.jumpToStageInTest(stageId);
    });
    this.root.querySelector('#btn-test-defeat-boss')?.addEventListener('click', () => {
      w.defeatFinaleBossInTest();
    });

    const previewBind = (el: Element, ksId: KeepsakeId, triggerSensoryPreview: boolean) => {
      el.addEventListener('mouseenter', () => {
        this.hoveredKeepsake = ksId;
        if (triggerSensoryPreview && w.bodyKeepsakes.has(ksId)) {
          w.hoverPreviewKeepsake = ksId;
          w.syncAudioSense();
        }
        this.updateTooltipInPlace();
      });
      el.addEventListener('mouseleave', () => {
        this.hoveredKeepsake = null;
        if (w.hoverPreviewKeepsake === ksId) {
          w.hoverPreviewKeepsake = null;
          w.syncAudioSense();
        }
        this.updateTooltipInPlace();
      });
    };

    this.root.querySelectorAll('[data-gift-ks]').forEach((el) => {
      const ksId = el.getAttribute('data-gift-ks') as KeepsakeId;
      previewBind(el, ksId, true);
      el.addEventListener('click', () => this.confirmGiftKeepsake(ksId));
    });

    this.root.querySelectorAll('[data-weapon-id]').forEach((el) => {
      const id = el.getAttribute('data-weapon-id') as WeaponFormId;
      el.addEventListener('click', () => {
        if (w.phase === 'title' && this.titleState.view === 'test' && !this.titleState.testBench.customTouched) {
          applyStagePresetToWorkbench(this.titleState.testBench, this.titleState.testStageId, id);
        }
        w.selectWeaponForm(id);
      });
    });

    const switchTab = (tab: DraftTabId) => {
      this.draftTab = tab;
      if (tab !== 'gift') {
        this.hoveredKeepsake = null;
        w.hoverPreviewKeepsake = null;
        w.syncAudioSense();
      }
      this.render();
    };
    this.root.querySelector('#tab-draft-gift')?.addEventListener('click', () => switchTab('gift'));
    this.root.querySelector('#tab-draft-workshop')?.addEventListener('click', () => switchTab('workshop'));

    this.root.querySelectorAll('[data-relic-id]').forEach((el) => {
      const id = el.getAttribute('data-relic-id') as WeaveRelicId;
      el.addEventListener('click', () => {
        if (w.selectWeaveRelic(id)) {
          this.draftTab = 'gift';
          this.render();
        }
      });
    });

    this.root.querySelectorAll('[data-reroll-slot]').forEach((el) => {
      const slotIdx = Number(el.getAttribute('data-reroll-slot'));
      el.addEventListener('click', () => {
        w.rerollDraftCard(slotIdx);
      });
    });

    // 篝火干花补给（每夜限购 1 项：回血 ×2 / 扩容 ×4→×6 / 天赋淬炼升阶 ×3→×5）
    this.root.querySelector('#btn-ws-heal')?.addEventListener('click', () => {
      w.spendFlowerHeal();
    });
    this.root.querySelector('#btn-ws-expand')?.addEventListener('click', () => {
      w.spendFlowerExpandHeart();
    });
    this.root.querySelectorAll('[data-upgrade-relic]').forEach((el) => {
      const rId = el.getAttribute('data-upgrade-relic') as WeaveRelicId;
      el.addEventListener('click', () => {
        w.spendFlowerUpgradeRelic(rId);
      });
    });

    // 左上角已习得红线织法徽章悬停详情
    this.root.querySelectorAll('[data-hud-relic]').forEach((el) => {
      const rId = el.getAttribute('data-hud-relic') as WeaveRelicId;
      el.addEventListener('mouseenter', () => {
        this.hoveredRelic = rId;
        this.updateAugmentTooltipInPlace();
      });
      el.addEventListener('mouseleave', () => {
        if (this.hoveredRelic === rId) {
          this.hoveredRelic = null;
          this.updateAugmentTooltipInPlace();
        }
      });
    });

    this.root.querySelector('#btn-leave-campfire')?.addEventListener('click', () => {
      if (w.currentDraftCompanion && w.bodyKeepsakes.size > 0) {
        this.hoveredKeepsake = null;
        this.selectedKnotForSwap = null;
        w.startSkipFarewell(w.currentDraftCompanion);
      } else {
        this.advanceAfterDraft();
      }
    });

    this.root.querySelector('#ceremony-continue-bar')?.addEventListener('click', () => {
      w.finishDraftCeremonyNow();
    });

    this.root.querySelectorAll('[data-knot-idx]').forEach((el) => {
      el.addEventListener('click', (ev) => {
        const idx = Number(el.getAttribute('data-knot-idx'));
        if (w.phase === 'playing' || w.phase === 'finale_p1') return;
        if (this.selectedKnotForSwap === null) {
          this.selectedKnotForSwap = idx;
        } else if (this.selectedKnotForSwap === idx) {
          this.selectedKnotForSwap = null;
        } else {
          const a = w.knots[this.selectedKnotForSwap];
          const b = w.knots[idx];
          if (!a || !b) {
            this.selectedKnotForSwap = null;
            this.render();
            return;
          }
          if ((ev as MouseEvent).shiftKey) {
            const tmpKs = a.keepsakeId;
            a.keepsakeId = b.keepsakeId;
            b.keepsakeId = tmpKs;
          } else {
            w.knots[this.selectedKnotForSwap] = b;
            w.knots[idx] = a;
          }
          this.selectedKnotForSwap = null;
          sound.playGraze();
        }
        this.render();
      });
    });
  }

  private updateAugmentTooltipInPlace(): void {
    const old = this.root.querySelector('.augment-hover-tooltip');
    if (old) old.remove();
    if (!this.hoveredRelic) return;
    const def = WEAVE_RELIC_MAP[this.hoveredRelic];
    const tier = this.world.getRelicTier(this.hoveredRelic) ?? 'silver';
    const tMeta = AUGMENT_TIER_META[tier];
    const spec = def.tiers[tier];
    const nextTier = getNextAugmentTier(tier);
    const nextMeta = nextTier ? AUGMENT_TIER_META[nextTier] : null;
    const tagsHtml = def.tags
      .map((t) => `<span class="aug-tip-tag" style="color:${SYNERGY_TAG_LABEL[t].color};">${SYNERGY_TAG_LABEL[t].name}</span>`)
      .join(' · ');

    const div = document.createElement('div');
    div.className = `oak-panel augment-hover-tooltip tier-${tier}`;
    div.innerHTML = `
      <div class="aug-tip-head">
        <img class="aug-tip-icon" src="${def.iconImg}" width="40" height="40" alt="${def.name}" />
        <div class="aug-tip-title-col">
          <div class="aug-tip-name">${def.name} <span class="aug-tip-tier tier-${tier}">${tMeta.label} ${tMeta.roman}</span></div>
          <div class="aug-tip-sub">${def.slotLabel} · ${tagsHtml}</div>
        </div>
      </div>
      <div class="aug-tip-trigger">触发：${def.triggerLabel}</div>
      <div class="aug-tip-body">${spec.headline}</div>
      ${spec.extraNote ? `<div class="aug-tip-perk">✦ ${spec.extraNote}</div>` : ''}
      ${
        nextTier && nextMeta
          ? `<div class="aug-tip-next">篝火淬炼 ➔ <b>${nextMeta.label}</b>：${def.tiers[nextTier].extraNote ?? def.tiers[nextTier].headline}</div>`
          : `<div class="aug-tip-next max">★ 已达最高棱彩阶位</div>`
      }
    `;
    this.root.appendChild(div);
  }

  private updateTooltipInPlace(): void {
    const w = this.world;
    const old = this.root.querySelector('.hover-tooltip');
    if (old) old.remove();

    if (w.phase === 'draft') {
      const ribbon = this.root.querySelector('#draft-memory-ribbon');
      if (ribbon) {
        ribbon.innerHTML = buildDraftPreviewRibbonContent(w, this.hoveredKeepsake);
      }
      return;
    }
  }

  private confirmGiftKeepsake(ksId: KeepsakeId): void {
    const w = this.world;
    if (!w.currentDraftCompanion) return;
    this.hoveredKeepsake = null;
    this.selectedKnotForSwap = null;
    w.startGiftCeremony(w.currentDraftCompanion, ksId);
  }

  private advanceAfterDraft(): void {
    const w = this.world;
    this.hoveredKeepsake = null;
    this.selectedKnotForSwap = null;
    this.draftTab = 'gift';
    w.hoverPreviewKeepsake = null;
    if (w.rescuedQueue.length > 0) {
      w.currentDraftCompanion = w.rescuedQueue.shift() ?? null;
      w.syncAudioSense();
      this.render();
    } else {
      w.currentDraftCompanion = null;
      w.beginWave(w.wave + 1);
    }
  }
}
