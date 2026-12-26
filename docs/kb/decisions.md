# 历史决策记录（Decisions）

> 按时间倒序记录关键架构、玩法与工程取舍，明确“选了什么、排除了什么、为何如此”。

## 2026-12-27 | v6.0 战斗难度与多 Boss（含镜像自我）大升级、受击/护盾清晰化、键位精简、全怪 360° 俯视与 UI/文案精修（Spec 019）
- **背景**：实机反馈 v5.8 在改为清怪开传送门后通关反而偏快且难度偏低、终局圣像不堪一击；部分受击不掉血且不知自己何时有护盾；底部 `1~8` 技能栏实战按不到、右键时停作用弱而 `[E]` 键不顺手；立绘式怪物偏单调 2D 纸片感；部分 UI 细节与游戏文案残留开发术语和 AI 味。
- **决定**：
  1. **键位极简重塑**：彻底删除底部 `1~8` 主动技能栏与 `Digit1..8` / `KeyE` / `Shift` 慢放绑定；原 `[E]` 绳子/武器雷切技能统一迁至**鼠标右键 (`RMB`)**（织环闪电封口 / 绷弦闪现雷拳 / 飞梭一键收线并就绪时附带雷切超载）；`[5] 金色怀表` 随身被动改为 `+12%` 技能冷却加速与准确计数；
  2. **根治静默吞伤 + 显眼织绒护盾**：从全部 10 处受击检查中移除 `ghostSpeedTimer <= 0 &&` 隐形无敌，补齐寒螭破冰、雪崩吸聚与砸塔、火兽吞火与吐息、铜傀钟波、双犬绊索、唤潮者旋风与 UNIT-089 冰线的真实 `damagePlayerHeart()` 扣血；重做角色本体 Nano Banana 俯视旋转护盾环 + 计时弧 + 悬浮标签，并在 HUD 红心旁新增高对比度脉冲金盾徽章；
  3. **多 Boss 与终局三阶段压迫**：提高 5 关刷怪总量（`20/26/30/34/38`）与旧 Boss 血量并加半血狂暴；新增第 1 夜「苍灯镇守（`lantern_warden`）」、第 4 夜压轴单挑「镜影 · UNIT-143Ω（`mirror_self`，切换模拟全部三把红毛线武器，斩蓝线/碎镜针/弹反心核破防）」、第 5 夜双 Boss 搭档「双镰行刑官（`frost_executioner`，回旋可弹反霜镰 + 锁链拼招）」及 2 种新精英（自爆甲虫 `frost_bomber`、折光蛛卫 `prism_weaver`）；终局圣像升格至 `5800` 血（速览 `4400`）3 阶段（66%/32% 阶段锁 + 三阶段双反向零度射线 + 双弹反核心球）；
  4. **全图纯俯视 360° 旋转 + Nano Banana UI 升级 + 去 AI 味文案**：通过 Nano Banana 生成并经 `scripts/process_v6_assets.py` 切片落地 26 份高清透明俯视怪物/Boss/特效精灵与三武器圆形徽章、Boss 雕花木框血条、红结木牌横幅框；全图怪物在 `topDownSprites.ts` 统一按 `facingAngle` 做 360° 平滑旋转；按 `humanizer-zh` 原则全面润色标题、引导、织法、信物、对话与结算文案。
- **排除方案**：继续保留鸡肋的底部 1~8 技能栏并仅做数值调大（未能解决键位冗余、镜像对决乐趣、静默吞伤与视觉立体感问题）。
- **影响范围**：`src/types.ts`、`src/main.ts`、`src/data/{stages,stageRosters,roguelikeData,buildTree,knotSynergy}.ts`、`src/game/{gameWorld,playerSkills,v6BossAndEliteBehaviors,v5EnemyBehaviors,enemyBehaviors,stageHazards,loopResolver,weaponActions,finaleDirector,gameWorld.test}.ts`、`src/render/{assets,topDownSprites,monsterCraftRenderer,bossRenderer,vfxRenderer,stageAndVfxRenderer,canvasRenderer}.ts`、`src/ui/{hud,hudModals,titleScreen,titleScreen.test}.ts`、`src/styles/{stardew,modals,titleScreen}.css`、`scripts/process_v6_assets.py`、`public/assets/{sprites,ui}/*.png`、`docs/kb/*`。

