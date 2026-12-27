import '../styles/testAndPause.css';
import { sound } from '../audio/soundEngine';
import {
  AUGMENT_TIER_META,
  DUO_RESONANCES,
  DUO_RESONANCE_MAP,
  SYNERGY_TAG_LABEL,
  WEAPON_FORMS,
  WEAVE_RELICS,
  WEAVE_RELIC_MAP,
  computeActiveDuoResonances,
} from '../data/buildTree';
import { describeKnotBond, evaluateCampfireKeepsakeOption } from '../data/knotSynergy';
import { COMPANIONS, COMPANION_MAP, KEEPSAKES, KEEPSAKE_MAP } from '../data/roguelikeData';
import { STAGE_DEFS, TEST_STAGE_OPTIONS } from '../data/stages';
import { GameWorld, getDefaultTestBuildForStage } from '../game/gameWorld';
import { getPixelIconUrl } from '../render/pixelIcons';
import {
  AugmentTier,
  BoundKnot,
  CompanionId,
  KeepsakeId,
  StageId,
  TestBlessingChoice,
  TestRelicChoice,
  WeaponFormId,
  WeaveRelicId,
} from '../types';

export type TestBenchTabId = 'stage' | 'talents' | 'blessings';

export interface TestWorkbenchState {
  tab: TestBenchTabId;
  stageId: StageId;
  godMode: boolean;
  relics: TestRelicChoice[];
  blessings: TestBlessingChoice[];
  keepSensesIntact: boolean;
  maxHearts: number;
  driedFlowers: number;
  customTouched: boolean;
  showAllWeaponRelics: boolean;
  selectedBlessingCompanion: CompanionId | null;
  hoveredRelicId: WeaveRelicId | null;
}

const WEAPON_BADGE_MAP: Record<WeaponFormId, { badgeImg: string; shortName: string }> = {
  loop_scarf: { badgeImg: './assets/ui/weapon_emblem_loop.png', shortName: '织环围巾' },
  taut_fist: { badgeImg: './assets/ui/weapon_emblem_fist.png', shortName: '绷弦红拳' },
  shuttle_needle: { badgeImg: './assets/ui/weapon_emblem_shuttle.png', shortName: '飞梭织针' },
};

const TIER_CYCLE: Array<AugmentTier | null> = ['silver', 'gold', 'prismatic', null];

function safePx(key: string, size = 14): string {
  const url = typeof document === 'undefined' ? '' : getPixelIconUrl(key, 3);
  return `<img class="px-icon" src="${url}" width="${size}" height="${size}" alt="${key}" />`;
}

export function createInitialTestWorkbenchState(
  stageId: StageId = 'village',
  weapon: WeaponFormId = 'loop_scarf'
): TestWorkbenchState {
  const def = getDefaultTestBuildForStage(stageId, weapon);
  return {
    tab: 'stage',
    stageId,
    godMode: true,
    relics: def.relics.map((r) => ({ ...r })),
    blessings: def.blessings.map((b) => ({ ...b })),
    keepSensesIntact: true,
    maxHearts: def.maxHearts,
    driedFlowers: def.driedFlowers,
    customTouched: false,
    showAllWeaponRelics: false,
    selectedBlessingCompanion: def.blessings[0]?.companionId ?? 'match_girl',
    hoveredRelicId: null,
  };
}

export function syncWorkbenchFromWorld(world: GameWorld, state: TestWorkbenchState): void {
  const snap = world.snapshotTestConfig();
  state.stageId = snap.stageId;
  state.godMode = snap.godMode;
  state.relics = (snap.customRelics ?? []).map((r) => ({ ...r }));
  state.blessings = (snap.customBlessings ?? []).map((b) => ({ ...b }));
  state.keepSensesIntact = snap.keepSensesIntact ?? true;
  state.maxHearts = snap.maxHearts ?? world.maxHearts;
  state.driedFlowers = snap.driedFlowers ?? world.driedFlowers;
  state.customTouched = true;
  if (
    !state.selectedBlessingCompanion ||
    !state.blessings.some((b) => b.companionId === state.selectedBlessingCompanion)
  ) {
    state.selectedBlessingCompanion = state.blessings[0]?.companionId ?? 'match_girl';
  }
}

export function applyStagePresetToWorkbench(
  state: TestWorkbenchState,
  stageId: StageId,
  weapon: WeaponFormId
): void {
  const def = getDefaultTestBuildForStage(stageId, weapon);
  state.stageId = stageId;
  state.relics = def.relics.map((r) => ({ ...r }));
  state.blessings = def.blessings.map((b) => ({ ...b }));
  state.maxHearts = def.maxHearts;
  state.driedFlowers = def.driedFlowers;
  state.customTouched = false;
  state.selectedBlessingCompanion = def.blessings[0]?.companionId ?? 'match_girl';
}

