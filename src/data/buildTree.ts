import {
  AugmentTier,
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
    loveSubtitle: '「把需要守护的人，一圈圈抱进怀里」',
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
    loveSubtitle: '「缠紧双臂红线，替身后的人劈开风雪」',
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
    loveSubtitle: '「走得再远，红线另一头始终系着你」',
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
  // ===== 10 枚通用机制改件（跨所有红毛线武器通用，具备白银 / 鎏金 / 棱彩三阶成长） =====
  {
    id: 'ember_thread',
    name: '余烬线芯',
    badge: '灼烧引爆',
    slotKind: 'burst',
    slotLabel: '元素爆发',
    triggerLabel: '擦线 / 核心爆破时',
    icon: 'lantern',
    iconImg: './assets/augments/ember_thread.png',
    accentColor: '#ff6b35',
    baseTier: 'silver',
    tags: ['burn', 'zone'],
    desc: '碰触挂灼烧融甲，爆破引爆存量灼烧，阵亡传染余烬。',
    synergyHint: '配彩墨觉醒【霓虹烈焰】 · 配冰系觉醒【热胀融裂】',
    tiers: {
      silver: {
        headline: '碰触挂灼烧融甲 · 爆破引爆灼烧，死后传染 <b>100px</b>',
      },
      gold: {
        headline: '融爆伤 <b>+35%</b> · 死后灼烧传染扩至 <b>135px</b>',
        extraNote: '鎏金：灼烧每秒融化冰甲效率大幅提升',
      },
      prismatic: {
        headline: '融爆伤 <b>+70%</b> · 阵亡炸开 <b>170px 烈焰新星</b>破甲',
        extraNote: '棱彩质变：新星直接粉碎周围 1 层厚冰甲',
      },
    },
  },
  {
    id: 'prism_canvas',
    name: '叠影画布',
    badge: '铺场连爆',
    slotKind: 'loop',
    slotLabel: '场地连爆',
    triggerLabel: '核心爆破落点',
    icon: 'palette',
    iconImg: './assets/augments/prism_canvas.png',
    accentColor: '#e056fd',
    baseTier: 'gold',
    tags: ['paint', 'zone'],
    desc: '留下持久彩墨易伤画布，新爆破触及旧画布触发连锁范围爆炸。',
    synergyHint: '配【回响双结】觉醒【多米诺回响】 · 配火觉醒【霓虹烈焰】',
    tiers: {
      silver: {
        headline: '留 <b>6s</b> 彩墨易伤区 · 新爆破碰旧区触发<b>连锁引爆</b>',
      },
      gold: {
        headline: '留 <b>8s</b> 彩墨区 · 连爆扩至 <b>175px</b>、伤害 <b>+30%</b>',
        extraNote: '鎏金：冰面可同时共存 7 张画布',
      },
      prismatic: {
        headline: '留 <b>10s</b> 彩墨区 · 连爆自动<b>向心吸怪</b>且伤 <b>+65%</b>',
        extraNote: '棱彩质变：彩墨怪阵亡溅射范围翻倍',
      },
    },
  },
  {
    id: 'volt_spool',
    name: '电弧线轴',
    badge: '落雷刷冲',
    slotKind: 'dash',
    slotLabel: '电弧冲刺',
    triggerLabel: '擦线 / 命中叠满 3 层',
    icon: 'pen',
    iconImg: './assets/augments/volt_spool.png',
    accentColor: '#00f5d4',
    baseTier: 'silver',
    tags: ['spark', 'impact'],
    desc: '满 3 层电弧劈落连锁破甲雷，同时返还冲刺冷却。',
    synergyHint: '配冰系觉醒【超导碎甲】连跳 3 敌碎 2 层甲',
    tiers: {
      silver: {
        headline: '满 3 层劈<b>连锁破甲雷</b> · 返还 <b>45%</b> 冲刺冷却',
      },
      gold: {
        headline: '落雷伤 <b>+30%</b>、多跳 <b>+1 敌</b> · 返还 <b>70%</b> 冲刺',
        extraNote: '鎏金：每次核心爆破直接叠加 2 层电弧',
      },
      prismatic: {
        headline: '落雷<b>双道齐劈</b>跳 <b>4 敌</b> · 立刻 <b>100% 瞬刷冲刺</b>',
        extraNote: '棱彩质变：落雷直接粉碎 2 层厚冰甲',
      },
    },
  },
  {
    id: 'echo_knot',
    name: '回响双结',
    badge: '延迟再爆',
    slotKind: 'burst',
    slotLabel: '延迟再爆',
    triggerLabel: '核心爆破 0.5s 后',
    icon: 'diviner',
    iconImg: './assets/augments/echo_knot.png',
    accentColor: '#c77dff',
    baseTier: 'gold',
    tags: ['impact', 'zone'],
    desc: '核心爆破后原地再次炸出延迟回响副震并额外破甲。',
    synergyHint: '配【叠影画布】觉醒【多米诺回响】全场连炸',
    tiers: {
      silver: {
        headline: '0.55s 后原地再震 <b>38%</b> 伤害 · 额外破 <b>1</b> 层甲',
      },
      gold: {
        headline: '0.42s 快震 <b>52%</b> 伤害 · 范围扩至 <b>170px</b> 破甲',
        extraNote: '鎏金：缩短延迟，移动怪也难逃二次震爆',
      },
      prismatic: {
        headline: '广域 <b>205px</b> 再震 <b>72%</b> 伤害 · 直接破 <b>2</b> 层甲',
        extraNote: '棱彩质变：回响瞬间强力向心聚拢敌人',
      },
    },
  },
  {
    id: 'clockwork_stars',
    name: '发条伴星',
    badge: '伴星齐射',
    slotKind: 'burst',
    slotLabel: '伴星齐射',
    triggerLabel: '绕身护体 / 爆破齐射',
    icon: 'musicbox',
    iconImg: './assets/augments/clockwork_stars.png',
    accentColor: '#ffd166',
    baseTier: 'gold',
    tags: ['spark', 'zone'],
    desc: '伙伴化作绕身发条星体拦截冰锥，爆破时齐射追踪元素星弹。',
    synergyHint: '自动继承火 / 冰 / 彩墨 / 电弧元素特效',
    tiers: {
      silver: {
        headline: '伴星绕身拦冰锥 · 爆破时每星齐射 <b>1</b> 枚追踪星弹',
      },
      gold: {
        headline: '伴星 <b>+1 颗</b> · 星弹伤 <b>+30%</b> 且可穿透 <b>2</b> 敌',
        extraNote: '鎏金：全额继承当前火/冰/彩墨状态',
      },
      prismatic: {
        headline: '伴星 <b>+2 颗星核</b> · 每次爆破齐射<b>双发穿透星芒</b>',
        extraNote: '棱彩质变：星体穿透附带电弧充能',
      },
    },
  },
  {
    id: 'frost_braid',
    name: '寒霜编丝',
    badge: '冰碎溅射',
    slotKind: 'burst',
    slotLabel: '寒冰碎刺',
    triggerLabel: '爆破冻结 / 冰冻阵亡',
    icon: 'mirror',
    iconImg: './assets/augments/frost_braid.png',
    accentColor: '#72efdd',
    baseTier: 'silver',
    tags: ['chill', 'zone'],
    desc: '核心爆破冻结范围内敌人，冰冻怪阵亡炸裂穿透寒冰碎刺。',
    synergyHint: '配火觉醒【热胀融裂】 · 配雷觉醒【超导碎甲】',
    tiers: {
      silver: {
        headline: '爆破冻结 <b>1.1s</b> · 冰冻阵亡炸出 <b>3</b> 枚穿透冰刺',
      },
      gold: {
        headline: '爆破冻结 <b>1.5s</b> · 阵亡炸出 <b>5</b> 枚高伤穿透冰刺',
        extraNote: '鎏金：冰刺命中追加 0.9s 深度冻结',
      },
      prismatic: {
        headline: '爆破冻结 <b>2.0s</b> · 阵亡炸出 <b>7</b> 枚破甲连锁冰刺',
        extraNote: '棱彩质变：冰刺自带破甲且极易触发连锁冰爆',
      },
    },
  },
  {
    id: 'campfire_rekindle',
    name: '余灰复燃',
    badge: '火场永续',
    slotKind: 'loop',
    slotLabel: '篝火联动',
    triggerLabel: '爆破触及灰烬篝火',
    icon: 'match_girl',
    iconImg: './assets/augments/campfire_rekindle.png',
    accentColor: '#ff9f1c',
    baseTier: 'silver',
    tags: ['burn', 'zone'],
    desc: '核心爆破强行复燃熄灭的灰烬篝火，并显著扩大所有火海覆盖范围。',
    synergyHint: '配吞火霜兽反烹破甲与地形织绒护盾有奇效',
    tiers: {
      silver: {
        headline: '复燃灰烬篝火 <b>+1 薪</b> · 火海半径扩至 <b>165px</b>',
      },
      gold: {
        headline: '复燃 <b>+2 薪</b> · 火海扩至 <b>200px</b> 且灼烧伤 <b>+35%</b>',
        extraNote: '鎏金：复燃瞬间额外爆发一次融甲火环',
      },
      prismatic: {
        headline: '复燃回满 <b>3 薪</b> · 火海 <b>235px</b> 并立刻赠<b>织绒护盾</b>',
        extraNote: '棱彩质变：巨幅火域持续灼烧并压制重甲怪',
      },
    },
  },
  {
    id: 'swift_shuttle',
    name: '极速滑梭',
    badge: '疾风溜冰',
    slotKind: 'dash',
    slotLabel: '极速轻跃',
    triggerLabel: '常态滑行 / 冲刺穿怪',
    icon: 'postman',
    iconImg: './assets/augments/swift_shuttle.png',
    accentColor: '#90e0ef',
    baseTier: 'silver',
    tags: ['impact', 'spark'],
    desc: '永久提升冰面移速并缩短轻跃与织步滑闪冷却，冲刺穿怪叠电弧与底伤。',
    synergyHint: '织环织步瞬斩更频繁 · 飞梭风筝换角更顺滑',
    tiers: {
      silver: {
        headline: '移速 <b>+15%</b>、轻跃/织步 <b>-25% CD</b> · 穿怪叠 1 层电弧',
      },
      gold: {
        headline: '移速 <b>+22%</b>、轻跃/织步 <b>-35% CD</b> · 穿怪叠 <b>2 层电弧</b>',
        extraNote: '鎏金：冲刺无敌帧延长 +0.10s，手感更飘逸',
      },
      prismatic: {
        headline: '移速 <b>+30%</b>、轻跃/织步 <b>-45% CD</b> · 穿怪直接<b>劈落电雷</b>',
        extraNote: '棱彩质变：每次冲刺穿怪叠 +24 底伤并可劈碎冰丝',
      },
    },
  },
  {
    id: 'thorn_weave',
    name: '荆棘织铠',
    badge: '反震护盾',
    slotKind: 'shield',
    slotLabel: '护盾反震',
    triggerLabel: '地形织绒护盾生效/破裂',
    icon: 'shield_silk',
    iconImg: './assets/augments/thorn_weave.png',
    accentColor: '#90be6d',
    baseTier: 'silver',
    tags: ['impact', 'zone'],
    desc: '大幅缩短地形织绒护盾冷却，破盾时炸出大范围荆棘反震波破甲。',
    synergyHint: '绕柱 / 顺风 / 借火高频博弈的最强安全网',
    tiers: {
      silver: {
        headline: '护盾冷却缩至 <b>4.2s</b> · 破盾反震 <b>75</b> 伤并破 1 甲',
      },
      gold: {
        headline: '护盾冷却 <b>3.2s</b> · 破盾反震 <b>115</b> 伤并冻结 <b>1.2s</b>',
        extraNote: '鎏金：震波范围扩至 220px 弹飞贴脸怪',
      },
      prismatic: {
        headline: '护盾冷却 <b>2.4s</b> · 破盾炸 <b>165</b> 伤雷火波碎 <b>2</b> 层甲',
        extraNote: '棱彩质变：织绒护盾持续时间永久 +1.5s',
      },
    },
  },
  {
    id: 'harmonic_tether',
    name: '共鸣纺锤',
    badge: '百搭混色',
    slotKind: 'burst',
    slotLabel: '混色放大',
    triggerLabel: '按当前持有元素种类',
    icon: 'shiba',
    iconImg: './assets/augments/harmonic_tether.png',
    accentColor: '#ff8fa3',
    baseTier: 'silver',
    tags: ['zone', 'spark'],
    desc: '持有的元素标签种类越多，核心爆破增伤与聚怪牵引越强。',
    synergyHint: '混搭多元素信物与改件的万金油增幅器',
    tiers: {
      silver: {
        headline: '每凑 1 种元素标签，核心爆破 <b>+12%</b> 加算增伤',
      },
      gold: {
        headline: '每凑 1 种元素 <b>+18%</b> · 每组双元素共鸣再 <b>+15%</b>',
        extraNote: '鎏金：核心爆破附带中距离聚怪牵引',
      },
      prismatic: {
        headline: '每凑 1 种元素 <b>+24%</b> · 爆破触发 <b>240px 强聚怪</b>',
        extraNote: '棱彩质变：每点亮 1 组共鸣额外提供 +1 破甲',
      },
    },
  },

  // ===== 6 枚武器专属改造件（类似 Hades 代达罗斯之锤，仅对当前武器出现） =====
  {
    id: 'shepherd_cord',
    name: '牧羊紧绳',
    badge: '织环专属',
    slotKind: 'weapon',
    slotLabel: '织环质变',
    triggerLabel: '画圈围牧 / 闭合暖区',
    icon: 'spool',
    iconImg: './assets/augments/shepherd_cord.png',
    accentColor: '#ff5d8f',
    weaponOnly: 'loop_scarf',
    baseTier: 'prismatic',
    tags: ['zone'],
    desc: '强化红毛线软墙阻怪与消弹范围，踩入自己刚织的全彩暖区提速。',
    synergyHint: '织环绕圈手感质变核心',
    tiers: {
      silver: {
        headline: '软墙阻怪增强 · 闭合消弹 <b>115px</b>，暖区移速 <b>+20%</b>',
      },
      gold: {
        headline: '强力围牧阻逃 · 消弹 <b>150px</b>，红线永久 <b>+75px</b>',
        extraNote: '鎏金：暖区移速提升至 +28%',
      },
      prismatic: {
        headline: '极致围牧软墙 · 蒸发 <b>200px</b> 弹幕，红线 <b>+120px</b>',
        extraNote: '棱彩质变：每蒸发 1 枚弹幕叠 +8 底伤',
      },
    },
  },
  {
    id: 'pillar_compass',
    name: '圆规借力',
    badge: '织环专属',
    slotKind: 'weapon',
    slotLabel: '织环质变',
    triggerLabel: '绕柱 / 桥墩合环命中',
    icon: 'sculptor',
    iconImg: './assets/augments/pillar_compass.png',
    accentColor: '#ffd166',
    weaponOnly: 'loop_scarf',
    baseTier: 'gold',
    tags: ['zone', 'impact'],
    desc: '绕灯柱或桥墩合环增伤、立即刷新冲刺冷却并延长织绒护盾。',
    synergyHint: '松林与古桥地形战神改件',
    tiers: {
      silver: {
        headline: '绕柱增伤 <b>1.26×</b> · 立即刷新冲刺，护盾延至 <b>6s</b>',
      },
      gold: {
        headline: '绕柱增伤 <b>1.32×</b> · 刷冲刺且额外破 <b>1</b> 层厚冰甲',
        extraNote: '鎏金：绕柱合环自动向心聚怪 240px',
      },
      prismatic: {
        headline: '绕柱触达 <b>1.35×</b> 上限 · 护盾 <b>7.5s</b> 并劈 <b>3 道星雷</b>',
        extraNote: '棱彩质变：顺风带合环也同步刷新冲刺',
      },
    },
  },
  {
    id: 'spring_coil_fist',
    name: '超压发条拳',
    badge: '绷弦专属',
    slotKind: 'weapon',
    slotLabel: '绷弦质变',
    triggerLabel: '长按拉弦蓄力 / 满蓄重拳',
    icon: 'fist_wrap',
    iconImg: './assets/augments/spring_coil_fist.png',
    accentColor: '#ff9f1c',
    weaponOnly: 'taut_fist',
    baseTier: 'gold',
    tags: ['impact'],
    desc: '大幅提速拉弦蓄力并缓和蓄力移速惩罚，满蓄松手先微拢前方敌人再轰飞。',
    synergyHint: '显著提升蓄力重拳的容错率与前场抓人手感',
    tiers: {
      silver: {
        headline: '蓄力缩至 <b>0.45s</b>、蓄力移速惩罚减半 · 满蓄先<b>微拢前方怪</b>',
      },
      gold: {
        headline: '蓄力缩至 <b>0.40s</b> · 扇区拢怪加深，重拳加算 <b>+18% 增伤</b>',
        extraNote: '鎏金：更广前方拳风引力，连招衔接顺畅',
      },
      prismatic: {
        headline: '蓄力缩至 <b>0.36s</b> · 满蓄重拳蒸发前方弹幕并<b>缩短后摇</b>',
        extraNote: '棱彩质变：高压弹幕海下也能强顶蓄力轰出重拳',
      },
    },
  },
  {
    id: 'wall_breaker_slam',
    name: '撞柱崩甲拳',
    badge: '绷弦专属',
    slotKind: 'weapon',
    slotLabel: '绷弦质变',
    triggerLabel: '重拳将怪轰撞柱/墙/怪',
    icon: 'forester',
    iconImg: './assets/augments/wall_breaker_slam.png',
    accentColor: '#f4a261',
    weaponOnly: 'taut_fist',
    baseTier: 'prismatic',
    tags: ['impact', 'burn'],
    desc: '定向重拳击飞增强，敌人撞柱、撞墙或保龄球撞怪炸出崩甲震波并长时间眩晕。',
    synergyHint: '把近战玩成高上限桌球保龄球处决流，专克厚甲重坦',
    tiers: {
      silver: {
        headline: '击飞 <b>+40%</b> · 撞柱/墙/怪炸 <b>130px</b> 波碎 <b>2</b> 甲晕 <b>1.6s</b>',
      },
      gold: {
        headline: '撞击震波 <b>165px</b>、伤 <b>+45%</b> 附灼烧并赠<b>织绒护盾</b>',
        extraNote: '鎏金：击飞力度增至 +55%',
      },
      prismatic: {
        headline: '撞击炸 <b>205px 烈焰崩岩波</b> · 碎 <b>3</b> 层甲并晕 <b>2.2s</b>',
        extraNote: '棱彩质变：震波直接轰碎沿途全部冰丝墙',
      },
    },
  },
  {
    id: 'five_needle_loom',
    name: '五针织网',
    badge: '飞梭专属',
    slotKind: 'weapon',
    slotLabel: '飞梭质变',
    triggerLabel: '同时钉场 ≥ 2 根织针',
    icon: 'needle',
    iconImg: './assets/augments/five_needle_loom.png',
    accentColor: '#00f5d4',
    weaponOnly: 'shuttle_needle',
    baseTier: 'prismatic',
    tags: ['zone', 'burn'],
    desc: '提高同时钉场织针上限（4~6 针右键收线协同高达 0.95×），相邻插针连出灼热绊索。',
    synergyHint: '无需射空即可随时右键拉爆红线绊网',
    tiers: {
      silver: {
        headline: '织针上限 <b>3 → 5 根</b> · 相邻织针连出<b>灼热绊索</b>减速烫伤',
      },
      gold: {
        headline: '织针 <b>5 根</b> · 绊索烫伤 <b>+60%</b> 且织针射程 <b>+20%</b>',
        extraNote: '鎏金：敌人碰绊索同时染彩墨易伤',
      },
      prismatic: {
        headline: '织针上限 <b>6 根</b> · 绊索首尾闭合织成<b>拦弹灼热红网</b>',
        extraNote: '棱彩质变：红网直接拦截摧毁敌方冰锥弹幕',
      },
    },
  },
  {
    id: 'barbed_recall',
    name: '倒刺拔针',
    badge: '飞梭专属',
    slotKind: 'weapon',
    slotLabel: '飞梭质变',
    triggerLabel: '右键猛扯收线回抽时',
    icon: 'pen',
    iconImg: './assets/augments/barbed_recall.png',
    accentColor: '#72efdd',
    weaponOnly: 'shuttle_needle',
    baseTier: 'gold',
    tags: ['impact', 'spark'],
    desc: '提升右键收线割裂增伤，多针齐扯刷新轻跃冷却并引发拔针电弧震爆。',
    synergyHint: 'WASD 换角拉满扇面后右键瞬间收割',
    tiers: {
      silver: {
        headline: '右键回抽 <b>+22%</b> · 扯回 <b>≥3 针</b>立刻刷新轻跃并叠电弧',
      },
      gold: {
        headline: '右键回抽 <b>+34%</b> · 扯回 <b>≥2 针</b>刷轻跃并挂 <b>2 层电弧</b>',
        extraNote: '鎏金：拔针额外多粉碎 1 层厚冰甲',
      },
      prismatic: {
        headline: '右键回抽 <b>+48%</b> · 每根拔出的针原地炸出<b>电弧冰刺</b>',
        extraNote: '棱彩质变：扯回 ≥3 针立刻获得限时织绒护盾',
      },
    },
  },
];

