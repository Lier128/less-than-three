import { CompanionDef, CompanionId, KeepsakeDef, KeepsakeId } from '../types';

export const KEEPSAKES: KeepsakeDef[] = [
  {
    id: 'lantern',
    slotKey: 1,
    name: '黄铜煤油灯',
    icon: 'lantern',
    activeSkillName: '提灯耀斑',
    activeSkillCd: 8.0,
    activeSkillDesc: '按 [1] 或点击：炸开暖金火环震退烧伤周围怪群，并为冰封伙伴回温！',
    bodyPerkTitle: '全屏暖昼 + 主动[1]提灯耀斑',
    bodyPerkDesc: '全溜冰场明亮可见；战斗中按 [1] 可主动释放提灯火环震退贴身怪。',
    lossPreviewDesc: '失去煤油灯：圈外化作星夜，失去主动[1]，换取每次成圈6连追踪火球+高伤火海！',
    memoryNote: '“她怕你走夜路孤单，把最后一盏暖灯挂在了你胸前。”',
    lossShortTag: '告别暖昼视野与[1]耀斑',
    knotModTitle: '【爆燃火球 ×6】',
    knotModDesc: '每次成圈直接向全场追射 6 颗高伤烈焰火球，并留下每秒 65 伤的熊熊火海！',
  },
  {
    id: 'palette',
    slotKey: 2,
    name: '水彩调色盘',
    icon: 'palette',
    activeSkillName: '泼墨易伤',
    activeSkillCd: 8.5,
    activeSkillDesc: '按 [2] 或点击：向四周怪群泼洒彩墨，减速 50% 并使其受伤 ×1.6！',
    bodyPerkTitle: '全彩世界 + 主动[2]泼墨易伤',
    bodyPerkDesc: '世界保持绚丽全彩；战斗中按 [2] 可主动泼墨减速周围怪兽并挂易伤。',
    lossPreviewDesc: '失去调色盘：圈外褪为炭笔素描，每个闭合圈炸开全彩世界并无条件总倍率 ×1.85！',
    memoryNote: '“她说，至少你眼里的冬天，应当留着春天的颜色。”',
    lossShortTag: '圈外褪为黑白素描',
    knotModTitle: '【炫彩总倍 ×1.85】',
    knotModDesc: '无任何前置条件！每次成圈总伤害直接 ×1.85，且圈死的怪物发生彩墨连环尸爆！',
  },
  {
    id: 'musicbox',
    slotKey: 3,
    name: '发条八音盒',
    icon: 'musicbox',
    activeSkillName: '音浪疾行',
    activeSkillCd: 8.0,
    activeSkillDesc: '按 [3] 或点击：音浪震开贴身怪并立即获得 2.2 秒幽灵极速滑行！',
    bodyPerkTitle: '多轨配乐 + 主动[3]音浪疾行',
    bodyPerkDesc: '常驻移速 +14%；战斗中按 [3] 可主动震开贴身怪并进入幽灵极速。',
    lossPreviewDesc: '失去八音盒：配乐潜入水底闷响，换取滑行时每 0.85 秒全自动连射追踪音刃！',
    memoryNote: '“里面录着她哼过的一小节摇篮曲，累了就听一听。”',
    lossShortTag: '乐声潜入水底与心跳',
    knotModTitle: '【自动副武 0.85s】',
    knotModDesc: '无需成圈！滑行时该护符每 0.85 秒自动朝最近怪群齐射穿透追踪星弹！',
  },
  {
    id: 'mirror',
    slotKey: 4,
    name: '占星水晶镜',
    icon: 'mirror',
    activeSkillName: '星芒齐射',
    activeSkillCd: 7.5,
    activeSkillDesc: '按 [4] 或点击：立即向周围怪兽发射 8 枚自动追踪破冰星弹！',
    bodyPerkTitle: '磁吸封口 + 主动[4]星芒齐射',
    bodyPerkDesc: '靠近线尾 48px 自动磁吸成圈；按 [4] 可主动发射 8 枚追踪星弹解围。',
    lossPreviewDesc: '失去水晶镜：磁吸缩至微距，换取每次成圈爆射 12 枚全屏追踪破冰星弹！',
    memoryNote: '“镜面映出过你们并肩看雪的夜晚，总能帮你找到归处。”',
    lossShortTag: '磁吸封口半径缩窄',
    knotModTitle: '【十二星弹新星】',
    knotModDesc: '每次成圈向全屏怪群爆射 12 枚高伤追踪冰冻星弹，清扫圈外漏网之鱼！',
  },
  {
    id: 'watch',
    slotKey: 5,
    name: '金色怀表',
    icon: 'watch',
    activeSkillName: '全屏时停',
    activeSkillCd: 11.0,
    activeSkillDesc: '按 [5] 或点击：咔哒定格冰封全屏所有怪兽（含剪刀蟹）2.4 秒！',
    bodyPerkTitle: '右键慢放 + 主动[5]全屏时停',
    bodyPerkDesc: '按住右键子弹时间微操；按 [5] 可主动时停冻结全屏怪兽 2.4 秒。',
    lossPreviewDesc: '失去金色怀表：失去右键慢放，换取每次成圈自动时停全场 1.3s + 断线核爆！',
    memoryNote: '“表盖内侧刻着一行小字：来不及的时候，就慢一点。”',
    lossShortTag: '失去右键慢放与[5]时停',
    knotModTitle: '【成圈时停 1.3s】',
    knotModDesc: '每次成圈自动冰封定格全场怪兽 1.3 秒，且一旦被剪线额外炸出全场 260 真伤！',
  },
  {
    id: 'diary',
    slotKey: 6,
    name: '羽毛日记本',
    icon: 'diary',
    activeSkillName: '纺锤暴涨',
    activeSkillCd: 8.5,
    activeSkillDesc: '按 [6] 或点击：永久增长 +35px 线长，并获 4.5 秒 +260px 巨型放线！',
    bodyPerkTitle: '极速压弯 + 主动[6]纺锤暴涨',
    bodyPerkDesc: '极致灵巧压弯；按 [6] 可立即放线暴涨 +260px 轻松包住半屏怪群。',
    lossPreviewDesc: '失去日记本：略带冰面漂移感，但直接获赠 +180px 永久线长且圈怪倍率 ×2.4！',
    memoryNote: '“扉页夹着一枚红毛线蝴蝶结，记着她教你的每一步滑行。”',
    lossShortTag: '转向带有冰面甩尾漂移',
    knotModTitle: '【巨线+180 & ×2.4】',
    knotModDesc: '镶嵌即额外再送 +180px 永久红线（合计+310px！），且每次成圈总倍率 ×2.4！',
  },
  {
    id: 'map',
    slotKey: 7,
    name: '手绘羊皮图',
    icon: 'map',
    activeSkillName: '星轨天罚',
    activeSkillCd: 9.5,
    activeSkillDesc: '按 [7] 或点击：在怪最密集处轰下横贯全屏的黄金十字激光并聚怪！',
    bodyPerkTitle: '方位罗盘 + 主动[7]星轨天罚',
    bodyPerkDesc: '高亮预警标示；战斗中按 [7] 可在怪堆中心召唤全屏黄金十字轰炸。',
    lossPreviewDesc: '失去羊皮图：失去主动[7]，换取每次成圈 100% 必轰出全屏黄金十字激光束！',
    memoryNote: '“山顶天文台被她圈了三遍——无论走多远，都在那里等你。”',
    lossShortTag: '失去主动[7]星轨天罚',
    knotModTitle: '【必发十字天罚】',
    knotModDesc: '无需连击条件！每次成圈必定从圈心轰出横贯全屏的黄金十字毁灭光束！',
  },
  {
    id: 'pen',
    slotKey: 8,
    name: '白羽钢笔',
    icon: 'pen',
    activeSkillName: '闪电封口',
    activeSkillCd: 6.5,
    activeSkillDesc: '按 [8]/[E] 或点击：无论头尾隔多远，瞬间劈出金色闪电直线强行成圈！',
    bodyPerkTitle: '清晰词条 + 主动[8/E]闪电封口',
    bodyPerkDesc: '战斗中按 [8] 或 [E]（冷却 6.5s）随时远程拉出闪电直线强行闭合成圈！',
    lossPreviewDesc: '失去白羽钢笔：文字化作星象符文，闪电封口冷却缩至 3.2s 且伤害 ×1.85！',
    memoryNote: '“原本是她用来教你，如何一笔一画写出那三个字的。”',
    lossShortTag: '界面文字化作星象密文',
    knotModTitle: '【极速闪电弦 3.2s】',
    knotModDesc: '[E]/[8] 闪电直线强行封口冷却大幅缩至 3.2 秒，且闪电成圈总伤害 ×1.85！',
  },
];

