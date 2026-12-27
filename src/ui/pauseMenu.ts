import '../styles/testAndPause.css';
import { sound } from '../audio/soundEngine';
import { WEAPON_FORM_MAP } from '../data/buildTree';
import { maskTextWithLovePreserved } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { WEAPON_TITLE_META } from './titleScreen';

export type PauseActionId =
  | 'resume'
  | 'open_workbench'
  | 'restart'
  | 'goto_test'
  | 'goto_loadout'
  | 'goto_home';

export interface PauseMenuState {
  focusIndex: number;
}

export interface PauseMenuItem {
  id: PauseActionId;
  domId: string;
  label: string;
  hint: string;
  keycap?: string;
  primary?: boolean;
  accent?: boolean;
}

export interface PauseMenuHandlers {
  onResume: () => void;
  onOpenWorkbench: () => void;
  onRestart: () => void;
  onGotoTest: () => void;
  onGotoLoadout: () => void;
  onGotoHome: () => void;
  rerender: () => void;
}

export function createInitialPauseState(): PauseMenuState {
  return { focusIndex: 0 };
}

export function getPauseMenuItems(world: GameWorld): PauseMenuItem[] {
  const items: PauseMenuItem[] = [
    {
      id: 'resume',
      domId: 'btn-pm-resume',
      label: '继续当前雪夜',
      hint: '回到暂停前的冰面',
      keycap: 'ESC',
      primary: true,
    },
  ];
  if (world.testMode) {
    items.push({
      id: 'open_workbench',
      domId: 'btn-pm-workbench',
      label: '自选天赋与祝福',
      hint: '热切红线织法、旅人羁绊与无敌',
      keycap: 'B',
      accent: true,
    });
  }
  items.push(
    {
      id: 'restart',
      domId: 'btn-pm-restart',
      label: world.testMode ? '重开当前测试关卡' : '重新开始本程旅途',
      hint: world.testMode
        ? `保留当前配装重返 ${world.stage.name}`
        : world.quickJudgeMode
        ? '重开三夜速览'
        : '重开五夜远征',
      keycap: 'R',
    },
    {
      id: 'goto_test',
      domId: 'btn-pm-goto-test',
      label: '选择其他关卡 · 测试模式',
      hint: '任选六大舞台并自配天赋与祝福',
    },
    {
      id: 'goto_loadout',
      domId: 'btn-pm-goto-loadout',
      label: '切换游玩模式 · 整装选武',
      hint: '切换五夜远征 / 三夜速览 / 三武器',
    },
    {
      id: 'goto_home',
      domId: 'btn-pm-goto-home',
      label: '退出至主画面',
      hint: '返回冬夜营地首页',
    }
  );
  return items;
}

function mask(world: GameWorld, text: string): string {
  return maskTextWithLovePreserved(text, world.hasSenseActive('pen'));
}

