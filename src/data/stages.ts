import { ArenaBounds, StageDef, StageId, StageWindZone, Vec2 } from '../types';

export const DEFAULT_ARENA_BOUNDS: ArenaBounds = {
  minX: 115,
  maxX: 1165,
  minY: 118,
  maxY: 602,
};

export function getStageBounds(stage: StageDef): ArenaBounds {
  return stage.arenaBounds ?? DEFAULT_ARENA_BOUNDS;
}

/** 冰湖 3 套轮转动态极风带布局（敌我双向受力） */
export const FROZEN_LAKE_WIND_MODES: StageWindZone[][] = [
  // 模式 0：南北双对流高速道
  [
    { x: 175, y: 155, w: 930, h: 130, fx: 1, fy: 0 },
    { x: 175, y: 435, w: 930, h: 130, fx: -1, fy: 0 },
  ],
  // 模式 1：顺时针环湖漩涡风
  [
    { x: 240, y: 140, w: 800, h: 115, fx: 1, fy: 0.14 },
    { x: 920, y: 185, w: 185, h: 350, fx: -0.14, fy: 1 },
    { x: 240, y: 465, w: 800, h: 115, fx: -1, fy: -0.14 },
    { x: 175, y: 185, w: 185, h: 350, fx: 0.14, fy: -1 },
  ],
  // 模式 2：斜向穿湖急风
  [
    { x: 195, y: 165, w: 890, h: 170, fx: 0.86, fy: 0.5 },
    { x: 195, y: 385, w: 890, h: 170, fx: -0.86, fy: -0.5 },
  ],
];

