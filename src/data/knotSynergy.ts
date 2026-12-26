import { BoundKnot, CompanionId, DuoResonanceId, KeepsakeId, WeaveRelicId } from '../types';
import { DUO_RESONANCE_MAP, WEAVE_RELIC_MAP, computeActiveDuoResonances } from './buildTree';
import { COMPANION_MAP, KEEPSAKE_MAP } from './roguelikeData';

export type CompanionDyeElement = 'burn' | 'paint' | 'chill' | 'spark' | 'impact';

export interface KnotBondPreview {
  isSoulmate: boolean;
  modeLabel: string;
  bondTitle: string;
  cardShortLine: string;
  detailDesc: string;
  thankLine: string;
  dyeElement: CompanionDyeElement;
}

export interface CampfireGiftEvaluation {
  keepsakeId: KeepsakeId;
  isSoulmate: boolean;
  bond: KnotBondPreview;
  unlockedDuos: DuoResonanceId[];
  fedWeaveNames: string[];
}

export function getCompanionDyeElement(companionId: CompanionId): CompanionDyeElement {
  switch (companionId) {
    case 'match_girl':
      return 'burn';
    case 'painter':
      return 'paint';
    case 'grandpa':
    case 'sculptor':
      return 'chill';
    case 'diviner':
    case 'postman':
      return 'spark';
    case 'shiba':
    case 'forester':
      return 'impact';
  }
}

export function getCompanionDyeColor(companionId: CompanionId): string {
  switch (getCompanionDyeElement(companionId)) {
    case 'burn':
      return '#ff7b29';
    case 'paint':
      return '#ff5d8f';
    case 'chill':
      return '#72efdd';
    case 'spark':
      return '#ffd166';
    case 'impact':
      return '#f4b942';
  }
}

const SOULMATE_SPECS: Record<
  CompanionId,
  { title: string; cardShort: string; detail: string }
> = {
  painter: {
    title: '【春色满园】',
    cardShort: '全队增幅 ×1.3 · 爆裂扩域',
    detail: '画师 ×1.3 增幅突破站位惠及全队，彩墨溅射范围扩大 45%',
  },
  match_girl: {
    title: '【不灭炉火】',
    cardShort: '7.5s 融甲火海 · 火中提速',
    detail: '融甲火海延至 7.5s 且灼烧翻倍，踏入火海持续移速 +18%',
  },
  shiba: {
    title: '【牧雪大团圆】',
    cardShort: '360px 强力聚怪 · 相撞破甲',
    detail: '聚怪半径扩至 360px，被吸聚相撞的敌群额外承受破甲重击',
  },
  grandpa: {
    title: '【双声部合奏】',
    cardShort: '高频追踪音刃 · 震散弹幕',
    detail: '自动音刃频率加快 25%，每次齐射同步震散身边 155px 敌弹',
  },
  sculptor: {
    title: '【永恒冰雕】',
    cardShort: '碰线直冻 · 碎冰多破 1 甲',
    detail: '碰线敌人直接冰封 0.9s，击碎冰冻目标时额外多破 1 层冰甲',
  },
  forester: {
    title: '【护林雷棘】',
    cardShort: '[E] 金丝护体 + 荆棘破甲',
    detail: '释放 [E] 雷切获 3.5s 红线免剪护体，并震出 185px 破甲波',
  },
  postman: {
    title: '【星途急件】',
    cardShort: '冲锋落点轰出十字激光',
    detail: '每次蓄力破阵冲锋抵达终点，自动轰下一道黄金十字破甲激光',
  },
  diviner: {
    title: '【双星折射】',
    cardShort: '12 枚追踪星弹 · 继承元素',
    detail: '追踪星弹增至 12 枚，自动继承前一位同行旅人的元素属性',
  },
};

