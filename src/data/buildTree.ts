import {
  BoundKnot,
  BuildDoctrineId,
  DoctrineDef,
  DuoResonanceDef,
  DuoResonanceId,
  SynergyTag,
  WeaponFormDef,
  WeaponFormId,
  WeaveRelicDef,
  WeaveRelicId,
} from '../types';
import { COMPANION_MAP, KEEPSAKE_MAP } from './roguelikeData';

export const DOCTRINES: DoctrineDef[] = [
  {
    id: 'weaver',
    name: '红线织环·原装芯',
    badge: '平衡织环',
    icon: 'spool',
    accentColor: '#ff5d8f',
    usesScarf: true,
    tags: ['zone', 'impact'],
    shortSummary: '小圈快切高暴破甲，大圈聚怪控场，百搭全部元素。',
    tierDescs: [
      'Lv1：小圈快切（周长<340px）额外暴击 ×1.35 且多破 1 层冰甲；绕柱圈怪 +25%。',
      'Lv2：每次合环在圈心留下 0.9s 延迟坍缩的「回响副环」，二次破甲补刀！',
      'Lv3：连续 3 圈进入「炽心织网」，线长与暴击同时飙升、合环自动震退贴身怪。',
    ],
    mixHint: '百搭任意元素：配火/彩墨/时停/雷皆顺滑。',
  },
  {
    id: 'iron_fist',
    name: '铁拳燃芯·弃线近战',
    badge: '舍弃红线！',
    icon: 'forester',
    accentColor: '#ff9f1c',
    usesScarf: false,
    tags: ['impact', 'burn'],
    shortSummary: '彻底弃线！高速机械拳风，三连热核震地触发全部伙伴特效。',
    tierDescs: [
      'Lv1：舍弃红线！左键/空格超短 CD 挥出重型冰拳弧光 + 破阵冲撞；每第 3 拳炸出「热核震地」，完整触发全部伙伴与信物结算！靠近冰晶重拳直接破冰救人。',
      'Lv2：拳风可直接击碎敌方冰锥弹幕！击中带灼烧/冰冻/彩墨的敌人立刻引发元素重爆（×1.55）！',
      'Lv3：每 2 拳即触发满威力「超载震地拳」，冲撞附带霸体护盾火花与超大吸怪震波！',
    ],
    mixHint: '跨流派神效：配煤油灯=拳拳火环；配调色盘=震地尸爆；配怀表=拳拳时停碎冰！',
  },
  {
    id: 'ember_chain',
    name: '焚焰锁链·融甲流',
    badge: '擦线燃爆',
    icon: 'lantern',
    accentColor: '#ff6b35',
    usesScarf: true,
    tags: ['burn', 'zone'],
    shortSummary: '红线自带余烬，擦怪叠灼烧融化冰甲，合环引爆融焰伤害。',
    tierDescs: [
      'Lv1：红线自带余烬，碰触敌人立即附加灼烧并持续融甲；合环引爆圈内所有灼烧造成额外融爆伤！',
      'Lv2：火海范围大幅扩大，且合环路过燃尽灰烬篝火时可强行将其复燃 1 次！',
      'Lv3：灼烧致死的敌人炸成「烈焰新星」向周围传染灼烧并轰破邻近敌人冰甲！',
    ],
    mixHint: '跨流派神效：配彩墨触发【霓虹燃爆】；配冰缓触发【热胀融裂 ×1.5】！',
  },
  {
    id: 'prism_canvas',
    name: '彩墨画布·连环爆',
    badge: '叠圈连爆',
    icon: 'palette',
    accentColor: '#e056fd',
    usesScarf: true,
    tags: ['paint', 'zone'],
    shortSummary: '闭合圈留下 8s 彩墨画布，新圈触碰旧画布触发连锁二次爆炸。',
    tierDescs: [
      'Lv1：画布持久 8s 并持续给踩中怪挂彩墨易伤；新圈重叠旧画布时引爆旧画布造成二次范围伤！',
      'Lv2：画布上限增至 7 张，连锁引爆逐张递增加伤 +35%，并向圈心微幅拉怪！',
      'Lv3：任意画布连爆将如多米诺骨牌自动向相邻画布传递，一圈点燃全场彩墨烟花！',
    ],
    mixHint: '跨流派神效：配裂影雪团清屏极爽；配火海自动把整片彩墨点燃成彩焰！',
  },
  {
    id: 'volt_cutter',
    name: '极速剪影·电弧快切',
    badge: '短线落雷',
    icon: 'pen',
    accentColor: '#00f5d4',
    usesScarf: true,
    tags: ['spark', 'impact'],
    shortSummary: '缩短红线换超高移速与短 CD 轻跃，擦线攒电弧劈落破甲雷。',
    tierDescs: [
      'Lv1：红线缩精巧（-110px）但移速 +22%、轻跃冷却减半；擦线/小圈叠电弧，满 3 层自动劈落破甲连锁雷！',
      'Lv2：免费解锁 [E] 极速闪电封口（4.2s CD）；每劈落一次连锁雷立刻刷新轻跃冷却！',
      'Lv3：小圈快切同时劈出双道十字高压雷斩，触发超导直接粉碎重坦 2 层冰甲！',
    ],
    mixHint: '跨流派神效：配口琴老人/怀表冰冻触发【超导碎甲】，专克重犀与裁缝蛛王！',
  },
  {
    id: 'clockwork_turret',
    name: '发条浮游·星阵弹幕',
    badge: '自律浮游',
    icon: 'musicbox',
    accentColor: '#ffd166',
    usesScarf: true,
    tags: ['spark', 'chill'],
    shortSummary: '伙伴化为绕身自律浮游星体齐射元素弹，合环进入超频连射。',
    tierDescs: [
      'Lv1：已救伙伴绕身旋转形成发条星阵，每 1.1s 自动发射携带伙伴/信物属性的星弹；合环进入 2.4s 超频双倍射速！',
      'Lv2：绕身星体自带实体旋转切割判定，可撞伤贴身怪并拦截飞来的冰锥弹幕！',
      'Lv3：额外激活 2 颗黄金同步星核，超频期间全屏齐射穿透星芒与追踪元素弹！',
    ],
    mixHint: '跨流派神效：带什么信物浮游炮就带什么元素（灼烧弹/彩墨弹/冰冻弹/雷弹）！',
  },
];