## 2026-12-27 | v5.8 全三武器（织环 / 绷弦 / 飞梭）与全图 Boss/精英双向攻防博弈体系（Spec 018）
- **背景**：Spec 017 重塑了绷弦红拳的 Boss 韧性与架势博弈后，对称审计发现其余两把武器存在逃课与博弈缺口：① 织环围巾结算原以圈心 `centroid` 判攻向导致前后盾随机失真，且普通小圈默认 `2~3` 层破甲可一秒扒光 Boss 全甲；② 飞梭织针可远距直插格挡 Boss 正面并靠 `barbed_recall` 绕过 `applyDamageToEnemy` 硬剥冰甲，棱彩五针绊网会误蒸可弹反核心球，且远距风筝时 Boss 缺乏提速压迫；③ 冰镜龟/铜傀/战犀/剪蟹/`UNIT-089` 五大精英怪的攻防交互未在全部三把武器间拉齐。
- **决定**：
  1. **织环·冰舞围巾**：合环攻向改为严格取合环瞬间 `world.player` 方位（正面撞 `guard_counter` 格挡反震并震断拖尾红线），非博弈常规单次攻击对 `isMiniBoss` 破甲封顶 `<= 1`（常规重甲怪保持 `2~3` 破甲爽感）；新增专属绝技【完美织闪 (`perfectWeaveTimer`, 2.8s)】——临身滑闪/轻跃擦过弹幕/冲锋/Boss/震波触发金红电光环，下一圈无视正面格挡直接反切破架势；
  2. **飞梭·牵线织针**：正面命中盾架势 Boss 或正面冰镜龟/铜傀盾墙时清脆弹开至旁侧冰面不钉入也不白嫖拔针破甲；新增几何绝技【绕背插针 · 背后扯线】——右键收线按受击目标背后针群均点（`targetSourcePosMap`）判攻向，把针插到 Boss 背后再扯线即可触发绕背破防硬直；棱彩五针绊网改为绷网弹反 `deflectable` 核心球；主角距 Boss `> 360px` 放风筝时 Boss 招式与架势冷却加速 `1.45×`；
  3. **绷弦·缠臂红拳 & 全图 5 大精英统一**：满蓄后 `0.34s` 黄金窗松手触发【炽弦刚拳】（`0.18s` 霸体突进 + `1.16×` 增伤 + 白金光环视觉提示）；剪刀蟹冲锋撞中蓄力主角可打断蓄力、反之重击其前摇触发崩刃破钳；冰镜龟/铜傀升级真实前后方向盾；战犀蓄力冲锋可被重击迎面截停；新增 `severMirrorWiresAt()` 让绷弦重拳与飞梭扯线均可截断 `UNIT-089` 冰蓝残线触发过载瘫痪。
- **排除方案**：单纯按武器整体削弱织环/飞梭基础伤害（会让清杂变拖沓且无操作正反馈）；放任飞梭靠 `barbed_recall` 直接手改 `e.armorShells` 绕开盾判定。
- **影响范围**：`src/game/{gameWorld,loopResolver,weaponActions,enemyBehaviors,gameWorld.test}.ts`、`src/render/stageAndVfxRenderer.ts`、`docs/kb/*`。