export const WEAVE_RELIC_MAP: Record<WeaveRelicId, WeaveRelicDef> = Object.fromEntries(
  WEAVE_RELICS.map((r) => [r.id, r])
) as Record<WeaveRelicId, WeaveRelicDef>;

export const AUGMENT_TIER_META: Record<
  AugmentTier,
  {
    rank: 1 | 2 | 3;
    roman: string;
    label: string;
    ceremonyTitle: string;
    ceremonySub: string;
    frameImg: string;
    accentColor: string;
    upgradeCost: number | null;
    nextTier: AugmentTier | null;
  }
> = {
  silver: {
    rank: 1,
    roman: 'I',
    label: '白银织法',
    ceremonyTitle: '白银织法 · 初雪起针',
    ceremonySub: '奠定红毛线手感与元素底色 · 可消耗 1 朵干花单独重随任意织法卡',
    frameImg: './assets/ui/card_silver_frame.png',
    accentColor: '#8ba4b8',
    upgradeCost: 3,
    nextTier: 'gold',
  },
  gold: {
    rank: 2,
    roman: 'II',
    label: '鎏金织法',
    ceremonyTitle: '鎏金织法 · 发条缠丝',
    ceremonySub: '核心连携引擎成型 · 直接以鎏金阶入列，解锁进阶编织特效',
    frameImg: './assets/ui/card_gold_frame.png',
    accentColor: '#d9982e',
    upgradeCost: 5,
    nextTier: 'prismatic',
  },
  prismatic: {
    rank: 3,
    roman: 'III',
    label: '棱彩织法',
    ceremonyTitle: '棱彩织法 · 星辉成锦',
    ceremonySub: '最高阶规则改写 · 保底混入武器专属质变或双色织鸣关键件',
    frameImg: './assets/ui/card_prismatic_frame.png',
    accentColor: '#c9417c',
    upgradeCost: null,
    nextTier: null,
  },
};

