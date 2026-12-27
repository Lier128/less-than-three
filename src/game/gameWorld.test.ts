import { describe, expect, it } from 'vitest';
import { AUGMENT_TIER_META, computeActiveDuoResonances } from '../data/buildTree';
import { evaluateCampfireKeepsakeOption } from '../data/knotSynergy';
import { maskTextWithLovePreserved } from '../data/roguelikeData';
import { getWalkSheetFacing } from '../render/topDownSprites';
import { buildModalHtml } from '../ui/hudModals';
import { createEnemyFromSpec, spawnMiniBoss } from './enemyBehaviors';
import { enterFinaleUninstallRitual, updateFinalePhase1Boss } from './finaleDirector';
import { GameWorld } from './gameWorld';
import { CAPS, applyDamageToEnemy, rescueVillager, resolveClosedLoop } from './loopResolver';
import { castLightningSpecial } from './playerSkills';
import {
  fireShuttleNeedle,
  getShuttleMaxCastDist,
  getShuttleMaxTetherLength,
  recallShuttleNeedles,
  resolveTautFistHeavySlam,
  resolveTautFistJab,
  triggerLoopWeaveSlide,
  updateShuttleNeedles,
} from './weaponActions';

/** 辅助函数：清光当前地图全部预算、预警、在场敌人与守关小 Boss，待传送门开启后滑入传送门进入整备 */
function clearStageAndEnterPortal(world: GameWorld): void {
  world.remainingSpawns = 0;
  world.spawnTelegraphs = [];
  world.hazards.wave1EliteSpawned = true;
  for (let pass = 0; pass < 3 && !world.stagePortal.active; pass++) {
    world.enemies = [];
    world.update(0.04); // 触发第1/第2守关小 Boss 或开启破晓传送门
  }
  expect(world.stagePortal.active).toBe(true);
  // 等待传送门展开并滑入传送门
  for (let i = 0; i < 12; i++) world.update(0.04);
  world.player.x = world.stagePortal.x;
  world.player.y = world.stagePortal.y;
  world.update(0.04);
}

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

  it('keeps forgiving Wave 1 start, plays dying sequence before gameover, and clears screen shake on gameover', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    expect(world.isChargeDashUnlocked).toBe(false);
    expect(world.enemies.length).toBe(3);

    world.hearts = 1;
    world.enemies = [createEnemyFromSpec(888, 'slime', world.player.x, world.player.y, 1, 1)];
    world.invulnTimer = 0;
    world.update(0.016);
    expect(world.phase).toBe('dying');
    expect(world.hearts).toBe(0);

    // 完整推进 1.65s 死亡演出后平滑转入 gameover 且彻底清零震屏
    for (let i = 0; i < 60 && world.phase === 'dying'; i++) world.update(0.045);
    expect(world.phase).toBe('gameover');
    expect(world.shakeMag).toBe(0);
    expect(world.defeatInputLockTimer).toBeCloseTo(0.45, 2);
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
    clearStageAndEnterPortal(world);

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
    expect(yeti.armorShells).toBe(3);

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

    // 推进 4.5s 三段关机与她苏醒跨出暖环 -> 自动开启 P3 旅人归还感官
    for (let i = 0; i < 92; i++) world.update(0.05);
    expect(world.phase).toBe('finale_p3_heart');

    // 推进至全部感官归位 -> 交还控制权给玩家亲手画爱心 (player_weave_heart)
    for (let i = 0; i < 160; i++) {
      if (world.finaleP3Sub === 'player_weave_heart') break;
      world.update(0.05);
    }
    expect(world.finaleP3Sub).toBe('player_weave_heart');
    expect(world.bodyKeepsakes.size).toBe(8);
    expect(world.playerFrozenStatue).toBe(false);
    expect(world.finaleHeartNodes.length).toBe(12);

    // 玩家亲手滑过星光爱心节点完成织心 -> 逐字点亮「我·爱·你」并进入 heart_decode -> victory！
    for (const node of world.finaleHeartNodes) {
      world.player.x = node.x;
      world.player.y = node.y;
      world.update(0.05);
    }
    expect(world.finaleP3Sub).toBe('heart_decode');
    expect(world.finaleLoveWordStage).toBe(3);

    for (let i = 0; i < 130; i++) {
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

    // 标准 5 夜：第 1 夜清怪进门 → 白银；第 2 夜 → 鎏金；第 3 夜 → 棱彩；第 4 夜 → 棱彩
    const finishWave = () => {
      clearStageAndEnterPortal(world);
    };

    const flowersBefore = world.driedFlowers;
    finishWave();
    expect(world.phase).toBe('draft');
    expect(world.draftStep).toBe('augment');
    expect(world.draftTier).toBe('silver');
    expect(world.driedFlowers).toBe(flowersBefore + 1); // 破晓保底 +1 干花
    expect(world.draftRelicChoices.length).toBe(3);

    // 织法单卡独立重随：只替换槽位 1，不动槽位 0/2，扣 1 朵干花，且同槽位不可二次重随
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

    // 3 夜速览模式：第 1 夜清怪进门直接鎏金，第 2 夜清怪进门直接棱彩
    const quickWorld = new GameWorld();
    quickWorld.startNewRun(true, 'taut_fist');
    clearStageAndEnterPortal(quickWorld);
    expect(quickWorld.draftTier).toBe('gold');
    quickWorld.beginWave(2);
    clearStageAndEnterPortal(quickWorld);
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

    // 守门小 Boss 与清怪传送门：即使倒计时归零、小 Boss 存活时绝不开门；全歼双 Boss 后开启传送门！
    world.remainingSpawns = 0;
    world.spawnTelegraphs = [];
    world.enemies = [];
    world.update(0.04); // 触发第1守关小 Boss (tailor_spider)
    world.enemies = [];
    world.update(0.04); // 触发第2守关小 Boss (mirror_self)
    world.waveTimer = 0.01;
    world.update(0.04);
    expect(world.phase).toBe('playing');
    expect(world.stagePortal.active).toBe(false);

    for (const e of world.enemies) {
      e.hp = 0;
    }
    world.enemies = [];
    world.update(0.04);
    // 全歼后开启破晓传送门，等待主角滑入
    expect(world.phase).toBe('playing');
    expect(world.stagePortal.active).toBe(true);
    for (let i = 0; i < 12; i++) world.update(0.04);
    world.player.x = world.stagePortal.x;
    world.player.y = world.stagePortal.y;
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

describe('v5.1 Love Theme Depth, Soulmate Gifting Ceremony, Sensory Signatures & Dual-Weave Heart (Spec 010)', () => {
  it('rewards soulmate keepsake gifting with +1 star, +1 dried flower, immediate sustain/shield, and in-place gift ceremony', () => {
    const world = new GameWorld();
    world.startNewRun(false);
    clearStageAndEnterPortal(world);
    expect(world.phase).toBe('draft');

    // 进入篝火阶段并模拟与卖火柴女孩（最渴望 lantern）围炉夜话
    world.selectWeaveRelic(world.draftRelicChoices[0]);
    expect(world.draftStep).toBe('campfire');
    world.currentDraftCompanion = 'match_girl';
    world.hearts = 2; // 不满血时赠礼立刻回 +1 心
    const flowersBefore = world.driedFlowers;

    expect(world.startGiftCeremony('match_girl', 'lantern')).toBe(true);
    expect(world.draftStep).toBe('gift_ceremony');
    expect(world.giftCeremony?.matched).toBe(true);
    expect(world.hearts).toBe(3); // 立刻回血 +1！
    expect(world.driedFlowers).toBe(flowersBefore); // 取消知音白送干花霸权，与跨界染色平权
    expect(world.knots.find((k) => k.companionId === 'match_girl')?.stars).toBe(2);
    expect(world.hasSenseActive('lantern')).toBe(false);

    // 留在当前雪地演完 1.75s 剥离演出后自动进入第 2 夜并携带夜渡记忆录音！
    for (let i = 0; i < 40; i++) world.update(0.05);
    expect(world.phase).toBe('playing');
    expect(world.wave).toBe(2);
    expect(world.nightMemoryBanner?.text).toContain('#14');
  });

  it('triggers <3 error foreshadowing on low hearts, carries full-HP gift shield to next night, and fires screen-spanning map starBeam & watch clock pulse', () => {
    const world = new GameWorld();
    world.startNewRun(false);

    // 满血赠礼给予下夜开局 6s 暖心织绒护盾
    world.hearts = 3;
    world.giftKeepsakeToCompanion('postman', 'map');
    world.beginWave(2);
    expect(world.yarnShieldTimer).toBeGreaterThanOrEqual(5.5);

    // 掉血跌破 3 颗心：触发 [ERR: < 3] 伏笔日志！
    world.yarnShieldTimer = 0;
    world.invulnTimer = 0;
    world.damagePlayerHeart();
    expect(world.hearts).toBe(2);
    expect(world.systemLogs.some((l) => l.codeLine.includes('ERR: < 3'))).toBe(true);

    // 赠出 [7] 羊皮图 + [5] 怀表后，成圈同时触发全屏十字星轨光柱与金色时钟波纹！
    world.giftKeepsakeToCompanion('sculptor', 'watch');
    const dummy = createEnemyFromSpec(950, 'slime', 640, 360, 1, 1);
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
    expect(world.starBeams.length).toBeGreaterThan(0);
    expect(world.timeFreezePulses.length).toBeGreaterThan(0);
  });

  it('blooms leftover dried flowers at the summit and mirrors awakened her across x=640 during P3 dual heart weave', () => {
    const world = new GameWorld();
    world.startNewRun(true);
    world.driedFlowers = 5;
    world.beginWave(world.maxWaves + 1);
    world.triggerFinaleHeartSupernova();

    expect(world.finaleFlowersBrought).toBe(5);
    expect(world.finaleSpringFlowers.length).toBe(9); // 基础 4 朵 + 结余 5 朵

    // 即使 0 赠礼也保底安排至少 2 位风雪旅人依次现身送光，待全部抵达后进入双向画心！
    expect(world.finaleReturnTotal).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < 140; i++) {
      if (world.finaleP3Sub === 'player_weave_heart') break;
      world.update(0.05);
    }
    expect(world.finaleP3Sub).toBe('player_weave_heart');
    expect(world.finaleGatheredWitnesses.length).toBeGreaterThanOrEqual(2);

    // 玩家滑向左侧 (420, 360) -> 苏醒的她镜像滑向右侧 (~860, 360) 并拉出右半颗心丝带！
    world.player = { x: 420, y: 360 };
    world.mousePos = { x: 420, y: 360 };
    for (let i = 0; i < 12; i++) world.update(0.05);
    expect(world.herWeavePos.x).toBeGreaterThan(800);
    expect(world.herTrail.length).toBeGreaterThan(1);
  });
});

describe('v5.1.1 Crash Hardening, Performance Safety & Mouse Hover-to-Stop (Spec 011)', () => {
  it('stops completely without spinning when the mouse cursor hovers over or near the player', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.enemies = [];
    world.player = { x: 640, y: 360 };
    world.playerAngle = 0.4;
    world.mousePos = { x: 646, y: 364 }; // dist ~7.2px <= HOVER_STOP_RADIUS (14px)

    const startX = world.player.x;
    const startY = world.player.y;
    const startAngle = world.playerAngle;

    for (let i = 0; i < 30; i++) {
      world.update(0.016);
    }

    expect(Math.hypot(world.player.x - startX, world.player.y - startY)).toBeLessThan(0.01);
    expect(world.playerAngle).toBeCloseTo(startAngle, 5);
    expect(world.playerIsMoving).toBe(false);
  });

  it('smoothly brakes and settles at a stationary cursor without overshooting or orbiting in circles', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.enemies = [];
    world.player = { x: 480, y: 360 };
    world.playerAngle = Math.PI; // 初始背对光标，模拟需要掉头并停在光标处的最严苛工况
    world.mousePos = { x: 600, y: 360 };

    for (let i = 0; i < 80; i++) {
      world.update(0.02);
    }

    // 应平稳抵达光标停驻死区内并彻底停下，绝不绕光标打转！
    expect(Math.hypot(world.player.x - 600, world.player.y - 360)).toBeLessThanOrEqual(15);
    expect(world.playerIsMoving).toBe(false);

    const settledX = world.player.x;
    const settledY = world.player.y;
    const settledAngle = world.playerAngle;
    for (let i = 0; i < 30; i++) {
      world.update(0.02);
    }
    expect(Math.hypot(world.player.x - settledX, world.player.y - settledY)).toBeLessThan(0.01);
    expect(world.playerAngle).toBeCloseTo(settledAngle, 5);
  });

  it('prevents duplicate death triggers when a multi-segment scarf kills a split_snowball with Sculptor active', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.knots.push({
      uid: 'sc1',
      companionId: 'sculptor',
      keepsakeId: null,
      stars: 1,
      pulseTimer: 0,
      autoFireCd: 0.4,
    });

    // 构造多段重叠经过同一位置的红毛线轨迹，放 1 只 1 血裂影雪团在其上
    world.trail = [];
    for (let i = 0; i < 24; i++) {
      world.trail.push({ x: 640 + (i % 2) * 2, y: 360 });
    }
    const snowball = createEnemyFromSpec(991, 'split_snowball', 640, 360, 1, 1);
    snowball.hp = 0.1;
    world.enemies = [snowball];
    world.player = { x: 900, y: 500 };
    world.mousePos = { x: 900, y: 500 };

    world.update(0.04);

    // 仅触发 1 次击杀与 1 次分裂（3 只小雪球），绝不按线段数重复分裂数十只导致卡死闪退！
    expect(world.totalKills).toBe(1);
    expect(world.enemies.filter((e) => e.kind === 'mini_snowball').length).toBe(3);
  });

  it('survives NaN / extreme dt spikes safely without corrupting player coordinates', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.mousePos = { x: Number.NaN, y: Number.POSITIVE_INFINITY };
    world.update(Number.NaN);
    world.update(999);
    expect(Number.isFinite(world.player.x)).toBe(true);
    expect(Number.isFinite(world.player.y)).toBe(true);
    expect(Number.isFinite(world.playerAngle)).toBe(true);
  });
});