## 2026-12-26 | v5.7 清怪开启破晓传送门、GPU 级渲染/顿帧性能优化与全 Boss 攻防博弈重构（Spec 017）
- **背景**：实机游玩暴露三项核心痛点：① 地图按倒计时强制切关，无法完整享受清剿节奏且容易熬时间跳关；② 战斗中明显发卡（根因审计确认：`spriteCache.ts` 返回带 `willReadFrequently: true` 的 CPU 软画布导致每次受击闪白/冰冻/素描/残影均触发 CPU→GPU 每帧上传，`drawJuicyPopups`/`drawWoodPillTag` 每帧对旋转缩放汉字执行 `strokeText`/`measureText`，暴风雪/P2 仍在每帧分配全屏 `createRadialGradient`，`titleScreen.css` 使用 `backdrop-filter: blur(8px)`，且中后期每 0.7s 重拳连续触发 48ms 顿帧形成假卡顿）；③ 绷弦红拳第 1 关起手低伤慢蓄偏吃力，而进入中后期后靠高频击飞撞墙 `2.2s` 眩晕与金色怀表每拳 `2.0s` 全屏冰冻直接无限控死全部 Boss 导致“后面随便打”。
- **决定**：
  1. **清怪出传送门推进**：在 `stageRosters.ts` 为常规 5 关引入有限 `totalSpawnBudget`，取消 `waveTimer <= 0` 切关；清光全部预算、预警、在场怪与守关小 Boss 后，于距主角 `>= 150px` 安全处展开「破晓传送门」（同时冻结旅人失温并清空残余危险弹幕），主角滑入传送门再进整备前往下张地图；HUD 右上角升级为实时剩余寒影计数与清剿进度条；
  2. **彻底根治渲染与顿帧卡顿**：`spriteCache.ts` 改为单张 `cpuScratchCanvas` 处理后拷贝至 GPU 加速离屏画布缓存并扩充 `MAX_GLOW_STAMPS = 160`；为跳字 `drawJuicyPopups` 与木牌 `drawWoodPillTag` 实装离屏位图 LRU 缓存；全屏暴风雪/P2 霜幕/薄冰冰窟切换预渲染覆层与印章；冰刀划痕 4 档合批、多边形画布抽稀至 `<= 24` 点、VFX 原地数组压缩、移除 `backdrop-filter` 与动画 `drop-shadow`，并为 `hitstopTimer` 增加 `0.32s` 防抖冷却；
  3. **难度曲线校准与全 5 大 Boss 专属博弈**：适度柔化第 1 夜雪镇（`0.88×`）并提振绷弦红拳基础手感（快拳 `28`、蓄力 `0.54s`、`0.52×` 蓄力移速）；为全部守门小 Boss 实装击退韧性（`0.24×`）、`4.5s` 控制免疫、`0.55×` 冰缓替代定身与 `4.2s` 怀表全屏凝时冷却并上调中后期 Boss 血量；为全 5 大 Boss 实装全三武器兼容的正面格挡反震（`guard_counter`）、背后发条弱点（`back_exposed`）、黄金拼招窗（`clash_ready`）、可弹反核心球/巨岩/丝球（`deflectable`）及终局圣像「巨拳砸地嵌冰破绽（`embeddedHand`）」。
- **排除方案**：单纯粗暴削弱绷弦红拳全阶段伤害（会让第 1 关更难受）；仅靠提高怪物血量堆砌后期难度而不解决无限控死与缺少 Boss 交互博弈的问题。
- **影响范围**：`src/types.ts`、`src/data/stageRosters.ts`、`src/game/{gameWorld,loopResolver,weaponActions,enemyBehaviors,v5EnemyBehaviors,finaleDirector,stageHazards,playerSkills,gameWorld.test,stageEcology.test}.ts`、`src/render/{spriteCache,vfxRenderer,topDownSprites,scarfRenderer,stageEcologyRenderer,stageAndVfxRenderer,bossRenderer,canvasRenderer}.ts`、`src/ui/hud.ts`、`src/styles/{stardew,titleScreen}.css`、`docs/kb/*`。