const GIFT_IMAGERY_NOUN: Record<KeepsakeId, string> = {
  lantern: '暖黄的煤油灯火',
  palette: '春天的水彩颜色',
  musicbox: '温柔的摇篮旋律',
  mirror: '映着星辉的水晶镜',
  watch: '能停住风雪的金色怀表',
  diary: '夹着红线结的舞步日记',
  map: '圈着山顶的手绘星图',
  pen: '写满心意的白羽钢笔',
};

function buildCrossThankLine(companionId: CompanionId, ksId: KeepsakeId): string {
  const gift = GIFT_IMAGERY_NOUN[ksId];
  switch (companionId) {
    case 'painter':
      return `“我原本只敢奢望一点色彩，你却把【${gift}】放进了我手心……听，我的画布正在发烫呢！”`;
    case 'match_girl':
      return `“我以为自己只想要一束火光，原来【${gift}】抱在怀里也这么暖和，长夜一点都不怕啦！”`;
    case 'shiba':
      return `“汪呜～汪！（它惊喜地嗅了嗅【${gift}】，像护着宝物一样摇着尾巴替你开路！）”`;
    case 'grandpa':
      return `“哈哈，老头子还以为你会留着【${gift}】呢！好，咱们就把这份心意吹进暴风雪里！”`;
    case 'sculptor':
      return `“……没想到你会把【${gift}】交给我。我会把它封进不碎的霜花里，一路护着你上山。”`;
    case 'forester':
      return `“把【${gift}】托付给我这粗人？……放心，只要我还站着，这股暖意绝不会灭！”`;
    case 'postman':
      return `“好家伙，带着你这份【${gift}】赶路，老邮差脚底下像生了风——山顶准时送达！”`;
    case 'diviner':
      return `“星盘没有算到你会递来【${gift}】……意料之外的馈赠，反而织出了更耀眼的星轨！”`;
  }
}

