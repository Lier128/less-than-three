export interface Vec2 {
  x: number;
  y: number;
}

export type KeepsakeId =
  | 'lantern'    // [1] 黄铜煤油灯
  | 'palette'    // [2] 水彩调色盘
  | 'musicbox'   // [3] 发条八音盒
  | 'mirror'     // [4] 占星水晶镜
  | 'watch'      // [5] 金色怀表
  | 'diary'      // [6] 羽毛日记本
  | 'map'        // [7] 手绘羊皮图
  | 'pen';       // [8] 白羽钢笔

export type CompanionId =
  | 'match_girl'
  | 'shiba'
  | 'grandpa'
  | 'painter'
  | 'postman'
  | 'sculptor'
  | 'forester'
  | 'diviner';

export type StageId =
  | 'village'
  | 'pine_forest'
  | 'frozen_lake'
  | 'clocktower_bridge'
  | 'blizzard_ridge'
  | 'observatory';

export type BuildDoctrineId =
  | 'weaver'
  | 'iron_fist'
  | 'ember_chain'
  | 'prism_canvas'
  | 'volt_cutter'
  | 'clockwork_turret';

export interface DoctrineDef {
  id: BuildDoctrineId;
  name: string;
  badge: string;
  icon: string;
  accentColor: string;
  usesScarf: boolean;
  tags: SynergyTag[];
  shortSummary: string;
  tierDescs: [string, string, string];
  mixHint: string;
}

export type WeaponFormId =
  | 'loop_scarf'      // 织环 · 冰舞围巾（绕圈统治 1.20× + 左键织步滑闪闭环瞬斩 + 一锅端阶梯收益）
  | 'taut_fist'       // 绷弦 · 缠臂红拳（按住左键减速拉弦蓄力 → 松手定向 110° 扇形重拳 + 撞柱保龄球）
  | 'shuttle_needle'; // 飞梭 · 牵线织针（纯 WASD 双摇杆走位 + 鼠标瞄准左键射针 + 右键随时秒扯收线）

export type WeaveRelicId =
  // 10 枚通用机制改件（跨所有红毛线武器通用，通过组合涌现流派）
  | 'ember_thread'      // 余烬线芯（红线/重砸/扯线挂灼烧融甲并引爆存量灼烧）
  | 'prism_canvas'      // 叠影画布（全彩画布持久 7.5s，新旧相交触发连锁二次爆炸）
  | 'volt_spool'        // 电弧线轴（擦线/冲刺/命中攒电弧，落雷后返还 50% 冲刺冷却）
  | 'echo_knot'         // 回响双结（核心爆破 0.55s 后原地再震爆一次 42% + 破甲）
  | 'clockwork_stars'   // 发条伴星（同行伙伴化作绕身星体，随核心爆破同步齐射并拦弹）
  | 'frost_braid'       // 寒霜编丝（核心爆破冰冻敌人，冰冻怪死亡炸裂 3 枚穿透冰刺）
  | 'campfire_rekindle' // 余灰复燃（爆破路过灰烬篝火立刻复燃 1 薪并扩大火海范围）
  | 'swift_shuttle'     // 极速滑梭（移速 +16%、冲刺冷却 -28%，冲刺穿怪叠电弧与底伤）
  | 'thorn_weave'       // 荆棘织铠（织绒护盾冷却缩至 4s，破盾反震 75 伤害并破甲）
  | 'harmonic_tether'   // 共鸣纺锤（队内每多 1 种不同元素标签，核心爆破增伤 +14% 且范围加宽）
  // 织环专属改造件 (2)
  | 'shepherd_cord'     // 牧羊紧绳（强化红线软墙围牧与消弹范围，踩入自己刚织的全彩暖区提速 +22%）
  | 'pillar_compass'    // 圆规借力（绕柱合环增伤 +20%、立刻刷新冲刺冷却且织绒护盾延至 6s）
  // 绷弦专属改造件 (2)
  | 'spring_coil_fist'  // 超压发条拳（拉弦蓄力提速至 0.45~0.36s、蓄力移速惩罚减半，满蓄微拢前方敌人）
  | 'wall_breaker_slam' // 撞柱崩甲拳（突进重砸击飞增强，将怪轰撞柱子触发大范围震波碎 2 层甲）
  // 飞梭专属改造件 (2)
  | 'five_needle_loom'  // 五针织网（最大插针 3 -> 5，相邻插针间自动拉出灼热绊线减速烫伤敌人）
  | 'barbed_recall';    // 倒刺拔针（扯线回抽伤害 +22%，一次扯回 3 针以上立刻刷新冲刺冷却）

