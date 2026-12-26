# 项目知识库索引

> 新会话先读本文件与 [rules.md](./rules.md)，再按下方索引按需打开相关文档，避免盲目全仓扫描。

## 项目概览
- **一句话定位**：《Less Than Three (<3) // 小于三》（`less-than-three` v3.0），基于 TypeScript + Vite + Canvas 2D + WebAudio 的红毛线俯视溜冰画圈爆破肉鸽游戏。
- **项目形态**：`engineering`
- **长期目标**：交付高完成度、易上手且具备强视觉/情感反差的 1280×720 黑客松可玩成品（5 波风雪救援 + 3 波评委速通模式 + 山顶天文台三阶段终局战）。
- **当前阶段与短期规划**：
  - [已完成] **v4.5 木刻像素 UI 重塑 + 6 套三朝向行走精灵表 + 五夜难度阶梯 + 干花工坊（Spec 005 `Verified`，已落盘 `main`）**。
  - [已完成] **v4.6 Hades 式红毛线三形态武器 + 16 枚编织改件 3 选 1 + 4 组隐藏双元素共鸣 + 地形限时护盾与防崩坏数值体系（Spec 006 `Verified`，已线性 rebase 至最新 `main`）**：全员红色毛线（织环围巾 `1.0×` / 绷弦突进红拳 `0.85×` / 飞梭牵线织针 `0.75×`），通过加算池 + 独立双乘区硬上限杜绝数值崩坏，并完整继承 v4.5 UI 精修、立体灯柱/桥墩与 Boss 血条避让。
  - [已完成] **v4.7 三红毛线武器操控与风险收益重构（Spec 007 `Verified`，位于 `feat/gameplay-weapon-forms`）**：织环围巾拉升至 `1.20×` 顶格协同 + 默认 `2` 层破甲 + 一锅端阶梯收益并新增左键【织步滑闪】（终点/线段闭环即瞬斩闪烁并返 35% CD，否则定向冲锋）；绷弦红拳改为按住左键减速拉弦蓄力 → 松手定向 `110°` 窄扇形重拳 + 撞柱/保龄球撞怪破甲；飞梭织针改为纯 WASD 双摇杆走位 + 鼠标 360° 瞄准 + 右键随时一键秒扯（按针数 `0.48×~0.95×` 递增），已过 `19/19` 单测与生产构建。
  - [下一步] 实机试玩三武器手感后微调 CD/数值，或合入主干。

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

## 外部参考文档（仓库既有）
- [docs/GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md](../GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md)：v3.0 玩法总案（含部分未落地设想，现状以代码与 Spec 为准）。
- [docs/GIT_PARALLEL_WORKFLOW.md](../GIT_PARALLEL_WORKFLOW.md)：多 Agent / Git Worktree 四赛道防冲突协作指南。
- [docs/ART_PIPELINE_V3_RED_SCARF.md](../ART_PIPELINE_V3_RED_SCARF.md)：底图双态与绿幕切片资产管线说明。

## 项目级 Skills
- [.agents/skills/build-verify/SKILL.md](../../.agents/skills/build-verify/SKILL.md)：运行已验证的 `vitest` / `tsc` / `vite build` 与 `wt:*` 质量闸门检查。
