export interface Vec2 {
  x: number;
  y: number;
}

export type KeepsakeId =
  | 'lantern'    // [1] 黄铜煤油灯 (视野 / 火海驻留)
  | 'palette'    // [2] 水彩调色盘 (色彩 / 重彩叠乘×2.5)
  | 'musicbox'   // [3] 发条八音盒 (听觉 / 拖尾节拍自动开火)
  | 'mirror'     // [4] 占星水晶镜 (磁吸封口 / 折射星弹)
  | 'watch'      // [5] 金色怀表 (右键子弹时间 / 断线受击×3核爆)
  | 'diary'      // [6] 羽毛日记本 (小转弯灵活 / 巨环贪婪最高×4)
  | 'map'        // [7] 手绘羊皮图 (方位雷达 / 连环结十字光束)
  | 'pen';       // [8] 白羽钢笔 (文字词条 / 按E闪电直线封口)

export type CompanionId =
  | 'match_girl' // 卖火柴女孩：烈焰火环 (+50底分, 灼烧融冰)
  | 'shiba'      // 雪夜柴犬：弹球聚拢 (按怪数叠乘区)
  | 'grandpa'    // 口琴老人：冰封音刃 (穿透冻结1.6s)
  | 'painter'    // 盲眼女画师：炫彩底色 (染全彩区, 后续绳结×2.0)
  | 'postman'    // 迷路老邮差：头尾移形 (穿怪加速 + 头尾闪现)
  | 'sculptor'   // 雪塑少女：霜晶护线 (红线减速/冻结碰线怪)
  | 'forester'   // 悔恨守林人：荆棘韧线 (防剪线木盾 + 弹飞反伤)
  | 'diviner';   // 雪山占卜师：双结回响 (用自身零件属性再放一次前邻绳结)

export interface KeepsakeDef {
  id: KeepsakeId;
  slotKey: number; // 1..8
  name: string;
  icon: string;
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
  icon: string;
  accentColor: string;
  quoteFrozen: string;
  quoteSaved: string;
  effectDesc: string;
}

export interface BoundKnot {
  uid: string;
  companionId: CompanionId;
  keepsakeId: KeepsakeId;
  stars: number; // 1..3
  pulseTimer: number; // UI & 绳结弹跳动画计时
  autoFireCd: number; // [3] 八音盒拖尾自动开火冷却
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
  chargeTimer: number; // 剪刀冰蟹蓄力剪线计时
  chargeDirX: number;
  chargeDirY: number;
  grazeCd: number;
}

export interface TrappedVillager {
  id: number;
  companionId: CompanionId;
  x: number;
  y: number;
  warmth: number; // 0..100, 归零冻僵错失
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
  text?: string;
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

export type GamePhase =
  | 'title'
  | 'playing'
  | 'draft'
  | 'finale_p1'
  | 'finale_p2_knot'
  | 'finale_p3_heart'
  | 'victory'
  | 'gameover';
