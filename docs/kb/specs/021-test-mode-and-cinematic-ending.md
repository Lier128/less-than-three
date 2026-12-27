# Spec 021 · v6.2 测试模式（自由选关 + 无敌开关）与电影级全屏标题落幕演出

- **状态**：`Verified`
- **日期**：`2026-12-27`
- **目标版本**：`v6.2`
- **关联文件**：
  - `src/types.ts`
  - `src/game/gameWorld.ts`
  - `src/game/finaleDirector.ts`
  - `src/render/canvasRenderer.ts`
  - `src/render/stageAndVfxRenderer.ts`
  - `src/ui/titleScreen.ts`
  - `src/ui/hud.ts`
  - `src/ui/hudModals.ts`
  - `src/styles/titleScreen.css`
  - `src/styles/modals.css`
  - `src/styles/stardew.css`
  - `src/main.ts`
  - `src/ui/titleScreen.test.ts`
  - `src/game/gameWorld.test.ts`

---

## 1. 背景与目标
针对试玩评测与终局演出的两项明确需求：
1. **增加「测试模式」（Test Mode）**：让测试人员、评委或相关人员可直接自主选择目标关卡（覆盖全部 6 大舞台：第 1 夜雪镇广场 → 第 5 夜绝岭前哨 → 终夜山顶星穹天文台 Boss 战），并自由选择是否开启「无敌模式」（免疫一切伤害与失温致死），同时在测试模式局内也支持随时切换无敌与实时跳关。
2. **重塑最后 Boss 被击败后的终局落幕演出**：彻底告别原先 `phase === 'victory'` 时直接弹出一张居中小卡片（`.banana-victory-modal`）就结束的生硬观感；改为全屏沉浸式电影落幕——**隐藏全部战斗 HUD，让游戏主标题（`Less Than Three <3` 像素徽标 + `小 于 三`）在破晓星穹与春花漂浮的全屏幕布上宏大浮现 → 缓缓逐渐消失 → 再温柔呈现「THE END · 游戏结束」的静谧全屏谢幕说明与重启/回主菜单轻按钮**。

---

## 2. 核心设计契约

### 2.1 测试模式核心逻辑（`src/types.ts` + `src/game/gameWorld.ts`）
1. **状态与配置类型**：
   - `TestRunConfig`: `{ stageId: StageId; godMode: boolean; weapon?: WeaponFormId }`
   - `GameWorld` 新增字段：`testMode: boolean`、`godMode: boolean`、`testStartStage: StageId`。
   - 常规入口 `startNewRun()` 必须显式重置 `testMode = false`、`godMode = false`，保证普通玩家局零污染。
2. **全 6 关精准映射（`TEST_STAGE_OPTIONS`）**：
   - `village`（波次 1）、`pine_forest`（波次 2）、`frozen_lake`（波次 3）、`clocktower_bridge`（波次 4）、`blizzard_ridge`（波次 5）、`observatory`（波次 6，山顶终局 Boss）。
3. **合理阶梯试玩配装（`startTestRun(config)`）**：
   - 按目标波次发放与该阶段匹配的起点干花、红线织法与同行旅人（保持全部 8 件感官开启，绝不让测试员一进山顶就陷入黑夜盲打或白板刮痧）：
     - Wave 1：纯净起步（1 干花）；
     - Wave 2–3：1 枚推荐织法（白银）+ 1 位同行旅人（小女孩）+ 2 干花；
     - Wave 4–5：2 枚织法（白银 + 鎏金）+ 2 位同行旅人（小女孩、画师）+ 3 干花；
     - Wave 6（山顶终局）：3 枚织法（白银 + 鎏金 + 棱彩）+ 3 位同行旅人（小女孩、画师、柴犬）+ 4 干花（让破晓春绽与山顶助威完整呈现）。
4. **全覆盖无敌模式（`godMode`）**：
   - `damagePlayerHeart()` 顶部优先判定 `if (this.godMode)`：不扣心灯、不消耗【织绒护盾】、不触发 `gameover`，仅给予 `0.35s` 短无敌防刷屏窗口与轻柔金色星环 + `✦ 无敌免疫` 飘字。
   - 提供 `setGodMode(enabled)`、`toggleGodMode()`、`jumpToStageInTest(stageId)`，以及山顶 P1 便捷验收方法 `defeatFinaleBossInTest()`（仅 `testMode && phase === 'finale_p1'` 生效，一键击碎圣像直入终局 P2/P3/落幕链路）。
5. **标题页测试模式配置台 + 局内悬浮测试条**：
   - 标题主页新增菜单项 **`测试模式 · 选关 / 无敌`**，打开右侧胡桃木羊皮抽屉 `view === 'test'`（不遮挡左侧 `UNIT-143` 主视觉）：
     - 2×3 清晰关卡选择卡片（全 6 关名称、夜数、守关 Boss 与难度星级）；
     - 显眼「无敌模式」开关按钮（`已开启 · 免疫伤害` / `已关闭 · 正常受击`）；
     - 紧凑三武器切换栏（织环 / 绷弦 / 飞梭）；
     - 支持 `1-6` 选关、`G` 开关无敌、`Enter` 立刻出发、`Esc` 返回主画面。
   - 局内底部左下角（`bottom: 10px; left: 12px`）在 `testMode === true` 且处于战斗/终局 P1 阶段时显示极薄橡木黄铜测试工具条：支持随时一键切换无敌、下拉选择直接跳至任意关卡、在终局 P1 一键击破圣像验收落幕、以及一键返回标题页。

