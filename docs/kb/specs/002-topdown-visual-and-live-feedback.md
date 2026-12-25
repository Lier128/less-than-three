# Spec 002: 3/4 俯视视觉重制、像素护符 HUD 与即时正反馈闭环

- **状态**：`In Progress`（代码已落地于 `main` 工作区且通过测试/构建，待提交并与 `feat/gameplay-balance-and-charge-dash` 合流）
- **更新日期**：2026-12-25
- **关联决策/代码**：`src/render/topDownSprites.ts`、`src/render/pixelIcons.ts`、`src/render/canvasRenderer.ts`、`src/ui/hud.ts`、`src/styles/stardew.css`、`src/game/gameWorld.ts`、`src/game/loopResolver.ts`、`src/types.ts`、`src/data/roguelikeData.ts`

## 1. 目标与背景
解决 `v3.0.0-mvp` 初版实机游玩暴露的四类核心体感与视觉短板：
1. 俯视冰场混用侧视 PNG 贴纸、红线从角色肚子出线，透视违和；
2. HUD 与围巾挂件使用系统默认 Emoji 且信息密度不足；
3. 救下居民需等到波次结束才生效、局内缺少杀怪实时成长反馈、刷怪易无预警贴脸；
4. 光标靠近角色时转向迟滞打转，首波缺乏零打断实景引导。

## 2. 范围与非目标（Out of Scope）
- **包含**：
  - `src/render/topDownSprites.ts`：高俯视程序化主角（背负旋转毛线轴 + `getPlayerSpoolAnchor()`）、冰刀双轨划痕、史莱姆、张合双钳剪刀蟹、雪花冰灵、冰封晶柱居民、石砌篝火（含红线靠近 `120px` 借火电弧提示）。
  - `src/render/pixelIcons.ts`：18 枚 `12×12` 纯像素图标（8 信物 + 8 伙伴 + 干花 + 线轴），全面替换系统 Emoji。
  - `src/ui/hud.ts` & `src/styles/stardew.css`：左上角 5 槽立体木雕黄铜护符牌（展示像素图标、名称、`shortStat` 胶囊、镶嵌信物宝石与星级）及线长/冰刀增速实时胶囊。
  - 玩法即时反馈：破冰救下伙伴立即以 `keepsakeId: null` 入队参战（波次整备时镶嵌觉醒）；杀怪掉落 `FlyingThread` 飞向线轴实时增加线长（`+14/+16/+36px`）与滑行移速（最高 `+48%`）；`1.25s` 收缩破冰刷怪预警 `SpawnTelegraph`；角速度极速转向（`28` / `11.5 rad/s`）；Wave 1 三步实景引导（`tutorialStep: 0→1→2→3`）。
- **不包含**：
  - 蓄力无敌冲刺与首波怪物数值再平衡（由独立分支 `feat/gameplay-balance-and-charge-dash` 推进，需单独整合）。
  - 替换终局 `boss_colossus.png` 与 `sleeping_girl.png`。

## 3. 设计与接口契约
- **新增数据结构（`src/types.ts`）**：
  - `BoundKnot.keepsakeId: KeepsakeId | null`（破冰即刻入队为 `null`，篝火整备镶嵌后变为具体 `KeepsakeId`）。
  - `CompanionDef.shortStat: string`（用于护符牌高可读胶囊显示）。
  - `SpawnTelegraph`、`FlyingThread`、`SkateTrack`、`TutorialStep`（`0 | 1 | 2 | 3`）。
- **渲染锚点契约**：
  - `GameWorld` 采样红线与飞入魂线目标统一调用 `getPlayerSpoolAnchor(player, playerVel)`，确保视觉线轴与物理拖尾无缝衔接。
- **高频 HUD 刷新契约**：
  - `HudController.tickClockOnly()` 每 `0.2s` 原地更新 `#clock-timer-val`、`#clock-sub-val`、`#live-spool-growth`，不触发整树 DOM 重建。

## 4. 验收标准（TDD / 验证清单）
- [x] `npm test` 全部通过（3/3）。
- [x] `npm run build`（`tsc && vite build`）零错误通过。
- [ ] 将当前 `main` 工作区 9 个变更文件整理并提交为干净基线提交。
- [ ] 核查并整合 `feat/gameplay-balance-and-charge-dash` 分支（注意两侧均改动了 `src/types.ts`、`gameWorld.ts`、`canvasRenderer.ts`、`hud.ts`）。

## 5. 实现备注与偏差（待完成后补全）
- 2026-12-25 初始化知识库时，本 Spec 对应代码均已在 `main` 工作区实测可构建，但尚未执行 `git commit`；合流 `feat/gameplay-balance-and-charge-dash` 前务必先落盘提交并打 Checkpoint（`npm run wt:checkpoint`）。