export const STAGE_DEFS: Record<StageId, StageDef> = {
  village: {
    id: 'village',
    name: '雪镇广场',
    subtitle: '第 1 夜 · 暖灯旧街',
    shortTag: '暖灯塔 · 霜灯钟守',
    difficultyStars: 1,
    mechanicHint: '借篝火点亮广场暖灯，掀雪堆冲散怪群，留意守夜的霜灯钟守',
    summitDistanceLabel: '距山顶 4.2 km',
    nightMemoryTape: '出厂录音 #01：你胸口只有三格热能，别乱分给别人，会冻停的。',
    pillars: [],
    windZones: [],
    campfireCount: 2,
    miniBossKind: 'lantern_warden',
    hasHearthBeacon: true,
    snowdriftCoords: [
      { x: 325, y: 245 },
      { x: 955, y: 245 },
      { x: 640, y: 500 },
    ],
  },
  pine_forest: {
    id: 'pine_forest',
    name: '冰封松林驿站',
    subtitle: '第 2 夜 · 灯阵松林',
    shortTag: '灯柱火索 · 吞火霜兽',
    difficultyStars: 2,
    mechanicHint: '点亮两根松柱连起暖金火索，把重犀引去撞柱震雪，小心吞火兽抢火',
    summitDistanceLabel: '距山顶 2.9 km',
    nightMemoryTape: '出厂录音 #14：把煤油灯和调色盘装进去了，冬天太白，怕你走丢。',
    pillars: [
      { x: 375, y: 245, radius: 26, kind: 'lantern_post' },
      { x: 905, y: 245, radius: 26, kind: 'lantern_post' },
      { x: 375, y: 475, radius: 26, kind: 'lantern_post' },
      { x: 905, y: 475, radius: 26, kind: 'lantern_post' },
    ],
    windZones: [],
    campfireCount: 2,
    miniBossKind: 'fire_eater_yeti',
    bushCoords: [
      { x: 240, y: 360 },
      { x: 1040, y: 360 },
    ],
  },
  frozen_lake: {
    id: 'frozen_lake',
    name: '暗裂冰湖',
    subtitle: '第 3 夜 · 狂风冰窟',
    shortTag: '轮转风带 · 裂湖寒螭',
    difficultyStars: 3,
    mechanicHint: '强风每隔片刻换向，炸塌薄冰让怪物坠湖，等寒螭破冰时迎面反打',
    summitDistanceLabel: '距山顶 1.8 km',
    nightMemoryTape: '出厂录音 #43：如果风雪太大、我又睡着了，就系紧红围巾，先顾好自己。',
    pillars: [],
    windZones: FROZEN_LAKE_WIND_MODES[0],
    campfireCount: 2,
    hasIceCracks: true,
    miniBossKind: 'abyssal_ice_eel',
    thinIceCoords: [
      { x: 390, y: 355, radius: 66 },
      { x: 640, y: 295, radius: 68 },
      { x: 890, y: 365, radius: 66 },
    ],
  },
  clocktower_bridge: {
    id: 'clocktower_bridge',
    name: '极夜钟楼古桥',
    subtitle: '第 4 夜 · 钟摆窄桥',
    shortTag: '裁缝蛛王 · 镜影自战',
    difficultyStars: 4,
    mechanicHint: '把怪轰出护栏缺口坠桥，借巨钟摆锤斩丝，准备迎战镜中的另一个自己',
    summitDistanceLabel: '距山顶 0.9 km',
    nightMemoryTape: '出厂录音 #143：别总问编号的意思。等你学会把舍不得的东西分出去，就明白了。',
    pillars: [
      { x: 640, y: 238, radius: 36, kind: 'stone_pier' },
      { x: 640, y: 482, radius: 36, kind: 'stone_pier' },
    ],
    windZones: [],
    campfireCount: 2,
    miniBossKind: 'tailor_spider',
    secondMiniBossKind: 'mirror_self',
    arenaBounds: {
      minX: 115,
      maxX: 1165,
      minY: 162,
      maxY: 558,
    },
    bridgeGaps: [
      { x: 370, width: 145, edge: 'top' },
      { x: 910, width: 145, edge: 'top' },
      { x: 370, width: 145, edge: 'bottom' },
      { x: 910, width: 145, edge: 'bottom' },
    ],
    hasPendulum: true,
    gearPads: [
      { x: 485, y: 360, radius: 44, spinDir: 1 },
      { x: 795, y: 360, radius: 44, spinDir: -1 },
    ],
  },
  blizzard_ridge: {
    id: 'blizzard_ridge',
    name: '绝岭风雪前哨',
    subtitle: '第 5 夜 · 双首登顶',
    shortTag: '雪崩巨像 · 霜镰双首',
    difficultyStars: 5,
    mechanicHint: '暴雪期靠亮塔暖身，震落岩檐放雪崩，在绝岭击破巨像与双镰行刑官',
    summitDistanceLabel: '距山顶 0.3 km',
    nightMemoryTape: '录音中断。正北三百米检测到熟悉心跳，继续上山。',
    pillars: [
      { x: 640, y: 238, radius: 28, kind: 'heat_beacon' },
      { x: 390, y: 468, radius: 28, kind: 'heat_beacon' },
      { x: 890, y: 468, radius: 28, kind: 'heat_beacon' },
    ],
    windZones: [],
    campfireCount: 1,
    miniBossKind: 'avalanche_warden',
    secondMiniBossKind: 'frost_executioner',
    hasIceCracks: true,
    hasBlizzardCycle: true,
    avalancheLedges: [
      { x: 430, y: 126, width: 165 },
      { x: 850, y: 126, width: 165 },
    ],
  },
  observatory: {
    id: 'observatory',
    name: '山顶星穹天文台',
    subtitle: '终夜 · 醒来之前',
    shortTag: '三阶圣像 · 星盘破晓',
    difficultyStars: 5,
    mechanicHint: '替她迎风挡下寒潮，点亮三枚星辰透镜，击碎三阶段永冬圣像',
    summitDistanceLabel: '山顶 · 0.0 km',
    nightMemoryTape: '到了。不管还剩几件零件，我把春天带回来了。',
    pillars: [],
    windZones: [],
    campfireCount: 0,
  },
};

export interface TestStageOption {
  stageId: StageId;
  wave: number;
  nightLabel: string;
  name: string;
  bossNote: string;
  stars: number;
}