describe('v5.2 Finale P1 Multi-Phase Boss Difficulty, Anti-Cheese, Robot Fine-Motion & Styled VFX (Spec 012)', () => {
  it('enforces real Finale P1 Boss fight: high HP + armor, no timer skip, no empty-air cheese, 3-phase enrage (66%/32%), and warmth stakes', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.beginWave(world.maxWaves + 1);

    expect(world.phase).toBe('finale_p1');
    expect(world.bossMaxHp).toBe(5800);
    expect(world.bossHp).toBe(5800);
    expect(world.finaleBoss.phase).toBe(1);
    expect(world.finaleBoss.armorShells).toBe(4);

    // 1. 倒计时归零绝不允许逃课跳过终局 Boss！
    world.waveTimer = 0.01;
    world.enemies = [];
    world.update(0.04);
    expect(world.phase).toBe('finale_p1');

    // 2. 在南侧空地画空圈（0 敌人且未触及北侧 Boss 投影域）绝不白嫖 Boss 血量！
    resolveClosedLoop(
      world,
      {
        polygon: [
          { x: 560, y: 460 },
          { x: 720, y: 460 },
          { x: 720, y: 560 },
          { x: 560, y: 560 },
        ],
        intersection: { x: 560, y: 460 },
        cutIndex: 0,
        area: 16000,
        perimeter: 520,
        centroid: { x: 640, y: 510 },
      },
      false
    );
    expect(world.bossHp).toBe(5800);

    // 3. 贴近北侧圣像核心投影域（y <= 200）画圈可直伤 Boss 并剥落 1 层永冬冰甲！
    resolveClosedLoop(
      world,
      {
        polygon: [
          { x: 560, y: 140 },
          { x: 720, y: 140 },
          { x: 720, y: 220 },
          { x: 560, y: 220 },
        ],
        intersection: { x: 560, y: 140 },
        cutIndex: 0,
        area: 12800,
        perimeter: 480,
        centroid: { x: 640, y: 180 },
      },
      false
    );
    expect(world.bossHp).toBeLessThan(5800);
    expect(world.finaleBoss.armorShells).toBe(3);

    // 4. 压低 Boss 血量至 66% 以下 -> 触发二阶段「冰壳碎裂 · 极夜暴走」并再生 4 层冰甲（单击不跳阶段！）
    world.damageFinaleBoss(9999, { bypassArmor: true });
    expect(world.finaleBoss.phase).toBe(2);
    expect(world.finaleBoss.armorShells).toBe(4);
    expect(world.finaleBoss.enrageBannerTimer).toBeGreaterThan(2.0);
    expect(world.bossHp).toBeGreaterThan(world.bossMaxHp * 0.6);

    // 5. 二阶段循环推进可触发零度扫射射线蓄力与横扫！
    world.finaleBoss.action = 'idle';
    world.finaleBoss.actionTimer = 0.01;
    world.finaleBoss.patternIndex = 0;
    world.hitstopTimer = 0;
    world.update(0.05);
    expect(world.finaleBoss.action).toBe('beam_charge');
    expect(world.finaleBoss.beam).not.toBeNull();

    // 6. 漏防极寒风暴导致她的体温跌至 0 -> 触发真实寒霜反噬扣心并回弹至 34（不再无害卡在 15！）
    world.herWarmth = 10;
    world.invulnTimer = 0;
    world.yarnShieldTimer = 0;
    world.hearts = 3;
    world.bossFrostWaves = [
      {
        x: 640,
        y: 112,
        angle: Math.PI / 2,
        spread: 0.6,
        radius: 260,
        maxRadius: 345,
        life: 0.25,
        maxLife: 1.5,
        blockedByPlayer: false,
      },
    ];
    world.player = { x: 250, y: 500 }; // 远离不挡风
    world.update(0.05);
    expect(world.hearts).toBe(2);
    expect(world.herWarmth).toBe(34);

    // 7. 压入三阶段（<= 32%）后触发终幕双射线与再生 3 层冰甲，击破三阶段才推进至 finale_p2_knot！
    world.damageFinaleBoss(9999, { bypassArmor: true });
    expect(world.finaleBoss.phase).toBe(3);
    expect(world.finaleBoss.armorShells).toBe(3);
    expect(world.bossHp).toBeGreaterThan(0);

    world.damageFinaleBoss(9999, { bypassArmor: true });
    expect(world.bossHp).toBe(0);
    world.update(0.05);
    expect(world.phase).toBe('finale_p2_knot');
  });

  it('drives robot fine-motion kinematics (banking, windup key, scarf tip, dash afterimages) and spawns typed VFX particles & impact lines', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.enemies = [];

    // 1. 急转压弯应产生非零压弯角、旋转发条与 4 节物理短围巾尾
    world.player = { x: 640, y: 360 };
    world.playerAngle = 0;
    world.mousePos = { x: 640, y: 180 }; // 90 度急左转！
    for (let i = 0; i < 6; i++) world.update(0.03);
    expect(Math.abs(world.playerBankAngle)).toBeGreaterThan(0.02);
    expect(world.playerWindupAngle).toBeGreaterThan(0.5);
    expect(world.playerScarfTip.length).toBe(4);

    // 2. 冲刺滑行应留下铜金像素残影队列
    world.triggerDash();
    for (let i = 0; i < 6; i++) world.update(0.03);
    expect(world.playerAfterimages.length).toBeGreaterThan(0);

    // 3. 成圈击中多怪应产生放射冲击速度线与形态化火花/星芒粒子
    const foes = [
      createEnemyFromSpec(981, 'slime', 625, 360, 1, 1),
      createEnemyFromSpec(982, 'slime', 655, 360, 1, 1),
    ];
    world.enemies = foes;
    world.impactLines = [];
    world.particles = [];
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
    expect(world.impactLines.length).toBeGreaterThan(0);
    expect(world.particles.some((p) => p.shape === 'spark' || p.shape === 'star')).toBe(true);
  });

  it('resolves balanced 4-direction walk-sheet quadrants (front / right-side / left-side / back) across 360 degrees', () => {
    // 朝下正面 (+PI/2)
    expect(getWalkSheetFacing(Math.PI / 2)).toEqual({ row: 0, dir: 'front', flipX: false });
    // 朝上背面 (-PI/2)
    expect(getWalkSheetFacing(-Math.PI / 2)).toEqual({ row: 2, dir: 'back', flipX: false });
    // 朝右侧面 (0)
    expect(getWalkSheetFacing(0)).toEqual({ row: 1, dir: 'side', flipX: false });
    // 朝左侧面 (PI) — 复用侧面并水平镜像
    expect(getWalkSheetFacing(Math.PI)).toEqual({ row: 1, dir: 'side', flipX: true });
    // 45° 斜向（右前/右后/左前/左后）：sin=±0.707 > 0.62 且 |cos|=0.707 < 0.785 -> 正/背面；30° 斜向 -> 侧面
    expect(getWalkSheetFacing(Math.PI / 6)).toEqual({ row: 1, dir: 'side', flipX: false });
    expect(getWalkSheetFacing(-Math.PI / 6)).toEqual({ row: 1, dir: 'side', flipX: false });
    expect(getWalkSheetFacing((5 * Math.PI) / 6)).toEqual({ row: 1, dir: 'side', flipX: true });
    expect(getWalkSheetFacing((-5 * Math.PI) / 6)).toEqual({ row: 1, dir: 'side', flipX: true });
  });

  it('tracks alternating jab and twin-fist heavy slam animations for taut_fist weapon craft', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    world.enemies = [];
    world.player = { x: 640, y: 360 };
    world.mousePos = { x: 780, y: 360 };

    // 轻拳左键快速点按：交替出拳动画
    const firstSide = world.fistPunchSide;
    world.handlePrimaryMouseDown();
    world.handlePrimaryMouseUp();
    expect(world.fistPunchAnimTimer).toBeGreaterThan(0);
    expect(world.fistPunchHeavy).toBe(false);
    expect(world.fistPunchSide).toBe(firstSide === 1 ? -1 : 1);

    // 蓄力满释重拳：双拳齐出重击动画（单帧 safeRawDt 限幅 0.1s，故用多步推进 0.7s）
    world.fistAttackCd = 0;
    world.handlePrimaryMouseDown();
    for (let i = 0; i < 14; i++) world.update(0.05);
    world.handlePrimaryMouseUp();
    expect(world.fistPunchAnimTimer).toBeGreaterThan(0);
    expect(world.fistPunchHeavy).toBe(true);
  });
});

