# Spec 024 · v6.5 测试模式自选天赋/祝福全能工坊 & 全局退出切模式/切关菜单（Nano Banana 定制 UI）

- **状态**：`Verified`
- **日期**：`2026-12-27`
- **目标版本**：`v6.5`
- **关联文件**：
  - `public/assets/ui/test_bench_frame.png`（Nano Banana 定制雕花橡木发条测试工坊外框）
  - `public/assets/ui/pause_menu_frame.png`（Nano Banana 定制提灯红结橡木暂歇退出面板外框）
  - `public/assets/ui/hud_exit_btn.png`（Nano Banana 定制黄铜红结退出徽章图标）
  - `public/assets/ui/test_bench_emblem.png`（Nano Banana 定制发条织星工坊徽章图标）
  - `scripts/process_v65_ui_assets.py`
  - `src/types.ts`
  - `src/game/gameWorld.ts`
  - `src/main.ts`
  - `src/ui/testWorkbench.ts`
  - `src/ui/pauseMenu.ts`
  - `src/ui/titleScreen.ts`
  - `src/ui/hud.ts`
  - `src/ui/hudModals.ts`
  - `src/styles/titleScreen.css`
  - `src/styles/stardew.css`
  - `src/styles/testAndPause.css`
  - `src/ui/titleScreen.test.ts`
  - `src/game/gameWorld.test.ts`

---

## 1. 背景与目标
在 v6.2 引入测试模式（6 关选关 + 无敌开关）与 v6.4 完成全屏战败重塑后，试玩与调试环节仍有两大痛点：
1. **测试模式无法自由配装天赋与祝福**：原先测试模式仅按目标波次硬编码发放固定 1~3 枚织法与 1~3 位空白旅人，无法在测试任意关卡或 Boss 时自主勾选想测试的 **红线织法（天赋及白银/鎏金/棱彩三阶）**、**同行旅人护符（及星级）**、**8 件信物祝福（知音专精 / 跨界染色）** 与 **6 大双色织鸣**，也不能在局内热切换测试配装。
2. **局内缺少统一的「退出键」与模式/关卡切换入口**：常规五夜、三夜速览、织法抽卡、篝火整备与山顶终局均缺乏可见的退出按钮与 `ESC` 暂停菜单，玩家或评委进入关卡后无法优雅退出并切换其他模式、武器或关卡。

本次升级同步使用 **Nano Banana** 定制 4 套与游戏既有「蜜糖橡木木刻 × 黄铜发条 × 手织红毛线 × 冬夜星光」高度统一的 16-bit 像素 UI 资产，打造高完成度端游体验。

---

## 2. 核心设计契约

### 2.1 Nano Banana 定制像素 UI 资产管线（`scripts/process_v65_ui_assets.py`）
全部新资产均经 Nano Banana 生成，严格无文字/无水印，采用 `#00FF00` 纯绿幕 + 四边连通洪泛去背 + 封闭纯绿孔洞清理 + 两轮贴边 Despill（严禁暴力全图绿阈值误伤松针与铜绿）：
1. `public/assets/ui/test_bench_frame.png`：雕花胡桃木与黄铜发条工坊边框，顶冠缀手织红毛线轴与星象指针，承托测试模式全能配装台（标题页抽屉与局内热配弹窗共用）。
2. `public/assets/ui/pause_menu_frame.png`：竖幅暖橡木黄铜提灯木牌框，顶冠饰微光黄铜煤油灯与红毛线蝴蝶结，承托全局「冬夜暂歇 · 退出与切换」菜单。
3. `public/assets/ui/hud_exit_btn.png`：黄铜提灯门扉与红结徽章像素图标，用于局内常驻退出键与暂歇菜单顶饰。
4. `public/assets/ui/test_bench_emblem.png`：发条星盘与红线棱彩工坊徽章像素图标，用于测试模式标题与局内「天赋/祝福」快捷键。