export type DuoResonanceId =
  | 'neon_blaze'           // 霓虹烈焰（火 + 彩墨）
  | 'superconduct_shatter' // 超导碎甲（冰 + 雷）
  | 'thermal_shock'        // 热胀融裂（火 + 冰）
  | 'domino_echo'          // 极光连爆（彩墨 + 雷 / 叠影画布 + 回响双结）
  | 'avalanche_gravity'    // 雪崩引力（重击 + 广域）
  | 'shatter_hammer';      // 碎冰重锤（重击 + 寒霜）

export type SynergyTag = 'burn' | 'paint' | 'chill' | 'spark' | 'impact' | 'zone';

export interface StagePillar {
  x: number;
  y: number;
  radius: number;
  kind: 'lantern_post' | 'stone_pier' | 'heat_beacon';
}

export interface StageWindZone {
  x: number;
  y: number;
  w: number;
  h: number;
  fx: number;
  fy: number;
}

export interface ArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface StageBridgeGap {
  x: number;
  width: number;
  edge: 'top' | 'bottom';
}

export interface StageGearPad {
  x: number;
  y: number;
  radius: number;
  spinDir: 1 | -1;
}

export interface StageAvalancheLedgeDef {
  x: number;
  y: number;
  width: number;
}

export type MiniBossKind =
  | 'lantern_warden'
  | 'fire_eater_yeti'
  | 'abyssal_ice_eel'
  | 'tailor_spider'
  | 'mirror_self'
  | 'avalanche_warden'
  | 'frost_executioner';

export interface StageDef {
  id: StageId;
  name: string;
  subtitle: string;
  shortTag: string;
  difficultyStars: number;
  mechanicHint: string;
  summitDistanceLabel: string;
  nightMemoryTape: string;
  pillars: StagePillar[];
  windZones: StageWindZone[];
  campfireCount: number;
  miniBossKind?: MiniBossKind;
  secondMiniBossKind?: MiniBossKind;
  arenaBounds?: ArenaBounds;
  hasIceCracks?: boolean;
  hasHearthBeacon?: boolean;
  snowdriftCoords?: Vec2[];
  bushCoords?: Vec2[];
  thinIceCoords?: Array<{ x: number; y: number; radius: number }>;
  bridgeGaps?: StageBridgeGap[];
  hasPendulum?: boolean;
  gearPads?: StageGearPad[];
  avalancheLedges?: StageAvalancheLedgeDef[];
  hasBlizzardCycle?: boolean;
}

export interface StageHearthBeacon {
  x: number;
  y: number;
  radius: number;
  litTimer: number;
  maxLit: number;
  pulseCd: number;
}

export interface StageSnowdrift {
  id: number;
  x: number;
  y: number;
  radius: number;
  cooldown: number;
  maxCooldown: number;
}

export interface StageLanternState {
  pillarIndex: number;
  x: number;
  y: number;
  radius: number;
  litTimer: number;
  maxLit: number;
  kind: 'lantern_post' | 'heat_beacon';
  snowDropCd: number;
}

export interface StagePineBush {
  id: number;
  x: number;
  y: number;
  radius: number;
  burnTimer: number;
}

export interface StageThinIceZone {
  id: number;
  x: number;
  y: number;
  radius: number;
  crackProgress: number; // 0 -> 1
  collapsedTimer: number; // > 0 means icy abyss hole active
  maxCollapsed: number;
  regrowTimer: number;
}

export interface StagePendulumState {
  active: boolean;
  cooldown: number;
  telegraphTimer: number;
  sweepTimer: number;
  sweepDir: 1 | -1;
  centerX: number;
  halfWidth: number;
  hitIds: Set<number>;
  hitPlayer: boolean;
  midnightMode: boolean;
}

export interface StageAvalancheLedge {
  id: number;
  x: number;
  y: number;
  width: number;
  cooldown: number;
  maxCooldown: number;
}

export interface StageAvalancheWave {
  id: number;
  x: number;
  y: number;
  width: number;
  speed: number;
  life: number;
  hitIds: Set<number>;
}

