import '../styles/titleScreen.css';
import { sound } from '../audio/soundEngine';
import { WEAPON_FORMS, WEAPON_FORM_MAP } from '../data/buildTree';
import { KEEPSAKES } from '../data/roguelikeData';
import { GameWorld } from '../game/gameWorld';
import { getPixelIconUrl } from '../render/pixelIcons';
import { WeaponFormId } from '../types';

export type TitleViewId = 'home' | 'loadout' | 'guide';
export type GuideTabId = 'basics' | 'keepsakes';

export interface TitleScreenState {
  view: TitleViewId;
  focusIndex: number;
  selectedQuickMode: boolean;
  guideTab: GuideTabId;
}

export interface WeaponTitleMeta {
  badgeImg: string;
  loveSubtitle: string;
  slotKey: number;
  shortName: string;
}

export const WEAPON_TITLE_META: Record<WeaponFormId, WeaponTitleMeta> = {
  loop_scarf: {
    badgeImg: './assets/augments/shepherd_cord.png',
    loveSubtitle: '「把需要守护的人，一圈圈抱进怀里」',
    slotKey: 1,
    shortName: '织环围巾',
  },
  taut_fist: {
    badgeImg: './assets/augments/spring_coil_fist.png',
    loveSubtitle: '「缠紧双臂红线，替身后的人劈开风雪」',
    slotKey: 2,
    shortName: '绷弦红拳',
  },
  shuttle_needle: {
    badgeImg: './assets/augments/five_needle_loom.png',
    loveSubtitle: '「走得再远，红线另一头始终系着你」',
    slotKey: 3,
    shortName: '飞梭织针',
  },
};

export interface TitleHomeMenuItem {
  id: 'expedition' | 'quick' | 'instant' | 'guide';
  label: string;
  hint: string;
  primary?: boolean;
}

export function createInitialTitleState(): TitleScreenState {
  return {
    view: 'home',
    focusIndex: 0,
    selectedQuickMode: false,
    guideTab: 'basics',
  };
}

export function getHomeMenuItems(world: GameWorld): TitleHomeMenuItem[] {
  const curWeapon = WEAPON_TITLE_META[world.weapon];
  return [
    {
      id: 'expedition',
      label: '踏上雪夜远征',
      hint: '五夜完整旅途 · 择武器出发',
      primary: true,
    },
    {
      id: 'quick',
      label: '三夜速览终局',
      hint: '快节奏体验核心与山顶终战',
    },
    {
      id: 'instant',
      label: '带着红围巾立刻出发',
      hint: `当前形态 · ${curWeapon.shortName}`,
    },
    {
      id: 'guide',
      label: '旅途与操作手记',
      hint: '核心玩法 · 八件感官信物',
    },
  ];
}

function safePixelIconUrl(key: string, scale = 3): string {
  if (typeof document === 'undefined') return '';
  return getPixelIconUrl(key, scale);
}

function pxIcon(key: string, size = 18): string {
  return `<img class="px-icon" src="${safePixelIconUrl(key, 3)}" width="${size}" height="${size}" alt="${key}" />`;
}

function buildHomeStageHtml(world: GameWorld, state: TitleScreenState): string {
  const items = getHomeMenuItems(world);
  const menuHtml = items
    .map((item, idx) => {
      const focused = state.focusIndex === idx;
      return `
        <button
          type="button"
          class="ts-menu-item ${focused ? 'focused' : ''} ${item.primary ? 'is-primary' : ''}"
          data-ts-action="${item.id}"
          data-ts-index="${idx}"
        >
          <span class="ts-menu-cursor" aria-hidden="true">▸</span>
          <span class="ts-menu-label">${item.label}</span>
          <span class="ts-menu-hint">${item.hint}</span>
        </button>`;
    })
    .join('');

  return `
    <div class="ts-home-stage">
      <div class="ts-logo-lockup">
        <img
          class="ts-logo-img"
          src="./assets/ui/title_logo.png"
          alt="Less Than Three <3"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='block';"
        />
        <h1 class="ts-logo-fallback" style="display:none;">
          Less Than Three <span class="ts-heart-accent">&lt;3</span>
        </h1>
        <div class="ts-cn-lockup">
          <span class="ts-brass-rule"></span>
          ${pxIcon('heart', 14)}
          <span class="ts-cn-title">小 于 三</span>
          ${pxIcon('heart', 14)}
          <span class="ts-brass-rule"></span>
        </div>
        <p class="ts-epigraph">她把光、色彩与旋律缝进你的胸口，自己沉睡在山顶。</p>
      </div>

      <nav class="ts-menu-list" aria-label="主菜单">
        ${menuHtml}
      </nav>
    </div>`;
}

