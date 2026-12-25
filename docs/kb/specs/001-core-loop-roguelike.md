# Spec 001: v3.0 红毛线画圈爆破肉鸽核心引擎基线

- **状态**：`Implemented`
- **更新日期**：2026-12-25
- **关联决策/代码**：`src/math/loopGeometry.ts`、`src/game/gameWorld.ts`、`src/game/loopResolver.ts`、`src/data/roguelikeData.ts`、`src/audio/soundEngine.ts`、`src/render/canvasRenderer.ts`

## 1. 目标与背景
实现《Less Than Three (<3) // 小于三》v3.0 可完整游玩的核心闭环：溜冰拖出定长红毛线 → 首尾自交闭合画圈爆破 → 感官信物拆装与实时预览 → 伙伴护符连乘结算 → 山顶天文台三阶段终局反转。

## 2. 范围与非目标（Out of Scope）
- **包含**：
  - 几何自交闭合多边形检测、点在多边形内判定、线段距离（擦线/剪线）与终局全屏爱心多边形生成。
  - 8 件原装感官信物（`lantern` / `palette` / `musicbox` / `mirror` / `watch` / `diary` / `map` / `pen`）的在身特权、实时悬停缺失预览与拆出改装词条。
  - 8 位伙伴护符（`painter` / `match_girl` / `shiba` / `grandpa` / `sculptor` / `forester` / `postman` / `diviner`）按 1▸5 号槽位顺序连乘结算与非战斗换序/`Shift` 互换信物。
  - 3 类敌人（`slime` / `wisp` / `scissor_crab`）、场内篝火借火共振、冰封居民体温倒计时与标准（5 波）/评委速通（3 波）+ 山顶三阶段终局。
  - WebAudio 八音盒多声部与水底闷响滤波联动。
- **不包含**：
  - 联机/后端存档、跨局 Meta 局外养成系统、自定义关卡编辑器。
  - `GDD_V3` 草案中未纳入 MVP 的花式 `8` 字双环识别与老邮差头尾瞬移。

## 3. 设计与接口契约
- **几何契约（`src/math/loopGeometry.ts`）**：
  - `detectSelfLoop(trail, minPerimeter=118, magnetSnapRadius)`：优先从最老线段扫描 `segmentIntersectionExact` 闭合最大外环，要求 `perimeter >= minPerimeter && area >= 750`；若持 `[4] 占星水晶镜` 则启用 `48px` 尾端磁吸（`area >= 1200`）。
  - `pointInPolygon(pt, poly)`：奇偶射线法判定怪、冰封居民、篝火是否落入闭合环内。
- **红围巾与伤害结算契约（`src/game/loopResolver.ts`）**：
  - 围巾最大长度：常规为 `420 + (8 - bodyKeepsakes.size) * 130 + killLengthBonus`（`finale_p2_knot` 强制压缩为 `275px`）。
  - 基础底分：`26 + enemyCount * 20 + grazeBonusChips + (campfireBoosted ? 55 : 0)`。
  - 基础倍率：`1 + enemyCount * 0.3 + emptySlots * 0.55 + (comboCount - 1) * 0.35`，闪电封口 `×1.35`，借篝火 `×1.5`，随后按 `knots[0..4]` 依次叠加伙伴与镶嵌信物乘区。
- **终局三阶段契约**：
  - `finale_p1`：护中央的「她」并削减 Boss 血量至 `<= 20` 或倒计时归零；
  - `finale_p2_knot`：清场并压缩线长至 `275px`，玩家绕她闭合最后一圈后进入 `playerFrozenStatue = true`；
  - `finale_p3_heart`：点击中央按钮或左键唤醒全屏 `<3` 爱心破晓并归还全部感官，动画结束后进 `victory`。

## 4. 验收标准（TDD / 验证清单）
- [x] `npm test` 通过 `src/math/loopGeometry.test.ts`（闭合环与内部点判定、微抖动忽略、全屏 `<3` 爱心多边形 3 项测试）。
- [x] `npm run build`（`tsc && vite build`）零错误通过。
- [x] 标题页可分别进入 5 波标准模式与 3 波评委速通模式并跑通波次整备与终局流程（基线已打 Tag `v3.0.0-mvp`）。

## 5. 实现备注与偏差（回填）
- 相比 `docs/GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md` 数值与细节存在以下已落地差异：
  - 标准模式当前为 `5` 波 + 终局（GDD 写 `6` 波）；每空槽线长 `+130px`、倍率 `+0.55×`（GDD 写 `+140px` / `+1`）。
  - `postman` 当前实现为成圈后 `1.7s` 幽灵无敌加速 + 冲刺冷却缩短 `35%`（`0.8s` vs `1.25s`），未做头尾瞬移。
  - `map` 的连环花结由 `comboCount >= 2` 触发十字星轨，未检测 `8` 字双环。
  - `src/math/loopGeometry.ts` 内仍保留未调用的旧函数 `segmentsIntersect`，实际仅使用 `segmentIntersectionExact`。