### 2.2 测试模式自选天赋（红线织法）与相关祝福（旅人 + 信物 + 双色织鸣）
1. **数据结构扩展（`src/types.ts`）**：
   - `TestRelicChoice`: `{ id: WeaveRelicId; tier: AugmentTier }`
   - `TestBlessingChoice`: `{ companionId: CompanionId; keepsakeId: KeepsakeId | null; stars: 1 | 2 | 3 }`
   - `TestRunConfig` 扩展可选字段：`customRelics?: TestRelicChoice[]`、`customBlessings?: TestBlessingChoice[]`、`keepSensesIntact?: boolean`、`maxHearts?: number`、`driedFlowers?: number`。
   - 保持完全向后兼容：未传 `customRelics` / `customBlessings` 时仍按 `seedTestLoadoutForWave()` 发放对应波次的推荐配装。
2. **核心世界方法（`src/game/gameWorld.ts`）**：
   - 新增字段：`paused: boolean`、`testWorkbenchOpen: boolean`、`testKeepSenses: boolean`、`lastTestConfig: TestRunConfig | null`。
   - `hasSenseActive(id)` 在 `this.testMode && this.testKeepSenses` 时返回 `true`（仅保留清晰视野/全彩/正常文字，不剥夺 `knots` 镶嵌信物带来的所有战斗祝福与双色织鸣效果），勾选关闭 `keepSensesIntact` 则触发完整感官割爱体验。
   - 新增 `applyTestBuildLive(opts)`：在测试模式局内直接热更新红线织法（含白银/鎏金/棱彩阶位）、同行旅人护符（星级与镶嵌信物）、`testKeepSenses`、`maxHearts`/`hearts`、`driedFlowers`、`weapon` 与 `godMode`，同步重算 `activeDuos`、刷新 `fieldCompanions`、`syncAudioSense()` 并弹出反馈。
   - 新增 `getDefaultTestBuildForStage(stageId, weapon)`：导出与某关卡匹配的默认推荐配装供 UI 预填与「关卡推荐」预设按钮使用。
   - `startNewRun()` 强制复位 `testMode = false`、`godMode = false`、`testKeepSenses = false`、`paused = false`、`testWorkbenchOpen = false`。
3. **测试模式全能配装台 UI（`src/ui/testWorkbench.ts`）**：
   - 复用同一套精美模块，支持 **标题页测试视图（`mode: 'title'`）** 与 **测试局内热改浮窗（`mode: 'ingame'`）** 两种模式，均以 `test_bench_frame.png` 雕花木框包裹。
   - 顶部常驻三枚分段标签 + 实时构筑摘要（`织法 N · 祝福 M · 织鸣 K`）+ 顶部快捷预设按钮（`关卡推荐` / `全棱彩满配` / `清空构筑`）：
     - **页签 1 · 关卡与基础**：6 大关卡 2×3 选卡、无敌开关（`G`）、三武器切换、起始心灯上限（`3~5`）与干花数（`0~12`）调节。
     - **页签 2 · 红线织法（天赋）**：采用既有 16 枚 `96×96` 织法像素图标展示（默认优先呈现 10 枚通用 + 当前武器专属 2 枚，可切换「全部 16 枚」）；支持点击循环 `未选 → 白银 I → 鎏金 II → 棱彩 III → 移除`（或右键直接移除），并配「统一设为：白银 / 鎏金 / 棱彩」阶位笔刷；底部实时点亮当前激活的 **6 大双色织鸣** 徽章及悬停说明。
     - **页签 3 · 旅人祝福与信物**：展示 8 位旅人真实像素立绘（最多勾选 5 位同行，支持切换 `1★/2★/3★`）；选中任意同行旅人后，可在下方 8 件信物网格为其自由镶嵌/卸下信物祝福（实时标出 `♥ 知音专精`、`★ 立亮双色织鸣` 与 `✦ 跨界染色` 效果），并配有 `测试感官：保留清晰视野 / 体验真实割爱` 开关。

### 2.3 全局退出键与「冬夜暂歇」切换模式/关卡菜单（`src/ui/pauseMenu.ts` + `src/ui/hud.ts` + `src/main.ts`）
1. **全模式常驻退出键**：
   - 在全部局内阶段（`playing`、`draft`、`finale_p1`、`finale_p2_knot`、`finale_p3_heart`、`dying`）的右上角常驻精致黄铜红结退出徽章按钮（`#btn-hud-exit`，含 Nano Banana `hud_exit_btn.png` + `退出` / `ESC` 标签），与月晷齐平不重叠；在 `draft` 抽卡/篝火阶段以更高层级悬浮于右上角同样可一键退出。
   - 任何局内阶段按 `ESC` 均可打开/关闭「冬夜暂歇」退出菜单（若当前已打开局内测试配装台，按 `ESC` 先关闭配装台回到战斗）。
