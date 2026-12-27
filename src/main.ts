import { sound } from './audio/soundEngine';
import { createEnemyFromSpec, spawnMiniBoss } from './game/enemyBehaviors';
import { GameWorld } from './game/gameWorld';
import { preloadAllAssets } from './render/assets';
import { CanvasRenderer } from './render/canvasRenderer';
import { perfGovernor } from './render/perfGuard';
import './styles/stardew.css';
import './styles/modals.css';
import { HudController } from './ui/hud';

async function bootstrap(): Promise<void> {
  // 旧版浏览器/WebView 兜底 roundRect polyfill，避免运行时抛 TypeError 导致闪退
  if (
    typeof CanvasRenderingContext2D !== 'undefined' &&
    typeof CanvasRenderingContext2D.prototype.roundRect !== 'function'
  ) {
    CanvasRenderingContext2D.prototype.roundRect = function (
      x: number,
      y: number,
      w: number,
      h: number,
      radii?: number | DOMPointInit | Iterable<number | DOMPointInit>
    ) {
      const rVal = typeof radii === 'number' ? radii : 0;
      const r = Math.max(0, Math.min(rVal, Math.abs(w) / 2, Math.abs(h) / 2));
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
    };
  }

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  await preloadAllAssets();

  const world = new GameWorld();
  const renderer = new CanvasRenderer(canvas);
  const hud = new HudController(hudRoot, world);

  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) {
    (window as unknown as Record<string, unknown>).__WEIPAI_WORLD__ = world;
    (window as unknown as Record<string, unknown>).__WEIPAI_PERF__ = perfGovernor;
    const preview = new URLSearchParams(window.location.search).get('preview');
    if (preview === 'draft' || preview === 'hex_silver' || preview === 'hex_gold' || preview === 'hex_prismatic') {
      world.startNewRun(false);
      world.knots.push(
        { uid: 'p1', companionId: 'match_girl', keepsakeId: 'lantern', stars: 1, pulseTimer: 0, autoFireCd: 0.4 },
        { uid: 'p2', companionId: 'painter', keepsakeId: null, stars: 1, pulseTimer: 0, autoFireCd: 0.4 }
      );
      world.bodyKeepsakes.delete('lantern');
      world.addRelic('ember_thread', 'silver');
      world.addRelic('volt_spool', 'gold');
      world.recomputeDuos();
      world.driedFlowers = 6;
      world.hearts = 2;
      world.currentDraftCompanion = 'painter';
      if (preview === 'draft') {
        world.draftStep = 'campfire';
        world.draftRelicPicksLeft = 0;
      } else {
        const tierMap = { hex_silver: 'silver', hex_gold: 'gold', hex_prismatic: 'prismatic' } as const;
        world.wave = preview === 'hex_silver' ? 1 : preview === 'hex_gold' ? 2 : 3;
        world.draftTier = tierMap[preview];
        world.draftRelicChoices =
          preview === 'hex_silver'
            ? ['swift_shuttle', 'frost_braid', 'thorn_weave']
            : preview === 'hex_gold'
            ? ['prism_canvas', 'echo_knot', 'clockwork_stars']
            : ['shepherd_cord', 'prism_canvas', 'pillar_compass'];
        world.draftCardRerolled = [false, false, false];
        world.draftSeenInNight = new Set(world.draftRelicChoices);
        world.draftRelicPicksLeft = 1;
        world.draftStep = 'augment';
      }
      world.phase = 'draft';
      world.onHudDirty?.();
    } else if (preview === 'weapon_fist' || preview === 'weapon_fist_charge') {
      world.startNewRun(false, 'taut_fist');
      world.beginWave(1);
      world.enemies = [];
      world.spawnTelegraphs = [];
      world.player = { x: 640, y: 360 };
      world.mousePos = { x: 820, y: 340 };
      world.playerAngle = -0.1;
      if (preview === 'weapon_fist_charge') {
        world.isChargingFist = true;
        world.fistChargeTime = world.fistChargeMaxHold;
        world.fistAimAngle = -0.1;
      }
    } else if (preview === 'weapon_shuttle') {
      world.startNewRun(false, 'shuttle_needle');
      world.addRelic('five_needle_loom', 'gold');
      world.beginWave(1);
      world.enemies = [];
      world.spawnTelegraphs = [];
      world.player = { x: 640, y: 360 };
      world.mousePos = { x: 860, y: 310 };
      world.tetheredNeedles = [
        {
          id: 991,
          x: 820,
          y: 280,
          vx: 1,
          vy: -0.45,
          state: 'pinned',
          pinnedEnemyId: null,
          pinnedVillagerId: null,
          pinnedOffsetX: 0,
          pinnedOffsetY: 0,
          distTraveled: 195,
          maxDist: 385,
          hitEnemyIds: [],
          life: 8.5,
        },
        {
          id: 992,
          x: 795,
          y: 445,
          vx: 1,
          vy: 0.55,
          state: 'pinned',
          pinnedEnemyId: null,
          pinnedVillagerId: null,
          pinnedOffsetX: 0,
          pinnedOffsetY: 0,
          distTraveled: 175,
          maxDist: 385,
          hitEnemyIds: [],
          life: 8.5,
        },
      ];
    } else if (preview === 'weapon_scarf') {
      world.startNewRun(false, 'loop_scarf');
      world.beginWave(1);
      world.enemies = [];
      world.spawnTelegraphs = [];
      world.player = { x: 640, y: 360 };
      world.mousePos = { x: 760, y: 360 };
      world.trail = [];
      for (let i = 0; i <= 26; i++) {
        const a = Math.PI * 0.2 + (i / 26) * Math.PI * 1.35;
        world.trail.push({ x: 540 + Math.cos(a) * 105, y: 360 + Math.sin(a) * 85 });
      }
    } else if (preview === 'stage1') {
      world.startNewRun(false);
      world.beginWave(1);
      world.waveTimer = 20;
    } else if (preview === 'roster_turns') {
      world.startNewRun(false);
      world.beginWave(5);
      world.waveTimer = 99;
      world.player = { x: 640, y: 360 };
      world.playerAngle = Math.PI / 2;
      // 展示 6 个新补全 3×2 多朝向精灵表的 Boss/小怪：上方朝下(正面)、左右朝中(左/右侧面)、下方朝上(背面)
      world.enemies = [
        createEnemyFromSpec(901, 'avalanche_warden', 480, 180, 5, 1),
        createEnemyFromSpec(902, 'avalanche_warden', 800, 540, 5, 1),
        createEnemyFromSpec(903, 'avalanche_warden', 320, 360, 5, 1),
        createEnemyFromSpec(904, 'pendulum_golem', 560, 210, 4, 1),
        createEnemyFromSpec(905, 'pendulum_golem', 920, 360, 4, 1),
        createEnemyFromSpec(906, 'pendulum_golem', 560, 520, 4, 1),
        createEnemyFromSpec(907, 'mirror_husk', 680, 200, 5, 1),
        createEnemyFromSpec(908, 'mirror_husk', 440, 360, 5, 1),
        createEnemyFromSpec(909, 'mirror_husk', 680, 520, 5, 1),
        createEnemyFromSpec(910, 'storm_herald', 800, 200, 5, 1),
        createEnemyFromSpec(911, 'storm_herald', 840, 360, 5, 1),
        createEnemyFromSpec(912, 'ice_skater_wraith', 390, 220, 3, 1),
        createEnemyFromSpec(913, 'ice_skater_wraith', 960, 260, 3, 1),
        createEnemyFromSpec(914, 'snow_roller', 430, 510, 1, 1),
        createEnemyFromSpec(915, 'snow_roller', 960, 460, 1, 1),
        createEnemyFromSpec(916, 'snow_roller', 260, 460, 1, 1),
      ];
      for (const foe of world.enemies) {
        foe.facingAngle = Math.atan2(world.player.y - foe.y, world.player.x - foe.x);
      }
    } else if (preview === 'stage2') {
      world.startNewRun(false);
      world.knots.push({ uid: 'p1', companionId: 'match_girl', keepsakeId: 'lantern', stars: 1, pulseTimer: 0, autoFireCd: 0.4 });
      world.addRelic('ember_thread', 'silver');
      world.addRelic('prism_canvas', 'gold');
      world.addRelic('shepherd_cord', 'prismatic');
      world.recomputeDuos();
      world.beginWave(2);
      world.waveTimer = 18;
      if (world.enemies[0]) world.enemies[0].carriesFlower = true;
    } else if (preview === 'stage3') {
      world.startNewRun(false);
      world.beginWave(3);
      world.waveTimer = 24;
    } else if (preview === 'stage4') {
      world.startNewRun(false);
      world.knots.push(
        { uid: 'p1', companionId: 'match_girl', keepsakeId: 'lantern', stars: 2, pulseTimer: 0, autoFireCd: 0.4 },
        { uid: 'p2', companionId: 'shiba', keepsakeId: null, stars: 1, pulseTimer: 0, autoFireCd: 0.4 }
      );
      world.beginWave(4);
      world.waveTimer = 18;
    } else if (preview === 'stage5') {
      world.startNewRun(false);
      world.knots.push(
        { uid: 'p1', companionId: 'match_girl', keepsakeId: 'lantern', stars: 2, pulseTimer: 0, autoFireCd: 0.4 },
        { uid: 'p2', companionId: 'painter', keepsakeId: 'palette', stars: 2, pulseTimer: 0, autoFireCd: 0.4 }
      );
      world.beginWave(5);
      world.waveTimer = 20;
    } else if (preview === 'finale') {
      world.startNewRun(true);
      world.beginWave(world.maxWaves + 1);
      world.player = { x: 640, y: 534 };
      world.mousePos = { x: 640, y: 534 };
    } else if (preview === 'finale_enraged') {
      world.startNewRun(true);
      world.beginWave(world.maxWaves + 1);
      world.damageFinaleBoss(1300, { bypassArmor: true });
      world.finaleBoss.action = 'beam_sweep';
      world.finaleBoss.actionDuration = 1.65;
      world.finaleBoss.actionTimer = 1.05;
      world.finaleBoss.beam = {
        originX: 640,
        originY: 202,
        angle: Math.PI * 0.42,
        startAngle: Math.PI * 0.2,
        endAngle: Math.PI * 0.8,
        chargeTimer: 0,
        maxCharge: 1.35,
        sweepTimer: 1.05,
        maxSweep: 1.65,
        width: 34,
        hitCooldown: 0,
      };
      world.player = { x: 460, y: 420 };
      world.triggerDash();
    } else if (preview === 'mirror_duel') {
      world.startNewRun(false, 'loop_scarf');
      world.beginWave(4);
      world.waveTimer = 30;
      world.enemies = [];
      world.spawnTelegraphs = [];
      world.player = { x: 520, y: 375 };
      world.mousePos = { x: 640, y: 360 };
      world.yarnShieldTimer = 4.6;
      world.trail = [
        { x: 440, y: 320 },
        { x: 490, y: 295 },
        { x: 545, y: 315 },
        { x: 560, y: 365 },
        { x: 520, y: 375 },
      ];
      spawnMiniBoss(world, 'mirror_self');
      const m = world.enemies.find((e) => e.kind === 'mirror_self');
      if (m) {
        m.x = 770;
        m.y = 355;
        m.facingAngle = Math.PI;
        m.mirrorMode = 'loop';
        m.mirrorScarfTrail = [
          { x: 840, y: 300 },
          { x: 820, y: 360 },
          { x: 770, y: 355 },
        ];
      }
      world.onHudDirty?.();
    } else if (preview === 'v6_bosses') {
      world.startNewRun(false, 'taut_fist');
      world.beginWave(5);
      world.waveTimer = 99;
      world.player = { x: 640, y: 390 };
      world.mousePos = { x: 640, y: 390 };
      world.yarnShieldTimer = 5.0;
      world.enemies = [
        createEnemyFromSpec(951, 'lantern_warden', 320, 220, 1, 1),
        createEnemyFromSpec(952, 'mirror_self', 640, 215, 4, 1),
        createEnemyFromSpec(953, 'frost_executioner', 960, 225, 5, 1),
        createEnemyFromSpec(954, 'fire_eater_yeti', 320, 520, 2, 1),
        createEnemyFromSpec(955, 'avalanche_warden', 960, 520, 5, 1),
        createEnemyFromSpec(956, 'frost_bomber', 470, 360, 3, 1),
        createEnemyFromSpec(957, 'prism_weaver', 810, 360, 4, 1),
        createEnemyFromSpec(958, 'pendulum_golem', 490, 530, 4, 1),
        createEnemyFromSpec(959, 'storm_herald', 790, 530, 5, 1),
      ];
      for (const foe of world.enemies) {
        foe.facingAngle = Math.atan2(world.player.y - foe.y, world.player.x - foe.x);
      }
      world.openStagePortal();
      world.onHudDirty?.();
    } else if (preview === 'finale_p3') {
      world.startNewRun(true, 'loop_scarf');
      world.beginWave(world.maxWaves + 1);
      world.damageFinaleBoss(9999, { bypassArmor: true });
      world.damageFinaleBoss(9999, { bypassArmor: true });
      world.yarnShieldTimer = 4.2;
      world.finaleBoss.action = 'beam_sweep';
      world.finaleBoss.actionDuration = 1.65;
      world.finaleBoss.actionTimer = 1.1;
      world.finaleBoss.beam = {
        originX: 640,
        originY: 202,
        angle: Math.PI * 0.36,
        startAngle: Math.PI * 0.16,
        endAngle: Math.PI * 0.84,
        chargeTimer: 0,
        maxCharge: 1.1,
        sweepTimer: 1.1,
        maxSweep: 1.65,
        width: 34,
        hitCooldown: 0,
      };
      world.finaleBoss.secondaryBeam = {
        originX: 640,
        originY: 202,
        angle: Math.PI * 0.64,
        startAngle: Math.PI * 0.84,
        endAngle: Math.PI * 0.16,
        chargeTimer: 0,
        maxCharge: 1.1,
        sweepTimer: 1.1,
        maxSweep: 1.65,
        width: 32,
        hitCooldown: 0,
      };
      world.player = { x: 640, y: 495 };
      world.onHudDirty?.();
    } else if (preview === 'living_npcs') {
      world.startNewRun(false, 'loop_scarf');
      world.giftKeepsakeToCompanion('match_girl', 'lantern');
      world.giftKeepsakeToCompanion('painter', 'palette');
      world.knots.push({
        uid: 'lv_shiba',
        companionId: 'shiba',
        keepsakeId: null,
        stars: 1,
        pulseTimer: 0.7,
        autoFireCd: 0.4,
      });
      world.beginWave(1);
      world.loveSeals = { wo: true, ai: true, ni: false };
      world.companionBarkCd = 0;
      world.player = { x: 640, y: 375 };
      world.mousePos = { x: 640, y: 375 };
      world.fieldCompanions.forEach((a, idx) => {
        a.x = 500 + idx * 140;
        a.y = 435 + (idx % 2) * 20;
        a.hopTimer = 0.7;
        a.emoteTimer = 1.4;
      });
      world.onCompanionSynergyBurst();
      world.onHudDirty?.();
    } else if (preview === 'finale_p2_hold') {
      world.startNewRun(true, 'loop_scarf');
      world.giftKeepsakeToCompanion('match_girl', 'lantern');
      world.giftKeepsakeToCompanion('painter', 'palette');
      world.beginWave(world.maxWaves + 1);
      world.enterFinalePhase2();
      world.finaleShrinkElapsed = world.finaleShrinkDuration;
      world.finaleP2Sub = 'await_uninstall_hold';
      world.finaleUninstallHold = world.finaleUninstallRequired * 0.58;
      world.player = { x: 560, y: 425 };
      world.onHudDirty?.();
    } else if (preview === 'finale_p3_decode') {
      world.startNewRun(true, 'loop_scarf');
      world.giftKeepsakeToCompanion('match_girl', 'lantern');
      world.giftKeepsakeToCompanion('painter', 'palette');
      world.giftKeepsakeToCompanion('grandpa', 'musicbox');
      world.driedFlowers = 4;
      world.beginWave(world.maxWaves + 1);
      world.triggerFinaleHeartSupernova();
      while (world.finaleP3Sub === 'returning_senses') world.update(0.05);
      for (const n of world.finaleHeartNodes) n.visited = true;
      world.update(0.05);
      for (let i = 0; i < 72; i++) world.update(0.05); // ~3.6s into heart_decode showcase
      world.onHudDirty?.();
    } else if (preview === 'test_play') {
      world.startTestRun({ stageId: 'observatory', godMode: true, weapon: 'loop_scarf' });
      world.onHudDirty?.();
    } else if (preview === 'test_bench_ingame') {
      world.startTestRun({
        stageId: 'clocktower_bridge',
        godMode: true,
        weapon: 'loop_scarf',
        customRelics: [
          { id: 'ember_thread', tier: 'gold' },
          { id: 'prism_canvas', tier: 'prismatic' },
          { id: 'shepherd_cord', tier: 'prismatic' },
        ],
        customBlessings: [
          { companionId: 'match_girl', keepsakeId: 'lantern', stars: 2 },
          { companionId: 'painter', keepsakeId: 'palette', stars: 2 },
        ],
        keepSensesIntact: true,
      });
      world.setTestWorkbenchOpen(true);
    } else if (preview === 'pause_menu') {
      world.startNewRun(false, 'taut_fist');
      world.addRelic('ember_thread', 'gold');
      world.addRelic('volt_spool', 'silver');
      world.knots.push({
        uid: 'pm_1',
        companionId: 'match_girl',
        keepsakeId: 'lantern',
        stars: 2,
        pulseTimer: 0,
        autoFireCd: 0.4,
      });
      world.recomputeDuos();
      world.beginWave(2);
      world.setPaused(true);
    } else if (
      preview === 'victory_title' ||
      preview === 'victory_fade' ||
      preview === 'victory_end'
    ) {
      world.startNewRun(true, 'loop_scarf');
      world.giftKeepsakeToCompanion('match_girl', 'lantern');
      world.giftKeepsakeToCompanion('painter', 'palette');
      world.giftKeepsakeToCompanion('grandpa', 'musicbox');
      world.driedFlowers = 4;
      world.totalKills = 86;
      world.maxSingleLoopDamage = 1430;
      world.beginWave(world.maxWaves + 1);
      world.triggerFinaleHeartSupernova();
      while (world.finaleP3Sub === 'returning_senses') world.update(0.05);
      for (const n of world.finaleHeartNodes) n.visited = true;
      world.update(0.05);
      world.enterVictoryCurtain();
      if (preview === 'victory_title') {
        world.victoryCurtainTimer = 1.8;
        world.victoryCurtainStage = 'title_in';
      } else if (preview === 'victory_fade') {
        world.victoryCurtainTimer = 4.2;
        world.victoryCurtainStage = 'title_out';
      } else {
        world.victoryCurtainTimer = 6.2;
        world.victoryCurtainStage = 'ended';
      }
      world.onHudDirty?.();
    } else if (preview === 'dying') {
      world.startNewRun(false, 'shuttle_needle');
      world.beginWave(1);
      world.player = { x: 640, y: 390 };
      world.mousePos = { x: 760, y: 360 };
      world.hearts = 1;
      world.enterDyingSequence();
      world.hitstopTimer = 0;
      for (let i = 0; i < 15; i++) world.update(0.045);
      world.onHudDirty?.();
    } else if (
      preview === 'gameover' ||
      preview === 'gameover_rich' ||
      preview === 'gameover_finale'
    ) {
      if (preview === 'gameover') {
        world.startNewRun(false, 'loop_scarf');
        world.hearts = 0;
        world.shakeMag = 0;
        world.phase = 'gameover';
      } else if (preview === 'gameover_rich') {
        world.startNewRun(false, 'taut_fist');
        world.giftKeepsakeToCompanion('match_girl', 'lantern');
        world.giftKeepsakeToCompanion('painter', 'palette');
        world.knots.push({
          uid: 'go_shiba',
          companionId: 'shiba',
          keepsakeId: null,
          stars: 1,
          pulseTimer: 0,
          autoFireCd: 0.4,
        });
        world.addRelic('ember_thread', 'silver');
        world.addRelic('prism_canvas', 'gold');
        world.addRelic('volt_spool', 'prismatic');
        world.recomputeDuos();
        world.beginWave(4);
        world.totalKills = 47;
        world.maxSingleLoopDamage = 1280;
        world.hearts = 0;
        world.shakeMag = 0;
        world.phase = 'gameover';
      } else {
        world.startNewRun(true, 'shuttle_needle');
        world.giftKeepsakeToCompanion('match_girl', 'lantern');
        world.giftKeepsakeToCompanion('painter', 'palette');
        world.addRelic('five_needle_loom', 'gold');
        world.addRelic('frost_braid', 'prismatic');
        world.recomputeDuos();
        world.beginWave(world.maxWaves + 1);
        world.totalKills = 74;
        world.maxSingleLoopDamage = 1640;
        world.hearts = 0;
        world.shakeMag = 0;
        world.phase = 'gameover';
      }
      world.onHudDirty?.();
    }
  }

  const updateMousePos = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const mx = ((clientX - rect.left) / rect.width) * 1280;
    const my = ((clientY - rect.top) / rect.height) * 720;
    if (!Number.isFinite(mx) || !Number.isFinite(my)) return;
    world.mousePos.x = Math.max(0, Math.min(1280, mx));
    world.mousePos.y = Math.max(0, Math.min(720, my));
  };

  window.addEventListener('mousemove', (e) => updateMousePos(e.clientX, e.clientY));

  const blurFocusedButton = () => {
    const active = document.activeElement;
    if (active instanceof HTMLButtonElement) {
      active.blur();
    }
  };

  // 全局未捕获异常与 WebGL/Canvas 上下文丢失防护，杜绝静默崩溃或黑屏卡死
  window.addEventListener('error', (ev) => {
    console.error('[WEIPAI] Global error intercepted:', ev.error ?? ev.message);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    console.error('[WEIPAI] Unhandled promise rejection intercepted:', ev.reason);
  });
  canvas.addEventListener('contextlost', (ev) => {
    ev.preventDefault();
    console.warn('[WEIPAI] Canvas context lost; preserving loop for restore.');
  });
  canvas.addEventListener('contextrestored', () => {
    world.onHudDirty?.();
  });

  const INTERACTIVE_UI_SELECTOR =
    'button, input, select, textarea, a, label, #audio-control-dock, .title-screen-overlay, .defeat-screen-overlay, .tw-overlay, .pm-overlay, .modal-backdrop, .talisman-plaque, .keepsake-mini-pill, .test-live-bar';

  const viewportShell = document.getElementById('viewport-shell') ?? canvas;
  viewportShell.addEventListener('mousedown', (e) => {
    try {
      // 拦截鼠标侧键（后退/前进），防止激战中误触浏览器返回导致“莫名闪退”
      if (e.button >= 3) {
        e.preventDefault();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && target !== canvas && target.closest(INTERACTIVE_UI_SELECTOR)) {
        return;
      }
      blurFocusedButton();
      sound.unlock();
      updateMousePos(e.clientX, e.clientY);
      if (e.button === 0) {
        world.handlePrimaryMouseDown();
      } else if (e.button === 2) {
        e.preventDefault();
        world.handleSecondaryMouseDown();
      }
    } catch (err) {
      console.error('[WEIPAI] Viewport mousedown recovered:', err);
    }
  });

  window.addEventListener('pointerdown', () => {
    sound.unlock();
  });

  // 全局拦截游戏内侧键误触与非表单区域的右键菜单（彻底根治飞梭高频右键弹出菜单或触发手势后退！）
  window.addEventListener('mousedown', (e) => {
    if (e.button >= 3) e.preventDefault();
  });
  window.addEventListener('auxclick', (e) => {
    if (e.button >= 2) e.preventDefault();
  });
  window.addEventListener('contextmenu', (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    e.preventDefault();
  });

  window.addEventListener('mouseup', (e) => {
    try {
      if (e.button === 0) {
        world.handlePrimaryMouseUp();
      } else if (e.button === 2) {
        world.handleSecondaryMouseUp();
      }
    } catch (err) {
      console.error('[WEIPAI] Window mouseup recovered:', err);
    }
  });

  window.addEventListener('keydown', (e) => {
    try {
      if (e.defaultPrevented) return;
      if (!e.repeat) sound.unlock();
      if (e.code === 'KeyM' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          sound.toggleMute();
          return;
        }
      }
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      if (world.paused || world.testWorkbenchOpen) {
        return;
      }
      if (world.phase === 'dying') {
        if (e.code === 'Space' || e.code === 'Enter') e.preventDefault();
        return;
      }
      world.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'Enter') {
        if (world.phase === 'playing' || world.phase === 'finale_p1') {
          blurFocusedButton();
        }
        e.preventDefault();
        if (!e.repeat) world.startDashCharge();
      }
    } catch (err) {
      console.error('[WEIPAI] Window keydown recovered:', err);
    }
  });

  window.addEventListener('keyup', (e) => {
    world.keys.delete(e.code);
    if (e.code === 'Space') {
      world.releaseDashCharge();
    }
  });

  window.addEventListener('blur', () => {
    world.cancelDashCharge();
    world.mouseRightDown = false;
    world.keys.clear();
  });

  let lastTime = performance.now();
  let clockAccum = 0;

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastTime = performance.now();
    } else {
      world.cancelDashCharge();
      world.mouseRightDown = false;
      world.keys.clear();
    }
  });

  const loop = (now: number) => {
    // 前置调度下一帧 + try/catch 护栏，避免偶发单帧异常导致整局彻底卡死/闪退
    requestAnimationFrame(loop);
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(0.05, rawDt)) : 0;

    try {
      const t0 = performance.now();
      world.update(dt);
      renderer.render(world, now / 1000);
      perfGovernor.recordFrame(performance.now() - t0);

      clockAccum += dt;
      if (clockAccum >= 0.15) {
        clockAccum = 0;
        hud.tickClockOnly();
      }
    } catch (err) {
      console.error('[WEIPAI] Frame error recovered:', err);
    }
  };

  world.syncMusicDirector(true);
  requestAnimationFrame(loop);
}

bootstrap();