export function applyFullPrismaticPreset(state: TestWorkbenchState, weapon: WeaponFormId): void {
  const compatible = WEAVE_RELICS.filter((r) => !r.weaponOnly || r.weaponOnly === weapon);
  state.relics = compatible.slice(0, 6).map((r) => ({ id: r.id, tier: 'prismatic' }));
  state.blessings = [
    { companionId: 'match_girl', keepsakeId: 'lantern', stars: 3 },
    { companionId: 'painter', keepsakeId: 'palette', stars: 3 },
    { companionId: 'grandpa', keepsakeId: 'musicbox', stars: 3 },
    { companionId: 'forester', keepsakeId: 'pen', stars: 3 },
    { companionId: 'diviner', keepsakeId: 'mirror', stars: 3 },
  ];
  state.maxHearts = 5;
  state.driedFlowers = 8;
  state.keepSensesIntact = true;
  state.customTouched = true;
  state.selectedBlessingCompanion = 'match_girl';
}

export function clearWorkbenchBuild(state: TestWorkbenchState): void {
  state.relics = [];
  state.blessings = [];
  state.maxHearts = 3;
  state.driedFlowers = 2;
  state.customTouched = true;
}

export function cycleRelicInWorkbench(state: TestWorkbenchState, relicId: WeaveRelicId, remove = false): void {
  state.customTouched = true;
  const idx = state.relics.findIndex((r) => r.id === relicId);
  if (remove) {
    if (idx >= 0) state.relics.splice(idx, 1);
    return;
  }
  if (idx < 0) {
    state.relics.push({ id: relicId, tier: 'silver' });
    return;
  }
  const curIdx = TIER_CYCLE.indexOf(state.relics[idx].tier);
  const next = TIER_CYCLE[(curIdx + 1) % TIER_CYCLE.length];
  if (next === null) {
    state.relics.splice(idx, 1);
  } else {
    state.relics[idx] = { id: relicId, tier: next };
  }
}

export function setAllRelicsTierInWorkbench(state: TestWorkbenchState, tier: AugmentTier): void {
  state.customTouched = true;
  for (const r of state.relics) {
    r.tier = tier;
  }
}

export function toggleCompanionInWorkbench(
  state: TestWorkbenchState,
  companionId: CompanionId,
  forceRemove = false
): void {
  state.customTouched = true;
  const idx = state.blessings.findIndex((b) => b.companionId === companionId);
  if (forceRemove) {
    if (idx >= 0) state.blessings.splice(idx, 1);
    if (state.selectedBlessingCompanion === companionId) {
      state.selectedBlessingCompanion = state.blessings[0]?.companionId ?? null;
    }
    return;
  }
  if (idx >= 0) {
    state.selectedBlessingCompanion = companionId;
    return;
  }
  if (state.blessings.length >= 5) {
    state.blessings.shift();
  }
  state.blessings.push({ companionId, keepsakeId: null, stars: 1 });
  state.selectedBlessingCompanion = companionId;
}

export function cycleCompanionStarsInWorkbench(state: TestWorkbenchState, companionId: CompanionId): void {
  state.customTouched = true;
  const item = state.blessings.find((b) => b.companionId === companionId);
  if (!item) return;
  item.stars = item.stars === 3 ? 1 : ((item.stars + 1) as 1 | 2 | 3);
}

export function toggleKeepsakeForSelectedCompanion(
  state: TestWorkbenchState,
  keepsakeId: KeepsakeId
): void {
  state.customTouched = true;
  let target = state.blessings.find((b) => b.companionId === state.selectedBlessingCompanion);
  if (!target) {
    // 若尚未选中任何同行旅人，优先自动招募该信物的知音旅人并镶嵌！
    const soulmate = COMPANIONS.find((c) => c.preferredKeepsake === keepsakeId);
    const cid = soulmate?.id ?? 'match_girl';
    toggleCompanionInWorkbench(state, cid, false);
    target = state.blessings.find((b) => b.companionId === cid);
  }
  if (!target) return;

  if (target.keepsakeId === keepsakeId) {
    target.keepsakeId = null;
    return;
  }
  // 一件信物仅可归属一位旅人：先从原持有者处摘下
  for (const other of state.blessings) {
    if (other.keepsakeId === keepsakeId) {
      other.keepsakeId = null;
    }
  }
  target.keepsakeId = keepsakeId;
  if (COMPANION_MAP[target.companionId].preferredKeepsake === keepsakeId && target.stars < 2) {
    target.stars = 2;
  }
}