export const COMPANIONS: CompanionDef[] = [
  {
    id: 'painter',
    name: '盲眼女画师',
    title: '炫彩底色',
    shortStat: '后排×1.9',
    icon: 'painter',
    accentColor: '#ff5d8f',
    quoteFrozen: '手指冻僵了……画不出春天的颜色了……',
    quoteSaved: '虽然看不见，但我听见你的红毛线开出了彩色的花！',
    effectDesc: '染出全彩水彩区并赋予怪物易伤，使排在她后面的护符效果 ×1.9！',
  },
  {
    id: 'match_girl',
    name: '卖火柴女孩',
    title: '烈焰火环',
    shortStat: '底分+70',
    icon: 'match_girl',
    accentColor: '#ff8c42',
    quoteFrozen: '最后一根火柴……快要被风吹灭了……',
    quoteSaved: '好暖和！让我把火苗系在你的线轴上烧穿长夜吧！',
    effectDesc: '圈爆底分 +70，并向圈外追射 3 颗火球、留下持续灼烧火海！',
  },
  {
    id: 'shiba',
    name: '雪夜柴犬',
    title: '聚怪乘区',
    shortStat: '聚怪×1.6+',
    icon: 'shiba',
    accentColor: '#f4b942',
    quoteFrozen: '呜……（缩在冰晶里瑟瑟发抖）',
    quoteSaved: '汪汪！（把周围怪物全赶进你的红毛线圈里！）',
    effectDesc: '把周围怪吸进圈心，保底 ×1.5 倍率且圈内每只怪再 +0.25×！',
  },
  {
    id: 'grandpa',
    name: '口琴老人',
    title: '冰封音浪',
    shortStat: '冰封2.0s',
    icon: 'grandpa',
    accentColor: '#ffd166',
    quoteFrozen: '口琴冻住吹不响咯……长夜太冷啦……',
    quoteSaved: '只要这首曲子还在响，剪刀怪就追不上你，孩子！',
    effectDesc: '成圈时震出全屏金色音浪，穿透伤敌并冻结大范围怪群 2.0 秒！',
  },
  {
    id: 'sculptor',
    name: '雪塑少女',
    title: '霜晶护线',
    shortStat: '碰线冰缓',
    icon: 'sculptor',
    accentColor: '#64dfdf',
    quoteFrozen: '……（双手冻得通红，指尖凝着冰霜）',
    quoteSaved: '……谢谢你。（她在你的红毛线上凝结了一圈护体冰花）',
    effectDesc: '碰触红毛线的怪兽直接减速 70% 并每秒受冻伤，且成圈总倍 ×1.45！',
  },
  {
    id: 'forester',
    name: '悔恨守林人',
    title: '荆棘防剪',
    shortStat: '永久防剪',
    icon: 'forester',
    accentColor: '#90be6d',
    quoteFrozen: '我没护住林子里的灯……别管我了……',
    quoteSaved: '这次换我护着你的红线！谁敢剪线，先崩断它的钳子！',
    effectDesc: '红毛线永久免疫剪刀蟹剪断，反将其崩飞 -95 血，且成圈总倍 ×1.45！',
  },
  {
    id: 'postman',
    name: '迷路老邮差',
    title: '流光冲刺',
    shortStat: '极速×1.5',
    icon: 'postman',
    accentColor: '#72efdd',
    quoteFrozen: '信还没送到山顶天文台……脚却迈不动了……',
    quoteSaved: '同行前辈助你一程！收圈之后尽管像风一样穿过去！',
    effectDesc: '成圈赋予 2.0s 无敌穿怪极速、冲锋冷却减半，且成圈总倍 ×1.5！',
  },
  {
    id: 'diviner',
    name: '雪山占卜师',
    title: '双结回响',
    shortStat: '双倍回响',
    icon: 'diviner',
    accentColor: '#c77dff',
    quoteFrozen: '星盘停摆了……山顶那颗星快要熄灭了……',
    quoteSaved: '命运的红线在回响——把最强的护符系在我前面吧！',
    effectDesc: '用占卜师自身镶嵌信物的【觉醒词条】，将前一枚护符再完整触发一次！',
  },
];

