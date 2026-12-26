# 历史决策记录（Decisions）

> 按时间倒序记录关键架构、玩法与工程取舍，明确“选了什么、排除了什么、为何如此”。

## 2026-12-26 | v5.0 关卡生态大重构（`feat/stage-ecology-v5` / Spec 009）：一关一生态 + 双向地形玩具 + 双新小 Boss + 独立第 5 夜舞台
- **背景**：v4.5 虽已有不同场景底图，但第 2~5 夜共享近似怪物大锅炖池，第 5 夜复用冰湖底图与吞火霜兽，第 3 夜缺失守门小 Boss，且风带/裂冰仅惩罚玩家、无法被反利用坑杀怪物，导致关卡核心玩法感受偏同质化。
- **决定**：
  1. 独立 `feat/stage-ecology-v5` worktree 分支推进大版本重构；拆分出 `stageRosters.ts`、`stageHazards.ts`、`v5EnemyBehaviors.ts` 与 `stageEcologyRenderer.ts` 四个解耦模块，最小化与并行武器分支的合并冲突；
  2. 为 6 大舞台建立独立生态怪池（新增 9 种生态怪 + 2 个全新守门小 Boss：第 3 夜「裂湖寒螭」与第 5 夜「永冬雪崩巨像」），并通过 Nano Banana 补齐独立第 5 夜「绝岭风雪前哨」双态底图与全套新怪透明 PNG（采用连通洪泛去绿幕保留内部铜绿锈迹）；
  3. 抽象统一接口 `triggerTerrainAt`（零循环依赖地挂接在 `LoopWorldContext`），让织环围巾、绷弦红拳、飞梭织针与蓄力冲锋均可同效激活全部 6 关双向地形机关（传火灯塔/掀雪浪、灯柱火索/重犀撞柱震雪、敌我双向轮转风带/炸塌薄冰冰窟、古桥推怪坠桥缺口/整点摆锤横扫/齿轮上弦、绝岭暖能信标/白化暴雪/定向雪崩、天文台 P1 挡风充能点亮星辰透镜反击）。
- **影响范围**：`src/types.ts`、`src/data/stages.ts`、`src/data/stageRosters.ts`、`src/game/stageHazards.ts`、`src/game/v5EnemyBehaviors.ts`、`src/game/enemyBehaviors.ts`、`src/game/loopResolver.ts`、`src/game/weaponActions.ts`、`src/game/gameWorld.ts`、`src/game/finaleDirector.ts`、`src/game/stageEcology.test.ts`、`src/render/*`、`public/assets/**`、`scripts/process_v5_assets.py`、`docs/kb/specs/009-stage-ecology-and-terrain.md`。

## 2026-12-26 | v4.7 海克斯三阶固定节奏抽卡仪式 + Nano Banana 定制卡框/天赋图标 + 防崩坏干花经济（`feat/talent-draft-economy` / Spec 008）
- **背景**：Spec 006 实机暴露三大结构痛点：① 精英怪 100% 必掉干花且无单波上限，顺风第 2~4 夜可刷出 55~75 朵，配合平价无限加抽改件导致直接买空全游戏天赋与道具；② 改件挤在篝火页签内且长段落文案难以 2 秒读懂，缺乏权重分层与战斗内回看入口；③ 伙伴升星仅给隐性加算系数，体感存在感弱。
- **决定**：
  1. **两幕式破晓整备 + 海克斯三阶固定节奏**：过波先弹出全屏 3 张 Nano Banana 定制 16-bit 竖版大卡（标准 5 夜按 `白银 → 鎏金 → 棱彩 → 棱彩`、3 夜速览按 `鎏金 → 棱彩` 固定推进），单卡按「顶冠槽位 / 定制大图标 / 触发+精炼效果 / 动态共鸣预览」4 段排版，每张卡支持独立消耗 `1` 朵干花重随 1 次；选完自动进入第 2 幕温暖篝火（精简为「赠出信物」与「干花补给」双页签）；
  2. **干花预算硬帽 + 衔花精英**：移除常规精英 100% 掉花，改为破晓保底 `+1`、每夜最多 `1` 只带金色花环的「衔花精英」`+1`、守门小 Boss `+2`、高温救人 `+1`，将全剧预算锁死在 `9~16` 朵区间；
  3. **高感知消费替代无感点击器**：彻底删除「花干花无限加抽新改件」与「伙伴升星」，篝火补给严格每夜限购 `1` 项：热可可回血（`2` 朵）、暖春心灯扩容（递增 `4→6` 朵）、**天赋淬炼升阶（白银→鎏金 `3` 朵、鎏金→棱彩 `5` 朵）**，全部 16 枚海克斯均具备三阶实打实的数值与机制质变，并在左上角以定制微缩徽章栏随时悬停检视。
