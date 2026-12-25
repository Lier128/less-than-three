# Spec 规范目录说明

本目录存放项目各核心模块与阶段性改造的持久化规范（SDD + TDD）。

## 命名与生命周期
- 文件命名：`NNN-<kebab-slug>.md`（如 `003-charge-dash-and-wave1-balance.md`）。
- 状态流转：`Draft` → `In Progress` → `Implemented` / `Verified` →（若被取代）`Superseded by NNN`。
- **持久化原则**：功能落地或实验完成后**不删除** Spec，更新状态并回填“实现备注与偏差”，同时更新 `docs/kb/INDEX.md`。
- **内容边界**：只写目标、范围/非目标、契约、验收标准与偏差，不粘贴大段易变源码。