export const DOCTRINE_MAP: Record<BuildDoctrineId, DoctrineDef> = Object.fromEntries(
  DOCTRINES.map((d) => [d.id, d])
) as Record<BuildDoctrineId, DoctrineDef>;

/**
 * v4.5 Hades 式构筑数据契约：
 * 1. 开局 3 选 1「全员红毛线」武器底盘（织环围巾 / 绷弦红拳 / 飞梭织针）
 * 2. 局内通关从 16 枚「编织改件」中随机 3 选 1，与感官赠礼自由组合涌现流派
 * 3. 凑齐特定标签/改件组合自动点亮 4 组隐藏「双元素共鸣 (Duo Resonance)」
 */

export const WEAPON_FORMS: WeaponFormDef[] = [
  {
    id: 'loop_scarf',
    name: '织环 · 冰舞围巾',
    badge: '绕圈统治 · 1.20×',
    icon: 'spool',
    accentColor: '#ff5d8f',
    usesScarf: true,
    procCoeff: 1.2,
    controlHint: '鼠标滑行绕圈 · 左键【织步滑闪】（闭环即瞬斩闪烁 / 否则定向冲锋）· 空格轻跃',
    shortSummary:
      '最高风险 × 最高天花板：默认 2 层破甲、软墙兜怪与一锅端多怪阶梯爆发；左键发动织步滑闪，终点与红线闭环立刻瞬斩闪烁！',
    strengthNote: '顶格 1.20× 协同 + 2 层破甲 · 织步瞬斩与一锅端清屏之王',
  },
  {
    id: 'taut_fist',
    name: '绷弦 · 缠臂红拳',
    badge: '蓄力重拳 · 0.65×',
    icon: 'fist_wrap',
    accentColor: '#ff9f1c',
    usesScarf: false,
    procCoeff: 0.65,
    controlHint: '轻点左键快拳 · 按住左键减速拉弦蓄力 → 松手定向窄扇形重拳（撞柱/撞怪保龄球破甲）',
    shortSummary:
      '高风险贴身重拳：按住左键拉紧双臂红线减速蓄力，松手朝前方 110° 窄扇形突进重轰；把怪轰撞柱子、边界或其他怪可触发保龄球眩晕崩甲！',
    strengthNote: '单点/撞柱处决专家 · 蓄力露破绽换取猛烈击飞与撞墙眩晕',
  },
  {
    id: 'shuttle_needle',
    name: '飞梭 · 牵线织针',
    badge: '双摇杆扯线 · 0.85×',
    icon: 'needle',
    accentColor: '#00f5d4',
    usesScarf: false,
    procCoeff: 0.85,
    controlHint: 'WASD 独立滑行走位 · 鼠标瞄准左键射穿透针 · 右键随时一键猛扯收线 · 空格换位',
    shortSummary:
      '纯双摇杆风筝流：WASD 走位与鼠标瞄准彻底解耦，左键自由钉针（不强迫射空），右键随时秒扯红线回割，多线交织撕破厚冰甲！',
    strengthNote: '按针数阶梯 0.48×~0.95× · 随时收放的精准几何切线流',
  },
];

