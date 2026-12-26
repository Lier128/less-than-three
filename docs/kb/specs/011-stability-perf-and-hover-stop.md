# Spec 011: 闪退根因修复、渲染与 HUD 性能优化及鼠标悬停停驻操控

- **状态**：`Verified`
- **更新日期**：2026-12-26
- **目标版本**：`v5.1.1`
- **关联文件**：`src/main.ts`、`src/types.ts`、`src/game/gameWorld.ts`、`src/game/enemyBehaviors.ts`、`src/game/loopResolver.ts`、`src/game/stageHazards.ts`、`src/game/finaleDirector.ts`、`src/game/weaponActions.ts`、`src/render/spriteCache.ts`、`src/render/topDownSprites.ts`、`src/render/scarfRenderer.ts`、`src/render/canvasRenderer.ts`、`src/render/stageAndVfxRenderer.ts`、`src/render/stageEcologyRenderer.ts`、`src/ui/hud.ts`、`src/audio/soundEngine.ts`、`src/game/gameWorld.test.ts`

## 1. 背景与实机问题
用户实机反馈三类核心体验缺陷：
1. **偶发/触发式闪退与卡死**：
   - `src/ui/hud.ts` 的 `updateTooltipInPlace()` 引用未定义变量 `w`（悬停底部信物栏立即抛出 `ReferenceError`，同时阻塞 `tsc` 编译）；
   - `src/game/enemyBehaviors.ts` 怪物触碰红线循环在持有【雪塑少女】时未在首次碰撞后 `break`，同一死亡怪物单帧可被连续触发 10~30 次 `emitKillThreadGrowth()`（若为裂影雪团会瞬间刷出数十只小雪球并递归爆破）；
   - `src/main.ts` 主循环未对 `dt` 限幅、未在 `getBoundingClientRect()` 宽/高为 0 时防除零 `NaN`、未给 `requestAnimationFrame` 提供容错保护；角度归一化采用 `while` 循环存在非有限数死循环风险；
   - `topDownSprites.ts` / `canvasRenderer.ts` 每帧高频切换 `ctx.filter`（命中闪白、冰冻、素描、熄灭火堆）易在 Windows Chromium 下引发 GPU 渲染管线过载甚至上下文丢失/标签页崩溃。
2. **运行卡顿掉帧**：
   - 每帧对多达 20+ 只怪频繁设置 `ctx.filter` 触发 GPU 离屏着色器切换；
   - `ScarfRenderer` 每帧执行 2 轮 Chaikin 细化 + `step=3.6` 采样产生 220~330 段独立 `ctx.save/translate/rotate/drawImage/restore`；
   - `drawClippedColorfulLoopZones()` 在全彩态仍重复全屏绘制 `1280×720` 底图与 `fillRect` 至多 7 次；`nightCanvas` 以全分辨率每帧新建 25+ 个 `createRadialGradient`；
   - 战斗中每次射针、收线、滑闪、护盾触发都通过 `onHudDirty` 重建整个 `#hud-root` 的 `innerHTML`，同时 `tickClockOnly()` 每 0.15s 执行 18 次 `querySelector` 与无条件 DOM 写操作。
3. **鼠标悬停时主角绕光标转圈**：
   - `updatePlayerSkating()` 在 `cursorDist < 32` 时仍保留最低 `0.35×` 移速（约 `100px/s`），且在终局 P2/P3 阶段分支顺序导致近光标减速完全失效，鼠标悬停原地时主角必然不断冲过光标并绕圈打转。

---

## 2. 技术方案与硬契约

### 2.1 稳定性与防闪退（Zero-Crash Hardening）
1. 修复 `src/ui/hud.ts` 中 `updateTooltipInPlace()` 的 `w` 未定义错误，并为护符换位增加越界空保护。
2. `Enemy` 增加 `deadProcessed?: boolean` 幂等锁：`emitKillThreadGrowth()` 入口检查并置位，确保任意击杀链路永不重复触发死亡分裂/尸爆/掉花；死亡溅射遍历前对 `enemies` 做浅拷贝，且限制分裂上限（同屏 `enemies.length < 48`）；`enemyBehaviors.ts` 碰线检测在首次命中红线段后立即 `break`。
3. 补齐全部动态特效/危害数组上限（`starBeams <= 8`、`timeFreezePulses <= 8`、`delayedEchoes <= 12`、`flyingFlowers <= 24`、`delayedBombs <= 16`、`avalancheWaves <= 8`、`bossFrostWaves <= 8`）。
4. 将全仓 `while (d > Math.PI)` 角度规整替换为 O(1) 非有限数安全求余公式，杜绝死循环；`main.ts` 防 `rect.width/height === 0` 除零、`dt` 限幅 `[0, 0.05]`、`requestAnimationFrame` 前置调度 + `try/catch` 兜底 + `roundRect` 兜底 polyfill；渲染层对动态 `arc` 半径与渐变坐标做正值/有限数护栏。
5. `SoundEngine` 在振荡器 `onended` 主动断开节点连接防长期音频节点累积，并在 `document.hidden` 时暂停 BGM 定时器发声。