export function autoBindSoulmatesInWorkbench(state: TestWorkbenchState): void {
  state.customTouched = true;
  if (state.blessings.length === 0) {
    state.blessings = [
      { companionId: 'match_girl', keepsakeId: 'lantern', stars: 2 },
      { companionId: 'painter', keepsakeId: 'palette', stars: 2 },
      { companionId: 'grandpa', keepsakeId: 'musicbox', stars: 2 },
    ];
    state.selectedBlessingCompanion = 'match_girl';
    return;
  }
  const used = new Set<KeepsakeId>();
  for (const b of state.blessings) {
    const pref = COMPANION_MAP[b.companionId].preferredKeepsake;
    if (!used.has(pref)) {
      b.keepsakeId = pref;
      used.add(pref);
      if (b.stars < 2) b.stars = 2;
    }
  }
}

function previewKnotsFromState(state: TestWorkbenchState): BoundKnot[] {
  return state.blessings.map((b, i) => ({
    uid: `preview_${i}`,
    companionId: b.companionId,
    keepsakeId: b.keepsakeId,
    stars: b.stars,
    pulseTimer: 0,
    autoFireCd: 0.4,
  }));
}

function buildStageTabHtml(world: GameWorld, state: TestWorkbenchState): string {
  const selectedStage = STAGE_DEFS[state.stageId] ?? STAGE_DEFS.village;
  const stageCardsHtml = TEST_STAGE_OPTIONS.map((opt, idx) => {
    const isSel = state.stageId === opt.stageId;
    const isFinale = opt.stageId === 'observatory';
    return `
      <button
        type="button"
        class="tw-stage-card ${isSel ? 'selected' : ''} ${isFinale ? 'is-finale' : ''}"
        data-ts-test-stage="${opt.stageId}"
      >
        <div class="tw-stage-card-top">
          <span class="tw-stage-keycap">${idx + 1}</span>
          <span class="tw-stage-night">${opt.nightLabel}</span>
          <span class="tw-stage-stars">${'★'.repeat(opt.stars)}</span>
        </div>
        <div class="tw-stage-name">${opt.name}</div>
        <div class="tw-stage-boss">${opt.bossNote}</div>
      </button>`;
  }).join('');

  const weaponsHtml = WEAPON_FORMS.map((wf) => {
    const meta = WEAPON_BADGE_MAP[wf.id];
    const isSel = world.weapon === wf.id;
    return `
      <button
        type="button"
        class="tw-weapon-chip ${isSel ? 'selected' : ''}"
        data-weapon-id="${wf.id}"
      >
        <img class="tw-weapon-chip-img" src="${meta.badgeImg}" width="22" height="22" alt="${wf.name}" />
        <span>${meta.shortName}</span>
      </button>`;
  }).join('');

  const activeRelicPills =
    state.relics.length > 0
      ? state.relics
          .slice(0, 6)
          .map((r) => {
            const def = WEAVE_RELIC_MAP[r.id];
            const tMeta = AUGMENT_TIER_META[r.tier];
            return `<span class="tw-mini-icon tier-${r.tier}" title="${def.name}（${tMeta.label}）"><img src="${def.iconImg}" width="20" height="20" alt="${def.name}" /></span>`;
          })
          .join('')
      : `<span class="tw-summary-muted">未选织法（点上方「天赋·红线织法」自选）</span>`;

  const activeBlessingPills =
    state.blessings.length > 0
      ? state.blessings
          .map((b) => {
            const comp = COMPANION_MAP[b.companionId];
            const ks = b.keepsakeId ? KEEPSAKE_MAP[b.keepsakeId] : null;
            return `<span class="tw-mini-comp" title="${comp.name} ${b.stars}★${ks ? ` · ${ks.name}` : ''}"><img src="${comp.spriteUrl}" width="20" height="20" alt="${comp.name}" />${ks ? `<span class="tw-mini-ks-dot">${safePx(ks.icon, 10)}</span>` : ''}</span>`;
          })
          .join('')
      : '';

  return `
    <div class="tw-stage-layout">
      <div class="tw-section-head">
        <span>选择起始关卡 · <b>${selectedStage.subtitle} ${selectedStage.name}</b></span>
        <div class="tw-preset-bar">
          <button type="button" class="tw-preset-btn" data-tw-preset="stage">关卡推荐</button>
          <button type="button" class="tw-preset-btn gold" data-tw-preset="prismatic">全棱彩满配</button>
          <button type="button" class="tw-preset-btn" data-tw-preset="clear">清空构筑</button>
        </div>
      </div>

      <div class="tw-stage-grid">${stageCardsHtml}</div>

      <div class="tw-controls-split">
        <div class="tw-god-box ${state.godMode ? 'is-on' : ''}">
          <div class="tw-god-meta">
            <span class="tw-god-label">${safePx('shield_silk', 14)} 无敌模式</span>
            <span class="tw-god-sub">免疫全部伤害与失温反噬</span>
          </div>
          <button
            type="button"
            class="tw-god-switch ${state.godMode ? 'is-on' : ''}"
            id="btn-ts-toggle-god"
            aria-pressed="${state.godMode ? 'true' : 'false'}"
          >
            <span class="tw-god-dot"></span>
            <span>${state.godMode ? '无敌：已开启' : '无敌：已关闭'}</span>
            <kbd>G</kbd>
          </button>
        </div>

        <div class="tw-stat-steppers">
          <div class="tw-stepper">
            <span class="tw-stepper-lbl">${safePx('heart', 13)} 心灯</span>
            <button type="button" class="tw-step-btn" data-tw-step="hearts:-1">−</button>
            <span class="tw-step-val">${state.maxHearts}</span>
            <button type="button" class="tw-step-btn" data-tw-step="hearts:1">+</button>
          </div>
          <div class="tw-stepper">
            <span class="tw-stepper-lbl">${safePx('flower', 13)} 干花</span>
            <button type="button" class="tw-step-btn" data-tw-step="flowers:-1">−</button>
            <span class="tw-step-val">${state.driedFlowers}</span>
            <button type="button" class="tw-step-btn" data-tw-step="flowers:1">+</button>
          </div>
        </div>
      </div>

      <div class="tw-weapon-bar">
        <span class="tw-bar-tag">红线武器</span>
        <div class="tw-weapon-chips">${weaponsHtml}</div>
      </div>

      <div class="tw-build-digest">
        <span class="tw-bar-tag">当前配装</span>
        <div class="tw-digest-icons">
          ${activeRelicPills}
          ${activeBlessingPills ? `<span class="tw-digest-sep"></span>${activeBlessingPills}` : ''}
        </div>
        <button type="button" class="tw-jump-tab-link" data-tw-tab="talents">自选天赋/祝福 ▸</button>
      </div>
    </div>`;
}

