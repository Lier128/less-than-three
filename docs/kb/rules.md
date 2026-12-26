# 项目规则与负向约束（Rules）

> 只收录**具体、可判定**的“不要做什么”与硬边界；每条写明明确替代方案或原因。

## 玩法 / 架构 / 渲染禁忌
- **不要**把 `docs/` 中历史旧版文档（v1.0 `320×180` 终端风、v2.0 `7×7` 战棋案 `GDD_FINAL_Less_Than_Three.md` / `GAMEPLAY_RULES_FINAL_V2.md`）或 `GDD_V3` 里未实现的构想（如 8 字双环暴击、老邮差头尾瞬移）当作当前代码现状；**改为**以 `src/` 实际源码与 `docs/kb/specs/` 为准。
- **不要**在 Canvas 护符或 DOM HUD 中使用系统默认 Emoji；**改为**调用 `src/render/pixelIcons.ts` 的 `getPixelIconCanvas()` / `getPixelIconUrl()` 渲染统一 `12×12` 16-bit 像素图标。
- **不要**在 `UNIT-143` 身上叠绘与原生精灵重复的直线红绳尾（`playerScarfTip`）或第二把粗描边发条，也不要用微小 `ctx.arc` 圆点/简易四点三角充当三把红毛线武器的外观或让武器悬浮糊在机器人脸上；**改为**保留 `unit143_sheet.png` 原生手绘红围巾与发条，通过 `drawTautFistWeaponLayer()` / `drawShuttleNeedleWeaponLayer()` / `drawLoopScarfCharmLayer()` 按前后纵深分层绘制 `weapon_{taut_gauntlet,shuttle_needle,loop_charm}.png` 像素武器精灵、绷紧红弦、弧形悬浮余针列阵与绕身鎏金织梭。
- **不要**把主角、常规怪物、小 Boss、冰封居民或篝火退回无动作的静态单帧正面纸片贴图（仅 `scale(-1, 1)` 平移）或粗糙矢量圆，也不要对左右对称的纯俯视朝下怪（如 `frost_rhino` / `tailor_spider`）仅做水平翻转，且不要在立绘怪转到背面时仍把胸前核心/盾面/雪球穿透绘制在背面之上，也不要让红毛线直接从主角身体中心拉出；**改为**除山顶北缘固定的终局大 Boss 外，全场所有立绘角色均通过 `src/render/topDownSprites.ts` 的 `getWalkSheetFacing()` + `drawWalkSheetFrame()` 驱动 3×2 多朝向行走精灵表（正/侧+镜像/背 × 2 帧）并做方向感知 3D 遮挡，纯俯视怪走 `facingAngle` 360° 平滑实转向 + 步态雪尘，且始终以 `getPlayerSpoolAnchor()` 作为背部毛线轴出线锚点。
- **不要**在冬日蜜糖橡木手绘世界观中混入赛博蓝黑 CMD 终端框、压在屋顶上的大块黑虚线空占位框、Canvas 硬直角黑底荧光条或系统文字心形 `♥♡`；**改为**统一使用暖羊皮纸/黄铜发条打字纸带、黄铜红线小扣点、圆角暖木胶囊标签 `drawWoodPillTag()` 及 `pixelIcons.ts` 像素心（`heart` / `heart_empty`）。
- **不要**将 `driedFlowers` 干花图标复用于底部已赠出信物空槽，不要在 UI 或文案中使用出戏的「海克斯」称呼，也不要让篝火「知音信物」白送干花或强行置顶压死其余 7 件选择，更不要让单张双标签卡自我点亮双色织鸣；**改为**统一使用 **【红线织法 / 织法】**（白银/鎏金/棱彩织法）与 **【双色织鸣】**（`computeActiveDuoResonances` 强制 `S1 !== S2` 至少两个独立来源），篝火保持 `1~8` 自然键位并通过 `src/data/knotSynergy.ts` 驱动「♥ 知音专精（`+1★`+专属被动，无额外干花）」与「✦ 跨界染色（载体属性染色/`[E]` 瞬发旅人连携/立亮双色织鸣）」双轨平权，干花严格由战斗/破晓/高温救人产出并用于织法单卡重随与每夜限购 1 项补给。
- **不要**把小 Boss 顶部血条放在 `y < 88`（会与左上同行护符牌横向碰撞）、把终局 Boss 血条盖在山顶圣像躯体上或让飘字纵向防重叠间距小于 `44px`，也不要在 `draft` 阶段继续绘制 Canvas 首波新手引导条或用 `transition: width` 做进度条动画；**改为**常规小 Boss 血条置于 `y = 94`、终局 Boss 血条置于 `y = 84`（`64..116`）且将山顶永冬时钟圣像置于 `cy = 198` 避开血条、飘字防撞步进 `>= 44px`、引导条仅限 `phase === 'playing'`、进度条统一用 `transform: scaleX(...)` GPU 合成动画。
- **不要**用倒计时（`waveTimer <= 0`）决定常规地图或终局的结束时间，也不要让空地空圈白嫖削减终局 Boss 血量；**改为**常规地图按 `StageRosterConfig.totalSpawnBudget` 清光全部预算、预警、在场怪与守关小 Boss 后于安全距离开启「破晓传送门」（同时冻结旅人失温），玩家滑入传送门再进整备前往下张地图；终局 P1 必须击破永冬时钟圣像（`bossHp <= 0`）方可进入 P2。
- **不要**在 `spriteCache.ts` 中把携带 `{ willReadFrequently: true }` 的 CPU 软件离屏画布直接缓存并返回给主渲染循环，不要在动画循环中对旋转/缩放的中文字体每帧执行 `strokeText` 或 `measureText`，不要在 60fps Canvas 叠层上使用 `backdrop-filter: blur(...)` 或对动画元素挂 `filter: drop-shadow`，也不要让高频爆发无冷却反复触发 `hitstopTimer` 造成假卡顿；**改为**仅在共享临时 `cpuScratchCanvas` 做一次性像素处理后拷贝到普通 GPU 加速离屏 `<canvas>` 缓存、对跳字与木牌标签使用离屏位图 LRU 缓存、全屏覆层统一走 `getScreenOverlayCanvas()`，并对非强制顿帧保持 `0.32s` 间隔防抖。
- **不要**让守门小 Boss 被普通撞墙眩晕、通用冰冻或金色怀表全屏凝时无限控死（否则崩拳/控制构筑中后期失去博弈张力）；**改为**全部守门小 Boss 具备击退衰减（`0.24×`）、`4.5s` 控制免疫（`ccImmuneTimer`）、`0.55×` 冰缓替代定身与 `4.2s` 怀表全屏冻结冷却，只有赢下 Boss 专属博弈（正面格挡绕背破防 / 背后发条弱点暴击 / 黄金拼招截停 / 拳圈针弹反核心球 / 终局击碎嵌冰巨拳）才触发高回报破防硬直窗口。
- **不要**在织环/飞梭结算中用圈心 `centroid` 判定 Boss 方向盾、直接手扣 `e.armorShells` 绕开正面格挡、或让棱彩五针绊网直接删除 `ep.deflectable` Boss 核心球，也不要让非博弈单次小圈/拔针在 `isMiniBoss` 上一次扒掉多层冰甲；**改为**织环以 `world.player` 判攻向并支持【完美织闪】无视正面格挡反切、飞梭正面盾弹针并由 `targetSourcePosMap` 支持【绕背插针背后扯线】及绊网弹反核心球，常规非博弈单次破甲对 `isMiniBoss` 封顶 `<= 1`。
- **不要**在 `src/math/loopGeometry.ts` 中调用遗留的 `segmentsIntersect()`；**改为**调用已修复的 `segmentIntersectionExact()`，并保留 `detectSelfLoop()` 的最小周长/面积防抖阈值避免原地抖动误成圈。
- **不要**让常规怪物无预警贴脸刷新；**改为**经 `GameWorld.queueEnemySpawn()` 生成 `1.25s` 破冰预警圈（`SpawnTelegraph`，尽量距玩家 `> 135px`）倒计时结束后再调用 `materializeEnemy()`。
- **不要**用简单向鼠标位置线性插值替代角速度转向，也不要在近光标时保留最低正移速导致人物绕静止鼠标打转；**改为**保留 `GameWorld.updatePlayerSkating()` 的角速度追踪 + `58px` 防过冲刹车减速区 + `14px` 锁朝向完全停驻死区。
- **不要**让拆件后的黑夜/黑白滤镜遮蔽关键必见提示；**改为**保证终局第 2 阶段纯白星霜引导环、画师彩墨标记及圈内 `ctx.clip()` 全彩区域在任何感官缺失状态下清晰可见。
- **不要**在战斗进行阶段（`playing` / `finale_p1`）允许点击左上角护符牌调序；**改为**仅在非战斗整备阶段（如 `draft`）允许护符换位或按住 `Shift` 互换镶嵌信物。
- **不要**在 `GameWorld.update(rawDt)` 的非战斗阶段早退 `return` 之后才衰减 `shakeMag`，也不要在 `gameover` 态继续施加画布随机抖动偏移；**改为**在 `update()` 最顶部无条件衰减 `shakeMag` 并在进入 `gameover` / `victory` / `draft` 时将 `shakeMag` 归零。
- **不要**用 `ctx.setLineDash` 虚线或高频相位抖动正弦线渲染红毛线围巾；**改为**通过 `src/render/scarfRenderer.ts`（`ScarfRenderer`）沿 Chaikin 平滑曲线切片贴合 `public/assets/sprites/scarf_tile.png` / `scarf_tail.png`（及暗夜烈焰版 `scarf_tile_fire.png` / `scarf_tail_fire.png`），并以 `totalFeedDist - sFromHead` 锚定纹理坐标防止静止蠕动或裁尾频闪，全程不使用 `ctx.shadowBlur`。
- **不要**让 `particles`、`projectiles`、`paintedZones`、`skateTracks`、`starBeams`、`timeFreezePulses`、`delayedEchoes`、`flyingFlowers` 或分裂雪球无上限增长，不要在渲染主循环中调用 `ctx.filter` 或每帧大量 `createRadialGradient` / `ctx.shadowBlur`，也不要在主画布直接调用 `destination-out`；**改为**使用 `CAPS` 硬上限、`src/render/spriteCache.ts` 离屏像素着色与预渲染柔光贴图、1/4 分辨率离屏 `nightCanvas` 与双层半透明晕光，防止掉帧与浏览器 GPU 崩溃闪退。
- **不要**使用 `while (d > Math.PI)` 规整角度（遇到 `Infinity` 会直接卡死标签页），不要在红线碰怪循环内对同一只怪重复结算死亡或漏加 `Enemy.deadProcessed` 幂等锁，也不要让高频战斗事件（射针/收线/护盾/冷却）触发 `#hud-root` 全量 `innerHTML` 重建；**改为**统一使用 `normalizeAngleDiff()` O(1) 非有限数安全函数、碰线首次命中即 `break`、`emitKillThreadGrowth()` 幂等守卫与 `HudController` 结构签名比对 + DOM 引用缓存。
- **不要**让篝火固定在死坐标、无限次触发或发射全图追踪秒杀火球（会架空画圈核心玩法）；**改为**随机安全坐标生成、每堆上限 `3` 次燃料（燃尽后 `8.5s` 异地重燃），圈住/重击火堆仅局部引燃灼烧破冰甲并给邻近旅人回温（吞火霜兽连火包圈触发反烹破甲）。
- **不要**把新怪物做成纯加血换皮，或让单次溢出伤害无脑一圈秒杀重坦/小 Boss；**改为**通过 `armorShells` 多段冰甲门控 + 元素跨流派反应（灼烧融甲、超导碎甲、热胀融裂、画布连爆）保持中后期战斗策略张力。
- **不要**让近战/高频/自律形态自动出拳、靠空地跑图白嫖 360° 无敌炸屏，或让近战默认破甲/单次系数高于织环绕圈，也不要无上限堆叠独立伤害乘区；**改为**严格执行「加算增伤池（上限 `3.2×`）× 操作奖赏（≤`1.35×`）× 元素反应（≤`1.50×`）× 武器触发系数（织环 `1.20×` 默认 `2` 破甲 / 绷弦蓄力窄扇形 `0.38~0.65×` 默认 `1` 破甲 / 飞梭按针 `0.48~0.95×`）」，近战高爆必须承受按住左键蓄力减速破绽并通过撞柱/撞墙/保龄球撞怪兑现。
- **不要**在需要鼠标点击自由瞄准的武器形态（如 `shuttle_needle`）下开启鼠标牵引移动，也不要强制射光全部织针才允许收回或把“长按收回”与 `mousedown` 立即发射绑在同键上；**改为**战斗阶段使用纯 WASD 滑行 + 鼠标 360° 独立瞄准 + 右键随时一键秒收。
- **不要**在绕空柱/空圈（`0` 敌人）时发放地形互动护盾，也不要让护盾永久驻留或叠加多层；**改为**仅在绕柱/顺风带/借篝火命中 `>=1` 敌人且冷却就绪（`6.0s`）时发放上限 `1` 层、持续 `4.5s` 的限时【织绒护盾】。
- **不要**让多关卡共享同一张“全明星大锅炖”刷怪表，也不要让地形机关只单向惩罚玩家或只兼容红毛线；**改为**按 `StageId` 在 `src/data/stageRosters.ts` 隔离生态物种，并通过 `stageHazards.ts` + `LoopWorldContext.triggerTerrain` 让织环、绷弦、飞梭与冲锋均可双向反利用地形机关。
- **不要**对带有冰青色或铜绿锈迹的新精灵用全图绿值阈值暴力抠图（会误抠内部高光与铜锈）；**改为**像 `scripts/process_v5_assets.py` 一样先从四边做连通洪泛清除 `#00FF00` 外围绿幕，仅对紧邻透明边缘的像素执行 Despill。
- **不要**在篝火 4×2 信物卡片上使用负 `top` 悬浮角标（会压住上方预览框与上排卡片），也不要在每张卡片里重复堆砌当前旅人全名或长括号说明（导致多行撑爆弹窗、挤掉底部跳过按钮）；**改为**将 `♥ 知音 +1★` / `★ 织鸣名` / `✦ 织法名` 作为紧凑内联胶囊嵌入卡片首行右侧，严格控制 3 行单行文案并用固定高度预览带（`height: 50px`）+ `grid-template-rows: repeat(2, minmax(0, 1fr))` 保护底部按钮与四角木框雕花留白。
- **不要**用 `left: 50%; transform: translateX(-50%)` 无宽约束包裹底部多元素 Flex 快捷栏，也不要在底部摆放常驻巨型操作提示牌或让物品栏侵入冰场围栏内（`y < 660`）；**改为** `.hud-bottom-bar` 全宽 `left: 0; right: 0; bottom: 4px` 居中极薄 `.hotbar-dock`（`48px` 高、严格退居围栏外），操作提示仅在首波引导轻显、冲刺状态仅由左上角 `#dash-live-pill` 按需显示。
- **不要**在 `SoundEngine.unlock()` 中未经 `typeof window === 'undefined'` 保护访问 `window.AudioContext`，也不要在 `pixelIcons.ts` 的 `getPixelIconUrl()` 中未经 `typeof document === 'undefined'` 保护直接调用 `document.createElement('canvas')`；**改为**先判定浏览器 DOM 环境再初始化或返回空串兜底，确保无头 Node `vitest` 单测调用 `GameWorld` 与 `hudModals` 零报错。
- **不要**在 `phase === 'title'` 标题阶段继续绘制第一夜雪镇战斗竞技场与站场实体，也不要把硬烤了英文菜单的概念图 `docs/assets/scene01_title_screen.jpg` 直接拿来铺底或在网页版主菜单放置无效的 `EXIT` 按钮；**改为**由 `src/render/titleSceneRenderer.ts` 短路绘制无字全屏活态冬夜背景（`public/assets/title_bg.jpg`）配合 `src/ui/titleScreen.ts` 独立交互叠层与 `public/assets/ui/title_logo.png` 透明像素标题。
- **不要**把底部 `1~8` 主动技能栏、`Digit1..8` 战斗施法或鼠标右键/`Shift` 怀表时停慢放加回游戏；**改为**用鼠标右键统一触发武器雷切特技（织环闪电封口 / 绷弦闪现雷拳 / 飞梭一键收线并自动附带雷切超载），8 件信物保留随身感官被动（怀表提供 `+12%` 冷却加速）与篝火赠礼羁绊，顶部左侧以紧凑胶囊展示右键冷却与信物/倾心计数。
- **不要**在任何伤害判定中使用 `ghostSpeedTimer <= 0 &&` 静默吞掉玩家受击，也不要让带明显预警/爆炸特效的 Boss 或精英招式漏调 `damagePlayerHeart()`；**改为**仅在真实冲刺无敌帧或 `invulnTimer > 0` 时免伤，并让【织绒护盾】在画布（`vfx_yarn_shield_ring.png` + 倒计时弧 + 悬浮标签）与 HUD（紧邻红心的脉冲金盾徽章）双侧显眼可见。
- **不要**为新怪物或 Boss 再回退至单调站立 2D 纸片图，也不要在单次伤害结算中允许一击跳过终局圣像三阶段阈值；**改为**全场怪物与 Boss 统一采用 Nano Banana 纯俯视精灵并在 `topDownSprites.ts` 随 `facingAngle` 做 360° 平滑旋转（`ctx.rotate(ang - Math.PI / 2)`），终局圣像受单次阶段阈值锁保护（66% 入二阶段、32% 入三阶段双射线）。