## 2026-12-26 | v5.6 全屏沉浸式冬夜开局标题界面与定制 Nano Banana 美术（`feat/ui-title-screen` / Spec 016）
- **背景**：此前游戏启动时 `CanvasRenderer` 直接渲染第一夜雪镇战斗场景与站场实体，上覆半透明黑遮罩弹出 `684×522` 木框并强塞标题、3 张缩窄武器卡与按钮，观感像“进游戏后弹出的模态框”；仓库既有概念图 `docs/assets/scene01_title_screen.jpg` 虽有冬夜像素氛围，但硬烤了不可点击的英文菜单（含浏览器中无效的 `EXIT`），无法直接复用。
- **决定**：
  1. **专属无字主视觉 + 透明像素徽标**：用 Nano Banana 重新生成 16:9 无字 16-bit 星露谷冬夜主视觉（`public/assets/title_bg.jpg`，左侧 `UNIT-143` 提心形煤油灯携发条与红线轴眺望山顶天文台、右侧 44% 留出深靛星空承托 UI）与 `#00FF00` 绿幕像素标题徽标（`public/assets/ui/title_logo.png`，经 `scripts/process_title_assets.py` 四边连通洪泛去绿幕 + 孔洞清理 + 两轮 Despill）；三武器徽章统一复用仓内同套 96×96 Nano Banana 透明图标（`shepherd_cord` / `spring_coil_fist` / `five_needle_loom`）；
  2. **活态冬夜标题画布与防冲突模块边界**：新增独立 `src/render/titleSceneRenderer.ts`（零 `ctx.filter` / 零 `ctx.shadowBlur`，预渲染柔光图章 + 三层像素飘雪 + 山顶灯塔/街灯/提灯呼吸光晕 + 微型星心星座 + 鼠标微视差），在 `CanvasRenderer.render()` 顶部对 `phase === 'title'` 短路渲染，彻底杜绝首屏透出战斗地图；
  3. **去弹窗化三视图端游交互**：新增独立 `src/ui/titleScreen.ts` 与 `src/styles/titleScreen.css`（直导样式，零改动 `src/main.ts`、`src/types.ts`、`src/render/assets.ts` 等高冲突文件），实现主屏极简端游菜单（`home`）⇄ 行前整装三红毛线武器纵向大行列表（`loadout`）⇄ 旅途与八信物手记（`guide`），支持全键鼠导航（`↑↓←→/1-3/Enter/Esc`）与一键直达开打。
- **排除方案**：直接把带硬烤英文文字的 `scene01_title_screen.jpg` 当背景盖字；在原 `modal_title_frame.png` 小木框内继续微调字号；在网页游戏主菜单摆放无实际作用的 `EXIT` 按钮。
- **影响范围**：`src/render/{titleSceneRenderer,canvasRenderer}.ts`、`src/ui/{titleScreen,titleScreen.test,hud,hudModals}.ts`、`src/styles/titleScreen.css`、`public/assets/title_bg.jpg`、`public/assets/ui/title_logo.png`、`scripts/process_title_assets.py`、`docs/assets/title_assets_preview.png`、`docs/kb/*`。

## 2026-12-26 | v5.5.1 篝火赠礼弹窗防拥挤排版重构与可读性文案精修
- **背景**：实机截图显示篝火弹窗在 8 张信物卡与三维角标加入后出现严重纵高溢出：卡片顶部 `top: -8px` 凸出角标压住了上方「你换来」预览文字，最底部「暂留给自己 ➔ 下一夜」按钮被挤出木框底部；同时每张卡片重复书写旅人全名（如连续出现多次「悔恨守林人」）与生硬的「染色· / 交出·」术语，阅读拥挤。
- **决定**：
  1. 将 `.banana-campfire-modal` 按原木框 `1.68:1` 比例等比舒展至 `928×550`（`padding: 140px 60px 48px`），确保四角松枝雕花、顶部 HUD 与底部快捷栏全部安全避让；
  2. 取消负偏移悬空角标，改为卡内首行右对齐紧凑胶囊（`.card-tag-pill`）；固定顶部预览带高度为 `50px` 并单行分栏呈现「失去 ｜ 获得」，卡片区采用 `repeat(2, minmax(0, 1fr))` 严格锁在剩余净高内，确保底栏永远完整可见；
  3. 全面精修 `src/data/knotSynergy.ts` 与 `src/data/roguelikeData.ts` 卡片与预览文案：移除重复旅人全名与生硬前缀，统一收敛为一眼可读的 3 行短句结构（名称+角标 / 效果 / 代价）。
- **影响范围**：`src/ui/hudModals.ts`、`src/styles/modals.css`、`src/data/knotSynergy.ts`、`src/data/roguelikeData.ts`、`docs/kb/{rules,decisions}.md`。