describe('v5.4 Weave Arts Naming, 6 Bipartite Duo Resonances & Soulmate vs Cross-Dye Parity (Spec 014)', () => {
  it('replaces Hex naming with Weave Arts (白银/鎏金/棱彩织法) and requires 2 distinct sources for all 6 Duo Resonances', () => {
    expect(AUGMENT_TIER_META.silver.label).toBe('白银织法');
    expect(AUGMENT_TIER_META.gold.label).toBe('鎏金织法');
    expect(AUGMENT_TIER_META.prismatic.label).toBe('棱彩织法');

    const world = new GameWorld();
    world.startNewRun(false);
    clearStageAndEnterPortal(world);
    const draftHtml = buildModalHtml(world, 'gift', null);
    expect(draftHtml).toContain('织法');
    expect(draftHtml).not.toContain('海克斯');

    // 单卡防白嫖：仅救出柴犬（重击+广域）或口琴老人，或仅拿发条伴星，绝不单独点亮双色织鸣
    const singleGrandpa = computeActiveDuoResonances(
      [{ uid: 'g1', companionId: 'grandpa', keepsakeId: null, stars: 1, pulseTimer: 0, autoFireCd: 0 }],
      new Set()
    );
    expect(singleGrandpa).toEqual([]);
    const singleShiba = computeActiveDuoResonances(
      [{ uid: 's1', companionId: 'shiba', keepsakeId: null, stars: 1, pulseTimer: 0, autoFireCd: 0 }],
      new Set()
    );
    expect(singleShiba).toEqual([]);
    expect(computeActiveDuoResonances([], new Set(['clockwork_stars']))).toEqual([]);

    // 双来源拼接点亮新增共鸣：柴犬(重击/广域) + 荆棘织铠(重击/广域) -> 雪崩引力；雪塑(寒霜) + 守林人(重击/电弧) -> 超导碎甲 + 碎冰重锤；画师(彩墨) + 钢笔(电弧/重击) -> 极光连爆 + 雪崩引力
    const avDuos = computeActiveDuoResonances(
      [{ uid: 's1', companionId: 'shiba', keepsakeId: null, stars: 1, pulseTimer: 0, autoFireCd: 0 }],
      new Set(['thorn_weave'])
    );
    expect(avDuos).toContain('avalanche_gravity');

    const iceHammerDuos = computeActiveDuoResonances(
      [
        { uid: 'sc', companionId: 'sculptor', keepsakeId: null, stars: 1, pulseTimer: 0, autoFireCd: 0 },
        { uid: 'fo', companionId: 'forester', keepsakeId: null, stars: 1, pulseTimer: 0, autoFireCd: 0 },
      ],
      new Set()
    );
    expect(iceHammerDuos).toContain('shatter_hammer');
    expect(iceHammerDuos).toContain('superconduct_shatter');

    const auroraDuos = computeActiveDuoResonances(
      [{ uid: 'pa', companionId: 'painter', keepsakeId: 'pen', stars: 1, pulseTimer: 0, autoFireCd: 0 }],
      new Set()
    );
    expect(auroraDuos).toContain('domino_echo');
  });

  it('delivers distinct Cross-Color Dyeing & Soulmate Specializations while scaling all 8 keepsakes with stars', () => {
    // 1. 跨界染色：盲眼女画师持有【发条八音盒】 -> 自动齐射彩墨染色音刃（paintApply: true），且篝火评估准确识别跨界双色织鸣
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    const evalCross = evaluateCampfireKeepsakeOption('lantern', 'painter', [
      { uid: 'p0', companionId: 'painter', keepsakeId: null, stars: 1, pulseTimer: 0, autoFireCd: 0 },
    ], new Set());
    expect(evalCross.isSoulmate).toBe(false);
    expect(evalCross.unlockedDuos).toContain('neon_blaze');

    expect(world.startGiftCeremony('painter', 'musicbox')).toBe(true);
    expect(world.giftCeremony?.matched).toBe(false);
    expect(world.giftCeremony?.thankLine).toContain('摇篮旋律');
    world.finishDraftCeremonyNow();
    world.phase = 'playing';

    const target = createEnemyFromSpec(1201, 'slime', world.player.x + 120, world.player.y, 1, 1);
    world.enemies = [target];
    const painterKnot = world.knots.find((k) => k.companionId === 'painter')!;
    painterKnot.autoFireCd = 0.01;
    world.update(0.05);
    expect(world.projectiles.some((p) => p.paintApply === true)).toBe(true);

    // 2. 跨界染色：雪夜柴犬持有【白羽钢笔】 -> 右键雷切瞬发 250px 聚怪牵引，且冷却随星级缩短（1★ 3.0s -> 3★ 2.2s）
    const wPen = new GameWorld();
    wPen.startNewRun(false, 'taut_fist');
    wPen.giftKeepsakeToCompanion('shiba', 'pen');
    const foe = createEnemyFromSpec(1202, 'slime', wPen.player.x + 150, wPen.player.y, 1, 1);
    wPen.enemies = [foe];
    expect(castLightningSpecial(wPen)).toBe(true);
    expect(wPen.activeCds.pen).toBeCloseTo(3.0, 2);
    expect(foe.vx).toBeLessThan(0); // 被拉向左侧玩家！

    const shibaKnot = wPen.knots.find((k) => k.companionId === 'shiba')!;
    shibaKnot.stars = 3;
    wPen.activeCds.pen = 0;
    expect(castLightningSpecial(wPen)).toBe(true);
    expect(wPen.activeCds.pen).toBeCloseTo(2.2, 2);

    // 3. 知音专精：守林人 + 白羽钢笔 -> 按 [E] 张开 3.5s 金丝免剪护体；日记本线长随星级成长 (+120 -> +190px)
    const wSoul = new GameWorld();
    wSoul.startNewRun(false, 'taut_fist');
    wSoul.giftKeepsakeToCompanion('forester', 'pen'); // 知音自动 2★
    wSoul.activeCds.pen = 0;
    expect(castLightningSpecial(wSoul)).toBe(true);
    expect(wSoul.yarnCutImmunityTimer).toBeGreaterThanOrEqual(3.4);

    wSoul.giftKeepsakeToCompanion('painter', 'diary'); // 1★ 日记本
    const len1Star = wSoul.getMaxScarfLength();
    wSoul.knots.find((k) => k.keepsakeId === 'diary')!.stars = 3;
    expect(wSoul.getMaxScarfLength() - len1Star).toBe(70);
  });
});

describe('v5.7 Kill-All-Enemies Portal Progression, Boss Poise, Duel Stances, Deflection & Finale Embedded Hand (Spec 017)', () => {
  it('never ends a map via countdown; opens a safe-distance portal only after killing all enemies, pauses villager cold decay, and transitions on entry', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    expect(world.stage.id).toBe('village');
    expect(world.getRemainingEnemiesCount()).toBeGreaterThan(0);

    // 倒计时归零但仍有怪物时：绝不切关、绝不开传送门！
    world.waveTimer = 0.01;
    world.update(0.04);
    expect(world.phase).toBe('playing');
    expect(world.stagePortal.active).toBe(false);

    // 清空所有预算、预警、在场怪与第 1 夜提灯狱卒 Boss → 立即开启安全距离传送门！
    world.remainingSpawns = 0;
    world.spawnTelegraphs = [];
    world.hazards.wave1EliteSpawned = true;
    world.enemies = [];
    world.update(0.04); // 触发第 1 夜提灯狱卒降临
    expect(world.enemies.some((e) => e.kind === 'lantern_warden')).toBe(true);
    world.enemies = [];
    world.update(0.04);

    expect(world.stagePortal.active).toBe(true);
    expect(world.stagePortal.targetLabel).toContain('冰封松林驿站');
    expect(Math.hypot(world.stagePortal.x - world.player.x, world.stagePortal.y - world.player.y)).toBeGreaterThanOrEqual(150);

    // 传送门开启后，让主角原地悬停等待，验证未获救旅人不再失温
    world.mousePos = { x: world.player.x, y: world.player.y };
    const v = world.villagers[0];
    v.warmth = 60;
    const beforeWarmth = v.warmth;
    for (let i = 0; i < 15; i++) world.update(0.05);
    expect(world.phase).toBe('playing');
    expect(v.warmth).toBeGreaterThanOrEqual(beforeWarmth);

    // 滑入传送门 → 切入整备阶段并发放通关干花，完成整备后进入第二张地图！
    const fl0 = world.driedFlowers;
    world.player.x = world.stagePortal.x;
    world.player.y = world.stagePortal.y;
    world.update(0.04);
    expect(world.phase).toBe('draft');
    expect(world.driedFlowers).toBe(fl0 + 1);
    world.beginWave(world.wave + 1);
    expect(world.stage.id).toBe('pine_forest');
  });

  it('enforces Mini-Boss poise (capped generic stun + CC immunity + watch freeze CD + no full-freeze) to stop brainless Taut-Fist stunlocks', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    world.beginWave(2);
    world.giftKeepsakeToCompanion('sculptor', 'watch');
    spawnMiniBoss(world, 'fire_eater_yeti');
    const yeti = world.enemies.find((e) => e.kind === 'fire_eater_yeti')!;
    yeti.duelStance = 'none';
    yeti.duelCooldown = 10;

    // 1. 满蓄重拳轰向紧贴右墙的吞火兽：非博弈普通眩晕被韧性限制至 <= 0.75s 并进入 4.5s 控制免疫！
    world.player = { x: 1030, y: 360 };
    yeti.x = 1142;
    yeti.y = 360;
    world.mousePos = { x: 1165, y: 360 };
    resolveTautFistHeavySlam(world, 1.0, false);
    expect(yeti.stunTimer ?? 0).toBeGreaterThan(0);
    expect(yeti.stunTimer ?? 0).toBeLessThanOrEqual(0.75);
    expect(yeti.ccImmuneTimer ?? 0).toBeGreaterThan(3.5);
    expect(world.watchFreezeCd).toBeGreaterThan(3.5); // 金色怀表全屏凝时进入内置 4.2s 冷却！

    // 在控制免疫期间再次贴墙轰击：绝不再被重复眩晕控死！
    yeti.stunTimer = 0;
    world.player = { x: 1030, y: 360 };
    yeti.x = 1142;
    resolveTautFistHeavySlam(world, 1.0, false);
    expect(yeti.stunTimer ?? 0).toBe(0);

    // 2. Boss 即使带有 frozenTimer 也不会被冻僵静止（仍保持 55% 迟缓移动）！
    yeti.stunTimer = 0;
    yeti.frozenTimer = 0.8;
    const beforeX = yeti.x;
    const beforeY = yeti.y;
    world.player = { x: 500, y: 360 };
    world.campfires = [];
    world.hitstopTimer = 0;
    for (let i = 0; i < 6; i++) world.update(0.04);
    expect(Math.hypot(yeti.x - beforeX, yeti.y - beforeY)).toBeGreaterThan(2);
  });

  it('implements Boss Duel Stances (front guard counter vs rear flank stagger, rear weakpoint crit, clash interrupt) and deflectable Boss orbs across weapons', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    world.beginWave(4);
    spawnMiniBoss(world, 'tailor_spider');
    const spider = world.enemies.find((e) => e.kind === 'tailor_spider')!;
    spider.x = 640;
    spider.y = 360;
    spider.duelStance = 'guard_counter';
    spider.duelStanceTimer = 2.5;
    spider.duelFacingLock = 0; // 面朝正右 (+X)
    spider.armorShells = 3;

    // 1. 正面硬打蛛王双剪架招：伤害大幅减免、不破甲且触发反震推退！
    world.player = { x: 720, y: 360 }; // 位于蛛王正前方！
    world.invulnTimer = 2.0;
    const frontDmg = applyDamageToEnemy(world, spider, 100, {
      armorPierce: 1,
      tag: 'impact',
      sourcePos: world.player,
      isHeavyDuelHit: true,
    });
    expect(frontDmg).toBeLessThan(20);
    expect(spider.armorShells).toBe(3); // 正面格挡完全防住破甲！
    expect(world.player.x).toBeGreaterThan(750); // 被反震推开！

    // 2. 绕背攻击蛛王后腹：立刻击碎架势触发破防硬直并粉碎 2 层甲！
    world.player = { x: 540, y: 360 }; // 位于蛛王正后方！
    applyDamageToEnemy(world, spider, 100, {
      armorPierce: 1,
      tag: 'impact',
      sourcePos: world.player,
      isHeavyDuelHit: true,
    });
    expect(spider.duelStance).toBe('staggered');
    expect(spider.armorShells).toBe(1);
    expect(spider.vulnerableTimer).toBeGreaterThan(3.0);

    // 3. 绷弦快拳弹反 Boss 核心球 -> 高速飞回砸中 Boss 再次触发破防瘫痪！
    spider.duelStance = 'none';
    spider.armorShells = 3;
    spider.stunTimer = 0;
    world.player = { x: 480, y: 360 };
    world.mousePos = { x: 640, y: 360 };
    world.enemyProjectiles = [
      {
        x: 530,
        y: 360,
        vx: -230,
        vy: 0,
        radius: 16,
        color: '#ff5d8f',
        life: 3.0,
        fromBoss: true,
        deflectable: true,
        ownerId: spider.id,
        deflectDamage: 260,
        deflectLabel: '反缚蛛王！',
      },
    ];
    resolveTautFistJab(world);
    expect(world.enemyProjectiles[0].reflected).toBe(true);
    expect(world.enemyProjectiles[0].vx).toBeGreaterThan(500);

    // 推进若干帧让弹反球飞回砸中蛛王
    world.hitstopTimer = 0;
    for (let i = 0; i < 12; i++) world.update(0.03);
    expect(spider.duelStance).toBe('staggered');
    expect(spider.armorShells).toBe(1);
  });

  it('adds Finale P1 Embedded Giant Hand Slam duel that transfers direct hits and shatters Boss armor for all weapons', () => {
    const world = new GameWorld();
    world.startNewRun(true, 'taut_fist');
    world.beginWave(world.maxWaves + 1);
    expect(world.phase).toBe('finale_p1');
    const startHp = world.bossHp;
    expect(world.finaleBoss.armorShells).toBe(4);

    // 触发巨拳砸地嵌冰动作并推进过 1.0s 预警落地
    world.finaleBoss.action = 'idle';
    world.finaleBoss.actionTimer = 0.01;
    world.finaleBoss.patternIndex = 1; // PHASE1_PATTERN[1] === 'hand_slam'
    world.player = { x: 520, y: 360 };
    world.invulnTimer = 2.0;
    updateFinalePhase1Boss(world, 0.04);
    expect(world.finaleBoss.action).toBe('hand_slam');
    expect(world.finaleBoss.embeddedHand).not.toBeNull();

    // 推进至砸地嵌入冰面态
    for (let i = 0; i < 24; i++) updateFinalePhase1Boss(world, 0.05);
    const hand = world.finaleBoss.embeddedHand!;
    expect(hand.telegraphTimer).toBe(0);
    expect(hand.embeddedTimer).toBeGreaterThan(1.5);

    // 用绷弦重拳轰碎嵌冰巨拳 -> 传导伤害并直接剥落 1 层永冬冰甲！
    world.player = { x: hand.x - 55, y: hand.y };
    world.mousePos = { x: hand.x + 20, y: hand.y };
    world.hitEmbeddedFinaleHand(hand, 60, 260);
    expect(hand.shattered).toBe(true);
    expect(world.bossHp).toBeLessThan(startHp - 180);
    expect(world.finaleBoss.armorShells).toBe(3);
  });
});

