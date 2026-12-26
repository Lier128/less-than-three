# Spec 013: 全场全图鉴多朝向旋转视角补全（6 套 3×2 行走精灵表 + 方向感知立体叠层）

- **状态**：`Verified`
- **更新日期**：`2026-12-26`
- **目标版本**：`v5.3`
- **关联文件**：`src/render/assets.ts`、`src/render/topDownSprites.ts`、`src/render/bossRenderer.ts`、`src/render/monsterCraftRenderer.ts`、`scripts/process_v53_sheets.py`、`public/assets/sprites/{avalanche_warden,mirror_husk,pendulum_golem,storm_herald,ice_skater_wraith,snow_roller}_sheet.png`

## 1. 背景与痛点
实机反馈指出：除山顶北缘的终局大 Boss 外，战场内仍有 6 位高出场率角色（第 5 夜小 Boss `avalanche_warden` 永冬雪崩巨像，以及 `snow_roller`、`ice_skater_wraith`、`pendulum_golem`、`storm_herald`、`mirror_husk`）仅采用单帧正面立绘配简单左右镜像平移，在 360° 追逐玩家时呈现生硬“平面纸片”违和感；同时 `drawWalkSheetFrame()` 原有朝向切换阈值导致侧面区间过窄（仅 `66°`），转向切换不够灵敏。

## 2. 核心设计契约
1. **补齐全部 6 套 3×2（正面 / 朝右侧面 / 背面 × 2 步态帧）高精细像素精灵表**：
   - `avalanche_warden_sheet.png`（`320×480`，160×160/格）：第 5 夜守门小 Boss「永冬雪崩巨像」正/侧/背三朝向重踏行走表，严格延续冰岩重甲、肩部黄铜齿轮与胸腔蓝青漩涡核心设计；
   - `mirror_husk_sheet.png`（`256×384`，128×128/格）：拟态残响机兵 `UNIT-089` 正/侧/背三朝向滑行表（与主角 `UNIT-143` 对位呈现氧化铜绿壳、淡冰破损围巾与裂冰核心）；
   - `pendulum_golem_sheet.png`（`256×384`）：报时铜傀正/侧/背三朝向行军表（古铜发条重甲与挂臂圆钟盾）；
   - `storm_herald_sheet.png`（`256×384`）：风雪唤潮者正/侧/背三朝向浮游表（深蓝鸦羽兜帽袍与黄铜风铃法杖）；
   - `ice_skater_wraith_sheet.png`（`256×384`）：冰刃滑行者正/侧/背三朝向冰刀滑行表（淡冰风帽披风、飘扬冰围巾与双冰刀）；
   - `snow_roller_sheet.png`（`256×384`）：滚雪球小妖正/侧/背三朝向推滚步态表（红毛线绒球帽、蓝皮肤尖耳与红连指手套）。
2. **全图鉴 21/21 旋转与多朝向覆盖**：
   - 9 种纯俯视多足/冲撞/飞行生物继续保持 360° 连续实转向（`facingAngle`）；
   - 其余 11 种立绘型 Boss/生态怪 + 主角机器人 `UNIT-143` 全部统一接入 3×2 三朝向行走精灵表；
   - 优化 `drawWalkSheetFrame()` 并导出 `getWalkSheetFacing(angle)`，采用均衡四象限阈值（`sin > 0.62 && |cos| < 0.785` 正面 `~78°`、`sin < -0.62 && |cos| < 0.785` 背面 `~78°`、左右侧面各 `~102°`，并叠加斜向行进微倾角），让转向视角切换自然顺滑。
3. **方向感知深度排序与立体组件叠层**：
   - 滚雪球小妖的雪球在朝上（背面）时绘于躯体前方（图层在后）被推动，朝下（正面）时绘于胸前，朝左右时置于对应推球侧；
   - 雪崩巨像双肩旋转黄铜齿轮与胸口漩涡、报时铜傀钟盾指针、拟态机兵胸核、唤潮者法杖光晕均随当前正面/侧面/背面实时调整锚点与前后遮挡，杜绝“穿透背面悬浮”。

## 3. 验收标准
- [x] 6 套 3×2 精灵表（`*_sheet.png`）全部经连通洪泛去绿幕切片落盘，边缘无绿边、6 格对齐稳定。
- [x] `assets.ts` 预加载全部 6 张新表，`topDownSprites.ts` 全面切换为 `drawWalkSheetFrame()` 驱动。
- [x] `bossRenderer.ts` 与 `monsterCraftRenderer.ts` 适配正/侧/背朝向锚点与遮挡。
- [x] `npm test`（38/38，含四象限朝向单测）与 `npm run build` 全部通过，实机浏览器巡检 `?preview=roster_turns` / `stage5` / `stage1` 确认全部小怪与 Boss 均具备自然多朝向旋转视角且零控制台报错。