function buildTalentsTabHtml(world: GameWorld, state: TestWorkbenchState): string {
  const ownedMap = new Map(state.relics.map((r) => [r.id, r.tier]));
  const knots = previewKnotsFromState(state);
  const relicSet = new Set(state.relics.map((r) => r.id));
  const activeDuos = computeActiveDuoResonances(knots, relicSet);

  const visibleRelics = state.showAllWeaponRelics
    ? WEAVE_RELICS
    : WEAVE_RELICS.filter((r) => !r.weaponOnly || r.weaponOnly === world.weapon);

  const duosHtml = DUO_RESONANCES.map((d) => {
    const lit = activeDuos.includes(d.id);
    return `<span class="tw-duo-pill ${lit ? 'lit' : ''}" title="${d.reqLabel}：${d.desc}">${lit ? '★ ' : ''}${d.name}</span>`;
  }).join('');

  const cardsHtml = visibleRelics
    .map((def) => {
      const curTier = ownedMap.get(def.id) ?? null;
      const tMeta = curTier ? AUGMENT_TIER_META[curTier] : null;
      const tagsText = def.tags.map((t) => SYNERGY_TAG_LABEL[t].name).join('·');
      const incompatible = !!def.weaponOnly && def.weaponOnly !== world.weapon;
      const specText = curTier ? def.tiers[curTier].headline.replace(/<[^>]+>/g, '') : def.desc;
      return `
        <button
          type="button"
          class="tw-relic-card ${curTier ? `owned tier-${curTier}` : ''} ${def.weaponOnly ? 'is-weapon' : ''} ${incompatible ? 'is-other-weapon' : ''}"
          data-tw-relic="${def.id}"
          title="${def.name}（${tagsText}）：${specText} | 左键切换阶位，右键卸下"
        >
          <div class="tw-relic-icon-wrap ${curTier ? `tier-${curTier}` : ''}">
            <img src="${def.iconImg}" width="32" height="32" alt="${def.name}" />
            ${tMeta ? `<span class="tw-relic-pip tier-${curTier}">${tMeta.roman}</span>` : ''}
          </div>
          <div class="tw-relic-info">
            <div class="tw-relic-name-row">
              <span class="tw-relic-name">${def.name}</span>
              ${def.weaponOnly ? `<span class="tw-relic-only">${incompatible ? '他武' : '专属'}</span>` : ''}
            </div>
            <div class="tw-relic-meta-row">
              <span class="tw-relic-tags">${tagsText}</span>
              <span class="tw-relic-tier-lbl ${curTier ? `tier-${curTier}` : ''}">${tMeta ? tMeta.label.replace('织法', '') : '未装'}</span>
            </div>
          </div>
        </button>`;
    })
    .join('');

  const focusDef =
    (state.hoveredRelicId ? WEAVE_RELIC_MAP[state.hoveredRelicId] : null) ??
    (state.relics.length > 0 ? WEAVE_RELIC_MAP[state.relics[state.relics.length - 1].id] : null);
  const focusTier = focusDef ? ownedMap.get(focusDef.id) ?? 'silver' : null;
  const detailLine = focusDef && focusTier
    ? `<b>${focusDef.name}</b>（${AUGMENT_TIER_META[focusTier].label}）：${focusDef.tiers[focusTier].headline}`
    : '左键点击卡片按「白银 I → 鎏金 II → 棱彩 III → 卸下」循环，右键直接卸下；凑齐双属性自动点亮双色织鸣。';

  return `
    <div class="tw-talents-layout">
      <div class="tw-talent-toolbar">
        <div class="tw-toolbar-left">
          <button type="button" class="tw-mini-btn" data-tw-all-tier="silver">已选设白银</button>
          <button type="button" class="tw-mini-btn gold" data-tw-all-tier="gold">设鎏金</button>
          <button type="button" class="tw-mini-btn prism" data-tw-all-tier="prismatic">全升棱彩</button>
          <button type="button" class="tw-mini-btn" id="btn-tw-clear-relics">清空</button>
        </div>
        <button type="button" class="tw-mini-btn toggle ${state.showAllWeaponRelics ? 'on' : ''}" id="btn-tw-toggle-all-relics">
          ${state.showAllWeaponRelics ? '当前：全部 16 枚' : '当前：适配 12 枚'}
        </button>
      </div>

      <div class="tw-relic-grid ${state.showAllWeaponRelics ? 'cols-4-dense' : ''}">
        ${cardsHtml}
      </div>

      <div class="tw-duo-bar">
        <span class="tw-duo-bar-lbl">双色织鸣</span>
        <div class="tw-duo-pills">${duosHtml}</div>
      </div>

      <div class="tw-detail-strip" id="tw-relic-detail-strip">${detailLine}</div>
    </div>`;
}

