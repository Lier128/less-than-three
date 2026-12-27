# 项目知识库索引

> 新会话先读本文件与 [rules.md](./rules.md)，再按下方索引按需打开相关文档，避免盲目全仓扫描。

## 项目概览
- **一句话定位**：《Less Than Three (<3) // 小于三》（`less-than-three` v3.0），基于 TypeScript + Vite + Canvas 2D + WebAudio 的红毛线俯视溜冰画圈爆破肉鸽游戏。
- **项目形态**：`engineering`
- **长期目标**：交付高完成度、易上手且具备强视觉/情感反差的 1280×720 黑客松可玩成品（5 波风雪救援 + 3 波评委速通模式 + 山顶天文台三阶段终局战）。
- **当前阶段与短期规划**：
  - [已完成] **v4.5~v5.5 玩法、六关生态、主题深化、性能首轮加固与三武器像素重塑（Spec 005~015 `Verified`）**。
  - [已完成] **v5.6~v6.1 全屏标题、清怪传送门、三武器 Boss 博弈、镜影多 Boss、三字心印与五幕终局（Spec 016~020 `Verified`）**。
  - [已完成] **v6.2 测试模式与电影级全屏标题落幕（Spec 021 `Verified`）**。
  - [已完成] **v6.3 性能根治与永久防回退门禁、传爱救援接力、轻量「心火萤光」随行、画面精简减噪与战斗打击感跃升（Spec 022 `Verified`）**。
  - [已完成] **v6.4 全屏冬夜熄灯战败界面重塑（Spec 023 `Verified`）**：Nano Banana 定制无字冬夜休眠画布 `defeat_bg.jpg` + `DefeatSceneRenderer` + 右侧无框端游战报（登顶星轨、构筑陈列、全键鼠导航）。
  - [已完成] **v6.5 全武器闪退根治、飞梭移速/线长平衡、人物死亡演出平滑过渡及全仓防卡顿体检（Spec 026 `Verified`）**。
  - [已完成] **v6.6 测试模式自选天赋/祝福全能工坊 & 全局「冬夜暂歇」退出切模式/切关菜单（Spec 024 `Verified`）**：Nano Banana 定制 4 套 16-bit 木刻黄铜像素 UI 资产（`test_bench_frame.png`、`pause_menu_frame.png`、`hud_exit_btn.png`、`test_bench_emblem.png`），支持开局前与局内热改全部 16 枚红线织法三阶、8 位同行旅人与 8 件信物祝福（附清晰视野开关），并在全模式常驻右上退出键与 `ESC` 真暂停切模式/切关菜单。
  - [已完成] **v6.7 整套情境音乐与战斗打击音效大升级（Spec 025 `Verified`）**：引入 9 轨经人工试听甄选的 PeriTune（CC-BY 4.0）情境 BGM（7 轨官方无缝 `_loop.mp3`：冬夜序曲 / 紧促初战 / 高危暴雪 / 高燃 Boss / 终局史诗 / 篝火温情 / 悲伤八音盒割爱 / 破晓重逢 / 战败挽歌），构建 `MusicDirector` 状态机、`BgmPlayer` 双轨交叉淡化与首尾静音修剪、防削波主总线 + 共享噪声缓冲打击 SFX，以及全界面常驻黄铜音控胶囊（`M` 快捷静音）。
  - [下一步] 全线特性已通过 93/93 单测 + `tsc && vite build` + `ego-browser` 实机压测与流畅度加固。

## 核心文档导航
| 文档 | 用途 | 何时阅读 |
| --- | --- | --- |
| [rules.md](./rules.md) | 负向约束、美术/玩法禁忌与 Git Worktree 红线 | **每次动手前必读** |
| [architecture.md](./architecture.md) | 已落地目录地图、模块职责、渲染/状态流与已验证命令 | 改结构、加模块或新接手时 |
| [decisions.md](./decisions.md) | 架构与版本演进决策（ADR）及已否决/废弃方案 | 质疑“为什么这么做”或想改选型前 |

