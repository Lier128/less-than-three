import { describe, expect, it } from 'vitest';
import { maskTextWithLovePreserved } from '../data/roguelikeData';
import { createEnemyFromSpec, spawnMiniBoss } from './enemyBehaviors';
import { enterFinaleUninstallRitual } from './finaleDirector';
import { GameWorld } from './gameWorld';
import { applyDamageToEnemy, resolveClosedLoop, resolveIronFistStrike } from './loopResolver';

describe('v4.0 Multi-stage arenas, limited tactical campfire, and balanced Wave 1', () => {
  it('loads distinct stages across waves with terrain pillars, wind zones, and mini-boss configs', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    expect(world.stage.id).toBe('village');
    expect(world.stage.pillars.length).toBe(0);

    world.beginWave(2);
    expect(world.stage.id).toBe('pine_forest');
    expect(world.stage.pillars.length).toBe(4);
    expect(world.stage.miniBossKind).toBe('fire_eater_yeti');

    world.beginWave(3);
    expect(world.stage.id).toBe('frozen_lake');
    expect(world.stage.windZones.length).toBe(2);

    world.beginWave(4);
    expect(world.stage.id).toBe('clocktower_bridge');
    expect(world.stage.pillars.length).toBe(2);
    expect(world.stage.miniBossKind).toBe('tailor_spider');
  });

  it('reworks campfire into limited-use (3) tactical boost with NO homing fireballs and relocation on burnout', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    const fire = world.campfires[0];
    expect(fire.usesLeft).toBe(3);
    expect(fire.maxUses).toBe(3);

    const loopAroundFire = {
      polygon: [
        { x: fire.x - 60, y: fire.y - 60 },
        { x: fire.x + 60, y: fire.y - 60 },
        { x: fire.x + 60, y: fire.y + 60 },
        { x: fire.x - 60, y: fire.y + 60 },
      ],
      intersection: { x: fire.x - 60, y: fire.y - 60 },
      cutIndex: 0,
      area: 14400,
      perimeter: 480,
      centroid: { x: fire.x, y: fire.y },
    };

    // 第 1 次借火：不发射全屏追踪火球！燃料 3 -> 2
    resolveClosedLoop(world, loopAroundFire, false);
    expect(world.projectiles.length).toBe(0);
    expect(fire.usesLeft).toBe(2);
    expect(fire.cooldown).toBeGreaterThan(2.5);

    // 消耗剩余 2 次后彻底熄灭并进入异地重燃计时
    fire.cooldown = 0;
    resolveClosedLoop(world, loopAroundFire, false);
    expect(fire.usesLeft).toBe(1);

    fire.cooldown = 0;
    resolveClosedLoop(world, loopAroundFire, false);
    expect(fire.usesLeft).toBe(0);
    expect(fire.extinguished).toBe(true);
    expect(fire.respawnTimer).toBeGreaterThan(7.0);
  });

  it('keeps forgiving Wave 1 start and clears screen shake on gameover', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    expect(world.isChargeDashUnlocked).toBe(false);
    expect(world.enemies.length).toBe(3);

    world.hearts = 1;
    world.enemies = [createEnemyFromSpec(888, 'slime', world.player.x, world.player.y, 1, 1)];
    world.invulnTimer = 0;
    world.update(0.016);
    expect(world.phase).toBe('gameover');
    expect(world.shakeMag).toBe(0);
  });
});

