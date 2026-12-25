# 项目知识库索引

> 新会话先读本文件与 [rules.md](./rules.md)，再按下方索引按需打开相关文档，避免盲目全仓扫描。

## 项目概览
- **一句话定位**：《Less Than Three (<3) // 小于三》（`less-than-three` v3.0），基于 TypeScript + Vite + Canvas 2D + WebAudio 的红毛线俯视溜冰画圈爆破肉鸽游戏。
- **项目形态**：`engineering`
- **长期目标**：交付高完成度、易上手且具备强视觉/情感反差的 1280×720 黑客松可玩成品（5 波风雪救援 + 3 波评委速通模式 + 山顶天文台三阶段终局战）。
- **当前阶段与短期规划**：
  - [进行中] `main` 工作区已完成俯视角程序化精灵、纯像素图标护符牌、杀怪魂线实时成长、破冰即刻入队与 1.25s 刷怪预警改造（已过单测与构建，**尚未提交**）。
  - [进行中] 并行 worktree 分支 `feat/gameplay-balance-and-charge-dash` 已提交 3 笔蓄力冲刺与首波数值平衡改动，待与 `main` 当前工作区改动整合合流。
  - [下一步] 落盘/提交 `main` 当前改版 → 同步并合流 `feat/gameplay-balance-and-charge-dash` → 补充终局与核心结算单测及手感打磨。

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
| 002 | [002-topdown-visual-and-live-feedback.md](./specs/002-topdown-visual-and-live-feedback.md) | `In Progress` | 俯视精灵、纯像素图标护符、杀怪涨线提速与刷怪预警（待提交并合流） |

## 外部参考文档（仓库既有）
- [docs/GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md](../GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md)：v3.0 玩法总案（含部分未落地设想，现状以代码与 Spec 为准）。
- [docs/GIT_PARALLEL_WORKFLOW.md](../GIT_PARALLEL_WORKFLOW.md)：多 Agent / Git Worktree 四赛道防冲突协作指南。
- [docs/ART_PIPELINE_V3_RED_SCARF.md](../ART_PIPELINE_V3_RED_SCARF.md)：底图双态与绿幕切片资产管线说明。

## 项目级 Skills
- [.agents/skills/build-verify/SKILL.md](../../.agents/skills/build-verify/SKILL.md)：运行已验证的 `vitest` / `tsc` / `vite build` 与 `wt:*` 质量闸门检查。
