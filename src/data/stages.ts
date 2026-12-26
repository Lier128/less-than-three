import { ArenaBounds, StageDef, StageId, Vec2 } from '../types';

export const DEFAULT_ARENA_BOUNDS: ArenaBounds = {
  minX: 115,
  maxX: 1165,
  minY: 118,
  maxY: 602,
};

export function getStageBounds(stage: StageDef): ArenaBounds {
  return stage.arenaBounds ?? DEFAULT_ARENA_BOUNDS;
}

export const STAGE_DEFS: Record<StageId, StageDef> = {
  village: {
    id: 'village',
    name: '雪镇广场',
    subtitle: '第 1 夜 · 暖灯旧街',
    shortTag: '开阔热身',
    difficultyStars: 1,
    mechanicHint: '开阔冰面 · 熟悉画圈、破冰救人与借火融甲',
    pillars: [],
    windZones: [],
    campfireCount: 2,
  },
  pine_forest: {
    id: 'pine_forest',
    name: '冰封松林驿站',
    subtitle: '第 2 夜 · 绕柱护火',
    shortTag: '松柱 · 护火战',
    difficultyStars: 2,
    mechanicHint: '雪松灯柱绕线合环 +25% · 吞火霜兽将抢吃火堆并守门！',
    pillars: [
      { x: 375, y: 245, radius: 26, kind: 'lantern_post' },
      { x: 905, y: 245, radius: 26, kind: 'lantern_post' },
      { x: 375, y: 475, radius: 26, kind: 'lantern_post' },
      { x: 905, y: 475, radius: 26, kind: 'lantern_post' },
    ],
    windZones: [],
    campfireCount: 2,
    miniBossKind: 'fire_eater_yeti',
  },
  frozen_lake: {
    id: 'frozen_lake',
    name: '暗裂冰湖',
    subtitle: '第 3 夜 · 强风裂冰',
    shortTag: '强风 · 薄冰裂隙',
    difficultyStars: 3,
    mechanicHint: '极风顺行 +45% / 逆行 -35% · 躲开周期喷发的薄冰裂隙！',
    pillars: [],
    windZones: [
      { x: 180, y: 170, w: 920, h: 125, fx: 1, fy: 0 },
      { x: 180, y: 425, w: 920, h: 125, fx: -1, fy: 0 },
    ],
    campfireCount: 2,
    hasIceCracks: true,
  },
  clocktower_bridge: {
    id: 'clocktower_bridge',
    name: '极夜钟楼古桥',
    subtitle: '第 4 夜 · 窄道断线',
    shortTag: '窄桥 · 实体冰丝',
    difficultyStars: 4,
    mechanicHint: '古桥护栏收窄通道 · 裁缝蛛王拉起减速断线冰丝墙守门！',
    pillars: [
      { x: 640, y: 235, radius: 38, kind: 'stone_pier' },
      { x: 640, y: 485, radius: 38, kind: 'stone_pier' },
    ],
    windZones: [],
    campfireCount: 2,
    miniBossKind: 'tailor_spider',
    arenaBounds: {
      minX: 115,
      maxX: 1165,
      minY: 162,
      maxY: 558,
    },
  },
  observatory: {
    id: 'observatory',
    name: '山顶星穹天文台',
    subtitle: '终夜 · 致长夜尽头的她',
    shortTag: '星穹终局',
    difficultyStars: 5,
    mechanicHint: '守护沉睡的她 · 可迎风冲入寒潮替她挡风',
    pillars: [],
    windZones: [],
    campfireCount: 0,
  },
};

export function getStageForWave(wave: number, maxWaves: number, quickMode: boolean): StageDef {
  if (wave > maxWaves) return STAGE_DEFS.observatory;
  if (quickMode) {
    // 3 夜速通完整体验明显阶梯：雪镇热身(★) → 松林护火吞火兽(★★) → 古桥窄道裁缝蛛(★★★★) → 山顶终局
    if (wave === 1) return STAGE_DEFS.village;
    if (wave === 2) return STAGE_DEFS.pine_forest;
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
      // 第 5 夜：绝岭风雪前哨 —— 极风 + 薄冰裂隙 + 双柱掩体 + 压轴守门巨兽！
      return {
        ...STAGE_DEFS.frozen_lake,
        name: '绝岭风雪前哨',
        subtitle: '第 5 夜 · 登顶终考',
        shortTag: '极风 · 裂冰 · 终考',
        difficultyStars: 5,
        mechanicHint: '极风 + 薄冰裂隙 + 精英狂潮 · 击溃守门巨兽直抵山顶！',
        pillars: [
          { x: 425, y: 360, radius: 28, kind: 'lantern_post' },
          { x: 855, y: 360, radius: 28, kind: 'lantern_post' },
        ],
        miniBossKind: 'fire_eater_yeti',
        hasIceCracks: true,
      };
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
 * 圆形实体对舞台柱子/桥墩的平滑碰撞推出
 */
export function resolvePillarCollisions(pos: Vec2, entityRadius: number, stage: StageDef): void {
  for (const p of stage.pillars) {
    const dx = pos.x - p.x;
    const dy = pos.y - p.y;
    const d = Math.hypot(dx, dy);
    const minD = entityRadius + p.radius;
    if (d < minD) {
      const nx = d > 0.001 ? dx / d : 1;
      const ny = d > 0.001 ? dy / d : 0;
      pos.x = p.x + nx * minD;
      pos.y = p.y + ny * minD;
    }
  }
}