export const SYNERGY_TAG_LABEL: Record<SynergyTag, { name: string; color: string }> = {
  burn: { name: '灼烧', color: '#ff6b35' },
  paint: { name: '彩墨', color: '#d647eb' },
  chill: { name: '寒霜', color: '#2ea8c4' },
  spark: { name: '电弧', color: '#0b9e96' },
  impact: { name: '重击', color: '#c46c19' },
  zone: { name: '广域', color: '#b5395a' },
};

/**
 * 按夜数固定节奏决定本夜红线织法抽卡品质（Spec 008 / 014）：
 * - 标准 5 夜：第 1 夜破晓 → 白银织法；第 2 夜 → 鎏金织法；第 3 夜 → 棱彩织法；第 4 夜 → 棱彩织法
 * - 3 夜速览：第 1 夜破晓 → 鎏金织法；第 2 夜 → 棱彩织法
 */
export function getDraftTierForWave(clearedWave: number, quickMode: boolean): AugmentTier {
  if (quickMode) {
    return clearedWave <= 1 ? 'gold' : 'prismatic';
  }
  if (clearedWave <= 1) return 'silver';
  if (clearedWave === 2) return 'gold';
  return 'prismatic';
}

export function getAugmentRank(tier: AugmentTier | undefined | null): 0 | 1 | 2 | 3 {
  if (!tier) return 0;
  return AUGMENT_TIER_META[tier].rank;
}

