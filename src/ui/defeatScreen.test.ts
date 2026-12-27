import { describe, expect, it, vi } from 'vitest';
import { GameWorld } from '../game/gameWorld';
import { buildModalHtml } from './hudModals';
import {
  buildDefeatScreenHtml,
  buildSummitRouteNodes,
  createInitialDefeatState,
  getDefeatMenuItems,
  handleDefeatKeyDown,
} from './defeatScreen';

describe('Full-Screen Defeat Screen Redesign (Spec 023)', () => {
  it('replaces legacy wooden modal & 4-card KPI slop with frameless expedition defeat screen', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.hearts = 0;
    world.phase = 'gameover';

    const html = buildModalHtml(world, 'gift', null);
    expect(html).toContain('defeat-screen-overlay');
    expect(html).toContain('心 灯 暂 熄');
    expect(html).toContain('止步于第 1 夜 · 雪镇广场');
    expect(html).toContain('距山顶 4.2 km');
    expect(html).toContain('weapon_emblem_loop.png');
    expect(html).toContain('btn-retry-same');
    expect(html).toContain('btn-back-title');

    // 确认旧版 AI 模板木框、四宫格 KPI 卡与圆角小贴士盒已彻底退出
    expect(html).not.toContain('banana-defeat-modal');
    expect(html).not.toContain('modal_defeat_frame.png');
    expect(html).not.toContain('stat-ledger-grid');
    expect(html).not.toContain('stat-tile');
    expect(html).not.toContain('小贴士：');
  });

  it('builds accurate summit journey nodes for standard 5-night and quick 3-night runs', () => {
    const stdWorld = new GameWorld();
    stdWorld.startNewRun(false, 'taut_fist');
    stdWorld.beginWave(4);
    stdWorld.phase = 'gameover';

    const stdNodes = buildSummitRouteNodes(stdWorld);
    expect(stdNodes).toHaveLength(6);
    expect(stdNodes.map((n) => n.status)).toEqual([
      'cleared',
      'cleared',
      'cleared',
      'fell',
      'ahead',
      'ahead',
    ]);
    expect(stdNodes[3].stageId).toBe('clocktower_bridge');
    expect(stdNodes[5].isSummit).toBe(true);

    const quickWorld = new GameWorld();
    quickWorld.startNewRun(true, 'shuttle_needle');
    quickWorld.beginWave(2); // 速览第 2 夜对应暗裂冰湖
    quickWorld.phase = 'gameover';

    const quickNodes = buildSummitRouteNodes(quickWorld);
    expect(quickNodes).toHaveLength(4);
    expect(quickNodes.map((n) => n.stageId)).toEqual([
      'village',
      'frozen_lake',
      'clocktower_bridge',
      'observatory',
    ]);
    expect(quickNodes[1].status).toBe('fell');
  });

  it('displays carried relics, companions, and summit retry option on finale defeat', () => {
    const world = new GameWorld();
    world.startNewRun(true, 'shuttle_needle');
    world.giftKeepsakeToCompanion('match_girl', 'lantern');
    world.addRelic('five_needle_loom', 'gold');
    world.beginWave(world.maxWaves + 1);
    world.totalKills = 55;
    world.maxSingleLoopDamage = 1430;
    world.hearts = 0;
    world.phase = 'gameover';

    const items = getDefeatMenuItems(world);
    expect(items.map((i) => i.id)).toEqual(['retry_finale', 'retry_same', 'back_title']);
    expect(items[0].primary).toBe(true);

    const html = buildDefeatScreenHtml(world, createInitialDefeatState());
    expect(html).toContain('止步于终夜 · 山顶星穹天文台');
    expect(html).toContain('btn-retry-finale');
    expect(html).toContain('回到山顶重守');
    expect(html).toContain('1,430');
    expect(html).toContain('ds-relic-chip tier-gold');
    expect(html).toContain('ds-comp-chip');
    expect(html).toContain('weapon_emblem_shuttle.png');
  });

  it('supports keyboard navigation (arrows, Enter, R, Esc) and preserves love text when pen sense is lost', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.bodyKeepsakes.delete('pen'); // 失去文字感官，仍保留「我爱你」
    world.phase = 'gameover';

    const maskedHtml = buildDefeatScreenHtml(world);
    expect(maskedHtml).toContain('我爱你');

    const state = createInitialDefeatState();
    const onRetryFinale = vi.fn();
    const onRetrySame = vi.fn();
    const onBackTitle = vi.fn();
    const handlers = { onRetryFinale, onRetrySame, onBackTitle };

    const down = handleDefeatKeyDown('ArrowDown', world, state, handlers);
    expect(down.handled).toBe(true);
    expect(down.needsRender).toBe(true);
    expect(state.focusIndex).toBe(1);

    // 聚焦到「返回主画面」后按 Enter
    const enterBack = handleDefeatKeyDown('Enter', world, state, handlers);
    expect(enterBack.handled).toBe(true);
    expect(onBackTitle).toHaveBeenCalledTimes(1);

    // 按 R 随时一键快速重开
    const quickRetry = handleDefeatKeyDown('KeyR', world, state, handlers);
    expect(quickRetry.handled).toBe(true);
    expect(onRetrySame).toHaveBeenCalledTimes(1);

    // 按 Escape 返回主画面
    const esc = handleDefeatKeyDown('Escape', world, state, handlers);
    expect(esc.handled).toBe(true);
    expect(onBackTitle).toHaveBeenCalledTimes(2);
  });

  it('swallows accidental combat keys during defeatInputLockTimer and unlocks cleanly after cooldown (Spec 024)', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'shuttle_needle');
    world.hearts = 1;
    world.enterDyingSequence();
    world.hitstopTimer = 0;
    for (let i = 0; i < 60 && world.phase === 'dying'; i++) world.update(0.05);

    expect(world.phase).toBe('gameover');
    expect(world.defeatInputLockTimer).toBeCloseTo(0.45, 2);

    const state = createInitialDefeatState();
    const onRetryFinale = vi.fn();
    const onRetrySame = vi.fn();
    const onBackTitle = vi.fn();
    const handlers = { onRetryFinale, onRetrySame, onBackTitle };

    // 锁定期间按 Space / Esc / R 均被安静吞掉，绝不误触发“闪退回主画面”或瞬间重开
    expect(handleDefeatKeyDown('Space', world, state, handlers).handled).toBe(true);
    expect(handleDefeatKeyDown('Escape', world, state, handlers).handled).toBe(true);
    expect(handleDefeatKeyDown('KeyR', world, state, handlers).handled).toBe(true);
    expect(onRetrySame).not.toHaveBeenCalled();
    expect(onBackTitle).not.toHaveBeenCalled();

    // 推进 0.5s 后解锁，按键恢复正常响应
    for (let i = 0; i < 10; i++) world.update(0.05);
    expect(world.defeatInputLockTimer).toBe(0);
    expect(handleDefeatKeyDown('Escape', world, state, handlers).handled).toBe(true);
    expect(onBackTitle).toHaveBeenCalledTimes(1);
  });
});
