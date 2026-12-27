# 历史决策记录（Decisions）

> 按时间倒序记录关键架构、玩法与工程取舍，明确“选了什么、排除了什么、为何如此”。

## 2026-12-27 | v6.7 整套情境音乐系统与战斗打击音效深度升级（Spec 025）
- **背景**：旧版 `src/audio/soundEngine.ts` 全流程仅靠 350ms 定时器循环播放同一段 12 音 C 大调三角波八音盒旋律，在战斗、Boss 死斗、终局割爱牺牲与战败熄灯界面均显得过于轻松简陋，且战斗音效缺乏物理冲击噪声瞬态与主总线防削波保护。
- **决定**：
  1. **9 轨人工试听甄选的统一风格 OST（PeriTune CC-BY 4.0）**：精选 9 首音色高度统一的钢琴/弦乐/八音盒/交响/摇滚曲目（含 7 轨官方无缝 `_loop.mp3`）落盘 `public/assets/audio/` 并附 `CREDITS.md`：冬夜孤灯标题（*Pale Warmth*）、前两夜紧促战斗（*BattleField5*）、后三夜高危暴雪战斗（*Thunderclap*）、守关 Boss 与镜影死斗（*Relentless*）、山顶终局圣像三阶段死斗（*Dramatic5*，随 P1→P2→P3 平滑微提速至 `1.06×`）、篝火温情与破晓门（*Memories6*，`gift_ceremony` 时自动压暗避让）、终局 P2 割爱卸载与关机（*Grief2* 孤寂八音盒+泣声弦乐，随长按渐暗并唤醒水底 `1-4-3` 心跳）、终局 P3 重逢画心延展至 `victory` 全屏电影落幕（*Dawning Tale* 不断轨续播）、以及战败熄灯哀伤独奏钢琴（*Hesitation Piano*）；`dying` 死亡演出期快速收束至静默突出机械崩停与最后两声心跳；
  2. **纯函数音乐导演 + 双轨无缝交叉淡化引擎**：拆分 `src/audio/musicDirector.ts`（纯函数 `resolveMusicCue()` + 相邻曲目预取表）与 `src/audio/bgmPlayer.ts`（双轨 `AudioBufferSourceNode` 交叉淡化、首尾微静音自动修剪实现零间隙循环、标签页切后台自动暂停、超轻量冬风/篝火底噪以及离线分情境程序化兜底），完整继承 `[3] 发条八音盒` 赠出后的 340Hz 水底低通与 `1-4-3` 心跳暗码；
  3. **防削波主总线 + 噪声分层战斗 SFX + 常驻黄铜音控胶囊**：在 `SoundEngine` 中引入 `DynamicsCompressorNode` 与预生成白/粉噪缓冲重铸重拳、合环、冰甲爆裂、火焰、Boss 登场战号与破晓门风铃；新增独立于 `#hud-root` 重建的 `src/ui/audioControlDock.ts`（`M` 快捷静音 + BGM/SFX 双滑条 + `localStorage` 持久化，严格零 `backdrop-filter` / 零 `drop-shadow`）。
- **排除方案**：仅在旧纯振荡器定时器上写几段程序化旋律（编曲质感与真实弦乐/钢琴/合唱团/鼓组差距悬殊，难以支撑终局悲伤与高燃 Boss 情绪）；把 9 首音频改用 `<audio loop>` 标签直放（浏览器原生 `<audio loop>` 存在 50–150ms 循环卡顿且无法接入 `[3]` 八音盒低通滤波与平滑跨场景交叉淡化）。
- **影响范围**：`public/assets/audio/*`、`src/audio/{musicDirector,bgmPlayer,soundEngine,musicDirector.test}.ts`、`src/ui/{audioControlDock,hud}.ts`、`src/styles/stardew.css`、`src/game/{gameWorld,enemyBehaviors}.ts`、`src/main.ts`、`docs/kb/*`。