## 2026-12-26 | v5.5 移除突兀短红绳与三把红毛线武器高辨识度 16-bit 像素样式全面升级（Spec 015）
- **背景**：实机截图反馈两大角色视觉痛点：① v5.2 在机器人身后绘制的程序化 4 节直线短围巾尾（`playerScarfTip`）呈现僵硬短红棍违和感（且 `unit143_sheet.png` 本身已自带手绘红围巾与头顶黄铜发条，叠绘第二把发条圈也显冗余）；② `taut_fist`（绷弦红拳）仅以两枚 `6px` 棕色圆点糊在机器人脸上/腰间极不显眼，`shuttle_needle`（飞梭织针）角色本体无挂件且场上飞针仅为简单三角，`loop_scarf`（织环围巾）缺乏专属随身织梭徽记。
- **决定**：
  1. 彻底移除 `drawTopDownCourier()` 中的 `playerScarfTip` 直线红棍绘制，并将头顶叠加的粗框双发条改精简为原生发条上的细腻流光星芒；
  2. 通过 Nano Banana 与逐像素脚本（`scripts/process_v54_weapons.py`）产出三把武器专属 16-bit 像素精灵：`weapon_taut_gauntlet.png`（缠红线黄铜机械重拳套）、`weapon_shuttle_needle.png`（黄铜红玉织梭长针）与 `weapon_loop_charm.png`（鎏金齿轮绕线织梭挂坠）；
  3. 在 `topDownSprites.ts`、`stageAndVfxRenderer.ts` 与 `weaponActions.ts` 实装按 3/4 俯视纵深分前后层渲染的三武器动态演出：绷弦双巨拳分列肩外（绝不挡脸）配实时绷紧红弦、拉弓弓弦及轻重拳前轰动画；飞梭按剩余可射针数呈弧形扇面悬停背后实时瞄准光标、场上换用精绘长针与带余针刻度的黄铜准星；织环环绕旋转鎏金织梭挂坠并强化闭环瞬斩金红引导线。
- **影响范围**：`src/render/{assets,topDownSprites,stageAndVfxRenderer,canvasRenderer}.ts`、`src/game/{gameWorld,loopResolver,weaponActions,gameWorld.test}.ts`、`src/main.ts`、`scripts/process_v54_weapons.py`、`public/assets/sprites/weapon_*.png`、`docs/kb/*`。

## 2026-12-26 | v5.4 「红线织法」命名重塑、6 大双色织鸣与「知音专精 × 跨界染色」双轨信物羁绊（Spec 014）
- **背景**：检视 v5.1~v5.3 玩法循环暴露三项核心设计摩擦：① 篝火每夜仅坐 1 位旅人，其 `preferredKeepsake` 被置顶并额外白送 `+1★` 与 `+1` 朵稀缺干花，导致其余 7 件信物沦为伪选择，吞掉了「感官代价取舍 × 主动技保留 × 元素构筑拼图」三维策略，且 6 组知音因标签完全重叠反而拼不出双元素共鸣；② `BoundKnot(companionId, keepsakeId)` 在结算中各算各的 `switch`，4 件信物不吃星级，`重击 / 广域` 无共鸣，而 `口琴老人 / 发条伴星` 单卡自带双标签免费自亮超导；③ 「海克斯」属外部游戏术语，与红毛线童话 × 黄铜发条机器人世界观出戏。
- **决定**：
  1. **世界观命名统一**：全仓移除「海克斯」，统一重塑为 **【红线织法 / 织法】**（白银织法 · 初雪起针 / 鎏金织法 · 发条缠丝 / 棱彩织法 · 星辉成锦）与 **【双色织鸣】**；
  2. **6 大双独立来源【双色织鸣】**：将 `口琴老人` 校准为 `chill+zone`、`发条伴星` 校准为 `spark+zone`，并在 `computeActiveDuoResonances()` 强制要求至少 2 个独立来源（`S1 !== S2`）提供标签杜绝任何单卡自亮；将 `多米诺回响` 泛化升级为 **【极光连爆】**（`彩墨+电弧` 或 `叠影画布+回响双结`，落雷/`[E]`/十字激光扫过均可连爆画布），新增 **【雪崩引力】**（`重击+广域`）与 **【碎冰重锤】**（`重击+寒霜`），实现 6 大标签全覆盖；
  3. **「♥ 知音专精」vs「✦ 跨界染色」双轨平权 + 全信物星级缩放**：新建 `src/data/knotSynergy.ts`，移除知音白送 `+1` 干花霸权并保持篝火 `1~8` 自然键位排列，并列亮出 `♥ 知音专精 +1★`（解锁 8 组独特专精被动，如画师全队免站位增幅、守林人 `[E]` 免剪雷棘、老邮差冲锋落点星轨、火柴女孩火域提速）与 `★ 立亮双色织鸣 / ✦ 跨界染色`（八音盒/水晶镜/羊皮图继承持有旅人火/彩/冰/雷/重属性染色，`[E]` 钢笔额外瞬发持有旅人支援技，日记本/怀表跨界扩域增效，配意料之外的温暖台词），同时补齐全部 8 件信物吃伙伴星级成长。
