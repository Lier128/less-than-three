export interface GameSprites {
  arenaVillageColor: HTMLImageElement | null;
  arenaVillageSketch: HTMLImageElement | null;
  arenaFinaleColor: HTMLImageElement | null;
  arenaFinaleSketch: HTMLImageElement | null;
  unit143: HTMLImageElement | null;
  slime: HTMLImageElement | null;
  scissorCrab: HTMLImageElement | null;
  wisp: HTMLImageElement | null;
  villager: HTMLImageElement | null;
  sleepingGirl: HTMLImageElement | null;
  campfire: HTMLImageElement | null;
  bossColossus: HTMLImageElement | null;
}

export const sprites: GameSprites = {
  arenaVillageColor: null,
  arenaVillageSketch: null,
  arenaFinaleColor: null,
  arenaFinaleSketch: null,
  unit143: null,
  slime: null,
  scissorCrab: null,
  wisp: null,
  villager: null,
  sleepingGirl: null,
  campfire: null,
  bossColossus: null,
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
    ['arenaFinaleColor', './assets/arena_finale_color.jpg'],
    ['arenaFinaleSketch', './assets/arena_finale_sketch.jpg'],
    ['unit143', './assets/sprites/unit143.png'],
    ['slime', './assets/sprites/slime.png'],
    ['scissorCrab', './assets/sprites/scissor_crab.png'],
    ['wisp', './assets/sprites/wisp.png'],
    ['villager', './assets/sprites/villager.png'],
    ['sleepingGirl', './assets/sprites/sleeping_girl.png'],
    ['campfire', './assets/sprites/campfire.png'],
    ['bossColossus', './assets/sprites/boss_colossus.png'],
  ];

  await Promise.all(
    entries.map(async ([key, url]) => {
      sprites[key] = await loadImg(url);
    })
  );
}