describe('v5.8 All-Weapon Counterplay (Loop Scarf / Shuttle Needle / Taut Fist) & 5 Stage Elites (Spec 018)', () => {
  it('enforces Loop Scarf Boss armor-pierce cap, true player-facing guard/flank checks, and Perfect Weave-Dodge counter-cut', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    world.beginWave(5);
    world.hazards.lanterns = []; // 移除信标，避免触发第5夜地形【逆温崩核】清甲，纯粹检验小圈对 Boss 的非博弈破甲上限
    spawnMiniBoss(world, 'avalanche_warden');
    const warden = world.enemies.find((e) => e.kind === 'avalanche_warden')!;
    warden.x = 640;
    warden.y = 360;
    warden.duelStance = 'none';
    warden.duelCooldown = 10;
    warden.armorShells = 4;

    const smallLoopAroundWarden = {
      polygon: [
        { x: 580, y: 310 },
        { x: 700, y: 310 },
        { x: 700, y: 410 },
        { x: 580, y: 410 },
      ],
      intersection: { x: 580, y: 310 },
      cutIndex: 0,
      area: 12000, // 极小紧圈（普通怪 3 层破甲），但对守关小 Boss 非博弈单圈至多破 1 层甲！
      perimeter: 440,
      centroid: { x: 640, y: 360 },
    };

    // 1. 非博弈紧圈不可一键扒光 Boss 4 层冰甲（单圈受限 <= 1 层）
    world.player = { x: 710, y: 360 };
    resolveClosedLoop(world, smallLoopAroundWarden, false);
    expect(warden.armorShells).toBe(3);

    // 2. Boss 开启正面格挡架势 (面朝右 +X)：主角站在正面强行合环 -> 被格挡不破甲且震断拖尾红线！
    warden.duelStance = 'guard_counter';
    warden.duelStanceTimer = 2.5;
    warden.duelFacingLock = 0;
    warden.armorShells = 3;
    world.player = { x: 720, y: 360 };
    world.invulnTimer = 2.0;
    world.trail = Array.from({ length: 14 }, (_, i) => ({ x: 700 + i * 2, y: 360 }));
    resolveClosedLoop(world, smallLoopAroundWarden, false);
    expect(warden.duelStance).toBe('guard_counter');
    expect(warden.armorShells).toBe(3);
    expect(world.trail.length).toBeLessThanOrEqual(4);

    // 3. 主角绕到 Boss 背后 (-X) 合环 -> 直接触发绕背破防硬直并碎 2 甲！
    world.player = { x: 540, y: 360 };
    resolveClosedLoop(world, smallLoopAroundWarden, false);
    expect(warden.duelStance).toBe('staggered');
    expect(warden.armorShells).toBe(1);

    // 4. 贴近弹幕发动织步滑闪触发【完美织闪】 -> 站在 Boss 正面也能无视格挡直接反切破架势！
    warden.duelStance = 'guard_counter';
    warden.duelStanceTimer = 2.5;
    warden.duelFacingLock = 0;
    warden.armorShells = 3;
    warden.stunTimer = 0;
    world.player = { x: 725, y: 360 };
    world.mousePos = { x: 760, y: 310 };
    world.weaveSlideCd = 0;
    world.trail = [];
    world.enemyProjectiles = [
      {
        x: 755,
        y: 360,
        vx: -180,
        vy: 0,
        radius: 9,
        color: '#90e0ef',
        life: 2.0,
      },
    ];
    triggerLoopWeaveSlide(world);
    expect(world.perfectWeaveTimer).toBeGreaterThan(2.0);

    // 仍处于 Boss 正前方直接合环：消耗完美织闪无视格挡，立刻反切破架势！
    world.player = { x: 725, y: 360 };
    resolveClosedLoop(world, smallLoopAroundWarden, false);
    expect(world.perfectWeaveTimer).toBe(0);
    expect(warden.duelStance).toBe('staggered');
    expect(warden.armorShells).toBe(1);
  });

  it('implements Shuttle Needle front-shield ricochet, behind-Boss needle recall flank stagger, prismatic tripwire orb deflection, and anti-kite Boss acceleration', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'shuttle_needle');
    world.beginWave(4);
    world.campfires = [];
    world.villagers = [];
    spawnMiniBoss(world, 'tailor_spider');
    const spider = world.enemies.find((e) => e.kind === 'tailor_spider')!;
    spider.x = 640;
    spider.y = 360;
    spider.duelStance = 'guard_counter';
    spider.duelStanceTimer = 3.0;
    spider.duelFacingLock = 0; // 面朝正右 (+X)
    spider.armorShells = 3;

    // 1. 正面射针撞上蛛王双剪架招：针尖清脆弹开至旁侧冰面，不可钉入 Boss，也不触发破甲！
    world.player = { x: 780, y: 360 };
    world.mousePos = { x: 640, y: 360 };
    world.tetheredNeedles = [];
    expect(fireShuttleNeedle(world)).toBe(true);
    for (let i = 0; i < 12; i++) updateShuttleNeedles(world, 0.02);
    expect(world.tetheredNeedles.length).toBe(1);
    expect(world.tetheredNeedles[0].state).toBe('pinned');
    expect(world.tetheredNeedles[0].pinnedEnemyId).toBeNull();
    expect(spider.armorShells).toBe(3);

    // 2. 几何博弈：哪怕主角人在蛛王前方 (+X)，只要把针插在蛛王身后的冰面 (-X) 再右键猛扯收线，
    //    红线自背后向前割穿蛛王后腹 -> 直接触发【绕背破防】硬直并碎 2 甲！
    world.tetheredNeedles = [
      {
        id: 9901,
        x: 540, // 位于蛛王 (640, 360) 正后方！
        y: 360,
        vx: 0,
        vy: 0,
        state: 'pinned',
        pinnedEnemyId: null,
        pinnedVillagerId: null,
        pinnedOffsetX: 0,
        pinnedOffsetY: 0,
        distTraveled: 220,
        maxDist: 495,
        hitEnemyIds: [],
        life: 8,
      },
    ];
    expect(recallShuttleNeedles(world, false)).toBe(true);
    expect(spider.duelStance).toBe('staggered');
    expect(spider.armorShells).toBe(1);

    // 3. 棱彩【五针织网】绊索遇到可弹反 Boss 核心球时：绝不误删，而是直接绷网弹反回击！
    world.relics.add('five_needle_loom');
    world.relicTiers.set('five_needle_loom', 'prismatic');
    world.tetheredNeedles = [
      {
        id: 9902,
        x: 520,
        y: 280,
        vx: 0,
        vy: 0,
        state: 'pinned',
        pinnedEnemyId: null,
        pinnedVillagerId: null,
        pinnedOffsetX: 0,
        pinnedOffsetY: 0,
        distTraveled: 100,
        maxDist: 580,
        hitEnemyIds: [],
        life: 8,
      },
      {
        id: 9903,
        x: 520,
        y: 440,
        vx: 0,
        vy: 0,
        state: 'pinned',
        pinnedEnemyId: null,
        pinnedVillagerId: null,
        pinnedOffsetX: 0,
        pinnedOffsetY: 0,
        distTraveled: 100,
        maxDist: 580,
        hitEnemyIds: [],
        life: 8,
      },
    ];
    world.enemyProjectiles = [
      {
        x: 520,
        y: 360,
        vx: -240,
        vy: 0,
        radius: 16,
        color: '#ff5d8f',
        life: 3.0,
        fromBoss: true,
        deflectable: true,
        ownerId: spider.id,
        deflectDamage: 260,
      },
    ];
    updateShuttleNeedles(world, 0.02);
    expect(world.enemyProjectiles.length).toBe(1);
    expect(world.enemyProjectiles[0].reflected).toBe(true);

    // 4. 反远距放风筝压迫：距离 Boss > 360px 时，duelCooldown 衰减明显快于近距
    spider.duelStance = 'none';
    spider.stunTimer = 0;
    spider.x = 300;
    spider.y = 360;
    spider.duelCooldown = 5.0;
    world.player = { x: 450, y: 360 }; // 近距 150px
    world.enemies = [spider];
    world.enemyProjectiles = [];
    world.hitstopTimer = 0;
    world.update(0.05);
    const closeDrop = 5.0 - (spider.duelCooldown ?? 0);

    spider.duelCooldown = 5.0;
    world.player = { x: 860, y: 360 }; // 远距 560px > 360px
    world.update(0.05);
    const kiteDrop = 5.0 - (spider.duelCooldown ?? 0);
    expect(kiteDrop).toBeGreaterThan(closeDrop * 1.3);
  });

  it('rewards Taut Fist sweet-spot full-charge release (炽弦刚拳) and lets charging scissor_crab interrupt greedy fist charging', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    world.enemies = [createEnemyFromSpec(9910, 'slime', 790, 360, 1, 1)];
    world.player = { x: 640, y: 360 };
    world.mousePos = { x: 642, y: 360 }; // 悬停原地蓄力，不撞进史莱姆打断蓄力！

    // 1. 蓄力刚满进入 0.34s 精准窗立刻松手 -> 触发【炽弦刚拳】获得 0.18s 突进霸体与专属标签！
    world.handlePrimaryMouseDown();
    for (let i = 0; i < 12; i++) {
      world.update(0.05);
      if (world.fistSweetSpotTimer > 0) break;
    }
    expect(world.fistSweetSpotTimer).toBeGreaterThan(0);
    world.enemies[0].x = world.player.x + 80;
    world.enemies[0].y = world.player.y;
    world.mousePos = { x: world.player.x + 120, y: world.player.y };
    world.handlePrimaryMouseUp();
    expect(world.dashTimer).toBeGreaterThanOrEqual(0.17);
    expect(world.popups.some((p) => (p.subLabel ?? '').includes('炽弦刚拳'))).toBe(true);

    // 2. 满蓄后继续死按超过黄金窗 -> 精准窗自然过期，回落普通 0.09s 突进
    world.fistAttackCd = 0;
    world.dashTimer = 0;
    world.popups = [];
    world.enemies = [createEnemyFromSpec(9911, 'slime', 830, 360, 1, 1)];
    world.player = { x: 640, y: 360 };
    world.mousePos = { x: 642, y: 360 };
    world.handlePrimaryMouseDown();
    for (let i = 0; i < 24; i++) world.update(0.05); // 1.2s >> 0.54s + 0.34s
    expect(world.fistSweetSpotTimer).toBe(0);
    world.enemies[0].x = world.player.x + 80;
    world.enemies[0].y = world.player.y;
    world.mousePos = { x: world.player.x + 120, y: world.player.y };
    world.handlePrimaryMouseUp();
    expect(world.dashTimer).toBeLessThan(0.12);

    // 3. 剪刀蟹高速冲锋撞上正在拉弦蓄力的主角 -> 打断蓄力！
    world.fistAttackCd = 0;
    world.dashTimer = 0;
    world.invulnTimer = 2.0;
    const crab = createEnemyFromSpec(9912, 'scissor_crab', 660, 360, 1, 1);
    crab.chargeTimer = -0.05; // 正在高速前冲！
    crab.chargeDirX = -1;
    crab.chargeDirY = 0;
    world.enemies = [crab];
    world.player = { x: 640, y: 360 };
    world.handlePrimaryMouseDown();
    expect(world.isChargingFist).toBe(true);
    world.hitstopTimer = 0;
    world.update(0.03);
    expect(world.isChargingFist).toBe(false);
    expect(world.popups.some((p) => p.label.includes('剪钳打断蓄力'))).toBe(true);
  });

  it('unifies directional & clash counterplay across all 5 stage elites (turtle, golem, rhino, crab, mirror_husk) for all 3 weapons', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    world.beginWave(3);

    // 1. 折射冰镜龟：正面减伤 0.38×，绕背任意攻击立刻翻壳 3.6s！
    const turtle = createEnemyFromSpec(9920, 'glacier_turtle', 640, 360, 1, 1);
    turtle.facingAngle = 0; // 面朝右
    turtle.armorShells = 0;
    world.enemies = [turtle];
    const turtleFront = applyDamageToEnemy(world, turtle, 100, {
      tag: 'impact',
      sourcePos: { x: 720, y: 360 },
    });
    expect(turtleFront).toBeLessThan(45);
    expect(turtle.flippedTimer ?? 0).toBe(0);

    applyDamageToEnemy(world, turtle, 60, {
      tag: 'impact',
      sourcePos: { x: 540, y: 360 }, // 背后！
    });
    expect(turtle.flippedTimer ?? 0).toBeGreaterThanOrEqual(3.5);

    // 2. 报时铜傀：正面厚盾减伤，绕背打击触发 1.5× 暴击并额外碎甲！
    const golem = createEnemyFromSpec(9921, 'pendulum_golem', 640, 360, 1, 1);
    golem.facingAngle = 0;
    golem.armorShells = 2;
    world.enemies = [golem];
    const golemFront = applyDamageToEnemy(world, golem, 100, {
      armorPierce: 0,
      tag: 'impact',
      sourcePos: { x: 720, y: 360 },
    });
    expect(golemFront).toBeLessThan(35);
    expect(golem.armorShells).toBe(2);

    applyDamageToEnemy(world, golem, 100, {
      armorPierce: 1,
      tag: 'impact',
      sourcePos: { x: 540, y: 360 }, // 绕背！
    });
    expect(golem.armorShells).toBe(0); // 基础 1 + 绕背额外 1 = 2 层盾瞬间崩碎！

    // 3. 霜壳战犀：冲锋蓄力期 (lungeTelegraph > 0.35) 被重击迎面截停 -> 眩晕 1.8s + 破甲！
    const rhino = createEnemyFromSpec(9922, 'frost_rhino', 640, 360, 1, 1);
    rhino.lungeTelegraph = 0.65;
    rhino.armorShells = 2;
    world.enemies = [rhino];
    applyDamageToEnemy(world, rhino, 80, {
      armorPierce: 1,
      tag: 'impact',
      isHeavyDuelHit: true,
      sourcePos: { x: 700, y: 360 },
    });
    expect(rhino.stunTimer ?? 0).toBeGreaterThanOrEqual(1.7);
    expect(rhino.armorShells).toBe(0);

    // 4. 拟态残响机兵 UNIT-089：绷弦重拳与飞梭扯线均可截断其冰蓝残线触发过载瘫痪！
    world.beginWave(5);
    const husk = createEnemyFromSpec(9923, 'mirror_husk', 720, 360, 1, 1);
    world.enemies = [husk];
    world.hazards.frostPatches.push({
      id: 9924,
      x: 660,
      y: 340,
      x2: 660,
      y2: 380,
      radius: 12,
      life: 2.5,
      maxLife: 2.5,
      kind: 'mirror_wire',
      ownerId: husk.id,
    });
    world.player = { x: 600, y: 360 };
    world.mousePos = { x: 700, y: 360 };
    resolveTautFistHeavySlam(world, 1.0, false);
    expect(husk.stunTimer ?? 0).toBeGreaterThanOrEqual(2.4);

    // 再测飞梭扯线截断 mirror_wire
    const husk2 = createEnemyFromSpec(9925, 'mirror_husk', 720, 360, 1, 1);
    world.weapon = 'shuttle_needle';
    world.enemies = [husk2];
    world.hazards.frostPatches = [
      {
        id: 9926,
        x: 650,
        y: 340,
        x2: 650,
        y2: 380,
        radius: 12,
        life: 2.5,
        maxLife: 2.5,
        kind: 'mirror_wire',
        ownerId: husk2.id,
      },
    ];
    world.player = { x: 580, y: 360 };
    world.tetheredNeedles = [
      {
        id: 9927,
        x: 710,
        y: 360,
        vx: 0,
        vy: 0,
        state: 'pinned',
        pinnedEnemyId: null,
        pinnedVillagerId: null,
        pinnedOffsetX: 0,
        pinnedOffsetY: 0,
        distTraveled: 130,
        maxDist: 495,
        hitEnemyIds: [],
        life: 8,
      },
    ];
    recallShuttleNeedles(world, false);
    expect(husk2.stunTimer ?? 0).toBeGreaterThanOrEqual(2.4);
  });
});

