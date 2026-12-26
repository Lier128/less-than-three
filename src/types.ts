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
  | 'spring_coil_fist'  // 超压发条拳（溜冰攒张力提速 +45%，满张力重砸先向心吸怪再轰碎）
  | 'wall_breaker_slam' // 撞柱崩甲拳（突进重砸击飞增强，将怪轰撞柱子触发大范围震波碎 2 层甲）
  // 飞梭专属改造件 (2)
  | 'five_needle_loom'  // 五针织网（最大插针 3 -> 5，相邻插针间自动拉出灼热绊线减速烫伤敌人）
  | 'barbed_recall';    // 倒刺拔针（扯线回抽伤害 +22%，一次扯回 3 针以上立刻刷新冲刺冷却）

export type DuoResonanceId =
  | 'neon_blaze'           // 霓虹烈焰（火 + 彩墨）
  | 'superconduct_shatter' // 超导碎甲（冰 + 雷）
  | 'thermal_shock'        // 热胀融裂（火 + 冰）
  | 'domino_echo';         // 多米诺回响（叠影画布 + 回响双结）

export type SynergyTag = 'burn' | 'paint' | 'chill' | 'spark' | 'impact' | 'zone';

export interface StagePillar {
  x: number;
  y: number;
  radius: number;
  kind: 'lantern_post' | 'stone_pier';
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

export interface StageDef {
  id: StageId;
  name: string;
  subtitle: string;
  shortTag: string;
  difficultyStars: number;
  mechanicHint: string;
  pillars: StagePillar[];
  windZones: StageWindZone[];
  campfireCount: number;
  miniBossKind?: 'fire_eater_yeti' | 'tailor_spider';
  arenaBounds?: ArenaBounds;
  hasIceCracks?: boolean;
}

export interface WeaponFormDef {
  id: WeaponFormId;
  name: string;
  badge: string;
  icon: string;
  accentColor: string;
  usesScarf: boolean;
  procCoeff: number;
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
  knotModTitle: string;
  knotModDesc: string;
}

export interface GiftedRecord {
  keepsakeId: KeepsakeId;
  companionId: CompanionId;
  wave: number;
}

export interface FinaleReturnComet {
  keepsakeId: KeepsakeId;
  companionId: CompanionId | null;
  x: number;
  y: number;
  startX: number;
  startY: number;
  progress: number;
  color: string;
}

export interface CompanionDef {
  id: CompanionId;
  name: string;
  title: string;
  shortStat: string;
  icon: string;
  accentColor: string;
  tags: SynergyTag[];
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
  | 'frost_rhino'     // A: 多段冰甲重坦
  | 'frost_priest'    // B: 远程辅助霜铃歌者
  | 'split_snowball'  // D: 死亡分裂成3小雪球的裂影雪团
  | 'mini_snowball'   // D分裂出的微型高速雪球
  | 'icicle_caster'   // E: 中距离红线预警霜锥投射灵
  | 'tailor_spider'   // 小Boss ①: 永冬裁缝蛛王（拉冰丝墙 + 剪线）
  | 'fire_eater_yeti'; // 小Boss ②: 吞火霜兽（抢吃篝火 + 反烹破甲）

export interface Enemy {
  id: number;
  kind: EnemyKind;
  isMiniBoss?: boolean;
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
  /** 衔花精英标记：每夜至多 1 只精英携带干花光环，击败掉落 +1 干花（杜绝无限刷花） */
  carriesFlower?: boolean;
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

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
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

export type GamePhase =
  | 'title'
  | 'playing'
  | 'draft'
  | 'finale_p1'
  | 'finale_p2_knot'
  | 'finale_p3_heart'
  | 'victory'
  | 'gameover';