- **排除方案**：仅调高工坊单价而不封堵按击杀线性刷花（顺风局依然必然溢出）；保留无感伙伴升星与页签内小卡片布局。
- **影响范围**：`src/types.ts`、`src/data/buildTree.ts`、`src/game/{gameWorld,loopResolver,weaponActions,enemyBehaviors,playerSkills,gameWorld.test}.ts`、`src/render/{assets,topDownSprites,stageAndVfxRenderer}.ts`、`src/ui/{hud,hudModals}.ts`、`src/styles/{stardew,modals}.css`、`src/main.ts`、`scripts/process_augment_assets.py`、`public/assets/ui/card_*_frame.png`、`public/assets/augments/*.png`、`docs/kb/specs/008-hex-augment-draft-and-flower-economy.md`。

## 2026-12-26 | v4.7 三红毛线武器操控与风险收益深度重构（`feat/gameplay-weapon-forms` / Spec 007）
- **背景**：v4.6 实机游玩暴露三处手感与平衡短板：① 绷弦红拳靠空地滑行 1 秒即可白嫖满张力 360° 无敌重砸（带 2 层破甲与大击退），仍显著超模；② 织环围巾绕圈耗时高但仅 `1.0×` / `1` 层破甲、收益偏小且缺主动闭环位移；③ 飞梭织针的鼠标点击瞄准与鼠标牵引移动严重打架，且强制射空全部针才收回（长按 0.3s 还会先多射一针）。
- **决定**：
  1. **织环围巾（最高风险 × 最高天花板 + 织步滑闪）**：触发系数升至 `1.20×`、默认破甲升至 `2` 层（小圈 `3` 层），新增 `≥3` / `≥5` 敌阶梯「满载绞杀 / 一锅端」收益与冰舞心流提速；左键新增【织步滑闪】（`2.2s/2.4s` CD）——终点或线段与红毛线形成闭环即立刻结算伤害并闪烁至终点（命中返 35% CD，地面带实时闭环预览），不形成闭环则向该方向冲锋一段距离；
  2. **绷弦红拳（蓄力减速暴露破绽 + 定向窄扇形 + 保龄球）**：拆除被动滑行张力条与 `+8%` 移速；改为按住左键减速（`0.42×`）拉弦蓄力 `0.16s~0.62s` → 松手向前方 `110°` 窄扇形突进重拳（`0.38×~0.65×`、默认 `1` 层破甲、背后免伤），撞柱/撞墙/保龄球撞怪才触发额外破甲与眩晕；
  3. **飞梭织针（R2 纯双摇杆 + 右键随时秒扯）**：战斗阶段关闭鼠标牵引移动，改为纯 WASD 8 向冰面滑行 + 鼠标 360° 自由精准瞄准（配准星引线）；左键满针不再强制收回；右键专职随时一键秒收（`≥1` 针即可收，按回收针数动态递增 `0.48× → 0.68× → 0.85× → 0.95×` + 多线交织割裂）。
- **排除方案**：给飞梭维持单光标自动锁敌（丧失精准钉针/钉冰晶掌控感）；给红拳保留空地跑图攒条与 360° 大圆震波。
- **影响范围**：`src/math/loopGeometry.ts`、`src/data/buildTree.ts`、`src/game/{weaponActions,gameWorld,loopResolver,enemyBehaviors,playerSkills,gameWorld.test}.ts`、`src/main.ts`、`src/render/{stageAndVfxRenderer,canvasRenderer}.ts`、`src/ui/hud.ts`、`docs/kb/specs/007-weapon-forms-rework.md`。