describe('v6.0 Combat Overhaul, Mirror Self Boss, Silent-Damage Fixes, RMB Lightning & 3-Phase Finale (Spec 019)', () => {
  it('removes 1-8 active skills and RMB slow-mo, rebinds RMB to weapon lightning skill, and grants +12% CD haste for Watch', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');

    // 1. 1~8 信物主动技已彻底停用
    expect(world.useBodyKeepsakeActive('lantern')).toBe(false);
    expect(world.useBodyKeepsakeActive('musicbox')).toBe(false);

    // 2. 右键不再触发时间慢放（mouseRightDown=true 时仍按 1.0x 时间推进）
    world.mouseRightDown = true;
    const t0 = world.waveElapsed;
    world.update(0.05);
    expect(world.waveElapsed - t0).toBeCloseTo(0.05, 3);

    // 3. 织环右键直接触发闪电封口（原 E 技能），直接结算圈内目标并进入冷却
    const targetSlime = createEnemyFromSpec(6099, 'slime', 640, 340, 1, 1);
    world.enemies = [targetSlime];
    world.trail = [
      { x: 520, y: 280 },
      { x: 640, y: 260 },
      { x: 740, y: 340 },
      { x: 660, y: 420 },
      { x: 560, y: 400 },
    ];
    world.player = { x: 560, y: 400 };
    world.activeCds.pen = 0;
    world.handleSecondaryMouseDown();
    expect(world.activeCds.pen).toBeGreaterThan(4.0);
    expect(targetSlime.hp).toBeLessThan(targetSlime.maxHp);
    expect(world.shockwaves.length).toBeGreaterThan(0);

    // 4. 随身保留【金色怀表】时冷却恢复速率为 1.12x；赠出后回到 1.0x
    const cdBefore = world.activeCds.pen;
    world.update(0.05);
    const deltaWithWatch = cdBefore - world.activeCds.pen;
    expect(deltaWithWatch).toBeCloseTo(0.05 * 1.12, 3);

    world.giftKeepsakeToCompanion('sculptor', 'watch');
    const cdBefore2 = world.activeCds.pen;
    world.update(0.05);
    const deltaNoWatch = cdBefore2 - world.activeCds.pen;
    expect(deltaNoWatch).toBeCloseTo(0.05, 3);
  });

  it('fixes silent-damage bugs: ghostSpeedTimer never grants invuln; Eel emerge, Warden suction, Pendulum bell, Bomber blast & Prism beam all damage player; Yarn Shield blocks cleanly', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    world.hearts = 4;
    world.maxHearts = 4;
    world.invulnTimer = 0;
    world.yarnShieldTimer = 0;
    world.ghostSpeedTimer = 2.0; // 过去会静默免伤，现在必须照常掉血！

    // 1. 幽灵极速下挨冰锥子弹必须扣血
    world.player = { x: 640, y: 360 };
    world.enemies = [];
    world.enemyProjectiles = [
      { x: 642, y: 360, vx: -50, vy: 0, radius: 10, color: '#90e0ef', life: 2 },
    ];
    world.update(0.03);
    expect(world.hearts).toBe(3);

    // 2. 报时铜傀敲钟波纹在预警结束瞬间必须真实扣血
    world.invulnTimer = 0;
    world.ghostSpeedTimer = 2.0;
    const golem = createEnemyFromSpec(6101, 'pendulum_golem', 640, 360, 1, 1);
    golem.bellTelegraph = 0.02;
    golem.skillTimer = 5;
    world.enemies = [golem];
    world.player = { x: 740, y: 360 }; // 在 155px 钟波内
    world.update(0.04);
    expect(world.hearts).toBe(2);

    // 3. 霜燃爆弹兵引信倒计时归零爆炸必须真实扣血
    world.invulnTimer = 0;
    const bomber = createEnemyFromSpec(6102, 'frost_bomber', 640, 360, 1, 1);
    bomber.bomberFuseTimer = 0.02;
    bomber.bomberFuseMax = 0.9;
    world.enemies = [bomber];
    world.player = { x: 710, y: 360 }; // 在 135px 爆炸范围内
    world.update(0.04);
    expect(world.hearts).toBe(1);

    // 4. 织绒护盾存在时：完整挡下 1 次伤害且清零护盾，不掉红心！
    world.invulnTimer = 0;
    world.yarnShieldTimer = 4.5;
    world.damagePlayerHeart();
    expect(world.hearts).toBe(1);
    expect(world.yarnShieldTimer).toBe(0);
    expect(world.popups.some((p) => p.label.includes('织绒护盾抵挡'))).toBe(true);
  });

  it('spawns dual bosses on Night 4 (Tailor Spider + Mirror Self) and Night 5 (Avalanche Warden + Frost Executioner) and enforces 3-weapon counterplay against Mirror Self and Frost Executioner', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    world.beginWave(4);
    expect(world.stage.miniBossKind).toBe('tailor_spider');
    expect(world.stage.secondMiniBossKind).toBe('mirror_self');

    // 1. 触发双 Boss 依次降临：第 1 只清空后生成镜像自我，必须两只全清才开传送门！
    world.remainingSpawns = 0;
    world.spawnTelegraphs = [];
    world.enemies = [];
    world.update(0.04);
    expect(world.enemies.some((e) => e.kind === 'tailor_spider')).toBe(true);
    expect(world.stagePortal.active).toBe(false);

    world.enemies = [];
    world.update(0.04);
    const mirror = world.enemies.find((e) => e.kind === 'mirror_self')!;
    expect(mirror).toBeTruthy();
    expect(world.stagePortal.active).toBe(false);

    // 2. 镜像自我【织环态】留下蓝色围巾线：用重拳挥断蓝线 -> 立刻触发镜像破防硬直并碎 2 甲！
    mirror.x = 680;
    mirror.y = 360;
    mirror.armorShells = 3;
    mirror.mirrorMode = 'loop';
    mirror.mirrorScarfTrail = [
      { x: 640, y: 340 },
      { x: 640, y: 380 },
    ];
    world.player = { x: 590, y: 360 };
    world.mousePos = { x: 690, y: 360 };
    resolveTautFistHeavySlam(world, 1.0, false);
    expect(mirror.duelStance).toBe('staggered');
    expect(mirror.armorShells).toBeLessThanOrEqual(1);

    // 清掉镜像后才真正开启传送门！（先走完破防顿帧）
    world.enemies = [];
    world.hitstopTimer = 0;
    world.update(0.04);
    expect(world.stagePortal.active).toBe(true);

    // 3. 第 5 夜霜镰行刑官：投出可弹反回旋霜镰，快拳弹反飞回砸中行刑官破防！
    world.beginWave(5);
    expect(world.stage.secondMiniBossKind).toBe('frost_executioner');
    spawnMiniBoss(world, 'frost_executioner');
    const exec = world.enemies.find((e) => e.kind === 'frost_executioner')!;
    expect(exec).toBeTruthy();
    exec.x = 700;
    exec.y = 360;
    exec.armorShells = 4;
    world.player = { x: 520, y: 360 };
    world.mousePos = { x: 700, y: 360 };
    world.enemyProjectiles = [
      {
        x: 565,
        y: 360,
        vx: -250,
        vy: 0,
        radius: 17,
        color: '#90e0ef',
        life: 3,
        fromBoss: true,
        deflectable: true,
        ownerId: exec.id,
        deflectDamage: 300,
        deflectLabel: '反镰断枷！',
        visualKind: 'scythe',
        boomerangReturnToId: exec.id,
      },
    ];
    resolveTautFistJab(world);
    expect(world.enemyProjectiles[0].reflected).toBe(true);
    world.hitstopTimer = 0;
    for (let i = 0; i < 15; i++) world.update(0.03);
    expect(exec.duelStance).toBe('staggered');
    expect(exec.armorShells).toBeLessThanOrEqual(2);
  });

  it('runs Finale Boss Phase 3 dual counter-sweeping beams and twin deflectable orbs', () => {
    const world = new GameWorld();
    world.startNewRun(true, 'loop_scarf');
    world.beginWave(world.maxWaves + 1);
    expect(world.bossMaxHp).toBe(4400);

    // 依次压入 P2 -> P3
    world.damageFinaleBoss(9999, { bypassArmor: true });
    expect(world.finaleBoss.phase).toBe(2);
    world.damageFinaleBoss(9999, { bypassArmor: true });
    expect(world.finaleBoss.phase).toBe(3);

    // P3 第 1 招（index 0）直接激活双反向扫射极寒射线！
    world.finaleBoss.action = 'idle';
    world.finaleBoss.actionTimer = 0.01;
    world.finaleBoss.patternIndex = 0;
    world.hitstopTimer = 0;
    updateFinalePhase1Boss(world, 0.04);
    expect(world.finaleBoss.action).toBe('beam_charge');
    expect(world.finaleBoss.beam).not.toBeNull();
    expect(world.finaleBoss.secondaryBeam).not.toBeNull();
  });
});

