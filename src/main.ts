import { sound } from './audio/soundEngine';
import { GameWorld } from './game/gameWorld';
import { preloadAllAssets } from './render/assets';
import { CanvasRenderer } from './render/canvasRenderer';
import './styles/stardew.css';
import './styles/modals.css';
import { HudController } from './ui/hud';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  await preloadAllAssets();

  const world = new GameWorld();
  const renderer = new CanvasRenderer(canvas);
  const hud = new HudController(hudRoot, world);

  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) {
    (window as unknown as Record<string, unknown>).__WEIPAI_WORLD__ = world;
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
    }
  }

  const updateMousePos = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    world.mousePos.x = ((clientX - rect.left) / rect.width) * 1280;
    world.mousePos.y = ((clientY - rect.top) / rect.height) * 720;
  };

  window.addEventListener('mousemove', (e) => updateMousePos(e.clientX, e.clientY));

  canvas.addEventListener('mousedown', (e) => {
    sound.unlock();
    updateMousePos(e.clientX, e.clientY);
    if (e.button === 0) {
      world.handlePrimaryMouseDown();
    } else if (e.button === 2) {
      world.handleSecondaryMouseDown();
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      world.handlePrimaryMouseUp();
    } else if (e.button === 2) {
      world.handleSecondaryMouseUp();
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    world.keys.add(e.code);
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (!e.repeat) world.startDashCharge();
    } else if (e.code === 'KeyE') {
      world.triggerLightningClose();
    } else if (e.code.startsWith('Digit')) {
      const num = Number(e.code.replace('Digit', ''));
      if (num >= 1 && num <= 8) {
        world.useBodyKeepsakeBySlot(num);
      }
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      world.mouseRightDown = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    world.keys.delete(e.code);
    if (e.code === 'Space') {
      world.releaseDashCharge();
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      world.mouseRightDown = false;
    }
  });

  window.addEventListener('blur', () => {
    world.cancelDashCharge();
    world.mouseRightDown = false;
    world.keys.clear();
  });

  let lastTime = performance.now();
  let clockAccum = 0;

  const loop = (now: number) => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    world.update(dt);
    renderer.render(world, now / 1000);

    clockAccum += dt;
    if (clockAccum >= 0.15) {
      clockAccum = 0;
      hud.tickClockOnly();
    }
    requestAnimationFrame(loop);
  };

  requestAnimationFrame(loop);
}

bootstrap();
