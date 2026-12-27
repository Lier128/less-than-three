# Spec 026 · 全武器闪退根治、飞梭移速/线长平衡、人物死亡动作演出平滑过渡及全仓防卡顿体检

- **状态**：`Verified`
- **日期**：`2026-12-27`
- **目标版本**：`v6.5`
- **关联文件**：
  - `src/types.ts`
  - `src/data/buildTree.ts`
  - `src/game/gameWorld.ts`
  - `src/game/weaponActions.ts`
  - `src/game/loopResolver.ts`
  - `src/game/finaleDirector.ts`
  - `src/audio/soundEngine.ts`
  - `src/render/canvasRenderer.ts`
  - `src/render/topDownSprites.ts`
  - `src/render/stageAndVfxRenderer.ts`
  - `src/render/defeatSceneRenderer.ts`
  - `src/render/stageEcologyRenderer.ts`
  - `src/render/bossRenderer.ts`
  - `src/render/titleSceneRenderer.ts`
  - `src/render/vfxRenderer.ts`
  - `src/render/spriteCache.ts`
  - `src/render/npcAndLoveRenderer.ts`
  - `src/ui/hud.ts`
  - `src/ui/defeatScreen.ts`
  - `src/styles/defeatScreen.css`
  - `src/main.ts`
  - `src/game/gameWorld.test.ts`
  - `src/ui/defeatScreen.test.ts`
  - `src/render/perfGuard.test.ts`

---

## 1. 背景与用户反馈
1. **全武器莫名其妙闪退 + 飞梭过强**：
   - **过强**：飞梭双摇杆原拥有 100% 满速无转向惩罚（`288px/s`）且未吃冰湖动态风带/雪堆/暴雪减速；单针射程高达 `495~580px`，钉地/钉怪后更无任何最大红线长度限制（可横跨全图拉出上千像素收割线）；此外飞针命中存活敌人后设置 `pinnedEnemyId` 却未停止飞行，导致一针穿透整排怪后瞬移回怪身上。
   - **全武器（织环 / 绷弦 / 飞梭）莫名其妙闪退根因**：
     1. **离屏 GPU `<canvas>` 淘汰泄漏（真·标签页/GPU 进程崩溃主因）**：`popupBitmapCache`（每次不重复伤害数字都会建新画布）、`woodPillCache`、`speechBubbleCache`、`glowStampCache` 在 LRU 淘汰时只做 `Map.delete()` 却未复用或清空旧画布，战斗持续数分钟即可在 Windows Chromium GPU 进程堆积数百个孤立离屏纹理导致 OOM/崩溃闪退；
     2. **0ms 硬切 `gameover` + 键盘连发穿透（伪闪退回主画面/丢局主因）**：心灯归零瞬间 0ms 切入 `gameover`，`hud.ts` 的战败 `keydown` 未过滤 `e.repeat` 且无输入缓冲锁，激战中按住 `W/S` + `Space` 会在数毫秒内把焦点移到「返回主画面」或「重开」并确认，体感如同突然闪退；
     3. **浏览器导航/右键/焦点与未捕获事件异常**：鼠标侧键（`button >= 3`）未拦截易触发浏览器后退退页、`contextmenu` 仅绑在 `canvas`、DOM 按钮点击后残留焦点被 `Space` 误触、输入监听器缺少 `try/catch` 且未监听 `contextlost`/`contextrestored`；
     4. **飞梭专项崩溃/状态缺陷**：`mousePos` 重合出线口生成零速幽灵针、`five_needle_loom` 绊索边遍历 `world.enemies` 边修改数组、棱彩 3 阶绊索每段对 `enemyProjectiles` 做 O(N²) 弹反与重复 filter、`addSparkStacks` 缺少递归深度守卫、`shuttleMoveVel` 缺少 `Number.isFinite` 自愈、终局转 P2 漏清 `tetheredNeedles`、致命扣血同帧仍继续执行后续波次推进。
2. **人物死亡过渡过于生硬**：
   - 心灯归零瞬间硬切战败画面，缺乏受击倒地、发条停摆与心灯熄灭的动作演出缓冲。
3. **防卡顿全面复检**：
   - 完成上述改动后，对渲染循环、飞梭红线/绊索热路径、粒子/跳字/离屏缓存与数组 GC 分配做全面体检，确保高强度战斗依然流畅不掉帧。

