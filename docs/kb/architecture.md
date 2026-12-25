# 当前架构与目录地图

> 只描述**当前已落地**的代码结构、运行链路与已验证命令，不含未实现设想。

## 顶层目录职责
- `src/`：全部游戏源码（TypeScript 严格模式，无重型游戏引擎依赖，Vite 打包至 `dist/`）。
- `public/assets/`：静态底图与切片精灵资产：
  - 4 张 `1280×720` 双态舞台底图：`arena_village_color.jpg` / `arena_village_sketch.jpg`、`arena_finale_color.jpg` / `arena_finale_sketch.jpg`。
  - `public/assets/sprites/*.png`：8 张绿幕抠图透明 PNG；当前渲染中 `sleeping_girl.png` 与 `boss_colossus.png` 仍在终局使用，常规角色/怪/篝火已切换为程序化俯视绘制。
- `scripts/`：工程与资产辅助脚本：
  - `scripts/worktree.ps1`：Windows PowerShell 5.1 多 Agent `git worktree` 并行开发助手（含 `node_modules` Junction 复用与安全解绑）。
  - `scripts/process_assets.py`：Pillow 底图素描化 + 绿幕抠图去溢色脚本（注意顶部源图路径硬编码）。
- `docs/`：设计演进稿、v3.0 总案、视觉/管线规范、工作流指南及 `docs/assets/` 概念参考图。
- `docs/kb/`：跨会话持久化项目知识库（本目录）。
- 根目录配置：`index.html`（固定 `1280×720` 逻辑画布 + `#hud-root` 挂载点）、`vite.config.ts`（`base: './'`，端口 `5173`）、`tsconfig.json`、`package.json`。

## `src/` 模块划分与并行赛道映射
| 模块路径 | 职责说明 | 并行开发赛道 |
| --- | --- | --- |
| `src/main.ts` | 启动预加载、1280×720 鼠标坐标映射、键鼠输入监听与 `requestAnimationFrame` 主循环（`0.2s` 节流刷新时钟/成长 HUD） | **共享契约红线** |
| `src/types.ts` | 全部核心类型：`KeepsakeId`、`CompanionId`、`BoundKnot`、`Enemy`、`SpawnTelegraph`、`FlyingThread`、`PaintedLoopZone`、`GamePhase` 等 | **共享契约红线** |
| `src/data/roguelikeData.ts` | 8 件可拆原装信物（`KEEPSAKES`）与 8 位伙伴护符（`COMPANIONS`）静态词条与索引表 | 赛道 A · 玩法数值 |
| `src/math/loopGeometry.ts` + `.test.ts` | 纯数学几何引擎：`segmentIntersectionExact`、`computePolygonMetrics`、`detectSelfLoop`（含水晶镜磁吸）、`pointInPolygon`、`distToSegment`、`generateHeartPolygon` | 赛道 A · 玩法数值 |
| `src/game/gameWorld.ts` | 主状态机与每帧物理模拟：冰刀转向、拖尾长度裁剪、魂线飞入成长、刷怪预警、怪群 AI/碰线博弈、篝火与波次推进、终局三阶段控制 | 赛道 A · 玩法数值 |
| `src/game/loopResolver.ts` | 闭合环结算器：破冰救人即刻入队、借篝火 `×1.5` 共振、1▸5 号护符依次连乘、杀怪魂线掉落、星弹/十字星轨发射与跳字触发 | 赛道 A · 玩法数值 |
| `src/render/assets.ts` | `preloadAllAssets()` 异步预加载 `public/assets/` 图像至全局 `sprites` 对象 | 赛道 B · 视觉渲染 |
| `src/render/canvasRenderer.ts` | 11 层 Canvas 2D 合成渲染：双态底图、冰刀划痕、星夜挖光遮罩、`ctx.clip()` 全彩闭合区、首波实景引导、刷怪法阵、终局演出、红线与木雕吊牌、跳字与心跳暗角 | 赛道 B · 视觉渲染 |
| `src/render/topDownSprites.ts` | 3/4 俯视程序化精灵与 `getPlayerSpoolAnchor()`：背负旋转线轴的主角、史莱姆、双钳剪刀蟹、六芒冰灵、冰封伙伴晶柱、石砌篝火 | 赛道 B · 视觉渲染 |
| `src/render/pixelIcons.ts` | 18 个 `12×12` 像素矩阵图标生成器（Canvas/DataURL 双缓存），供 Canvas 与 DOM 共用 | 赛道 B · 视觉渲染 |
| `src/ui/hud.ts` + `src/styles/stardew.css` | 星露谷蜜糖橡木风 DOM 叠层：左上角状态与 5 槽立体护符牌（支持换序/`Shift` 换信物）、右上角波次时钟、底部 1~8 信物栏（悬停实时预览感官缺失）、标题/篝火整备/终局/结算弹窗 | 赛道 C · UI/HUD |
| `src/audio/soundEngine.ts` | 纯 WebAudio 合成器：五声八音盒多声部循环、拆八音盒时 `BiquadFilter`（310Hz）水底闷响、擦线/冲刺/连乘升调叮咚/断线/救人音效 | 赛道 D · 音频手感 |

## 核心运行流与状态机
1. **启动**：`main.ts` 调用 `preloadAllAssets()` → 初始化 `GameWorld`、`CanvasRenderer`、`HudController` → 启动 `requestAnimationFrame`。
2. **输入与模拟**：鼠标/WASD 控制滑行方向，左键/`Space` 冲刺，右键/`Shift` 怀表慢放（`0.45×`），`E` 键白羽钢笔闪电封口。`GameWorld.update()` 依次处理顿帧（`hitstopTimer`）→ 冰刀位移与线轴采样 → `detectSelfLoop()` → `resolveClosedLoop()` → 魂线/刷怪预警/自动炮台/怪群碰线/弹幕与热区/波次推进。
3. **阶段流转**：`title` → `playing`（第 1..N 波）⇄ `draft`（篝火拆件觉醒/升星/回血）→ `finale_p1`（山顶护她）→ `finale_p2_knot`（短线绕她封死结化冰雕）→ `finale_p3_heart`（全屏 `<3` 破晓）→ `victory`（心数归零则进 `gameover`，终局失败可从检查点重打）。
4. **双层输出**：Canvas 每帧重绘舞台与特效；DOM HUD 采用事件驱动 `onHudDirty` 全量渲染 + `0.2s` 轻量 `tickClockOnly()` 局部刷新数值；音频通过 `syncAudioSense()` 实时联动 `[3] 发条八音盒` 状态与伙伴数量。

## 常用已验证命令（均于本仓库实测通过）
- 单元测试：`npm test`（`vitest run`，当前 `src/math/loopGeometry.test.ts` 3/3 通过）
- 类型检查与生产构建：`npm run build`（`tsc && vite build`，产出 `dist/`）
- 本地开发预览：`npm run dev`（`vite --port 5173`，多 worktree 可用 `npx vite --port 5174`）
- Worktree 管理：`npm run wt:list` / `npm run wt:new <branch>` / `npm run wt:sync <branch>` / `npm run wt:land <branch>` / `npm run wt:checkpoint <label>`
