# 项目规则与负向约束（Rules）

> 只收录**具体、可判定**的“不要做什么”与硬边界；每条写明明确替代方案或原因。

## 玩法 / 架构 / 渲染禁忌
- **不要**把 `docs/` 中历史旧版文档（v1.0 `320×180` 终端风、v2.0 `7×7` 战棋案 `GDD_FINAL_Less_Than_Three.md` / `GAMEPLAY_RULES_FINAL_V2.md`）或 `GDD_V3` 里未实现的构想（如 8 字双环暴击、老邮差头尾瞬移）当作当前代码现状；**改为**以 `src/` 实际源码与 `docs/kb/specs/` 为准。
- **不要**在 Canvas 护符或 DOM HUD 中使用系统默认 Emoji；**改为**调用 `src/render/pixelIcons.ts` 的 `getPixelIconCanvas()` / `getPixelIconUrl()` 渲染统一 `12×12` 16-bit 像素图标。
- **不要**把主角、常规怪物、冰封居民或篝火退回无动作的静态单帧平移贴纸或粗糙矢量圆，也不要对左右对称的纯俯视朝下怪（如 `frost_rhino` / `tailor_spider`）仅做 `scale(-1, 1)` 水平翻转，且不要让红毛线直接从主角身体中心拉出；**改为**通过 `src/render/topDownSprites.ts` 驱动 3×2 多朝向行走帧精灵表（正面/侧面/背面 × 2 帧）或 `facingAngle` 360° 平滑实转向 + 步态雪尘，并始终以 `getPlayerSpoolAnchor()` 作为背部毛线轴出线锚点。
- **不要**在冬日蜜糖橡木手绘世界观中混入赛博蓝黑 CMD 终端框、压在屋顶上的大块黑虚线空占位框、Canvas 硬直角黑底荧光条或系统文字心形 `♥♡`；**改为**统一使用暖羊皮纸/黄铜发条打字纸带、黄铜红线小扣点、圆角暖木胶囊标签 `drawWoodPillTag()` 及 `pixelIcons.ts` 像素心（`heart` / `heart_empty`）。
- **不要**将 `driedFlowers` 干花图标复用于底部已赠出信物空槽，也不要让干花只累加不扣除，更不要让常规精英 100% 无上限掉花或允许在篝火以平价无限加抽天赋/无限制购买补给（顺风局会买空全游戏并抹平构筑差异）；**改为**已赠槽使用专属红线同心结 `knot_seal`，干花通过破晓保底 `+1` + 每夜至多 1 只「衔花精英（`carriesFlower`）」`+1` + 小 Boss `+2` + 高温救人 `+1` 严格控量，消费聚焦于海克斯单卡重随（`1` 朵/卡，每卡限 1 次）与篝火每夜限购 1 项补给（回血 `2` / 天赋淬炼升阶 `3→5` / 扩容 `4→6`）。
- **不要**把小 Boss 顶部血条放在 `y < 88`（会与左上同行护符牌横向碰撞）或在 `draft` 阶段继续绘制 Canvas 首波新手引导条，也不要用 `transition: width` 做进度条动画；**改为**将 Boss 血条置于 `y = 94`、引导条仅限 `phase === 'playing'`、进度条统一用 `transform: scaleX(...)` GPU 合成动画。
- **不要**在 `src/math/loopGeometry.ts` 中调用遗留的 `segmentsIntersect()`；**改为**调用已修复的 `segmentIntersectionExact()`，并保留 `detectSelfLoop()` 的最小周长/面积防抖阈值避免原地抖动误成圈。
- **不要**让常规怪物无预警贴脸刷新；**改为**经 `GameWorld.queueEnemySpawn()` 生成 `1.25s` 破冰预警圈（`SpawnTelegraph`，尽量距玩家 `> 135px`）倒计时结束后再调用 `materializeEnemy()`。
- **不要**用简单向鼠标位置线性插值替代角速度转向（会导致主角绕鼠标无限打转）；**改为**保留 `GameWorld.updatePlayerSkating()` 的角速度追踪 + 近光标/急弯减速压弯机制。
- **不要**让拆件后的黑夜/黑白滤镜遮蔽关键必见提示；**改为**保证终局第 2 阶段纯白星霜引导环、画师彩墨标记及圈内 `ctx.clip()` 全彩区域在任何感官缺失状态下清晰可见。
- **不要**在战斗进行阶段（`playing` / `finale_p1`）允许点击左上角护符牌调序；**改为**仅在非战斗整备阶段（如 `draft`）允许护符换位或按住 `Shift` 互换镶嵌信物。
- **不要**在 `GameWorld.update(rawDt)` 的非战斗阶段早退 `return` 之后才衰减 `shakeMag`，也不要在 `gameover` 态继续施加画布随机抖动偏移；**改为**在 `update()` 最顶部无条件衰减 `shakeMag` 并在进入 `gameover` / `victory` / `draft` 时将 `shakeMag` 归零。
- **不要**用 `ctx.setLineDash` 虚线或高频相位抖动正弦线渲染红毛线围巾；**改为**通过 `src/render/scarfRenderer.ts`（`ScarfRenderer`）沿 Chaikin 平滑曲线切片贴合 `public/assets/sprites/scarf_tile.png` / `scarf_tail.png`（及暗夜烈焰版 `scarf_tile_fire.png` / `scarf_tail_fire.png`），并以 `totalFeedDist - sFromHead` 锚定纹理坐标防止静止蠕动或裁尾频闪，全程不使用 `ctx.shadowBlur`。
- **不要**让 `particles`、`projectiles`、`paintedZones`、`skateTracks` 无上限增长，也不要在弹幕循环内大量使用 `ctx.shadowBlur` 或在主画布直接调用 `destination-out`；**改为**使用 `CAPS` 硬上限、独立离屏 `nightCanvas` 与双层半透明晕光，防止浏览器 GPU 崩溃闪退。
- **不要**让篝火固定在死坐标、无限次触发或发射全图追踪秒杀火球（会架空画圈核心玩法）；**改为**随机安全坐标生成、每堆上限 `3` 次燃料（燃尽后 `8.5s` 异地重燃），圈住/重击火堆仅局部引燃灼烧破冰甲并给邻近旅人回温（吞火霜兽连火包圈触发反烹破甲）。
- **不要**把新怪物做成纯加血换皮，或让单次溢出伤害无脑一圈秒杀重坦/小 Boss；**改为**通过 `armorShells` 多段冰甲门控 + 元素跨流派反应（灼烧融甲、超导碎甲、热胀融裂、画布连爆）保持中后期战斗策略张力。
- **不要**让近战/高频/自律形态自动出拳、靠空地跑图白嫖 360° 无敌炸屏，或让近战默认破甲/单次系数高于织环绕圈，也不要无上限堆叠独立伤害乘区；**改为**严格执行「加算增伤池（上限 `3.2×`）× 操作奖赏（≤`1.35×`）× 元素反应（≤`1.50×`）× 武器触发系数（织环 `1.20×` 默认 `2` 破甲 / 绷弦蓄力窄扇形 `0.38~0.65×` 默认 `1` 破甲 / 飞梭按针 `0.48~0.95×`）」，近战高爆必须承受按住左键蓄力减速破绽并通过撞柱/撞墙/保龄球撞怪兑现。
- **不要**在需要鼠标点击自由瞄准的武器形态（如 `shuttle_needle`）下开启鼠标牵引移动，也不要强制射光全部织针才允许收回或把“长按收回”与 `mousedown` 立即发射绑在同键上；**改为**战斗阶段使用纯 WASD 滑行 + 鼠标 360° 独立瞄准 + 右键随时一键秒收。
- **不要**在绕空柱/空圈（`0` 敌人）时发放地形互动护盾，也不要让护盾永久驻留或叠加多层；**改为**仅在绕柱/顺风带/借篝火命中 `>=1` 敌人且冷却就绪（`6.0s`）时发放上限 `1` 层、持续 `4.5s` 的限时【织绒护盾】。
- **不要**让多关卡共享同一张“全明星大锅炖”刷怪表，也不要让地形机关只单向惩罚玩家或只兼容红毛线；**改为**按 `StageId` 在 `src/data/stageRosters.ts` 隔离生态物种，并通过 `stageHazards.ts` + `LoopWorldContext.triggerTerrain` 让织环、绷弦、飞梭与冲锋均可双向反利用地形机关。
- **不要**对带有冰青色或铜绿锈迹的新精灵用全图绿值阈值暴力抠图（会误抠内部高光与铜锈）；**改为**像 `scripts/process_v5_assets.py` 一样先从四边做连通洪泛清除 `#00FF00` 外围绿幕，仅对紧邻透明边缘的像素执行 Despill。
- **不要**用 `left: 50%; transform: translateX(-50%)` 无宽约束包裹底部多元素 Flex 快捷栏，也不要在底部摆放常驻巨型操作提示牌或让物品栏侵入冰场围栏内（`y < 660`）；**改为** `.hud-bottom-bar` 全宽 `left: 0; right: 0; bottom: 4px` 居中极薄 `.hotbar-dock`（`48px` 高、严格退居围栏外），操作提示仅在首波引导轻显、冲刺状态仅由左上角 `#dash-live-pill` 按需显示。
- **不要**在 `SoundEngine.unlock()` 中未经 `typeof window === 'undefined'` 保护直接访问 `window.AudioContext`；**改为**先判定浏览器环境再初始化，确保无头 `vitest` 单测调用 `GameWorld.startNewRun()` 零报错。

