# Spec 016: 全屏沉浸式开局标题界面与定制美术重塑（`feat/ui-title-screen`）

- **状态**：`Verified`
- **更新日期**：`2026-12-26`
- **目标分支**：`feat/ui-title-screen`（独立 Worktree：`../WEIPAI-worktrees/feat-ui-title-screen`）
- **前置规范**：[Spec 005](./005-ui-redesign-monster-anim-difficulty-flowers.md)、[Spec 006](./006-hades-weapons-relics-and-balance.md)、[Spec 007](./007-weapon-forms-rework.md)

---

## 1. 背景与体验痛点
现有 `phase === 'title'` 开局阶段存在明显的首印象短板：
1. **一进来就是战场地图**：`CanvasRenderer.render()` 在标题态依然直接绘制第一夜雪镇战斗场景与站场实体，再覆盖半透明黑遮罩弹出 `684×522` 木框，视觉上像“局内弹窗”，缺乏独立端游级标题首屏的电影氛围与仪式感。
2. **既有概念图不可直接复用**：`docs/assets/scene01_title_screen.jpg` 虽具备优秀星露谷冬夜像素氛围，但右侧硬烤了不可交互的英文菜单与旧版按钮（`START EXPEDITION / EXIT` 等），与中文界面和三红毛线武器选择完全冲突；旧版 `modal_title_frame.png` 仅留出约 `208px` 底部羊皮纸区，导致三武器选择卡、文案与按钮严重挤压（最小字号低至 `10px`）。
3. **缺少开局前沉浸过渡与键盘导航**：缺少全屏动态冬夜环境演出（飘雪视差、天文台暖灯呼吸、星轨与极光微动、提灯暖光）、开局前武器形态沉浸整备视图，以及端游原生的 `↑/↓/Enter/Esc` 键盘菜单操控。

---

## 2. 核心设计契约

### 2.1 专属 Nano Banana 美术资产（零硬烤 UI 废字、与世界观 100% 统一）
通过 Nano Banana 生成并经 `scripts/process_title_assets.py` 自动化校验与连通洪泛抠图后，落盘至以下独立路径（避免与并行赛道冲突）：
1. **`public/assets/title_bg.jpg`**（`1280×720` 全屏无字冬夜像素主视觉）：
   - 左侧 56% 构图焦点：`UNIT-143` 戴手织红围巾、背发条与红线轴、手提暖心煤油灯站在覆雪山路木路牌与暖光铁艺街灯旁，远眺山谷亮灯雪镇与雪山之巅微亮暖金光束的天文台，夜空泛微弱极光；
   - 右侧 44% 构图留白：静谧深靛星空与低矮远景松林剪影，天然承托标题徽标与端游菜单；
   - 严格无任何英文/中文文字、数字、按钮或水印。
2. **`public/assets/ui/title_logo.png`**（透明 PNG 手绘像素标题徽标）：
   - `Less Than Three <3` 蜜糖鎏金 16-bit 像素艺字 + 绯红像素心与红毛线缎带装饰，四边连通洪泛去绿幕 + 边缘 Despill，配合下方清晰中文副标 `《 小 于 三 》`。
3. **三把红毛线武器徽章（复用同系 Nano Banana `96×96` 透明像素图）**：
   - 分别为「织环·冰舞围巾」（`public/assets/augments/shepherd_cord.png`）、「绷弦·缠臂红拳」（`public/assets/augments/spring_coil_fist.png`）、「飞梭·牵线织针」（`public/assets/augments/five_needle_loom.png`）提供统一暖铜与红毛线像素徽标（兼顾 Nano Banana 并发限流弹性与风格 100% 一致）。

### 2.2 全屏活态冬夜标题画布（`src/render/titleSceneRenderer.ts` + `src/render/canvasRenderer.ts`）
- `CanvasRenderer.render()` 在 `world.phase === 'title'` 时短路切入 `TitleSceneRenderer.render(ctx, world, timeSec)`，**彻底杜绝首屏透出第一夜竞技场地图与战斗实体**。
- 在全屏 `title_bg.jpg` 之上以零 `ctx.filter` / 零 `ctx.shadowBlur` 的轻量 Canvas 绘制活态冬夜演出：
  - 鼠标微视差位移（`±8px` 平滑阻尼插值）；
  - 三层景深像素飘雪与偶发升腾的红金暖星火星；
  - 远山天文台暖金灯塔呼吸光晕 + 天空微弱闪烁星群与隐约 `<3` 星座连线 + 极克制翡翠暖金极光轻纱；
  - 前景路灯与主角煤油灯柔和呼吸暖光；
  - 右侧柔和夜空渐隐压暗层（仅作用于右侧交互舞台，保证文字对比度 ≥ 4.5:1，左侧主角与雪山保持 100% 清透）。