## 2026-12-27 | 测试模式全能天赋/祝福工坊 & 全局「冬夜暂歇」退出切模式/切关菜单（Nano Banana 定制 UI，Spec 024）
- **背景**：v6.2 测试模式虽可自由选 6 关与开关无敌，但仅按波次硬编码发放固定 1~3 枚织法与空白旅人，测试员无法自由指定测试的天赋（红线织法及白银/鎏金/棱彩阶位）或相关祝福（同行旅人护符、8 件信物祝福与 6 大双色织鸣）；同时所有模式（五夜远征、三夜速览、测试模式及破晓整备）在局内缺乏统一的退出键与暂停菜单，进入后无法优雅切换其他模式或关卡。
- **决定**：
  1. **四套 Nano Banana 定制 16-bit 像素 UI 资产**：通过 Nano Banana 生成并经 `scripts/process_v65_ui_assets.py`（带松针深绿保护的四边连通洪泛去绿幕 + 齿轮/指环孔洞清理 + 两轮 Despill）落地 `test_bench_frame.png`（雕花橡木发条测试工坊框）、`pause_menu_frame.png`（暖灯红结竖幅暂歇退出框）、`hud_exit_btn.png`（黄铜红结退出徽章）与 `test_bench_emblem.png`（发条织星工坊徽章）；
  2. **开局前与局内共用的全能测试配装台（`src/ui/testWorkbench.ts`）**：三页签（「关卡基础」「天赋·织法」「祝福·旅人」）涵盖全 6 关、无敌/心灯/干花、全部 16 枚红线织法白银/鎏金/棱彩点击循环与一键阶位设定、实时点亮 6 大双色织鸣、8 位旅人（最多 5 位，支持 `1~3★`）与 8 件感官信物自由镶嵌（支持「一键知音满配」及「保留清晰感官视野 vs 体验真实割爱」开关）；局内点击测试条「天赋/祝福」或按 `B` 可热改构筑并自动暂停战斗，跨关跳转与重开均保留自定义配装；
  3. **全模式常驻退出键与「冬夜暂歇」菜单（`src/ui/pauseMenu.ts`）**：在全部局内阶段（含 `draft` 抽卡/篝火）右上角常驻 `#btn-hud-exit`（并支持全局 `ESC` 开关），真暂停物理/刷怪/计时并拦截键鼠误击；菜单一键支持继续雪夜、热改测试配装、重开当前旅途、直达「测试模式 · 选关/配装」、直达「整装选模式/武器」或返回主画面。
- **排除方案**：仅在测试条增加几个下拉框选天赋（难以直观组合三阶织法、双色织鸣与旅人×信物羁绊，也无法满足高颜值定制 UI 诉求）；仅给测试模式加退出按钮而不给常规/速览模式加全局退出键（普通玩家仍无法中途切模式或重选武器）。
- **影响范围**：`public/assets/ui/{test_bench_frame,pause_menu_frame,hud_exit_btn,test_bench_emblem}.png`、`scripts/process_v65_ui_assets.py`、`src/types.ts`、`src/game/gameWorld.ts`、`src/main.ts`、`src/ui/{testWorkbench,pauseMenu,titleScreen,hud,testAndPause.test}.ts`、`src/styles/{testAndPause,titleScreen,stardew}.css`、`docs/kb/*`。

