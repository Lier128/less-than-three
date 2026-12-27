# Spec 023 · v6.4 全屏冬夜熄灯战败界面重塑（Nano Banana 定制场景 + 端游化布局）

- **状态**：`Verified`
- **日期**：`2026-12-27`
- **目标版本**：`v6.4`
- **关联文件**：
  - `public/assets/defeat_bg.jpg`（Nano Banana 定制 16:9 无字冬夜休眠主视觉）
  - `scripts/process_defeat_assets.py`
  - `src/render/defeatSceneRenderer.ts`
  - `src/render/canvasRenderer.ts`
  - `src/ui/defeatScreen.ts`
  - `src/styles/defeatScreen.css`
  - `src/ui/hud.ts`
  - `src/ui/hudModals.ts`
  - `src/main.ts`
  - `src/ui/defeatScreen.test.ts`

---

## 1. 背景与痛点诊断
在 Spec 016（全屏冬夜标题页）与 Spec 021（全屏电影落幕）陆续完成去弹窗化改造后，唯独 `phase === 'gameover'` 仍停留在旧版居中弹窗（`.banana-defeat-modal` + `modal_defeat_frame.png`），存在明显的“AI 网页模板”违和感：
1. **SaaS 仪表盘四宫格**：并排 4 个等宽圆角 KPI 小框（`0 / 0枚 / 0 / 3/5`），前期战败满屏为 0 时尤显机械；
2. **圆角提示盒硬塞“残语 + 小贴士”**：把角色台词与新手攻略揉进一个带边框的段落盒里，像后台系统的 Alert 提示条；
3. **居中木框套壳 + 残余战斗 HUD**：居中小木框盖在冻结战场上，且左上心灯/护符与右上月晷在战败态仍未隐藏；
4. **全员居中堆叠与表单按钮**：缺乏真实肉鸽独立游戏的空间旅途感、本局构筑实感与端游键鼠无缝操作。

---

## 2. 核心设计契约

### 2.1 Nano Banana 定制 16-bit 像素战败主视觉（`public/assets/defeat_bg.jpg`）
与 `public/assets/title_bg.jpg` 形成完整镜像呼应，统一 16-bit 星露谷/蔚蓝系手绘像素质感：
- **左侧 52% 情感主景**：同一主角发条信使 `UNIT-143`（黄铜圆头、单根天线、背后发条与红线轴、斜挎皮包、长条手织红围巾）静静跪坐休眠在月光覆雪山坡旁，肩头覆着薄霜；长红围巾温柔盘护着雪地里那盏黄铜煤油灯，灯芯火苗微弱闪烁成将熄未熄的暖琥珀余烬并飘起一缕细烟；左上远景可见雪山之巅的星穹天文台与微弱极光，提醒玩家“她仍在山顶等待”。
- **右侧 48% 静谧留白**：深靛冬夜星空与低矮暗影松林剪影，严禁任何文字、水印、木框或 UI 元素，天然承托右侧无框端游战报与操作菜单。

### 2.2 全屏活态熄灯画布（`src/render/defeatSceneRenderer.ts` + `src/render/canvasRenderer.ts`）
- `CanvasRenderer.render()` 在 `world.phase === 'gameover'` 时短路切入 `DefeatSceneRenderer.render(ctx, world, timeSec)`，不透出冻结杂乱的战斗怪物与飘字，同时在 `HudController` 中隐藏全部战斗 HUD（与 `title` / `victory` 保持一致）。
- 零 `ctx.filter` / 零 `ctx.shadowBlur` 轻量活态演出：三层景深慢速像素飘雪、雪地提灯像素峰值锚点 `(484, 593)` 微弱余烬呼吸晕光与偶发飘升的暖金余星/像素细烟、远山天文台极微弱闪烁与右侧平滑可读性夜幕压暗。