## Git / Worktree / 环境运行禁忌
- **不要**在同一个工作目录反复 `git checkout` 切分支导致多 Agent 相互踩踏；**改为**用 `npm run wt:new <branch>` 在 `../WEIPAI-worktrees/` 创建独立工作树并按四赛道分工（见 `docs/GIT_PARALLEL_WORKFLOW.md`）。
- **不要**让两个并行 worktree 同时修改共享契约红线文件（`src/types.ts`、`src/main.ts`、`package.json`）；**改为**先在 `main` 上做小提交定好接口，再在各活跃 worktree 运行 `npm run wt:sync <branch>`。
- **不要**在未通过 `npm test` 与 `npm run build` 或工作区存在未提交脏改动时执行合流；**改为**先自检通过并整理提交，再走 `npm run wt:land <branch>` / `npm run wt:merge <branch>`。
- **不要**在子 worktree 里用普通删除命令删 `node_modules` 或直接 `npm install`（会穿透 Windows Junction 影响主仓）；**改为**通过 `npm run wt:remove` / `npm run wt:land` 自动安全解绑，若确需独立装包先运行 `cmd /c rmdir node_modules`。
- **不要**在其它 IDE 窗口/终端仍占用子 worktree 目录句柄时直接运行带 `-Cleanup` 的 `npm run wt:land`（Windows 会在解绑 Junction 后因 `Permission denied` 中断删除）；**改为**多分支批量整合时先用 `npm run wt:merge` 完成全量线性合流，关闭占用句柄后再统一 `npm run wt:remove` / 清理目录。
- **不要**让多个并行 worktree 各自占用同一个 `docs/kb/specs/00N-*` 编号（合流时会导致 Spec 编号撞车与索引冲突）；**改为**派发并行任务前预分配唯一 Spec 编号，或在合流收尾阶段立即重排文件并同步更新 `INDEX.md` / `decisions.md`。
- **不要**在 Windows PowerShell 5.1 中使用 bash 风格的 `&&` / `||` 命令链；**改为**使用 `;` 配合 `$LASTEXITCODE` 检查，或直接调用 `package.json` 封装的 `npm run wt:*` 命令。
- **不要**未检查路径就盲跑 `scripts/process_assets.py`；**改为**先核对脚本顶部硬编码的 `BRAIN_DIR` 与源图文件名，确认源图存在后再执行。