function buildCrossDyeMechanicsText(
  companionId: CompanionId,
  ksId: KeepsakeId
): { title: string; cardShort: string; detail: string } {
  const dye = getCompanionDyeElement(companionId);

  if (ksId === 'musicbox') {
    const mapByDye: Record<CompanionDyeElement, [string, string, string]> = {
      burn: ['【烈焰音刃】', '自动齐射烈焰音刃 · 融甲', '每 0.9s 自动齐射烈焰灼烧音刃，远程持续融化厚冰甲'],
      paint: ['【彩墨音刃】', '自动齐射彩墨音刃 · 易伤', '每 0.9s 自动齐射彩墨音刃，远程铺满易伤与爆裂溅射'],
      chill: ['【寒霜音刃】', '自动齐射寒霜音刃 · 冰封', '每 0.9s 自动齐射寒霜音刃，远程穿透并冻结沿途敌群'],
      spark: ['【超频星刃】', '自动齐射电弧音刃 · 引雷', '每 0.9s 自动齐射双层电弧音刃，极速触发连锁落雷'],
      impact: ['【重锤音刃】', '自动齐射重击音刃 (+1 枚)', '每 0.9s 额外多射 1 枚穿透重击音刃，震退沿途敌群'],
    };
    const [title, cardShort, detail] = mapByDye[dye];
    return { title, cardShort, detail };
  }

  if (ksId === 'mirror') {
    const mapByDye: Record<CompanionDyeElement, [string, string, string]> = {
      burn: ['【炽焰星弹】', '爆射 8 枚烈焰星弹 · 融裂', '爆发散射 8 枚追踪星弹，同时冰冻并灼烧直触热胀融裂'],
      paint: ['【彩墨星弹】', '爆射 8 枚彩墨星弹 · 易伤', '爆发散射 8 枚追踪星弹，全屏自动索敌挂满彩墨易伤'],
      chill: ['【极寒星弹】', '爆射 8 枚深冻星弹 · 1.8s', '爆发散射 8 枚重霜追踪星弹，冻结时长大幅延长至 1.8s'],
      spark: ['【雷鸣星弹】', '爆射 8 枚雷弧星弹 · 落雷', '爆发散射 8 枚高压电弧星弹，命中冻结目标瞬间引发连锁雷'],
      impact: ['【碎甲星弹】', '爆射 10 枚穿透星弹 · 碎甲', '追踪星弹增至 10 枚且穿透提升，密集轰碎重坦厚冰甲'],
    };
    const [title, cardShort, detail] = mapByDye[dye];
    return { title, cardShort, detail };
  }

  if (ksId === 'map') {
    const mapByDye: Record<CompanionDyeElement, [string, string, string]> = {
      burn: ['【十字火柱】', '贯屏烈焰十字柱 · 融穿甲', '爆发轰出贯屏烈焰十字光柱，沿线灼烧敌群并融穿厚冰甲'],
      paint: ['【彩墨星轨】', '贯屏彩墨十字柱 · 连爆', '爆发轰出贯屏彩墨激光，涂满易伤并串联引爆沿途画布'],
      chill: ['【冰封星轨】', '贯屏寒霜十字柱 · 冰封', '爆发轰出贯屏寒霜激光，瞬间冻结整条十字走廊的敌群'],
      spark: ['【天罚雷轨】', '贯屏雷霆十字柱 · 落雷', '爆发轰出双层电弧十字激光，横扫瞬间劈落成片连锁雷'],
      impact: ['【破城星轨】', '贯屏重击十字柱 · 碎 2 甲', '爆发轰出重击震退十字光柱，直接粉碎沿途敌人 2 层冰甲'],
    };
    const [title, cardShort, detail] = mapByDye[dye];
    return { title, cardShort, detail };
  }

  if (ksId === 'pen') {
    switch (companionId) {
      case 'shiba':
        return {
          title: '【瞬发聚怪雷】',
          cardShort: '[E] 雷切瞬发 250px 聚怪',
          detail: '按 [E] 闪电直切缩至 3s，瞬发 250px 强力聚怪一网打尽',
        };
      case 'grandpa':
      case 'sculptor':
        return {
          title: '【瞬发冰封雷】',
          cardShort: '[E] 雷切瞬发清弹 + 冰封',
          detail: '按 [E] 闪电直切缩至 3s，瞬发清散弹幕并冰封 195px 敌群 1.4s',
        };
      case 'match_girl':
        return {
          title: '【瞬发融甲雷】',
          cardShort: '[E] 雷切瞬发融甲火环',
          detail: '按 [E] 闪电直切缩至 3s，瞬发炸开 195px 融甲烈焰火环',
        };
      case 'painter':
        return {
          title: '【瞬发泼墨雷】',
          cardShort: '[E] 雷切瞬发泼墨引爆',
          detail: '按 [E] 闪电直切缩至 3s，瞬发泼洒 230px 彩墨并引爆脚下画布',
        };
      default:
        return {
          title: '【瞬发疾电闪】',
          cardShort: '[E] 雷切获极速 + 双电弧',
          detail: '按 [E] 闪电直切缩至 3s，赋予 1.8s 幽灵极速并叠双层电弧',
        };
    }
  }

  if (ksId === 'lantern') {
    return {
      title: '【引燃附魔】',
      cardShort: '附带融甲火海 · 多破 1 甲',
      detail: '旅人技能同步引燃敌群、留下融甲火海，并额外多破 1 层冰甲',
    };
  }
  if (ksId === 'palette') {
    return {
      title: '【春彩附魔】',
      cardShort: '附带彩墨易伤 · 击杀溅射',
      detail: '旅人技能命中挂彩墨易伤，击杀目标触发范围彩墨爆裂溅射',
    };
  }
  if (ksId === 'watch') {
    return {
      title: '【凝时共振】',
      cardShort: '爆发全屏定格 · 威能 +30%',
      detail: '每次爆发定格全场 1.2s，期间旅人技能威能 +30% 并触发碎冰',
    };
  }
  return {
    title: '【广域扩幅】',
    cardShort: '围巾 +120px · 范围 +35%',
    detail: '红线永久暴涨 +120px，旅人技能范围与持续时间同步扩大 35%',
  };
}