export const WEAPON_FORM_MAP: Record<WeaponFormId, WeaponFormDef> = Object.fromEntries(
  WEAPON_FORMS.map((w) => [w.id, w])
) as Record<WeaponFormId, WeaponFormDef>;

export const WEAVE_RELICS: WeaveRelicDef[] = [
  // ===== 10 枚通用机制改件（跨所有武器通用） =====
  {
    id: 'ember_thread',
    name: '余烬线芯',
    badge: '灼烧引爆',
    icon: 'lantern',
    accentColor: '#ff6b35',
    tags: ['burn', 'zone'],
    desc: '红毛线、重砸震波与回抽红线自带余烬，碰触即挂灼烧融甲；核心爆破引爆目标已有灼烧造成额外融爆伤害！',
    synergyHint: '配彩墨觉醒【霓虹烈焰】；配冰冻觉醒【热胀融裂】',
  },
  {
    id: 'prism_canvas',
    name: '叠影画布',
    badge: '铺场连爆',
    icon: 'palette',
    accentColor: '#e056fd',
    tags: ['paint', 'zone'],
    desc: '核心爆破在冰面留下持久 7.5s 的全彩画布并持续挂彩墨易伤；新爆破触及旧画布时立刻引爆旧画布造成连锁范围伤！',
    synergyHint: '配【回响双结】觉醒【多米诺回响】全场连炸',
  },
  {
    id: 'volt_spool',
    name: '电弧线轴',
    badge: '落雷刷冲',
    icon: 'pen',
    accentColor: '#00f5d4',
    tags: ['spark', 'impact'],
    desc: '擦线、冲刺穿怪与武器命中均叠加电弧层数，满 3 层劈落连锁高压破甲雷，并立刻返还 50% 冲刺冷却！',
    synergyHint: '配冰冻/怀表觉醒【超导碎甲】连跳 3 敌破 2 层甲',
  },
  {
    id: 'echo_knot',
    name: '回响双结',
    badge: '延迟再爆',
    icon: 'diviner',
    accentColor: '#c77dff',
    tags: ['impact', 'zone'],
    desc: '每次核心爆破在 0.55s 后于原地再爆发一次「回响副震」，造成 42% 伤害并额外打破 1 层厚冰甲！',
    synergyHint: '配【叠影画布】觉醒【多米诺回响】',
  },
  {
    id: 'clockwork_stars',
    name: '发条伴星',
    badge: '协同星阵',
    icon: 'musicbox',
    accentColor: '#ffd166',
    tags: ['spark', 'chill'],
    desc: '同行旅人化作绕身旋转的发条星体（可拦截近身冰锥）；每次主动触发核心爆破时，全体伴星同步齐射追踪元素星弹！',
    synergyHint: '携带有火/冰/彩墨信物时，伴星齐射附带对应元素状态',
  },
  {
    id: 'frost_braid',
    name: '寒霜编丝',
    badge: '冰碎溅射',
    icon: 'mirror',
    accentColor: '#72efdd',
    tags: ['chill', 'zone'],
    desc: '核心爆破冻结范围内敌人 1.2s；被冻结的敌人阵亡时会炸裂成 3 枚穿透寒冰碎刺射向邻近敌人！',
    synergyHint: '配【余烬线芯】触发蒸汽热胀波；配【电弧线轴】超导碎甲',
  },
  {
    id: 'campfire_rekindle',
    name: '余灰复燃',
    badge: '火场永续',
    icon: 'match_girl',
    accentColor: '#ff9f1c',
    tags: ['burn', 'zone'],
    desc: '核心爆破触及熄灭的灰烬篝火时可强行将其复燃 +1 格柴薪，且火海持续范围扩大 +35%！',
    synergyHint: '配合地形互动织绒护盾与吞火霜兽反烹有奇效',
  },
  {
    id: 'swift_shuttle',
    name: '极速滑梭',
    badge: '疾风溜冰',
    icon: 'postman',
    accentColor: '#90e0ef',
    tags: ['impact', 'spark'],
    desc: '冰面滑行速度永久 +16%、轻跃与织步滑闪冷却缩短；冲刺穿怪立刻叠 1 层电弧并积攒 +12 点底伤！',
    synergyHint: '织环织步瞬斩更频繁，飞梭风筝换角更顺滑',
  },
  {
    id: 'thorn_weave',
    name: '荆棘织铠',
    badge: '反震护盾',
    icon: 'shield_silk',
    accentColor: '#90be6d',
    tags: ['impact', 'zone'],
    desc: '地形互动【织绒护盾】冷却缩至 4.0s；护盾抵挡伤害破裂时炸开 185px 荆棘冲击波，造成 75 伤害并破 1 层冰甲！',
    synergyHint: '绕柱/风带/篝火高频博弈的绝佳安全网',
  },
  {
    id: 'harmonic_tether',
    name: '共鸣纺锤',
    badge: '百搭混色',
    icon: 'shiba',
    accentColor: '#ff8fa3',
    tags: ['zone', 'spark'],
    desc: '你持有的信物与改件每凑出 1 种不同元素标签，核心爆破获得 +14% 加算增伤与更广的聚怪牵引力！',
    synergyHint: '混搭多元素散件的万金油放大器',
  },

  // ===== 6 枚武器专属改造件（类似 Hades 代达罗斯之锤，仅对当前武器出现） =====
  {
    id: 'shepherd_cord',
    name: '牧羊紧绳',
    badge: '织环专属',
    icon: 'spool',
    accentColor: '#ff5d8f',
    weaponOnly: 'loop_scarf',
    tags: ['zone'],
    desc: '强化红毛线「软墙围牧」阻力防止怪溜出圈外，闭合清弹幕范围扩大；踩入自己刚画的全彩暖区移速 +22%！',
    synergyHint: '织环绕圈手感质变核心',
  },
  {
    id: 'pillar_compass',
    name: '圆规借力',
    badge: '织环专属',
    icon: 'sculptor',
    accentColor: '#ffd166',
    weaponOnly: 'loop_scarf',
    tags: ['zone', 'impact'],
    desc: '绕灯柱或桥墩合环命中敌人时：操作奖赏再 +20%、立刻刷新冲刺冷却，且触发的【织绒护盾】延长至 6.0s！',
    synergyHint: '松林与古桥地形战神改件',
  },
  {
    id: 'spring_coil_fist',
    name: '超压发条拳',
    badge: '绷弦专属',
    icon: 'fist_wrap',
    accentColor: '#ff9f1c',
    weaponOnly: 'taut_fist',
    tags: ['impact'],
    desc: '拉弦蓄力提速 +35%（满蓄缩至 0.45s），蓄力期移速惩罚减半；满蓄松手先将前方敌人微聚入拳风再轰飞！',
    synergyHint: '显著提升蓄力重拳的容错率与前场抓人手感',
  },
  {
    id: 'wall_breaker_slam',
    name: '撞柱崩甲拳',
    badge: '绷弦专属',
    icon: 'forester',
    accentColor: '#f4a261',
    weaponOnly: 'taut_fist',
    tags: ['impact', 'burn'],
    desc: '定向重拳击飞力度 +40%；敌人撞柱、撞墙或撞击其他敌人（保龄球连锁）时炸出 130px 震波，崩破 2 层冰甲并眩晕 1.6s！',
    synergyHint: '把近战玩成高上限桌球保龄球处决流',
  },
  {
    id: 'five_needle_loom',
    name: '五针织网',
    badge: '飞梭专属',
    icon: 'needle',
    accentColor: '#00f5d4',
    weaponOnly: 'shuttle_needle',
    tags: ['zone', 'burn'],
    desc: '最大可同时钉场织针由 3 根升至 5 根（4~5 针右键收线协同高达 0.95×），相邻插针自动拉出灼热绊索减速烫伤敌人！',
    synergyHint: '无需射空即可随时右键拉爆红线绊网',
  },
  {
    id: 'barbed_recall',
    name: '倒刺拔针',
    badge: '飞梭专属',
    icon: 'pen',
    accentColor: '#72efdd',
    weaponOnly: 'shuttle_needle',
    tags: ['impact', 'spark'],
    desc: '右键猛扯收线伤害 +22%；一次性扯回 3 根及以上织针时，立刻刷新空格冲刺冷却并额外叠加 1 层电弧！',
    synergyHint: 'WASD 换角拉满扇面后右键瞬间收割',
  },
];

