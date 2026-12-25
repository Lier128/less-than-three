import { describe, expect, it } from 'vitest';
import { GameWorld } from './gameWorld';

describe('Wave 1 balance & hold-to-charge invincible dash', () => {
  it('spawns a forgiving Wave 1 opening with softer HP, slower speed, and safe distance', () => {
    const world = new GameWorld();
    world.beginWave(1);

    const cfg = world.getWaveBalanceConfig(1);
    expect(cfg.initialEnemies).toBe(3);
    expect(cfg.spawnInterval).toBeGreaterThanOrEqual(2.5);
    expect(cfg.maxEnemies).toBeLessThanOrEqual(12);
    expect(cfg.crabChance).toBe(0);

    expect(world.enemies.length).toBe(3);
    for (const enemy of world.enemies) {
      expect(enemy.kind).not.toBe('scissor_crab');
      expect(enemy.maxHp).toBeLessThanOrEqual(36);
      expect(enemy.speed).toBeLessThanOrEqual(70);
      const d = Math.hypot(enemy.x - world.player.x, enemy.y - world.player.y);
      expect(d).toBeGreaterThanOrEqual(250);
    }
  });

  it('keeps quick left-click tap as normal dash and hold-release as invincible charge rush', () => {
    const world = new GameWorld();
    world.beginWave(1);
    world.enemies = [];

    // 1. 轻点（< 0.16s）触发普通冲刺
    world.startDashCharge();
    world.update(0.05);
    expect(world.chargeRatio).toBe(0);
    world.releaseDashCharge();
    expect(world.dashTimer).toBeGreaterThan(0);
    expect(world.chargeDashTimer).toBe(0);

    // 等待冷却结束
    world.dashCd = 0;
    world.dashTimer = 0;

    // 2. 长按满蓄（>= 0.78s）后松开，触发蓄力无敌冲锋
    world.mousePos = { x: world.player.x + 240, y: world.player.y };
    world.startDashCharge();
    for (let i = 0; i < 20; i++) world.update(0.05); // 累计 1.0s
    expect(world.chargeRatio).toBe(1);
    world.releaseDashCharge();

    expect(world.chargeDashTimer).toBeGreaterThanOrEqual(0.75);
    expect(world.isInvincibleDashing).toBe(true);
    expect(world.invulnTimer).toBeGreaterThan(world.chargeDashTimer);
  });

  it('makes the player invincible while ramming and knocking back enemies during charge dash', () => {
    const world = new GameWorld();
    world.beginWave(1);
    const startHearts = world.hearts;
    const slime = {
      id: 999,
      kind: 'slime' as const,
      x: world.player.x + 18,
      y: world.player.y,
      vx: 0,
      vy: 0,
      radius: 16,
      hp: 36,
      maxHp: 36,
      speed: 50,
      frozenTimer: 0,
      paintMarked: false,
      flashTimer: 0,
      chargeTimer: 2.5,
      chargeDirX: 0,
      chargeDirY: 0,
      grazeCd: 0,
    };
    world.enemies = [slime];
    world.mousePos = { x: world.player.x + 220, y: world.player.y };

    world.triggerChargedDash(1.0);
    world.update(0.03);

    // 全程无敌不掉心，满蓄冲撞直接撞爆 Wave 1 史莱姆并叠加擦线底分
    expect(world.hearts).toBe(startHearts);
    expect(world.enemies.length).toBe(0);
    expect(world.grazeBonusChips).toBeGreaterThanOrEqual(6);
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

    // 恢复出线后（0.5s 后），仍在 5s 免剪期内，红毛线不会被二次剪断
    for (let i = 0; i < 12; i++) world.update(0.05);
    expect(world.yarnCutImmunityTimer).toBeGreaterThan(4.0);
  });

  it('clears screen shake immediately on gameover and casts active 1-8 hotbar skills', () => {
    const world = new GameWorld();
    world.beginWave(1);

    // 释放 [5] 金色怀表主动全屏时停
    const casted = world.useBodyKeepsakeBySlot(5);
    expect(casted).toBe(true);
    expect(world.activeCds.watch).toBeGreaterThan(9);
    expect(world.enemies[0].frozenTimer).toBeGreaterThanOrEqual(2.0);

    // 致死受伤进入 gameover 时 shakeMag 立即清零绝不死抖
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