export interface StageBlizzardState {
  cycleTimer: number;
  activeTimer: number;
  maxActive: number;
  windX: number;
  windY: number;
  intensity: number; // 0..1 smooth transition
}

export interface StageDelayedBomb {
  id: number;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  kind: 'pinecone' | 'frost_fissure';
  damageEnemies?: boolean;
}

export interface StageFrostTrailPatch {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  kind: 'skate_frost' | 'cyclone' | 'mirror_wire';
  vx?: number;
  vy?: number;
  x2?: number;
  y2?: number;
  ownerId?: number;
}

export interface StageStarLens {
  id: number;
  x: number;
  y: number;
  radius: number;
  lit: boolean;
  litFlash: number;
}

export interface StageMeteorBlock {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  hp: number;
}

export interface StageHazardState {
  carryEmberTimer: number;
  overchargeWarmTimer: number; // 天文台替她挡风充能
  gearHasteTimer: number;      // 古桥齿轮上弦加速 CD
  windPhaseIndex: number;      // 冰湖动态风带轮换
  windSwitchTimer: number;
  activeWindZones: StageWindZone[];
  villageDimActive: boolean;
  villageDimTriggered: boolean;
  hearthBeacon: StageHearthBeacon | null;
  snowdrifts: StageSnowdrift[];
  lanterns: StageLanternState[];
  bushes: StagePineBush[];
  thinIceZones: StageThinIceZone[];
  pendulum: StagePendulumState;
  avalancheLedges: StageAvalancheLedge[];
  avalancheWaves: StageAvalancheWave[];
  blizzard: StageBlizzardState;
  delayedBombs: StageDelayedBomb[];
  frostPatches: StageFrostTrailPatch[];
  starLenses: StageStarLens[];
  starBeamTimer: number;
  meteorBlocks: StageMeteorBlock[];
  meteorSpawnTimer: number;
  wave1EliteSpawned: boolean;
}

export interface WeaponFormDef {
  id: WeaponFormId;
  name: string;
  badge: string;
  icon: string;
  accentColor: string;
  usesScarf: boolean;
  procCoeff: number;
  loveSubtitle: string;
  controlHint: string;
  shortSummary: string;
  strengthNote: string;
}

export type AugmentTier = 'silver' | 'gold' | 'prismatic';

export type AugmentSlotKind = 'loop' | 'dash' | 'shield' | 'burst' | 'weapon';

export interface AugmentTierSpec {
  headline: string;
  extraNote?: string;
}

export interface WeaveRelicDef {
  id: WeaveRelicId;
  name: string;
  badge: string;
  slotKind: AugmentSlotKind;
  slotLabel: string;
  triggerLabel: string;
  icon: string;
  iconImg: string;
  accentColor: string;
  weaponOnly?: WeaponFormId;
  baseTier: AugmentTier;
  tags: SynergyTag[];
  desc: string;
  synergyHint: string;
  tiers: Record<AugmentTier, AugmentTierSpec>;
}

export interface DuoResonanceDef {
  id: DuoResonanceId;
  name: string;
  accentColor: string;
  reqLabel: string;
  desc: string;
}

export interface KeepsakeDef {
  id: KeepsakeId;
  slotKey: number;
  name: string;
  icon: string;
  tags: SynergyTag[];
  activeSkillName: string;
  activeSkillCd: number;
  activeSkillDesc: string;
  bodyPerkTitle: string;
  bodyPerkDesc: string;
  lossPreviewDesc: string;
  memoryNote?: string;
  robotWarnLog: string;
  robotOverrideLog: string;
  lossShortTag?: string;
  sensoryLossTag: string;
  giftGainShort: string;
  knotModTitle: string;
  knotModDesc: string;
}

export interface GiftCeremonyState {
  companionId: CompanionId;
  keepsakeId: KeepsakeId;
  matched: boolean;
  elapsed: number;
  duration: number;
  thankLine: string;
  sensoryTag: string;
  gainTag: string;
  healedHeart: boolean;
}

export interface SkipFarewellState {
  companionId: CompanionId;
  line: string;
  elapsed: number;
  duration: number;
}