export function getNextAugmentTier(tier: AugmentTier): AugmentTier | null {
  return AUGMENT_TIER_META[tier].nextTier;
}

export function getAugmentUpgradeCost(tier: AugmentTier): number | null {
  return AUGMENT_TIER_META[tier].upgradeCost;
}

export const DUO_RESONANCES: DuoResonanceDef[] = [
  {
    id: 'neon_blaze',
    name: '霓虹烈焰',
    accentColor: '#ff5d8f',
    reqLabel: '灼烧 + 彩墨',
    desc: '全彩画布自动燃起霓虹彩焰，同时附着彩墨与灼烧，彩墨尸爆同步引燃周围！',
  },
  {
    id: 'superconduct_shatter',
    name: '超导碎甲',
    accentColor: '#72efdd',
    reqLabel: '寒霜 + 电弧',
    desc: '电弧劈中冰冻敌人触发高压超导，直接粉碎 2 层厚冰甲并连锁多跳 1 敌！',
  },
  {
    id: 'thermal_shock',
    name: '热胀融裂',
    accentColor: '#ff9f1c',
    reqLabel: '灼烧 + 寒霜',
    desc: '火打冰冻或冰打灼烧炸出 135px 蒸汽冲击波，溅射破甲并清散小雪球！',
  },
  {
    id: 'domino_echo',
    name: '极光连爆',
    accentColor: '#c77dff',
    reqLabel: '彩墨 + 电弧 / 画布回响',
    desc: '电弧落雷、[E]闪电、十字激光或延迟回响扫过彩墨区时，串联引爆沿途全部画布！',
  },
  {
    id: 'avalanche_gravity',
    name: '雪崩引力',
    accentColor: '#f4b942',
    reqLabel: '重击 + 广域',
    desc: '核心爆破产生 235px 向心雪崩引力牵引，并将内圈敌人震晕 0.85s！',
  },
  {
    id: 'shatter_hammer',
    name: '碎冰重锤',
    accentColor: '#64dfdf',
    reqLabel: '重击 + 寒霜',
    desc: '爆破或重击命中冰冻/减速目标时炸裂 4 枚破甲冰刺，并返还随身主动技 25% 冷却！',
  },
];

