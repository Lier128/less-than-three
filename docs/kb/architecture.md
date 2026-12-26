# 当前架构与目录地图

> 只描述**当前已落地**的代码结构、运行链路与已验证命令，不含未实现设想。

## 顶层目录职责
- `src/`：全部游戏源码（TypeScript 严格模式，无重型游戏引擎依赖，Vite 打包至 `dist/`）。
- `public/assets/`：静态底图与切片精灵资产：
  - 12 张 `1280×720` 六大舞台双态底图（雪镇、松林、冰湖、古桥、**独立第 5 夜绝岭风雪前哨**、山顶天文台全彩 + 复古炭笔素描）。
  - `public/assets/sprites/*.png`：全套统一 16-bit 像素精灵，含 **6 张 3×2（`256×384`）三朝向行走循环精灵表**（`unit143_sheet.png`、`fire_eater_yeti_sheet.png`、`frost_priest_sheet.png`、`slime_sheet.png`、`split_snowball_sheet.png`、`wisp_sheet.png`）、原有俯视怪/旅人/篝火/终局精灵，以及 **v5.0 新增 2 个全新守门小 Boss（`abyssal_ice_eel` / `avalanche_warden`）+ 10 张生态怪精灵（含翻壳冰镜龟）**。
  - `public/assets/ui/card_{silver,gold,prismatic}_frame.png`（`360×540`）与 `public/assets/augments/*.png`（16 枚 `96×96` 透明像素图标）：Nano Banana 定制海克斯三阶卡框与全套天赋徽章。
- `scripts/`：工程与资产辅助脚本：
  - `scripts/worktree.ps1`：Windows PowerShell 5.1 多 Agent `git worktree` 并行开发助手（含 `node_modules` Junction 复用与安全解绑）。
  - `scripts/process_augment_assets.py`：海克斯卡框与 4×2 天赋图标表绿幕抠图、去溢色与等比居中切片器。
  - `scripts/process_v5_assets.py`：v5.0 连通洪泛绿幕抠图去溢色切片器与绝岭炭笔素描生成器。
  - `scripts/process_walk_sheets.py`：3×2 绿幕行走帧统一等比居中/脚底对齐切片器（产出 `public/assets/sprites/*_sheet.png`）。
  - `scripts/process_assets.py`：历史底图素描化与绿幕切片脚本。
- `docs/`：设计演进稿、v3.0 总案、视觉/管线规范、工作流指南及 `docs/assets/` 概念参考图。
- `docs/kb/`：跨会话持久化项目知识库（本目录）。
- 根目录配置：`index.html`（固定 `1280×720` 逻辑画布 + `#hud-root` 挂载点）、`vite.config.ts`（`base: './'`，端口 `5173`）、`tsconfig.json`、`package.json`。