function buildLoadoutStageHtml(world: GameWorld, state: TitleScreenState): string {
  const selectedForm = WEAPON_FORM_MAP[world.weapon];

  const cardsHtml = WEAPON_FORMS.map((wf) => {
    const meta = WEAPON_TITLE_META[wf.id];
    const isSelected = world.weapon === wf.id;
    const fallbackIcon = safePixelIconUrl(wf.icon, 4);
    return `
      <button
        type="button"
        class="ts-weapon-row ${isSelected ? 'selected' : ''}"
        data-weapon-id="${wf.id}"
      >
        <div class="ts-weapon-emblem-box">
          <img
            class="ts-weapon-emblem"
            src="${meta.badgeImg}"
            width="58"
            height="58"
            alt="${wf.name}"
            onerror="this.onerror=null; this.src='${fallbackIcon}';"
          />
          <span class="ts-weapon-keycap">${meta.slotKey}</span>
        </div>
        <div class="ts-weapon-copy">
          <div class="ts-weapon-head">
            <span class="ts-weapon-name">${wf.name}</span>
            <span class="ts-weapon-badge">${wf.badge}</span>
          </div>
          <div class="ts-weapon-love">${meta.loveSubtitle}</div>
          <div class="ts-weapon-desc">${wf.strengthNote}</div>
        </div>
        <div class="ts-weapon-check">${isSelected ? '已择' : ''}</div>
      </button>`;
  }).join('');

  const curMeta = WEAPON_TITLE_META[world.weapon];
  const launchLabel = state.selectedQuickMode
    ? `带着${curMeta.shortName}出发 · 三夜速览`
    : `带着${curMeta.shortName}出发 · 五夜`;

  return `
    <section class="ts-drawer-panel ts-loadout-panel" aria-label="行前整装">
      <div class="ts-drawer-head">
        <div>
          <h2 class="ts-drawer-title">行前整装 · 择一红线形态</h2>
          <div class="ts-drawer-sub">三把武器同源红毛线，均兼容全部破晓织法与旅人感官羁绊</div>
        </div>
        <div class="ts-mode-toggle" role="group" aria-label="旅途模式">
          <button
            type="button"
            class="ts-mode-btn ${!state.selectedQuickMode ? 'active' : ''}"
            data-ts-mode="standard"
          >五夜完整</button>
          <button
            type="button"
            class="ts-mode-btn ${state.selectedQuickMode ? 'active' : ''}"
            data-ts-mode="quick"
          >三夜速览</button>
        </div>
      </div>

      <div class="ts-weapon-list">
        ${cardsHtml}
      </div>

      <div class="ts-control-strip">
        <span class="ts-control-tag">操控方式</span>
        <span class="ts-control-text">${selectedForm.controlHint}</span>
      </div>

      <div class="ts-drawer-footer">
        <button type="button" class="ts-ghost-btn" id="btn-ts-back">← 返回主画面</button>
        <button
          type="button"
          class="ts-launch-btn"
          id="${state.selectedQuickMode ? 'btn-start-quick' : 'btn-start-standard'}"
        >
          ${pxIcon('heart', 16)}
          <span>${launchLabel}</span>
          <span class="ts-inline-keycap">ENTER</span>
        </button>
      </div>
    </section>`;
}