function buildBlessingsTabHtml(state: TestWorkbenchState): string {
  const knots = previewKnotsFromState(state);
  const relicSet = new Set(state.relics.map((r) => r.id));
  const selectedEntry =
    state.blessings.find((b) => b.companionId === state.selectedBlessingCompanion) ?? null;
  const selectedComp = selectedEntry ? COMPANION_MAP[selectedEntry.companionId] : null;

  const compCardsHtml = COMPANIONS.map((c) => {
    const entry = state.blessings.find((b) => b.companionId === c.id);
    const isFocused = selectedEntry?.companionId === c.id;
    const ks = entry?.keepsakeId ? KEEPSAKE_MAP[entry.keepsakeId] : null;
    const isSoulmate = !!entry && entry.keepsakeId === c.preferredKeepsake;
    return `
      <div class="tw-comp-card ${entry ? 'active' : ''} ${isFocused ? 'focused' : ''}" data-tw-comp="${c.id}">
        <div class="tw-comp-portrait">
          <img src="${c.spriteUrl}" width="28" height="28" alt="${c.name}" />
          ${ks ? `<span class="tw-comp-ks-gem" title="已镶嵌：${ks.name}">${safePx(ks.icon, 11)}</span>` : ''}
        </div>
        <div class="tw-comp-copy">
          <div class="tw-comp-name">${c.name}</div>
          <div class="tw-comp-sub">${entry ? (ks ? (isSoulmate ? `♥ ${ks.name}` : `✦ ${ks.name}`) : c.shortStat) : c.shortStat}</div>
        </div>
        ${
          entry
            ? `<div class="tw-comp-ops">
                 <button type="button" class="tw-comp-star-btn" data-tw-comp-star="${c.id}" title="点击切换星级 1~3★">${'★'.repeat(entry.stars)}</button>
                 <button type="button" class="tw-comp-del-btn" data-tw-comp-del="${c.id}" title="移出同行">×</button>
               </div>`
            : `<span class="tw-comp-add">+</span>`
        }
      </div>`;
  }).join('');

  const keepsakeCardsHtml = KEEPSAKES.map((ks) => {
    const holder = state.blessings.find((b) => b.keepsakeId === ks.id);
    const isOnSelected = !!selectedEntry && selectedEntry.keepsakeId === ks.id;
    const isPrefForSelected = !!selectedComp && selectedComp.preferredKeepsake === ks.id;
    const evalOpt = selectedComp
      ? evaluateCampfireKeepsakeOption(ks.id, selectedComp.id, knots, relicSet)
      : null;
    const duoUnlock = evalOpt && evalOpt.unlockedDuos.length > 0 && !isOnSelected
      ? DUO_RESONANCE_MAP[evalOpt.unlockedDuos[0]].name
      : '';
    const bondTitle = selectedComp ? describeKnotBond(selectedComp.id, ks.id).bondTitle : ks.knotModTitle;
    const badgeTxt = isOnSelected
      ? '已镶嵌'
      : isPrefForSelected
      ? '♥ 知音'
      : duoUnlock
      ? `★ ${duoUnlock}`
      : holder
      ? `${COMPANION_MAP[holder.companionId].name.slice(0, 2)}`
      : '';

    return `
      <button
        type="button"
        class="tw-ks-card ${isOnSelected ? 'bound-here' : holder ? 'bound-other' : ''} ${isPrefForSelected ? 'is-pref' : ''}"
        data-tw-keepsake="${ks.id}"
        title="${ks.name} · ${bondTitle}：${ks.knotModDesc}"
      >
        <div class="tw-ks-top">
          ${safePx(ks.icon, 14)}
          <span class="tw-ks-name">${ks.name}</span>
          ${badgeTxt ? `<span class="tw-ks-badge ${isOnSelected ? 'on' : isPrefForSelected ? 'pref' : duoUnlock ? 'duo' : ''}">${badgeTxt}</span>` : ''}
        </div>
        <div class="tw-ks-mod">${ks.knotModTitle.replace(/[【】]/g, '')}</div>
      </button>`;
  }).join('');

  return `
    <div class="tw-blessings-layout">
      <div class="tw-bless-band-head">
        <span>同行旅人祝福（最多 5 位 · 已选 <b>${state.blessings.length}/5</b>）</span>
        <div class="tw-toolbar-left">
          <button type="button" class="tw-mini-btn gold" id="btn-tw-auto-soulmate">一键知音满配</button>
          <button type="button" class="tw-mini-btn" id="btn-tw-clear-blessings">清空祝福</button>
        </div>
      </div>

      <div class="tw-comp-grid">${compCardsHtml}</div>

      <div class="tw-bless-band-head secondary">
        <span>${
          selectedComp
            ? `为 <b>${selectedComp.name}</b> 镶嵌信物祝福（点击装/卸）`
            : '点击下方任意信物自动招募知音并镶嵌祝福'
        }</span>
        <button
          type="button"
          class="tw-sense-toggle ${state.keepSensesIntact ? 'is-clear' : 'is-raw'}"
          id="btn-tw-toggle-senses"
          title="开启时享受全部信物祝福但不触发黑夜/素描/密文等感官剥离；关闭时体验真实感官割爱"
        >
          ${state.keepSensesIntact ? '视野：保留清晰感官' : '视野：体验真实割爱'}
        </button>
      </div>

      <div class="tw-ks-grid">${keepsakeCardsHtml}</div>
    </div>`;
}

