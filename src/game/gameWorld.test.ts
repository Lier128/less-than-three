import { describe, expect, it } from 'vitest';
import { maskTextWithLovePreserved } from '../data/roguelikeData';
import { createEnemyFromSpec, spawnMiniBoss } from './enemyBehaviors';
import { enterFinaleUninstallRitual } from './finaleDirector';
import { GameWorld } from './gameWorld';
import { applyDamageToEnemy, resolveClosedLoop } from './loopResolver';
import { fireShuttleNeedle, recallShuttleNeedles } from './weaponActions';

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

describe('v4.7 Weapon Forms Rework (Spec 007): Weave-Slide Loop, Charge-Cone Fist, Dual-Stick RMB Shuttle', () => {
  it('reworks Taut-Fist into hold-to-charge slowdown + 110deg frontal cone only (back enemies safe, bowling/wall slam bonus)', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');

    expect(world.weapon).toBe('taut_fist');
    expect(world.usesScarf).toBe(false);
    expect(world.getCurrentSpeedMultiplier()).toBe(1); // 移除免费 +8% 移速

    // 无自动出拳：怪贴脸运行若干帧不会自动扣血
    const frontRhino = createEnemyFromSpec(901, 'frost_rhino', world.player.x + 115, world.player.y, 1, 1);
    const backSlime = createEnemyFromSpec(902, 'slime', world.player.x - 65, world.player.y, 1, 1);
    world.enemies = [frontRhino, backSlime];
    const frontHp0 = frontRhino.hp;
    const backHp0 = backSlime.hp;
    world.invulnTimer = 3.0;
    for (let i = 0; i < 10; i++) world.update(0.03);
    expect(frontRhino.hp).toBe(frontHp0);

    // 1. 轻点左键（< 0.16s）：低伤快拳，不破甲、不触发大结算
    world.player = { x: 520, y: 360 };
    frontRhino.x = 585;
    frontRhino.y = 360;
    backSlime.x = 460;
    backSlime.y = 360;
    world.mousePos = { x: 680, y: 360 };
    world.giftKeepsakeToCompanion('painter', 'palette');
    world.handlePrimaryMouseDown();
    world.update(0.04);
    world.handlePrimaryMouseUp();
    expect(frontRhino.armorShells).toBe(2);
    expect(world.paintedZones.length).toBe(0);

    // 2. 长按左键拉弦蓄力：蓄力期间显著减速（< 0.5× 常速）！
    world.villagers = [];
    world.campfires = [];
    world.fistAttackCd = 0;
    world.player = { x: 500, y: 360 };
    frontRhino.x = 640;
    frontRhino.y = 360;
    backSlime.x = 435;
    backSlime.y = 360;
    backSlime.hp = backHp0;
    world.mousePos = { x: 750, y: 360 };

    world.handlePrimaryMouseDown();
    for (let i = 0; i < 14; i++) world.update(0.045); // ~0.63s 满蓄！
    expect(world.fistChargeRatio).toBeGreaterThanOrEqual(0.95);
    const movedWhileCharging = world.player.x - 500;
    // 常速 288*0.63 ≈ 181px，减速蓄力 0.42× 应远低于 115px
    expect(movedWhileCharging).toBeLessThan(120);

    // 3. 松手轰出前方 110° 窄扇形重拳：仅命中前方重犀（空地只破 1 层甲），背后史莱姆完全安全！
    const beforeReleaseX = world.player.x;
    frontRhino.x = beforeReleaseX + 145;
    frontRhino.y = world.player.y;
    backSlime.x = beforeReleaseX - 55;
    backSlime.y = world.player.y;
    const backHpBeforeRelease = backSlime.hp;
    world.handlePrimaryMouseUp();

    expect(world.player.x).toBeGreaterThan(beforeReleaseX + 70);
    expect(frontRhino.armorShells).toBe(1); // 普通重拳只破 1 层甲！
    expect(frontRhino.paintMarked).toBe(true);
    expect(backSlime.hp).toBe(backHpBeforeRelease); // 背后不吃伤害！

    // 4. 保龄球撞怪：把重犀轰撞到身后的另一只怪身上 -> 触发额外破甲与眩晕！
    world.fistAttackCd = 0;
    world.player = { x: 500, y: 360 };
    frontRhino.armorShells = 2;
    const pinTarget = createEnemyFromSpec(903, 'slime', 740, 360, 1, 1);
    world.enemies = [frontRhino, pinTarget];
    world.mousePos = { x: 760, y: 360 };
    world.handlePrimaryMouseDown();
    for (let i = 0; i < 14; i++) world.update(0.045);
    frontRhino.x = world.player.x + 135;
    frontRhino.y = world.player.y;
    pinTarget.x = frontRhino.x + 68;
    pinTarget.y = world.player.y;
    world.handlePrimaryMouseUp();
    expect(frontRhino.armorShells).toBe(0); // 基础 1 层 + 保龄撞击额外 1 层 = 破 2 层！
    expect(frontRhino.stunTimer ?? 0).toBeGreaterThan(0.8);
  });

  it('enforces Shuttle Needle R2 pure WASD dual-stick movement, NO forced auto-recall at max pins, and instant RMB recall', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'shuttle_needle');
    world.enemies = [];

    // 1. 纯双摇杆：鼠标指到最右侧，不按 WASD 角色绝不会被拉向鼠标！
    world.player = { x: 640, y: 360 };
    world.mousePos = { x: 1100, y: 360 };
    for (let i = 0; i < 10; i++) world.update(0.04);
    expect(Math.abs(world.player.x - 640)).toBeLessThan(1);

    // 按住 A 向左滑行风筝，同时鼠标仍瞄准最右侧！
    world.keys.add('KeyA');
    for (let i = 0; i < 10; i++) world.update(0.04);
    world.keys.delete('KeyA');
    expect(world.player.x).toBeLessThan(580);

    // 2. 左键射满 3 针后再点左键：绝不强迫自动收回！
    world.player = { x: 520, y: 360 };
    const rhino = createEnemyFromSpec(905, 'frost_rhino', 660, 360, 1, 1);
    world.enemies = [rhino];
    world.mousePos = { x: 720, y: 360 };

    expect(fireShuttleNeedle(world)).toBe(true);
    for (let i = 0; i < 8; i++) world.update(0.03);
    expect(world.tetheredNeedles[0].pinnedEnemyId).toBe(rhino.id);

    // 仅插 1 根针时，右键直接秒收并拔针破甲！
    world.handleSecondaryMouseDown();
    expect(world.tetheredNeedles.length).toBe(0);
    expect(rhino.armorShells).toBe(0); // 拔针 1 层 + 回抽 1 层 = 碎甲
    expect(world.mouseRightDown).toBe(false); // 飞梭右键专职收线，不冲突慢放

    // 连续射满 3 针后再点左键，保持 3 针不强制回收并触发满针闪烁提示
    world.mousePos = { x: 720, y: 300 };
    expect(fireShuttleNeedle(world)).toBe(true);
    world.mousePos = { x: 720, y: 360 };
    expect(fireShuttleNeedle(world)).toBe(true);
    world.mousePos = { x: 720, y: 420 };
    expect(fireShuttleNeedle(world)).toBe(true);
    expect(world.tetheredNeedles.length).toBe(3);

    expect(fireShuttleNeedle(world)).toBe(false);
    expect(world.tetheredNeedles.length).toBe(3);
    expect(world.shuttleFullPinFlash).toBeGreaterThan(0);

    // 右键一键收回全部 3 针
    world.handleSecondaryMouseDown();
    expect(world.tetheredNeedles.length).toBe(0);
    expect(recallShuttleNeedles(world, false)).toBe(false);
  });

  it('implements Loop-Scarf Weave-Slide (blink-close loop damage vs directional dash) and strong multi-enemy loop rewards', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.weaveSlideCd = 0;

    // 1. 构造围绕一只重犀的 C 形未闭合红线，鼠标指向早段红线对侧 -> 左键触发【闭环瞬斩并闪烁到终点】！
    world.trail = [
      { x: 520, y: 260 },
      { x: 580, y: 260 },
      { x: 640, y: 260 },
      { x: 700, y: 260 },
      { x: 700, y: 320 },
      { x: 700, y: 380 },
      { x: 700, y: 440 },
      { x: 640, y: 440 },
      { x: 580, y: 440 },
      { x: 540, y: 410 },
    ];
    world.player = { x: 540, y: 410 };
    const rhino = createEnemyFromSpec(910, 'frost_rhino', 625, 350, 1, 1);
    world.enemies = [rhino];
    world.mousePos = { x: 555, y: 230 }; // 跨越 y=260 早段红线！

    world.handlePrimaryMouseDown();
    // 已瞬间闪烁到终点附近，立即结算闭环破 2 层甲，并返还 35% 冷却（< 1.6s）！
    expect(world.player.y).toBeLessThan(260);
    expect(rhino.armorShells).toBe(0);
    expect(world.weaveSlideCd).toBeGreaterThan(0.8);
    expect(world.weaveSlideCd).toBeLessThan(1.65);

    // 2. 不形成闭环时，左键向该方向发动定向滑步冲锋（不瞬移，进完整 CD）
    world.weaveSlideCd = 0;
    world.trail = [
      { x: 640, y: 360 },
      { x: 640, y: 380 },
    ];
    world.player = { x: 640, y: 380 };
    world.mousePos = { x: 840, y: 380 };
    world.handlePrimaryMouseDown();
    expect(world.player.x).toBe(640); // 不瞬移
    expect(world.weaveSlideDashTimer).toBeGreaterThan(0.15);
    expect(world.weaveSlideCd).toBeCloseTo(2.4, 1);

    // 3. 织环「一锅端」5 怪阶梯收益：立刻刷满织步 CD 并赋予冰舞心流加速，伤害显著高于同配近战！
    const pack = Array.from({ length: 5 }, (_, idx) =>
      createEnemyFromSpec(920 + idx, 'slime', 610 + (idx % 3) * 28, 340 + Math.floor(idx / 3) * 28, 1, 1)
    );
    world.enemies = pack;
    world.weaveSlideCd = 2.0;
    resolveClosedLoop(
      world,
      {
        polygon: [
          { x: 560, y: 300 },
          { x: 720, y: 300 },
          { x: 720, y: 420 },
          { x: 560, y: 420 },
        ],
        intersection: { x: 560, y: 300 },
        cutIndex: 0,
        area: 19200,
        perimeter: 560,
        centroid: { x: 640, y: 360 },
      },
      false
    );
    expect(world.weaveSlideCd).toBe(0); // 一锅端刷满织步冷却！
    expect(world.loopFlowTimer).toBeGreaterThan(2.0);
    expect(world.maxSingleLoopDamage).toBeGreaterThan(140);
  });

  it('grants timed 1-layer Terrain Yarn Shield ONLY when terrain-boosted loop hits >=1 enemy, absorbing 1 hit', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.beginWave(2); // pine_forest (4 pillars)
    const pillar = world.stage.pillars[0];
    world.enemies = [];

    const emptyPillarLoop = {
      polygon: [
        { x: pillar.x - 65, y: pillar.y - 65 },
        { x: pillar.x + 65, y: pillar.y - 65 },
        { x: pillar.x + 65, y: pillar.y + 65 },
        { x: pillar.x - 65, y: pillar.y + 65 },
      ],
      intersection: { x: pillar.x - 65, y: pillar.y - 65 },
      cutIndex: 0,
      area: 16900,
      perimeter: 520,
      centroid: { x: pillar.x, y: pillar.y },
    };

    // 绕空柱（0 敌人）：绝不白嫖护盾！
    resolveClosedLoop(world, emptyPillarLoop, false);
    expect(world.yarnShieldTimer).toBe(0);

    // 绕柱且圈内命中敌人 + 敌方弹幕：获得 4.5s 护盾（6s 冷却）且清空圈内弹幕！
    const foe = createEnemyFromSpec(903, 'slime', pillar.x + 28, pillar.y, 1, 1);
    world.enemies = [foe];
    world.enemyProjectiles.push({
      x: pillar.x - 20,
      y: pillar.y,
      vx: 100,
      vy: 0,
      radius: 7,
      color: '#90e0ef',
      life: 2,
    });
    resolveClosedLoop(world, emptyPillarLoop, false);
    expect(world.yarnShieldTimer).toBeCloseTo(4.5, 1);
    expect(world.yarnShieldCd).toBeCloseTo(6.0, 1);
    expect(world.enemyProjectiles.length).toBe(0);

    // 持有护盾受击：不扣心，护盾归零！
    const heartsBefore = world.hearts;
    world.damagePlayerHeart();
    expect(world.hearts).toBe(heartsBefore);
    expect(world.yarnShieldTimer).toBe(0);
  });

  it('emerges builds via 3-choice campfire relics + Hidden Duo Resonances and caps endgame burst inflation', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.waveTimer = 0.01;
    world.enemies = [];
    world.update(0.04);

    expect(world.phase).toBe('draft');
    expect(world.draftRelicChoices.length).toBe(3);
    expect(world.draftRelicPicksLeft).toBe(1);

    // 拾取 1 枚改件 + 凑齐火+彩墨自动点亮隐藏共鸣【霓虹烈焰】
    const firstChoice = world.draftRelicChoices[0];
    expect(world.selectWeaveRelic(firstChoice)).toBe(true);
    expect(world.draftRelicPicksLeft).toBe(0);

    world.giftKeepsakeToCompanion('painter', 'lantern');
    expect(world.activeDuos).toContain('neon_blaze');

    // 防数值崩坏校验：堆满 5 位 3★ 伙伴 + 5 件信物 + 连击，单次爆发仍在健康可控上限（< 900），绝不爆炸至数千！
    world.beginWave(5);
    world.giftKeepsakeToCompanion('match_girl', 'palette');
    world.giftKeepsakeToCompanion('shiba', 'diary');
    world.giftKeepsakeToCompanion('forester', 'map');
    world.giftKeepsakeToCompanion('diviner', 'pen');
    for (const k of world.knots) k.stars = 3;
    world.comboCount = 6;
    world.comboTimer = 3;

    const dummy = createEnemyFromSpec(990, 'fire_eater_yeti', 640, 360, 1, 1);
    dummy.armorShells = 0;
    world.enemies = [dummy];
    resolveClosedLoop(
      world,
      {
        polygon: [
          { x: 580, y: 310 },
          { x: 700, y: 310 },
          { x: 700, y: 410 },
          { x: 580, y: 410 },
        ],
        intersection: { x: 580, y: 310 },
        cutIndex: 0,
        area: 12000,
        perimeter: 440,
        centroid: { x: 640, y: 360 },
      },
      false
    );
    expect(world.maxSingleLoopDamage).toBeGreaterThan(150);
    expect(world.maxSingleLoopDamage).toBeLessThan(850);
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
    // 即使开局选了绷弦红拳，终局 P2/P3 也会展开最后红围巾绕她织心！
    world.startNewRun(true, 'taut_fist');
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

describe('v4.7 Hex Augment Fixed Cadence, Per-Card Reroll, Bounded Flower Economy & Tier Scaling', () => {
  it('enforces fixed night-by-night Silver -> Gold -> Prismatic cadence and independent per-card rerolls', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');

    // 标准 5 夜：第 1 夜破晓 → 白银；第 2 夜 → 鎏金；第 3 夜 → 棱彩；第 4 夜 → 棱彩
    const finishWave = () => {
      world.waveTimer = 0.01;
      world.update(0.04); // 若有守门小 Boss 先在此帧登场
      world.enemies = []; // 模拟击杀场上全部敌人与守门小 Boss
      world.update(0.04);
    };

    const flowersBefore = world.driedFlowers;
    finishWave();
    expect(world.phase).toBe('draft');
    expect(world.draftStep).toBe('augment');
    expect(world.draftTier).toBe('silver');
    expect(world.driedFlowers).toBe(flowersBefore + 1); // 破晓保底 +1 干花
    expect(world.draftRelicChoices.length).toBe(3);

    // 海克斯单卡独立重随：只替换槽位 1，不动槽位 0/2，扣 1 朵干花，且同槽位不可二次重随
    const slot0Before = world.draftRelicChoices[0];
    const slot1Before = world.draftRelicChoices[1];
    const slot2Before = world.draftRelicChoices[2];
    const flowersBeforeReroll = world.driedFlowers;
    expect(world.rerollDraftCard(1)).toBe(true);
    expect(world.driedFlowers).toBe(flowersBeforeReroll - 1);
    expect(world.draftRelicChoices[0]).toBe(slot0Before);
    expect(world.draftRelicChoices[2]).toBe(slot2Before);
    expect(world.draftRelicChoices[1]).not.toBe(slot1Before);
    expect(world.draftRelicChoices[1]).not.toBe(slot0Before);
    expect(world.draftRelicChoices[1]).not.toBe(slot2Before);
    expect(world.rerollDraftCard(1)).toBe(false); // 同槽位限重随 1 次

    // 选取白银天赋后自动切换至第 2 幕篝火夜话
    const pickedSilver = world.draftRelicChoices[0];
    expect(world.selectWeaveRelic(pickedSilver)).toBe(true);
    expect(world.getRelicTier(pickedSilver)).toBe('silver');
    expect(world.draftStep).toBe('campfire');

    // 第 2 夜破晓 → 鎏金阶
    world.beginWave(2);
    finishWave();
    expect(world.draftTier).toBe('gold');
    expect(world.selectWeaveRelic(world.draftRelicChoices[0])).toBe(true);

    // 第 3 夜破晓 → 棱彩阶（且保底混入当前武器专属质变件）
    world.beginWave(3);
    finishWave();
    expect(world.draftTier).toBe('prismatic');
    expect(
      world.draftRelicChoices.some((id) => id === 'shepherd_cord' || id === 'pillar_compass')
    ).toBe(true);

    // 3 夜速览模式：第 1 夜破晓直接鎏金，第 2 夜破晓直接棱彩
    const quickWorld = new GameWorld();
    quickWorld.startNewRun(true, 'taut_fist');
    quickWorld.enemies = [];
    quickWorld.waveTimer = 0.01;
    quickWorld.update(0.04);
    expect(quickWorld.draftTier).toBe('gold');
    quickWorld.beginWave(2);
    quickWorld.waveTimer = 0.01;
    quickWorld.update(0.04);
    quickWorld.enemies = [];
    quickWorld.update(0.04);
    expect(quickWorld.draftTier).toBe('prismatic');
  });

  it('caps elite flower drops to flower-bearer elites, lowers mini-boss drop to 2, and enforces 1-purchase/night escalating campfire supply', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    expect(world.driedFlowers).toBe(1);

    // 普通精英（非衔花精英）死亡绝不掉干花！
    const normalRhino = createEnemyFromSpec(701, 'frost_rhino', world.player.x + 25, world.player.y, 1, 1);
    normalRhino.armorShells = 0;
    world.enemies = [normalRhino];
    applyDamageToEnemy(world, normalRhino, 999, { bypassArmor: true });
    expect(world.flyingFlowers.length).toBe(0);

    // 衔花精英（每夜至多 1 只）死亡必掉 1 朵干花
    const flowerRhino = createEnemyFromSpec(702, 'frost_rhino', world.player.x + 25, world.player.y, 1, 1);
    flowerRhino.armorShells = 0;
    flowerRhino.carriesFlower = true;
    world.enemies = [flowerRhino];
    applyDamageToEnemy(world, flowerRhino, 999, { bypassArmor: true });
    expect(world.flyingFlowers.length).toBe(1);
    for (let i = 0; i < 40; i++) world.update(0.04);
    expect(world.driedFlowers).toBe(2);

    // 守门小 Boss 死亡掉落 2 朵干花（而非旧版 3 朵）
    const yeti = createEnemyFromSpec(703, 'fire_eater_yeti', world.player.x + 30, world.player.y, 1, 1);
    yeti.armorShells = 0;
    world.enemies = [yeti];
    applyDamageToEnemy(world, yeti, 9999, { bypassArmor: true });
    expect(world.flyingFlowers.length).toBe(2);

    // 篝火补给校验：
    // 1) 回血需 2 朵，满血不可购，买完立刻锁定本夜限购 (workshopBoughtThisNight)
    world.flyingFlowers = [];
    world.driedFlowers = 10;
    world.workshopBoughtThisNight = false;
    expect(world.spendFlowerHeal()).toBe(false); // 满血拒绝
    world.hearts = 2;
    expect(world.spendFlowerHeal()).toBe(true);
    expect(world.hearts).toBe(3);
    expect(world.driedFlowers).toBe(8);
    expect(world.workshopBoughtThisNight).toBe(true);
    expect(world.spendFlowerExpandHeart()).toBe(false); // 同夜限购 1 项！

    // 2) 天赋淬炼升阶：白银→鎏金 3 朵，鎏金→棱彩 5 朵，并带来实打实的战斗缩放
    world.addRelic('swift_shuttle', 'silver');
    const silverSpeed = world.getCurrentSpeedMultiplier();
    world.workshopBoughtThisNight = false;
    expect(world.spendFlowerUpgradeRelic('swift_shuttle')).toBe(true);
    expect(world.getRelicTier('swift_shuttle')).toBe('gold');
    expect(world.driedFlowers).toBe(5);
    expect(world.getCurrentSpeedMultiplier()).toBeGreaterThan(silverSpeed);

    world.workshopBoughtThisNight = false;
    expect(world.spendFlowerUpgradeRelic('swift_shuttle')).toBe(true);
    expect(world.getRelicTier('swift_shuttle')).toBe('prismatic');
    expect(world.driedFlowers).toBe(0);
    expect(world.spendFlowerUpgradeRelic('swift_shuttle')).toBe(false); // 已满阶

    // 3) 暖春心灯扩容递增定价：第 1 次 4 朵，第 2 次 6 朵
    world.driedFlowers = 3;
    world.workshopBoughtThisNight = false;
    expect(world.spendFlowerExpandHeart()).toBe(false);
    world.driedFlowers = 4;
    expect(world.spendFlowerExpandHeart()).toBe(true);
    expect(world.maxHearts).toBe(4);
    expect(world.getHeartExpandCost()).toBe(6);

    world.workshopBoughtThisNight = false;
    world.driedFlowers = 5;
    expect(world.spendFlowerExpandHeart()).toBe(false);
    world.driedFlowers = 6;
    expect(world.spendFlowerExpandHeart()).toBe(true);
    expect(world.maxHearts).toBe(5);
  });

  it('scales augment combat impact visibly across Silver -> Gold -> Prismatic ranks', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'shuttle_needle');
    world.addRelic('five_needle_loom', 'silver');
    expect(world.getRelicRank('five_needle_loom')).toBe(1);
    // 白银/鎏金 5 针，棱彩升至 6 针
    world.addRelic('five_needle_loom', 'prismatic');
    expect(world.getRelicRank('five_needle_loom')).toBe(3);
    for (let i = 0; i < 6; i++) {
      expect(fireShuttleNeedle(world)).toBe(true);
    }
    expect(world.tetheredNeedles.length).toBe(6);

    // 寒霜编丝：白银 3 枚碎刺 vs 棱彩 7 枚碎刺
    const wSilver = new GameWorld();
    wSilver.startNewRun(false);
    wSilver.addRelic('frost_braid', 'silver');
    const e1 = createEnemyFromSpec(801, 'slime', 640, 360, 1, 1);
    e1.frozenTimer = 1.5;
    wSilver.enemies = [e1];
    applyDamageToEnemy(wSilver, e1, 999, { bypassArmor: true });
    expect(wSilver.projectiles.length).toBe(3);

    const wPris = new GameWorld();
    wPris.startNewRun(false);
    wPris.addRelic('frost_braid', 'prismatic');
    const e2 = createEnemyFromSpec(802, 'slime', 640, 360, 1, 1);
    e2.frozenTimer = 1.5;
    wPris.enemies = [e2];
    applyDamageToEnemy(wPris, e2, 999, { bypassArmor: true });
    expect(wPris.projectiles.length).toBe(7);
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