## `src/` 模块划分与并行赛道映射
| 模块路径 | 职责说明 | 并行开发赛道 |
| --- | --- | --- |
| `src/main.ts` | 启动预加载、1280×720 鼠标坐标映射、键鼠输入监听与 `requestAnimationFrame` 主循环（`0.2s` 节流刷新时钟/成长 HUD） | **共享契约红线** |
| `src/types.ts` | 全部核心类型：`KeepsakeId`、`CompanionId`、`BoundKnot`、`Enemy`、`SpawnTelegraph`、`FlyingThread`、`PaintedLoopZone`、`GamePhase` 等 | **共享契约红线** |
| `src/data/roguelikeData.ts` | 8 件可拆模块信物（含机械警告/覆写日志与元素标签）与 8 位伙伴护符（含终局归还台词） | 赛道 A · 玩法数值 |
| `src/data/stages.ts` | 6 大多场景舞台定义（雪镇暖灯雪堆、松林灯柱灌木、冰湖轮转风带薄冰、古桥坠桥缺口摆锤齿轮、绝岭信标塔悬雪岩檐、天文台） | 赛道 A · 玩法数值 |
| `src/data/stageRosters.ts` | 6 大关卡独立生态刷怪池配置（按 `StageId` 隔离物种与同屏上限，告别大锅炖） | 赛道 A · 玩法数值 |
| `src/data/buildTree.ts` | 3 把纯红毛线开局武器（`WEAPON_FORMS`）、16 枚含三阶（银/金/棱彩）结构化文案的编织海克斯（`WEAVE_RELICS`）、4 组隐藏双元素共鸣、固定夜数节奏抽取与单卡重随器、动态共鸣预览器 | 赛道 A · 玩法数值 |
| `src/math/loopGeometry.ts` + `.test.ts` | 纯数学几何引擎：`segmentIntersectionExact`、`computePolygonMetrics`、`detectSelfLoop`、`detectSlideLoopClosure`（织步闭环判定）、`pointInPolygon`、`distToSegment`、`generateHeartPolygon` | 赛道 A · 玩法数值 |
| `src/game/gameWorld.ts` + `.test.ts` | 主状态机与物理编排器，调度 `loopResolver` / `weaponActions` / `stageHazards` / `enemyBehaviors` / `v5EnemyBehaviors` / `finaleDirector` / `playerSkills`，管理三武器、六关生态机关、海克斯三阶抽卡与防崩坏干花工坊 | 赛道 A · 玩法数值 |
| `src/game/loopResolver.ts` | 统一核心爆发结算器：加算增伤池 + 硬封顶双乘区（≤1.35× / ≤1.50×）× 武器触发系数（织环 `1.20×` / 红拳 `0.38~0.65×` / 飞梭 `0.48~0.95×`）、三阶海克斯缩放、地形限时护盾、Boss 地形反制高光与有限燃料篝火 | 赛道 A · 玩法数值 |
| `src/game/weaponActions.ts` | 三武器专属操作模块：织环【织步滑闪】闭环瞬斩/定向冲锋、绷弦红拳 `110°` 窄扇形蓄力重拳 + 保龄球撞柱、飞梭织针精准钉场与右键随时阶梯回抽（均支持三阶海克斯质变与全 6 关地形机关交互） | 赛道 A · 玩法数值 |
| `src/game/stageHazards.ts` + `stageEcology.test.ts` | v5.0 全 6 关双向地形机关引擎（`triggerTerrainAt` 统一兼容织环/绷弦/飞梭/冲锋、双向风带、撞柱震雪、坠桥绝杀、薄冰冰窟、摆锤扫荡、雪崩、白化暴雪与星辰透镜） | 赛道 A · 玩法数值 |
| `src/game/enemyBehaviors.ts` + `src/game/v5EnemyBehaviors.ts` | 全 19 类敌人与 4 大守门小 Boss（吞火霜兽 / 裂湖寒螭 / 裁缝蛛王 / 永冬雪崩巨像）AI、平滑转向步态、实体冰丝墙、织环软墙围牧与地形进阶招式 | 赛道 A · 玩法数值 |
| `src/game/playerSkills.ts` | 1~8 主动信物技、三武器适配的 `[E]` 闪电特技、回响双结延迟副震队列、发条伴星拦弹与飞梭针帧更新 | 赛道 A · 玩法数值 |
| `src/game/finaleDirector.ts` | 山顶三幕机器人交互式终局导演：P1 暴雪寒潮挡风 → P2 沉重缩线与长按 1.5s 卸载 `<3` 核心 + 2.2s 寂静 → P3 旅人归还感官 + 玩家亲手滑行织心 + `<3` 旋转解码 | 赛道 A · 玩法数值 |
| `src/render/assets.ts` | `preloadAllAssets()` 异步预加载双态底图与 Banana 精灵（含 v4 全部新场景与新怪/机器人/苏醒女孩槽位） | 赛道 B · 视觉渲染 |
| `src/render/stageAndVfxRenderer.ts` + `src/render/stageEcologyRenderer.ts` | 6 大舞台双态底图映射、动态轮转风带、雪镇暖灯雪堆、松林火索、冰窟、古桥缺口/齿轮/摆锤、绝岭信标/雪崩/白化暴雪、双犬绊索、天文台三镜聚焦光柱与小 Boss 血甲条 | 赛道 B · 视觉渲染 |
| `src/render/canvasRenderer.ts` | 11 层 Canvas 2D 合成渲染：双态底图、冰刀划痕、星夜挖光遮罩、`ctx.clip()` 全彩闭合区、首波实景引导、刷怪法阵、终局演出、跳字与心跳暗角 | 赛道 B · 视觉渲染 |
| `src/render/scarfRenderer.ts` | 16-bit 像素绘风手织红毛线围巾渲染器：亚像素平滑裁尾、Chaikin 曲线切片贴合无缝编织贴图（`scarf_tile`/`scarf_tail` 及暗夜烈焰版）、真 3D 螺旋金丝护盾与平滑弧长木雕吊牌 | 赛道 B · 视觉渲染 |
| `src/render/topDownSprites.ts` | 统一 16-bit 像素精灵与动作渲染器：3×2 三朝向行走帧切片驱动（主角/吞火兽/歌者/史莱姆/雪团/雪灵）、纯俯视怪 360° 实转向（重犀/蛛王/剪刀蟹/投射灵）、像素篝火、冰晶旅人与暖木胶囊标签 | 赛道 B · 视觉渲染 |
| `src/render/pixelIcons.ts` | 24+ 枚 `12×12` 像素矩阵图标生成器（含 `heart` / `heart_empty`、`knot_seal` 红线同心结、`gear` 黄铜齿轮、`shield_ice` 冰甲盾、`flower` 专属干花、8 信物与 8 伙伴） | 赛道 B · 视觉渲染 |
| `src/ui/hud.ts` + `src/ui/hudModals.ts` + `src/styles/{stardew,modals}.css` | 统一「冬日木刻 × 暖羊皮纸 × 黄铜发条」DOM 叠层：标题页 3 武器选择卡、左上像素心灯/干花/武器槽/织绒护盾与可悬停海克斯微缩徽章栏、两幕式破晓整备（第 1 幕全屏三阶海克斯大卡+单卡重随 → 第 2 幕篝火「赠出信物 / 干花补给与天赋淬炼升阶」双页签）、底部黄铜打字纸带与红线同心结物品栏 | 赛道 C · UI/HUD |
| `src/audio/soundEngine.ts` | 纯 WebAudio 合成器（带频控护栏）：五声八音盒多声部循环、拆八音盒水底闷响与 `1-4-3` 低频心跳、伙伴多音色合奏、终局冻短碎冰与逆序逐件归还升调钟鸣 | 赛道 D · 音频手感 |