- **影响范围**：`src/types.ts`、`src/data/{buildTree,roguelikeData,knotSynergy}.ts`、`src/game/{gameWorld,loopResolver,playerSkills,enemyBehaviors,gameWorld.test}.ts`、`src/render/{assets,pixelIcons}.ts`、`src/ui/{hud,hudModals}.ts`、`src/styles/{modals,stardew}.css`、`docs/kb/*`。

## 2026-12-26 | v5.3 全场全图鉴多朝向旋转视角补全（6 套 3×2 行走精灵表 + 方向感知 3D 叠层，Spec 013）
- **背景**：实机巡检反馈，除山顶北缘固定的终局大 Boss 外，全场仍有 6 个立绘型 Boss/生态怪（第 5 夜小 Boss 永冬雪崩巨像 `avalanche_warden`、镜像残躯 `mirror_husk`、报时铜傀 `pendulum_golem`、风雪唤潮者 `storm_herald`、冰刃滑行者 `ice_skater_wraith` 与滚雪球小妖 `snow_roller`）停留在单帧正面贴图加左右镜像，360° 追逐玩家时呈现平面纸片感；且既有 `drawWalkSheetFrame()` 的侧面视角区间偏窄（仅 66°）。
- **决定**：
  1. 通过 Nano Banana 补齐全部 6 套 `3 行（正面 / 朝右侧面 / 背面）× 2 步态帧` 绿幕精灵表，经 `scripts/process_v53_sheets.py` 四边连通洪泛去绿幕（完整保留 `UNIT-089` 氧化铜绿与冰晶青色）+ 封闭孔洞清理 + 两轮贴边 Despill 切片产出 `public/assets/sprites/*_sheet.png`，连同此前 5 套怪表、主角表与 9 种纯俯视 360° 实转向怪，实现除终局大 Boss 外全图鉴 20/20 多朝向动态视角全覆盖；
  2. 抽出并导出 `getWalkSheetFacing(angle)` 统一均衡四象限阈值（正面 `~78°` / 背面 `~78°` / 左右侧面各 `~102°`），提升绕行转向切换的灵敏度与自然度；
  3. 为 `topDownSprites.ts`、`bossRenderer.ts` 与 `monsterCraftRenderer.ts` 接入方向感知深度排序与部件显隐（滚雪球小妖背面推球时雪球自动绘在躯体后方、雪崩巨像背面隐藏胸口漩涡并露出双背甲旋转齿轮、报时铜傀与唤潮者随朝向切换盾牌/法杖锚点）。
- **影响范围**：`src/render/{assets,topDownSprites,bossRenderer,monsterCraftRenderer}.ts`、`src/main.ts`、`src/game/gameWorld.test.ts`、`scripts/process_v53_sheets.py`、`public/assets/sprites/{avalanche_warden,mirror_husk,pendulum_golem,storm_herald,ice_skater_wraith,snow_roller}{,_sheet}.png`、`docs/kb/*`。