function buildGuideStageHtml(state: TitleScreenState): string {
  const basicsHtml = `
    <div class="ts-guide-pillars">
      <div class="ts-guide-pillar">
        <div class="ts-pillar-icon">${pxIcon('spool', 22)}</div>
        <div class="ts-pillar-body">
          <div class="ts-pillar-title">滑行织线 · 破冰救旅人</div>
          <div class="ts-pillar-desc">在雪夜冰面自由滑行，以围圈、蓄力重拳或牵线飞针驱散寒影，破冰解救受困旅人。</div>
        </div>
      </div>
      <div class="ts-guide-pillar">
        <div class="ts-pillar-icon">${pxIcon('lantern', 22)}</div>
        <div class="ts-pillar-body">
          <div class="ts-pillar-title">围炉割爱 · 以感官换羁绊</div>
          <div class="ts-pillar-desc">破晓篝火可将随身 8 件信物（光/色/声/时等）赠予旅人，让渡感官以唤醒强力羁绊。</div>
        </div>
      </div>
      <div class="ts-guide-pillar">
        <div class="ts-pillar-icon">${pxIcon('flower', 22)}</div>
        <div class="ts-pillar-body">
          <div class="ts-pillar-title">红线织法 · 山顶破晓重逢</div>
          <div class="ts-pillar-desc">按白银 → 鎏金 → 棱彩习得红线织法与双色织鸣，攒干花补给淬炼，直抵山顶天文台。</div>
        </div>
      </div>
    </div>
    <div class="ts-key-grid">
      <div class="ts-key-cell"><kbd>鼠标 / WASD</kbd><span>冰面滑行移动</span></div>
      <div class="ts-key-cell"><kbd>左键</kbd><span>织步 / 蓄力拳 / 射针</span></div>
      <div class="ts-key-cell"><kbd>空格</kbd><span>轻跃闪避 / 冲锋</span></div>
      <div class="ts-key-cell"><kbd>右键 / Shift</kbd><span>怀表慢放 / 飞梭收线</span></div>
      <div class="ts-key-cell"><kbd>1 ~ 8</kbd><span>随身信物主动技</span></div>
      <div class="ts-key-cell"><kbd>E</kbd><span>白羽钢笔闪电特技</span></div>
    </div>`;

  const keepsakesHtml = `
    <div class="ts-keepsake-grid">
      ${KEEPSAKES.map(
        (ks) => `
        <div class="ts-ks-item">
          <div class="ts-ks-top">
            ${pxIcon(ks.icon, 18)}
            <span class="ts-ks-name">[${ks.slotKey}] ${ks.name}</span>
          </div>
          <div class="ts-ks-loss">割爱代价：${ks.lossShortTag ?? '卸载模块'}</div>
          <div class="ts-ks-mod">${ks.knotModTitle}</div>
        </div>`
      ).join('')}
    </div>`;

  return `
    <section class="ts-drawer-panel ts-guide-panel" aria-label="旅途与操作手记">
      <div class="ts-drawer-head">
        <div>
          <h2 class="ts-drawer-title">UNIT-143 · 雪夜旅途手记</h2>
          <div class="ts-drawer-sub">写给第一位踏雪而行的发条信使</div>
        </div>
        <div class="ts-mode-toggle" role="tablist">
          <button
            type="button"
            class="ts-mode-btn ${state.guideTab === 'basics' ? 'active' : ''}"
            data-ts-guide-tab="basics"
          >玩法与键位</button>
          <button
            type="button"
            class="ts-mode-btn ${state.guideTab === 'keepsakes' ? 'active' : ''}"
            data-ts-guide-tab="keepsakes"
          >八件感官信物</button>
        </div>
      </div>

      <div class="ts-guide-content">
        ${state.guideTab === 'basics' ? basicsHtml : keepsakesHtml}
      </div>

      <div class="ts-drawer-footer">
        <button type="button" class="ts-ghost-btn" id="btn-ts-back">← 返回主画面</button>
        <button type="button" class="ts-launch-btn sm" id="btn-ts-go-loadout">
          <span>前往择选红线武器 ▸</span>
        </button>
      </div>
    </section>`;
}

export function buildTitleScreenHtml(world: GameWorld, state: TitleScreenState): string {
  const stageHtml =
    state.view === 'home'
      ? buildHomeStageHtml(world, state)
      : state.view === 'loadout'
      ? buildLoadoutStageHtml(world, state)
      : buildGuideStageHtml(state);

  const footerKeysHtml =
    state.view === 'home'
      ? `<span><kbd>↑↓</kbd> 选择</span><span><kbd>ENTER</kbd> 确认</span>`
      : state.view === 'loadout'
      ? `<span><kbd>1-3 / ↑↓</kbd> 切换武器</span><span><kbd>ENTER</kbd> 出发</span><span><kbd>ESC</kbd> 返回</span>`
      : `<span><kbd>ESC</kbd> 返回主画面</span>`;

  return `
    <div class="title-screen-overlay view-${state.view}">
      <div class="ts-stage-right">
        ${stageHtml}
      </div>

      <div class="ts-corner-left">
        ${pxIcon('heart', 13)}
        <span>UNIT-143 · WINTER EXPEDITION</span>
      </div>

      <div class="ts-corner-right">
        ${footerKeysHtml}
      </div>
    </div>`;
}

export interface TitleBindCallbacks {
  rerender: () => void;
}

export function activateHomeMenuAction(
  world: GameWorld,
  state: TitleScreenState,
  action: TitleHomeMenuItem['id']
): boolean {
  sound.unlock();
  if (action === 'expedition') {
    state.selectedQuickMode = false;
    state.view = 'loadout';
    sound.playGraze();
    return true;
  }
  if (action === 'quick') {
    state.selectedQuickMode = true;
    state.view = 'loadout';
    sound.playGraze();
    return true;
  }
  if (action === 'instant') {
    world.startNewRun(false);
    return false;
  }
  if (action === 'guide') {
    state.view = 'guide';
    state.guideTab = 'basics';
    sound.playGraze();
    return true;
  }
  return false;
}