---

## 2. 技术方案与硬契约

### 2.1 飞梭闪退根治与稳定性加固
1. **全链路防误触与浏览器退页拦截（`src/main.ts` / `src/ui/hud.ts` / `src/ui/defeatScreen.ts`）**：
   - `window` 层阻止游戏区域 `contextmenu`（仅放行表单控件），拦截鼠标侧键（`button >= 3`）`mousedown`/`auxclick` 防止浏览器后退离开页面，禁止 `ArrowUp/Down/Left/Right` 滚动；
   - 开局/切波/点击画布时主动 `blur()` 已聚焦按钮，杜绝按 `Space` 轻跃误触按钮；
   - `hud.ts` 对标题/战败键盘事件统一过滤 `e.repeat`，并为 `gameover` 增加 **`0.45s` 输入缓冲锁（`defeatInputLockTimer`）**，杜绝临死操作穿透战败菜单。
2. **飞梭逻辑与异常自愈加固（`src/game/weaponActions.ts` / `src/game/gameWorld.ts` / `src/game/loopResolver.ts` / `src/game/finaleDirector.ts`）**：
   - `fireShuttleNeedle` 当光标距出线口 `< 4px` 时退回使用 `world.playerAngle` 作为发射方向，杜绝零速幽灵针；
   - 飞针命中存活敌人立即置 `state = 'pinned'`（击杀时保持穿透），彻底修复穿透多怪后瞬移回怪的 bug；
   - `updateShuttleNeedles` 中绊索伤害改用快照安全遍历，棱彩 3 阶绊索改用原地紧缩 + O(1) 标记消除每段 O(N²) 弹反与重复数组分配；
   - `shuttleMoveVel` 与每根针坐标加入 `Number.isFinite` 护栏；`addSparkStacks` 增加 `sparkChainDepth <= 6` 递归栈防爆守卫；玩家进入 `dying` 时立即中止当帧后续爆发副作用；终局转 P2 同步清空 `tetheredNeedles`。

### 2.2 飞梭移速与红线长度平衡削弱
1. **移速削弱与牵线张力（`src/game/gameWorld.ts`）**：
   - 飞梭基础滑行移速下调至 **`0.86×`**（相比织环/常态明显收敛，杜绝无脑全图风筝）；
   - 场上存在已射出/钉住织针时，按在场针数施加牵线张力阻力 **`-4% / 针`（最高 `-14%`）**，右键收线后立即卸除张力恢复灵动；
   - 统一接入全 6 关地形移动物理（`sampleWindVectorAt` 动态风带与暴雪、雪堆减速、松林灯索提速、山顶 `herPos` 温柔身位保护）。
2. **单针射程与最大牵线长度上限（`src/game/weaponActions.ts` / `src/render/stageAndVfxRenderer.ts`）**：
   - 新增 `getShuttleMaxCastDist(world)` 与 `getShuttleMaxTetherLength(world)`：
     - 单针射程收紧为 **`340px`**（`five_needle_loom` 鎏金 `385px` / 棱彩 `410px`）；
     - 织针最大红线牵引长度上限为 **`390px`**（`five_needle_loom` 鎏金 `435px` / 棱彩 `465px`）；
   - 当主角与任一在场织针的距离超过 `maxTetherLength` 时，该针红线因张力过载**崩断脱钩**（溅起火花并轻提示 `红线绷断`），无法跨全图拉出超长线；
   - 视觉反馈：某根针拉伸至最大线长 `>= 75%` 时，红线泛起绷紧警示脉动光，且在主角周围淡显最大牵引边界虚线环，清晰传达长度上限。

### 2.3 人物死亡动作演出与平滑过渡（`dying` → `gameover`）
1. **独立状态 `GamePhase = ... | 'dying'`（`src/types.ts` / `src/game/gameWorld.ts`）**：
   - 心灯归零时不再直接跳 `gameover`，改为进入 `phase = 'dying'`（持续 `1.65s`），清空全部输入与蓄力态，隐藏战斗 HUD，触发低沉发条停摆音效 `sound.playPlayerDeath()`；
   - `dying` 期间敌人与弹幕渐进减速至极慢停滞，不再触发波次结算、传送门或重复受击。