export const WEAVE_RELIC_MAP: Record<WeaveRelicId, WeaveRelicDef> = Object.fromEntries(
  WEAVE_RELICS.map((r) => [r.id, r])
) as Record<WeaveRelicId, WeaveRelicDef>;

export const DUO_RESONANCES: DuoResonanceDef[] = [
  {
    id: 'neon_blaze',
    name: '霓虹烈焰',
    accentColor: '#ff5d8f',
    reqLabel: '火系 + 彩墨',
    desc: '全彩画布自动燃起霓虹余烬，同时附着彩墨与灼烧，并显著强化引爆伤害！',
  },
  {
    id: 'superconduct_shatter',
    name: '超导碎甲',
    accentColor: '#72efdd',
    reqLabel: '冰系 + 电弧',
    desc: '电弧劈中冰冻敌人触发高压超导，直接粉碎 2 层厚冰甲并连锁跳跃 3 只怪！',
  },
  {
    id: 'thermal_shock',
    name: '热胀融裂',
    accentColor: '#ff9f1c',
    reqLabel: '火系 + 冰系',
    desc: '火打冰冻或冰打灼烧炸出 125px 蒸汽冲击波，溅射破甲并清散小雪球！',
  },
  {
    id: 'domino_echo',
    name: '多米诺回响',
    accentColor: '#c77dff',
    reqLabel: '叠影画布 + 回响双结',
    desc: '画布连爆与延迟回响相互触发，如多米诺骨牌自动串联引爆邻近所有画布！',
  },
];

