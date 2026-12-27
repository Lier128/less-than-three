# 当前架构与目录地图

> 只描述**当前已落地**的代码结构、运行链路与已验证命令，不含未实现设想。

## 顶层目录职责
- `src/`：全部游戏源码（TypeScript 严格模式，无重型游戏引擎依赖，Vite 打包至 `dist/`）。
- `public/assets/`：静态底图与切片精灵资产：
  - 12 张 `1280×720` 六大舞台双态底图（雪镇、松林、冰湖、古桥、**独立第 5 夜绝岭风雪前哨**、山顶天文台全彩 + 复古炭笔素描）。
  - `public/assets/sprites/*.png`：全套统一高精细 16/32-bit 像素精灵，含 **v6.0 全面升级的全场 360° 俯视旋转 Boss/精英/小怪贴图（含新 Boss 提灯狱卒 `lantern_warden.png`、镜像自我 `mirror_self.png`、霜镰行刑官 `frost_executioner.png`、终局三阶段 `boss_colossus_phase3.png`、新精英 `frost_bomber.png` / `prism_weaver.png`、全部旧 Boss/怪纯俯视升级版 `*_td.png` 与俯视技能特效 `vfx_yarn_shield_ring.png` / `vfx_deflect_orb.png` / `vfx_frost_scythe.png` / `stage_portal.png`）**、主角 3×2 行走表、v5.5 三武器专属像素精灵与 8 位旅人专属精灵。
  - `public/assets/audio/`：9 轨经试听甄选的 PeriTune（CC-BY 4.0）情境 BGM MP3 资产（含 7 轨官方无缝 `_loop.mp3`）及完整署名说明 `CREDITS.md`。
  - `public/assets/title_bg.jpg`、`public/assets/defeat_bg.jpg`（Nano Banana 定制无字冬夜休眠战败背景）、`public/assets/ui/title_logo.png`、`public/assets/ui/weapon_emblem_{loop,fist,shuttle}.png`（三武器圆形徽章）、`public/assets/ui/boss_bar_frame.png`（Boss 雕花橡木黄铜血条框）、`public/assets/ui/hud_ribbon_frame.png`（红结木牌横幅框）、`public/assets/ui/{test_bench_frame,pause_menu_frame,hud_exit_btn,test_bench_emblem}.png`（Spec 024 测试模式全能工坊框、冬夜暂歇退出框与退出/工坊像素徽章）、三阶红线织法卡框与 16 枚 `96×96` 织法图标。
- `scripts/`：工程与资产辅助脚本：
  - `scripts/build_demo_exe.ps1` + `scripts/demo_launcher/Program.cs`：Windows 免安装单文件 Demo 打包脚本与 `.NET Framework 4.x` 内存静态服务启动器（内嵌 `dist/`，支持 MP3 `Range 206`、Edge/Chrome `--app` 窗口与默认浏览器回退，附 `--smoke-test` 冒烟自检）。
  - `scripts/render_doc_pdf.py`：基于 Headless Chrome 将 `submission/LessThanThree-项目说明文档.md`（内联本地截图）渲染为 A4 排版 PDF。
  - `scripts/process_v65_ui_assets.py`：Spec 024 四套 Nano Banana 测试工坊框、暂停退出框与徽章图标连通洪泛去绿幕（松针深绿保护）+ 孔洞清理 + 两轮 Despill 切片器。
  - `scripts/process_v6_assets.py`：v6.0 全部 26 份 Nano Banana 俯视 Boss/精英/技能贴图与 UI 纹章/边框四边连通洪泛去绿幕 + 孔洞清理 + 两轮 Despill 切片器。
  - `scripts/worktree.ps1`：Windows PowerShell 5.1 多 Agent `git worktree` 并行开发助手（含 `node_modules` Junction 复用与安全解绑）。
  - `scripts/process_defeat_assets.py`：v6.4 战败全屏无字冬夜像素主视觉导出与提灯/天文台像素峰值锚点校准脚本。
  - `scripts/process_title_assets.py`：开局标题无字背景导出与绿幕像素标题徽标连通洪泛抠图/Despill 切片脚本。
  - `scripts/process_augment_assets.py`：海克斯卡框与 4×2 天赋图标表绿幕抠图、去溢色与等比居中切片器。
  - `scripts/process_v54_weapons.py`：v5.5 三武器像素精灵（缠线重拳套与绕线挂坠连通洪泛+孔洞清理切片、64×32 逐像素精绘黄铜红玉织梭长针）生成脚本。
  - `scripts/process_v53_sheets.py`：v5.3 剩余 6 套 3×2 多朝向行走精灵表四边连通洪泛去绿幕（完整保护 `UNIT-089` 铜绿锈色）、封闭孔洞清除、双轮贴边 Despill 与等比居中切片器。
  - `scripts/process_v52_assets.py`：v5.2 高精细 Boss 与生态怪（含 3×2 行走表）四边连通洪泛去绿幕、封闭孔洞清除与两轮贴边 Despill 切片器。
  - `scripts/process_companions_assets.py`：v5.1 8 位旅人 2×2 绿幕表连通洪泛去绿幕切片器（产出 `public/assets/sprites/companion_*.png`）。
  - `scripts/process_v5_assets.py`：v5.0 连通洪泛绿幕抠图去溢色切片器与绝岭炭笔素描生成器。
  - `scripts/process_walk_sheets.py`：3×2 绿幕行走帧统一等比居中/脚底对齐切片器（产出 `public/assets/sprites/*_sheet.png`）。
  - `scripts/process_assets.py`：历史底图素描化与绿幕切片脚本。