export const DUO_RESONANCE_MAP: Record<DuoResonanceId, DuoResonanceDef> = Object.fromEntries(
  DUO_RESONANCES.map((d) => [d.id, d])
) as Record<DuoResonanceId, DuoResonanceDef>;

function collectTagSources(
  knots: BoundKnot[],
  relics: Set<WeaveRelicId>
): Array<Set<SynergyTag>> {
  const sources: Array<Set<SynergyTag>> = [];
  for (const k of knots) {
    sources.push(new Set(COMPANION_MAP[k.companionId].tags));
    if (k.keepsakeId) {
      sources.push(new Set(KEEPSAKE_MAP[k.keepsakeId].tags));
    }
  }
  for (const rId of relics) {
    sources.push(new Set(WEAVE_RELIC_MAP[rId].tags));
  }
  return sources;
}

function hasBipartiteTags(
  sources: Array<Set<SynergyTag>>,
  tagA: SynergyTag,
  tagB: SynergyTag
): boolean {
  for (let i = 0; i < sources.length; i++) {
    if (!sources[i].has(tagA)) continue;
    for (let j = 0; j < sources.length; j++) {
      if (i !== j && sources[j].has(tagB)) return true;
    }
  }
  return false;
}

/**
 * 汇总当前玩家已激活的全部元素标签（来自同行伙伴 + 已赠觉醒信物 + 已习得红线织法）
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
 * 计算当前已自然涌现点亮的 6 大双色织鸣（严格要求至少 2 个独立来源拼接，杜绝单卡自亮！）
 */