2. **真暂停保护**：
   - `world.paused === true || world.testWorkbenchOpen === true` 时，`GameWorld.update()` 立即冻结局内物理、刷怪、倒计时与敌方弹幕（仅衰减残留震屏），并拦截画布左/右键攻击与空格冲刺，确保切菜单/改天赋绝对安全。
3. **「冬夜暂歇」菜单项（以 `pause_menu_frame.png` 雕花提灯木框呈现）**：
   - 顶部展示当前模式、当前关卡与本局实时构筑摘要（武器 / 织法 / 旅人 / 驱散）。
   - 支持鼠标点击与键盘 `↑↓ / W S / Enter / Esc / R` 导航：
     1. **继续当前雪夜**（`ESC`）
     2. *(测试模式专属)* **调整天赋与祝福**（打开局内测试配装台，热切换织法/旅人/信物/关卡/无敌）
     3. **重新开始当前旅途**（常规/速览重开同模式；测试模式按当前自定义配置重开）
     4. **选择其他关卡 · 测试模式**（直达标题页 `view === 'test'` 自由选关与自选天赋祝福）
     5. **切换游玩模式 · 整装选武器**（直达标题页 `view === 'loadout'` 切换五夜/三夜/三武器）
     6. **退出至主画面**（返回标题首屏 `view === 'home'`）
4. **性能门禁零违规**：
   - 新增样式文件 `src/styles/testAndPause.css` 严禁使用 `backdrop-filter`，`stardew.css` 严禁新增 `filter: drop-shadow` 或动画 `box-shadow`，确保 `src/render/perfGuard.test.ts` 100% 通过。

---

## 3. 可验证验收标准（TDD + 实机截图巡检）
- [x] Nano Banana 产出的 4 套新 UI 资产经视觉查图确认：无文字、无水印、去绿幕边缘干净无绿边、与 `title_bg.jpg` / `modal_campfire_frame.png` 风格完全统一。
- [x] `vitest` 单测覆盖：
  1. `startTestRun` 传入自定义 `customRelics`（含不同白银/鎏金/棱彩阶位）与 `customBlessings`（旅人 + 星级 + 信物祝福）时，精确生效并自动点亮对应双色织鸣；`keepSensesIntact: true` 时保留清晰视野同时触发信物战斗祝福，`keepSensesIntact: false` 时正常剥离感官。
  2. `applyTestBuildLive` 在测试局内可随时增删/升阶红线织法、增删旅人与信物祝福、同步刷新 `activeDuos` 与 `fieldCompanions`。
  3. `world.paused` 冻结战斗更新、波次计时与敌方移动；退出至标题页时正确重置 `paused`、`testWorkbenchOpen` 与 `shakeMag`。
  4. 标题页测试模式支持三页签切换（关卡与基础 / 红线织法天赋 / 旅人祝福与信物）、点击循环阶位、勾选旅人与镶嵌信物、快捷预设，并以所选配装启动测试局。
  5. 局内 HUD 在常规模式、测试模式与 `draft` 阶段均渲染退出键 `#btn-hud-exit`，点击或按 `ESC` 弹出 `pause-menu-overlay`，可切换其他模式（直达 `loadout`）、选择其他关卡（直达 `test`）或返回主画面（`home`）。
- [x] `npm test` 全部通过（7 文件 84/84，含 `perfGuard.test.ts`）、`npm run build`（`tsc && vite build`）零报错。
- [x] 实机 `ego-browser` 全画幅截图巡检：标题页测试模式三页签（关卡、天赋织法、旅人祝福）、局内带退出键的常规与测试战斗画面、局内热改测试配装台弹窗、全局「冬夜暂歇」退出切模式/切关菜单，零溢出（`shellOverflow: 0` / `bodyOverflow: 0`）、零遮挡、零图片破损。
- [x] 同步更新 `docs/kb/{INDEX,architecture,decisions,rules}.md` 并将本 Spec 标记为 `Verified`。