export function buildTestWorkbenchHtml(
  world: GameWorld,
  state: TestWorkbenchState,
  mode: 'title' | 'ingame'
): string {
  const selectedStage = STAGE_DEFS[state.stageId] ?? STAGE_DEFS.village;
  const knots = previewKnotsFromState(state);
  const activeDuos = computeActiveDuoResonances(knots, new Set(state.relics.map((r) => r.id)));

  const bodyHtml =
    state.tab === 'stage'
      ? buildStageTabHtml(world, state)
      : state.tab === 'talents'
      ? buildTalentsTabHtml(world, state)
      : buildBlessingsTabHtml(state);

  const heading =
    mode === 'title' ? '测试模式 · 自由选关与无敌调试' : '测试工坊 · 实时调整天赋与祝福';

  const footerHtml =
    mode === 'title'
      ? `
        <button type="button" class="ts-ghost-btn" id="btn-ts-back">← 返回主画面</button>
        <button type="button" class="ts-launch-btn" id="btn-start-test">
          ${safePx('heart', 15)}
          <span>进入【${selectedStage.name}】${state.godMode ? '· 无敌' : ''}</span>
          <span class="ts-inline-keycap">ENTER</span>
        </button>`
      : `
        <div class="tw-ingame-footer-left">
          <button type="button" class="ts-ghost-btn" id="btn-tw-close">返回战斗 (ESC)</button>
          <button type="button" class="ts-ghost-btn" id="btn-tw-open-pause">切换其他模式 / 退出</button>
        </div>
        <button type="button" class="ts-launch-btn" id="btn-tw-apply">
          ${safePx('heart', 15)}
          <span>应用配装并继续战斗</span>
          <span class="ts-inline-keycap">ENTER</span>
        </button>`;

  const frameHtml = `
    <section
      class="tw-frame-shell mode-${mode}"
      style="background-image:url('./assets/ui/test_bench_frame.png');"
      aria-label="${heading}"
    >
      <div class="tw-header">
        <div class="tw-title-cluster">
          <img class="tw-emblem" src="./assets/ui/test_bench_emblem.png" width="32" height="32" alt="工坊徽章" />
          <div class="tw-title-text">
            <h2 class="tw-heading">${heading}</h2>
            <div class="tw-live-pills">
              <span class="tw-stat-pill">织法 <b>${state.relics.length}</b></span>
              <span class="tw-stat-pill">祝福 <b>${state.blessings.length}/5</b></span>
              <span class="tw-stat-pill ${activeDuos.length > 0 ? 'duo' : ''}">织鸣 <b>${activeDuos.length}</b></span>
            </div>
          </div>
        </div>

        <nav class="tw-tabs" role="tablist" aria-label="测试配置分类">
          <button type="button" class="tw-tab-btn ${state.tab === 'stage' ? 'active' : ''}" data-tw-tab="stage">关卡基础</button>
          <button type="button" class="tw-tab-btn ${state.tab === 'talents' ? 'active' : ''}" data-tw-tab="talents">天赋·织法</button>
          <button type="button" class="tw-tab-btn ${state.tab === 'blessings' ? 'active' : ''}" data-tw-tab="blessings">祝福·旅人</button>
        </nav>
      </div>

      <div class="tw-body">${bodyHtml}</div>

      <div class="tw-footer">${footerHtml}</div>
    </section>`;

  if (mode === 'ingame') {
    return `<div class="tw-modal-backdrop" id="tw-ingame-backdrop">${frameHtml}</div>`;
  }
  return frameHtml;
}