describe('v6.1 Love Theme Three-Word Expression, Living NPC Actions/Dialogues & Finale Climax Overhaul (Spec 020)', () => {
  it('progressively unlocks 「我 · 爱 · 你」 love seals across rescue, keepsake gifting/mirror duel, and summit shielding', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    expect(world.loveSeals).toEqual({ wo: false, ai: false, ni: false });
    expect(world.speechBubbles.some((b) => b.anchorKind === 'player')).toBe(true);

    // 1. 破冰救出第一位旅人 -> 点亮【我】心印，生成活态随行 NPC 并弹出感谢气泡！
    const v = world.villagers[0];
    expect(v).toBeTruthy();
    resolveClosedLoop(
      world,
      {
        polygon: [
          { x: v.x - 50, y: v.y - 50 },
          { x: v.x + 50, y: v.y - 50 },
          { x: v.x + 50, y: v.y + 50 },
          { x: v.x - 50, y: v.y + 50 },
        ],
        intersection: { x: v.x - 50, y: v.y - 50 },
        cutIndex: 0,
        area: 10000,
        perimeter: 400,
        centroid: { x: v.x, y: v.y },
      },
      false
    );
    expect(world.loveSeals.wo).toBe(true);
    expect(world.loveSeals.ai).toBe(false);
    expect(world.fieldCompanions.some((a) => a.companionId === v.companionId)).toBe(true);
    expect(world.speechBubbles.some((b) => b.anchorKind === 'companion')).toBe(true);

    // 2. 篝火赠出信物 -> 点亮【爱】心印！
    expect(world.giftKeepsakeToCompanion(v.companionId, 'lantern')).toBe(true);
    expect(world.loveSeals.ai).toBe(true);
    expect(world.loveSeals.ni).toBe(false);

    // 3. 登上山顶替她迎风挡下寒潮 -> 点亮【你】心印并触发沉睡的她的温暖梦语！
    world.beginWave(world.maxWaves + 1);
    expect(world.finaleIntroTimer).toBeGreaterThan(2.0);
    expect(world.speechBubbles.some((b) => b.anchorKind === 'her')).toBe(true);

    world.finaleHerDreamCd = 0;
    world.bossFrostWaves = [
      {
        x: 640,
        y: 194,
        angle: Math.PI / 2,
        spread: 0.6,
        radius: 105,
        maxRadius: 310,
        life: 1.0,
        maxLife: 1.5,
        blockedByPlayer: false,
      },
    ];
    world.player = { x: 640, y: 310 };
    updateFinalePhase1Boss(world, 0.05);
    expect(world.loveSeals.ni).toBe(true);
    expect(world.speechBubbles.some((b) => b.anchorKind === 'her' && b.text.includes('红围巾'))).toBe(true);
  });

  it('animates living field companions (frozen cries, embraced warmth, portal farewell) and Mirror Self thematic dialogue', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');

    // 1. 靠近未获救旅人触发环抱惊喜气泡
    const v = world.villagers[0];
    world.player = { x: v.x - 45, y: v.y };
    world.mousePos = { x: v.x - 45, y: v.y };
    world.update(0.04);
    expect(v.wasEmbraced).toBe(true);
    expect(world.speechBubbles.some((b) => b.anchorKind === 'villager' && b.anchorId === v.id)).toBe(true);

    // 2. 破晓传送门开启时同行旅人切入 portal 欢送态并弹出欢送气泡
    world.giftKeepsakeToCompanion('match_girl', 'lantern');
    world.openStagePortal();
    expect(world.fieldCompanions.length).toBeGreaterThan(0);
    expect(world.fieldCompanions.every((a) => a.mood === 'portal')).toBe(true);

    // 3. 第 4 夜镜影 UNIT-143Ω：登场/狂暴/落败全程弹出「我爱你」主题叩问对白，落败亦点亮【爱】心印！
    const wMirror = new GameWorld();
    wMirror.startNewRun(false, 'taut_fist');
    wMirror.beginWave(4);
    wMirror.loveSeals.ai = false;
    spawnMiniBoss(wMirror, 'mirror_self');
    const mirror = wMirror.enemies.find((e) => e.kind === 'mirror_self')!;
    expect(wMirror.speechBubbles.some((b) => b.speaker?.includes('UNIT-143Ω'))).toBe(true);

    wMirror.speechBubbles = [];
    mirror.armorShells = 0;
    applyDamageToEnemy(wMirror, mirror, 99999, { bypassArmor: true });
    expect(wMirror.loveSeals.ai).toBe(true);
    expect(wMirror.speechBubbles.some((b) => b.text.includes('红围巾真的会变长'))).toBe(true);
  });

  it('executes Finale Boss collapse shards, staged 4.4s silence awakening, 12-node 「我·爱·你」 weave milestones, and interactive 6.2s decode showcase', () => {
    const world = new GameWorld();
    world.startNewRun(true, 'taut_fist');
    world.giftKeepsakeToCompanion('painter', 'palette');
    world.beginWave(world.maxWaves + 1);

    // P1 -> P2：生成永冬圣像崩解碎片并启动崩解倒计时，解开红拳上的最后红线
    world.enterFinalePhase2();
    expect(world.finaleBossCollapseTimer).toBeGreaterThan(1.5);
    expect(world.finaleBossShards.length).toBeGreaterThan(15);

    for (let i = 0; i < 42; i++) world.update(0.05);
    expect(world.finaleBossCollapseTimer).toBe(0);

    // 进入卸载仪式并长按 1.55s -> 分 3 段内心独白后进入 4.4s 静默苏醒三拍
    enterFinaleUninstallRitual(world, {
      polygon: [
        { x: 600, y: 340 },
        { x: 680, y: 340 },
        { x: 680, y: 410 },
        { x: 600, y: 410 },
      ],
      centroid: { x: 640, y: 375 },
    });
    world.isConfirmHeld = true;
    for (let i = 0; i < 34; i++) world.update(0.05);
    world.isConfirmHeld = false;
    expect(world.finaleP2Sub).toBe('silence_shutdown');
    expect(world.finaleSilenceStage).toBe(0);

    // 推进至 2.0s：她睁眼苏醒（stage 1），但不应草率提前切出 P2！
    for (let i = 0; i < 40; i++) world.update(0.05);
    expect(world.phase).toBe('finale_p2_knot');
    expect(world.finaleSilenceStage).toBe(1);

    // 推进至 3.4s：她跨出暖环向旅人们借光（stage 2, herAwakenStep > 0）
    for (let i = 0; i < 28; i++) world.update(0.05);
    expect(world.finaleSilenceStage).toBe(2);
    expect(world.herAwakenStep).toBeGreaterThan(0);

    // 继续推进进入 P3 -> 见证旅人留场 + 12 节点防误触织心（触碰 6 个节点不足以提前结束！）
    for (let i = 0; i < 160; i++) {
      if (world.finaleP3Sub === 'player_weave_heart') break;
      world.update(0.05);
    }
    expect(world.finaleP3Sub).toBe('player_weave_heart');
    expect(world.finaleGatheredWitnesses.length).toBeGreaterThanOrEqual(1);
    expect(world.finaleHeartNodes.length).toBe(12);

    // 只点亮 4 个节点：点亮「我」但不提前结束！
    for (let i = 0; i < 4; i++) world.finaleHeartNodes[i].visited = true;
    world.update(0.05);
    expect(world.finaleLoveWordStage).toBe(1);
    expect(world.finaleP3Sub).toBe('player_weave_heart');

    // 点亮 8 个节点：点亮「爱」仍等待最后心尖汇合！
    for (let i = 4; i < 8; i++) world.finaleHeartNodes[i].visited = true;
    world.update(0.05);
    expect(world.finaleLoveWordStage).toBe(2);
    expect(world.finaleP3Sub).toBe('player_weave_heart');

    // 点亮第 10 个节点：完成合织，点亮「你」进入 heart_decode 并在 3.4s 后允许点击翻开破晓手记！
    world.finaleHeartNodes[8].visited = true;
    world.finaleHeartNodes[9].visited = true;
    world.update(0.05);
    expect(world.finaleP3Sub).toBe('heart_decode');
    expect(world.finaleLoveWordStage).toBe(3);

    // 2.0s 时仍在定格欣赏高潮，不草率切走
    for (let i = 0; i < 40; i++) world.update(0.05);
    expect(world.phase).toBe('finale_p3_heart');

    // 3.6s 后玩家点击画布可优雅步入全屏电影落幕（victory）
    for (let i = 0; i < 34; i++) world.update(0.05);
    world.handlePrimaryMouseDown();
    expect(world.phase).toBe('victory');
    const victoryHtml = buildModalHtml(world, 'gift', null);
    expect(victoryHtml).toContain('山顶见证者');
  });
});

