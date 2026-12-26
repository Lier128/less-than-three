export interface GameSprites {
  arenaVillageColor: HTMLImageElement | null;
  arenaVillageSketch: HTMLImageElement | null;
  arenaPineColor: HTMLImageElement | null;
  arenaPineSketch: HTMLImageElement | null;
  arenaLakeColor: HTMLImageElement | null;
  arenaLakeSketch: HTMLImageElement | null;
  arenaBridgeColor: HTMLImageElement | null;
  arenaBridgeSketch: HTMLImageElement | null;
  arenaRidgeColor: HTMLImageElement | null;
  arenaRidgeSketch: HTMLImageElement | null;
  arenaFinaleColor: HTMLImageElement | null;
  arenaFinaleSketch: HTMLImageElement | null;
  unit143: HTMLImageElement | null;
  unit143Robot: HTMLImageElement | null;
  unit143Sheet: HTMLImageElement | null;
  slime: HTMLImageElement | null;
  slimeSheet: HTMLImageElement | null;
  scissorCrab: HTMLImageElement | null;
  wisp: HTMLImageElement | null;
  wispSheet: HTMLImageElement | null;
  frostRhino: HTMLImageElement | null;
  frostPriest: HTMLImageElement | null;
  frostPriestSheet: HTMLImageElement | null;
  splitSnowball: HTMLImageElement | null;
  splitSnowballSheet: HTMLImageElement | null;
  icicleCaster: HTMLImageElement | null;
  tailorSpider: HTMLImageElement | null;
  fireEaterYeti: HTMLImageElement | null;
  fireEaterYetiSheet: HTMLImageElement | null;
  abyssalIceEel: HTMLImageElement | null;
  avalancheWarden: HTMLImageElement | null;
  snowRoller: HTMLImageElement | null;
  pineBurrower: HTMLImageElement | null;
  lanternMoth: HTMLImageElement | null;
  iceSkaterWraith: HTMLImageElement | null;
  glacierTurtle: HTMLImageElement | null;
  glacierTurtleFlipped: HTMLImageElement | null;
  clockworkHound: HTMLImageElement | null;
  pendulumGolem: HTMLImageElement | null;
  stormHerald: HTMLImageElement | null;
  mirrorHusk: HTMLImageElement | null;
  villager: HTMLImageElement | null;
  sleepingGirl: HTMLImageElement | null;
  awakenedGirl: HTMLImageElement | null;
  campfire: HTMLImageElement | null;
  bossColossus: HTMLImageElement | null;
  scarfTile: HTMLImageElement | null;
  scarfTail: HTMLImageElement | null;
  scarfTileFire: HTMLImageElement | null;
  scarfTailFire: HTMLImageElement | null;
}

