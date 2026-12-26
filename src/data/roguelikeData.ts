import { CompanionDef, CompanionId, KeepsakeDef, KeepsakeId } from '../types';

export const KEEPSAKES: KeepsakeDef[] = [
  {
    id: 'lantern',
    slotKey: 1,
    name: '黄铜煤油灯',
    icon: 'lantern',
    tags: ['burn', 'zone'],
    activeSkillName: '提灯耀斑',
    activeSkillCd: 7.5,
    activeSkillDesc: '按 [1]：炸开暖金火环，震退并直接融化周围怪 1 层厚冰甲 + 附加灼烧！',
    bodyPerkTitle: '全屏暖昼 + 主动[1]破甲耀斑',
    bodyPerkDesc: '光学传感器正常；按 [1] 可炸开破甲火环并给附近旅人回温。',
    lossPreviewDesc: '卸载光学模块：圈外化作星夜，换取每次合环/重拳留下融甲火海并附加高额灼烧！',
    memoryNote: '“她怕你走夜路孤单，把最后一盏暖灯装进了你胸前。”',
    robotWarnLog: '[WARN] 违规卸载【光学传感器·煤油灯】· 夜间可视度降至 24%',
    robotOverrideLog: '> 覆写原因：她站在风雪里，比我更需要这束光。',
    lossShortTag: '失去光学视野（星夜降临）',
    knotModTitle: '【融甲火狱·Burn】',
    knotModDesc: '合环/重拳直接挂 4s 高伤灼烧并每秒融化厚冰甲，留下熊熊灼烧火海（可与彩墨触发霓虹燃爆）！',
  },
  {
    id: 'palette',
    slotKey: 2,
    name: '水彩调色盘',
    icon: 'palette',
    tags: ['paint', 'zone'],
    activeSkillName: '泼墨易伤',
    activeSkillCd: 7.5,
    activeSkillDesc: '按 [2]：向四周泼洒彩墨，令怪减速并挂彩墨易伤（受击 ×1.5 + 死后尸爆）！',
    bodyPerkTitle: '全彩视觉 + 主动[2]泼墨易伤',
    bodyPerkDesc: '色彩渲染器正常；按 [2] 可泼洒大范围彩墨标记并减缓敌群。',
    lossPreviewDesc: '卸载色彩模块：圈外褪为炭笔素描，换取合环/重拳附带彩墨易伤 ×1.55 与连环尸爆！',
    memoryNote: '“她说，至少机器人的眼里，冬天也应该留着春天的颜色。”',
    robotWarnLog: '[WARN] 违规卸载【色彩渲染器·调色盘】· 视觉降级为单色素描',
    robotOverrideLog: '> 覆写原因：盲眼画师说，她想再听见一次春天的颜色。',
    lossShortTag: '失去色彩模块（黑白素描）',
    knotModTitle: '【彩墨尸爆·Paint】',
    knotModDesc: '合环/重拳给敌挂彩墨易伤（总伤 ×1.55），击杀即触发彩墨连环溅射尸爆（叠火触发霓虹燃爆）！',
  },
  {
    id: 'musicbox',
    slotKey: 3,
    name: '发条八音盒',
    icon: 'musicbox',
    tags: ['spark', 'impact'],
    activeSkillName: '音浪疾行',
    activeSkillCd: 7.5,
    activeSkillDesc: '按 [3]：震退贴身怪与冰锥弹幕，并进入 2.2 秒幽灵极速！',
    bodyPerkTitle: '多轨声卡 + 主动[3]音浪疾行',
    bodyPerkDesc: '常驻移速 +12%；按 [3] 可清弹幕震退贴身怪并幽灵穿怪。',
    lossPreviewDesc: '卸载音频模块：乐声沉入水底心跳，换取每 0.8s 自动齐射带电弧的穿透音刃！',
    memoryNote: '“里面录着她哼过的一小节摇篮曲，发条快停时就听一听。”',
    robotWarnLog: '[WARN] 违规卸载【声学解码器·八音盒】· 仅余 1-4-3 底噪脉动',
    robotOverrideLog: '> 覆写原因：风声太冷了，我把旋律留给还醒着的人。',
    lossShortTag: '失去声学模块（水底心跳）',
    knotModTitle: '【自律音刃·0.8s】',
    knotModDesc: '无需成圈！每 0.8s 自动齐射穿透追踪音刃并叠加电弧，与任何流派（含铁拳流）实时联动！',
  },
  {
    id: 'mirror',
    slotKey: 4,
    name: '占星水晶镜',
    icon: 'mirror',
    tags: ['chill', 'spark'],
    activeSkillName: '星芒破冰',
    activeSkillCd: 7.0,
    activeSkillDesc: '按 [4]：向四周爆射 8 枚破冰追踪星弹，冻结命中敌人！',
    bodyPerkTitle: '磁吸封口 + 主动[4]星芒齐射',
    bodyPerkDesc: '靠近线尾 48px 自动磁吸封口；按 [4] 爆射追踪破冰星弹。',
    lossPreviewDesc: '卸载导航镜片：磁吸缩窄，换取每次合环/重拳爆射 8 枚冰冻穿透星弹（叠冰缓 Chill）！',
    memoryNote: '“镜面映出过你们并肩看雪的夜晚，总能帮你校准归途。”',
    robotWarnLog: '[WARN] 违规卸载【光学折射镜·水晶镜】· 路径吸附精度下降',
    robotOverrideLog: '> 覆写原因：只要记住她的方向，迷一点路也没关系。',
    lossShortTag: '磁吸校准精度下降',
    knotModTitle: '【冰星散射·Chill】',
    knotModDesc: '每次合环/重拳爆射 8 枚破冰星弹并施加冰冻（与火触发热胀融裂、与雷触发超导碎甲）！',
  },
  {
    id: 'watch',
    slotKey: 5,
    name: '金色怀表',
    icon: 'watch',
    tags: ['chill', 'impact'],
    activeSkillName: '全屏凝时',
    activeSkillCd: 10.5,
    activeSkillDesc: '按 [5]：定格全屏怪兽与弹幕 2.4 秒，定格期间受伤触发碎冰暴击！',
    bodyPerkTitle: '右键慢放 + 主动[5]全屏凝时',
    bodyPerkDesc: '按住右键子弹时间微操；按 [5] 定格全场 2.4 秒。',
    lossPreviewDesc: '卸载时钟晶振：失去右键慢放，换取合环/重拳自动时停全场 1.2s + 碎冰增伤 ×1.45！',
    memoryNote: '“表盖内侧刻着一行小字：处理器跟不上的时候，就慢一点。”',
    robotWarnLog: '[WARN] 违规卸载【时钟晶振·金色怀表】· 失去时间减速协议',
    robotOverrideLog: '> 覆写原因：我想替大家，把快冻僵的时间停住一会儿。',
    lossShortTag: '失去时钟慢放模块',
    knotModTitle: '【凝时碎冰·1.2s】',
    knotModDesc: '合环/重拳自动冻结全场 1.2s，攻击冻结目标触发 ×1.45 碎冰暴击；被剪线时反炸全场！',
  },
  {
    id: 'diary',
    slotKey: 6,
    name: '羽毛日记本',
    icon: 'diary',
    tags: ['zone', 'impact'],
    activeSkillName: '纺锤超展',
    activeSkillCd: 8.0,
    activeSkillDesc: '按 [6]：4.5 秒内红线暴涨 +220px（铁拳流下拳风范围翻倍！）。',
    bodyPerkTitle: '灵巧陀螺仪 + 主动[6]范围暴涨',
    bodyPerkDesc: '陀螺仪极致压弯；按 [6] 临时大幅扩张圈径/拳风范围。',
    lossPreviewDesc: '卸载陀螺仪：滑行带漂移惯性，换取永久线长/拳风范围放大 + 广域倍率最高 ×2.0！',
    memoryNote: '“扉页夹着一枚红毛线蝴蝶结，记着她教你的每一步滑行。”',
    robotWarnLog: '[WARN] 违规卸载【姿态陀螺仪·日记本】· 冰面转向出现漂移',
    robotOverrideLog: '> 覆写原因：摇晃一点也能滑，我想把更多人圈进来。',
    lossShortTag: '转向带有冰面漂移感',
    knotModTitle: '【广域重压·Zone】',
    knotModDesc: '红线永久 +120px（铁拳流震地半径 +45%），且按覆盖面积/命中数最高叠加 ×2.0 倍率！',
  },
  {
    id: 'map',
    slotKey: 7,
    name: '手绘羊皮图',
    icon: 'map',
    tags: ['spark', 'zone'],
    activeSkillName: '星轨天罚',
    activeSkillCd: 9.0,
    activeSkillDesc: '按 [7]：在最密集敌群轰下横贯全屏的黄金十字电弧激光并破甲！',
    bodyPerkTitle: '星象罗盘 + 主动[7]十字天罚',
    bodyPerkDesc: '内置坐标定位；按 [7] 轰下贯穿全屏的黄金十字雷光束。',
    lossPreviewDesc: '卸载星图芯片：换取每次合环/重拳必定召唤十字黄金雷光束并叠加电弧破甲！',
    memoryNote: '“山顶天文台被她圈了三遍——无论程序跑多远，都在那里等你。”',
    robotWarnLog: '[WARN] 违规卸载【星图定位芯片·羊皮图】· 失去主动天罚指令',
    robotOverrideLog: '> 覆写原因：回家的路不需要芯片，我的红线记得方向。',
    lossShortTag: '失去主动星轨坐标',
    knotModTitle: '【十字雷轨·Spark】',
    knotModDesc: '每次合环/重拳 100% 轰出黄金十字激光束，附带电弧充能并穿透破除沿途敌人 1 层冰甲！',
  },
  {
    id: 'pen',
    slotKey: 8,
    name: '白羽钢笔',
    icon: 'pen',
    tags: ['spark', 'impact'],
    activeSkillName: '闪电封口',
    activeSkillCd: 6.0,
    activeSkillDesc: '按 [8]/[E]：瞬间劈出金色闪电强行闭合（铁拳流下为穿屏闪现雷拳！）。',
    bodyPerkTitle: '语言模块 + 主动[E]闪电直切',
    bodyPerkDesc: '完整语义解析；按 [E] 远程强行闪电成圈或铁拳闪现猛击！',
    lossPreviewDesc: '卸载语言模块：文字化为星象乱码（唯独保留「我爱你她暖心<3」），[E]冷却缩至 3.0s 且 ×1.65！',
    memoryNote: '“原本是她用来教你，如何一笔一画写出那三个字的。”',
    robotWarnLog: '[WARN] 违规卸载【语言解析器·白羽钢笔】· 文本缓冲区乱码化',
    robotOverrideLog: '> 覆写原因：忘了所有词也没关系，只留住 我 爱 你 就够了。',
    lossShortTag: '文字乱码（忘字不忘爱）',
    knotModTitle: '【极速雷切·3.0s】',
    knotModDesc: '[E] 闪电封口 / 闪现雷拳冷却缩至 3.0s，伤害 ×1.65 且必附带 2 层电弧超导破甲！',
  },
];