export interface StarBeamVfx {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface TimeFreezePulseVfx {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface FinaleSpringFlower {
  x: number;
  y: number;
  color: string;
  petalColor: string;
  scale: number;
  delay: number;
}

export interface GiftedRecord {
  keepsakeId: KeepsakeId;
  companionId: CompanionId;
  wave: number;
}

export interface FinaleReturnComet {
  keepsakeId: KeepsakeId | null;
  companionId: CompanionId | null;
  x: number;
  y: number;
  startX: number;
  startY: number;
  progress: number;
  color: string;
}

export interface FinaleGatheredWitness {
  companionId: CompanionId;
  keepsakeId: KeepsakeId | null;
  x: number;
  y: number;
  color: string;
  cheerPhase: number;
  arrivedAt: number;
}

export interface FinaleBossShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  kind: 'gear' | 'crystal' | 'hand_chunk';
  color: string;
  life: number;
  maxLife: number;
}

export interface LoveSealState {
  wo: boolean; // 【我】认识自己：首次破冰救人或燃起残心炽热
  ai: boolean; // 【爱】把暖分给他人：首次围炉赠礼或击败镜影 UNIT-143Ω
  ni: boolean; // 【你】奔赴山顶的她：山顶挡风护她或终局织心
}

export type WorldSpeechAnchorKind =
  | 'player'
  | 'her'
  | 'companion'
  | 'villager'
  | 'enemy'
  | 'point';

export interface WorldSpeechBubble {
  id: number;
  anchorKind: WorldSpeechAnchorKind;
  anchorId?: string | number;
  x: number;
  y: number;
  speaker?: string;
  text: string;
  accentColor: string;
  tone?: 'warm' | 'cold' | 'love' | 'mirror';
  life: number;
  maxLife: number;
  priority: number;
}

export interface CompanionFieldActor {
  companionId: CompanionId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  hopTimer: number;
  animPhase: number;
  mood: 'escort' | 'cheer' | 'worry' | 'portal' | 'summit';
  emoteTimer: number;
}

export interface CompanionDef {
  id: CompanionId;
  name: string;
  title: string;
  shortStat: string;
  icon: string;
  spriteUrl: string;
  accentColor: string;
  tags: SynergyTag[];
  preferredKeepsake: KeepsakeId;
  campfirePlea: string;
  giftThankLine: string;
  matchedThankLine: string;
  skipLine: string;
  quoteFrozen: string;
  quoteSaved: string;
  finaleReturnLine: string;
  effectDesc: string;
}

export interface BoundKnot {
  uid: string;
  companionId: CompanionId;
  keepsakeId: KeepsakeId | null;
  stars: number;
  pulseTimer: number;
  autoFireCd: number;
}

export type EnemyKind =
  | 'slime'
  | 'wisp'
  | 'scissor_crab'
  | 'frost_rhino'       // 多段冰甲重坦（撞松柱眩晕碎甲）
  | 'frost_priest'      // 远程辅助霜铃歌者
  | 'split_snowball'    // 死亡分裂成3小雪球的裂影雪团
  | 'mini_snowball'     // 分裂出的微型高速雪球
  | 'icicle_caster'     // 中距离红线预警霜锥投射灵
  | 'snow_roller'       // 第1夜专属：滚雪球小妖（滚越大越猛，打断炸裂反伤）
  | 'pine_burrower'     // 第2夜专属：钻雪雪貂（潜行雪脊伏击，红线/重击震出）
  | 'lantern_moth'      // 第2夜专属：食火寒蛾（扑灭灯柱与篝火）
  | 'ice_skater_wraith' // 第3夜专属：冰刃滑行者（大弧线惯性漂移+寒冰痕）
  | 'glacier_turtle'    // 第3夜专属：折射冰镜龟（正面镜盾，绕背/炸薄冰翻壳）
  | 'clockwork_hound'   // 第4夜专属：发条双子冰犬（双犬牵绊索夹击）
  | 'pendulum_golem'    // 第4夜专属：报时铜傀（正面铜盾卡位+敲钟推波，碎盾漏电）
  | 'storm_herald'      // 第5夜专属：风雪唤潮者（加速暴雪+寒旋风，死后暖流清弹点塔）
  | 'mirror_husk'       // 第5夜专属：拟态残响机兵 UNIT-089（冲锋拖冰线，交叉截断过载）
  | 'frost_bomber'      // v6.0 俯视精英：寒晶自爆甲虫（近身引信爆破，轰飞敌群反炸破甲）
  | 'prism_weaver'      // v6.0 俯视精英：棱镜折光蛛卫（拉出队友伤害冰光束 + 分裂折光冰球）
  | 'lantern_warden'    // v6.0 第1夜守关Boss：霜灯钟守（冰雾盾 + 可弹反霜火灯笼 + 寒铃拼招冲锋）
  | 'fire_eater_yeti'   // 第2夜小Boss：吞火霜兽（抢火+锤柱松果+过热吐息露背）
  | 'abyssal_ice_eel'   // 第3夜小Boss：裂湖寒螭·冰下巨鳗（潜冰跃击+大圈锁螭）
  | 'tailor_spider'     // 第4夜小Boss：永冬裁缝蛛王（X封桥冰丝墙+钩墩跃迁）
  | 'mirror_self'       // v6.0 第4夜第二Boss：镜影 UNIT-143Ω（自己和自己对打！模仿三红毛线武器）
  | 'avalanche_warden'  // 第5夜小Boss：永冬雪崩巨像（裂地斩+风核吸聚+砸塔逆温崩核）
  | 'frost_executioner';// v6.0 第5夜第二Boss：极夜裁决者·霜镰织魂（反刃旋风+回旋飞镰+锁链拖曳）

export type BossDuelStance =
  | 'none'
  | 'guard_counter'
  | 'clash_ready'
  | 'back_exposed'
  | 'staggered';

export interface StagePortalState {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  openAnim: number;
  targetLabel: string;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  isMiniBoss?: boolean;
  isStageElite?: boolean;
  bossName?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  armorShells: number;
  maxArmorShells: number;
  frozenTimer: number;
  stunTimer?: number;
  ccImmuneTimer?: number;
  soakedTimer?: number;
  paintMarked: boolean;
  burnTimer: number;
  burnDps: number;
  burnArmorAccum: number;
  sparkStacks: number;
  shieldedTimer: number;
  vulnerableTimer: number;
  flashTimer: number;
  chargeTimer: number;
  chargeDirX: number;
  chargeDirY: number;
  skillTimer: number;
  aimTelegraph?: number;
  aimTargetX?: number;
  aimTargetY?: number;
  grazeCd: number;
  facingAngle: number;
  animPhase: number;
  stepDustTimer: number;
  lungeTelegraph?: number;
  /** 内部幂等护栏：防止同一怪物在单帧多源击杀/多段碰线时重复触发死亡分裂与连锁爆破 */
  deadProcessed?: boolean;
  /** 衔花精英标记：每夜至多 1 只精英携带干花光环，击败掉落 +1 干花（杜绝无限刷花） */
  carriesFlower?: boolean;
  // v5.0 生态专属状态
  snowballScale?: number;
  burrowed?: boolean;
  burrowTimer?: number;
  submerged?: boolean;
  submergeTimer?: number;
  emergePos?: Vec2 | null;
  flippedTimer?: number;
  partnerId?: number;
  shieldBroken?: boolean;
  suctionTimer?: number;
  breathTimer?: number;
  breathAngle?: number;
  hookTarget?: Vec2 | null;
  hookProgress?: number;
  trailDropAccum?: number;
  rollDirX?: number;
  rollDirY?: number;
  // v5.2 精细受击弹性回弹与多节尾迹
  hitRecoilX?: number;
  hitRecoilY?: number;
  squashAmt?: number;
  tailTrail?: Vec2[];
  // v5.7 Boss × 主角博弈架势系统（正面格挡反击 / 黄金拼招窗口 / 背后弱点暴露 / 破防硬直）
  duelStance?: BossDuelStance;
  duelStanceTimer?: number;
  duelCooldown?: number;
  duelFacingLock?: number;
  duelCounterCd?: number;
  // v6.0 进阶多 Boss、镜像自我与精英专属战斗态
  enragedPhase?: boolean;
  bellTelegraph?: number;
  breathHitCd?: number;
  mirrorMode?: 'loop' | 'fist' | 'shuttle';
  mirrorModeTimer?: number;
  mirrorScarfTrail?: Vec2[];
  mirrorNeedles?: Array<{ x: number; y: number; timer: number; maxTimer: number }>;
  mirrorFistTelegraph?: number;
  mirrorFistAngle?: number;
  bomberFuseTimer?: number;
  bomberFuseMax?: number;
  beamTargetId?: number;
  beamTickCd?: number;
}

export interface IceCrackHazard {
  id: number;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  erupted: boolean;
  afterglowTimer: number;
}

export interface FlyingFlower {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  popTimer: number;
  amount: number;
}

export interface EnemyProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  fromBoss?: boolean;
  /** v5.7 Boss 博弈可弹反核心球/巨岩/丝球（拳击/画圈/织针均可高速拍回重创破甲！） */
  deflectable?: boolean;
  reflected?: boolean;
  ownerId?: number;
  deflectDamage?: number;
  deflectLabel?: string;
  /** v6.0 专属技能贴图与回旋/分裂特性 */
  visualKind?: 'ice' | 'orb' | 'scythe' | 'lantern' | 'prism';
  boomerangReturnToId?: number;
  boomerangAge?: number;
  splitOnExpire?: boolean;
}

