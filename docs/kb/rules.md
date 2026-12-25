# 项目规则与负向约束（Rules）

> 只收录**具体、可判定**的“不要做什么”与硬边界；每条写明明确替代方案或原因。

## 玩法 / 架构 / 渲染禁忌
- **不要**把 `docs/` 中历史旧版文档（v1.0 `320×180` 终端风、v2.0 `7×7` 战棋案 `GDD_FINAL_Less_Than_Three.md` / `GAMEPLAY_RULES_FINAL_V2.md`）或 `GDD_V3` 里未实现的构想（如 8 字双环暴击、老邮差头尾瞬移）当作当前代码现状；**改为**以 `src/` 实际源码与 `docs/kb/specs/` 为准。
- **不要**在 Canvas 护符或 DOM HUD 中使用系统默认 Emoji；**改为**调用 `src/render/pixelIcons.ts` 的 `getPixelIconCanvas()` / `getPixelIconUrl()` 渲染统一 `12×12` 16-bit 像素图标。
- **不要**把主角、常规怪物、冰封居民或篝火退回侧视静态 PNG 贴纸，也不要让红毛线直接从主角身体中心拉出；**改为**通过 `src/render/topDownSprites.ts` 进行 3/4 俯视绘制，并始终以 `getPlayerSpoolAnchor()` 作为背部毛线轴出线锚点。
- **不要**在 `src/math/loopGeometry.ts` 中调用遗留的 `segmentsIntersect()`；**改为**调用已修复的 `segmentIntersectionExact()`，并保留 `detectSelfLoop()` 的最小周长/面积防抖阈值避免原地抖动误成圈。
- **不要**让常规怪物无预警贴脸刷新；**改为**经 `GameWorld.queueEnemySpawn()` 生成 `1.25s` 破冰预警圈（`SpawnTelegraph`，尽量距玩家 `> 135px`）倒计时结束后再调用 `materializeEnemy()`。
- **不要**用简单向鼠标位置线性插值替代角速度转向（会导致主角绕鼠标无限打转）；**改为**保留 `GameWorld.updatePlayerSkating()` 的角速度追踪 + 近光标/急弯减速压弯机制。
- **不要**让拆件后的黑夜/黑白滤镜遮蔽关键必见提示；**改为**保证终局第 2 阶段纯白星霜引导环、画师彩墨标记及圈内 `ctx.clip()` 全彩区域在任何感官缺失状态下清晰可见。
- **不要**在战斗进行阶段（`playing` / `finale_p1`）允许点击左上角护符牌调序；**改为**仅在非战斗整备阶段（如 `draft`）允许护符换位或按住 `Shift` 互换镶嵌信物。
- **不要**在 `GameWorld.update(rawDt)` 的非战斗阶段早退 `return` 之后才衰减 `shakeMag`，也不要在 `gameover` 态继续施加画布随机抖动偏移；**改为**在 `update()` 最顶部无条件衰减 `shakeMag` 并在进入 `gameover` / `victory` / `draft` 时将 `shakeMag` 归零。
- **不要**用 `ctx.setLineDash` 虚线渲染红毛线围巾；**改为**在 `CanvasRenderer.drawBraidedWoolScarfAndPlaques()` 中沿法线计算双股正弦交织麻花毛线股（Strand A/B）与末端三股毛线流苏尾穗。
- **不要**让 `particles`、`projectiles`、`paintedZones`、`skateTracks` 无上限增长，也不要在弹幕循环内大量使用 `ctx.shadowBlur` 或在主画布直接调用 `destination-out`；**改为**使用 `CAPS` 硬上限、独立离屏 `nightCanvas` 与双层半透明晕光，防止浏览器 GPU 崩溃闪退。
- **不要**让篝火被红毛线圈住时无冷却无限连触发，也不要把「长按蓄力无敌冲锋」做成开局白送技能；**改为**篝火触发后熄灭冒烟 `5.5s` 冷却复燃，蓄力无敌冲锋仅通过【迷路老邮差】或篝火流派天赋解锁。

## Git / Worktree / 环境运行禁忌
- **不要**在同一个工作目录反复 `git checkout` 切分支导致多 Agent 相互踩踏；**改为**用 `npm run wt:new <branch>` 在 `../WEIPAI-worktrees/` 创建独立工作树并按四赛道分工（见 `docs/GIT_PARALLEL_WORKFLOW.md`）。
- **不要**让两个并行 worktree 同时修改共享契约红线文件（`src/types.ts`、`src/main.ts`、`package.json`）；**改为**先在 `main` 上做小提交定好接口，再在各活跃 worktree 运行 `npm run wt:sync <branch>`。
- **不要**在未通过 `npm test` 与 `npm run build` 或工作区存在未提交脏改动时执行合流；**改为**先自检通过并整理提交，再走 `npm run wt:land <branch>` / `npm run wt:merge <branch>`。
- **不要**在子 worktree 里用普通删除命令删 `node_modules` 或直接 `npm install`（会穿透 Windows Junction 影响主仓）；**改为**通过 `npm run wt:remove` / `npm run wt:land` 自动安全解绑，若确需独立装包先运行 `cmd /c rmdir node_modules`。
- **不要**在 Windows PowerShell 5.1 中使用 bash 风格的 `&&` / `||` 命令链；**改为**使用 `;` 配合 `$LASTEXITCODE` 检查，或直接调用 `package.json` 封装的 `npm run wt:*` 命令。
- **不要**未检查路径就盲跑 `scripts/process_assets.py`；**改为**先核对脚本顶部硬编码的 `BRAIN_DIR` 与源图文件名，确认源图存在后再执行。
