# 项目知识库索引

> 新会话先读本文件与 [rules.md](./rules.md)，再按下方索引按需打开相关文档，避免盲目全仓扫描。

## 项目概览
- **一句话定位**：《Less Than Three (<3) // 小于三》（`less-than-three` v3.0），基于 TypeScript + Vite + Canvas 2D + WebAudio 的红毛线俯视溜冰画圈爆破肉鸽游戏。
- **项目形态**：`engineering`
- **长期目标**：交付高完成度、易上手且具备强视觉/情感反差的 1280×720 黑客松可玩成品（5 波风雪救援 + 3 波评委速通模式 + 山顶天文台三阶段终局战）。
- **当前阶段与短期规划**：
  - [已完成] **v4.5 UI 全面重塑 + 6 套三朝向行走帧精灵表 + 五夜难度阶梯 + 干花工坊闭环（Spec 005 `Verified`）**：毙掉全部赛博黑框/虚线占位框/粗糙矢量圆，统一至「冬日木刻 × 黄铜发条」美学；6 张 3×2 多朝向行走帧精灵表 + 纯俯视怪 360° 平滑实转向；拉升五夜难度阶梯（守门小 Boss 极夜加时、真·冰丝封锁墙、薄冰裂隙、古桥真窄道）；干花实体掉落飞行 + 篝火独立【干花工坊】4 项真实扣费强化。已过 `14/14` 单测、生产构建、`impeccable` 零告警及两轮全舞台实机截图精修。
  - [下一步] 视实机游玩反馈继续微调终局节奏或打包发布。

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

## 外部参考文档（仓库既有）
- [docs/GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md](../GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md)：v3.0 玩法总案（含部分未落地设想，现状以代码与 Spec 为准）。
- [docs/GIT_PARALLEL_WORKFLOW.md](../GIT_PARALLEL_WORKFLOW.md)：多 Agent / Git Worktree 四赛道防冲突协作指南。
- [docs/ART_PIPELINE_V3_RED_SCARF.md](../ART_PIPELINE_V3_RED_SCARF.md)：底图双态与绿幕切片资产管线说明。

## 项目级 Skills
- [.agents/skills/build-verify/SKILL.md](../../.agents/skills/build-verify/SKILL.md)：运行已验证的 `vitest` / `tsc` / `vite build` 与 `wt:*` 质量闸门检查。