export function computeActiveDuoResonances(
  knots: BoundKnot[],
  relics: Set<WeaveRelicId>
): DuoResonanceId[] {
  const sources = collectTagSources(knots, relics);
  const out: DuoResonanceId[] = [];
  if (hasBipartiteTags(sources, 'burn', 'paint')) out.push('neon_blaze');
  if (hasBipartiteTags(sources, 'chill', 'spark')) out.push('superconduct_shatter');
  if (hasBipartiteTags(sources, 'burn', 'chill')) out.push('thermal_shock');
  if (
    hasBipartiteTags(sources, 'paint', 'spark') ||
    (relics.has('prism_canvas') && relics.has('echo_knot'))
  ) {
    out.push('domino_echo');
  }
  if (hasBipartiteTags(sources, 'impact', 'zone')) out.push('avalanche_gravity');
  if (hasBipartiteTags(sources, 'impact', 'chill')) out.push('shatter_hammer');
  return out;
}

/**
 * 动态计算若此刻选取某张天赋卡，是否能立刻激活新的双元素共鸣或推进共鸣进度
 */
export function computeCardLiveSynergyHint(
  relicId: WeaveRelicId,
  knots: BoundKnot[],
  ownedRelics: Set<WeaveRelicId>
): { kind: 'unlock' | 'progress' | 'note'; text: string } {
  const beforeDuos = new Set(computeActiveDuoResonances(knots, ownedRelics));
  const simulated = new Set(ownedRelics);
  simulated.add(relicId);
  const afterDuos = computeActiveDuoResonances(knots, simulated);
  const newlyUnlocked = afterDuos.filter((d) => !beforeDuos.has(d));
  if (newlyUnlocked.length > 0) {
    const names =
      newlyUnlocked.length === 1
        ? `【${DUO_RESONANCE_MAP[newlyUnlocked[0]].name}】`
        : newlyUnlocked.map((d) => DUO_RESONANCE_MAP[d].name).join(' + ');
    return { kind: 'unlock', text: `★ 选取即觉醒共鸣：${names}` };
  }

  if ( newlyUnlocked.length === 0 ) {
    // fallback handled below
  }
  const def = WEAVE_RELIC_MAP[relicId];
  const curTags = collectActiveSynergyTags(knots, ownedRelics);
  if (relicId === 'harmonic_tether') {
    const nextTags = collectActiveSynergyTags(knots, simulated).size;
    return { kind: 'progress', text: `当前已凑 ${nextTags} 种元素 · 立即生效` };
  }
  if (def.tags.includes('burn') && !curTags.has('paint')) {
    return { kind: 'progress', text: '再配【彩墨 / 寒霜】可觉醒双色织鸣' };
  }
  if (def.tags.includes('paint') && !curTags.has('burn')) {
    return { kind: 'progress', text: '再配【灼烧 / 电弧】可觉醒双色织鸣' };
  }
  if (def.tags.includes('chill') && !curTags.has('spark')) {
    return { kind: 'progress', text: '再配【电弧 / 重击 / 灼烧】可觉醒双色织鸣' };
  }
  if (def.tags.includes('spark') && !curTags.has('chill')) {
    return { kind: 'progress', text: '再配【寒霜 / 彩墨】可觉醒双色织鸣' };
  }
  if (def.tags.includes('impact') && !curTags.has('zone')) {
    return { kind: 'progress', text: '再配【广域 / 寒霜】可觉醒【雪崩引力/碎冰重锤】' };
  }
  return { kind: 'note', text: def.synergyHint };
}

