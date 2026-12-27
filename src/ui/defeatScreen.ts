import '../styles/defeatScreen.css';
import { sound } from '../audio/soundEngine';
import {
  AUGMENT_TIER_META,
  DUO_RESONANCE_MAP,
  WEAPON_FORM_MAP,
  WEAVE_RELIC_MAP,
} from '../data/buildTree';
import {
  COMPANION_MAP,
  KEEPSAKE_MAP,
  maskTextWithLovePreserved,
} from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { getPixelIconUrl } from '../render/pixelIcons';
import { StageId } from '../types';
import { WEAPON_TITLE_META } from './titleScreen';

export type DefeatActionId = 'retry_finale' | 'retry_same' | 'back_title';

export interface DefeatScreenState {
  focusIndex: number;
}

export interface DefeatMenuItem {
  id: DefeatActionId;
  domId: string;
  label: string;
  hint: string;
  keycap: string;
  primary?: boolean;
}

export interface SummitRouteNode {
  stageId: StageId;
  shortLabel: string;
  status: 'cleared' | 'fell' | 'ahead';
  isSummit: boolean;
}

export interface DefeatActionHandlers {
  onRetryFinale: () => void;
  onRetrySame: () => void;
  onBackTitle: () => void;
  rerender?: () => void;
}

const STANDARD_ROUTE: ReadonlyArray<{ stageId: StageId; shortLabel: string }> = [
  { stageId: 'village', shortLabel: '雪镇' },
  { stageId: 'pine_forest', shortLabel: '松林' },
  { stageId: 'frozen_lake', shortLabel: '冰湖' },
  { stageId: 'clocktower_bridge', shortLabel: '古桥' },
  { stageId: 'blizzard_ridge', shortLabel: '绝岭' },
  { stageId: 'observatory', shortLabel: '山顶' },
];

const QUICK_ROUTE: ReadonlyArray<{ stageId: StageId; shortLabel: string }> = [
  { stageId: 'village', shortLabel: '雪镇' },
  { stageId: 'frozen_lake', shortLabel: '冰湖' },
  { stageId: 'clocktower_bridge', shortLabel: '古桥' },
  { stageId: 'observatory', shortLabel: '山顶' },
];

export function createInitialDefeatState(): DefeatScreenState {
  return { focusIndex: 0 };
}

function safePixelIconUrl(key: string, scale = 3): string {
  if (typeof document === 'undefined') return '';
  return getPixelIconUrl(key, scale);
}

function pxIcon(key: string, size = 14): string {
  return `<img class="px-icon" src="${safePixelIconUrl(key, 3)}" width="${size}" height="${size}" alt="${key}" />`;
}

function mask(world: GameWorld, text: string): string {
  return maskTextWithLovePreserved(text, world.hasSenseActive('pen'));
}

export function buildSummitRouteNodes(world: GameWorld): SummitRouteNode[] {
  const route = world.quickJudgeMode && !world.testMode ? QUICK_ROUTE : STANDARD_ROUTE;
  let fellIdx = route.findIndex((n) => n.stageId === world.stage.id);
  if (fellIdx < 0) {
    fellIdx = world.isFinale ? route.length - 1 : Math.max(0, Math.min(route.length - 1, world.wave - 1));
  }
  return route.map((node, idx) => ({
    stageId: node.stageId,
    shortLabel: node.shortLabel,
    status: idx < fellIdx ? 'cleared' : idx === fellIdx ? 'fell' : 'ahead',
    isSummit: node.stageId === 'observatory',
  }));
}

export function getDefeatMenuItems(world: GameWorld): DefeatMenuItem[] {
  const items: DefeatMenuItem[] = [];
  if (world.isFinale) {
    items.push({
      id: 'retry_finale',
      domId: 'btn-retry-finale',
      label: '回到山顶重守',
      hint: '直返星穹天文台再战',
      keycap: 'ENTER',
      primary: true,
    });
  }
  items.push({
    id: 'retry_same',
    domId: 'btn-retry-same',
    label: world.testMode ? '重新开始本次测试' : '重新点亮心灯',
    hint: world.testMode
      ? `重返 ${world.stage.name}`
      : world.isFinale
      ? '从第 1 夜重新启程'
      : '再织一程雪夜',
    keycap: world.isFinale ? 'R' : 'ENTER',
    primary: !world.isFinale,
  });
  items.push({
    id: 'back_title',
    domId: 'btn-back-title',
    label: '返回主画面',
    hint: '回到雪夜营地整装',
    keycap: 'ESC',
  });
  return items;
}

