# 《Less Than Three (<3) // 小于三》Git 与多 Agent 并行开发工作流

> 本规范基于实战经验（参考弓月禾《git 是啥，怎么用 git 并行开发？》核心思路），并结合本项目 **TypeScript + Vite + Canvas + WebAudio** 的真实目录结构落地。目标：让单人配合多 AI Agent、或黑客松多人协作时，都能**高频存档不丢进度、多线并行互不打架、提交历史干净成直线**。

---

## 一、 核心原则（5 条铁律）

1. **`main` 永远保持可运行（Checkpoint 基线原则）**
   - `main` 上的每一个提交都必须通过 `npm test` 与 `npm run build`。
   - 首个可玩版本已打上里程碑存档 Tag：`v3.0.0-mvp`；任何大改前随时可打 Checkpoint，改崩 1 秒回退。
2. **新需求 / 实验一律开独立分支 + `git worktree`**
   - 不要在同一个目录里反复 `git checkout` 切分支——那会导致正在干活的 AI Agent 工作区突然被换走而互相踩踏。
   - 用 `git worktree` 在同级目录 `../WEIPAI-worktrees/<分支目录>` 派生独立工作目录，多个 Agent 或多个开发窗口可**物理隔离、真正同时开工**。
3. **先按模块边界解耦分工，再并行**
   - 改动范围不重叠的分支，合入 `main` 时**零冲突直接接续**；若必须修改共享契约文件（见下表红线区），先在 `main` 上做一次小提交定好接口，再派生各并行分支。
4. **冲突交给 AI 解，合入默认用 `rebase` 保持直线历史**
   - 当分支开发完成准备合入，而 `main` 已被前一个分支推进时：先在子 worktree 执行 `rebase main` → 若有冲突直接交给 AI 分析来源并解决 → 再快进（`--ff-only`）合回 `main`，提交历史保持清晰的一条直线。
   - 仅当需要显式保留某次大型里程碑的分叉轨迹时，才指定 `-Strategy merge`。
5. **用完即焚，清理废弃 worktree**
   - 分支合入 `main`（或实验被废弃）后，用 `wt:remove` 或 `wt:merge -Cleanup` 立即销毁该 worktree 目录，保持磁盘与分支列表清爽。

---

## 二、 WEIPAI 模块解耦分工表（防冲突地图）

当你要同时开启 2~4 个分支/Agent 并行开发时，按下面 4 条主赛道切分文件所有权，冲突率可降到接近 0：

| 并行赛道 | 推荐分支命名 | 独占文件范围 | 典型任务 |
| --- | --- | --- | --- |
| **赛道 A · 玩法与数值** | `feat/gameplay-<任务>` | `src/game/gameWorld.ts`<br>`src/game/loopResolver.ts`<br>`src/data/roguelikeData.ts`<br>`src/math/loopGeometry.ts`<br>`src/math/loopGeometry.test.ts` | 新怪物 AI、新伙伴绳结/零件词条、波次节奏、几何判定与单测 |
| **赛道 B · 视觉与渲染** | `feat/render-<任务>` | `src/render/canvasRenderer.ts`<br>`src/render/assets.ts`<br>`public/assets/**`<br>`scripts/process_assets.py` | 粒子特效、全彩剪裁光效、Boss 演出、贴图替换与素材切片 |
| **赛道 C · UI/HUD 与样式** | `feat/ui-<任务>` | `src/ui/hud.ts`<br>`src/styles/stardew.css`<br>`index.html` | 顶部状态栏、篝火三选一抽卡面板、绳结拖拽排序、星象盲打 UI |
| **赛道 D · 音频与手感反馈** | `feat/audio-<任务>` | `src/audio/soundEngine.ts` | 八音盒旋律轨道、水底闷响滤波、连乘升调音效 |
| **文档与工程脚本** | `docs/<主题>` / `chore/<任务>` | `docs/**`、`scripts/worktree.ps1` | 策划案、工作流文档、自动化工具 |

> **⚠️ 共享契约红线文件**：`src/types.ts`、`src/main.ts`、`package.json`
> - 尽量不要让两个并行 worktree 同时改 `src/types.ts` 或 `src/main.ts`。
> - 若多个功能依赖新字段/新事件，先在 `main` 上做一笔小提交（例如 `refactor(types): add snowstorm state fields`），再把所有活跃 worktree 执行 `npm run wt:sync <分支名>` 同步基线。