export const TEST_STAGE_OPTIONS: ReadonlyArray<TestStageOption> = [
  {
    stageId: 'village',
    wave: 1,
    nightLabel: '第 1 夜',
    name: STAGE_DEFS.village.name,
    bossNote: '守关 · 霜灯钟守',
    stars: 1,
  },
  {
    stageId: 'pine_forest',
    wave: 2,
    nightLabel: '第 2 夜',
    name: STAGE_DEFS.pine_forest.name,
    bossNote: '守关 · 吞火霜兽',
    stars: 2,
  },
  {
    stageId: 'frozen_lake',
    wave: 3,
    nightLabel: '第 3 夜',
    name: STAGE_DEFS.frozen_lake.name,
    bossNote: '守关 · 裂湖寒螭',
    stars: 3,
  },
  {
    stageId: 'clocktower_bridge',
    wave: 4,
    nightLabel: '第 4 夜',
    name: STAGE_DEFS.clocktower_bridge.name,
    bossNote: '双王 · 蛛王 / 镜影',
    stars: 4,
  },
  {
    stageId: 'blizzard_ridge',
    wave: 5,
    nightLabel: '第 5 夜',
    name: STAGE_DEFS.blizzard_ridge.name,
    bossNote: '双王 · 巨像 / 霜镰',
    stars: 5,
  },
  {
    stageId: 'observatory',
    wave: 6,
    nightLabel: '终夜 Boss',
    name: STAGE_DEFS.observatory.name,
    bossNote: '三阶 · 永冬时钟圣像',
    stars: 5,
  },
];

export function getWaveForTestStage(stageId: StageId): number {
  return TEST_STAGE_OPTIONS.find((opt) => opt.stageId === stageId)?.wave ?? 1;
}

export function getStageForWave(wave: number, maxWaves: number, quickMode: boolean): StageDef {
  if (wave > maxWaves) return STAGE_DEFS.observatory;
  if (quickMode) {
    // 3 夜评委速通完整展示三套截然不同的地形与专属小 Boss：
    // 雪镇传火滚雪球(★) → 暗裂冰湖风带冰窟+巨鳗(★★★) → 钟楼古桥摆锤坠桥+裁缝蛛(★★★★) → 山顶星穹终局
    if (wave === 1) return STAGE_DEFS.village;
    if (wave === 2) return STAGE_DEFS.frozen_lake;
    return STAGE_DEFS.clocktower_bridge;
  }
  switch (wave) {
    case 1:
      return STAGE_DEFS.village;
    case 2:
      return STAGE_DEFS.pine_forest;
    case 3:
      return STAGE_DEFS.frozen_lake;
    case 4:
      return STAGE_DEFS.clocktower_bridge;
    default:
      return STAGE_DEFS.blizzard_ridge;
  }
}

/**
 * 为随机篝火/刷怪/旅人寻找远离障碍、边界与其他点的安全坐标（自动尊重古桥窄边界！）
 */
export function findSafeArenaPoint(
  stage: StageDef,
  avoidPoints: Vec2[],
  minAvoidDist: number,
  marginX = 185,
  marginY = 165
): Vec2 {
  const b = getStageBounds(stage);
  const loX = Math.max(b.minX + 36, marginX);
  const hiX = Math.min(b.maxX - 36, 1280 - marginX);
  const loY = Math.max(b.minY + 34, marginY);
  const hiY = Math.min(b.maxY - 34, 720 - marginY);

  for (let tries = 0; tries < 45; tries++) {
    const x = loX + Math.random() * Math.max(40, hiX - loX);
    const y = loY + Math.random() * Math.max(40, hiY - loY);
    let ok = true;
    for (const p of stage.pillars) {
      if (Math.hypot(x - p.x, y - p.y) < p.radius + 78) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    for (const a of avoidPoints) {
      if (Math.hypot(x - a.x, y - a.y) < minAvoidDist) {
        ok = false;
        break;
      }
    }
    if (ok) return { x, y };
  }
  return {
    x: (loX + hiX) * 0.5 + (Math.random() - 0.5) * 180,
    y: (loY + hiY) * 0.5 + (Math.random() - 0.5) * 100,
  };
}

/**
 * 圆形实体对舞台柱子/桥墩的平滑碰撞推出；返回撞上的柱子下标（未撞返回 -1）
 */
export function resolvePillarCollisions(pos: Vec2, entityRadius: number, stage: StageDef): number {
  let hitIdx = -1;
  for (let i = 0; i < stage.pillars.length; i++) {
    const p = stage.pillars[i];
    const dx = pos.x - p.x;
    const dy = pos.y - p.y;
    const d = Math.hypot(dx, dy);
    const minD = entityRadius + p.radius;
    if (d < minD) {
      const nx = d > 0.001 ? dx / d : 1;
      const ny = d > 0.001 ? dy / d : 0;
      pos.x = p.x + nx * minD;
      pos.y = p.y + ny * minD;
      hitIdx = i;
    }
  }
  return hitIdx;
}