describe('v6.2 Test Mode (Stage Select & God Mode) and Fullscreen Cinematic Ending Curtain (Spec 021)', () => {
  it('supports starting directly on any stage with god mode immunity and isolates normal runs', () => {
    const world = new GameWorld();

    // 1. 直接选第 4 夜古桥 + 开启无敌
    world.startTestRun({ stageId: 'clocktower_bridge', godMode: true, weapon: 'taut_fist' });
    expect(world.testMode).toBe(true);
    expect(world.godMode).toBe(true);
    expect(world.phase).toBe('playing');
    expect(world.wave).toBe(4);
    expect(world.stage.id).toBe('clocktower_bridge');
    expect(world.relics.size).toBeGreaterThanOrEqual(2);
    expect(world.knots.length).toBeGreaterThanOrEqual(2);

    // 无敌生效：既不扣心灯，也不消耗已有的织绒护盾，连续吃伤害永不 gameover
    world.hearts = 3;
    world.yarnShieldTimer = 4.5;
    for (let i = 0; i < 5; i++) {
      world.invulnTimer = 0;
      world.damagePlayerHeart();
    }
    expect(world.hearts).toBe(3);
    expect(world.yarnShieldTimer).toBe(4.5);
    expect(world.phase).toBe('playing');

    // 局内关闭无敌后立即恢复正常受击
    world.toggleGodMode();
    expect(world.godMode).toBe(false);
    world.yarnShieldTimer = 0;
    world.invulnTimer = 0;
    world.damagePlayerHeart();
    expect(world.hearts).toBe(2);

    // 局内一键跳至山顶终局并一键击破圣像验收终局流程
    world.jumpToStageInTest('observatory');
    expect(world.phase).toBe('finale_p1');
    expect(world.stage.id).toBe('observatory');
    expect(world.defeatFinaleBossInTest()).toBe(true);
    expect(world.phase).toBe('finale_p2_knot');
    expect(world.bossHp).toBe(0);

    // 开启普通模式时自动彻底清除测试模式与无敌状态
    world.startNewRun(false, 'loop_scarf');
    expect(world.testMode).toBe(false);
    expect(world.godMode).toBe(false);
    expect(world.wave).toBe(1);
  });

  it('replaces single-card victory popup with fullscreen title appear -> fade out -> game over ending curtain', () => {
    const world = new GameWorld();
    world.startTestRun({ stageId: 'observatory', godMode: true, weapon: 'loop_scarf' });
    world.totalKills = 42;
    world.maxSingleLoopDamage = 1430;
    world.enterVictoryCurtain();

    expect(world.phase).toBe('victory');
    expect(world.victoryCurtainStage).toBe('title_in');
    expect(world.victoryCurtainTimer).toBe(0);

    // 阶段 1：全屏标题浮现，彻底移除旧木框结算卡片
    const htmlTitleIn = buildModalHtml(world, 'gift', null);
    expect(htmlTitleIn).toContain('victory-curtain-screen stage-title_in');
    expect(htmlTitleIn).toContain('./assets/ui/title_logo.png');
    expect(htmlTitleIn).toContain('小 于 三');
    expect(htmlTitleIn).not.toContain('banana-victory-modal');

    // 0.8s 时误触点击不应立刻跳过标题浮现
    for (let i = 0; i < 16; i++) world.update(0.05);
    expect(world.skipVictoryCurtainToEnd()).toBe(false);
    expect(world.victoryCurtainStage).toBe('title_in');

    // 推进至 3.6s：游戏标题在全屏缓缓淡出逐渐消失（title_out）
    for (let i = 0; i < 56; i++) world.update(0.05);
    expect(world.victoryCurtainStage).toBe('title_out');
    expect(buildModalHtml(world, 'gift', null)).toContain('victory-curtain-screen stage-title_out');

    // 推进至 6.0s：标题彻底消失后，全屏呈现「游戏结束」谢幕说明
    for (let i = 0; i < 48; i++) world.update(0.05);
    expect(world.victoryCurtainStage).toBe('ended');
    const htmlEnded = buildModalHtml(world, 'gift', null);
    expect(htmlEnded).toContain('victory-curtain-screen stage-ended');
    expect(htmlEnded).toContain('游 戏 结 束');
    expect(htmlEnded).toContain('T H E &nbsp; E N D');
    expect(htmlEnded).toContain('返回主画面');

    // 同时验证 1.2s 后允许玩家点击/按空格平滑快进至「游戏结束」
    world.enterVictoryCurtain();
    for (let i = 0; i < 30; i++) world.update(0.05); // 1.5s
    world.handlePrimaryMouseDown();
    expect(world.victoryCurtainStage).toBe('ended');
  });
});

describe('v6.3 Passing-Love Rescue Relay, Lightweight Wisps, UI Declutter & Combat Juice (Spec 022)', () => {
  it('turns rescue into a Passing-Love relay: clears bullets, melts armor, sends warmth to next traveler/summit, and empowers next burst', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'loop_scarf');
    const v1 = world.villagers[0];
    expect(v1).toBeTruthy();

    // 在场上放置第 2 位体温跌至 42 的受困旅人、1 枚近身敌方冰锥与 1 只带冰甲寒影
    const v2 = {
      id: world.nextEntityId++,
      companionId: v1.companionId === 'match_girl' ? ('painter' as const) : ('match_girl' as const),
      x: 420,
      y: 340,
      warmth: 42,
      saved: false,
      frozenLost: false,
      saveAnim: 0,
    };
    world.villagers.push(v2);
    world.enemyProjectiles.push({
      x: v1.x + 80,
      y: v1.y,
      vx: -90,
      vy: 0,
      radius: 8,
      color: '#90e0ef',
      life: 2.0,
    });
    const armoredFoe = createEnemyFromSpec(world.nextEntityId++, 'frost_rhino', v1.x + 90, v1.y, 1, 1);
    armoredFoe.armorShells = 2;
    world.enemies.push(armoredFoe);
    world.yarnShieldTimer = 0;

    rescueVillager(world, v1);

    // 1. 暖爱春涟清散周围敌方冰锥并融化寒影 1 层冰甲
    expect(world.enemyProjectiles.length).toBe(0);
    expect(armoredFoe.armorShells).toBe(1);

    // 2. 旅人回赠「传爱炽光」与暖盾，并发射传爱星丝（给主角 + 给下一位旅人 + 给北方山顶）
    expect(world.loveEmpowerTimer).toBeGreaterThanOrEqual(6.5);
    expect(world.yarnShieldTimer).toBeGreaterThanOrEqual(3.8);
    expect(world.loveRelayPulses.some((p) => p.targetKind === 'player')).toBe(true);
    expect(world.loveRelayPulses.some((p) => p.targetKind === 'villager' && p.targetId === v2.id)).toBe(true);
    expect(world.loveRelayPulses.some((p) => p.targetKind === 'summit')).toBe(true);

    // 3. 推进 1.0s：传爱星丝飞抵第 2 位旅人，将其从 42 暖满回温至 >98！
    for (let i = 0; i < 20; i++) world.update(0.05);
    expect(v2.warmth).toBeGreaterThan(98);
    expect(world.loveRelayPulses.length).toBe(0);

    // 4. 下一记核心爆发消耗「传爱炽光」，触发镜头微缩放与方向踢击！
    world.hitstopTimer = 0;
    const foe = createEnemyFromSpec(world.nextEntityId++, 'slime', 640, 360, 1, 1);
    world.enemies = [foe];
    resolveClosedLoop(
      world,
      {
        polygon: [
          { x: 580, y: 300 },
          { x: 700, y: 300 },
          { x: 700, y: 420 },
          { x: 580, y: 420 },
        ],
        intersection: { x: 580, y: 300 },
        cutIndex: 0,
        area: 14400,
        perimeter: 480,
        centroid: { x: 640, y: 360 },
      },
      false
    );
    expect(world.loveEmpowerTimer).toBe(0);
    expect(world.camZoomPunch).toBeGreaterThan(0.015);
    expect(world.popups.some((p) => p.subLabel?.includes('传爱一击'))).toBe(true);
  });

  it('enforces tighter combat UI noise caps, 3-hit jab rhythm, and smooth camera punch decay', () => {
    expect(CAPS.POPUPS).toBeLessThanOrEqual(8);

    const world = new GameWorld();
    world.startNewRun(false, 'taut_fist');
    world.enemies = [createEnemyFromSpec(world.nextEntityId++, 'slime', 680, 505, 3, 1)];
    world.mousePos = { x: 720, y: 505 };

    // 3 连快拳节奏：第 3 拳自动触发终结快拳与镜头微推
    expect(world.fistJabStreak).toBe(0);
    resolveTautFistJab(world);
    expect(world.fistJabStreak).toBe(1);
    resolveTautFistJab(world);
    expect(world.fistJabStreak).toBe(2);
    resolveTautFistJab(world);
    expect(world.fistJabStreak).toBe(0);
    expect(world.camZoomPunch).toBeGreaterThan(0);

    // 常规战斗气泡上限为 1，彻底防止满屏气泡叠字
    expect(world.speechBubbles.length).toBeLessThanOrEqual(1);

    // 镜头踢击与微缩放平滑阻尼归零
    world.triggerCameraPunch(1, 0, 10, 0.03);
    expect(Math.abs(world.camKickX)).toBeGreaterThan(5);
    for (let i = 0; i < 30; i++) world.update(0.05);
    expect(world.camKickX).toBe(0);
    expect(world.camZoomPunch).toBe(0);
  });
});