### 分支命名约定
- `feat/<模块>-<简短英文>`：新功能（如 `feat/gameplay-boss-phase2`、`feat/render-snow-particles`）
- `fix/<模块>-<简短英文>`：修 Bug（如 `fix/ui-draft-click-area`）
- `exp/<简短英文>`：探索性原型实验（不满意直接 `wt:remove -Force` 丢弃）
- `docs/<简短英文>` / `chore/<简短英文>`：文档或工程配置

---

## 三、 一键命令速查（已内置于 `package.json`）

本项目已提供 `scripts/worktree.ps1` 并绑定 npm 快捷命令：

### 1. 查看所有工作树与状态
```powershell
npm run wt:list
```

### 2. 开启多个并行开发工作树（0 秒共享 `node_modules`）
```powershell
# 示例：同时派 3 个 AI Agent / 开 3 个终端并行干活
npm run wt:new feat/gameplay-new-enemy
npm run wt:new feat/render-loop-glow
npm run wt:new feat/ui-knot-drag
```
脚本会自动在 `..\WEIPAI-worktrees\<分支目录>` 创建独立目录，并通过 Windows Junction 秒级挂载主仓的 `node_modules`（不占额外磁盘，立刻能跑 `npm test` 和 `vite`）。

> **多窗口同时预览不撞端口**：主仓默认用 `5173`，各 worktree 启动预览时指定不同端口即可同屏对比：
> ```powershell
> cd ..\WEIPAI-worktrees\feat-render-loop-glow
> npx vite --port 5174
> ```

### 3. 同步最新 `main`（将分支基线 `rebase` 到最新主干）
当 A 分支已合入 `main`，B 分支准备收尾前执行：
```powershell
npm run wt:sync feat/render-loop-glow
```

### 4. 验收测试 + 线性合入 `main` + 自动清理工作树
```powershell
# 一键合流并清理（推荐）：rebase 到最新 main -> 自动跑 vitest + tsc + vite build -> fast-forward 直线合入 -> 自动删除 worktree 与旧分支
npm run wt:land feat/render-loop-glow

# 若想合入后暂时保留 worktree 继续迭代：
npm run wt:merge feat/render-loop-glow

# 若希望显式保留分支汇合节点（非直线 merge 策略，在 PowerShell 中直接调用脚本传开关）：
.\scripts\worktree.ps1 merge feat/render-loop-glow -Strategy merge -Cleanup
```

### 5. 放弃实验 / 手动清理工作树
```powershell
# 正常移除已合入或干净的工作树：
npm run wt:remove feat/render-loop-glow

# 强制丢弃未合入的原型实验：
.\scripts\worktree.ps1 remove exp/try-crazy-shader -Force
```
> 脚本会先安全解绑 `node_modules` Junction 再移除工作树，**绝不会误删主仓的 `node_modules`**。

### 6. 随时打一个 Checkpoint（游戏存档点）
```powershell
npm run wt:checkpoint before-boss-rework
# 改崩了想秒回档：
git reset --hard cp-before-boss-rework
# 回到最初可玩 MVP：
git reset --hard v3.0.0-mvp
```

---

## 四、 遇到合并冲突时：交给 AI 的标准三步法

当 `wt:sync` 或 `wt:merge` 提示 `Rebase paused due to merge conflicts` 时，不要慌、不要手抠 `<<<<<<<` 标记：

1. **在发生冲突的 worktree 目录中把问题直接丢给 AI**，附上下方提示词：
   > “我在把当前分支 `rebase` 到最新 `main` 时发生了冲突。请先运行 `git status` 和 `git diff` 检查冲突文件，分别理解 `main` 已有改动与当前分支的意图，在不破坏 `main` 既有功能的前提下整合两侧逻辑，然后运行 `npm test` 和 `npm run build` 验证通过。”
2. **确认 AI 修复并验证通过后，继续 rebase**：
   ```powershell
   git add <已解决的文件>
   git rebase --continue
   ```
3. **重新执行合入**（回到主仓 `main`）：
   ```powershell
   npm run wt:land <分支名>
   ```
> 如果发现方向错了想取消这次 rebase，随时运行 `git rebase --abort` 即可无损退回冲突前状态。

---

## 五、 依赖变更特别提示

- 常规改代码/美术/音频时，worktree 共享主仓的 `node_modules` Junction，无需重复 `npm install`。
- 如果某个分支**确实需要安装或升级 npm 依赖**，请先在该 worktree 内解绑 Junction 再独立安装，避免改动主仓依赖树：
  ```powershell
  cmd /c rmdir node_modules
  npm install
  ```