export const sprites: GameSprites = {
  arenaVillageColor: null,
  arenaVillageSketch: null,
  arenaPineColor: null,
  arenaPineSketch: null,
  arenaLakeColor: null,
  arenaLakeSketch: null,
  arenaBridgeColor: null,
  arenaBridgeSketch: null,
  arenaRidgeColor: null,
  arenaRidgeSketch: null,
  arenaFinaleColor: null,
  arenaFinaleSketch: null,
  unit143: null,
  unit143Robot: null,
  unit143Sheet: null,
  slime: null,
  slimeSheet: null,
  scissorCrab: null,
  wisp: null,
  wispSheet: null,
  frostRhino: null,
  frostPriest: null,
  frostPriestSheet: null,
  splitSnowball: null,
  splitSnowballSheet: null,
  icicleCaster: null,
  tailorSpider: null,
  fireEaterYeti: null,
  fireEaterYetiSheet: null,
  abyssalIceEel: null,
  avalancheWarden: null,
  snowRoller: null,
  pineBurrower: null,
  lanternMoth: null,
  iceSkaterWraith: null,
  glacierTurtle: null,
  glacierTurtleFlipped: null,
  clockworkHound: null,
  pendulumGolem: null,
  stormHerald: null,
  mirrorHusk: null,
  villager: null,
  sleepingGirl: null,
  awakenedGirl: null,
  campfire: null,
  bossColossus: null,
  scarfTile: null,
  scarfTail: null,
  scarfTileFire: null,
  scarfTailFire: null,
};

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function preloadAllAssets(): Promise<void> {
  const entries: Array<[keyof GameSprites, string]> = [
    ['arenaVillageColor', './assets/arena_village_color.jpg'],
    ['arenaVillageSketch', './assets/arena_village_sketch.jpg'],
    ['arenaPineColor', './assets/arena_pine_forest_color.jpg'],
    ['arenaPineSketch', './assets/arena_pine_forest_sketch.jpg'],
    ['arenaLakeColor', './assets/arena_frozen_lake_color.jpg'],
    ['arenaLakeSketch', './assets/arena_frozen_lake_sketch.jpg'],
    ['arenaBridgeColor', './assets/arena_clocktower_bridge_color.jpg'],
    ['arenaBridgeSketch', './assets/arena_clocktower_bridge_sketch.jpg'],
    ['arenaRidgeColor', './assets/arena_blizzard_ridge_color.jpg'],
    ['arenaRidgeSketch', './assets/arena_blizzard_ridge_sketch.jpg'],
    ['arenaFinaleColor', './assets/arena_finale_color.jpg'],
    ['arenaFinaleSketch', './assets/arena_finale_sketch.jpg'],
    ['unit143', './assets/sprites/unit143.png'],
    ['unit143Robot', './assets/sprites/unit143_robot.png'],
    ['unit143Sheet', './assets/sprites/unit143_sheet.png'],
    ['slime', './assets/sprites/slime.png'],
    ['slimeSheet', './assets/sprites/slime_sheet.png'],
    ['scissorCrab', './assets/sprites/scissor_crab.png'],
    ['wisp', './assets/sprites/wisp.png'],
    ['wispSheet', './assets/sprites/wisp_sheet.png'],
    ['frostRhino', './assets/sprites/frost_rhino.png'],
    ['frostPriest', './assets/sprites/frost_priest.png'],
    ['frostPriestSheet', './assets/sprites/frost_priest_sheet.png'],
    ['splitSnowball', './assets/sprites/split_snowball.png'],
    ['splitSnowballSheet', './assets/sprites/split_snowball_sheet.png'],
    ['icicleCaster', './assets/sprites/icicle_caster.png'],
    ['tailorSpider', './assets/sprites/tailor_spider.png'],
    ['fireEaterYeti', './assets/sprites/fire_eater_yeti.png'],
    ['fireEaterYetiSheet', './assets/sprites/fire_eater_yeti_sheet.png'],
    ['abyssalIceEel', './assets/sprites/abyssal_ice_eel.png'],
    ['avalancheWarden', './assets/sprites/avalanche_warden.png'],
    ['snowRoller', './assets/sprites/snow_roller.png'],
    ['pineBurrower', './assets/sprites/pine_burrower.png'],
    ['lanternMoth', './assets/sprites/lantern_moth.png'],
    ['iceSkaterWraith', './assets/sprites/ice_skater_wraith.png'],
    ['glacierTurtle', './assets/sprites/glacier_turtle.png'],
    ['glacierTurtleFlipped', './assets/sprites/glacier_turtle_flipped.png'],
    ['clockworkHound', './assets/sprites/clockwork_hound.png'],
    ['pendulumGolem', './assets/sprites/pendulum_golem.png'],
    ['stormHerald', './assets/sprites/storm_herald.png'],
    ['mirrorHusk', './assets/sprites/mirror_husk.png'],
    ['villager', './assets/sprites/villager.png'],
    ['sleepingGirl', './assets/sprites/sleeping_girl.png'],
    ['awakenedGirl', './assets/sprites/awakened_girl.png'],
    ['campfire', './assets/sprites/campfire.png'],
    ['bossColossus', './assets/sprites/boss_colossus.png'],
    ['scarfTile', './assets/sprites/scarf_tile.png'],
    ['scarfTail', './assets/sprites/scarf_tail.png'],
    ['scarfTileFire', './assets/sprites/scarf_tile_fire.png'],
    ['scarfTailFire', './assets/sprites/scarf_tail_fire.png'],
  ];

  await Promise.all(
    entries.map(async ([key, url]) => {
      sprites[key] = await loadImg(url);
    })
  );

  // 预热海克斯三阶定制卡框与 16 枚天赋像素图标（不阻塞主界面首帧，开牌零闪烁）
  const warmUiUrls = [
    './assets/ui/card_silver_frame.png',
    './assets/ui/card_gold_frame.png',
    './assets/ui/card_prismatic_frame.png',
    './assets/augments/ember_thread.png',
    './assets/augments/prism_canvas.png',
    './assets/augments/volt_spool.png',
    './assets/augments/echo_knot.png',
    './assets/augments/clockwork_stars.png',
    './assets/augments/frost_braid.png',
    './assets/augments/campfire_rekindle.png',
    './assets/augments/swift_shuttle.png',
    './assets/augments/thorn_weave.png',
    './assets/augments/harmonic_tether.png',
    './assets/augments/shepherd_cord.png',
    './assets/augments/pillar_compass.png',
    './assets/augments/spring_coil_fist.png',
    './assets/augments/wall_breaker_slam.png',
    './assets/augments/five_needle_loom.png',
    './assets/augments/barbed_recall.png',
  ];
  for (const url of warmUiUrls) {
    const img = new Image();
    img.src = url;
  }
}