export interface TestWorkbenchCallbacks {
  rerender: () => void;
  onSyncTitleLegacyFields?: () => void;
  onBackTitle?: () => void;
  onLaunchOrApply: () => void;
  onCloseIngame?: () => void;
  onOpenPauseFromIngame?: () => void;
}

export function bindTestWorkbenchEvents(
  root: HTMLElement,
  world: GameWorld,
  state: TestWorkbenchState,
  cb: TestWorkbenchCallbacks
): void {
  const notify = () => {
    cb.onSyncTitleLegacyFields?.();
    cb.rerender();
  };

  root.querySelectorAll('[data-tw-tab]').forEach((el) => {
    const tab = el.getAttribute('data-tw-tab') as TestBenchTabId;
    el.addEventListener('click', () => {
      sound.unlock();
      state.tab = tab;
      sound.playGraze();
      notify();
    });
  });

  root.querySelectorAll('[data-ts-test-stage]').forEach((el) => {
    const sid = el.getAttribute('data-ts-test-stage') as StageId;
    el.addEventListener('click', () => {
      sound.unlock();
      if (!state.customTouched) {
        applyStagePresetToWorkbench(state, sid, world.weapon);
      } else {
        state.stageId = sid;
      }
      sound.playGraze();
      notify();
    });
  });

  root.querySelector('#btn-ts-toggle-god')?.addEventListener('click', () => {
    sound.unlock();
    state.godMode = !state.godMode;
    sound.playGraze();
    notify();
  });

  root.querySelectorAll('[data-tw-preset]').forEach((el) => {
    const preset = el.getAttribute('data-tw-preset');
    el.addEventListener('click', () => {
      sound.unlock();
      if (preset === 'stage') applyStagePresetToWorkbench(state, state.stageId, world.weapon);
      else if (preset === 'prismatic') applyFullPrismaticPreset(state, world.weapon);
      else if (preset === 'clear') clearWorkbenchBuild(state);
      sound.playRescueChime();
      notify();
    });
  });

  root.querySelectorAll('[data-tw-step]').forEach((el) => {
    const raw = el.getAttribute('data-tw-step') ?? '';
    const [kind, deltaStr] = raw.split(':');
    const delta = Number(deltaStr);
    el.addEventListener('click', () => {
      sound.unlock();
      state.customTouched = true;
      if (kind === 'hearts') {
        state.maxHearts = Math.max(1, Math.min(5, state.maxHearts + delta));
      } else if (kind === 'flowers') {
        state.driedFlowers = Math.max(0, Math.min(12, state.driedFlowers + delta));
      }
      sound.playGraze();
      notify();
    });
  });

  root.querySelectorAll('[data-tw-relic]').forEach((el) => {
    const rId = el.getAttribute('data-tw-relic') as WeaveRelicId;
    el.addEventListener('click', () => {
      sound.unlock();
      cycleRelicInWorkbench(state, rId, false);
      state.hoveredRelicId = rId;
      sound.playGraze();
      notify();
    });
    el.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      sound.unlock();
      cycleRelicInWorkbench(state, rId, true);
      sound.playGraze();
      notify();
    });
    el.addEventListener('mouseenter', () => {
      state.hoveredRelicId = rId;
      const strip = root.querySelector('#tw-relic-detail-strip');
      if (strip) {
        const def = WEAVE_RELIC_MAP[rId];
        const tier = state.relics.find((r) => r.id === rId)?.tier ?? 'silver';
        strip.innerHTML = `<b>${def.name}</b>（${AUGMENT_TIER_META[tier].label}）：${def.tiers[tier].headline}`;
      }
    });
  });

  root.querySelectorAll('[data-tw-all-tier]').forEach((el) => {
    const tier = el.getAttribute('data-tw-all-tier') as AugmentTier;
    el.addEventListener('click', () => {
      sound.unlock();
      setAllRelicsTierInWorkbench(state, tier);
      sound.playGraze();
      notify();
    });
  });

  root.querySelector('#btn-tw-clear-relics')?.addEventListener('click', () => {
    sound.unlock();
    state.customTouched = true;
    state.relics = [];
    sound.playGraze();
    notify();
  });

  root.querySelector('#btn-tw-toggle-all-relics')?.addEventListener('click', () => {
    sound.unlock();
    state.showAllWeaponRelics = !state.showAllWeaponRelics;
    sound.playGraze();
    notify();
  });

  root.querySelectorAll('[data-tw-comp]').forEach((el) => {
    const cid = el.getAttribute('data-tw-comp') as CompanionId;
    el.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('[data-tw-comp-star]') || target?.closest('[data-tw-comp-del]')) return;
      sound.unlock();
      toggleCompanionInWorkbench(state, cid, false);
      sound.playGraze();
      notify();
    });
  });

  root.querySelectorAll('[data-tw-comp-star]').forEach((el) => {
    const cid = el.getAttribute('data-tw-comp-star') as CompanionId;
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      sound.unlock();
      cycleCompanionStarsInWorkbench(state, cid);
      sound.playGraze();
      notify();
    });
  });

  root.querySelectorAll('[data-tw-comp-del]').forEach((el) => {
    const cid = el.getAttribute('data-tw-comp-del') as CompanionId;
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      sound.unlock();
      toggleCompanionInWorkbench(state, cid, true);
      sound.playGraze();
      notify();
    });
  });

  root.querySelectorAll('[data-tw-keepsake]').forEach((el) => {
    const ksId = el.getAttribute('data-tw-keepsake') as KeepsakeId;
    el.addEventListener('click', () => {
      sound.unlock();
      toggleKeepsakeForSelectedCompanion(state, ksId);
      sound.playGraze();
      notify();
    });
  });

  root.querySelector('#btn-tw-auto-soulmate')?.addEventListener('click', () => {
    sound.unlock();
    autoBindSoulmatesInWorkbench(state);
    sound.playRescueChime();
    notify();
  });

  root.querySelector('#btn-tw-clear-blessings')?.addEventListener('click', () => {
    sound.unlock();
    state.customTouched = true;
    state.blessings = [];
    state.selectedBlessingCompanion = null;
    sound.playGraze();
    notify();
  });

  root.querySelector('#btn-tw-toggle-senses')?.addEventListener('click', () => {
    sound.unlock();
    state.customTouched = true;
    state.keepSensesIntact = !state.keepSensesIntact;
    sound.playGraze();
    notify();
  });

  root.querySelector('#btn-ts-back')?.addEventListener('click', () => {
    sound.unlock();
    sound.playGraze();
    cb.onBackTitle?.();
  });

  root.querySelector('#btn-start-test')?.addEventListener('click', () => {
    sound.unlock();
    cb.onLaunchOrApply();
  });

  root.querySelector('#btn-tw-apply')?.addEventListener('click', () => {
    sound.unlock();
    cb.onLaunchOrApply();
  });

  root.querySelector('#btn-tw-close')?.addEventListener('click', () => {
    sound.unlock();
    cb.onCloseIngame?.();
  });

  root.querySelector('#btn-tw-open-pause')?.addEventListener('click', () => {
    sound.unlock();
    cb.onOpenPauseFromIngame?.();
  });

  root.querySelector('#tw-ingame-backdrop')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) {
      cb.onCloseIngame?.();
    }
  });
}