export function describeKnotBond(
  companionId: CompanionId,
  keepsakeId: KeepsakeId
): KnotBondPreview {
  const comp = COMPANION_MAP[companionId];
  const isSoulmate = comp.preferredKeepsake === keepsakeId;
  const dyeElement = getCompanionDyeElement(companionId);

  if (isSoulmate) {
    const spec = SOULMATE_SPECS[companionId];
    return {
      isSoulmate: true,
      modeLabel: '♥ 知音专精',
      bondTitle: spec.title,
      cardShortLine: spec.cardShort,
      detailDesc: spec.detail,
      thankLine: comp.matchedThankLine,
      dyeElement,
    };
  }

  const cross = buildCrossDyeMechanicsText(companionId, keepsakeId);
  return {
    isSoulmate: false,
    modeLabel: '✦ 跨界染色',
    bondTitle: cross.title,
    cardShortLine: cross.cardShort,
    detailDesc: cross.detail,
    thankLine: buildCrossThankLine(companionId, keepsakeId),
    dyeElement,
  };
}

/**
 * 实时评估篝火界面把某件信物交给当前旅人后的三维收益：
 * 1) 是否为知音专精 (+1★ + 专属被动)
 * 2) 是否立刻点亮新的【双色织鸣】
 * 3) 直接喂给哪些已习得的【红线织法】
 */
export function evaluateCampfireKeepsakeOption(
  keepsakeId: KeepsakeId,
  companionId: CompanionId,
  currentKnots: BoundKnot[],
  ownedRelics: Set<WeaveRelicId>
): CampfireGiftEvaluation {
  const bond = describeKnotBond(companionId, keepsakeId);
  const beforeDuos = new Set(computeActiveDuoResonances(currentKnots, ownedRelics));

  const simulatedKnots: BoundKnot[] = currentKnots.map((k) => ({ ...k }));
  const existing = simulatedKnots.find((k) => k.companionId === companionId);
  if (existing) {
    existing.keepsakeId = keepsakeId;
    if (bond.isSoulmate) existing.stars = Math.min(3, existing.stars + 1);
  } else {
    simulatedKnots.push({
      uid: 'sim',
      companionId,
      keepsakeId,
      stars: bond.isSoulmate ? 2 : 1,
      pulseTimer: 0,
      autoFireCd: 0,
    });
  }

  const afterDuos = computeActiveDuoResonances(simulatedKnots, ownedRelics);
  const unlockedDuos = afterDuos.filter((d) => !beforeDuos.has(d));

  const ks = KEEPSAKE_MAP[keepsakeId];
  const fedWeaveNames: string[] = [];
  for (const rId of ownedRelics) {
    const rDef = WEAVE_RELIC_MAP[rId];
    const feedsDirect =
      (keepsakeId === 'lantern' && (rId === 'campfire_rekindle' || rId === 'ember_thread')) ||
      (keepsakeId === 'palette' && rId === 'prism_canvas') ||
      ((keepsakeId === 'watch' || keepsakeId === 'mirror') && rId === 'frost_braid') ||
      ((keepsakeId === 'musicbox' || keepsakeId === 'map' || keepsakeId === 'pen') &&
        rId === 'volt_spool') ||
      (keepsakeId === 'diary' && rId === 'shepherd_cord') ||
      rId === 'harmonic_tether' ||
      rDef.tags.some((t) => ks.tags.includes(t));
    if (feedsDirect && fedWeaveNames.length < 2) {
      fedWeaveNames.push(rDef.name);
    }
  }

  return {
    keepsakeId,
    isSoulmate: bond.isSoulmate,
    bond,
    unlockedDuos,
    fedWeaveNames,
  };
}

export function formatUnlockedDuoBadge(duoIds: DuoResonanceId[]): string {
  if (duoIds.length === 0) return '';
  if (duoIds.length === 1) return `★ 点亮【${DUO_RESONANCE_MAP[duoIds[0]].name}】`;
  return `★ 点亮【${DUO_RESONANCE_MAP[duoIds[0]].name}】等 ${duoIds.length} 项织鸣`;
}