export interface IceSilkWall {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

export interface BossFrostWave {
  x: number;
  y: number;
  angle: number;
  spread: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  blockedByPlayer: boolean;
}

export interface MeleeArcVfx {
  x: number;
  y: number;
  angle: number;
  radius: number;
  arcSpan: number;
  color: string;
  life: number;
  maxLife: number;
  isHeavy: boolean;
}

export interface LightningBoltVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface TetheredNeedle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: 'flying' | 'pinned';
  pinnedEnemyId: number | null;
  pinnedVillagerId: number | null;
  pinnedOffsetX: number;
  pinnedOffsetY: number;
  distTraveled: number;
  maxDist: number;
  hitEnemyIds: number[];
  life: number;
}

export interface ThreadSlashVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface DelayedEchoBurst {
  x: number;
  y: number;
  radius: number;
  damage: number;
  timer: number;
  color: string;
  isFire: boolean;
  applyPaint: boolean;
  armorPierce?: number;
  pullStrength?: number;
}

export interface SystemLogEntry {
  id: number;
  codeLine: string;
  overrideLine?: string;
  tone: 'boot' | 'warn' | 'override' | 'love';
  life: number;
  maxLife: number;
}

export interface SpawnTelegraph {
  id: number;
  x: number;
  y: number;
  kind: EnemyKind;
  timer: number;
  maxTimer: number;
}