describe('v4.0 Combinatorial Skill Tree & Iron Fist (No-Scarf Melee) Doctrine', () => {
  it('allows abandoning the red scarf with Iron Fist melee and still triggers keepsake/companion synergy', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    world.selectOrUpgradeDoctrine('iron_fist');

    expect(world.usesScarf).toBe(false);
    expect(world.trail.length).toBe(0);
    expect(world.isChargeDashUnlocked).toBe(true);

    // 混搭：给女画师装上煤油灯，验证铁拳震地拳能跨流派触发灼烧 + 彩墨！
    world.giftKeepsakeToCompanion('painter', 'lantern');
    const rhino = createEnemyFromSpec(901, 'frost_rhino', world.player.x + 48, world.player.y, 1, 1);
    world.enemies = [rhino];
    expect(rhino.armorShells).toBe(2);

    // 重拳震地击中重犀：同时触发彩墨标记 + 灼烧 + 多层破冰甲！
    resolveIronFistStrike(world, true, false);
    expect(rhino.paintMarked).toBe(true);
    expect(rhino.burnTimer).toBeGreaterThan(0);
    expect(rhino.armorShells).toBe(0);

    // 验证铁拳也能直接破冰救旅人
    const v = world.villagers[0];
    v.x = world.player.x + 55;
    v.y = world.player.y;
    resolveIronFistStrike(world, false, false);
    expect(v.saved).toBe(true);
  });
});

describe('v4.0 New Monsters (A/B/D/E) & Mini-Bosses (Tailor Spider & Fire-Eater Yeti)', () => {
  it('gates overkill damage with Frost Rhino armor shells and splits Split Snowball into 3 mini snowballs', () => {
    const world = new GameWorld();
    world.startNewRun(false);

    // A: 霜壳重犀 2 层冰甲抵抗单发溢出秒杀
    const rhino = createEnemyFromSpec(101, 'frost_rhino', 500, 350, 1, 1);
    world.enemies = [rhino];
    applyDamageToEnemy(world, rhino, 220, { armorPierce: 1, tag: 'loop' });
    expect(rhino.armorShells).toBe(1);
    expect(rhino.hp).toBeGreaterThan(0);

    // D: 裂影雪团死亡分裂出 3 只小雪球
    const snowball = createEnemyFromSpec(102, 'split_snowball', 600, 350, 1, 1);
    world.enemies = [snowball];
    applyDamageToEnemy(world, snowball, 300, { armorPierce: 1, tag: 'loop' });
    const minis = world.enemies.filter((e) => e.kind === 'mini_snowball');
    expect(minis.length).toBe(3);
  });

  it('triggers anti-cook armor shatter on Fire-Eater Yeti when trapped together with a campfire', () => {
    const world = new GameWorld();
    world.beginWave(2);
    const fire = world.campfires[0];
    spawnMiniBoss(world, 'fire_eater_yeti');
    const yeti = world.enemies.find((e) => e.kind === 'fire_eater_yeti')!;
    expect(yeti).toBeTruthy();
    expect(yeti.armorShells).toBe(2);

    // 把吞火霜兽拉到火堆旁一起包进圈 -> 反烹破甲 + 虚弱易伤！
    yeti.x = fire.x + 12;
    yeti.y = fire.y;
    const loop = {
      polygon: [
        { x: fire.x - 80, y: fire.y - 80 },
        { x: fire.x + 80, y: fire.y - 80 },
        { x: fire.x + 80, y: fire.y + 80 },
        { x: fire.x - 80, y: fire.y + 80 },
      ],
      intersection: { x: fire.x - 80, y: fire.y - 80 },
      cutIndex: 0,
      area: 25600,
      perimeter: 640,
      centroid: { x: fire.x, y: fire.y },
    };
    resolveClosedLoop(world, loop, false);
    expect(yeti.armorShells).toBe(0);
    expect(yeti.vulnerableTimer).toBeGreaterThan(3.0);
  });
});