- `submission/`：黑客松与评审交付目录，包含单文件 Windows Demo（`LessThanThree-Demo-Win.exe`）、完整项目说明与运行文档（`LessThanThree-项目说明文档.md` / `.pdf`）及主画面实机截图（`screenshots/01_title_live.png`）。
- `docs/`：设计演进稿、v3.0 总案、视觉/管线规范、工作流指南及 `docs/assets/` 概念参考图。
- `docs/kb/`：跨会话持久化项目知识库（本目录）。
- 根目录配置：`index.html`（固定 `1280×720` 逻辑画布 + `#hud-root` 挂载点）、`vite.config.ts`（`base: './'`，端口 `5173`）、`tsconfig.json`、`package.json`。

## `src/` 模块划分与并行赛道映射
| 模块路径 | 职责说明 | 并行开发赛道 |
| --- | --- | --- |
| `src/main.ts` | 启动预加载、1280×720 鼠标坐标映射、键鼠输入监听与 `requestAnimationFrame` 主循环（`0.2s` 节流刷新时钟/成长 HUD） | **共享契约红线** |
| `src/types.ts` | 全部核心类型：`KeepsakeId`、`CompanionId`、`BoundKnot`、`Enemy`、`SpawnTelegraph`、`FlyingThread`、`PaintedLoopZone`、`GamePhase` 等 | **共享契约红线** |
| `src/data/roguelikeData.ts` | 8 件可拆模块信物（含机械警告/覆写日志与元素标签）与 8 位伙伴护符（含终局归还台词） | 赛道 A · 玩法数值 |
| `src/data/knotSynergy.ts` | v5.4 「知音专精 × 跨界染色」双轨羁绊评估器：旅人染色属性映射、8 组知音专精与 56 组跨界染色机制/台词、篝火实时双色织鸣与织法契合度预览 | 赛道 A · 玩法数值 |
| `src/data/stages.ts` | 6 大多场景舞台定义（雪镇暖灯雪堆、松林灯柱灌木、冰湖轮转风带薄冰、古桥坠桥缺口摆锤齿轮、绝岭信标塔悬雪岩檐、天文台） | 赛道 A · 玩法数值 |
| `src/data/stageRosters.ts` | 6 大关卡独立生态刷怪池配置（按 `StageId` 隔离物种与同屏上限，告别大锅炖） | 赛道 A · 玩法数值 |
| `src/data/buildTree.ts` | 3 把纯红毛线开局武器（`WEAPON_FORMS`）、16 枚含三阶（白银/鎏金/棱彩织法）文案的红线织法（`WEAVE_RELICS`）、6 大双独立来源双色织鸣、固定夜数节奏抽取与单卡重随器 | 赛道 A · 玩法数值 |
| `src/math/loopGeometry.ts` + `.test.ts` | 纯数学几何引擎：`segmentIntersectionExact`、`computePolygonMetrics`、`detectSelfLoop`、`detectSlideLoopClosure`（织步闭环判定）、`pointInPolygon`、`distToSegment`、`generateHeartPolygon` | 赛道 A · 玩法数值 |
| `src/game/gameWorld.ts` + `.test.ts` | 主状态机与物理编排器，调度 `loopResolver` / `weaponActions` / `stageHazards` / `enemyBehaviors` / `v5EnemyBehaviors` / `finaleDirector` / `playerSkills`，管理三武器、六关生态机关、海克斯三阶抽卡与防崩坏干花工坊 | 赛道 A · 玩法数值 |
| `src/game/loopResolver.ts` | 统一核心爆发结算器：加算增伤池 + 硬封顶双乘区（≤1.35× / ≤1.50×）× 武器触发系数（织环 `1.20×` / 红拳 `0.38~0.65×` / 飞梭 `0.48~0.95×`）、三阶海克斯缩放、地形限时护盾、Boss 地形反制高光与有限燃料篝火 | 赛道 A · 玩法数值 |
| `src/game/weaponActions.ts` | 三武器专属操作模块：织环【织步滑闪】闭环瞬斩/完美织闪反切、绷弦红拳 `110°` 窄扇形蓄力重拳 + 炽弦刚拳精准窗/保龄球撞柱、飞梭织针正面盾弹针/绕背插针背后扯线/棱彩绊网弹反（均支持全 6 关地形机关与截断 `mirror_wire`） | 赛道 A · 玩法数值 |
| `src/game/stageHazards.ts` + `stageEcology.test.ts` | v5.0 全 6 关双向地形机关引擎（`triggerTerrainAt` 统一兼容织环/绷弦/飞梭/冲锋、双向风带、撞柱震雪、坠桥绝杀、薄冰冰窟、摆锤扫荡、雪崩、白化暴雪与星辰透镜） | 赛道 A · 玩法数值 |
| `src/game/enemyBehaviors.ts` + `src/game/v5EnemyBehaviors.ts` + `src/game/v6BossAndEliteBehaviors.ts` | 全 21 类生态怪与 7 大守关 Boss（含第 1 夜提灯狱卒、第 4 夜镜像自我 `mirror_self`、第 5 夜双 Boss 搭档霜镰行刑官）AI、360° 俯视平滑转向、回旋飞镰/折射激光/自爆甲虫机制与三武器博弈 | 赛道 A · 玩法数值 |
| `src/game/playerSkills.ts` | 鼠标右键统一触发的三武器雷切特技（原 `[E]`，已移除 1~8 主动技与右键慢放）、回响双结延迟副震队列、发条伴星拦弹与飞梭针帧更新 | 赛道 A · 玩法数值 |
| `src/game/finaleDirector.ts` | 山顶五幕机器人交互式终局导演：P1 登顶凝视与她的梦语/挡风回温 → P2 圣像 1.85s 碎片崩解、275px 冻短、长按 1.5s 剥离 `<3` 核心与 4.4s 三拍苏醒 → P3 旅人保底留场归还 + 12 节点「我·爱·你」镜像织心 + 6.2s 破晓定格 | 赛道 A · 玩法数值 |
| `src/game/npcNarrative.ts` | v6.1 「我·爱·你」三字心印状态、8 位活态随行 NPC 两翼伴飞/传送门欢送/山顶守望物理与全流程绘本风气泡对白引擎（含镜影 `UNIT-143Ω` 主题对白） | 赛道 A · 玩法数值 |
| `src/render/assets.ts` | `preloadAllAssets()` 异步预加载双态底图与 Banana 精灵（含 v4/v5 场景、新怪与 8 位旅人专属精灵） | 赛道 B · 视觉渲染 |
| `src/render/spriteCache.ts` + `src/render/perfGuard.ts` + `.test.ts` | GPU 原生 `source-atop` 离屏着色（`'flash'`/`'frozen'`/`'ash'` 零 `getImageData` 首次受击卡顿）、160 槽位可复用 GPU 柔光/挖光/冰窟印章、1/4 分辨率全屏覆层、`FramePerfGovernor` 运行时自适应降级与静态性能防回退门禁单测（含离屏 `<canvas>` 复用与零内联 `setLineDash` 门禁） | 赛道 B · 视觉渲染 |
| `src/render/stageAndVfxRenderer.ts` + `src/render/stageEcologyRenderer.ts` | 6 大舞台双态底图映射、动态轮转风带、雪镇暖灯雪堆、松林火索、冰窟、古桥缺口/齿轮/摆锤、绝岭信标/雪崩/白化暴雪、双犬绊索、天文台三镜聚焦光柱与小 Boss 血甲条 | 赛道 B · 视觉渲染 |
| `src/render/canvasRenderer.ts` + `src/render/titleSceneRenderer.ts` + `src/render/defeatSceneRenderer.ts` + `src/render/npcAndLoveRenderer.ts` | 11 层 Canvas 2D 合成渲染（含方向镜头踢击与微缩放打击感）：活态冬夜标题画布、活态冬夜熄灯战败画布（慢雪/提灯余烬/细烟）、双态舞台、星夜挖光、`ctx.clip()` 全彩区、「递暖心丝 + 传爱星丝接力 + 传爱炽光」层、极轻「心火萤光」伴飞微光、离屏缓存绘本风气泡、山顶沉睡的她与圣像崩解碎片及终局「我·爱·你」星辉织字演出 | 赛道 B · 视觉渲染 |
| `src/render/scarfRenderer.ts` | 16-bit 像素绘风手织红毛线围巾渲染器：亚像素平滑裁尾、Chaikin 曲线切片贴合无缝编织贴图（`scarf_tile`/`scarf_tail` 及暗夜烈焰版）、真 3D 螺旋金丝护盾与平滑弧长木雕吊牌 | 赛道 B · 视觉渲染 |
| `src/render/bossRenderer.ts` | v5.2/v5.3 山顶终局 Boss「永冬时钟圣像」多部件关节演出（逆旋星盘、活体指针、左右悬浮巨拳、落冰/霜环/零度射线、专属血甲体温条）与 4 大守门小 Boss 方向感知质感叠层（如雪崩巨像背面切换双背甲齿轮并隐藏前胸漩涡） | 赛道 B · 视觉渲染 |
| `src/render/monsterCraftRenderer.ts` | v5.2/v5.3 全场 17 类生态怪物前置/后置方向感知动作与材质动效层（发条犬旋转钥匙、铜傀随正/侧/背显隐钟盾指针、UNIT-089 裂核拖尾、寒鸦随朝向偏移法杖光晕、冰龟折光盾、重犀角芒、剪蟹红芒、史莱姆波纹等） | 赛道 B · 视觉渲染 |
| `src/render/vfxRenderer.ts` | v5.2 零 `ctx.filter` 高爽感特效引擎：6 形态物理阻尼粒子、双层高反差冲击波、放射速度冲击线、多段分叉高压落雷、多层次月牙拳风、菱形丝刃、彗星拖尾弹幕、弹性 Pop-in 跳字与屏幕冲击闪边 | 赛道 B · 视觉渲染 |
| `src/render/topDownSprites.ts` | 统一高精细像素精灵与多朝向渲染器：导出 `getWalkSheetFacing()` 均衡四象限判定，驱动全部 12 套 3×2 多朝向行走表（含滚雪小妖雪球前后深度排序）、9 种纯俯视 360° 实转向怪、`UNIT-143` 压弯/残影与三武器纵深分层在身演出（绷弦缠线巨拳+红弦、飞梭弧形悬浮余针列阵、织环绕身鎏金织梭挂坠）及全图鉴受击弹性回弹 | 赛道 B · 视觉渲染 |
| `src/render/pixelIcons.ts` | 24+ 枚 `12×12` 像素矩阵图标生成器（含 `heart` / `heart_empty`、`knot_seal` 红线同心结、`gear` 黄铜齿轮、`shield_ice` 冰甲盾、`flower` 专属干花、8 信物与 8 伙伴） | 赛道 B · 视觉渲染 |
| `src/ui/hud.ts` + `src/ui/hudModals.ts` + `src/ui/titleScreen.ts` + `src/ui/defeatScreen.ts` + `src/ui/testWorkbench.ts` + `src/ui/pauseMenu.ts` + `src/ui/audioControlDock.ts` + `src/styles/{stardew,modals,titleScreen,defeatScreen,testAndPause}.css` | 统一「冬日木刻 × 暖羊皮纸 × 黄铜发条」与深靛星夜端游 DOM 叠层：全屏无弹窗开局标题四视图、Nano Banana 测试模式全能天赋/祝福工坊（标题页与局内热改共用）、全模式常驻右上角退出键与「冬夜暂歇」真暂停切模式/切关菜单、独立挂载防闪屏的常驻黄铜音控胶囊（`M` 键静音 + BGM/SFX 双滑条 + 实时曲目氛围名）、全屏无弹窗熄灯战败战报、左上像素心灯/无敌徽章/干花/武器槽/织绒护盾与织法微缩徽章栏、两幕式破晓整备，以及通关全屏电影级落幕 | 赛道 C · UI/HUD |
| `src/audio/musicDirector.ts` + `src/audio/bgmPlayer.ts` + `src/audio/soundEngine.ts` + `src/audio/musicDirector.test.ts` | 情境分轨音乐与分层打击音效系统：纯函数 `resolveMusicCue()` 按 10 类情绪状态精准派曲与滤镜/语速调控；`BgmPlayer` 双轨 A/B 交叉淡化 + 自动静音修剪零间隙循环 + 智能预热 + 冬风/炉火氛围底噪 + 离线分情境合成兜底；`SoundEngine` 防削波压缩总线 + 共享白/粉噪缓冲重铸重拳/合环/冰甲/战号/传送门 SFX 与 `[3]` 八音盒水底 `1-4-3` 心跳 | 赛道 D · 音频手感 |