## 2026-12-27 | v6.5 全武器闪退根治、飞梭移速/线长限制、人物死亡动作演出与全仓防卡顿体检（Spec 026）
- **背景**：实机反馈四大问题：① 三把武器游玩过程中均可能出现“莫名其妙闪退”；② 飞梭形态过于强势（满速无阻力、无红线长度上限、穿多怪瞬移）；③ 人物死亡瞬间 0ms 硬切战败界面过于生硬；④ 希望完成后再次全面检查代码防卡顿。
- **决定**：
  1. **全武器闪退多维根治**：针对真崩溃与伪闪退同时闭环——将 `vfxRenderer.ts`（`popupBitmapCache`）、`topDownSprites.ts`（`woodPillCache`）、`npcAndLoveRenderer.ts`（`speechBubbleCache`）、`spriteCache.ts`（`glowStampCache`）四处离屏 LRU `<canvas>` 缓存全部改为淘汰就地复用（`recycledCanvas` + 单一 1×1 测量上下文），杜绝长局 GPU 表面持续泄漏 OOM；在 `main.ts` 拦截鼠标侧键（`button >= 3`）、全局 `contextmenu`、按钮残留焦点、未捕获事件异常与 Canvas `contextlost/restored`；在 `hud.ts` / `defeatScreen.ts` 过滤 `e.repeat` 并引入 `0.45s` `defeatInputLockTimer` 阻断临死按键穿透菜单；在 `loopResolver.ts` / `weaponActions.ts` / `gameWorld.ts` 补齐 `addSparkStacks` 递归深度守卫、飞梭快照遍历、非有限数自愈、死亡同帧中止后续波次及终局转 P2 清针；
  2. **飞梭移速与红线长度平衡**：将飞梭基础滑行收束至 `0.86×` 并按在场针数施加 `-4%/针`（最高 `-14%`）张力拖曳，统一接入全 6 关地形风雪与山顶身位物理；单针最大射程钳制至 `340px`（五针织网鎏金 `385px` / 棱彩 `410px`），最大红线牵引长度上限 `390px`（`435px` / `465px`），超出即张力崩断脱钩（配 `sound.playThreadSnap()`、72% 琥珀拉紧预警与最大半径虚线环），命中存活敌人即刻钉停；
  3. **1.65s 人物死亡动作演出与平滑过渡**：新增 `GamePhase = 'dying'`，心灯归零触发 `enterDyingSequence()`（`0~0.08s` 击停火花 → 惯性后滑与发条反转停摆 → `0.42s` 侧身倒伏雪地激起雪尘、红围巾铺落雪面 → `0.58s / 0.94s` 胸口 `<3` 两声余搏熄灭升烟 + `sound.playPlayerDeath()` → 镜头微推近并柔和合拢 `#090d1c` 深靛幕布），切入 `gameover` 后由 `DefeatSceneRenderer` 用 `0.42s` 平滑淡开；
  4. **防卡顿复检与永久门禁**：消除全部 `src/render/*.ts` 每帧内联 `setLineDash([...])` 数组分配并对 `lineDashOffset` 取模归零，`weaponActions.ts` 消除棱彩绊网 O(N²) 与临时过滤数组，并将离屏画布复用与零内联 `setLineDash` 永久锁入 `src/render/perfGuard.test.ts`。
- **排除方案**：仅降低飞梭单针伤害而不限制移速/线长（无法根治跨屏无风险风筝问题）；只做 CSS 弹窗淡入而不做角色本体倒地熄灯演出（过渡仍显割裂）。
- **影响范围**：`src/types.ts`、`src/data/buildTree.ts`、`src/audio/soundEngine.ts`、`src/game/{gameWorld,weaponActions,loopResolver,finaleDirector,gameWorld.test}.ts`、`src/render/{canvasRenderer,topDownSprites,stageAndVfxRenderer,defeatSceneRenderer,stageEcologyRenderer,bossRenderer,titleSceneRenderer,vfxRenderer,spriteCache,npcAndLoveRenderer,perfGuard.test}.ts`、`src/ui/{hud,defeatScreen,defeatScreen.test}.ts`、`src/styles/defeatScreen.css`、`src/main.ts`、`docs/kb/*`。