function pickDefeatWhisper(world: GameWorld): string {
  if (world.isFinale) {
    return '离她只差最后几步了。发条凉了一会儿，红围巾还暖着。';
  }
  if (world.knots.length >= 2) {
    return `第 ${world.wave} 夜的风雪吹凉了发条，可冰面还留着和大家一起织出的暖痕。`;
  }
  if (world.wave === 1 && world.totalKills === 0) {
    return '第一夜的风雪比预想更冷，不过红围巾和「我爱你」还好好捂在怀里。';
  }
  return `第 ${world.wave} 夜的风雪真冷啊，不过红围巾和「我爱你」还好好捂在怀里。`;
}

function pickCornerTacticHint(world: GameWorld): string {
  if (world.isFinale) {
    return '点亮三枚星辰透镜可聚焦破甲 · 绕背或右键雷切可打断圣像重击';
  }
  return '右键触发雷切破阵 · 绕柱、顺风或借火命中敌人可唤起【织绒护盾】';
}

export function buildDefeatScreenHtml(
  world: GameWorld,
  state: DefeatScreenState = createInitialDefeatState()
): string {
  const routeNodes = buildSummitRouteNodes(world);
  const menuItems = getDefeatMenuItems(world);
  const safeFocus = Math.max(0, Math.min(menuItems.length - 1, state.focusIndex));

  const weaponDef = WEAPON_FORM_MAP[world.weapon];
  const weaponMeta = WEAPON_TITLE_META[world.weapon];
  const weaponFallback = safePixelIconUrl(weaponDef.icon, 4);

  const locationLine = world.isFinale
    ? `止步于终夜 · ${world.stage.name}`
    : `止步于第 ${world.wave} 夜 · ${world.stage.name}`;

  const routeHtml = routeNodes
    .map((node, idx) => {
      const segCleared = idx > 0 && routeNodes[idx - 1].status === 'cleared';
      const segToFell = idx > 0 && node.status === 'fell';
      const segCls = segCleared && !segToFell
        ? 'ds-route-line cleared'
        : segToFell
        ? 'ds-route-line to-fell'
        : 'ds-route-line ahead';
      const lineHtml = idx > 0 ? `<span class="${segCls}" aria-hidden="true"></span>` : '';
      return `
        ${lineHtml}
        <div class="ds-route-node is-${node.status} ${node.isSummit ? 'is-summit' : ''}">
          <span class="ds-node-pip" aria-hidden="true"></span>
          <span class="ds-node-label">${node.isSummit ? '✦ ' : ''}${mask(world, node.shortLabel)}</span>
        </div>`;
    })
    .join('');

  const ownedRelics = Array.from(world.relics);
  const relicIconsHtml = ownedRelics
    .slice(0, 6)
    .map((rId) => {
      const def = WEAVE_RELIC_MAP[rId];
      const tier = world.getRelicTier(rId) ?? 'silver';
      const tMeta = AUGMENT_TIER_META[tier];
      return `
        <span class="ds-relic-chip tier-${tier}" title="${def.name}（${tMeta.label}）">
          <img src="${def.iconImg}" width="24" height="24" alt="${def.name}" />
        </span>`;
    })
    .join('');

  const companionIconsHtml = world.knots
    .slice(0, 5)
    .map((k) => {
      const comp = COMPANION_MAP[k.companionId];
      const ks = k.keepsakeId ? KEEPSAKE_MAP[k.keepsakeId] : null;
      const tip = ks ? `${comp.name} · 携【${ks.name}】` : comp.name;
      return `
        <span class="ds-comp-chip" title="${tip}">
          <img src="${comp.spriteUrl}" width="26" height="26" alt="${comp.name}" />
          ${ks ? `<span class="ds-comp-gem">${pxIcon(ks.icon, 10)}</span>` : ''}
        </span>`;
    })
    .join('');

  const duoTagHtml =
    world.activeDuos.length > 0
      ? world.activeDuos
          .slice(0, 2)
          .map((id) => `<span class="ds-duo-note">★ ${mask(world, DUO_RESONANCE_MAP[id].name)}</span>`)
          .join('')
      : '';

  const hasBuildItems = ownedRelics.length > 0 || world.knots.length > 0;
  const artifactsTrayHtml = hasBuildItems
    ? `
      <div class="ds-artifact-groups">
        ${relicIconsHtml ? `<div class="ds-icon-cluster" aria-label="红线织法">${relicIconsHtml}</div>` : ''}
        ${companionIconsHtml ? `<div class="ds-icon-cluster" aria-label="同行旅人">${companionIconsHtml}</div>` : ''}
        ${duoTagHtml}
      </div>`
    : `<div class="ds-artifact-empty">${mask(world, '尚未习得织法与旅人羁绊 · 仅携红围巾孤行')}</div>`;

  const menuHtml = menuItems
    .map((item, idx) => {
      const focused = idx === safeFocus;
      return `
        <button
          type="button"
          id="${item.domId}"
          class="ds-menu-item ${focused ? 'focused' : ''} ${item.primary ? 'is-primary' : ''}"
          data-ds-action="${item.id}"
          data-ds-index="${idx}"
        >
          <span class="ds-menu-cursor" aria-hidden="true">▸</span>
          <span class="ds-menu-label">${mask(world, item.label)}</span>
          <span class="ds-menu-hint">${mask(world, item.hint)}</span>
          <kbd class="ds-menu-key">${item.keycap}</kbd>
        </button>`;
    })
    .join('');

  return `
    <div class="defeat-screen-overlay" id="defeat-screen-overlay">
      <div class="ds-stage-right">
        <section class="ds-editorial-column" aria-label="熄灯战报">
          <header class="ds-header">
            <div class="ds-kicker-row">
              <span class="ds-kicker-ident">
                ${pxIcon('heart_empty', 14)}
                <span>UNIT-143 · 发条暂歇</span>
              </span>
              <span class="ds-distance-tag">${mask(world, world.stage.summitDistanceLabel)}</span>
            </div>
            <h1 class="ds-heading">${mask(world, '心 灯 暂 熄')}</h1>
            <div class="ds-location-line">${mask(world, locationLine)}</div>
            <div class="ds-hairline-rule" aria-hidden="true"></div>
          </header>

          <div class="ds-route-block" aria-label="登顶路线进度">
            <div class="ds-route-track">
              ${routeHtml}
            </div>
          </div>

          <div class="ds-ledger-strip" aria-label="本程数据">
            <div class="ds-ledger-cell">
              <span class="ds-ledger-lbl">驱散寒影</span>
              <span class="ds-ledger-val">${world.totalKills}</span>
            </div>
            <div class="ds-ledger-cell">
              <span class="ds-ledger-lbl">最炽暖光</span>
              <span class="ds-ledger-val">${world.maxSingleLoopDamage.toLocaleString()}</span>
            </div>
            <div class="ds-ledger-cell">
              <span class="ds-ledger-lbl">红线织法</span>
              <span class="ds-ledger-val">${world.relics.size}</span>
            </div>
            <div class="ds-ledger-cell">
              <span class="ds-ledger-lbl">同行旅人</span>
              <span class="ds-ledger-val">${world.knots.length}<span class="ds-ledger-denom"> / 5</span></span>
            </div>
          </div>

          <div class="ds-loadout-shelf" aria-label="本局携行">
            <div class="ds-weapon-pill" title="${weaponDef.name}">
              <img
                class="ds-weapon-img"
                src="${weaponMeta.badgeImg}"
                width="34"
                height="34"
                alt="${weaponDef.name}"
                onerror="this.onerror=null; this.src='${weaponFallback}';"
              />
              <div class="ds-weapon-meta">
                <span class="ds-weapon-kicker">手持形态</span>
                <span class="ds-weapon-name">${mask(world, weaponMeta.shortName)}</span>
              </div>
            </div>
            <span class="ds-shelf-divider" aria-hidden="true"></span>
            <div class="ds-artifacts-wrap">
              ${artifactsTrayHtml}
            </div>
          </div>

          <blockquote class="ds-whisper-line">
            ${mask(world, pickDefeatWhisper(world))}
          </blockquote>

          <nav class="ds-action-menu" aria-label="战败操作">
            ${menuHtml}
          </nav>
        </section>
      </div>

      <div class="ds-corner-left">
        ${pxIcon('shield_silk', 13)}
        <span>${mask(world, pickCornerTacticHint(world))}</span>
      </div>

      <div class="ds-corner-right">
        <span><kbd>↑↓</kbd> 选择</span>
        <span><kbd>R</kbd> 快速重燃</span>
        <span><kbd>ESC</kbd> 主画面</span>
      </div>
    </div>`;
}

