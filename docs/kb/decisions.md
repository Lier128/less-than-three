# 历史决策记录（Decisions）

> 按时间倒序记录关键架构、玩法与工程取舍，明确“选了什么、排除了什么、为何如此”。

## 2026-12-25 | 3/4 俯视程序化精灵 + 纯像素图标体系，替代侧视贴纸与系统 Emoji（当前 `main` 未提交改动）
- **背景**：v3.0 初始 MVP 在俯视冰场上贴 2D 侧视静态 PNG 角色/怪物存在明显透视违和感，红毛线从身体中心生硬拉出；且 HUD 与挂件使用系统默认 Emoji，与 16-bit 蜜糖橡木美术风格割裂。
- **决定**：新增 `src/render/topDownSprites.ts`（高俯视程序化绘制背负旋转线轴的主角、冰刀划痕、史莱姆、双钳张合剪刀蟹、冰灵、冰封晶柱与石砌篝火）与 `src/render/pixelIcons.ts`（`12×12` 像素矩阵图标），并在 HUD 中以立体木雕护符牌取代简陋圆圈；仅保留终局 `sleeping_girl.png`、`boss_colossus.png` 与 4 张双态舞台 JPG。
- **排除方案**：重新逐帧手绘/AI 生成多方向俯视精灵表（黑客松时间成本高且绿幕裁切易出现边缘锯齿与风格漂移）。
- **影响范围**：`src/render/topDownSprites.ts`、`src/render/pixelIcons.ts`、`src/render/canvasRenderer.ts`、`src/ui/hud.ts`、`src/styles/stardew.css`、`docs/kb/specs/002-topdown-visual-and-live-feedback.md`。

## 2026-12-25 | 破冰即刻入队 + 杀怪魂线实时成长 + 1.25s 破冰预警（当前 `main` 未提交改动）
- **背景**：初版 MVP 中救下居民要等波次结束才能感受到效果，战斗内缺少肉眼可见的即时变强反馈，且边缘刷怪可能贴脸造成不公平掉心；鼠标追踪在靠近光标时容易原地打转。
- **决定**：
  1. 绕冰晶画圈救下伙伴后立即作为未镶嵌信物（`keepsakeId: null`）的护符跳上围巾参战，波次结束篝火整备再镶嵌信物觉醒；
  2. 杀怪爆出 `FlyingThread` 飞回背部线轴，实时增长围巾长度并最高提速 `+48%`；
  3. 刷怪先出 `1.25s` 收缩破冰预警法阵（`SpawnTelegraph`）再实体化；
  4. 改用高角速度追踪（`28 rad/s` / `11.5 rad/s`）与近光标/急弯减速压弯。
- **排除方案**：维持仅靠波次间拆件增长线长与延迟入队（局内前 40 秒正反馈偏弱）。
- **影响范围**：`src/game/gameWorld.ts`、`src/game/loopResolver.ts`、`src/types.ts`、`src/data/roguelikeData.ts`。

## 2026-12-25 | 采用 Git Worktree 四赛道隔离 + 线性 Rebase 合流工作流
- **背景**：黑客松冲刺需要同时推进玩法数值、视觉渲染、UI 与音频，单目录切分支会导致多 AI Agent 互相覆盖工作区。
- **决定**：编写 `scripts/worktree.ps1` 与 `docs/GIT_PARALLEL_WORKFLOW.md`，以 `../WEIPAI-worktrees/` 物理隔离工作树，用 Windows Junction 秒级共享 `node_modules`，合入 `main` 前强制执行 `rebase` + `npm test` + `npm run build` 并以 `--ff-only` 保持直线提交历史；首个可玩基线打标 `v3.0.0-mvp`。
- **排除方案**：单目录频繁 `git checkout` 切分支，或每个 worktree 独立 `npm install`（耗时且占空间）。
- **影响范围**：`scripts/worktree.ps1`、`package.json`（`wt:*` 脚本）、`docs/GIT_PARALLEL_WORKFLOW.md`。

## 2026-12-25 | v3.0 玩法大转型：从 7×7 战棋转为红毛线溜冰画圈爆破肉鸽
- **背景**：早期 v1.0（`320×180` 终端风）与 v2.0（`7×7` 格子推怪战棋）上手门槛偏高、短视频前 3 秒视觉张力不够直接。
- **决定**：全面转型为实时溜冰红毛线自交画圈爆破肉鸽（`docs/GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md`），保留 v2.0 的星露谷冬日暖色蜜糖橡木美学与“拆出自身感官信物赠予伙伴”的核心情感结构，并以 Canvas `ctx.clip()` 在黑白/星夜底图上撕开圈内全彩世界。
- **排除方案**：继续打磨 v2.0 `7×7` 回合制战棋（`docs/GDD_FINAL_Less_Than_Three.md`、`docs/GAMEPLAY_RULES_FINAL_V2.md` 已归档为历史参考，不再作为当前实现依据）。
- **影响范围**：全仓 `src/` 与 `public/assets/` 舞台底图。

## 2026-12-25 | 混合双层前端架构（无引擎 Canvas 2D + DOM HUD + 纯 WebAudio）
- **背景**：48 小时黑客松需极速迭代、清晰中文排版与可实时试听的感官滤镜联动，且需支持 `vitest` 纯逻辑单测。
- **决定**：核心几何与状态拆离至纯 TS 模块，舞台用原生 Canvas 2D（`1280×720`），菜单/卡片/快捷键栏用语义化 DOM + CSS 蜜糖橡木材质，音频全部由 WebAudio API 程序化合成（零外部音频素材加载风险）。
- **排除方案**：引入 Phaser / PixiJS / Unity WebGL（构建重、中文木框 UI 排版繁琐、增加调试成本）。
- **影响范围**：`vite.config.ts`、`package.json`、`src/` 全体模块。