## 2026-12-27 | v6.4 全屏冬夜熄灯战败界面重塑（Nano Banana 定制场景 + 无框端游化布局，Spec 023）
- **背景**：标题页（Spec 016）与通关落幕（Spec 021）已升级为全屏端游沉浸视觉，唯独战败态（`phase === 'gameover'`）仍停留在旧版居中木框弹窗（`.banana-defeat-modal` + `modal_defeat_frame.png`），内部堆叠 4 个等宽圆角 KPI 小卡、带边框的「熄灯残语 + 小贴士」段落框与两颗对称网页按钮，且底层战斗 HUD 未隐藏，整体呈现强烈的 AI 网页模板违和感。
- **决定**：
  1. **Nano Banana 定制镜像主视觉 + 活态冬夜画布**：参照 `title_bg.jpg` 同一角色与像素画风生成全屏无字 16:9 休眠场景 `public/assets/defeat_bg.jpg`（左侧 `UNIT-143` 覆霜跪歇、红围巾护住将熄提灯、远山天文台守望；右侧 48% 静谧深靛星空留白），经 `scripts/process_defeat_assets.py` 导出并校准提灯/天文台像素峰值锚点，由 `DefeatSceneRenderer` 在 `phase === 'gameover'` 时短路渲染零 `ctx.filter` 的慢雪、提灯余烬微光与细烟，同时隐藏全部战斗 HUD；
  2. **借鉴《Hades / Slay the Spire / FTL / Hollow Knight》的端游战报编排**：新建独立 `src/ui/defeatScreen.ts` 与 `src/styles/defeatScreen.css`，在右侧自适应列（`clamp(356px, 41.5%, 510px)`）无框呈现：眉标与距山顶距离 → 宽字距静谧标题 `心 灯 暂 熄` → **「登顶星轨」旅途进度轴**（精确标出走过的夜与倒下站点）→ 无框黄铜细线等宽数据铭文 → 真实携行构筑实物陈列（像素武器徽章 + 红线织法图标 + 同行旅人精灵与 `10px` 信物宝石）→ 左细线一句残语 → 复用标题页手感的端游左滑指针菜单（全键鼠 `↑↓/Enter/R/Esc`，终局战败置顶「回到山顶重守」），攻略提示退居左下低调暗丸不抢视觉焦点。
- **排除方案**：在原 `modal_defeat_frame.png` 木框里微调间距或换字体（容器比例与顶图下盒结构本身即模板根源，无法与全屏标题页和通关落幕形成统一端游美学）。
- **影响范围**：`public/assets/defeat_bg.jpg`、`scripts/process_defeat_assets.py`、`src/render/{defeatSceneRenderer,canvasRenderer}.ts`、`src/ui/{defeatScreen,defeatScreen.test,hud,hudModals}.ts`、`src/styles/defeatScreen.css`、`src/main.ts`、`docs/kb/*`。

## 2026-12-27 | v6.3 性能彻底根治与防回退门禁、传爱救援接力、轻量心火萤光、画面减噪与战斗爽感跃升（Spec 022）
- **背景**：v6.0~v6.2 陆续新增 26 份高精俯视贴图、护盾动态文字标签、每帧重排的场内对话气泡与含 `filter: drop-shadow` / 动画 `box-shadow` 的 HUD 叠层后，游戏再度出现卡顿掉帧；同时实机反馈指出四点体验诉求：① 必须杜绝性能反复回退；② 救人偏机械，需把「传递爱」真正表现在救人过程里；③ 救出后直接让多个完整小人跟在机器人屁股后面显奇怪且杂乱；④ 画面文字过多显混乱，并希望战斗快感再上一个台阶。
- **决定**：
  1. **性能根治与自动化防回退门禁**：将 `'flash'`/`'frozen'`/`'ash'` 离屏着色升级为纯 GPU `source-atop` 合成（彻底消灭首次受击 `getImageData` 卡顿）；清除所有把 `toFixed`/`Math.round` 动态数值传入 `drawWoodPillTag`/`drawGlowStamp` 的缓存击穿点；为 `drawWorldSpeechBubbles` 建立离屏位图缓存；删除战斗 HUD `stardew.css` 的 `filter: drop-shadow` 与动画 `box-shadow`；引入 `FramePerfGovernor` 运行时自适应降级与 `src/render/perfGuard.test.ts` 静态扫描单测，把性能红线锁进 `npm test`；
  2. **「传递爱」救援接力 + 轻量「心火萤光」随行**：靠近冰封旅人时从机器人胸口 `<3` 伸出流动玫瑰金「递暖心丝」融冰；破冰瞬间绽放清弹融甲的「暖爱春涟」，旅人立刻射出可见的「传爱星丝（`LoveRelayPulse`）」把暖意接力传给下一位旅人/熄灭火堆灯塔/北方山顶的她，并回赠主角「传爱炽光（`loveEmpowerTimer`）」与暖盾使下一次爆发打出「传爱一击」；随后旅人奔赴篝火候场，战斗内仅以极轻 `6px` 专属色「心火萤光」伴飞，山顶终局 P3 再全员真人归来重逢；
  3. **画面文案大幅减噪**：取消三重重复护盾文字、刷怪汉字标签、冷却篝火倒计时木牌与战斗中随机闲聊气泡；左上/右上 HUD 精炼为 2 行紧凑布局，底部讯息条收束为单行短语；`CAPS.POPUPS` 收至 `6`，按数字（20px）/中文提示（15.5px）分层字号并将 Boss 12 字长句精简为 4~6 字街机短标；
  4. **战斗爽感跃升**：新增零性能开销的弹簧阻尼方向镜头踢击（`camKickX/Y`）与微缩放打击感（`camZoomPunch`）、织环闭环向心收束闪环、绷弦三连快拳节奏以及 WebAudio 低频重锤/连杀升调/织针钉响/传爱和弦音效。