### 2.3 两段式端游交互标题 UI（`src/ui/titleScreen.ts` + `src/styles/titleScreen.css` + `src/ui/hud.ts` + `src/ui/hudModals.ts`）
完全去弹窗化、零「海克斯」出戏词、零无效死按钮（不放浏览器里无法关闭标签页的 `EXIT`）：
- **视图 A · 主标题首屏（`home`）**：
  - 右侧星空舞台悬浮 `title_logo.png` + `《 小 于 三 》` + 1 句核心诗意引言（`她把光、色彩与旋律缝进你的胸口，自己沉睡在山顶。`）；
  - 极简端游菜单 4 项（支持鼠标悬停微音效 + `↑/↓/W/S` 移动 + `Enter/Space` 确认）：
    1. **`踏上雪夜远征`**（主选项，带当前红线武器小签，点击进入整备出发页，默认选中「五夜完整旅途」）；
    2. **`三夜速览终局`**（点击进入整备出发页，默认选中「三夜速通模式」）；
    3. **`旅途与操作手记`**（打开轻量冬日羊皮纸手记浮层，简明展示核心玩法三步、8 件感官信物与 8 位旅人羁绊机制）；
    4. **`快速启程`**（保持当前所选武器一键直接进入第 1 夜，照顾熟手 1 秒开打需求）；
  - 底部左右边角极克制元信息：左下 `UNIT-143 · 雪夜远征`；右下端游键帽提示 `[↑↓] 选择` `[ENTER] 确认` `[ESC] 返回`。
- **视图 B · 行前整备：择一红线形态（`loadout`）**：
  - 保持全屏活态冬夜背景（左侧 `UNIT-143` 与远山持续可见），右侧平滑切入舒展的「择一红线形态」整备台；
  - 纵向/三栏清晰呈现 3 把红毛线武器（大号 `64×64` 定制像素武器徽章、名称与倍率徽标、情感副标、机制亮点），选中时红金描边与红线丝带微亮并刷新底部操作键帽说明条；
  - 内置模式切换开关（`五夜完整旅途` / `三夜速览终局`）与醒目主按钮 **`带着红围巾出发`** + `← 返回主画面`；支持 `←/→/A/D` 或 `1/2/3` 快捷键切换武器、`Enter` 直接启程、`Esc` 返回主标题。
- **视图 C · 旅途与操作手记（`guide`）**：
  - 暖羊皮纸与蜜糖橡木精致侧抽/浮层，不盖死左前景人物，清晰列出：核心玩法（画圈破冰 / 赠出感官换来羁绊 / 破晓织法与干花补给）、8 件随身感官信物速览、以及基础操作键位，按 `Esc` 或点击关闭返回。
- **防冲突模块边界**：
  - 不修改共享红线文件 `src/types.ts`、`src/main.ts`、`package.json`；
  - 独立样式 `src/styles/titleScreen.css` 由 `src/ui/titleScreen.ts` 直接导入；
  - 独立资源加载内置于 `src/render/titleSceneRenderer.ts`，不改动 `src/render/assets.ts`；
  - 仅在 `src/render/canvasRenderer.ts`、`src/ui/hudModals.ts`、`src/ui/hud.ts` 做极小粒度接入。

---

## 3. 验收标准（TDD + 视觉巡检）
- [x] Nano Banana 产出 `title_bg.jpg`、`title_logo.png` 经视觉人工查图核验：零硬烤乱码/英文菜单、零绿幕残留、画风与游戏 16-bit 星露谷冬夜像素统一，武器徽章统一接入同系 96×96 透明像素资产。
- [x] 打开游戏首帧 100% 呈现全屏活态冬夜标题画布与右侧极简菜单，**绝不透出第一夜雪镇竞技场地图或旧版弹窗框**。
- [x] 点击「踏上雪夜远征」/「三夜速览终局」进入整备页，三把红毛线武器均可自由切换且操作说明与出发按钮文案联动更新；点击出发或「带着红围巾立刻出发」可无缝进入第 1 夜实机战斗，结算返回标题重置回首屏。
- [x] 键盘 `↑/↓/←/→/1/2/3/Enter/Esc` 与鼠标点击悬停全链路可用，交互自动解锁 WebAudio 音效。
- [x] 新增单测 `src/ui/titleScreen.test.ts`（4/4）与既有单测 `npm test`（合计 32/32）全部通过，`npm run build` 零报错。
- [x] 本地 Vite（5174）实机 `ego-browser` 截图两轮巡检首屏（`home`）、武器整备（`loadout`）、手记（`guide` + `keepsakes`）与进场过渡，确认零文字溢出、零孤行、零重叠、零控制台报错。