function shuffleList<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 为当夜品质抽取 3 张不重复的红线织法：
 * - 白银夜：优先从基础手感/元素入门池抽取
 * - 鎏金夜：优先从核心机制/流派引擎池抽取，有机会混入武器改件
 * - 棱彩夜：保底带 1 张当前武器专属质变改件（若尚未集齐），并优先推荐能立亮双色织鸣的卡
 */
export function rollHexAugmentChoices(
  weapon: WeaponFormId,
  owned: Set<WeaveRelicId>,
  tier: AugmentTier,
  knots: BoundKnot[] = [],
  count = 3
): WeaveRelicId[] {
  const available = WEAVE_RELICS.filter(
    (r) => !owned.has(r.id) && (!r.weaponOnly || r.weaponOnly === weapon)
  );
  if (available.length <= count) return available.map((r) => r.id);

  const weaponPool = shuffleList(available.filter((r) => r.weaponOnly === weapon));
  const generalPool = available.filter((r) => !r.weaponOnly);

  const tierPreferred = shuffleList(
    generalPool.filter((r) =>
      tier === 'silver'
        ? r.baseTier === 'silver'
        : tier === 'gold'
        ? r.baseTier === 'gold' || r.baseTier === 'silver'
        : true
    )
  );
  const restGeneral = shuffleList(generalPool.filter((r) => !tierPreferred.includes(r)));

  const picked: WeaveRelicId[] = [];
  const pushUnique = (id: WeaveRelicId) => {
    if (picked.length < count && !picked.includes(id)) picked.push(id);
  };

  if (tier === 'prismatic') {
    // 棱彩夜保底 1 张武器质变改件
    if (weaponPool.length > 0) pushUnique(weaponPool[0].id);
    // 若有能立刻解锁 Duo 共鸣的通用改件，优先推荐 1 张
    const duoUnlocker = shuffleList(generalPool).find(
      (r) => computeCardLiveSynergyHint(r.id, knots, owned).kind === 'unlock'
    );
    if (duoUnlocker) pushUnique(duoUnlocker.id);
  } else if (tier === 'gold') {
    if (weaponPool.length > 0 && Math.random() < 0.65) {
      pushUnique(weaponPool[0].id);
    }
  }

  for (const r of tierPreferred) pushUnique(r.id);
  for (const r of restGeneral) pushUnique(r.id);
  for (const r of weaponPool) pushUnique(r.id);

  return picked;
}

