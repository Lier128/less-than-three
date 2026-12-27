import { describe, expect, it, vi } from 'vitest';
import { GameWorld } from '../game/gameWorld';
import {
  buildPauseMenuHtml,
  createInitialPauseState,
  getPauseMenuItems,
  handlePauseKeyDown,
  PauseMenuHandlers,
} from './pauseMenu';
import {
  applyFullPrismaticPreset,
  autoBindSoulmatesInWorkbench,
  buildTestWorkbenchHtml,
  clearWorkbenchBuild,
  createInitialTestWorkbenchState,
  cycleCompanionStarsInWorkbench,
  cycleRelicInWorkbench,
  toggleCompanionInWorkbench,
  toggleKeepsakeForSelectedCompanion,
} from './testWorkbench';
import {
  activateHomeMenuAction,
  buildTitleScreenHtml,
  createInitialTitleState,
  handleTitleKeyDown,
} from './titleScreen';

describe('v6.5 Test Mode Custom Talents/Blessings & Global Pause/Exit Menu (Spec 024)', () => {
  it('applies custom weave relics (with tiers), companion blessings, keepsakes, duo resonances and sense-protection toggle in startTestRun', () => {
    const world = new GameWorld();
    world.startTestRun({
      stageId: 'blizzard_ridge',
      godMode: true,
      weapon: 'loop_scarf',
      customRelics: [
        { id: 'ember_thread', tier: 'gold' },
        { id: 'prism_canvas', tier: 'prismatic' },
        { id: 'shepherd_cord', tier: 'silver' },
      ],
      customBlessings: [
        { companionId: 'match_girl', keepsakeId: 'lantern', stars: 3 },
        { companionId: 'painter', keepsakeId: 'palette', stars: 2 },
      ],
      keepSensesIntact: true,
      maxHearts: 5,
      driedFlowers: 7,
    });

    expect(world.testMode).toBe(true);
    expect(world.stage.id).toBe('blizzard_ridge');
    expect(world.wave).toBe(5);
    expect(world.relics.size).toBe(3);
    expect(world.getRelicTier('ember_thread')).toBe('gold');
    expect(world.getRelicTier('prism_canvas')).toBe('prismatic');
    expect(world.getRelicTier('shepherd_cord')).toBe('silver');
    expect(world.knots.length).toBe(2);
    expect(world.knots[0].companionId).toBe('match_girl');
    expect(world.knots[0].keepsakeId).toBe('lantern');
    expect(world.knots[0].stars).toBe(3);
    expect(world.activeDuos).toContain('neon_blaze');
    expect(world.maxHearts).toBe(5);
    expect(world.hearts).toBe(5);
    expect(world.driedFlowers).toBe(7);

    // 保留清晰感官视野开启时：信物已赠出（享受战斗祝福），但画面不黑屏、不褪成黑白素描
    expect(world.bodyKeepsakes.has('lantern')).toBe(false);
    expect(world.bodyKeepsakes.has('palette')).toBe(false);
    expect(world.hasSenseActive('lantern')).toBe(true);
    expect(world.hasSenseActive('palette')).toBe(true);

    // 局内热更新：切换为「体验真实割爱」并新增电弧织法 + 寒霜旅人触发超导碎甲
    const ok = world.applyTestBuildLive({
      customRelics: [
        { id: 'volt_spool', tier: 'prismatic' },
        { id: 'frost_braid', tier: 'gold' },
      ],
      customBlessings: [
        { companionId: 'grandpa', keepsakeId: 'musicbox', stars: 2 },
      ],
      keepSensesIntact: false,
    });
    expect(ok).toBe(true);
    expect(world.relics.size).toBe(2);
    expect(world.getRelicTier('volt_spool')).toBe('prismatic');
    expect(world.activeDuos).toContain('superconduct_shatter');
    expect(world.hasSenseActive('musicbox')).toBe(false);

    // 跨关跳转保留已自定义的配装不被覆盖
    world.jumpToStageInTest('observatory');
    expect(world.phase).toBe('finale_p1');
    expect(world.relics.has('volt_spool')).toBe(true);
    expect(world.knots.length).toBe(1);
    expect(world.knots[0].companionId).toBe('grandpa');
  });

  it('freezes combat simulation when paused or when in-game test workbench is open and exits cleanly to title', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    const prevElapsed = world.waveElapsed;
    const prevX = world.player.x;

    world.setPaused(true);
    expect(world.paused).toBe(true);
    world.mousePos = { x: 1100, y: 120 };
    for (let i = 0; i < 10; i++) world.update(0.05);

    expect(world.waveElapsed).toBe(prevElapsed);
    expect(world.player.x).toBe(prevX);

    // 退出至主画面自动解除暂停并清空测试/震屏状态
    world.exitToTitle();
    expect(world.phase).toBe('title');
    expect(world.paused).toBe(false);
    expect(world.testWorkbenchOpen).toBe(false);
    expect(world.shakeMag).toBe(0);
  });

  it('supports interactive talent tier cycling, companion/keepsake blessing binding, and presets in TestWorkbench', () => {
    const world = new GameWorld();
    const bench = createInitialTestWorkbenchState('village', 'loop_scarf');

    // 左键循环：未选 -> 白银 -> 鎏金 -> 棱彩 -> 卸下
    cycleRelicInWorkbench(bench, 'ember_thread');
    expect(bench.relics.find((r) => r.id === 'ember_thread')?.tier).toBe('silver');
    cycleRelicInWorkbench(bench, 'ember_thread');
    expect(bench.relics.find((r) => r.id === 'ember_thread')?.tier).toBe('gold');
    cycleRelicInWorkbench(bench, 'ember_thread');
    expect(bench.relics.find((r) => r.id === 'ember_thread')?.tier).toBe('prismatic');
    cycleRelicInWorkbench(bench, 'ember_thread');
    expect(bench.relics.find((r) => r.id === 'ember_thread')).toBeUndefined();

    // 招募旅人 + 切换星级 + 镶嵌知音信物祝福
    toggleCompanionInWorkbench(bench, 'match_girl');
    expect(bench.blessings.length).toBe(1);
    cycleCompanionStarsInWorkbench(bench, 'match_girl');
    expect(bench.blessings[0].stars).toBe(2);
    toggleKeepsakeForSelectedCompanion(bench, 'lantern');
    expect(bench.blessings[0].keepsakeId).toBe('lantern');

    // 一键知音满配 & 全棱彩满配 & 清空
    autoBindSoulmatesInWorkbench(bench);
    expect(bench.blessings[0].keepsakeId).toBe('lantern');

    applyFullPrismaticPreset(bench, 'taut_fist');
    expect(bench.relics.length).toBe(6);
    expect(bench.relics.every((r) => r.tier === 'prismatic')).toBe(true);
    expect(bench.blessings.length).toBe(5);

    // 渲染三个页签均包含 Nano Banana 定制边框与徽章资产
    bench.tab = 'talents';
    const talentHtml = buildTestWorkbenchHtml(world, bench, 'title');
    expect(talentHtml).toContain('./assets/ui/test_bench_frame.png');
    expect(talentHtml).toContain('./assets/ui/test_bench_emblem.png');
    expect(talentHtml).toContain('余烬线芯');
    expect(talentHtml).toContain('霓虹烈焰');

    bench.tab = 'blessings';
    const blessHtml = buildTestWorkbenchHtml(world, bench, 'ingame');
    expect(blessHtml).toContain('tw-modal-backdrop');
    expect(blessHtml).toContain('卖火柴女孩');
    expect(blessHtml).toContain('黄铜煤油灯');
    expect(blessHtml).toContain('保留清晰感官');

    clearWorkbenchBuild(bench);
    expect(bench.relics.length).toBe(0);
    expect(bench.blessings.length).toBe(0);
  });

  it('launches custom test build from TitleScreen test view and supports Tab switching across workbench tabs', () => {
    const world = new GameWorld();
    const state = createInitialTitleState();
    activateHomeMenuAction(world, state, 'test');
    expect(state.view).toBe('test');

    // Tab 键依次切换 关卡基础 -> 天赋织法 -> 祝福旅人
    expect(state.testBench.tab).toBe('stage');
    handleTitleKeyDown('Tab', world, state);
    expect(state.testBench.tab).toBe('talents');
    handleTitleKeyDown('Tab', world, state);
    expect(state.testBench.tab).toBe('blessings');
    expect(buildTitleScreenHtml(world, state)).toContain('同行旅人祝福');

    // 自定义配装后按 Enter 直接携带自定义天赋与祝福开战
    cycleRelicInWorkbench(state.testBench, 'prism_canvas');
    cycleRelicInWorkbench(state.testBench, 'prism_canvas'); // gold
    toggleCompanionInWorkbench(state.testBench, 'painter');
    toggleKeepsakeForSelectedCompanion(state.testBench, 'palette');
    handleTitleKeyDown('Digit3', world, state);
    handleTitleKeyDown('Enter', world, state);

    expect(world.testMode).toBe(true);
    expect(world.stage.id).toBe('frozen_lake');
    expect(world.getRelicTier('prism_canvas')).toBe('gold');
    expect(world.knots.some((k) => k.companionId === 'painter' && k.keepsakeId === 'palette')).toBe(true);
  });

  it('renders Pause & Exit Menu with Nano Banana frame and navigates modes/stages via keyboard', () => {
    const world = new GameWorld();
    world.startTestRun({ stageId: 'pine_forest', godMode: true, weapon: 'shuttle_needle' });
    world.setPaused(true);

    const pState = createInitialPauseState();
    const items = getPauseMenuItems(world);
    expect(items.map((i) => i.id)).toEqual([
      'resume',
      'open_workbench',
      'restart',
      'goto_test',
      'goto_loadout',
      'goto_home',
    ]);

    const html = buildPauseMenuHtml(world, pState);
    expect(html).toContain('./assets/ui/pause_menu_frame.png');
    expect(html).toContain('冬 夜 暂 歇');
    expect(html).toContain('自选天赋与祝福');
    expect(html).toContain('选择其他关卡 · 测试模式');
    expect(html).toContain('切换游玩模式 · 整装选武');
    expect(html).toContain('退出至主画面');

    const handlers: PauseMenuHandlers = {
      onResume: vi.fn(),
      onOpenWorkbench: vi.fn(),
      onRestart: vi.fn(),
      onGotoTest: vi.fn(),
      onGotoLoadout: vi.fn(),
      onGotoHome: vi.fn(),
      rerender: vi.fn(),
    };

    // ↓ 导航到自选天赋与祝福，再按 Enter 触发
    handlePauseKeyDown('ArrowDown', world, pState, handlers);
    expect(pState.focusIndex).toBe(1);
    handlePauseKeyDown('Enter', world, pState, handlers);
    expect(handlers.onOpenWorkbench).toHaveBeenCalledTimes(1);

    // 快捷键 B / R / ESC 均准确响应
    handlePauseKeyDown('KeyB', world, pState, handlers);
    expect(handlers.onOpenWorkbench).toHaveBeenCalledTimes(2);
    handlePauseKeyDown('KeyR', world, pState, handlers);
    expect(handlers.onRestart).toHaveBeenCalledTimes(1);
    handlePauseKeyDown('Escape', world, pState, handlers);
    expect(handlers.onResume).toHaveBeenCalledTimes(1);
  });
});