export const COMPANIONS: CompanionDef[] = [
  {
    id: 'painter',
    name: '盲眼女画师',
    title: '炫彩底色',
    shortStat: '彩墨×1.55',
    icon: 'painter',
    accentColor: '#ff5d8f',
    tags: ['paint', 'zone'],
    quoteFrozen: '手指冻僵了……调色盘结冰了……',
    quoteSaved: '虽然看不见，但我听见你的红毛线开出了彩色的花！',
    finaleReturnLine: '“你把春天的颜色留给了我——现在轮到我把整个山顶涂回彩色！”',
    effectDesc: '展开持久彩墨画布并给怪挂易伤，使排在她后面的护符效果 ×1.55！',
  },
  {
    id: 'match_girl',
    name: '卖火柴女孩',
    title: '烈焰火环',
    shortStat: '灼烧融甲',
    icon: 'match_girl',
    accentColor: '#ff8c42',
    tags: ['burn', 'zone'],
    quoteFrozen: '最后一根火柴……快要被风吹灭了……',
    quoteSaved: '好暖和！你的铁壳子虽然凉，心口却像炉火一样暖！',
    finaleReturnLine: '“你的暖灯替我照亮了整夜，我带着最大的火苗赶来照亮你了！”',
    effectDesc: '合环/重拳底伤 +55，直接附加灼烧并融化 1 层冰甲，留下持续火海！',
  },
  {
    id: 'shiba',
    name: '雪夜柴犬',
    title: '聚怪乘区',
    shortStat: '聚怪增伤',
    icon: 'shiba',
    accentColor: '#f4b942',
    tags: ['impact', 'zone'],
    quoteFrozen: '呜……（缩在冰晶里瑟瑟发抖）',
    quoteSaved: '汪汪！（开心地蹭着你的金属小腿，帮你把怪全赶成一团！）',
    finaleReturnLine: '“汪汪！！（它叼着温暖的干花，把风雪里的大家全都领到了你身旁！）”',
    effectDesc: '将周围 250px 内怪强力吸入中心，保底 ×1.35 且每多 1 只怪再 +0.18×！',
  },
  {
    id: 'grandpa',
    name: '口琴老人',
    title: '冰封音浪',
    shortStat: '冰封1.8s',
    icon: 'grandpa',
    accentColor: '#ffd166',
    tags: ['chill', 'spark'],
    quoteFrozen: '口琴冻住吹不响咯……长夜太冷啦……',
    quoteSaved: '小铁皮孩子，只要曲子还在响，风雪就冻不住咱们！',
    finaleReturnLine: '“小机器孩子，听见了吗？我把你的八音盒和口琴合奏修好了！”',
    effectDesc: '合环/重拳震出金色音浪，清散附近冰锥并冻结大范围怪群 1.8 秒（可触发碎冰/超导）！',
  },
  {
    id: 'sculptor',
    name: '雪塑少女',
    title: '霜晶护线',
    shortStat: '碰线冰缓',
    icon: 'sculptor',
    accentColor: '#64dfdf',
    tags: ['chill', 'zone'],
    quoteFrozen: '……（双手冻得通红，指尖凝着冰霜）',
    quoteSaved: '……谢谢你把暖意分给我。（她替你的红线与铁拳覆上了护体霜晶）',
    finaleReturnLine: '“……这一次，换我把挡风的冰花挡在你的身前。”',
    effectDesc: '碰线或近身怪减速 65% 并持续叠冰霜冻伤，总倍 ×1.35（冰冻怪再增伤）！',
  },
  {
    id: 'forester',
    name: '悔恨守林人',
    title: '荆棘破甲',
    shortStat: '反伤防剪',
    icon: 'forester',
    accentColor: '#90be6d',
    tags: ['impact', 'spark'],
    quoteFrozen: '我没护住林子里的灯……别管我了……',
    quoteSaved: '连个机器人都比我勇敢……这次换我护着你的红线！',
    finaleReturnLine: '“林子里的灯火全点起来了——谁也别想剪断你通向她的线！”',
    effectDesc: '免疫剪线并反震崩破剪刀蟹/蛛王 1 层冰甲（铁拳流则提升拳风霸体与破甲伤害 ×1.4）！',
  },
  {
    id: 'postman',
    name: '迷路老邮差',
    title: '流光破阵',
    shortStat: '蓄力极速',
    icon: 'postman',
    accentColor: '#72efdd',
    tags: ['impact', 'spark'],
    quoteFrozen: '信还没送到山顶天文台……脚却迈不动了……',
    quoteSaved: '同行前辈助你一程！蓄力冲锋冲散这片暴风雪吧！',
    finaleReturnLine: '“山顶的最后一封信，写着三个字——我们一起替你送到了！”',
    effectDesc: '解锁/强化蓄力破阵冲锋、冲刺冷却减半，合环/重拳获 1.8s 极速穿怪并叠电弧！',
  },
  {
    id: 'diviner',
    name: '雪山占卜师',
    title: '双结回响',
    shortStat: '双倍回响',
    icon: 'diviner',
    accentColor: '#c77dff',
    tags: ['spark', 'zone'],
    quoteFrozen: '星盘停摆了……山顶那颗星快要熄灭了……',
    quoteSaved: '星象说你胸口的数字不是错误——把最强的伙伴系在我前面吧！',
    finaleReturnLine: '“星盘重新转动了，你看——那颗叫做 <3 的星，正在为你亮起来！”',
    effectDesc: '复制前一位同行伙伴的完整效果再触发一次，并额外多破 1 层厚冰甲！',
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
 * 卸载语言模块后界面文本加密为星象乱码，但“我、爱、你、她、暖、心、♥、<3”永远清晰可见！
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
