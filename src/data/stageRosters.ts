import { EnemyKind, StageId } from '../types';

export interface StageRosterConfig {
  initialEnemies: number;
  spawnInterval: number;
  maxEnemies: number;
  /** 本张地图需清空的常规刷怪总预算（不含守关小 Boss 与分裂子体） */
  totalSpawnBudget: number;
  doubleSpawnChance: number;
  hpScale: number;
  speedScale: number;
  /** 本关专属生态刷怪池（一关一生态，彻底告别大锅炖！） */
  weights: Partial<Record<EnemyKind, number>>;
  /** 部分特殊高威胁怪的同屏上限 */
  caps?: Partial<Record<EnemyKind, number>>;
}

/**
 * 按舞台 ID 与波次生成专属生态刷怪配置：
 * - village          : 史莱姆 + 裂影雪团 + 滚雪球小妖（教学与爽感启蒙）
 * - pine_forest      : 雪灵 + 霜壳重犀 + 钻雪雪貂 + 食火寒蛾（障碍绕桩 + 护灯）
 * - frozen_lake      : 冰刃滑行者 + 折射冰镜龟 + 霜锥投射灵 + 霜铃歌者（漂移 + 破冰坠湖）
 * - clocktower_bridge: 剪刀蟹 + 发条双子冰犬 + 报时铜傀 + 霜铃歌者（窄桥断线 + 铜盾卡位）
 * - blizzard_ridge   : 风雪唤潮者 + 拟态残响机兵 + 精选高阶精英混编（暴雪终考）
 * - observatory      : 终局山顶风灵与精英寒潮
 */
export function getStageRosterConfig(stageId: StageId, waveNum: number): StageRosterConfig {
  const waveHpBoost = Math.max(0, waveNum - 1);
  switch (stageId) {
    case 'village':
      return {
        initialEnemies: 3,
        spawnInterval: 2.15,
        maxEnemies: 10,
        totalSpawnBudget: 12,
        doubleSpawnChance: 0.1,
        hpScale: 0.88,
        speedScale: 0.88,
        weights: {
          slime: 0.48,
          split_snowball: 0.22,
          snow_roller: 0.3,
        },
        caps: { snow_roller: 2, split_snowball: 2 },
      };

    case 'pine_forest':
      return {
        initialEnemies: 5,
        spawnInterval: 1.72,
        maxEnemies: 14,
        totalSpawnBudget: 15,
        doubleSpawnChance: 0.26,
        hpScale: 1.24 + waveHpBoost * 0.08,
        speedScale: 1.12,
        weights: {
          wisp: 0.2,
          frost_rhino: 0.24,
          pine_burrower: 0.3,
          lantern_moth: 0.26,
        },
        caps: { frost_rhino: 3, pine_burrower: 3, lantern_moth: 4 },
      };

    case 'frozen_lake':
      return {
        initialEnemies: 6,
        spawnInterval: 1.52,
        maxEnemies: 16,
        totalSpawnBudget: 17,
        doubleSpawnChance: 0.34,
        hpScale: 1.5 + Math.max(0, waveNum - 2) * 0.14,
        speedScale: 1.22,
        weights: {
          ice_skater_wraith: 0.32,
          glacier_turtle: 0.26,
          icicle_caster: 0.24,
          frost_priest: 0.18,
        },
        caps: { glacier_turtle: 3, frost_priest: 2, icicle_caster: 4 },
      };

    case 'clocktower_bridge':
      return {
        initialEnemies: 6,
        spawnInterval: 1.38,
        maxEnemies: 18,
        totalSpawnBudget: 19,
        doubleSpawnChance: 0.42,
        hpScale: 1.84 + Math.max(0, waveNum - 3) * 0.18,
        speedScale: 1.32,
        weights: {
          scissor_crab: 0.24,
          clockwork_hound: 0.3,
          pendulum_golem: 0.28,
          frost_priest: 0.18,
        },
        caps: { scissor_crab: 2, pendulum_golem: 3, frost_priest: 2, clockwork_hound: 4 },
      };

    case 'blizzard_ridge':
      return {
        initialEnemies: 7,
        spawnInterval: 1.22,
        maxEnemies: 20,
        totalSpawnBudget: 21,
        doubleSpawnChance: 0.5,
        hpScale: 2.36 + Math.max(0, waveNum - 5) * 0.32,
        speedScale: 1.44,
        weights: {
          storm_herald: 0.24,
          mirror_husk: 0.24,
          frost_rhino: 0.18,
          icicle_caster: 0.18,
          frost_priest: 0.16,
        },
        caps: { storm_herald: 2, mirror_husk: 3, frost_priest: 2, frost_rhino: 3 },
      };

    case 'observatory':
    default:
      return {
        initialEnemies: 5,
        spawnInterval: 1.15,
        maxEnemies: 18,
        totalSpawnBudget: 999,
        doubleSpawnChance: 0.52,
        hpScale: 2.35,
        speedScale: 1.42,
        weights: {
          ice_skater_wraith: 0.24,
          icicle_caster: 0.22,
          mirror_husk: 0.18,
          frost_rhino: 0.14,
          scissor_crab: 0.12,
          frost_priest: 0.1,
        },
        caps: { scissor_crab: 2, mirror_husk: 2, frost_rhino: 2, frost_priest: 2 },
      };
  }
}