## 核心运行流与状态机
1. **启动**：`main.ts` 调用 `preloadAllAssets()` → 初始化 `GameWorld`、`CanvasRenderer`、`HudController` → 启动 `requestAnimationFrame`。
2. **输入与模拟**：鼠标/WASD 控制滑行方向，左键/`Space` 冲刺，右键/`Shift` 怀表慢放（`0.45×`），`E` 键白羽钢笔闪电封口。`GameWorld.update()` 依次处理顿帧（`hitstopTimer`）→ 冰刀位移与线轴采样 → `detectSelfLoop()` → `resolveClosedLoop()` → 魂线/刷怪预警/自动炮台/怪群碰线/弹幕与热区/波次推进。
3. **阶段流转**：`title` → `playing`（第 1..N 波）⇄ `draft`（篝火拆件觉醒/升星/回血）→ `finale_p1`（山顶护她）→ `finale_p2_knot`（短线绕她封死结化冰雕）→ `finale_p3_heart`（全屏 `<3` 破晓）→ `victory`（心数归零则进 `gameover`，终局失败可从检查点重打）。
4. **双层输出**：Canvas 每帧重绘舞台与特效；DOM HUD 采用事件驱动 `onHudDirty` 全量渲染 + `0.2s` 轻量 `tickClockOnly()` 局部刷新数值；音频通过 `syncAudioSense()` 实时联动 `[3] 发条八音盒` 状态与伙伴数量。

## 常用已验证命令（均于本仓库实测通过）
- 单元测试：`npm test`（`vitest run`，`loopGeometry.test.ts` 4/4 + `gameWorld.test.ts` 17/17 + `stageEcology.test.ts` 7/7，合计 28/28 通过）
- 类型检查与生产构建：`npm run build`（`tsc && vite build`，产出 `dist/`）
- 本地开发预览：`npm run dev`（`vite --port 5173`，多 worktree 可用 `npx vite --port 5174`）
- Worktree 管理：`npm run wt:list` / `npm run wt:new <branch>` / `npm run wt:sync <branch>` / `npm run wt:land <branch>` / `npm run wt:checkpoint <label>`