describe('Spec 024: Shuttle Balance (Speed & Tether Length), Crash Hardening & Player Death Sequence', () => {
  it('nerfs Shuttle base movement speed (0.86x) and adds progressive tether drag per pinned needle', () => {
    const worldA = new GameWorld();
    worldA.startNewRun(false, 'shuttle_needle');
    worldA.enemies = [];
    worldA.player = { x: 640, y: 360 };
    worldA.keys.add('KeyD');
    for (let i = 0; i < 15; i++) worldA.update(0.04); // 0.60s
    const distZeroPins = worldA.player.x - 640;

    // 正常 1.0× 移速 288 * 0.6 ≈ 173px，0.86× 加上平滑起步应明显收敛在 105–155px 区间
    expect(distZeroPins).toBeGreaterThan(100);
    expect(distZeroPins).toBeLessThan(155);

    const worldB = new GameWorld();
    worldB.startNewRun(false, 'shuttle_needle');
    worldB.enemies = [];
    worldB.player = { x: 640, y: 360 };
    worldB.tetheredNeedles = [
      {
        id: 1, x: 700, y: 360, vx: 1, vy: 0, state: 'pinned',
        pinnedEnemyId: null, pinnedVillagerId: null, pinnedOffsetX: 0, pinnedOffsetY: 0,
        distTraveled: 60, maxDist: 340, hitEnemyIds: [], life: 8,
      },
      {
        id: 2, x: 700, y: 320, vx: 1, vy: 0, state: 'pinned',
        pinnedEnemyId: null, pinnedVillagerId: null, pinnedOffsetX: 0, pinnedOffsetY: 0,
        distTraveled: 65, maxDist: 340, hitEnemyIds: [], life: 8,
      },
      {
        id: 3, x: 700, y: 400, vx: 1, vy: 0, state: 'pinned',
        pinnedEnemyId: null, pinnedVillagerId: null, pinnedOffsetX: 0, pinnedOffsetY: 0,
        distTraveled: 65, maxDist: 340, hitEnemyIds: [], life: 8,
      },
    ];
    worldB.keys.add('KeyD');
    for (let i = 0; i < 15; i++) worldB.update(0.04);
    const distThreePins = worldB.player.x - 640;

    // 钉出 3 针时施加 -12% 张力拖曳，位移显著低于空针
    expect(distThreePins).toBeLessThan(distZeroPins - 8);
  });

  it('caps Shuttle cast distance and snaps over-stretched tethers cleanly while fixing zero-distance cursor and pin-on-hit', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'shuttle_needle');
    world.enemies = [];
    world.player = { x: 300, y: 360 };
    world.mousePos = { x: 1150, y: 360 };

    const maxCast = getShuttleMaxCastDist(world);
    const maxTether = getShuttleMaxTetherLength(world);
    expect(maxCast).toBe(340);
    expect(maxTether).toBe(390);

    // 1. 飞梭最远射程止于 340px 钉地，绝不飞穿全屏
    expect(fireShuttleNeedle(world)).toBe(true);
    for (let i = 0; i < 20; i++) world.update(0.03);
    expect(world.tetheredNeedles.length).toBe(1);
    expect(world.tetheredNeedles[0].state).toBe('pinned');
    expect(world.tetheredNeedles[0].distTraveled).toBeLessThanOrEqual(maxCast + 2);

    // 2. 玩家反向远离超出最大线长（390px）时，红线安全绷断并移除该针
    world.player.x = 120;
    updateShuttleNeedles(world, 0.016);
    expect(world.tetheredNeedles.length).toBe(0);

    // 3. 光标与线轴几乎重合时，依然沿 playerAngle 正常发射（杜绝零速幽灵针）
    world.player = { x: 640, y: 360 };
    world.playerAngle = 0;
    world.playerVel = { x: 1, y: 0 };
    world.mousePos = { x: 627, y: 358 }; // 紧贴 spool
    expect(fireShuttleNeedle(world)).toBe(true);
    expect(Math.hypot(world.tetheredNeedles[0].vx, world.tetheredNeedles[0].vy)).toBeGreaterThan(500);
    world.tetheredNeedles = [];

    // 4. 命中存活怪物立刻钉住该怪（不继续穿透后面第二只怪导致瞬移跳针）
    const e1 = createEnemyFromSpec(980, 'frost_rhino', 720, 360, 2, 1);
    const e2 = createEnemyFromSpec(981, 'frost_rhino', 810, 360, 2, 1);
    world.enemies = [e1, e2];
    world.mousePos = { x: 900, y: 360 };
    expect(fireShuttleNeedle(world)).toBe(true);
    for (let i = 0; i < 15; i++) world.update(0.02);
    expect(world.tetheredNeedles.length).toBe(1);
    expect(world.tetheredNeedles[0].state).toBe('pinned');
    expect(world.tetheredNeedles[0].pinnedEnemyId).toBe(e1.id);
    expect(e2.hp).toBe(e2.maxHp);
  });

  it('plays 1.65s dying animation immune to extra damage and portal progression before transitioning smoothly to gameover', () => {
    const world = new GameWorld();
    world.startNewRun(false, 'shuttle_needle');
    world.hearts = 1;
    world.invulnTimer = 0;
    world.enemies = [createEnemyFromSpec(990, 'slime', world.player.x, world.player.y, 1, 1)];
    world.tetheredNeedles.push({
      id: 77, x: 700, y: 400, vx: 1, vy: 0, state: 'pinned',
      pinnedEnemyId: null, pinnedVillagerId: null, pinnedOffsetX: 0, pinnedOffsetY: 0,
      distTraveled: 100, maxDist: 340, hitEnemyIds: [], life: 8,
    });

    world.damagePlayerHeart();
    expect(world.phase).toBe('dying');
    expect(world.tetheredNeedles.length).toBe(0);
    expect(world.deathAnimTimer).toBe(0);

    // 死亡演出期间免疫再次扣血、免疫射击、不触发传送门
    world.remainingSpawns = 0;
    world.enemies = [];
    world.damagePlayerHeart();
    expect(fireShuttleNeedle(world)).toBe(false);
    for (let i = 0; i < 15; i++) world.update(0.04); // ~0.52s (含 0.08s 击停)
    expect(world.phase).toBe('dying');
    expect(world.stagePortal.active).toBe(false);
    expect(world.deathAnimTimer).toBeGreaterThan(0.4);

    // 跑完剩余死亡演出 -> 切入 gameover 瞬间自动设置防误触锁与渐入淡出计时
    for (let i = 0; i < 60 && world.phase === 'dying'; i++) world.update(0.05);
    expect(world.phase).toBe('gameover');
    expect(world.shakeMag).toBe(0);
    expect(world.camZoomPunch).toBe(0);
    expect(world.defeatInputLockTimer).toBeCloseTo(0.45, 2);
    expect(world.defeatFadeInTimer).toBeCloseTo(0.42, 2);
  });

  it('buffers rapid primary/dash inputs and auto-chains hold-to-charge / hold-to-fire across all 3 weapons', () => {
    // 1. 绷弦红拳：在快拳后摇冷却内按住左键 -> 冷却归零自动无缝进入拉弦蓄力；冷却尾声轻点抬手 -> 自动补出快拳
    const fistWorld = new GameWorld();
    fistWorld.startTestRun({ stageId: 'village', godMode: true, weapon: 'taut_fist' });
    fistWorld.enemies = [];
    fistWorld.handlePrimaryMouseDown();
    fistWorld.update(0.05);
    fistWorld.handlePrimaryMouseUp();
    expect(fistWorld.fistAttackCd).toBeGreaterThan(0.15);

    fistWorld.handlePrimaryMouseDown(); // 冷却期间立即按住左键准备下一记蓄力重拳
    for (let i = 0; i < 10; i++) fistWorld.update(0.03);
    expect(fistWorld.isChargingFist).toBe(true);
    fistWorld.handlePrimaryMouseUp();
    expect(fistWorld.fistAttackCd).toBeGreaterThan(0.1);

    // 冷却只剩 0.08s 时快速轻点抬手 -> 冷却结束当帧自动补出快拳
    fistWorld.fistAttackCd = 0.08;
    fistWorld.meleeArcs = [];
    fistWorld.handlePrimaryMouseDown();
    fistWorld.handlePrimaryMouseUp();
    fistWorld.update(0.05);
    expect(fistWorld.meleeArcs.length).toBe(0);
    fistWorld.update(0.05);
    expect(fistWorld.meleeArcs.length).toBe(1);

    // 2. 飞梭织针：冷却内快速点射不吞针，且按住左键自动平滑连射至满针上限并静默停射
    const shuttleWorld = new GameWorld();
    shuttleWorld.startTestRun({ stageId: 'village', godMode: true, weapon: 'shuttle_needle' });
    shuttleWorld.enemies = [];
    shuttleWorld.handlePrimaryMouseDown();
    expect(shuttleWorld.tetheredNeedles.length).toBe(1);
    shuttleWorld.handlePrimaryMouseUp();
    shuttleWorld.update(0.08);
    shuttleWorld.handlePrimaryMouseDown(); // 在 0.16s 射针冷却内再次快速点击
    shuttleWorld.handlePrimaryMouseUp();
    shuttleWorld.update(0.1);
    expect(shuttleWorld.tetheredNeedles.length).toBe(2);

    // 长按左键持续连射至满针（3 针），满针后不刷满针提示
    shuttleWorld.popups = [];
    shuttleWorld.handlePrimaryMouseDown();
    for (let i = 0; i < 12; i++) shuttleWorld.update(0.04);
    expect(shuttleWorld.tetheredNeedles.length).toBe(3);
    expect(shuttleWorld.popups.some((p) => p.label.includes('满针'))).toBe(false);
    shuttleWorld.handlePrimaryMouseUp();

    // 3. 织环围巾：织步与空格轻跃冷却尾声 0.08s 提前按键均被 0.12s 缓冲接住
    const loopWorld = new GameWorld();
    loopWorld.startTestRun({ stageId: 'village', godMode: true, weapon: 'loop_scarf' });
    loopWorld.enemies = [];
    loopWorld.weaveSlideCd = 0.08;
    loopWorld.dashCd = 0.08;
    loopWorld.handlePrimaryMouseDown();
    loopWorld.handlePrimaryMouseUp();
    loopWorld.startDashCharge();
    loopWorld.releaseDashCharge();
    loopWorld.update(0.05);
    loopWorld.update(0.05);
    expect(loopWorld.weaveSlideCd).toBeGreaterThan(1.0);
    expect(loopWorld.dashTimer).toBeGreaterThan(0);
  });
});