## 2026-12-26 | v5.2 终局高难双阶段 Boss 战重塑、全场 Boss/怪物与机器人精细动作质感及爽感特效体系（Spec 012）
- **背景**：实机体验指出三大核心体验落差：① 山顶终局 `finale_p1` 过简（仅 `1000` 血、空地画圈白嫖掉血、38s 倒计时归零可逃课跳关、Boss 仅单一慢速扇形寒潮且无血条）；② 全场 Boss 与早期怪存在美术工艺断层（终局 Boss 腰部齐平硬切、裁缝蛛王扁平、吞火兽偏幼态、重犀与棱镜炮台偏简陋），且多数怪与主角机器人 `UNIT-143` 缺乏次级物理动作质感；③ 粒子为单一实心方块、落雷仅 2 段折线、拳风与冲击波偏平，战斗打击爽感不足。
- **决定**：
  1. **终局高张力双阶段 Boss 战**：上调 `bossMaxHp` 至 `2800`（速览 `2200`）配 `3` 层永冬冰甲，严禁 `waveTimer <= 0` 逃课且屏蔽南侧空地画空气白嫖伤害；为永冬时钟圣像打造 5 套循环招式（风暴扇 / 时序逆转螺旋弹幕 / 寒渊落冰雨 / 双拳震地霜环 / 55% 血二阶段裂甲暴走解锁「零度扫射射线」），她体温跌至 0 触发真实寒霜反噬扣心，星辰透镜三镜聚焦直削 25% 血并碎尽冰甲触发 4.5s 虚弱易伤；
  2. **全图美术工艺统一 + 独立多部件渲染**：通过 Nano Banana 生成并连通洪泛切片重绘 8 份高精细 32-bit 资产（终局一/二阶段圣像 + 独立左右悬浮巨拳、冰晶黄铜裁缝蛛王、熔火炉笼吞火霜兽 3×2 行走表、霜铃歌者 3×2 行走表、霜壳战犀、星盘棱镜炮台），新增 `src/render/bossRenderer.ts` 与 `src/render/monsterCraftRenderer.ts` 为全部 5 大 Boss 与 17 类生态怪补全活体关节/齿轮/风核/蛇尾/双剪/发条钥匙/盾针/尾迹与受击弹性回弹；同步升级 `UNIT-143` 压弯倾侧、3D 旋转发条、4 节物理短红围巾、停驻呼吸雾、冲刺像素残影与缠线黄铜重拳套；
  3. **零 `ctx.filter` 高爽感特效体系**：新增 `src/render/vfxRenderer.ts`，实现 6 形态带阻尼/重力/旋转的物理粒子、双层白热冲击波、放射冲击速度线、5~6 段分叉锯齿落雷、多层次月牙拳风涂抹、菱形丝刃、彗星拖尾弹幕、弹性 Pop-in 伤害跳字与极轻屏幕冲击闪边。
- **影响范围**：`src/types.ts`、`src/data/stageRosters.ts`、`src/game/{finaleDirector,gameWorld,loopResolver,stageHazards,weaponActions,enemyBehaviors,gameWorld.test}.ts`、`src/render/{assets,bossRenderer,monsterCraftRenderer,vfxRenderer,topDownSprites,canvasRenderer,stageAndVfxRenderer,stageEcologyRenderer}.ts`、`src/ui/hud.ts`、`src/audio/soundEngine.ts`、`src/main.ts`、`scripts/process_v52_assets.py`、`public/assets/sprites/*.png`、`docs/kb/*`。

## 2026-12-26 | v5.1.1 闪退根因修复、零 `ctx.filter` 渲染/HUD 提速与鼠标悬停停驻（Spec 011）
- **背景**：实机游玩反馈存在闪退、运行发卡以及鼠标停住不动时主角围着光标打转三大体验痛点。经审计定位到根因：① `enemyBehaviors.ts` 碰线循环持有雪塑少女时未 `break` 且 `emitKillThreadGrowth()` 无幂等锁，单只裂影雪团可在单帧内被重复击杀分裂数十只并引发连锁爆破；② 全仓角度归一化使用 `while`、主循环无 `dt` 限幅与 `try/catch` 兜底、鼠标映射未防 `rect.width===0` 除零；③ 渲染主循环每帧对多达 20+ 只怪频繁切换 `ctx.filter` 并分配数十个 `createRadialGradient`，围巾每帧 200~330 次 `save/restore`，战斗内射针/护盾高频重建 `#hud-root` `innerHTML`；④ `updatePlayerSkating()` 在近光标处保留最低 `0.35×` 移速且未覆盖终局 P2/P3，导致人物无法停在鼠标处。
- **决定**：
  1. **防闪退加固**：引入 `Enemy.deadProcessed` 幂等锁、碰线首次命中即 `break`、分裂与特效全数组硬上限、O(1) `NaN`/`Infinity` 安全 `normalizeAngleDiff()`、`main.ts` 主循环容错与 `dt` 限幅 + `roundRect` polyfill、WebAudio 节点 `onended` 主动断开；
  2. **零 `ctx.filter` 高帧率管线**：新增 `src/render/spriteCache.ts` 用一次性离线像素缓存替代全部每帧 `ctx.filter`、`nightCanvas` 降至 `320×180` + 预渲染挖光与柔光贴图、围巾改单轮 Chaikin + `step=6.8` + 矩阵直设并缓存静止轨迹、`HudController` 结构签名防战斗内重建 `innerHTML` + DOM 引用脏检查；
  3. **鼠标悬停停驻**：`updatePlayerSkating()` 统一在无键盘输入且非冲刺时施加 `58px` 防过冲刹车减速与 `14px` 锁朝向停驻死区，同步 `playerIsMoving` 让停驻站姿平稳自然。