export interface FlyingThread {
  x: number;
  y: number;
  gainPx: number;
  gainSpeedPct: number;
  color: string;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  /** true 时向心收束（如织环闭环瞬间的吸聚张力环） */
  inward?: boolean;
}

export type LoveRelayTargetKind = 'villager' | 'campfire' | 'lantern' | 'summit' | 'player';

/**
 * 传爱星丝（Spec 022）：救出旅人后，旅人将收到的暖意化作可见的玫瑰暖金星丝
 * 传递给下一位冰封旅人 / 熄灭灯火 / 北方山顶的她，并回赠主角「传爱炽光」
 */
export interface LoveRelayPulse {
  id: number;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  ctrlX: number;
  ctrlY: number;
  targetX: number;
  targetY: number;
  targetKind: LoveRelayTargetKind;
  targetId?: number;
  color: string;
  progress: number;
  duration: number;
  companionId: CompanionId;
}

export interface SkateTrack {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
}

export interface TrappedVillager {
  id: number;
  companionId: CompanionId;
  x: number;
  y: number;
  warmth: number;
  saved: boolean;
  frozenLost: boolean;
  saveAnim: number;
  cryCd?: number;
  wasEmbraced?: boolean;
}

export interface CampfireProp {
  id: number;
  x: number;
  y: number;
  radius: number;
  flareTimer: number;
  cooldown: number;
  maxCooldown: number;
  usesLeft: number;
  maxUses: number;
  extinguished: boolean;
  respawnTimer: number;
}

export interface PaintedLoopZone {
  id: number;
  polygon: Vec2[];
  centroid: Vec2;
  createdAt: number;
  duration: number;
  isFireZone: boolean;
  isFullColor: boolean;
  alpha: number;
  chainTriggered?: boolean;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  freezeSec: number;
  burnSec?: number;
  paintApply?: boolean;
  sparkApply?: boolean;
  life: number;
  homing?: boolean;
  pierce?: number;
}

export type ParticleShape = 'pixel' | 'spark' | 'shard' | 'star' | 'ember' | 'ring';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape?: ParticleShape;
  rot?: number;
  vrot?: number;
  drag?: number;
  gravity?: number;
  coreColor?: string;
}