## 2026-12-26 | v4.6 Hades 式红毛线三武器底盘 + 16 枚编织改件 3 选 1 + 地形限时护盾 + 防崩坏数值模型（`feat/hades-weapons-relics`）
- **背景**：v4.0 实机体验暴露三大体验短板：① 篝火中直接点选“6 大现成流派 Lv1→3”像职业技能树而非肉鸽涌现构筑；② “弃线铁拳”因自动出拳 + 每 2~3 拳白嫖满额合环结算 + 大击退清弹幕严重超标，反衬核心绕圈玩法吃力不讨好；③ 绕柱/风带地形互动易在柱角盲区莫名掉血，且多层独立乘区连乘易触发数千级伤害通胀。
- **决定**：
  1. **开局 3 选 1 纯红毛线武器**：保留全员“红色毛线”视觉与情感统一——**织环·冰舞围巾**（`1.0×` 满额触发系数 + 软墙围牧 + 冲刺斩环 + 闭合消弹幕 + 全圈状态传染）、**绷弦·缠臂红拳**（`0.85×`，取消自动出拳，溜冰/冲刺攒红线张力 → 左键突进重砸 + 撞柱眩晕破甲）、**飞梭·牵线织针**（`0.75×`，左键射穿透红线金针钉场 → 满针或长按猛扯回抽割裂 + 拔针破甲）；
  2. **局内散件涌现流派**：移除成品 6 流派菜单，改为过关篝火「编织改件 3 选 1（10 通用 + 6 武器专属改件，支持 1 干花重抽与 2 干花工坊再选）+ 感官赠礼定元素 + 4 组隐藏双元素共鸣（Duo Resonance）」；
  3. **地形互动限时护盾**：绕柱/顺风带/借篝火命中 `>=1` 敌人时触发严格上限 1 层、持续 `4.5s`、冷却 `6.0s` 的【织绒护盾】（绕空柱绝不给盾，杜绝刷无敌）；
  4. **防数值崩坏公式**：常规增伤并入唯一加算池（`<=3.2×`），仅留操作奖赏（`<=1.35×`）与元素反应/虚弱（`<=1.50×`）两道硬封顶乘区 × 武器触发系数。
- **排除方案**：继续给弃线铁拳保留自动攻击与满额 1.0× 结算；绕空柱无条件给永久/可叠层护盾。
- **影响范围**：`src/types.ts`、`src/data/buildTree.ts`、`src/game/{loopResolver,weaponActions,playerSkills,enemyBehaviors,gameWorld,gameWorld.test}.ts`、`src/main.ts`、`src/render/{stageAndVfxRenderer,canvasRenderer,pixelIcons}.ts`、`src/ui/{hud,hudModals}.ts`、`src/styles/{stardew,modals}.css`、`docs/kb/specs/006-hades-weapons-relics-and-balance.md`。

## 2026-12-26 | v4.5 UI 统一「冬日木刻 × 黄铜发条」美学 + 3×2 多朝向行走帧精灵表 + 五夜难度阶梯 + 干花工坊闭环
- **背景**：v4.0 实机体验暴露了四类结构性体验缺陷：单张静态朝下怪物贴图做水平翻转等同于“贴图平移”不面朝玩家；赛博蓝黑终端框、黑虚线占位框与粗糙矢量圆严重破坏冬日像素绘本统一感；怪物速度偏慢且熬过倒计时可逃课小 Boss 导致五夜缺乏难度区分；干花只加不扣且与底栏空槽复用同一图标。
- **决定**：
  1. 全面毙掉 8 处不合格 UI（黑虚线占位框、赛博蓝黑 CMD 终端框、Canvas 硬黑直角条、系统符号 `♥♡`、荧光粉标签、拥挤 9.5px 弹窗、矢量圆怪/篝火/旅人），统一为蜜糖橡木 × 暖羊皮纸 × 复古黄铜发条视觉语言，并将 `hud.ts` / `stardew.css` 拆出 `hudModals.ts` / `modals.css`；
  2. 通过 Nano Banana 生成 6 套 `3 行（正/侧/背）× 2 帧` 绿幕行走循环精灵表并经 `scripts/process_walk_sheets.py` 等比对齐切图；纯俯视多足/冲撞怪改用 `facingAngle` 360° 平滑实转向与动态冰锥/步态雪尘；
  3. 全面上调怪速与弹幕威胁，引入寒潮涌动刷怪节拍、守门小 Boss 极夜加时拦截、真·实体减速/轻跃可破冰丝墙、冰湖薄冰裂隙与古桥收窄活动边界；
  4. 建立 `FlyingFlower` 实体掉落飞行 + 专属 `knot_seal` 底栏红结图标解耦 + 篝火独立【干花工坊】4 项真实扣费强化（热可可回血 / 伙伴升星 / 机芯精调 / 永久心灯扩容）。
