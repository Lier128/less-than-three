# Spec 015: 移除突兀短红绳与三把红毛线武器高辨识度样式全面升级

- **状态**：`Verified`
- **更新日期**：`2026-12-26`
- **目标版本**：`v5.5`
- **关联文件**：`src/render/assets.ts`、`src/render/topDownSprites.ts`、`src/render/stageAndVfxRenderer.ts`、`src/render/canvasRenderer.ts`、`src/game/gameWorld.ts`、`src/game/loopResolver.ts`、`src/game/weaponActions.ts`、`src/game/gameWorld.test.ts`、`scripts/process_v54_weapons.py`、`public/assets/sprites/weapon_{taut_gauntlet,shuttle_needle,loop_charm}.png`

## 1. 背景与痛点
实机截图反馈暴露两大角色视觉问题：
1. **多余僵硬短绳**：v5.2 为机器人新增的 4 节程序化短围巾尾（`playerScarfTip`）渲染为僵直的红底白虚线短棍，在 `taut_fist` / `shuttle_needle` 形态下从身体斜伸出来显得突兀奇怪，在 `loop_scarf` 形态下也与真实手织围巾重复；且 `unit143_sheet.png` 本身已自带精致手绘红围巾与头顶黄铜发条钥匙。
2. **三武器场上造型辨识度偏弱（尤其绷弦红拳）**：
   - `taut_fist`（绷弦 · 缠臂红拳）目前仅以两枚 `6.2px` 棕色圆球叠加在角色脸上/腰间，几乎看不出是“绷弦红拳”，缺乏缠线机械拳套轮廓、连接线轴的绷紧红弦、拉弓后撤蓄力与实体巨拳前轰动作；
   - `shuttle_needle`（飞梭 · 牵线织针）角色本体无随身武器呈现，场上飞针仅为 4 顶点扁平三角形，缺乏余针直观感知与高精细像素针体；
   - `loop_scarf`（织环 · 冰舞围巾）除围巾本身外缺少专属随身织梭徽记，织步滑闪闭环引导线层次偏薄。

## 2. 核心设计契约
1. **彻底清除突兀短红绳与重复假发条**：
   - 从 `drawTopDownCourier()` 移除 `playerScarfTip` 直线红棍绘制；人物颈部沿用 `unit143_sheet.png` 原生手绘像素红围巾，头顶仅保留原生发条上的细腻金属流光星芒。
2. **定制 3 套 16-bit 像素武器精灵（Nano Banana + 连通洪泛去绿幕 / 64×32 逐格精绘）**：
   - `weapon_taut_gauntlet.png`（`96×96`，水平朝右）：硕大厚重的黄铜发条机械重拳套，指节与前臂紧缠鲜红毛线，尾端带黄铜拉环，配暗棕硬像素描边；
   - `weapon_shuttle_needle.png`（`128×64`，水平朝右）：64×32 逐格精绘（2× 最近邻放大）鎏金黄铜船形织梭长针，针尾镂空黄铜针眼系双缕绯红丝结，护手镶红宝石核；
   - `weapon_loop_charm.png`（`80×80`）：精致鎏金黄铜绕线织梭小挂坠，作为织环形态环绕线轴的动态灵韵徽记。
3. **三武器专属在身 3D 纵深造型与交互动态演出**：
   - **绷弦 · 缠臂红拳（`taut_fist`）**：
     - 双拳套（`36×36px` 起，满蓄/重击放大至 `44px`）分列机器人左右肩外侧（横向间距 `27.5~32px`，严格避开面部并按前后纵深分层渲染），左/右拳自动纵向镜像使拇指内扣符合解剖朝向；
     - 双肩线轴至双拳尾环实时拉出**双层深红-亮红编织弹力绷弦**；
     - 常规走位呈拳击双拳交替护卫律动；按住左键蓄力时双拳大幅后撤拉开、双弦绷直高频震颤并在双拳之间拉起弧形红金蓄力弓弦，满蓄燃起炽金闪光与多层红金放射扇形瞄准纹；
     - 轻拳（交替左右拳）与重拳（双拳齐出）通过 `fistPunchAnimTimer` / `fistPunchSide` / `fistPunchHeavy` 驱动实体巨拳沿瞄准方向高速前轰、拉长弹力红弦并弹性回弹归位。
   - **飞梭 · 牵线织针（`shuttle_needle`）**：
     - 角色后侧弧形悬浮显示**当前剩余可射织针队列**（`maxNeedles - tetheredNeedles.length` 枚 `weapon_shuttle_needle.png`），所有悬浮针实时指向鼠标光标并有细红丝连回背部线轴；发射 1 针少 1 枚，全数钉场后线轴亮起青金收线提示环，右键收线瞬间全数归位；
     - 场上飞行与钉地织针全面换用 `weapon_shuttle_needle.png`（`44×22px`）配冰裂锚环、双层流光红金拉线及带余针刻度豆的黄铜织梭准星。
   - **织环 · 冰舞围巾（`loop_scarf`）**：
     - 背部线轴旁环绕漂浮一枚旋转 `weapon_loop_charm.png` 鎏金织梭挂坠与淡金织环光圈（织步滑闪就绪时泛金红微芒，冰舞心流加速时流光提速），同步强化闭环瞬斩路径的红金编织箭头与落点旋转星结。

## 3. 验收标准
- [x] 角色身上不再出现任何多余僵直红绳/短棍与重叠假发条。
- [x] 3 张像素武器精灵（`weapon_taut_gauntlet.png`、`weapon_shuttle_needle.png`、`weapon_loop_charm.png`）透明抠图干净、无绿边、与 `UNIT-143` 暖铜像素风格一致。
- [x] 三把武器在角色本体与战场交互状态（绷弦常态/蓄力/出拳、飞梭悬针/钉针/准星、织环绕梭/闭环预览）均清晰醒目且绝不遮挡机器人面部。
- [x] 零 `ctx.filter` / 零 `ctx.shadowBlur`，`npm test`（41/41）与 `npm run build` 全部通过，浏览器实机巡检三武器四组预览零控制台报错。