export function triggerDefeatAction(
  action: DefeatActionId,
  handlers: DefeatActionHandlers
): void {
  sound.unlock();
  if (action === 'retry_finale') {
    handlers.onRetryFinale();
    return;
  }
  if (action === 'retry_same') {
    handlers.onRetrySame();
    return;
  }
  handlers.onBackTitle();
}

export function handleDefeatKeyDown(
  code: string,
  world: GameWorld,
  state: DefeatScreenState,
  handlers: DefeatActionHandlers
): { handled: boolean; needsRender: boolean } {
  if (world.phase !== 'gameover') return { handled: false, needsRender: false };
  // 刚切入战败画卷前 0.45s 吞掉激战残留按键，彻底杜绝“刚死一瞬间按空格/方向键直接闪退回主画面或秒重开”！
  if (world.defeatInputLockTimer > 0) return { handled: true, needsRender: false };
  const items = getDefeatMenuItems(world);
  if (items.length === 0) return { handled: false, needsRender: false };

  if (code === 'ArrowDown' || code === 'KeyS') {
    state.focusIndex = (state.focusIndex + 1) % items.length;
    sound.unlock();
    sound.playGraze();
    return { handled: true, needsRender: true };
  }
  if (code === 'ArrowUp' || code === 'KeyW') {
    state.focusIndex = (state.focusIndex - 1 + items.length) % items.length;
    sound.unlock();
    sound.playGraze();
    return { handled: true, needsRender: true };
  }
  if (code === 'KeyR') {
    triggerDefeatAction('retry_same', handlers);
    return { handled: true, needsRender: false };
  }
  if (code === 'Escape' || code === 'Backspace') {
    triggerDefeatAction('back_title', handlers);
    return { handled: true, needsRender: false };
  }
  if (code === 'Enter' || code === 'Space') {
    const target = items[state.focusIndex] ?? items[0];
    triggerDefeatAction(target.id, handlers);
    return { handled: true, needsRender: false };
  }
  return { handled: false, needsRender: false };
}

export function bindDefeatScreenEvents(
  root: HTMLElement,
  world: GameWorld,
  state: DefeatScreenState,
  handlers: DefeatActionHandlers
): void {
  if (world.phase !== 'gameover') return;

  root.querySelectorAll('[data-ds-action]').forEach((el) => {
    const action = el.getAttribute('data-ds-action') as DefeatActionId;
    const idx = Number(el.getAttribute('data-ds-index'));
    el.addEventListener('mouseenter', () => {
      if (Number.isFinite(idx) && state.focusIndex !== idx) {
        state.focusIndex = idx;
        root.querySelectorAll('.ds-menu-item').forEach((item, i) => {
          item.classList.toggle('focused', i === idx);
        });
        sound.unlock();
        sound.playGraze();
      }
    });
    el.addEventListener('click', () => {
      if (world.defeatInputLockTimer > 0.12) return;
      triggerDefeatAction(action, handlers);
    });
  });
}