- **排除方案**：继续保留拖尾大尺寸随行小人仅调小缩放（仍显得像带宠物且增杂乱）；仅手动口头提醒性能优化而不建自动化测试门禁（极易在后续迭代中再次回退）。
- **影响范围**：`src/types.ts`、`src/main.ts`、`src/audio/soundEngine.ts`、`src/game/{gameWorld,loopResolver,weaponActions,npcNarrative,enemyBehaviors,v5EnemyBehaviors,v6BossAndEliteBehaviors,gameWorld.test}.ts`、`src/render/{perfGuard,perfGuard.test,spriteCache,scarfRenderer,vfxRenderer,npcAndLoveRenderer,canvasRenderer,stageAndVfxRenderer,stageEcologyRenderer,topDownSprites}.ts`、`src/ui/hud.ts`、`src/styles/stardew.css`、`docs/kb/*`。

## 2026-12-27 | v6.2 测试模式（自由选关 + 无敌开关）与电影级全屏标题浮现渐隐落幕（Spec 021）
- **背景**：相关试玩/评测人员需要能直接任选 6 大关卡（含直达山顶终局 Boss）并自由开关无敌模式；同时反馈通关时原先直接弹出单张居中小木框卡片（`.banana-victory-modal`）显得仓促生硬，希望在最后 Boss 被击败后由游戏主标题宏大浮现在整个屏幕、再缓缓逐渐消失，最后呈现游戏结束说明。
- **决定**：
  1. **完整可操控的测试模式**：在标题页新增「测试模式」独立抽屉视图（`view === 'test'`），提供全 6 关 2×3 卡片（支持 `1-6` 选关）、显眼无敌开关（`G` 切换，默认开启免疫全部受击与山顶失温反噬且不耗护盾）与三武器快捷切换；高关卡自动按阶梯配齐对应红线织法与同行旅人（且保持全 8 感官清晰不黑屏）；局内于右上角月晷正下方提供严丝合缝的测试模式工具条（随时切无敌、切 6 关、终局 P1 一键破圣像、回标题），且普通模式 `startNewRun()` 强制归零 `testMode`/`godMode` 保证零污染；
  2. **全屏纯净电影落幕（`VictoryCurtainStage`）**：彻底移除旧版 `.banana-victory-modal` 单卡片弹窗；通关进入 `victory` 时清空残留敌人/护盾/气泡、隐藏终局 Boss 与全部战斗 HUD，在山顶破晓春花与相拥剪影之上叠加平滑渐深的星穹暗幕，分三幕演进：`title_in`（`0~3.4s`，超大 `title_logo.png` + `小 于 三` 全屏居中淡入停留）→ `title_out`（`3.4~5.8s`，标题在全屏平滑淡出并轻浮消散）→ `ended`（`5.8s+`，全屏静谧渐显 `THE END · 游 戏 结 束`、无框星辉旅途铭文、山顶见证者与极简轻按钮，且 `1.2s` 后支持点击/空格快进，全程原地切换 CSS class 零 DOM 重建闪屏）。