export function handleTitleKeyDown(
  code: string,
  world: GameWorld,
  state: TitleScreenState
): { handled: boolean; needsRender: boolean } {
  if (world.phase !== 'title') return { handled: false, needsRender: false };

  if (state.view === 'home') {
    const items = getHomeMenuItems(world);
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
    if (code === 'Enter' || code === 'Space') {
      const target = items[state.focusIndex] ?? items[0];
      const needsRender = activateHomeMenuAction(world, state, target.id);
      return { handled: true, needsRender };
    }
    return { handled: false, needsRender: false };
  }

  if (state.view === 'loadout') {
    const order = WEAPON_FORMS.map((w) => w.id);
    const curIdx = Math.max(0, order.indexOf(world.weapon));
    if (code === 'Escape' || code === 'Backspace') {
      state.view = 'home';
      sound.playGraze();
      return { handled: true, needsRender: true };
    }
    if (code === 'ArrowDown' || code === 'ArrowRight' || code === 'KeyS' || code === 'KeyD') {
      sound.unlock();
      world.selectWeaponForm(order[(curIdx + 1) % order.length]);
      return { handled: true, needsRender: false };
    }
    if (code === 'ArrowUp' || code === 'ArrowLeft' || code === 'KeyW' || code === 'KeyA') {
      sound.unlock();
      world.selectWeaponForm(order[(curIdx - 1 + order.length) % order.length]);
      return { handled: true, needsRender: false };
    }
    if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
      const idx = Number(code.replace('Digit', '')) - 1;
      if (order[idx]) {
        sound.unlock();
        world.selectWeaponForm(order[idx]);
      }
      return { handled: true, needsRender: false };
    }
    if (code === 'Enter' || code === 'Space') {
      sound.unlock();
      world.startNewRun(state.selectedQuickMode);
      return { handled: true, needsRender: false };
    }
    return { handled: false, needsRender: false };
  }

  if (state.view === 'guide') {
    if (code === 'Escape' || code === 'Backspace') {
      state.view = 'home';
      sound.playGraze();
      return { handled: true, needsRender: true };
    }
    if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') {
      state.guideTab = state.guideTab === 'basics' ? 'keepsakes' : 'basics';
      sound.playGraze();
      return { handled: true, needsRender: true };
    }
  }

  return { handled: false, needsRender: false };
}

export function bindTitleScreenEvents(
  root: HTMLElement,
  world: GameWorld,
  state: TitleScreenState,
  cb: TitleBindCallbacks
): void {
  if (world.phase !== 'title') return;

  root.querySelectorAll('[data-ts-action]').forEach((el) => {
    const action = el.getAttribute('data-ts-action') as TitleHomeMenuItem['id'];
    const idx = Number(el.getAttribute('data-ts-index'));
    el.addEventListener('mouseenter', () => {
      if (Number.isFinite(idx) && state.focusIndex !== idx) {
        state.focusIndex = idx;
        root.querySelectorAll('.ts-menu-item').forEach((item, i) => {
          item.classList.toggle('focused', i === idx);
        });
        sound.unlock();
        sound.playGraze();
      }
    });
    el.addEventListener('click', () => {
      const needsRender = activateHomeMenuAction(world, state, action);
      if (needsRender) cb.rerender();
    });
  });

  root.querySelectorAll('[data-ts-mode]').forEach((el) => {
    const mode = el.getAttribute('data-ts-mode');
    el.addEventListener('click', () => {
      sound.unlock();
      state.selectedQuickMode = mode === 'quick';
      sound.playGraze();
      cb.rerender();
    });
  });

  root.querySelectorAll('[data-ts-guide-tab]').forEach((el) => {
    const tab = el.getAttribute('data-ts-guide-tab') as GuideTabId;
    el.addEventListener('click', () => {
      sound.unlock();
      state.guideTab = tab;
      sound.playGraze();
      cb.rerender();
    });
  });

  root.querySelector('#btn-ts-back')?.addEventListener('click', () => {
    sound.unlock();
    state.view = 'home';
    sound.playGraze();
    cb.rerender();
  });

  root.querySelector('#btn-ts-go-loadout')?.addEventListener('click', () => {
    sound.unlock();
    state.view = 'loadout';
    sound.playGraze();
    cb.rerender();
  });
}