export const KEEPSAKE_MAP: Record<KeepsakeId, KeepsakeDef> = Object.fromEntries(
  KEEPSAKES.map((k) => [k.id, k])
) as Record<KeepsakeId, KeepsakeDef>;

export const COMPANION_MAP: Record<CompanionId, CompanionDef> = Object.fromEntries(
  COMPANIONS.map((c) => [c.id, c])
) as Record<CompanionId, CompanionDef>;

const LOVE_PRESERVED_CHARS = new Set(['我', '爱', '你', '她', '暖', '心', '♥']);
const RUNE_POOL = ['✦', '✧', '☽', '⋆', '◈'];

/**
 * [8] 白羽钢笔主题彩蛋：「忘字不忘爱」
 * 失去白羽钢笔后界面文字转为神秘星象密文，但“我、爱、你、她、暖、心、♥、<3”永远清晰可见！
 */
export function maskTextWithLovePreserved(text: string, penSenseActive: boolean): string {
  if (penSenseActive) return text;
  let out = '';
  let idx = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '<' && text[i + 1] === '3') {
      out += '<3';
      i++;
      continue;
    }
    const ch = text[i];
    if (LOVE_PRESERVED_CHARS.has(ch)) {
      out += ch;
      continue;
    }
    if (/[\u4e00-\u9fa5A-Za-z]/.test(ch)) {
      out += RUNE_POOL[idx % RUNE_POOL.length];
      idx++;
    } else {
      out += ch;
    }
  }
  return out;
}