### 2.2 电影级全屏标题浮现 → 渐隐 → 游戏结束落幕（`finaleDirector.ts` + `gameWorld.ts` + `canvasRenderer.ts` + `hud.ts` + `hudModals.ts`）
1. **状态机契约（`VictoryCurtainStage`）**：
   - 新增 `VictoryCurtainStage = 'title_in' | 'title_out' | 'ended'`；
   - `GameWorld` 新增 `victoryCurtainTimer: number`、`victoryCurtainStage: VictoryCurtainStage`；
   - 新增统一进入通关方法 `enterVictoryCurtain()`（由 `finaleDirector.ts` 两处切入 `victory` 时统一调用）：归零 `shakeMag`，设置 `phase = 'victory'`、`victoryCurtainTimer = 0`、`victoryCurtainStage = 'title_in'`，并触发 `sound.playMotif143('dawn')` 与 `onHudDirty?.()`。
   - 时间轴推进（在 `GameWorld.update()` 中 `phase === 'victory'` 时每帧推进 `victoryCurtainTimer` 与粒子特效）：
     - `0.0s ≤ t < 3.4s`：`title_in`（全屏破晓星穹暗幕柔和加深，超大像素游戏主标题 `Less Than Three <3` + `小 于 三` 居中优雅浮现并呼吸停留）；
     - `3.4s ≤ t < 5.8s`：`title_out`（游戏标题在全屏缓缓淡出并轻微上浮消散，留出约 0.4s 静谧星空余韵）；
     - `t ≥ 5.8s`：`ended`（标题完全消失后，在纯净全屏星穹上温柔渐显 `— THE END —`、`游 戏 结 束`、收尾诗句、无框极简旅途铭文与 `再织一程雪夜` / `返回主画面` 轻按钮）。
   - 快进保护：`skipVictoryCurtainToEnd()` 允许玩家在 `t >= 1.2s` 时点击画面或按空格平滑快进到 `ended` 终幕（防止二周目被迫等待）。
2. **纯净全屏无卡片视觉契约**：
   - 当 `world.phase === 'victory'` 时，`HudController` **隐藏全部战斗 HUD**（左上状态牌、护符挂架、右上月晷、打字纸带、测试条），彻底移除旧版 `.banana-victory-modal` 木框结算卡片！
   - `CanvasRenderer` 在 `phase === 'victory'` 时继续绘制山顶破晓春花与相拥的两人作为背景画卷，并叠加随 `victoryCurtainTimer` 平滑变深的深靛暖金星穹幕布与持续飘舞的破晓暖金星尘/花瓣，全程零 `ctx.filter`、零 `backdrop-filter: blur`。
   - `HudController.tickClockOnly()` 仅原地切换 `.victory-curtain-screen` 的阶段 class（`stage-title_in` / `stage-title_out` / `stage-ended`），**零 DOM 重建闪屏**，确保 CSS 淡入淡出过渡 60fps 丝滑连贯。
   - `gameover`（战败）保留原有战败重试弹窗卡片（支持“回到山顶重守”等便捷重试）。

---

## 3. 可验证验收标准（TDD + 视觉巡检）
- [x] `vitest` 单测覆盖：
  1. `titleScreen.test.ts`：标题页展示「测试模式」菜单项，进入 `test` 视图可呈现全 6 关与无敌开关，支持 `1-6` 选关、`G` 切换无敌、`Enter` 直接进入选定关卡、`Esc` 返回主页。
  2. `gameWorld.test.ts`：
     - `startTestRun` 可精准进入任意关卡（含第 1~5 夜与山顶终局 `observatory`），高关卡具备合理起始构筑且保持感官清晰；
     - 开启 `godMode` 时，遭受普通攻击、Boss 招式或山顶寒潮反噬均不扣心灯、不消耗织绒护盾、不触发 `gameover`；关闭 `godMode` 或启动常规 `startNewRun` 时恢复正常受击；
     - 局内 `toggleGodMode()`、`jumpToStageInTest()` 与 `defeatFinaleBossInTest()` 正确生效；
     - 终局进入 `victory` 后严格经历 `title_in` → `title_out` → `ended` 三阶段落幕，支持 `1.2s` 后快进，`buildModalHtml` 渲染全屏电影落幕（含主标题 `title_logo.png`、`小 于 三` 与 `游 戏 结 束`，不再出现旧版 `.banana-victory-modal` 卡片）。
- [x] `npm test`（63/63）全部单测通过，`npm run build`（`tsc && vite build`）零报错通过。
- [x] 实机浏览器多轮 `1280×720` 全画幅截图核验：标题首屏、测试模式选关与无敌面板、局内测试模式右上月晷下方悬浮条、全屏落幕（标题浮现 → 标题渐隐 → 游戏结束谢幕页），零重叠、零溢出、零 Boss/护盾/气泡残留、零控制台报错。
- [x] 同步更新 `docs/kb/{INDEX,architecture,decisions,rules}.md` 并将本 Spec 标记为 `Verified`。