describe('v4.0 Robot Identity, Pen Easter Egg & 3-Act Interactive Finale', () => {
  it('preserves love keywords when white-feather pen is uninstalled and logs robot override warnings', () => {
    const sample = '风雪里我爱你，她把暖心留给你 ♥ <3';
    const masked = maskTextWithLovePreserved(sample, false);
    expect(masked).toContain('我爱你');
    expect(masked).toContain('<3');
    expect(masked).not.toContain('风');

    const world = new GameWorld();
    world.startNewRun(true);
    world.giftKeepsakeToCompanion('match_girl', 'lantern');
    expect(world.systemLogs.some((l) => l.codeLine.includes('煤油灯'))).toBe(true);
  });

  it('plays full interactive Finale: P2 hold-to-uninstall <3 core -> 2s silence -> P3 sense return -> player weaves heart -> victory', () => {
    const world = new GameWorld();
    world.startNewRun(true);
    // 即使战斗期选了弃线铁拳流，终局 P2/P3 也会抽出机舱最后红围巾！
    world.selectOrUpgradeDoctrine('iron_fist');
    world.giftKeepsakeToCompanion('match_girl', 'lantern');
    world.giftKeepsakeToCompanion('painter', 'palette');

    world.beginWave(world.maxWaves + 1);
    expect(world.phase).toBe('finale_p1');

    world.enterFinalePhase2();
    expect(world.phase).toBe('finale_p2_knot');
    expect(world.usesScarf).toBe(true);

    // 推进 2.6s 冻短至 275px
    for (let i = 0; i < 60; i++) world.update(0.05);
    expect(world.getMaxScarfLength()).toBe(275);

    // 绕她闭环进入【长按 1.5s 卸载胸口 <3 核心】仪式
    enterFinaleUninstallRitual(world, {
      polygon: [
        { x: 600, y: 340 },
        { x: 680, y: 340 },
        { x: 680, y: 410 },
        { x: 600, y: 410 },
      ],
      centroid: { x: 640, y: 375 },
    });
    expect(world.finaleP2Sub).toBe('await_uninstall_hold');

    // 模拟玩家长按空格 1.6s -> 核心归零关机进入静默留白
    world.isConfirmHeld = true;
    for (let i = 0; i < 34; i++) world.update(0.05);
    world.isConfirmHeld = false;
    expect(world.finaleP2Sub).toBe('silence_shutdown');
    expect(world.hearts).toBe(0);
    expect(world.playerFrozenStatue).toBe(true);

    // 推进 2.3s 静默 -> 自动开启 P3 旅人归还感官
    for (let i = 0; i < 48; i++) world.update(0.05);
    expect(world.phase).toBe('finale_p3_heart');

    // 推进至全部感官归位 -> 交还控制权给玩家亲手画爱心 (player_weave_heart)
    for (let i = 0; i < 80; i++) {
      if (world.finaleP3Sub === 'player_weave_heart') break;
      world.update(0.05);
    }
    expect(world.finaleP3Sub).toBe('player_weave_heart');
    expect(world.bodyKeepsakes.size).toBe(8);
    expect(world.playerFrozenStatue).toBe(false);
    expect(world.finaleHeartNodes.length).toBeGreaterThanOrEqual(8);

    // 玩家亲手滑过星光爱心节点完成织心 -> 进入 heart_decode -> victory！
    for (const node of world.finaleHeartNodes) {
      world.player.x = node.x;
      world.player.y = node.y;
      world.update(0.05);
    }
    expect(world.finaleP3Sub).toBe('heart_decode');

    for (let i = 0; i < 75; i++) {
      if (world.phase === 'victory') break;
      world.update(0.05);
    }
    expect(world.phase).toBe('victory');
  });
});

