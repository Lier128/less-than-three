import { describe, expect, it } from 'vitest';
import { GameWorld } from './gameWorld';
import { resolveClosedLoop } from './loopResolver';

describe('Wave balance, unlockable charge-dash build, campfire CD & stability', () => {
  it('spawns a forgiving Wave 1 opening with safe distance and keeps charge dash locked at start', () => {
    const world = new GameWorld();
    world.beginWave(1);

    expect(world.isChargeDashUnlocked).toBe(false);
    const cfg = world.getWaveBalanceConfig(1);
    expect(cfg.initialEnemies).toBe(3);
    expect(cfg.spawnInterval).toBeGreaterThanOrEqual(2.5);
    expect(cfg.crabChance).toBe(0);

    expect(world.enemies.length).toBe(3);
    for (const enemy of world.enemies) {
      expect(enemy.kind).not.toBe('scissor_crab');
      expect(enemy.maxHp).toBeLessThanOrEqual(36);
      expect(enemy.speed).toBeLessThanOrEqual(70);
      const d = Math.hypot(enemy.x - world.player.x, enemy.y - world.player.y);
      expect(d).toBeGreaterThanOrEqual(250);
    }

    // 未解锁蓄力天赋时，按下直接触发普通轻跃冲刺而非蓄力无敌冲锋
    world.startDashCharge();
    expect(world.isChargingDash).toBe(false);
    expect(world.dashTimer).toBeGreaterThan(0);
    expect(world.chargeDashTimer).toBe(0);
  });

  it('unlocks hold-to-charge invincible rush via talent or Postman ally and rams enemies', () => {
    const world = new GameWorld();
    world.beginWave(1);
    world.enemies = [];

    // 模拟在篝火习得【发条蓄力破阵】流派天赋
    world.chargeDashTalentUnlocked = true;
    expect(world.isChargeDashUnlocked).toBe(true);

    world.mousePos = { x: world.player.x + 240, y: world.player.y };
    world.startDashCharge();
    for (let i = 0; i < 20; i++) world.update(0.05);
    expect(world.chargeRatio).toBe(1);
    world.releaseDashCharge();

    expect(world.chargeDashTimer).toBeGreaterThanOrEqual(0.75);
    expect(world.isInvincibleDashing).toBe(true);
    expect(world.invulnTimer).toBeGreaterThan(world.chargeDashTimer);

    // 验证冲撞无敌且击杀怪物
    const startHearts = world.hearts;
    world.dashCd = 0;
    world.chargeDashTimer = 0;
    world.enemies = [
      {
        id: 999,
        kind: 'slime',
        x: world.player.x + 18,
        y: world.player.y,
        vx: 0,
        vy: 0,
        radius: 16,
        hp: 34,
        maxHp: 34,
        speed: 50,
        frozenTimer: 0,
        paintMarked: false,
        flashTimer: 0,
        chargeTimer: 2.5,
        chargeDirX: 0,
        chargeDirY: 0,
        grazeCd: 0,
      },
    ];
    world.triggerChargedDash(1.0);
    world.update(0.03);
    expect(world.hearts).toBe(startHearts);
    expect(world.enemies.length).toBe(0);
  });

  it('extinguishes campfire for 5.5s cooldown after eruption and relights after cooldown', () => {
    const world = new GameWorld();
    world.beginWave(1);
    const fire = world.campfires[0];
    expect(fire.cooldown).toBe(0);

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

    // 第 1 次圈火：喷发 8 枚追踪火球并立刻熄灭进入 5.5s 冷却
    resolveClosedLoop(world, loopAroundFire, false);
    expect(fire.cooldown).toBeCloseTo(5.5, 1);
    const projAfterFirst = world.projectiles.length;
    expect(projAfterFirst).toBe(8);

    // 冷却期间立刻再圈 1 次：绝不再喷发！
    resolveClosedLoop(world, loopAroundFire, false);
    expect(world.projectiles.length).toBe(projAfterFirst);

    // 推进 5.6 秒：篝火复燃归零，可再次引爆
    world.enemies = [];
    for (let i = 0; i < 120; i++) world.update(0.05);
    expect(fire.cooldown).toBe(0);
  });

  it('grants 5.0s golden-silk anti-cut immunity after being snipped once', () => {
    const world = new GameWorld();
    world.beginWave(2);
    const crab = {
      id: 777,
      kind: 'scissor_crab' as const,
      x: 500,
      y: 350,
      vx: 0,
      vy: 0,
      radius: 21,
      hp: 80,
      maxHp: 80,
      speed: 60,
      frozenTimer: 0,
      paintMarked: false,
      flashTimer: 0,
      chargeTimer: 0.05,
      chargeDirX: 1,
      chargeDirY: 0,
      grazeCd: 0,
    };
    world.handleYarnSnapped(crab);
    expect(world.yarnCutImmunityTimer).toBeCloseTo(5.0, 1);
    for (let i = 0; i < 12; i++) world.update(0.05);
    expect(world.yarnCutImmunityTimer).toBeGreaterThan(4.0);
  });

  it('clears screen shake on gameover and casts active 1-8 hotbar skills safely', () => {
    const world = new GameWorld();
    world.beginWave(1);
    expect(world.useBodyKeepsakeBySlot(5)).toBe(true);
    expect(world.enemies[0].frozenTimer).toBeGreaterThanOrEqual(2.0);

    world.hearts = 1;
    world.enemies = [
      {
        id: 888,
        kind: 'slime',
        x: world.player.x,
        y: world.player.y,
        vx: 0,
        vy: 0,
        radius: 16,
        hp: 40,
        maxHp: 40,
        speed: 50,
        frozenTimer: 0,
        paintMarked: false,
        flashTimer: 0,
        chargeTimer: 2,
        chargeDirX: 0,
        chargeDirY: 0,
        grazeCd: 0,
      },
    ];
    world.invulnTimer = 0;
    world.update(0.016);
    expect(world.phase).toBe('gameover');
    expect(world.shakeMag).toBe(0);
  });
});