export interface ImpactLineVfx {
  x: number;
  y: number;
  angle: number;
  innerR: number;
  length: number;
  width: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface PlayerAfterimage {
  x: number;
  y: number;
  angle: number;
  animPhase: number;
  bankAngle: number;
  life: number;
  maxLife: number;
  tint: string;
}

export type FinaleBossAction =
  | 'idle'
  | 'frost_gale'
  | 'spiral_barrage'
  | 'meteor_slam'
  | 'hand_slam'
  | 'shock_ring'
  | 'beam_charge'
  | 'beam_sweep'
  | 'staggered';

export interface FinaleBossEmbeddedHand {
  side: 'left' | 'right';
  x: number;
  y: number;
  radius: number;
  telegraphTimer: number;
  maxTelegraph: number;
  embeddedTimer: number;
  maxEmbedded: number;
  hp: number;
  maxHp: number;
  shattered: boolean;
  hitFlash: number;
}

export interface FinaleBossBeam {
  originX: number;
  originY: number;
  angle: number;
  startAngle: number;
  endAngle: number;
  chargeTimer: number;
  maxCharge: number;
  sweepTimer: number;
  maxSweep: number;
  width: number;
  hitCooldown: number;
}

export interface FinaleBossMeteorWarn {
  id: number;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
}

export interface FinaleBossShockRing {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  thickness: number;
  color: string;
  hitPlayer: boolean;
}

export interface FinaleBossCrossFissure {
  id: number;
  x: number;
  y: number;
  horizontal: boolean;
  halfSpan: number;
  halfWidth: number;
  timer: number;
  maxTimer: number;
  erupted: boolean;
  afterglow: number;
  hitPlayer: boolean;
}

export interface FinaleBossState {
  phase: 1 | 2 | 3;
  armorShells: number;
  maxArmorShells: number;
  vulnerableTimer: number;
  hitFlashTimer: number;
  hitRecoilY: number;
  action: FinaleBossAction;
  actionTimer: number;
  actionDuration: number;
  patternIndex: number;
  clockAngle: number;
  enrageBannerTimer: number;
  enrageBannerText?: string;
  beam: FinaleBossBeam | null;
  secondaryBeam: FinaleBossBeam | null;
  meteorWarns: FinaleBossMeteorWarn[];
  shockRings: FinaleBossShockRing[];
  crossFissures: FinaleBossCrossFissure[];
  leftHandX: number;
  leftHandY: number;
  rightHandX: number;
  rightHandY: number;
  embeddedHand: FinaleBossEmbeddedHand | null;
  handSlamFollowUp: number;
}

export interface ScorePopup {
  x: number;
  y: number;
  vy: number;
  label: string;
  subLabel?: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface HeartGuideNode {
  x: number;
  y: number;
  visited: boolean;
}

export type FinaleP2SubPhase =
  | 'shrinking'
  | 'await_uninstall_hold'
  | 'silence_shutdown';

export type FinaleP3SubPhase =
  | 'returning_senses'
  | 'player_weave_heart'
  | 'heart_decode';

export type TutorialStep = 0 | 1 | 2 | 3;

export type VictoryCurtainStage = 'title_in' | 'title_out' | 'ended';

export interface TestRelicChoice {
  id: WeaveRelicId;
  tier: AugmentTier;
}

export interface TestBlessingChoice {
  companionId: CompanionId;
  keepsakeId: KeepsakeId | null;
  stars: 1 | 2 | 3;
}

export interface TestRunConfig {
  stageId: StageId;
  godMode: boolean;
  weapon?: WeaponFormId;
  /** 指定自定义天赋（红线织法 + 阶位）；未传时沿用按关卡阶梯默认配装 */
  customRelics?: TestRelicChoice[];
  /** 指定自定义同行旅人与信物祝福；未传时沿用按关卡阶梯默认配装 */
  customBlessings?: TestBlessingChoice[];
  /** 镶嵌信物祝福时是否保留全部感官视野（默认 true，不黑屏/不褪色/不密文） */
  keepSensesIntact?: boolean;
  /** 可选自定义心灯上限（3~5）与起始干花 */
  maxHearts?: number;
  driedFlowers?: number;
}

export type GamePhase =
  | 'title'
  | 'playing'
  | 'draft'
  | 'finale_p1'
  | 'finale_p2_knot'
  | 'finale_p3_heart'
  | 'dying'
  | 'victory'
  | 'gameover';
