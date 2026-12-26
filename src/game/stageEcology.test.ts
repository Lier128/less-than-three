import { describe, expect, it } from 'vitest';
import { getStageRosterConfig } from '../data/stageRosters';
import { createEnemyFromSpec, spawnMiniBoss } from './enemyBehaviors';
import { updateFinalePhase1Boss } from './finaleDirector';
import { GameWorld } from './gameWorld';
import { applyDamageToEnemy, resolveClosedLoop } from './loopResolver';
import { checkEnemyBridgeFall, getActiveLanternChains, sampleWindVectorAt } from './stageHazards';
import { resolveTautFistHeavySlam } from './weaponActions';

function makeBoxLoop(cx: number, cy: number, half = 75) {
  return {
    polygon: [
      { x: cx - half, y: cy - half },
      { x: cx + half, y: cy - half },
      { x: cx + half, y: cy + half },
      { x: cx - half, y: cy + half },
    ],
    intersection: { x: cx - half, y: cy - half },
    cutIndex: 0,
    area: half * 2 * half * 2,
    perimeter: half * 8,
    centroid: { x: cx, y: cy },
  };
}

describe('v5.0 Stage Ecology & Distinct 6-Stage Progression', () => {
  it('assigns distinct stages (including standalone blizzard_ridge) and distinct biome rosters per stage', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    expect(world.stage.id).toBe('village');

    world.beginWave(2);
    expect(world.stage.id).toBe('pine_forest');
    expect(world.stage.miniBossKind).toBe('fire_eater_yeti');

    world.beginWave(3);
    expect(world.stage.id).toBe('frozen_lake');
    expect(world.stage.miniBossKind).toBe('abyssal_ice_eel');

    world.beginWave(4);
    expect(world.stage.id).toBe('clocktower_bridge');
    expect(world.stage.miniBossKind).toBe('tailor_spider');

    world.beginWave(5);
    expect(world.stage.id).toBe('blizzard_ridge');
    expect(world.stage.miniBossKind).toBe('avalanche_warden');

    // 验证每关刷怪池完全具备各自专属物种（不再大锅炖）
    const r1 = Object.keys(getStageRosterConfig('village', 1).weights);
    const r2 = Object.keys(getStageRosterConfig('pine_forest', 2).weights);
    const r3 = Object.keys(getStageRosterConfig('frozen_lake', 3).weights);
    const r4 = Object.keys(getStageRosterConfig('clocktower_bridge', 4).weights);
    const r5 = Object.keys(getStageRosterConfig('blizzard_ridge', 5).weights);

    expect(r1).toContain('snow_roller');
    expect(r2).toContain('pine_burrower');
    expect(r2).toContain('lantern_moth');
    expect(r3).toContain('ice_skater_wraith');
    expect(r3).toContain('glacier_turtle');
    expect(r4).toContain('clockwork_hound');
    expect(r4).toContain('pendulum_golem');
    expect(r5).toContain('storm_herald');
    expect(r5).toContain('mirror_husk');
  });

  it('Stage 1 Village: transfers campfire ember to Hearth Beacon, flips Snowdrifts into wave knockback, and bursts Snow Roller', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    const fire = world.campfires[0];
    resolveClosedLoop(world, makeBoxLoop(fire.x, fire.y, 70), false);
    expect(world.hazards.carryEmberTimer).toBeGreaterThan(5.0);

    // 携火滑到广场中央镇心暖灯塔 -> 自动点亮并为旅人回温（越过成圈顿帧）
    const beacon = world.hazards.hearthBeacon!;
    world.villagers[0].warmth = 50;
    world.hitstopTimer = 0;
    world.player = { x: beacon.x, y: beacon.y };
    world.update(0.04);
    expect(beacon.litTimer).toBeGreaterThan(10);
    expect(world.villagers[0].warmth).toBeGreaterThan(70);

    // 掀翻屋檐雪堆击晕附近怪物（重置冷却，防止随机篝火正好紧邻雪堆在上面已被提前掀过）
    const sd = world.hazards.snowdrifts[0];
    sd.cooldown = 0;
    const slime = createEnemyFromSpec(501, 'slime', sd.x + 40, sd.y, 1, 1);
    world.enemies = [slime];
    resolveClosedLoop(world, makeBoxLoop(sd.x, sd.y, 65), false);
    expect(sd.cooldown).toBeGreaterThan(4);
    expect(slime.stunTimer ?? 0).toBeGreaterThan(0.5);

    // 滚雪球小妖滚大后被击杀，炸裂反伤周围敌人
    const roller = createEnemyFromSpec(502, 'snow_roller', 500, 350, 1, 1);
    roller.snowballScale = 1.8;
    const bystander = createEnemyFromSpec(503, 'slime', 540, 350, 1, 1);
    const beforeHp = bystander.hp;
    world.enemies = [roller, bystander];
    applyDamageToEnemy(world, roller, 999, { bypassArmor: true });
    expect(bystander.hp).toBeLessThan(beforeHp);
  });

  it('Stage 2 Pine Forest: links lit lantern posts into warm chains, shatters Frost Rhino armor on pillar crash, and unburrows Stoat', () => {
    const world = new GameWorld();
    world.beginWave(2);
    const p0 = world.stage.pillars[0];
    const p1 = world.stage.pillars[1];

    // 点亮前 2 根灯柱 -> 拉起暖金火索，烧伤经过火索的敌人
    resolveClosedLoop(world, makeBoxLoop(p0.x, p0.y, 70), false);
    resolveClosedLoop(world, makeBoxLoop(p1.x, p1.y, 70), false);
    const chains = getActiveLanternChains(world.hazards);
    expect(chains.length).toBeGreaterThanOrEqual(1);

    const foeOnChain = createEnemyFromSpec(601, 'wisp', (p0.x + p1.x) * 0.5, p0.y, 1, 1);
    world.enemies = [foeOnChain];
    world.hitstopTimer = 0;
    world.update(0.05);
    expect(foeOnChain.burnTimer).toBeGreaterThan(0);

    // 诱使霜壳重犀撞上灯柱 -> 撞柱震雪碎甲 + 眩晕！
    const rhino = createEnemyFromSpec(602, 'frost_rhino', p0.x - 42, p0.y, 1, 1);
    rhino.chargeTimer = -0.1;
    rhino.chargeDirX = 1;
    rhino.chargeDirY = 0;
    world.enemies = [rhino];
    world.update(0.05);
    expect(rhino.armorShells).toBeLessThan(2);
    expect(rhino.stunTimer ?? 0).toBeGreaterThan(1.5);

    // 钻雪雪貂潜行态被爆圈震飞出土并易伤
    const stoat = createEnemyFromSpec(603, 'pine_burrower', 640, 360, 1, 1);
    stoat.burrowed = true;
    world.enemies = [stoat];
    resolveClosedLoop(world, makeBoxLoop(640, 360, 80), false);
    expect(stoat.burrowed).toBe(false);
    expect(stoat.vulnerableTimer).toBeGreaterThan(2.5);
  });

  it('Stage 3 Frozen Lake: pushes enemies & projectiles via rotating wind, sinks mobs in collapsed Thin Ice, flips Turtle, and locks Abyssal Eel', () => {
    const world = new GameWorld();
    world.beginWave(3);
    const wz = world.hazards.activeWindZones[0];
    const wVec = sampleWindVectorAt(world, { x: wz.x + 50, y: wz.y + 50 });
    expect(Math.hypot(wVec.x, wVec.y)).toBeGreaterThan(0.5);

    // 验证风带定时自动换向
    world.hazards.windSwitchTimer = 0.02;
    world.update(0.05);
    expect(world.hazards.windPhaseIndex).toBe(1);

    // 炸塌薄冰区：普通怪坠湖秒杀，折射冰镜龟翻壳易伤！
    const tz = world.hazards.thinIceZones[0];
    const mob = createEnemyFromSpec(701, 'ice_skater_wraith', tz.x, tz.y, 1, 1);
    const turtle = createEnemyFromSpec(702, 'glacier_turtle', tz.x + 12, tz.y, 1, 1);
    world.enemies = [mob, turtle];
    resolveClosedLoop(world, makeBoxLoop(tz.x, tz.y, 85), false);
    expect(tz.collapsedTimer).toBeGreaterThan(4.0);
    expect(mob.hp).toBeLessThanOrEqual(0);
    expect(turtle.flippedTimer ?? 0).toBeGreaterThan(3.0);
    expect(turtle.soakedTimer ?? 0).toBeGreaterThan(3.0);

    // 全新小 Boss：裂湖寒螭现身被大圈圈住触发「锁螭封环」瘫痪破甲
    spawnMiniBoss(world, 'abyssal_ice_eel');
    const eel = world.enemies.find((e) => e.kind === 'abyssal_ice_eel')!;
    eel.submerged = false;
    resolveClosedLoop(world, makeBoxLoop(eel.x, eel.y, 90), false);
    expect(eel.stunTimer ?? 0).toBeGreaterThan(2.5);
    expect(eel.vulnerableTimer).toBeGreaterThan(3.0);
  });

  it('Stage 4 Clocktower Bridge: knocks enemies off Bridge Gaps, sweeps walls & mobs with Pendulum, hastens CDs on Gear Pads', () => {
    const world = new GameWorld();
    world.beginWave(4);

    // 推怪坠桥绝杀！
    const gap = world.stage.bridgeGaps![0]; // top gap
    const victim = createEnemyFromSpec(801, 'scissor_crab', gap.x, 166, 1, 1);
    victim.vy = -200;
    world.enemies = [victim];
    const fell = checkEnemyBridgeFall(world, victim);
    expect(fell).toBe(true);
    expect(victim.hp).toBe(0);

    // 整点巨钟摆锤横扫桥心：劈碎冰丝墙 + 轰飞敌人破甲！
    const golem = createEnemyFromSpec(802, 'pendulum_golem', 640, 360, 1, 1);
    world.enemies = [golem];
    world.iceSilkWalls.push({ id: 901, x1: 610, y1: 300, x2: 670, y2: 400, life: 5, maxLife: 5 });
    world.hazards.pendulum.telegraphTimer = 0.02;
    world.player = { x: 250, y: 360 }; // 远离桥心
    world.update(0.05);
    world.update(0.05);
    expect(world.iceSilkWalls.length).toBe(0);
    expect(golem.stunTimer ?? 0).toBeGreaterThan(1.0);
    expect(golem.shieldBroken).toBe(true);

    // 发条齿轮砖上弦：缩短冷却恢复速度
    const gp = world.stage.gearPads![0];
    world.player = { x: gp.x, y: gp.y };
    world.update(0.05);
    expect(world.hazards.gearHasteTimer).toBeGreaterThan(0.3);
  });

  it('Stage 5 Blizzard Ridge: triggers manual Avalanche to shatter Avalanche Warden, kills Storm Herald to clear bullets & light beacon, works with Taut Fist', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist'); // 同时验证绷弦红拳也能完美触发绝岭地形机关！
    world.beginWave(5);

    const ledge = world.hazards.avalancheLedges[0];
    spawnMiniBoss(world, 'avalanche_warden');
    const warden = world.enemies.find((e) => e.kind === 'avalanche_warden')!;
    warden.x = ledge.x;
    warden.y = ledge.y + 130;
    expect(warden.armorShells).toBe(4);

    // 绷弦红拳重拳轰击山壁悬雪岩檐 -> 触发雪崩滚落轰碎巨像全部 4 层冰甲！
    world.player = { x: ledge.x, y: ledge.y + 45 };
    world.mousePos = { x: ledge.x, y: ledge.y };
    resolveTautFistHeavySlam(world, 1.0, false);
    expect(world.hazards.avalancheWaves.length).toBe(1);
    for (let i = 0; i < 15; i++) world.update(0.04);
    expect(warden.armorShells).toBe(0);

    // 击杀风雪唤潮者 -> 清空敌方弹幕并点亮熄灭的暖能信标塔！
    for (const l of world.hazards.lanterns) l.litTimer = 0;
    world.enemyProjectiles.push({ x: 640, y: 360, vx: 0, vy: 100, radius: 8, color: '#fff', life: 2 });
    const herald = createEnemyFromSpec(905, 'storm_herald', 640, 360, 1, 1);
    world.enemies = [herald];
    applyDamageToEnemy(world, herald, 999, { bypassArmor: true });
    expect(world.enemyProjectiles.length).toBe(0);
    expect(world.hazards.lanterns.some((l) => l.litTimer > 0)).toBe(true);
  });

  it('Stage 6 Observatory P1: blocking Boss Frost Wave charges warm energy to light 3 Star Lenses and blast Boss HP', () => {
    const world = new GameWorld();
    world.startNewRun(true);
    world.beginWave(world.maxWaves + 1);
    expect(world.phase).toBe('finale_p1');
    expect(world.hazards.starLenses.length).toBe(3);

    const startBossHp = world.bossHp;
    // 连续 3 次迎风替她挡下寒潮并点亮 3 枚星辰透镜 -> 触发星盘三镜聚焦直削 25% Boss 血量！
    for (let i = 0; i < 3; i++) {
      world.bossFrostWaves.push({
        x: 640,
        y: 112,
        angle: Math.PI / 2,
        spread: 0.6,
        radius: 110,
        maxRadius: 340,
        life: 1.0,
        maxLife: 1.6,
        blockedByPlayer: false,
      });
      world.player = { x: 640, y: 268 };
      updateFinalePhase1Boss(world, 0.05);
      expect(world.hazards.overchargeWarmTimer).toBeGreaterThan(5);

      const lens = world.hazards.starLenses[i];
      world.hitstopTimer = 0;
      world.player = { x: lens.x, y: lens.y };
      world.update(0.05);
    }

    expect(world.bossHp).toBeLessThanOrEqual(startBossHp - Math.round(world.bossMaxHp * 0.25));
    expect(world.hazards.starBeamTimer).toBeGreaterThan(0.5);
  });
});
