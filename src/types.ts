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

export interface KeepsakeDef {
  id: KeepsakeId;
  slotKey: number;
  name: string;
  icon: string;
  activeSkillName: string; // 留在底部 1~8 栏时可按键/点击释放的主动道具技！
  activeSkillCd: number;
  activeSkillDesc: string;
  bodyPerkTitle: string;
  bodyPerkDesc: string;
  lossPreviewDesc: string;
  knotModTitle: string;
  knotModDesc: string;
}

export interface CompanionDef {
  id: CompanionId;
  name: string;
  title: string;
  shortStat: string;
  icon: string;
  accentColor: string;
  quoteFrozen: string;
  quoteSaved: string;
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

export type EnemyKind = 'slime' | 'wisp' | 'scissor_crab';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  frozenTimer: number;
  paintMarked: boolean;
  flashTimer: number;
  chargeTimer: number;
  chargeDirX: number;
  chargeDirY: number;
  grazeCd: number;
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
  x: number;
  y: number;
  radius: number;
  flareTimer: number;
}

export interface PaintedLoopZone {
  polygon: Vec2[];
  centroid: Vec2;
  createdAt: number;
  duration: number;
  isFireZone: boolean;
  isFullColor: boolean;
  alpha: number;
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
  life: number;
  homing?: boolean;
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
