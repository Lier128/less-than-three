import { describe, expect, it } from 'vitest';
import {
  MUSIC_TRACK_META,
  MusicSceneSnapshot,
  getPrefetchCueIds,
  resolveMusicCue,
} from './musicDirector';
import { SoundEngine } from './soundEngine';
import { GameWorld } from '../game/gameWorld';

function makeSnap(overrides: Partial<MusicSceneSnapshot> = {}): MusicSceneSnapshot {
  return {
    phase: 'title',
    stageId: 'village',
    wave: 1,
    quickJudgeMode: false,
    hasActiveMiniBoss: false,
    stagePortalActive: false,
    draftStep: 'campfire',
    finaleBossPhase: 1,
    finaleP2Sub: 'shrinking',
    finaleUninstallRatio: 0,
    finaleP3Sub: 'returning_senses',
    victoryCurtainStage: 'title_in',
    musicboxActive: true,
    playerHearts: 3,
    maxHearts: 3,
    ...overrides,
  };
}

describe('Music Director & Upgraded Audio System (Spec 025)', () => {
  it('routes title, early battle, late battle, mini-boss, and dawn portal to distinct emotional cues', () => {
    const title = resolveMusicCue(makeSnap({ phase: 'title' }));
    expect(title.cue).toBe('title');
    expect(title.senseMuffled).toBe(false);

    const early1 = resolveMusicCue(makeSnap({ phase: 'playing', stageId: 'village', wave: 1 }));
    const early2 = resolveMusicCue(makeSnap({ phase: 'playing', stageId: 'pine_forest', wave: 2 }));
    expect(early1.cue).toBe('battle_early');
    expect(early2.cue).toBe('battle_early');

    const late3 = resolveMusicCue(makeSnap({ phase: 'playing', stageId: 'frozen_lake', wave: 3 }));
    const late4 = resolveMusicCue(
      makeSnap({ phase: 'playing', stageId: 'clocktower_bridge', wave: 4 })
    );
    const late5 = resolveMusicCue(
      makeSnap({ phase: 'playing', stageId: 'blizzard_ridge', wave: 5 })
    );
    expect(late3.cue).toBe('battle_late');
    expect(late4.cue).toBe('battle_late');
    expect(late5.cue).toBe('battle_late');
    expect(late5.ambientWind).toBeGreaterThan(early1.ambientWind);

    // 守关小 Boss / 镜影 UNIT-143Ω 登场切入高燃 Boss 决斗曲
    const boss = resolveMusicCue(
      makeSnap({ phase: 'playing', stageId: 'clocktower_bridge', hasActiveMiniBoss: true })
    );
    expect(boss.cue).toBe('boss');
    expect(boss.crossfadeSec).toBeLessThan(0.7);

    // 清场开启破晓传送门后，战斗压迫立即回落为篝火/破晓温情
    const portal = resolveMusicCue(
      makeSnap({ phase: 'playing', stageId: 'blizzard_ridge', stagePortalActive: true })
    );
    expect(portal.cue).toBe('campfire');
  });

  it('handles campfire warmth and ducks music gently during gift sacrifice ceremony', () => {
    const campfire = resolveMusicCue(makeSnap({ phase: 'draft', draftStep: 'campfire' }));
    const ceremony = resolveMusicCue(makeSnap({ phase: 'draft', draftStep: 'gift_ceremony' }));

    expect(campfire.cue).toBe('campfire');
    expect(campfire.ambientFire).toBeGreaterThan(0.3);
    expect(ceremony.cue).toBe('campfire');
    expect(ceremony.gainScale).toBeLessThan(campfire.gainScale);
    expect(ceremony.moodCutoffHz).toBeLessThan(5000);
  });

  it('escalates summit final boss across phases 1 -> 2 -> 3 with dynamic tempo & gain', () => {
    const p1 = resolveMusicCue(
      makeSnap({ phase: 'finale_p1', stageId: 'observatory', finaleBossPhase: 1 })
    );
    const p2 = resolveMusicCue(
      makeSnap({ phase: 'finale_p1', stageId: 'observatory', finaleBossPhase: 2 })
    );
    const p3 = resolveMusicCue(
      makeSnap({ phase: 'finale_p1', stageId: 'observatory', finaleBossPhase: 3 })
    );

    expect(p1.cue).toBe('finale_boss');
    expect(p2.cue).toBe('finale_boss');
    expect(p3.cue).toBe('finale_boss');
    expect(p2.playbackRate).toBeGreaterThan(p1.playbackRate);
    expect(p3.playbackRate).toBeGreaterThan(p2.playbackRate);
    expect(p3.gainScale).toBeGreaterThan(p1.gainScale);
  });

  it('delivers heartbreaking sacrifice music in Finale P2, dimming during core uninstall and heartbeat on shutdown', () => {
    const shrink = resolveMusicCue(
      makeSnap({ phase: 'finale_p2_knot', finaleP2Sub: 'shrinking' })
    );
    const holdHalf = resolveMusicCue(
      makeSnap({
        phase: 'finale_p2_knot',
        finaleP2Sub: 'await_uninstall_hold',
        finaleUninstallRatio: 0.6,
      })
    );
    const shutdown = resolveMusicCue(
      makeSnap({ phase: 'finale_p2_knot', finaleP2Sub: 'silence_shutdown' })
    );

    expect(shrink.cue).toBe('sacrifice');
    expect(holdHalf.cue).toBe('sacrifice');
    expect(holdHalf.moodCutoffHz).toBeLessThan(shrink.moodCutoffHz);
    expect(holdHalf.heartbeatActive).toBe(true);

    expect(shutdown.cue).toBe('sacrifice');
    expect(shutdown.gainScale).toBeLessThan(0.45);
    expect(shutdown.moodCutoffHz).toBeLessThan(600);
    expect(shutdown.heartbeatActive).toBe(true);
    expect(shutdown.heartbeatGain).toBeGreaterThan(0.8);
  });

  it('carries dawn_reunion seamlessly across Finale P3 and Victory Curtain without restarting cue', () => {
    const returning = resolveMusicCue(
      makeSnap({ phase: 'finale_p3_heart', finaleP3Sub: 'returning_senses' })
    );
    const decode = resolveMusicCue(
      makeSnap({ phase: 'finale_p3_heart', finaleP3Sub: 'heart_decode' })
    );
    const vicTitle = resolveMusicCue(
      makeSnap({ phase: 'victory', victoryCurtainStage: 'title_in' })
    );
    const vicEnd = resolveMusicCue(
      makeSnap({ phase: 'victory', victoryCurtainStage: 'ended' })
    );

    expect(returning.cue).toBe('dawn_reunion');
    expect(decode.cue).toBe('dawn_reunion');
    expect(vicTitle.cue).toBe('dawn_reunion');
    expect(vicEnd.cue).toBe('dawn_reunion');
    expect(decode.gainScale).toBeGreaterThan(returning.gainScale);
    expect(vicEnd.gainScale).toBeLessThan(vicTitle.gainScale);
  });

  it('drops to silence on dying sequence and transitions to mournful defeat piano on gameover', () => {
    const dying = resolveMusicCue(makeSnap({ phase: 'dying' }));
    const over = resolveMusicCue(makeSnap({ phase: 'gameover' }));

    expect(dying.cue).toBe('silence');
    expect(dying.crossfadeSec).toBeLessThan(0.7);
    expect(over.cue).toBe('defeat');
    expect(over.senseMuffled).toBe(false);
  });

  it('applies underwater lowpass + 1-4-3 heartbeat when [3] musicbox is gifted away during run, but keeps title/reunion/defeat clear', () => {
    const battleLostBox = resolveMusicCue(
      makeSnap({ phase: 'playing', stageId: 'village', musicboxActive: false })
    );
    expect(battleLostBox.senseMuffled).toBe(true);
    expect(battleLostBox.heartbeatActive).toBe(true);
    expect(battleLostBox.heartbeatGain).toBeGreaterThan(0.5);

    const defeatLostBox = resolveMusicCue(makeSnap({ phase: 'gameover', musicboxActive: false }));
    expect(defeatLostBox.senseMuffled).toBe(false);
  });

  it('exposes complete metadata & prefetch neighbors for all 9 playable BGM assets and runs safely in headless Node', async () => {
    const fsMod = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as {
      existsSync: (p: URL) => boolean;
      statSync: (p: URL) => { size: number };
    };

    const keys = Object.keys(MUSIC_TRACK_META) as Array<keyof typeof MUSIC_TRACK_META>;
    expect(keys.length).toBe(9);
    for (const k of keys) {
      const meta = MUSIC_TRACK_META[k];
      const diskUrl = new URL(`../../public/${meta.url.replace(/^\.\//, '')}`, import.meta.url);
      expect(fsMod.existsSync(diskUrl), `Missing audio asset ${diskUrl.href}`).toBe(true);
      expect(fsMod.statSync(diskUrl).size).toBeGreaterThan(500_000);
      expect(getPrefetchCueIds(k).length).toBeGreaterThan(0);
    }

    // Headless Node safety & GameWorld snapshot wiring
    const engine = new SoundEngine();
    engine.unlock();
    engine.setBgmVolume(0.65);
    engine.setSfxVolume(0.75);
    expect(engine.toggleMute()).toBe(true);
    expect(engine.toggleMute()).toBe(false);
    engine.playBossIntro();
    engine.playPortalOpen();
    engine.playImpactPunch('heavy');
    engine.playPlayerDeath();
    engine.playUiHover();
    engine.playUiConfirm();

    const world = new GameWorld();
    const snapTitle = world.getMusicSceneSnapshot();
    expect(resolveMusicCue(snapTitle).cue).toBe('title');

    world.startNewRun(false);
    world.beginWave(1);
    expect(resolveMusicCue(world.getMusicSceneSnapshot()).cue).toBe('battle_early');

    world.openStagePortal();
    expect(resolveMusicCue(world.getMusicSceneSnapshot()).cue).toBe('campfire');

    world.beginWave(4);
    expect(resolveMusicCue(world.getMusicSceneSnapshot()).cue).toBe('battle_late');

    world.beginWave(world.maxWaves + 1);
    expect(resolveMusicCue(world.getMusicSceneSnapshot()).cue).toBe('finale_boss');

    world.enterFinalePhase2();
    expect(resolveMusicCue(world.getMusicSceneSnapshot()).cue).toBe('sacrifice');

    world.triggerFinaleHeartSupernova();
    expect(resolveMusicCue(world.getMusicSceneSnapshot()).cue).toBe('dawn_reunion');

    world.enterVictoryCurtain();
    expect(resolveMusicCue(world.getMusicSceneSnapshot()).cue).toBe('dawn_reunion');
  });
});