export const DUO_RESONANCE_MAP: Record<DuoResonanceId, DuoResonanceDef> = Object.fromEntries(
  DUO_RESONANCES.map((d) => [d.id, d])
) as Record<DuoResonanceId, DuoResonanceDef>;

/**
 * 汇总当前玩家已激活的全部元素标签（来自同行伙伴 + 已赠觉醒信物 + 已拾取编织改件）
 */
export function collectActiveSynergyTags(
  knots: BoundKnot[],
  relics: Set<WeaveRelicId>
): Set<SynergyTag> {
  const tags = new Set<SynergyTag>();
  for (const k of knots) {
    for (const t of COMPANION_MAP[k.companionId].tags) tags.add(t);
    if (k.keepsakeId) {
      for (const t of KEEPSAKE_MAP[k.keepsakeId].tags) tags.add(t);
    }
  }
  for (const rId of relics) {
    for (const t of WEAVE_RELIC_MAP[rId].tags) tags.add(t);
  }
  return tags;
}

/**
 * 计算当前已自然涌现点亮的隐藏双元素共鸣（Duo Resonance）
 */
export function computeActiveDuoResonances(
  knots: BoundKnot[],
  relics: Set<WeaveRelicId>
): DuoResonanceId[] {
  const tags = collectActiveSynergyTags(knots, relics);
  const out: DuoResonanceId[] = [];
  if (tags.has('burn') && tags.has('paint')) out.push('neon_blaze');
  if (tags.has('chill') && tags.has('spark')) out.push('superconduct_shatter');
  if (tags.has('burn') && tags.has('chill')) out.push('thermal_shock');
  if (relics.has('prism_canvas') && relics.has('echo_knot')) out.push('domino_echo');
  return out;
}

/**
 * 为每次篝火整备抽取 3 枚不重复的编织改件（保证优先混入 1 枚当前武器专属改造件！）
 */
export function rollCampfireRelicChoices(
  weapon: WeaponFormId,
  owned: Set<WeaveRelicId>,
  count = 3
): WeaveRelicId[] {
  const available = WEAVE_RELICS.filter(
    (r) => !owned.has(r.id) && (!r.weaponOnly || r.weaponOnly === weapon)
  );
  if (available.length <= count) return available.map((r) => r.id);

  const weaponPool = available.filter((r) => r.weaponOnly === weapon);
  const generalPool = available.filter((r) => !r.weaponOnly);

  const shuffle = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const picked: WeaveRelicId[] = [];
  const shuffledWeapon = shuffle(weaponPool);
  const shuffledGeneral = shuffle(generalPool);

  // 每次尽量带 1 张当前武器专属改造件（类似 Hades 代达罗斯之锤惊喜感）
  if (shuffledWeapon.length > 0 && Math.random() < 0.72) {
    picked.push(shuffledWeapon[0].id);
  }
  for (const r of shuffledGeneral) {
    if (picked.length >= count) break;
    picked.push(r.id);
  }
  for (const r of shuffledWeapon) {
    if (picked.length >= count) break;
    if (!picked.includes(r.id)) picked.push(r.id);
  }
  return picked;
}
