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
  - [已完成] **v5.1 「我爱你」主题全流程深化、感官割爱强反馈与 8 位旅人专属像素形象（Spec 010 `Verified`）**：生成 8 位旅人独立 16-bit 精灵（告别全员小男孩）、重构篝火知音求助与 1.75s 原地感官剥离剧场、补齐全部 8 件信物强感官差异、植入全程 `<3` 伪故障伏笔 / 山顶里程极光 / 5 句出厂测试录音 / 结余干花春绽 / 终局 P3 双人镜像画心。
  - [已完成] **v5.1.1 闪退根因修复、渲染/HUD 性能优化与鼠标悬停停驻（Spec 011 `Verified`）**：消除每帧 `ctx.filter` 切换、1/4 分辨率暗夜遮罩与离屏柔光缓存、围巾渲染与战斗 HUD 零重建提速、多段碰线重复击杀与 `while` 角度死循环加固，以及近光标平稳刹车停驻不转圈。
  - [已完成] **v5.2 终局高难双阶段 Boss 战、全图 Boss/怪物与机器人精细动作质感及爽感特效体系（Spec 012 `Verified`）**：山顶终局升级为双阶段多招式「永冬时钟圣像」（取消倒计时逃课、3 层永冬冰甲、防空圈白嫖、55% 血裂甲暴走 + 零度扫射射线 + 真实体温反噬）；通过 Nano Banana 全面重绘升级终局 Boss 一/二阶段、独立悬浮巨拳、裁缝蛛王、吞火霜兽 3×2 行走表、霜铃歌者 3×2 行走表、霜壳战犀与棱镜炮台；为全部 21 种敌怪/Boss 与 `UNIT-143` 实装专属关节/发条/压弯残影动画及多形态物理粒子、分叉落雷、月牙拳风、冲击速度线与弹性跳字。
  - [已完成] **v5.3 全场全图鉴多朝向旋转视角补全（Spec 013 `Verified`）**：补齐最后 6 套 3×2（正/侧+镜像/背 × 2 帧）高精细行走精灵表（永冬雪崩巨像、镜像残躯 `UNIT-089`、报时铜傀、风雪唤潮者、冰刃滑行者、滚雪球小妖），连同 9 种纯俯视 360° 实转向怪实现除山顶终局大 Boss 外全图鉴 20/20 动态多朝向覆盖，并升级均衡四象限切换与方向感知 3D 遮挡叠层。
  - [已完成] **v5.4 「红线织法」命名重塑、6 大双色织鸣与「知音专精 × 跨界染色」双轨信物羁绊（Spec 014 `Verified`）**：全仓去「海克斯」化统一为白银/鎏金/棱彩【织法】与 6 大【双色织鸣】（强制双独立来源防单卡自亮，补齐【雪崩引力】【碎冰重锤】【极光连爆】），取消知音白送干花霸权，实装 8 组知音专精、跨界载体染色/`[E]` 瞬发旅人连携、全 8 件信物星级缩放与篝火三维角标预览。
  - [已完成] **v5.5 清除突兀短红绳、三武器高辨识度像素样式升级与篝火弹窗排版精修（Spec 015 `Verified`）**：彻底移除角色身后多余僵直短红绳与重叠假发条；新增三把武器专属 16-bit 像素精灵（缠红线黄铜机械重拳套、黄铜红玉织梭长针、鎏金织梭挂坠）并实装前后纵深分层渲染，同步重构篝火赠礼木框留白与精简文案。
  - [已完成] **v5.6 全屏沉浸式冬夜开局标题界面与定制美术重塑（Spec 016 `Verified`）**：Nano Banana 新生无字 16:9 冬夜像素主视觉图与透明像素标题徽标、活态冬夜飘雪/灯塔/提灯呼吸光晕标题画布，以及「主屏 → 行前整装三武器 → 旅途手记」全键鼠无弹窗开局体验。
  - [已完成] **v5.7 清怪破晓传送门、GPU 级渲染/顿帧性能优化与全 Boss 攻防博弈重构（Spec 017 `Verified`）**：告别倒计时切关改为有限怪群全歼开启破晓传送门入下关；根治 `willReadFrequently` CPU 软画布回传与每帧汉字粗描边/全屏渐变/CSS 模糊卡顿；重调 1→5 夜曲线与绷弦红拳手感和防无限控死韧性，为全 5 大 Boss 实装正面格挡反击/绕背弱点/黄金拼招/弹反核心球与终局嵌冰巨拳博弈。
  - [已完成] **v5.8 全三武器（织环 / 绷弦 / 飞梭）与全图 Boss/精英双向攻防博弈体系（Spec 018 `Verified`）**。
  - [已完成] **v6.0 战斗难度与多 Boss（含镜像自我）大升级、受击/护盾清晰化、键位精简、全怪俯视 360° 旋转与 UI/文案精修（Spec 019 `Verified`）**：新增提灯狱卒/镜像自我 UNIT-143Ω/霜镰行刑官 3 只新 Boss 与 2 种精英怪，终局圣像升格 3 阶段（5800 血 + 双射线）；根治隐形免伤与漏判伤害，重做高可见度织绒护盾；移除 1~8 技能栏与右键慢放并将原 `[E]` 雷切迁至鼠标右键；26 份 Nano Banana 俯视旋转精灵与 UI 资产落地并完成去 AI 味润色。
  - [下一步] 全线特性已验证通过（57/57 单测 + `tsc && vite build` + 实机浏览器 5 视图零报错验收），已推送至 GitHub。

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

## 外部参考文档（仓库既有）
- [docs/GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md](../GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md)：v3.0 玩法总案（含部分未落地设想，现状以代码与 Spec 为准）。
- [docs/GIT_PARALLEL_WORKFLOW.md](../GIT_PARALLEL_WORKFLOW.md)：多 Agent / Git Worktree 四赛道防冲突协作指南。
- [docs/ART_PIPELINE_V3_RED_SCARF.md](../ART_PIPELINE_V3_RED_SCARF.md)：底图双态与绿幕切片资产管线说明。

## 项目级 Skills
- [.agents/skills/build-verify/SKILL.md](../../.agents/skills/build-verify/SKILL.md)：运行已验证的 `vitest` / `tsc` / `vite build` 与 `wt:*` 质量闸门检查。