## Git / Worktree / 环境运行禁忌
- **不要**在同一个工作目录反复 `git checkout` 切分支导致多 Agent 相互踩踏；**改为**用 `npm run wt:new <branch>` 在 `../WEIPAI-worktrees/` 创建独立工作树并按四赛道分工（见 `docs/GIT_PARALLEL_WORKFLOW.md`）。
- **不要**让两个并行 worktree 同时修改共享契约红线文件（`src/types.ts`、`src/main.ts`、`package.json`）；**改为**先在 `main` 上做小提交定好接口，再在各活跃 worktree 运行 `npm run wt:sync <branch>`。
- **不要**在未通过 `npm test` 与 `npm run build` 或工作区存在未提交脏改动时执行合流；**改为**先自检通过并整理提交，再走 `npm run wt:land <branch>` / `npm run wt:merge <branch>`。
- **不要**在子 worktree 里用普通删除命令删 `node_modules` 或直接 `npm install`（会穿透 Windows Junction 影响主仓）；**改为**通过 `npm run wt:remove` / `npm run wt:land` 自动安全解绑，若确需独立装包先运行 `cmd /c rmdir node_modules`。
- **不要**在其它 IDE 窗口/终端仍占用子 worktree 目录句柄时直接运行带 `-Cleanup` 的 `npm run wt:land`（Windows 会在解绑 Junction 后因 `Permission denied` 中断删除）；**改为**多分支批量整合时先用 `npm run wt:merge` 完成全量线性合流，关闭占用句柄后再统一 `npm run wt:remove` / 清理目录。
- **不要**让多个并行 worktree 各自占用同一个 `docs/kb/specs/00N-*` 编号（合流时会导致 Spec 编号撞车与索引冲突）；**改为**派发并行任务前预分配唯一 Spec 编号，或在合流收尾阶段立即重排文件并同步更新 `INDEX.md` / `decisions.md`。
- **不要**在 Windows PowerShell 5.1 中使用 bash 风格的 `&&` / `||` 命令链；**改为**使用 `;` 配合 `$LASTEXITCODE` 检查，或直接调用 `package.json` 封装的 `npm run wt:*` 命令。
- **不要**未检查路径就盲跑 `scripts/process_assets.py`；**改为**先核对脚本顶部硬编码的 `BRAIN_DIR` 与源图文件名，确认源图存在后再执行。