### 2.2 性能优化（60FPS Smoothness）
1. 新增 `src/render/spriteCache.ts`：
   - 离线像素级惰性缓存 `getTintedSprite(img, mode)`（`flash` / `grayscale` / `frozen` / `ash`），彻底移除渲染主循环中所有 `ctx.filter` 切换；
   - 离线预渲染柔光贴图缓存 `getGlowStamp(color)` 与暗夜挖光贴图 `getEraseLightStamp()`，替代每帧数十次 `createRadialGradient`。
2. `CanvasRenderer`：
   - 主画布采用 `getContext('2d', { alpha: false })`；
   - `nightCanvas` 降至 `320×180`（1/16 像素填充量）配合双线性放大与预渲染挖光贴图；
   - `drawClippedColorfulLoopZones()` 在全彩明亮态免去重复重绘 `colorBg` 与 `ctx.clip()`，暗夜/素描态仅按多边形外接包围盒局部拷贝底图；
   - 极光、霜雾隧道、心跳暗角等全屏渐变更复用预渲染离屏层，仅调 `globalAlpha`。
3. `ScarfRenderer`：
   - Chaikin 平滑改为 1 轮、`step` 调至 `6.8`，段数减半且视觉依旧顺滑；
   - 缓存静止/未变轨迹采样结果；内循环用单次 `getTransform()` + `setTransform()` 替代数百次 `save()/restore()`。
4. `HudController`：
   - 引入结构签名比对：战斗中仅涉及计时/护盾/冷却/针数的 `onHudDirty` 走零重建的就地刷新，不再销毁重写 `innerHTML`；
   - 缓存 `tickClockOnly()` 全部高频 DOM 节点引用并做值脏检查，避免空转重排。

### 2.3 鼠标悬停停驻（Hover-to-Stop）
1. 在 `GameWorld.updatePlayerSkating(dt)` 中，当无键盘方向输入（`kx === 0 && ky === 0`）且未处于冲刺/滑步状态时：
   - **停驻死区（`cursorDist <= 14px`）**：速度归零（`speed = 0`），保持当前朝向 `playerAngle` 与 `playerVel` 稳定不抖动、不转圈；
   - **顺滑减速区（`14px < cursorDist < 58px`）**：按距离平滑线性/缓出减速，并钳制单帧步长绝不越过鼠标中心点；
   - 该停驻逻辑统一覆盖 `playing`、`finale_p1`、`finale_p2_knot`、`finale_p3_heart` 全滑行阶段。
2. 新增 `world.playerIsMoving` 状态传给 `drawTopDownCourier()`：停驻时自然收稳身姿（无原地踏步弹跳、无侧倾），移动瞬间立即恢复灵动滑行步态。

---

## 3. 验收标准（TDD / 验证清单）
- [x] `npm run build`（`tsc && vite build`）零报错通过。
- [x] `npm test` 全部单测通过（35/35），包括原有 Spec 010 双人镜像画心测试及新增的 Spec 011 稳定性/悬停停驻专项测试：
  - 鼠标悬停在角色附近（`dist <= 14`）时角色彻底停驻不位移、不旋转；
  - 从远端滑向静止鼠标时平滑减速停在光标处，不反复冲过绕圈；
  - 持有雪塑少女时红线触怪击杀绝不重复触发 `emitKillThreadGrowth` 或指数刷怪；
  - 异常大 `dt` / `NaN` 鼠标坐标不导致坐标污染或抛错。
- [x] 全仓渲染主循环无每帧 `ctx.filter` 切换。
- [x] 实机本地启动开发服务并检查控制台零报错、悬停停驻零位移零转角、高压场景（暗夜+素描+20 怪+6 彩圈+长围巾）平均帧耗时 `6.68ms`（约 `150 FPS`）。
