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
        initialEnemies: 4,
        spawnInterval: 1.82,
        maxEnemies: 12,
        totalSpawnBudget: 20,
        doubleSpawnChance: 0.22,
        hpScale: 1.08,
        speedScale: 0.98,
        weights: {
          slime: 0.34,
          split_snowball: 0.22,
          snow_roller: 0.26,
          frost_bomber: 0.18,
        },
        caps: { snow_roller: 3, split_snowball: 3, frost_bomber: 2 },
      };

    case 'pine_forest':
      return {
        initialEnemies: 6,
        spawnInterval: 1.5,
        maxEnemies: 16,
        totalSpawnBudget: 26,
        doubleSpawnChance: 0.34,
        hpScale: 1.48 + waveHpBoost * 0.1,
        speedScale: 1.18,
        weights: {
          wisp: 0.16,
          frost_rhino: 0.22,
          pine_burrower: 0.24,
          lantern_moth: 0.2,
          frost_bomber: 0.18,
        },
        caps: { frost_rhino: 3, pine_burrower: 3, lantern_moth: 4, frost_bomber: 3 },
      };

    case 'frozen_lake':
      return {
        initialEnemies: 7,
        spawnInterval: 1.36,
        maxEnemies: 18,
        totalSpawnBudget: 30,
        doubleSpawnChance: 0.42,
        hpScale: 1.84 + Math.max(0, waveNum - 2) * 0.16,
        speedScale: 1.28,
        weights: {
          ice_skater_wraith: 0.24,
          glacier_turtle: 0.2,
          icicle_caster: 0.2,
          frost_priest: 0.16,
          prism_weaver: 0.2,
        },
        caps: { glacier_turtle: 3, frost_priest: 2, icicle_caster: 4, prism_weaver: 3 },
      };

    case 'clocktower_bridge':
      return {
        initialEnemies: 7,
        spawnInterval: 1.24,
        maxEnemies: 20,
        totalSpawnBudget: 34,
        doubleSpawnChance: 0.48,
        hpScale: 2.24 + Math.max(0, waveNum - 3) * 0.2,
        speedScale: 1.36,
        weights: {
          scissor_crab: 0.2,
          clockwork_hound: 0.24,
          pendulum_golem: 0.22,
          frost_priest: 0.14,
          prism_weaver: 0.2,
        },
        caps: { scissor_crab: 3, pendulum_golem: 3, frost_priest: 2, clockwork_hound: 4, prism_weaver: 3 },
      };

    case 'blizzard_ridge':
      return {
        initialEnemies: 8,
        spawnInterval: 1.12,
        maxEnemies: 22,
        totalSpawnBudget: 38,
        doubleSpawnChance: 0.56,
        hpScale: 2.82 + Math.max(0, waveNum - 5) * 0.34,
        speedScale: 1.48,
        weights: {
          storm_herald: 0.18,
          mirror_husk: 0.2,
          frost_rhino: 0.14,
          icicle_caster: 0.14,
          frost_bomber: 0.17,
          prism_weaver: 0.17,
        },
        caps: { storm_herald: 2, mirror_husk: 3, frost_rhino: 3, frost_bomber: 3, prism_weaver: 3 },
      };

    case 'observatory':
    default:
      return {
        initialEnemies: 6,
        spawnInterval: 1.18,
        maxEnemies: 18,
        totalSpawnBudget: 999,
        doubleSpawnChance: 0.56,
        hpScale: 2.75,
        speedScale: 1.46,
        weights: {
          ice_skater_wraith: 0.2,
          icicle_caster: 0.18,
          mirror_husk: 0.16,
          frost_bomber: 0.18,
          prism_weaver: 0.16,
          frost_priest: 0.12,
        },
        caps: { mirror_husk: 2, frost_bomber: 3, prism_weaver: 2, frost_priest: 2 },
      };
  }
}