- **排除方案**：仅隐藏隐藏快捷键做调试模式（非开发评委难以发现）；继续保留通关结算卡片只改外框样式（无法消除“一张卡片就结束”的割裂感）。
- **影响范围**：`src/types.ts`、`src/data/stages.ts`、`src/game/{gameWorld,finaleDirector,gameWorld.test}.ts`、`src/render/{bossRenderer,canvasRenderer,npcAndLoveRenderer,stageAndVfxRenderer}.ts`、`src/ui/{titleScreen,hud,hudModals,titleScreen.test}.ts`、`src/styles/{titleScreen,modals,stardew}.css`、`src/main.ts`、`docs/kb/*`。

## 2026-12-27 | v6.1 「我爱你」三字外在表达全流程强化、活态 NPC 动作对话与山顶终局五幕深度精修（Spec 020）
- **背景**：实机体验指出三大情绪与细节短板：① 「我爱你」三字主题外显不够鲜明，玩家直到通关弹窗才完整看到三字；② 8 位旅人破冰 0.95s 后即从冰场消失，缺少场内动态伴随、动作与实时对话气泡，镜影 `UNIT-143Ω` 缺少“爱与残缺”主题叩问；③ 山顶终局节奏过急且存在渲染瑕疵（P2 击败的永冬圣像仍残留画布、`silence_shutdown` 仅 2.2s、P3 旅人归还仅 0.62s/人且 0 赠礼直接空跳、10 节点镜像织心 1.2s 易误触结束、`heart_decode` 仅 3.2s 即切走），导致玩家尚未反应过来便已通关。
- **决定**：
  1. **三字心印贯穿全流程**：新增独立 `src/game/npcNarrative.ts` 与右上角紧凑黄铜「我·爱·你」三字心印（分别于首次救人/残心、首次围炉赠礼或击败镜影、山顶挡风护她时逐枚点亮，且在钢笔密文态下保持鲜红高亮），标题页直显「我爱你」副题并加入 `1-4-3` 心跳脉动星心星座与思念星丝，镜影 `UNIT-143Ω` 实装登场/狂暴/落败三幕主题叩问气泡；
  2. **活态随行 NPC 与绘本风气泡**：新增 `src/render/npcAndLoveRenderer.ts`，将最多 5 位已救旅人以零碰撞 `36×36` 暖光像素小人置于主角两翼伴飞（自带摇尾/音符/火苗/彩点/信笺/霜花/提灯/星芒 8 套专属微动作），支持受困呼救白雾、环抱惊喜、破冰 1.45s 双连跳、协同跃起助威、主角受击关切、破晓传送门迎行与篝火围炉观礼；
  3. **山顶终局五幕完整情绪闭环**：增设 2.4s 登顶凝视幕与沉睡的她梦语/暖环/近身回温丝/迎风挡寒指引弧；P2 实装 1.85s 永冬圣像齿轮冰晶崩解后彻底消散、275px 顺时针环绕指引、长按卸载时 `<3` 核心实体离胸飘向颤抖线头（三段独白）与 4.4s 三拍关机苏醒；P3 实装 0 赠礼保底旅人归来、1.4s/人慢速留场见证、12 节点（需≥10）防秒结镜像合织并逐字点亮星盘「我→爱→你」与 6.2s 高潮定格（3.4s 后可点击翻开含「山顶见证者」像素头像的破晓手记）。
- **排除方案**：单纯拉长弹窗文字而不补足画布内角色动作与终局节奏（无法解决玩家在战斗与终局高潮中“没意识到就结束了”的体感断层）。
- **影响范围**：`src/types.ts`、`src/game/{npcNarrative,finaleDirector,gameWorld,loopResolver,enemyBehaviors,v6BossAndEliteBehaviors,stageHazards,gameWorld.test}.ts`、`src/render/{npcAndLoveRenderer,bossRenderer,canvasRenderer,stageAndVfxRenderer,topDownSprites,titleSceneRenderer}.ts`、`src/ui/{hud,hudModals,titleScreen}.ts`、`src/styles/{stardew,modals}.css`、`src/main.ts`、`docs/kb/*`。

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