- **影响范围**：`src/types.ts`、`src/data/stages.ts`、`src/data/buildTree.ts`、`src/data/roguelikeData.ts`、`src/game/*`、`src/render/*`、`src/ui/*`、`src/styles/*`、`scripts/process_walk_sheets.py`、`public/assets/sprites/*_sheet.png`、`docs/kb/specs/005-ui-redesign-monster-anim-difficulty-flowers.md`。

## 2026-12-26 | v4.0 系统模块化拆解 + 6 大自由混搭机芯流派（含弃线铁拳）+ 有限燃料战术篝火 + 机器人三幕交互终局
- **背景**：v3.0 实机试玩暴露出伤害溢出抹平道具差异、无限涨线导致后期无脑、篝火追踪火球架空核心画圈玩法、单场景单调以及终局情感播片化缺少“机器人把爱给别人 / 我爱你”实感等问题。
- **决定**：
  1. 将 `gameWorld.ts` 拆解为 `stages.ts`、`buildTree.ts`、`enemyBehaviors.ts`、`playerSkills.ts`、`finaleDirector.ts` 与 `stageAndVfxRenderer.ts` 六个高内聚模块；
  2. 引入 5 座差异化舞台（绕柱/风带/双桥）、随机 3 次燃料战术篝火（移除追踪清屏火球）与多段冰甲/分裂/远程/小 Boss 生态（A/B/D/E + ①②）；
  3. 道具采用「6 大核心机芯 × 通用元素标签（Burn/Paint/Chill/Spark/Impact/Zone）」自由混搭架构，其中【铁拳燃芯】彻底舍弃红线走重装近战路线且共享完整伙伴/信物协同；
  4. 强化 `UNIT-143` 铜壳发条机器人视觉与机械警告/温柔覆写日志反差，将终局改造成 P1 替她挡风、P2 长按 1.5s 亲手卸载 `<3` 核心 + 2.2s 寂静、P3 旅人归还感官 + 交还玩家亲手织心 + `<3` 旋转 90° 化为红心解码 `1·4·3`；
  5. 全面接入 Nano Banana v4 美术槽位并提供 `scripts/import_v4_banana_assets.py` 一键导入脚本（当前受服务端 `503 No capacity` 限流暂以风格化俯视渲染无缝兜底）。
- **影响范围**：`src/types.ts`、`src/data/*`、`src/game/*`、`src/render/*`、`src/ui/hud.ts`、`src/styles/stardew.css`、`scripts/import_v4_banana_assets.py`、`docs/kb/specs/004-v4-arenas-builds-monsters-finale.md`。

## 2026-12-25 | 3/4 俯视程序化精灵 + 纯像素图标体系，替代侧视贴纸与系统 Emoji（当前 `main` 未提交改动）
- **背景**：v3.0 初始 MVP 在俯视冰场上贴 2D 侧视静态 PNG 角色/怪物存在明显透视违和感，红毛线从身体中心生硬拉出；且 HUD 与挂件使用系统默认 Emoji，与 16-bit 蜜糖橡木美术风格割裂。
- **决定**：新增 `src/render/topDownSprites.ts`（高俯视程序化绘制背负旋转线轴的主角、冰刀划痕、史莱姆、双钳张合剪刀蟹、冰灵、冰封晶柱与石砌篝火）与 `src/render/pixelIcons.ts`（`12×12` 像素矩阵图标），并在 HUD 中以立体木雕护符牌取代简陋圆圈；仅保留终局 `sleeping_girl.png`、`boss_colossus.png` 与 4 张双态舞台 JPG。
- **排除方案**：重新逐帧手绘/AI 生成多方向俯视精灵表（黑客松时间成本高且绿幕裁切易出现边缘锯齿与风格漂移）。
- **影响范围**：`src/render/topDownSprites.ts`、`src/render/pixelIcons.ts`、`src/render/canvasRenderer.ts`、`src/ui/hud.ts`、`src/styles/stardew.css`、`docs/kb/specs/002-topdown-visual-and-live-feedback.md`。

