---
name: build-verify
description: 运行本项目（Less Than Three / WEIPAI）的标准单测、TypeScript 类型检查、Vite 生产构建及 Git Worktree 合流前自检流程。改完代码准备自测、提交或合入 main 前触发。
---

# 项目构建与验证流程（WEIPAI）

## 1. 环境前提
- 技术栈：TypeScript `^5.6.3` + Vite `^5.4.10` + Vitest `^2.1.4`（纯前端 ESM，无后端依赖）。
- 终端环境：Windows PowerShell 5.1（不支持 `&&` / `||`，请用 `;` 并检查 `$LASTEXITCODE`）。

## 2. 标准验证命令（均已实测通过）
1. **快速单测（几何与核心纯函数）**：
   ```powershell
   npm test
   ```
   对应 `vitest run`，核验 `src/math/loopGeometry.test.ts` 等全部测试通过。
2. **严格类型检查 + 生产构建**：
   ```powershell
   npm run build
   ```
   对应 `tsc && vite build`，校验 TypeScript `strict: true` 零报错并输出至 `dist/`。
3. **本地开发服务器预览**：
   ```powershell
   npm run dev
   ```
   默认监听 `5173` 端口；若在并行 worktree 中同时预览，改用 `npx vite --port 5174` 避免端口冲突。

## 3. Worktree 并行合流前检查
- 查看当前所有工作树状态：`npm run wt:list`
- 大改动或整合前打存档点：`npm run wt:checkpoint <label>`
- 线性合流到 `main`（自动执行 `rebase` → `npm test` → `npm run build` → `--ff-only` 合并并清理）：
  ```powershell
  npm run wt:land <branch>
  ```

## 4. 失败排查红线
- **切勿**在子 worktree 中直接删 `node_modules` 目录或裸跑 `npm install`（子 worktree 的 `node_modules` 是指向主仓的 Windows Junction，需独立装包前先执行 `cmd /c rmdir node_modules`）。
- 若 `wt:land` 因 `main` 脏工作区或共享红线文件（`src/types.ts`、`src/main.ts`、`package.json`）冲突中止，先整理提交或解决冲突后再重跑 `npm test` 与 `npm run build`。
