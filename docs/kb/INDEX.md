# 项目知识库索引

> 新会话先读本文件与 [rules.md](./rules.md)，再按下方索引按需打开相关文档，避免盲目全仓扫描。

## 项目概览
- **一句话定位**：《Less Than Three (<3) // 小于三》（`less-than-three` v3.0），基于 TypeScript + Vite + Canvas 2D + WebAudio 的红毛线俯视溜冰画圈爆破肉鸽游戏。
- **项目形态**：`engineering`
- **长期目标**：交付高完成度、易上手且具备强视觉/情感反差的 1280×720 黑客松可玩成品（5 波风雪救援 + 3 波评委速通模式 + 山顶天文台三阶段终局战）。
- **当前阶段与短期规划**：
  - [已完成] **v4.5 木刻像素 UI 重塑 + 6 套三朝向行走精灵表 + 五夜难度阶梯 + 干花工坊（Spec 005 `Verified`）**。
  - [已完成] **v4.6 Hades 式红毛线三形态武器 + 16 枚编织改件 + 4 组隐藏双元素共鸣 + 地形限时护盾与防崩坏数值体系（Spec 006 `Verified`）**。
  - [已完成] **v4.7 三红毛线武器操控与风险收益重构（Spec 007 `Verified`）**：织环【织步滑闪】闭环瞬斩 + 一锅端收益、绷弦蓄力窄扇形重拳 + 撞柱/保龄球破甲、飞梭纯 WASD 双摇杆 + 右键随时秒扯。
  - [已完成] **v4.7 海克斯三阶全屏抽卡仪式 + Nano Banana 定制卡框与 16 枚天赋图标 + 防崩坏干花经济（Spec 008 `Verified`）**：按夜数固定节奏白银/鎏金/棱彩三阶大卡、单卡重随、每夜至多 1 只「衔花精英」与篝火天赋淬炼升阶。
  - [已完成] **v5.0 六大关卡生态大重构（Spec 009 `Verified`）**：拆散全明星大乱炖怪池，实现 6 大舞台独立生态怪群（+9 专属怪 +2 新守门小 Boss：裂湖寒螭 & 永冬雪崩巨像 + 独立第 5 夜「绝岭风雪前哨」双态底图）与全 6 关敌我双向地形机关（全三武器兼容）。
  - [下一步] 实机游玩全量融合后的 v5.0 成品并视反馈微调数值或打包发布。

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
| 008 | [007-hex-augment-draft-and-flower-economy.md](./specs/007-hex-augment-draft-and-flower-economy.md) | `Verified` | v4.7 按夜数固定节奏海克斯三阶抽卡、Banana 定制卡框与 16 图标、防崩坏干花经济与天赋淬炼升阶 |
| 009 | [006-stage-ecology-and-terrain.md](./specs/006-stage-ecology-and-terrain.md) | `Verified` | v5.0 六大关卡生态分池、敌我双向地形玩具、9 新生态怪、双新小 Boss 与独立第 5 夜绝岭舞台 |

## 外部参考文档（仓库既有）
- [docs/GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md](../GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md)：v3.0 玩法总案（含部分未落地设想，现状以代码与 Spec 为准）。
- [docs/GIT_PARALLEL_WORKFLOW.md](../GIT_PARALLEL_WORKFLOW.md)：多 Agent / Git Worktree 四赛道防冲突协作指南。
- [docs/ART_PIPELINE_V3_RED_SCARF.md](../ART_PIPELINE_V3_RED_SCARF.md)：底图双态与绿幕切片资产管线说明。

## 项目级 Skills
- [.agents/skills/build-verify/SKILL.md](../../.agents/skills/build-verify/SKILL.md)：运行已验证的 `vitest` / `tsc` / `vite build` 与 `wt:*` 质量闸门检查。
