import { sound } from '../audio/soundEngine';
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
import { GameWorld } from '../game/gameWorld';
import { getMaxShuttlePins } from '../game/weaponActions';
import { KeepsakeId, WeaponFormId, WeaveRelicId } from '../types';
import {
  DraftTabId,
  buildDraftPreviewRibbonContent,
  buildModalHtml,
  pxImg,
} from './hudModals';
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
  private lastPhase = '';
  private lastStructuralKey = '';

  // 缓存高频局部刷新 DOM 引用，避免每 0.15s 执行多次 querySelector 与冗余 DOM 写操作
  private domCache: {
    timerEl: Element | null;
    progressFill: HTMLElement | null;
    subEl: Element | null;
    spoolEl: Element | null;
    shieldEl: HTMLElement | null;
    shieldHeartBadge: HTMLElement | null;
    shieldHeartVal: Element | null;
    rmbSkillPill: HTMLElement | null;
    logBox: HTMLElement | null;
    logCode: Element | null;
    logOverride: Element | null;
    silkEl: HTMLElement | null;
    dashPill: HTMLElement | null;
    tapeEl: HTMLElement | null;
    whisperEl: HTMLElement | null;
  } = {
    timerEl: null,
    progressFill: null,
    subEl: null,
    spoolEl: null,
    shieldEl: null,
    shieldHeartBadge: null,
    shieldHeartVal: null,
    rmbSkillPill: null,
    logBox: null,
    logCode: null,
    logOverride: null,
    silkEl: null,
    dashPill: null,
    tapeEl: null,
    whisperEl: null,
  };

  constructor(root: HTMLElement, world: GameWorld) {
    this.root = root;
    this.world = world;
    this.world.onHudDirty = () => this.onWorldHudDirty();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (this.world.phase !== 'title') return;
        const res = handleTitleKeyDown(e.code, this.world, this.titleState);
        if (res.handled) {
          e.preventDefault();
          if (res.needsRender) this.render();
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
        ? `${w.finaleP2Sub}|${w.finaleP3Sub}|${w.finaleReturnSpeaker?.name ?? ''}`
        : '';
    return `${w.phase}|${w.wave}|${w.stage.id}|${w.hearts}/${w.maxHearts}|${w.driedFlowers}|${w.weapon}|${w.stagePortal.active ? 1 : 0}|${w.overtimeBossLock ? 1 : 0}|${this.selectedKnotForSwap ?? -1}|${w.hasSenseActive('pen') ? 1 : 0}|${w.hasSenseActive('watch') ? 1 : 0}|${w.nightMemoryBanner?.text ?? ''}|${knotsSig}|${ksSig}|${relSig}|${duoSig}|${draftSig}|${finSig}`;
  }

  private onWorldHudDirty(): void {
    const w = this.world;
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
      shieldEl: this.root.querySelector('#yarn-shield-box') as HTMLElement | null,
      shieldHeartBadge,
      shieldHeartVal: shieldHeartBadge?.querySelector('.shield-heart-sec') ?? null,
      rmbSkillPill: this.root.querySelector('#rmb-skill-pill') as HTMLElement | null,
      logBox,
      logCode: logBox?.querySelector('#robot-log-code') ?? null,
      logOverride: logBox?.querySelector('#robot-log-override') ?? null,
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
        text: ready ? '右键 · 闪电封口 就绪' : `右键 · 闪电封口 ${cd.toFixed(1)}s`,
        ready,
      };
    }
    if (w.weapon === 'taut_fist') {
      return {
        text: ready ? '右键 · 闪现雷拳 就绪' : `右键 · 闪现雷拳 ${cd.toFixed(1)}s`,
        ready,
      };
    }
    if (w.tetheredNeedles.length > 0) {
      return {
        text: ready ? '右键 · 雷切收线 就绪' : `右键 · 扯线（雷切 ${cd.toFixed(1)}s）`,
        ready: true,
      };
    }
    return {
      text: ready ? '右键 · 雷切收线 就绪' : `右键 · 雷切冷却 ${cd.toFixed(1)}s`,
      ready,
    };
  }

  public tickClockOnly(): void {
    const w = this.world;
    const c = this.domCache;

    if (c.timerEl) {
      let txt = '';
      let isOvertime = false;
      if (w.phase === 'finale_p2_knot') {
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
            ? `终幕暴走 · 圣像 ${pct}%`
            : w.finaleBoss.phase === 2
            ? `二阶破壳 · 圣像 ${pct}%`
            : `击破永冬圣像 · ${pct}%`;
        txt = this.maskText(pLabel);
        isOvertime = w.finaleBoss.phase >= 2;
      } else if (w.stagePortal.active) {
        txt = this.maskText('★ 全歼 · 步入传送门');
        isOvertime = false;
      } else {
        const rem = w.getRemainingEnemiesCount();
        const liveBossCount = w.enemies.filter((e) => e.isMiniBoss && e.hp > 0).length;
        const bossTag = liveBossCount >= 2 ? '双强敌压境' : liveBossCount === 1 ? '守关强敌' : '剩余寒影';
        if (!w.hasSenseActive('watch')) {
          txt = this.maskText(liveBossCount > 0 ? `${bossTag} · 剩 ??` : '剩余寒影 ??');
        } else {
          txt = this.maskText(liveBossCount > 0 ? `${bossTag} · 剩 ${rem}` : `剩余寒影 ${rem}`);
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
      const comboTxt = w.comboCount >= 2 ? ` · 连环 ×${w.comboCount}` : '';
      const txt = `驱散 ${w.totalKills}${comboTxt}`;
      if (c.subEl.textContent !== txt) c.subEl.textContent = txt;
    }

    if (c.spoolEl) {
      let txt = '';
      if (w.weapon === 'loop_scarf' || w.usesScarf) {
        const slideState =
          w.weaveSlideCd > 0.08 ? `织步 ${w.weaveSlideCd.toFixed(1)}s` : '织步就绪';
        txt = `${w.getMaxScarfLength()}px · ${slideState}`;
      } else if (w.weapon === 'taut_fist') {
        if (w.isChargingFist) {
          const pct = Math.round(
            Math.min(1, w.fistChargeTime / Math.max(0.1, w.fistChargeMaxHold)) * 100
          );
          txt = pct >= 100 ? '★ 满蓄重拳！松手' : `拉弦蓄力 ${pct}%`;
        } else {
          txt = w.fistAttackCd > 0.08 ? `收拳 ${w.fistAttackCd.toFixed(1)}s` : '按住左键蓄力';
        }
      } else {
        const maxPins = getMaxShuttlePins(w);
        txt =
          w.tetheredNeedles.length > 0
            ? `针 ${w.tetheredNeedles.length}/${maxPins} · 右键收线`
            : `WASD · 针 0/${maxPins}`;
      }
      if (c.spoolEl.textContent !== txt) c.spoolEl.textContent = txt;
    }

    const hasShield = w.yarnShieldTimer > 0.05;
    if (c.shieldHeartBadge) {
      if (hasShield) {
        if (c.shieldHeartBadge.style.display !== 'inline-flex') {
          c.shieldHeartBadge.style.display = 'inline-flex';
        }
        const secTxt = `护盾 ${w.yarnShieldTimer.toFixed(1)}s`;
        if (c.shieldHeartVal && c.shieldHeartVal.textContent !== secTxt) {
          c.shieldHeartVal.textContent = secTxt;
        }
      } else if (c.shieldHeartBadge.style.display !== 'none') {
        c.shieldHeartBadge.style.display = 'none';
      }
    }

    if (c.shieldEl) {
      if (hasShield) {
        if (c.shieldEl.style.display !== 'flex') c.shieldEl.style.display = 'flex';
        const txt = `织绒护盾生效 · 可挡 1 击 (${w.yarnShieldTimer.toFixed(1)}s)`;
        if (c.shieldEl.textContent !== txt) c.shieldEl.textContent = txt;
      } else if (c.shieldEl.style.display !== 'none') {
        c.shieldEl.style.display = 'none';
      }
    }

    if (c.rmbSkillPill) {
      const rmb = this.formatRmbSkillLabel();
      const masked = this.maskText(rmb.text);
      if (c.rmbSkillPill.textContent !== masked) c.rmbSkillPill.textContent = masked;
      c.rmbSkillPill.classList.toggle('ready', rmb.ready);
      c.rmbSkillPill.classList.toggle('cooling', !rmb.ready);
    }

    // 复古黄铜发条打字纸带（悬停底部信物时优雅退让，零重叠！）
    if (c.logBox) {
      const latest = w.systemLogs[w.systemLogs.length - 1];
      if (
        latest &&
        !this.hoveredKeepsake &&
        w.phase !== 'title' &&
        w.phase !== 'draft' &&
        w.phase !== 'victory' &&
        w.phase !== 'gameover' &&
        !(w.phase === 'finale_p2_knot' && w.finaleP2Sub !== 'shrinking') &&
        !(w.phase === 'finale_p3_heart' && w.finaleReturnSpeaker)
      ) {
        if (c.logBox.style.display !== 'flex') c.logBox.style.display = 'flex';
        const op = Math.min(1, latest.life / 0.8).toFixed(2);
        if (c.logBox.style.opacity !== op) c.logBox.style.opacity = op;
        const cls = `brass-ticker-strip ${latest.tone}`;
        if (c.logBox.className !== cls) c.logBox.className = cls;
        const codeTxt = this.maskText(latest.codeLine);
        const ovTxt = latest.overrideLine ? this.maskText(latest.overrideLine) : '';
        if (c.logCode && c.logCode.textContent !== codeTxt) c.logCode.textContent = codeTxt;
        if (c.logOverride && c.logOverride.textContent !== ovTxt) c.logOverride.textContent = ovTxt;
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
    this.lastPhase = w.phase;
    const emptyCount = 8 - w.bodyKeepsakes.size;

    // 纯像素红心（彻底告别系统字符 ♥♡！）
    let heartsHtml = '';
    for (let i = 0; i < w.maxHearts; i++) {
      heartsHtml += pxImg(i < w.hearts ? 'heart' : 'heart_empty', 16);
    }

    // 顶栏同行伙伴：已救出才挂精致实木护符牌，未救出仅保留极小巧黄铜红线小扣环（绝不压屋顶！）
    let plaquesHtml = '';
    for (let i = 0; i < 5; i++) {
      const knot = w.knots[i];
      if (knot) {
        const comp = COMPANION_MAP[knot.companionId];
        const ks = knot.keepsakeId ? KEEPSAKE_MAP[knot.keepsakeId] : null;
        const bond = ks ? describeKnotBond(knot.companionId, ks.id) : null;
        const isSelected = this.selectedKnotForSwap === i;
        const pillLabel = bond ? bond.bondTitle.replace(/[【】]/g, '') : comp.shortStat;
        plaquesHtml += `
          <div class="talisman-plaque ${isSelected ? 'selected' : ''}" data-knot-idx="${i}"
               title="${comp.name}：${comp.effectDesc}${bond && ks ? ` | ${ks.name} ${bond.detailDesc}` : ''}">
            <span class="talisman-rivet"></span>
            <div class="talisman-icon-frame"><img class="talisman-char-img" src="${comp.spriteUrl}" width="26" height="26" alt="${comp.name}" /></div>
            <div class="talisman-meta">
              <div class="talisman-name">${this.maskText(comp.name)}</div>
              <div class="talisman-stat-pill">
                ${this.maskText(pillLabel)}
              </div>
            </div>
            ${
              ks
                ? `<div class="talisman-socket-gem" title="已赠信物：${ks.name}">${pxImg(ks.icon, 13)}</div>`
                : ''
            }
            <span class="talisman-stars">${'★'.repeat(knot.stars)}</span>
          </div>`;
      } else {
        plaquesHtml += `<div class="talisman-ring-dot" title="同行空扣 ${i + 1}：画圈破冰救出旅人后自动挂牌"></div>`;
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
          ? `${w.getMaxScarfLength()}px · 织步 ${w.weaveSlideCd.toFixed(1)}s`
          : `${w.getMaxScarfLength()}px · 织步就绪`
        : w.weapon === 'taut_fist'
        ? w.isChargingFist
          ? `拉弦蓄力 ${Math.round(
              Math.min(1, w.fistChargeTime / Math.max(0.1, w.fistChargeMaxHold)) * 100
            )}%`
          : '按住左键蓄力'
        : w.tetheredNeedles.length > 0
        ? `针 ${w.tetheredNeedles.length}/${getMaxShuttlePins(w)} · 右键收线`
        : `WASD · 针 0/${getMaxShuttlePins(w)}`;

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

    const combatHudHtml =
      w.phase === 'title'
        ? ''
        : `
      <div class="hud-top-left">
        <div class="oak-panel status-badge">
          <div class="status-top-line">
            <div class="hearts-shield-group">
              <div class="hearts-px-row" title="心灯生命 ${w.hearts}/${w.maxHearts}">${heartsHtml}</div>
              <div class="shield-heart-badge" id="yarn-shield-heart-badge" style="display:${
                hasShieldNow ? 'inline-flex' : 'none'
              };" title="织绒护盾激活中：可完整抵挡下一次伤害">
                ${pxImg('shield_silk', 13)}<span class="shield-heart-sec">护盾 ${w.yarnShieldTimer.toFixed(1)}s</span>
              </div>
            </div>
            <div class="flower-purse-badge" title="冬日干花：破晓(+1) · 衔花精英(+1) · 守关强敌(+2) · 高温救人(+1)，用于织法重随与篝火补给">
              ${pxImg('flower', 15)}<span>×${w.driedFlowers}</span>
            </div>
          </div>
          <div class="status-mid-line">
            <span class="doctrine-crest" title="${weaponDef.name}">
              ${pxImg(weaponDef.icon, 13)} ${weaponDef.name.split('·')[0].trim()}
            </span>
            <span class="spool-metric" id="live-spool-growth">${liveWeaponMetric}</span>
          </div>
          <div class="status-rmb-line">
            <div class="rmb-skill-pill ${rmbInfo.ready ? 'ready' : 'cooling'}" id="rmb-skill-pill" title="右键触发武器专属雷切特技；赠出白羽钢笔后冷却大幅缩短">
              ${this.maskText(rmbInfo.text)}
            </div>
            <span class="keepsake-mini-pill ${emptyCount > 0 ? 'lit' : ''}" title="随身信物 ${w.bodyKeepsakes.size}/8 · 每在篝火赠出 1 件，围巾增长且倾心共鸣提升">
              ${emptyCount > 0 ? `${pxImg('heart', 11)} 倾心 +${emptyCount}` : `信物 ${w.bodyKeepsakes.size}/8`}
            </span>
          </div>
          ${duoHudRow}
          <div class="yarn-shield-pill" id="yarn-shield-box" style="display:${
            hasShieldNow ? 'flex' : 'none'
          };">
            织绒护盾生效 · 可挡 1 击 (${w.yarnShieldTimer.toFixed(1)}s)
          </div>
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

      <div class="brass-ticker-strip ${latestLog?.tone ?? 'boot'}" id="robot-terminal-box" style="background-image:url('./assets/ui/hud_ribbon_frame.png');display:${
        showLogNow ? 'flex' : 'none'
      };">
        <div class="brass-ticker-icon">${pxImg('gear', 18)}</div>
        <div class="brass-ticker-copy">
          <div class="robot-log-code" id="robot-log-code">${latestLog ? this.maskText(latestLog.codeLine) : ''}</div>
          <div class="robot-log-override" id="robot-log-override">${
            latestLog?.overrideLine ? this.maskText(latestLog.overrideLine) : ''
          }</div>
        </div>
      </div>

      <div class="oak-panel hud-top-right">
        <div class="stage-meta-line">
          <span class="stage-name-txt">${this.maskText(w.isFinale ? '山顶天文台 · 终夜' : `第 ${w.wave} 夜 · ${w.stage.name}`)}</span>
          <span class="stage-tag-chip" title="${w.stage.mechanicHint}">${this.maskText(w.stage.summitDistanceLabel)}</span>
        </div>
        <div class="clock-main-line">
          <span class="clock-timer ${w.stagePortal.active ? 'portal-ready' : w.enemies.some((e) => e.isMiniBoss && e.hp > 0) ? 'overtime' : ''}" id="clock-timer-val">${
            this.maskText(
              w.stagePortal.active
                ? '★ 全歼 · 步入传送门'
                : !w.hasSenseActive('watch')
                ? '剩余寒影 ??'
                : `剩余寒影 ${w.getRemainingEnemiesCount()}`
            )
          }</span>
          <span class="clock-sub" id="clock-sub-val">${this.maskText(`驱散 ${w.totalKills}`)}</span>
        </div>
        <div class="dawn-progress-row" title="清剿进度 · 全歼寒影后开启破晓传送门${hasSecondBossMarker ? '（两个刻度分别为双 Boss 降临节点）' : hasBossMarker ? '（刻度为守关强敌降临节点）' : ''}">
          <div class="dawn-progress-track">
            <div class="dawn-progress-fill" id="dawn-progress-fill" style="transform:scaleX(${dawnRatio.toFixed(3)});"></div>
            ${hasBossMarker ? `<span class="dawn-boss-tick" style="left:${hasSecondBossMarker ? '36%' : '42%'};"></span>` : ''}
            ${hasSecondBossMarker ? '<span class="dawn-boss-tick second" style="left:72%;"></span>' : ''}
          </div>
          <span class="stage-diff-stars" title="当夜险境等级">${stageStars}</span>
        </div>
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

      <div class="opening-whisper-bar" id="opening-whisper-bar" style="background-image:url('./assets/ui/hud_ribbon_frame.png');display:${
        showOpeningWhisper ? 'flex' : 'none'
      };">
        ${pxImg('heart', 14)}
        <span>她把光、颜色和旋律都缝进了你的胸口，自己留在山顶沉睡。裹紧红围巾，一圈一圈把春天带回去吧。</span>
      </div>`;

    this.root.innerHTML = `
      ${combatHudHtml}
      ${buildModalHtml(w, this.draftTab, this.hoveredKeepsake, this.titleState)}
    `;

    this.lastStructuralKey = this.computeStructuralKey();
    this.refreshDomCache();
    this.bindEvents();
  }

  private bindEvents(): void {
    const w = this.world;
    bindTitleScreenEvents(this.root, w, this.titleState, {
      rerender: () => this.render(),
    });
    this.root.querySelector('#btn-start-standard')?.addEventListener('click', () => {
      sound.unlock();
      w.startNewRun(false);
    });
    this.root.querySelector('#btn-start-quick')?.addEventListener('click', () => {
      sound.unlock();
      w.startNewRun(true);
    });
    this.root.querySelector('#btn-retry-same')?.addEventListener('click', () => w.startNewRun(w.quickJudgeMode));
    this.root.querySelector('#btn-finale-awaken')?.addEventListener('click', () => w.triggerFinaleHeartSupernova());
    this.root.querySelector('#btn-retry-finale')?.addEventListener('click', () => {
      w.hearts = Math.max(3, w.maxHearts);
      w.beginWave(w.maxWaves + 1);
    });
    this.root.querySelector('#btn-back-title')?.addEventListener('click', () => {
      w.shakeMag = 0;
      w.phase = 'title';
      this.titleState.view = 'home';
      this.titleState.focusIndex = 0;
      this.render();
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
      el.addEventListener('click', () => w.selectWeaponForm(id));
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