## 2026-12-25 | 破冰即刻入队 + 杀怪魂线实时成长 + 1.25s 破冰预警（当前 `main` 未提交改动）
- **背景**：初版 MVP 中救下居民要等波次结束才能感受到效果，战斗内缺少肉眼可见的即时变强反馈，且边缘刷怪可能贴脸造成不公平掉心；鼠标追踪在靠近光标时容易原地打转。
- **决定**：
  1. 绕冰晶画圈救下伙伴后立即作为未镶嵌信物（`keepsakeId: null`）的护符跳上围巾参战，波次结束篝火整备再镶嵌信物觉醒；
  2. 杀怪爆出 `FlyingThread` 飞回背部线轴，实时增长围巾长度并最高提速 `+48%`；
  3. 刷怪先出 `1.25s` 收缩破冰预警法阵（`SpawnTelegraph`）再实体化；
  4. 改用高角速度追踪（`28 rad/s` / `11.5 rad/s`）与近光标/急弯减速压弯。
- **排除方案**：维持仅靠波次间拆件增长线长与延迟入队（局内前 40 秒正反馈偏弱）。
- **影响范围**：`src/game/gameWorld.ts`、`src/game/loopResolver.ts`、`src/types.ts`、`src/data/roguelikeData.ts`。

## 2026-12-25 | 采用 Git Worktree 四赛道隔离 + 线性 Rebase 合流工作流
- **背景**：黑客松冲刺需要同时推进玩法数值、视觉渲染、UI 与音频，单目录切分支会导致多 AI Agent 互相覆盖工作区。
- **决定**：编写 `scripts/worktree.ps1` 与 `docs/GIT_PARALLEL_WORKFLOW.md`，以 `../WEIPAI-worktrees/` 物理隔离工作树，用 Windows Junction 秒级共享 `node_modules`，合入 `main` 前强制执行 `rebase` + `npm test` + `npm run build` 并以 `--ff-only` 保持直线提交历史；首个可玩基线打标 `v3.0.0-mvp`。
- **排除方案**：单目录频繁 `git checkout` 切分支，或每个 worktree 独立 `npm install`（耗时且占空间）。
- **影响范围**：`scripts/worktree.ps1`、`package.json`（`wt:*` 脚本）、`docs/GIT_PARALLEL_WORKFLOW.md`。

## 2026-12-25 | v3.0 玩法大转型：从 7×7 战棋转为红毛线溜冰画圈爆破肉鸽
- **背景**：早期 v1.0（`320×180` 终端风）与 v2.0（`7×7` 格子推怪战棋）上手门槛偏高、短视频前 3 秒视觉张力不够直接。
- **决定**：全面转型为实时溜冰红毛线自交画圈爆破肉鸽（`docs/GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md`），保留 v2.0 的星露谷冬日暖色蜜糖橡木美学与“拆出自身感官信物赠予伙伴”的核心情感结构，并以 Canvas `ctx.clip()` 在黑白/星夜底图上撕开圈内全彩世界。
- **排除方案**：继续打磨 v2.0 `7×7` 回合制战棋（`docs/GDD_FINAL_Less_Than_Three.md`、`docs/GAMEPLAY_RULES_FINAL_V2.md` 已归档为历史参考，不再作为当前实现依据）。
- **影响范围**：全仓 `src/` 与 `public/assets/` 舞台底图。

## 2026-12-25 | 混合双层前端架构（无引擎 Canvas 2D + DOM HUD + 纯 WebAudio）
- **背景**：48 小时黑客松需极速迭代、清晰中文排版与可实时试听的感官滤镜联动，且需支持 `vitest` 纯逻辑单测。
- **决定**：核心几何与状态拆离至纯 TS 模块，舞台用原生 Canvas 2D（`1280×720`），菜单/卡片/快捷键栏用语义化 DOM + CSS 蜜糖橡木材质，音频全部由 WebAudio API 程序化合成（零外部音频素材加载风险）。
- **排除方案**：引入 Phaser / PixiJS / Unity WebGL（构建重、中文木框 UI 排版繁琐、增加调试成本）。
- **影响范围**：`vite.config.ts`、`package.json`、`src/` 全体模块。