2. **三拍死亡动作演出（`src/render/topDownSprites.ts` / `src/render/canvasRenderer.ts` / `src/render/defeatSceneRenderer.ts`）**：
   - **0.00s ~ 0.35s**：极短冲击定格 + 后仰失衡摇晃 + 崩出黄铜零件火花与红线碎屑；
   - **0.35s ~ 1.05s**：`UNIT-143` 缓缓倾侧倒伏雪地（旋转倾倒 + 压低机身 + 雪尘扬起 + 头顶发条渐停），胸口 `<3` 心灯红光挣扎闪烁两下后熄灭为冷灰余烬并飘起轻烟，镜头微幅向主角推近（`1.0 → 1.07×`）；
   - **1.05s ~ 1.65s**：深靛冬夜幕布（`#090d1c`）柔和合拢至全暗；
   - **进入 `gameover`**：`DefeatSceneRenderer` 用 `0.38s` 从深靛幕布平滑淡开至休眠雪坡主视觉，`DefeatScreen` 右侧战报同步柔和浮现，且锁定按键 `0.45s` 防误触。

### 2.4 全仓性能与防卡顿深度体检
1. **四处离屏 LRU `<canvas>` 复用回收（`vfxRenderer.ts` / `topDownSprites.ts` / `npcAndLoveRenderer.ts` / `spriteCache.ts`）**：淘汰旧键时就地复用旧 `<canvas>`（`recycledCanvas`）并改用单一 1×1 测量上下文，将整局 GPU 离屏表面分配总量锁死在常数上限内；
2. 消除全部 `src/render/*.ts` 中每帧内联 `setLineDash([...])` 数组分配，全部提升为模块级常量并加入 `perfGuard.test.ts` 永久巡检门禁；
3. 飞梭线动画与引导线 `lineDashOffset` 严格取模并重置，杜绝大偏移与状态泄漏；
4. `weaponActions.ts` 绊索与针数组改用原地紧缩、步长精准钳制到 `maxDist` 与单遍扫描，杜绝每帧 O(N²) 与高频临时数组 GC；
5. 全部新增视觉严格遵守零 `ctx.filter`、零 `ctx.shadowBlur`、零每帧 `createRadialGradient`、零动态字符串击穿离屏缓存，并通过 `src/render/perfGuard.test.ts` 与实机帧耗时验证。

---

## 3. 可验证验收标准
- [x] **飞梭移速与长度限制**：单测验证飞梭双摇杆移速为 `0.86×` 且插针施加张力减速（`-4%/针`，上限 `-14%`）；单针最大射程精准钳制在 `340px`（五针织网对应扩充至 `385/410px`），主角远离超过最大线长 `390px`（`435/465px`）时织针自动绷断脱钩，绝不可拉出跨屏超长线。
- [x] **全武器零闪退与稳定性**：四处离屏 GPU `<canvas>` LRU 缓存全面复用防 OOM、`window` 级侧键/右键/异常/`contextlost` 防护、`e.repeat` 过滤与 `0.45s` `defeatInputLockTimer` 实测吞掉死亡后按 `Space`；单测验证光标重合出线口不产生零速针、飞针命中存活敌人即刻钉停不瞬移、`addSparkStacks` 递归深度守卫、终局转 P2 清空织针、死亡同帧中止后续波次推进。
- [x] **死亡动作演出与平滑过渡**：单测与实机浏览器截图验证最后一心归零先进入 `phase === 'dying'`（`1.65s` 三拍倒地熄灯演出 + 镜头微推近 + 深靛合幕），期间免疫重复受伤与波次推进，演出结束自动转入 `phase === 'gameover'` 且 `shakeMag === 0`、`defeatInputLockTimer = 0.45s`、`defeatFadeInTimer = 0.42s` 平滑淡入战败画卷。
- [x] **性能与防卡顿**：`src/render/perfGuard.test.ts`（6/6，含离屏 `<canvas>` 复用与零内联 `setLineDash` 永久门禁）与全仓 `npm test`（79/79）、`npm run build`（`tsc && vite build`）全绿；`ego-browser` 实机三武器 45 帧模拟耗时仅 `5.5~11.4ms`（`0.12~0.25ms/帧`）、`errors: []`、`liteVfx: false`。