- **影响范围**：`src/main.ts`、`src/types.ts`、`src/math/loopGeometry.ts`、`src/game/{gameWorld,enemyBehaviors,loopResolver,stageHazards,v5EnemyBehaviors,finaleDirector,weaponActions,gameWorld.test}.ts`、`src/render/{spriteCache,topDownSprites,scarfRenderer,canvasRenderer,stageAndVfxRenderer,stageEcologyRenderer}.ts`、`src/ui/hud.ts`、`src/audio/soundEngine.ts`、`docs/kb/*`。

## 2026-12-26 | v5.1 「我爱你」全流程主题深化、感官割爱强反馈与 8 位旅人专属像素形象（Spec 010）
- **背景**：v5.0 实机试玩暴露三项影响主题共鸣的核心体验问题：① 战斗扩张稀释了开局与中段的情感表达，`<3` 反转缺乏全程伏笔；② 篝火赠出信物时旅人未表达求助需求、点击即刻切关换地图导致玩家分不清感官变化是自己割爱还是新关卡美术，且 `[4]~[7]` 感官代价与战斗反馈偏弱；③ 8 位不同名字的旅人共用同一张小男孩 `villager.png` 贴图，角色辨识度弱。
- **决定**：
  1. 通过 Nano Banana 分批生成 2 张 2×2 纯绿幕表并经 `scripts/process_companions_assets.py` 连通洪泛切片产出 8 位旅人专属 `128×128` 透明精灵，全面实装于战场冰晶、破冰 0.95s 欢呼轻跳、篝火立绘与终局 P3 现身送光；
  2. 为 8 位旅人建立一对一 `preferredKeepsake`（知音信物）、直白求助语与温柔体谅语；赠礼立刻提供回心/开局暖盾 + 知音升星赠花，并在切关前留在当前雪地舞台播放 1.75s 原地流光剥离剧场，同时补齐 8 件信物强感官印记（如 `[4]` 霜雾隧道、`[5]` 倒计时迷失 `??s` + 全屏金色时钟波纹、`[6]` 真实冰面甩尾漂移、`[7]` 预警极淡 + 1280×720 贯屏十字激光、`[2]` 素描下敌群同步灰度唯留红线鲜红、`[8]` 战场飘字/Boss 名同步忘字不忘爱）；
  3. 深化全程主题：标题页诗意回归与三武器情感副标、右上山顶里程与北方引路极光、5 夜出厂测试录音碎片 `#01→#143`、心灯 `< 3` 伪故障告警与「残心炽热」、`1-4-3` 听觉母题常态化、结余干花山顶春绽，以及终局 P3「你滑左半心 × 苏醒的她镜像滑右半心，心尖相拥闭合 `<3`」。
- **影响范围**：`src/types.ts`、`src/data/{roguelikeData,stages,buildTree}.ts`、`src/audio/soundEngine.ts`、`src/game/{gameWorld,loopResolver,finaleDirector,gameWorld.test}.ts`、`src/render/{assets,topDownSprites,canvasRenderer,stageAndVfxRenderer}.ts`、`src/ui/{hud,hudModals}.ts`、`src/styles/{stardew,modals}.css`、`scripts/process_companions_assets.py`、`public/assets/sprites/companion_*.png`、`docs/kb/specs/010-love-theme-depth-and-companions.md`。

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
