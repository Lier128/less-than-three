# AGENTS.md

<!-- project-kb:start -->
## 项目知识库协议（project-kb）

- **新会话起手**：先读 `docs/kb/INDEX.md` 与 `docs/kb/rules.md`；再按本次任务仅按需读取相关的 `docs/kb/specs/` 与 `docs/kb/architecture.md`，不要盲目全仓扫描。
- **规范优先（SDD + TDD）**：涉及多文件功能或新实验阶段前，先在 `docs/kb/specs/` 落盘规范与可验证验收标准，再写代码；做完后将 Spec 状态更新为 `Implemented` / `Verified` 并持久保留，不删除。
- **收尾同步（防过期）**：完成实质改动或切新会话前，必须以实际文件/`git diff` 为准同步更新对应 Spec、`architecture.md`、`decisions.md`；本轮踩到的具体坑或错误模式，立即提炼为一条“不要做 X”写入 `docs/kb/rules.md`。
- **文档纪律**：只记已核实事实与决策原因，不贴大段易变源码；保持 `docs/kb/INDEX.md` ≤ 80 行。
<!-- project-kb:end -->