export function buildPauseMenuHtml(
  world: GameWorld,
  state: PauseMenuState = createInitialPauseState()
): string {
  const items = getPauseMenuItems(world);
  const safeFocus = Math.max(0, Math.min(items.length - 1, state.focusIndex));
  const weaponDef = WEAPON_FORM_MAP[world.weapon];
  const weaponMeta = WEAPON_TITLE_META[world.weapon];

  const modeLabel = world.testMode
    ? '测试模式'
    : world.quickJudgeMode
    ? '三夜速览'
    : '五夜远征';
  const stageLine = world.isFinale
    ? `${modeLabel} · 终夜 ${world.stage.name}`
    : `${modeLabel} · 第 ${world.wave} 夜 ${world.stage.name}`;

  const menuHtml = items
    .map((item, idx) => {
      const focused = idx === safeFocus;
      return `
        <button
          type="button"
          id="${item.domId}"
          class="pm-menu-item ${focused ? 'focused' : ''} ${item.primary ? 'is-primary' : ''} ${item.accent ? 'is-accent' : ''}"
          data-pm-action="${item.id}"
          data-pm-index="${idx}"
        >
          <span class="pm-cursor" aria-hidden="true">▸</span>
          <span class="pm-copy">
            <span class="pm-label">${mask(world, item.label)}</span>
            <span class="pm-hint">${mask(world, item.hint)}</span>
          </span>
          ${item.keycap ? `<kbd class="pm-keycap">${item.keycap}</kbd>` : ''}
        </button>`;
    })
    .join('');

  return `
    <div class="pm-backdrop" id="pause-menu-overlay" role="dialog" aria-modal="true" aria-label="冬夜暂歇菜单">
      <div
        class="pm-frame-shell"
        style="background-image:url('./assets/ui/pause_menu_frame.png');"
      >
        <header class="pm-header">
          <h2 class="pm-heading">${mask(world, '冬 夜 暂 歇')}</h2>
          <div class="pm-subtitle">${mask(world, stageLine)}</div>
          <div class="pm-hairline" aria-hidden="true"></div>
        </header>

        <div class="pm-status-strip">
          <span class="pm-weapon-chip">
            <img src="${weaponMeta.badgeImg}" width="22" height="22" alt="${weaponDef.name}" />
            <span>${mask(world, weaponMeta.shortName)}</span>
          </span>
          <span class="pm-stat-item">织法 <b>${world.relics.size}</b></span>
          <span class="pm-stat-item">旅人 <b>${world.knots.length}/5</b></span>
          <span class="pm-stat-item">驱散 <b>${world.totalKills}</b></span>
        </div>

        <nav class="pm-menu-list" aria-label="暂停与退出选项">
          ${menuHtml}
        </nav>

        <footer class="pm-footer-keys">
          <span><kbd>↑↓</kbd> 选择</span>
          <span><kbd>ENTER</kbd> 确认</span>
          <span><kbd>ESC</kbd> 继续</span>
        </footer>
      </div>
    </div>`;
}

export function triggerPauseAction(action: PauseActionId, handlers: PauseMenuHandlers): void {
  sound.unlock();
  if (action === 'resume') handlers.onResume();
  else if (action === 'open_workbench') handlers.onOpenWorkbench();
  else if (action === 'restart') handlers.onRestart();
  else if (action === 'goto_test') handlers.onGotoTest();
  else if (action === 'goto_loadout') handlers.onGotoLoadout();
  else handlers.onGotoHome();
}

export function handlePauseKeyDown(
  code: string,
  world: GameWorld,
  state: PauseMenuState,
  handlers: PauseMenuHandlers
): { handled: boolean; needsRender: boolean } {
  if (!world.paused) return { handled: false, needsRender: false };
  const items = getPauseMenuItems(world);
  if (items.length === 0) return { handled: false, needsRender: false };

  if (code === 'Escape') {
    handlers.onResume();
    return { handled: true, needsRender: false };
  }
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
    triggerPauseAction('restart', handlers);
    return { handled: true, needsRender: false };
  }
  if (code === 'KeyB' && world.testMode) {
    triggerPauseAction('open_workbench', handlers);
    return { handled: true, needsRender: false };
  }
  if (code === 'Enter' || code === 'Space') {
    const target = items[state.focusIndex] ?? items[0];
    triggerPauseAction(target.id, handlers);
    return { handled: true, needsRender: false };
  }
  return { handled: false, needsRender: false };
}

export function bindPauseMenuEvents(
  root: HTMLElement,
  world: GameWorld,
  state: PauseMenuState,
  handlers: PauseMenuHandlers
): void {
  if (!world.paused) return;

  root.querySelector('#pause-menu-overlay')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) {
      handlers.onResume();
    }
  });

  root.querySelectorAll('[data-pm-action]').forEach((el) => {
    const action = el.getAttribute('data-pm-action') as PauseActionId;
    const idx = Number(el.getAttribute('data-pm-index'));
    el.addEventListener('mouseenter', () => {
      if (Number.isFinite(idx) && state.focusIndex !== idx) {
        state.focusIndex = idx;
        root.querySelectorAll('.pm-menu-item').forEach((item, i) => {
          item.classList.toggle('focused', i === idx);
        });
        sound.unlock();
        sound.playGraze();
      }
    });
    el.addEventListener('click', () => {
      triggerPauseAction(action, handlers);
    });
  });
}