## Spec 规范索引（持久化记忆）
| 编号 | 文档 | 状态 | 一句话说明 |
| --- | --- | --- | --- |
| 001 | [001-core-loop-roguelike.md](./specs/001-core-loop-roguelike.md) | `Implemented` | v3.0 核心溜冰画圈几何、感官拆件、伙伴连乘与山顶终局契约 |
| 002 | [002-topdown-visual-and-live-feedback.md](./specs/002-topdown-visual-and-live-feedback.md) | `Verified` | 俯视精灵、纯像素图标护符、杀怪涨线提速与刷怪预警 |
| 003 | [003-love-theme-expression.md](./specs/003-love-theme-expression.md) | `Verified` | 「我爱你」主题全流程显影、1-4-3 心跳/终局逐件归还与极薄贴底 HUD 精修 |
| 004 | [004-v4-arenas-builds-monsters-finale.md](./specs/004-v4-arenas-builds-monsters-finale.md) | `Verified` | v4.0 多场景地形、6 大混搭流派（含弃线铁拳）、新怪/小 Boss 与机器人三幕交互终局 |
| 005 | [005-ui-redesign-monster-anim-difficulty-flowers.md](./specs/005-ui-redesign-monster-anim-difficulty-flowers.md) | `Verified` | v4.5 冬日木刻/黄铜发条 UI 重塑、3 朝向行走帧精灵表、五夜难度阶梯与干花工坊闭环 |
| 006 | [006-hades-weapons-relics-and-balance.md](./specs/006-hades-weapons-relics-and-balance.md) | `Verified` | v4.6 Hades 式红毛线三武器、16 枚编织改件 3 选 1、隐藏双元素共鸣、地形限时护盾与防崩坏数值 |
| 007 | [007-weapon-forms-rework.md](./specs/007-weapon-forms-rework.md) | `Verified` | v4.7 织环织步滑闪闭环瞬斩 + 一锅端收益、绷弦蓄力窄扇形重拳、飞梭纯双摇杆与右键秒收 |
| 008 | [008-hex-augment-draft-and-flower-economy.md](./specs/008-hex-augment-draft-and-flower-economy.md) | `Verified` | v4.7 按夜数固定节奏海克斯三阶抽卡、Banana 定制卡框与 16 图标、防崩坏干花经济与天赋淬炼升阶 |
| 009 | [009-stage-ecology-and-terrain.md](./specs/009-stage-ecology-and-terrain.md) | `Verified` | v5.0 六大关卡生态分池、敌我双向地形玩具、9 新生态怪、双新小 Boss 与独立第 5 夜绝岭舞台 |
| 010 | [010-love-theme-depth-and-companions.md](./specs/010-love-theme-depth-and-companions.md) | `Verified` | v5.1 8 位旅人专属像素形象、知音割爱求助与 1.75s 原地剥离演出、8 感官强差异、全程 `<3` 伏笔与 P3 双向画心 |
| 011 | [011-stability-perf-and-hover-stop.md](./specs/011-stability-perf-and-hover-stop.md) | `Verified` | v5.1.1 闪退根因修复、零 `ctx.filter` 离屏渲染与 HUD 提速、鼠标悬停平稳停驻不转圈 |
| 012 | [012-finale-boss-craft-animations-and-vfx.md](./specs/012-finale-boss-craft-animations-and-vfx.md) | `Verified` | v5.2 终局高难双阶段 Boss 战、全图 Boss/怪物/机器人质感形象与动作及高爽感特效体系 |
| 013 | [013-full-roster-directional-sheets.md](./specs/013-full-roster-directional-sheets.md) | `Verified` | v5.3 补齐剩余 6 套 3×2 多朝向行走精灵表、均衡四象限切换与方向感知 3D 遮挡叠层 |
| 014 | [014-weave-arts-and-dual-track-keepsake-synergy.md](./specs/014-weave-arts-and-dual-track-keepsake-synergy.md) | `Verified` | v5.4 红线织法命名重塑、6 大双色织鸣与「知音专精 × 跨界染色」双轨信物羁绊 |
| 015 | [015-weapon-visuals-and-scarf-cleanup.md](./specs/015-weapon-visuals-and-scarf-cleanup.md) | `Verified` | v5.5 清除突兀短红绳、定制三武器高清像素精灵并升级绷弦巨拳/飞梭悬针/织环绕梭 3D 分层演出 |
| 016 | [016-opening-title-screen.md](./specs/016-opening-title-screen.md) | `Verified` | v5.6 全屏活态冬夜开局标题界面、Nano Banana 无字主视觉/像素徽标与三视图行前整备 |
| 017 | [017-portal-progression-perf-and-boss-duels.md](./specs/017-portal-progression-perf-and-boss-duels.md) | `Verified` | v5.7 清怪开启破晓传送门、GPU 级渲染性能优化与全 5 大 Boss 攻防博弈重构 |
| 018 | [018-all-weapons-duel-counterplay.md](./specs/018-all-weapons-duel-counterplay.md) | `Verified` | v5.8 全三武器（织环/绷弦/飞梭）专属攻防绝技与全图 5 大精英三武器统一方向/拼招博弈 |
| 019 | [019-combat-overhaul-mirror-boss-topdown-ui-polish.md](./specs/019-combat-overhaul-mirror-boss-topdown-ui-polish.md) | `Verified` | v6.0 多 Boss/镜像自我对决、受击与护盾清晰化、去 1~8 栏/右键雷切、全怪 360° 俯视与 UI 文案精修 |
| 020 | [020-love-theme-npc-living-and-finale-polish.md](./specs/020-love-theme-npc-living-and-finale-polish.md) | `Verified` | v6.1 「我爱你」三字心印全流程外显、8 位活态随行 NPC 动作气泡、镜影对白与山顶终局五幕深度精修 |
| 021 | [021-test-mode-and-cinematic-ending.md](./specs/021-test-mode-and-cinematic-ending.md) | `Verified` | v6.2 测试模式自由选关/无敌开关与通关全屏标题浮现→渐隐→游戏结束电影落幕 |
| 022 | [022-perf-hardening-love-relay-ui-trim-and-combat-juice.md](./specs/022-perf-hardening-love-relay-ui-trim-and-combat-juice.md) | `Verified` | v6.3 性能根治与防回退门禁、传爱救援接力、轻量心火萤光随行、画面精简与战斗爽感跃升 |
| 023 | [023-defeat-screen-redesign.md](./specs/023-defeat-screen-redesign.md) | `Verified` | v6.4 Nano Banana 全屏冬夜熄灯战败场景与无框端游化战报（登顶星轨/构筑陈列/键鼠菜单） |
| 024 | [024-test-mode-build-editor-and-exit-menu.md](./specs/024-test-mode-build-editor-and-exit-menu.md) | `Verified` | v6.6 Nano Banana 测试模式全能天赋/祝福工坊（局内热改）与全局退出切模式/切关菜单 |
| 025 | [025-music-and-audio-system-overhaul.md](./specs/025-music-and-audio-system-overhaul.md) | `Verified` | v6.7 9 轨情境分流 BGM、双轨无缝交叉淡化、防削波噪声分层打击 SFX 与常驻黄铜音控胶囊 |
| 026 | [026-shuttle-balance-crash-death-anim-and-perf.md](./specs/026-shuttle-balance-crash-death-anim-and-perf.md) | `Verified` | v6.5 全武器闪退根治、飞梭移速/线长限制、1.65s 死亡动作平滑过渡与 GPU 画布回收/零内联虚线体检 |

## 外部参考文档（仓库既有）
- [docs/GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md](../GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md)：v3.0 玩法总案（含部分未落地设想，现状以代码与 Spec 为准）。
- [docs/GIT_PARALLEL_WORKFLOW.md](../GIT_PARALLEL_WORKFLOW.md)：多 Agent / Git Worktree 四赛道防冲突协作指南。
- [docs/ART_PIPELINE_V3_RED_SCARF.md](../ART_PIPELINE_V3_RED_SCARF.md)：底图双态与绿幕切片资产管线说明。

## 项目级 Skills
- [.agents/skills/build-verify/SKILL.md](../../.agents/skills/build-verify/SKILL.md)：运行已验证的 `vitest` / `tsc` / `vite build` 与 `wt:*` 质量闸门检查。