### 2.3 去模板化游戏战报与端游交互布局（`src/ui/defeatScreen.ts` + `src/styles/defeatScreen.css`）
借鉴《Hades》《Slay the Spire / FTL》《Hollow Knight》《Frostpunk》的独立端游设计语言，全面去除居中木框、四宫格卡片与圆角提示盒：
1. **无框右侧自适应编辑排版（`width: clamp(356px, 41.5%, 510px)`，全分辨率锁定在右侧星空净空内）**：
   - **眉标与主标题**：低调状态眉标（像素空心灯 + `UNIT-143 · 发条暂歇` + 右对齐 `world.stage.summitDistanceLabel`）+ 宽字距静谧大字 `心 灯 暂 熄` + 单行落点副题 + 细红金渐变分割线。
   - **「登顶星轨」旅途进度轴**：横向绘制本局完整登顶路线（五夜模式 6 节点：`雪镇 → 松林 → 冰湖 → 古桥 → 绝岭 → 山顶`；三夜速览 4 节点：`雪镇 → 冰湖 → 古桥 → 山顶`），暖金点亮已走过的夜、绯红双环标精确钉出倒下的站点、冷霜虚线指向远方山顶 `✦`。
   - **无框黄铜细线数据铭文**：以极简等宽数字（`tabular-nums`）横排关键记录（`驱散寒影` / `最炽暖光` / `红线织法` / `同行旅人`），零圆角小卡边框与底色块。
   - **本局构筑实物陈列**：直观展示手持武器像素徽章与名称、习得的红线织法像素图标（带阶位细边）及已结伴的同行旅人像素精灵（附 `10px` 像素信物宝石与双色织鸣标签）。
   - **一句极简左引线残语**：以 `2px` 暖绯红细左竖线承托一句克制的角色低语（无框、无系统日志括号、无多行攻略白盒）。
   - **端游左滑指针菜单**：复用标题页交互基因，竖排清晰操作项（终局战败优先置顶 `回到山顶重守`；常规首选 `重新点亮心灯`，次选 `返回主画面`），支持鼠标悬停反馈与全套键盘导航（`↑/↓/W/S` 切换焦点、`Enter/Space` 确认、`R` 立即重开、`Esc` 返回主画面）。
   - **边角轻量信息**：左下以深靛暗丸承托单行实操提示（保证雪地高对比可读）；右下显示 `[↑↓] 选择` `[R] 快速重燃` `[ESC] 主画面` 端游键帽。

---

## 3. 验收标准（TDD + 视觉巡检）
- [x] Nano Banana 产出 `public/assets/defeat_bg.jpg` 经视觉查图确认：零文字/水印/UI 框、左侧 `UNIT-143` + 红围巾 + 将熄提灯 + 远山天文台画风与 `title_bg.jpg` 高度统一，右侧留白纯净适合排字。
- [x] `world.phase === 'gameover'` 时战斗 HUD 完全退场，Canvas 渲染活态冬夜熄灯场景，DOM 渲染全屏无弹窗端游战败界面（彻底告别 `.banana-defeat-modal`、四宫格 KPI 卡与圆角提示盒）。
- [x] 支持常规五夜、三夜速览、山顶终局（含「回到山顶重守」）、测试模式与 `pen` 失字感官（保留「我爱你」），完整覆盖键盘 `↑/↓/W/S/Enter/Space/R/Esc` 与按钮点击事件（保留 `#btn-retry-same`、`#btn-retry-finale`、`#btn-back-title` 且杜绝重复触发）。
- [x] 新增单元测试 `src/ui/defeatScreen.test.ts`（4/4）与全量 `npm test`（74/74）、`npm run build` 全部通过。
- [x] 实机 `ego-browser` 全画幅截图核验（第 1 夜 0 构筑战败、第 4 夜多构筑多旅人战败、山顶终局战败），验证零重叠、零截断、零遗留战斗 HUD 及 `ArrowDown` / `KeyR` / `#btn-back-title` 实机交互闭环。
- [x] 同步更新 `docs/kb/{INDEX,architecture,decisions,rules}.md` 并将 Spec 023 标记为 `Verified`。
