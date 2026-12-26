import { describe, expect, it } from 'vitest';
import { GameWorld } from '../game/gameWorld';
import {
  activateHomeMenuAction,
  buildTitleScreenHtml,
  createInitialTitleState,
  getHomeMenuItems,
  handleTitleKeyDown,
} from './titleScreen';

describe('Opening Title Screen (Spec 016)', () => {
  it('renders clean landing home stage without combat modal clutter or dead exit button', () => {
    const world = new GameWorld();
    const state = createInitialTitleState();

    const html = buildTitleScreenHtml(world, state);
    expect(world.phase).toBe('title');
    expect(html).toContain('title-screen-overlay view-home');
    expect(html).toContain('./assets/ui/title_logo.png');
    expect(html).toContain('小 于 三');
    expect(html).toContain('踏上雪夜远征');
    expect(html).toContain('三夜速览终局');
    expect(html).toContain('旅途与操作手记');
    expect(html).not.toContain('海克斯');
    expect(html).not.toContain('EXIT');
  });

  it('supports keyboard navigation across home menu and enters loadout view cleanly', () => {
    const world = new GameWorld();
    const state = createInitialTitleState();
    const items = getHomeMenuItems(world);

    expect(state.focusIndex).toBe(0);
    const moveDown = handleTitleKeyDown('ArrowDown', world, state);
    expect(moveDown.handled).toBe(true);
    expect(moveDown.needsRender).toBe(true);
    expect(state.focusIndex).toBe(1);

    const enterQuick = handleTitleKeyDown('Enter', world, state);
    expect(enterQuick.handled).toBe(true);
    expect(state.view).toBe('loadout');
    expect(state.selectedQuickMode).toBe(true);

    const loadoutHtml = buildTitleScreenHtml(world, state);
    expect(loadoutHtml).toContain('行前整装 · 择一红线形态');
    expect(loadoutHtml).toContain('btn-start-quick');
    expect(loadoutHtml).toContain('./assets/augments/shepherd_cord.png');
    expect(loadoutHtml).toContain('./assets/augments/spring_coil_fist.png');
    expect(loadoutHtml).toContain('./assets/augments/five_needle_loom.png');

    // Escape returns cleanly to home
    const esc = handleTitleKeyDown('Escape', world, state);
    expect(esc.handled).toBe(true);
    expect(state.view).toBe('home');

    // Wrap upward from index 0
    state.focusIndex = 0;
    handleTitleKeyDown('ArrowUp', world, state);
    expect(state.focusIndex).toBe(items.length - 1);
  });

  it('switches red-yarn weapons in loadout via keys and launches selected mode into wave 1', () => {
    const world = new GameWorld();
    const state = createInitialTitleState();
    activateHomeMenuAction(world, state, 'expedition');
    expect(state.view).toBe('loadout');
    expect(state.selectedQuickMode).toBe(false);

    handleTitleKeyDown('Digit2', world, state);
    expect(world.weapon).toBe('taut_fist');

    handleTitleKeyDown('ArrowRight', world, state);
    expect(world.weapon).toBe('shuttle_needle');

    handleTitleKeyDown('Enter', world, state);
    expect(world.phase).toBe('playing');
    expect(world.wave).toBe(1);
    expect(world.quickJudgeMode).toBe(false);
    expect(world.weapon).toBe('shuttle_needle');
  });

  it('toggles guide drawer tabs and supports instant launch action', () => {
    const world = new GameWorld();
    const state = createInitialTitleState();

    activateHomeMenuAction(world, state, 'guide');
    expect(state.view).toBe('guide');
    expect(buildTitleScreenHtml(world, state)).toContain('滑行织线 · 破冰救旅人');

    handleTitleKeyDown('ArrowRight', world, state);
    expect(state.guideTab).toBe('keepsakes');
    expect(buildTitleScreenHtml(world, state)).toContain('黄铜煤油灯');
    expect(buildTitleScreenHtml(world, state)).toContain('白羽钢笔');

    handleTitleKeyDown('Escape', world, state);
    expect(state.view).toBe('home');

    activateHomeMenuAction(world, state, 'instant');
    expect(world.phase).toBe('playing');
    expect(world.wave).toBe(1);
  });
});