## 核心运行流与状态机
1. **启动**：`main.ts` 调用 `preloadAllAssets()` → 初始化 `GameWorld`、`CanvasRenderer`、`HudController` → 启动 `requestAnimationFrame`。
2. **输入与模拟**：鼠标/WASD 控制滑行方向，左键发动织步滑闪/蓄力重拳/射织针，右键统一发动武器雷切特技（闪电封口 / 闪现雷拳 / 雷切收线），`Space` 轻跃/蓄力冲锋。`GameWorld.update()` 依次处理顿帧（`hitstopTimer`）→ 冰刀位移与线轴采样 → `detectSelfLoop()` → `resolveClosedLoop()` → 魂线/刷怪预警/自动炮台/怪群碰线/弹幕与热区/波次与双 Boss 推进。
3. **阶段流转**：`title` → `playing`（第 1..N 波）⇄ `draft`（篝火拆件觉醒/升星/回血）→ `finale_p1`（山顶护她）→ `finale_p2_knot`（短线绕她封死结化冰雕）→ `finale_p3_heart`（全屏 `<3` 破晓）→ `victory`（心数归零先进入 `1.65s` `dying` 倒地熄灯演出，再由深靛幕布平滑切入 `gameover` 并附 `0.45s` 防误触输入锁，终局失败可从检查点重打）。
4. **双层输出**：Canvas 每帧重绘舞台与特效；DOM HUD 采用事件驱动 `onHudDirty` 全量渲染 + `0.15s` 轻量 `tickClockOnly()` 局部刷新数值；音频通过 `syncAudioSense()` 实时联动 `[3] 发条八音盒` 状态与伙伴数量。

## 常用已验证命令（均于本仓库实测通过）
- 单元测试：`npm test`（`vitest run`，`loopGeometry.test.ts` 4/4 + `perfGuard.test.ts` 6/6 + `musicDirector.test.ts` 8/8 + `gameWorld.test.ts` 53/53 + `stageEcology.test.ts` 7/7 + `titleScreen.test.ts` 5/5 + `defeatScreen.test.ts` 5/5 + `testAndPause.test.ts` 5/5，合计 93/93 通过）
- 类型检查与生产构建：`npm run build`（`tsc && vite build`，产出 `dist/`）
- 本地开发预览：`npm run dev`（`vite --port 5173`，多 worktree 可用 `npx vite --port 5174`）与生产构建预览 `npm run preview`
- Windows 单文件 Demo 打包与冒烟测试：`powershell -NoProfile -ExecutionPolicy Bypass -File scripts\build_demo_exe.ps1`（需先执行 `npm run build`）
- Worktree 管理：`npm run wt:list` / `npm run wt:new <branch>` / `npm run wt:sync <branch>` / `npm run wt:land <branch>` / `npm run wt:checkpoint <label>`