describe('v4.5 Dried Flower Workshop, Escalating Difficulty, Stage Hazards & Enemy Facing', () => {
  it('drops visible flyingFlowers on elite/boss kills and strictly validates/deducts driedFlowers in workshop', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    expect(world.driedFlowers).toBe(1);

    // 击杀精英重犀掉落 1 朵飞行干花 -> 模拟飞行落地入账
    const rhino = createEnemyFromSpec(701, 'frost_rhino', world.player.x + 25, world.player.y, 1, 1);
    rhino.armorShells = 0;
    world.enemies = [rhino];
    applyDamageToEnemy(world, rhino, 999, { bypassArmor: true });
    expect(world.flyingFlowers.length).toBe(1);
    for (let i = 0; i < 40; i++) world.update(0.04);
    expect(world.driedFlowers).toBe(2);

    // 1) 回血：满血时不可购买，扣血后消耗 1 朵回 1 心
    expect(world.spendFlowerHeal()).toBe(false);
    world.hearts = 2;
    expect(world.spendFlowerHeal()).toBe(true);
    expect(world.hearts).toBe(3);
    expect(world.driedFlowers).toBe(1);

    // 2) 机芯淬炼：不足 2 朵失败，补足后扣 2 朵升级至 Lv.2
    expect(world.spendFlowerUpgradeDoctrine()).toBe(false);
    world.driedFlowers = 2;
    expect(world.spendFlowerUpgradeDoctrine()).toBe(true);
    expect(world.doctrineTier).toBe(2);
    expect(world.driedFlowers).toBe(0);

    // 3) 伙伴升星与心灯扩容：真实扣费校验
    world.giftKeepsakeToCompanion('match_girl', 'lantern');
    world.driedFlowers = 5;
    expect(world.spendFlowerUpgradeKnot(0)).toBe(true);
    expect(world.knots[0].stars).toBe(2);
    expect(world.driedFlowers).toBe(3);

    expect(world.spendFlowerExpandHeart()).toBe(true);
    expect(world.maxHearts).toBe(4);
    expect(world.hearts).toBe(4);
    expect(world.driedFlowers).toBe(0);
  });

  it('enforces escalating wave difficulty, narrow Stage 4 bounds, real Ice Silk Wall slow/dash-break, and mini-boss overtime lock', () => {
    const world = new GameWorld();
    const w1 = world.getWaveBalanceConfig(1);
    const w4 = world.getWaveBalanceConfig(4);
    expect(w4.speedScale).toBeGreaterThan(w1.speedScale * 1.35);
    expect(w4.hpScale).toBeGreaterThan(w1.hpScale * 1.9);

    // 第 4 夜钟楼古桥边界收窄 + 冰丝墙真实减速 & 轻跃劈碎
    world.beginWave(4);
    expect(world.stage.arenaBounds?.minY).toBeGreaterThan(150);
    world.player.y = 120;
    world.update(0.016);
    expect(world.player.y).toBeGreaterThanOrEqual(162);

    world.iceSilkWalls.push({
      id: 999,
      x1: world.player.x - 60,
      y1: world.player.y,
      x2: world.player.x + 60,
      y2: world.player.y,
      life: 5,
      maxLife: 5,
    });
    world.update(0.04);
    expect(world.iceSilkSlowTimer).toBeGreaterThan(0);

    world.dashTimer = 0.25;
    world.update(0.04);
    expect(world.iceSilkWalls.length).toBe(0);

    // 守门小 Boss 极夜加时拦截：倒计时归零时不放行，击杀后立即进入篝火！
    spawnMiniBoss(world, 'tailor_spider');
    world.waveTimer = 0.02;
    world.update(0.04);
    expect(world.phase).toBe('playing');
    expect(world.overtimeBossLock).toBe(true);

    for (const e of world.enemies) {
      if (e.isMiniBoss) e.hp = 0;
    }
    world.enemies = world.enemies.filter((e) => e.hp > 0);
    world.update(0.04);
    expect(world.phase).toBe('draft');
  });

  it('smoothly turns enemy facingAngle toward the player and advances walk animPhase', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    const rhino = createEnemyFromSpec(777, 'frost_rhino', 400, 360, 1, 1);
    rhino.facingAngle = Math.PI; // 初始面朝左
    world.player = { x: 640, y: 360 }; // 玩家在正右方 (angle = 0)
    world.enemies = [rhino];
    const startPhase = rhino.animPhase;

    for (let i = 0; i < 15; i++) world.update(0.04);
    expect(Math.cos(rhino.facingAngle)).toBeGreaterThan(0.8); // 已转向朝右直面玩家
    expect(rhino.animPhase).toBeGreaterThan(startPhase + 1.0);
  });
});
