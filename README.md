# Less Than Three (<3) · 小于三

> 一款基于 **TypeScript + Vite + 原生 Canvas 2D + WebAudio** 的冬夜俯视溜冰红毛线动作肉鸽游戏（当前交付版本 **v6.7**）。

你扮演胸口只有不到三格热能的发条信使 `UNIT-143`，披着一条实时物理采样的红毛线围巾，在冬夜冰面上滑行、绕圈、救下受困旅人。每一夜破晓的篝火旁，你都可以把身上的感官信物（煤油灯、调色盘、八音盒、水晶镜、怀表、日记本、羊皮图、钢笔）交出去，换取更强的构筑联动——但你的世界也会真的随之变暗、褪成黑白素描、声音沉进水底、文字化作密文，直到踏上山顶天文台，把最后一块 `<3` 留给沉睡的她。

![Less Than Three (<3) 开局主画面](./submission/screenshots/01_title_live.png)

| 项目属性 | 说明 |
| --- | --- |
| 当前版本 | **v6.7**（基线包 `less-than-three@3.0.0`） |
| 在线试玩 | [https://lier128.github.io/less-than-three/](https://lier128.github.io/less-than-three/)（免安装，桌面浏览器直开） |
| 离线 Demo | [`submission/LessThanThree-Demo-Win.exe`](./submission/LessThanThree-Demo-Win.exe)（Windows 免安装单文件，约 33.2 MB） |
| 账号与网络 | 无需注册或登录，无后端依赖，离线可玩 |
| 画面与架构 | `1280×720` 逻辑画布（自适应缩放），零外部游戏引擎依赖（主 JS 构建包 `193.6 kB gzip`） |
| 自动化测试 | **8 组测试套件 / 93 项单元测试**（含渲染性能防回退静态门禁）全部通过 |

---

## 快速开始（三种运行方式）

### 方式一：在线直接游玩（最快捷）

使用现代桌面浏览器（Chrome / Edge / Firefox 最新版）直接打开：

> **在线地址**：[https://lier128.github.io/less-than-three/](https://lier128.github.io/less-than-three/)

无需注册或登录，加载完成后任意点击或按键即可解锁情境音乐与音效。

### 方式二：Windows 一键免安装运行（离线 Demo）

1. 下载或克隆本仓库后，直接双击运行 [`submission/LessThanThree-Demo-Win.exe`](./submission/LessThanThree-Demo-Win.exe)。
2. **环境要求**：Windows 10 / 11（依赖系统内置 .NET Framework 4.x，无需安装 Node.js 或 Python，无需联网）。
3. **运行原理**：启动器会将内置的完整生产构建（138 份静态资源）加载至内存，并在本机 `127.0.0.1` 随机空闲端口起一个零权限本地静态服务（完整支持音频 `Range 206` 分段请求），自动通过 Microsoft Edge 或 Google Chrome 的独立应用窗口（`1280×720`）打开游戏；若系统未安装上述浏览器或进程转交已有窗口，将自动在默认浏览器打开游戏并弹出轻量本地控制窗。关闭窗口后服务自动退出并清理临时浏览器配置目录。

### 方式三：跨平台源码本地运行（Windows / macOS / Linux）

**前置环境**：[Node.js](https://nodejs.org/) `18+`（含 `npm`），以及任意现代桌面浏览器（推荐 Chrome / Edge / Firefox 最新版）。

```bash
# 1. 克隆仓库并进入目录
git clone https://github.com/Lier128/less-than-three.git
cd less-than-three

# 2. 安装依赖
npm install

# 3. 启动本地开发服务器（默认监听 5173 端口）
npm run dev
```

启动后在浏览器打开 `http://localhost:5173/` 即可游玩（点击任意位置或按键后自动解锁 WebAudio 音乐与音效）。

> 若希望以生产压缩包模式运行，可依次执行：
>
> ```bash
> npm run build
> npm run preview
> ```
>
> 然后打开终端输出的本地预览地址（通常为 `http://localhost:4173/`）。**请勿直接双击 `dist/index.html`（`file://` 协议）打开**，否则浏览器同源策略会拦截 MP3 情境音乐加载。

---

## 推荐体验路线

| 体验目标 | 预计耗时 | 入口与玩法建议 |
| --- | --- | --- |
| **快速体验 / 评审验收** | 3–5 分钟 | 主菜单进入「**测试模式**」→ 任选 6 大关卡（推荐第 4 夜看镜影自战，或第 6 关直达山顶终局）→ 切至「天赋·织法」「祝福·旅人」自由配装或开无敌 → 局内按 `B` 随时热改构筑、按 `ESC` 切关或切模式 |
| **浓缩完整流程** | 8–12 分钟 | 主菜单进入「**三夜速览终局**」→ 依次打通雪镇广场、暗裂冰湖、极夜钟楼古桥与山顶天文台，完整体验织法抽卡、篝火割爱与终局五幕 |
| **标准远征体验** | 18–25 分钟 | 主菜单进入「**踏上雪夜远征**」→ 选择三武器之一，按五夜生态阶梯推进至山顶天文台 |

---

## 操作说明

| 按键 | 功能说明 |
| --- | --- |
| `鼠标移动` / `WASD` / `方向键` | 冰面滑行移动（**飞梭**形态下固定键盘走位、鼠标独立 360° 瞄准） |
| `鼠标左键` | **织环**：织步滑闪瞬切闭环；**绷弦**：轻点三连快拳 / 长按蓄力窄扇形重拳；**飞梭**：发射红线穿透织针 |
| `鼠标右键` | 统一触发武器雷切特技：**织环**闪电封口 / **绷弦**闪现雷拳 / **飞梭**一键收线并附带雷切超载 |
| `Space` | 轻跃闪避 / 长按蓄力破阵冲锋（终局第二幕按提示长按卸载 `<3` 核心） |
| `ESC` | 全模式呼出或关闭「**冬夜暂歇**」真暂停菜单（冻结物理与计时，支持重开、切关、切模式、回主画面） |
| `B` | **测试模式**局内随时开关「自选天赋与祝福」全能工坊（工坊内 `Tab` 切页、`G` 切无敌、`Enter` 应用） |
| `M` | 全局快捷静音 / 取消静音（也可点击常驻黄铜音控胶囊调节 BGM / SFX 独立音量） |
| `↑` `↓` / `Enter` / `R` | 标题菜单、暂停菜单与战败界面的全键盘导航与快速重开 |

---

## 核心玩法与特色

### 1. 三把红毛线武器

| 武器形态 | 核心风格 | 特色机制与 Boss 博弈 |
| --- | --- | --- |
| **织环 · 冰舞围巾** | 绕圈破阵 · 软墙兜怪 | 实时轨迹自交闭合爆发，天然 2 层破甲；左键【织步滑闪】瞬切闭环，贴身擦弹触发【完美织闪】反切正面盾 |
| **绷弦 · 缠臂红拳** | 蓄力重击 · 撞墙控场 | 轻点快拳 + 长按 `110°` 窄扇形蓄力重轰，把敌人砸向灯柱/围墙/同伴触发眩晕崩甲；满蓄黄金窗触发【炽弦刚拳】短霸体拼招 |
| **飞梭 · 牵线织针** | 双摇杆拉扯 · 背后扯线 | `WASD` 滑行 + 鼠标 360° 钉针（`340px` 射程 / `390px` 绷断），正面盾会弹针，需绕背钉针再右键猛扯红线破防，配【五针织网】可弹反 Boss 核心球 |

### 2. 感官割爱与双轨羁绊

- **8 件可卸载感官信物**：煤油灯（视野/黑夜）、调色盘（全彩/黑白素描）、发条八音盒（原声/水底低通与 `1-4-3` 心跳）、占星水晶镜（清澈视野/霜雾隧道）、金色怀表（计数与冷却/计数变为 `??`）、羽毛日记本（稳健抓地/惯性漂移）、手绘羊皮图（清晰预警/预警淡化）、白羽钢笔（完整文字/星象密文且只保留「我爱你她暖心 `<3`」可读）。
- **平权双轨羁绊**：「♥ 知音专精」（送出旅人最渴望信物，`+1★` 并解锁专属被动）与「✦ 跨界染色」（将信物按旅人元素染色并更容易点亮双色织鸣，含 56 组跨界台词）。
- **16 枚三阶红线织法 & 6 大双色织鸣**：白银 → 鎏金 → 棱彩三阶成长，干花支持单卡重随与每夜限购补给；双色织鸣（霓虹烈焰 / 超导碎甲 / 热胀融裂 / 极光连爆 / 雪崩引力 / 碎冰重锤）要求**至少两个独立来源**，结合封顶加算增伤池避免中后期数值崩坏。

### 3. 六大生态关卡与强敌博弈

每张舞台拥有独立刷怪池与可双向反利用的地形机关，清光刷怪预算后开启「破晓传送门」：

1. **第 1 夜 · 暖灯雪镇广场**：传火灯塔与雪堆互动，守关强敌「苍灯镇守」。
2. **第 2 夜 · 冰封松林驿站**：松林双灯柱火索与撞柱震雪，守关强敌「吞火霜兽」（连火包圈反烹破甲）。
3. **第 3 夜 · 暗裂冰湖**：3 套轮转极风带与易碎薄冰冰窟，守关强敌「裂湖寒螭」。
4. **第 4 夜 · 极夜钟楼古桥**：窄桥坠桥缺口、整点巨钟摆锤与齿轮加速盘，双压轴强敌「裁缝蛛王」+「镜影 · `UNIT-143Ω`」（切换模拟三把红毛线武器与你镜像对决）。
5. **第 5 夜 · 绝岭风雪前哨**：白化暴雪周期、3 座暖能信标与定向雪崩，双强敌同台「永冬雪崩巨像」+「双镰行刑官」。
6. **终夜 · 山顶星穹天文台**：三阶段「永冬时钟圣像」（嵌冰巨拳、双反向零度射线、三镜星辰透镜反击）与五幕交互式破晓结局。

### 4. 情境音频、实机表现与性能防线

- **9 轨情境 BGM 与防削波音效**：由 `musicDirector.ts` 随 10 类情绪状态自动调度，通过 WebAudio 双轨等功率交叉淡化与首尾静音自动修剪实现零间隙循环，并联动 `[3]` 八音盒低通与 `1-4-3` 心跳。
- **全屏端游化视觉与性能门禁**：活态冬夜标题、全屏熄灯战报、电影级通关落幕与 `1.65s` 倒地熄灯死亡过渡；全渲染管线禁用 `ctx.filter` / `ctx.shadowBlur` / 叠层 `backdrop-filter`，离屏 `<canvas>` LRU 缓存原地复用封顶，并由 `src/render/perfGuard.test.ts` 永久巡检防回退。

---

## 测试、构建与打包

> 提示：以下多行命令同时兼容 **Windows PowerShell 5.1**、CMD、macOS 与 Linux 终端（PowerShell 5.1 不支持 `&&` 串联，建议逐行执行）。

```bash
# 运行全部 8 组测试套件 / 93 项单元测试（含性能防回退静态门禁）
npm test

# TypeScript 严格类型检查 + Vite 生产构建（输出至 dist/）
npm run build

# 本地预览生产构建（dist/）
npm run preview
```

### 重新打包 Windows 单文件 Demo（`.exe`）

若修改源码后需要重新生成 `submission/LessThanThree-Demo-Win.exe`：

1. **前置要求**：Windows 环境（内置 `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`）、已执行 `npm run build` 生成 `dist/`，以及本机 Python 环境中已安装 `Pillow`（`pip install pillow`，用于将徽章 PNG 转为多尺寸 `.ico`）。
2. 在仓库根目录执行：

```powershell
npm run build
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\build_demo_exe.ps1
```

脚本会自动编译 `scripts/demo_launcher/Program.cs` 并内嵌压缩后的 `dist/`，随后拉起 `--smoke-test` 自动校验 HTML、JS/CSS 与 MP3 `Range 206` 分段响应。

### 开发者调试预览参数（仅 `npm run dev` 生效）

在开发模式下，可在浏览器地址后附加 `?preview=<场景名>` 直达特定验收状态，例如：`stage1`~`stage5`、`mirror_duel`、`finale`、`finale_p3`、`test_bench_ingame`、`pause_menu`、`gameover_rich`、`victory_title`、`draft` 等（完整列表见 [`src/main.ts`](./src/main.ts)）。

---

## 目录结构与相关文档

```text
.
├── src/
│   ├── main.ts            # 启动预加载、输入映射、rAF 主循环与容错护栏
│   ├── types.ts           # 核心数据契约与状态类型
│   ├── math/              # 实时轨迹精确求交、闭环判定与心形多边形几何
│   ├── data/              # 三武器、16 织法、6 双色织鸣、8 旅人 8 信物、6 关生态
│   ├── game/              # 主状态机、结算乘区、Boss/怪物 AI、双向机关与五幕终局
│   ├── render/            # 11 层 Canvas 2D 管线、围巾贴图、多朝向精灵、离屏缓存与性能门禁
│   ├── audio/             # 音乐导演状态机、双轨无缝 BGM 播放器与压限合成音效引擎
│   ├── ui/ & styles/      # 标题、战斗 HUD、篝火整备、测试工坊、暂停菜单、战败战报与音控栏
├── public/assets/         # 12 张双态底图、78 份精灵图、17 份像素 UI、16 织法图标与 9 轨 BGM
├── scripts/               # 资产绿幕抠图切片脚本、Worktree 协作工具与单文件 Demo 启动器源码
├── submission/            # Windows 免安装 Demo、项目说明文档与实机截图
└── docs/kb/               # 持久化架构文档、决策记录（ADR）、开发红线与 26 份 Spec 规范
```

- 详细产品规格与设计说明：[`submission/LessThanThree-项目说明文档.md`](./submission/LessThanThree-%E9%A1%B9%E7%9B%AE%E8%AF%B4%E6%98%8E%E6%96%87%E6%A1%A3.md) · [`PDF 版`](./submission/LessThanThree-%E9%A1%B9%E7%9B%AE%E8%AF%B4%E6%98%8E%E6%96%87%E6%A1%A3.pdf)
- 项目架构地图与知识库索引：[`docs/kb/INDEX.md`](./docs/kb/INDEX.md) · [`docs/kb/architecture.md`](./docs/kb/architecture.md)
- 背景音乐完整曲目与授权署名：[`public/assets/audio/CREDITS.md`](./public/assets/audio/CREDITS.md)

---

## 常见问题排查

- **进入游戏后没有声音？** 现代浏览器要求用户产生首次交互（任意点击或按键）后才允许解锁 WebAudio；如仍无声，请按 `M` 检查是否静音，或展开左上/右下角黄铜音控胶囊确认 BGM/SFX 音量滑条。
- **直接双击 `dist/index.html` 页面打不开或无音乐？** 浏览器禁止 `file://` 协议通过 `fetch` 加载本地音频与 ESM 模块，请使用 `npm run preview` 或直接运行 `submission/LessThanThree-Demo-Win.exe`。
- **Windows 首次运行 `LessThanThree-Demo-Win.exe` 弹出 SmartScreen 提示？** 因该独立可执行文件未附带商业代码签名证书，点击「更多信息」→「仍要运行」即可，或直接使用方式一在线访问 / 方式三源码运行。
- **Windows PowerShell 5.1 中执行 `npm install && npm run dev` 报错？** Windows PowerShell 5.1 不支持 `&&` 语法，请分行执行，或使用 `;` 分隔（`npm install; npm run dev`）。

---

## 技术栈与素材授权

- **技术栈**：TypeScript 5.6 · Vite 5.4 · HTML5 Canvas 2D · WebAudio API · Vitest 2.1
- **音乐授权**：游戏内全部 9 轨情境背景音乐选用 **Sei_M / PeriTune**（[peritune.com](https://peritune.com/)）免费素材，遵循 **Creative Commons Attribution 4.0 International (CC BY 4.0)** 署名许可协议，详见 [`public/assets/audio/CREDITS.md`](./public/assets/audio/CREDITS.md)。