/**
 * 织法单卡独立重随：仅替换指定槽位的卡片，绝不与当前另外两张或本夜已刷出卡重复
 */
export function rollSingleReplacementAugment(
  weapon: WeaponFormId,
  owned: Set<WeaveRelicId>,
  currentChoices: WeaveRelicId[],
  seenThisNight: Set<WeaveRelicId>,
  tier: AugmentTier
): WeaveRelicId | null {
  const blocked = new Set<WeaveRelicId>([...owned, ...currentChoices]);
  const strictCandidates = WEAVE_RELICS.filter(
    (r) => !blocked.has(r.id) && !seenThisNight.has(r.id) && (!r.weaponOnly || r.weaponOnly === weapon)
  );
  const fallbackCandidates = WEAVE_RELICS.filter(
    (r) => !blocked.has(r.id) && (!r.weaponOnly || r.weaponOnly === weapon)
  );
  const pool = strictCandidates.length > 0 ? strictCandidates : fallbackCandidates;
  if (pool.length === 0) return null;

  const preferred =
    tier === 'silver'
      ? pool.filter((r) => r.baseTier === 'silver' && !r.weaponOnly)
      : tier === 'prismatic'
      ? pool.filter((r) => !!r.weaponOnly || r.baseTier === 'gold')
      : pool;
  const pickFrom = preferred.length > 0 ? preferred : pool;
  return shuffleList(pickFrom)[0].id;
}

/** 向后兼容导出名（委托至新织法抽卡函数） */
export function rollCampfireRelicChoices(
  weapon: WeaponFormId,
  owned: Set<WeaveRelicId>,
  count = 3
): WeaveRelicId[] {
  return rollHexAugmentChoices(weapon, owned, 'gold', [], count);
}
