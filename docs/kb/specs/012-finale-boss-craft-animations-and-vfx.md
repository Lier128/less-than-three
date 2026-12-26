# Spec 012: 终局高难多阶段 Boss 战重塑、Boss/机器人精细质感动作与爽感特效体系

- **状态**：`Verified`
- **更新日期**：`2026-12-26`
- **目标版本**：`v5.2`
- **关联文件**：`src/types.ts`、`src/data/stageRosters.ts`、`src/game/finaleDirector.ts`、`src/game/gameWorld.ts`、`src/game/loopResolver.ts`、`src/game/stageHazards.ts`、`src/game/weaponActions.ts`、`src/game/enemyBehaviors.ts`、`src/render/assets.ts`、`src/render/bossRenderer.ts`、`src/render/monsterCraftRenderer.ts`、`src/render/vfxRenderer.ts`、`src/render/topDownSprites.ts`、`src/render/canvasRenderer.ts`、`src/render/stageAndVfxRenderer.ts`、`src/render/stageEcologyRenderer.ts`、`src/ui/hud.ts`、`src/audio/soundEngine.ts`、`src/main.ts`、`scripts/process_v52_assets.py`、`public/assets/sprites/{boss_colossus,boss_colossus_enraged,boss_colossus_hand,tailor_spider,fire_eater_yeti_sheet,fire_eater_yeti,frost_priest_sheet,frost_priest,frost_rhino,icicle_caster}.png`

## 1. 背景与实机痛点
基于 v5.1.1 实机游玩反馈，当前版本仍存在三项直接影响终局压迫感、角色质感与战斗爽感的核心短板：
1. **最后一关（山顶星穹天文台 `finale_p1`）过简且缺乏终局 Boss 战仪式感**：
   - `bossHp` 仅 `1000` 且空地画圈即可直削 Boss 血量，38 秒倒计时归零甚至可逃课跳过 Boss 直接进 P2；
   - 永冬巨影缺少独立血条/冰甲/二阶段暴走与压迫招式，仅有每 `5.2s` 一次的慢速扇形寒潮，且沉睡的她体温锁底 `15` 永不告急。
2. **Boss 形象与动作、主角机器人（`UNIT-143`）动作不够细腻有质感**：
   - 终局 Boss `boss_colossus.png` 为腰部生硬齐平截断的 `128×128` 静态半身像，在场景中仅做 `sin` 上下微浮，无机械星盘/时钟指针/独立双臂巨拳动作与受击/蓄力/暴走形变；
   - 裁缝蛛王贴图偏扁平塑料感，四大守门小 Boss 缺少与招式联动的关节/旋转齿轮/风核漩涡/蛇形尾浪/双剪开合与受击弹性反震；
   - 主角机器人 `UNIT-143` 仅依赖两帧细微步态切换与 2.6px 上下微跳，停驻时完全静止僵硬，缺少冰刀压弯倾侧、旋转发条钥匙、跳动胸口 `<3` 炉心、飘动围巾短尾、冰刃碎冰溅射、残影拖尾及三武器专属蓄力/后坐力/拉扯动作质感。
3. **战斗特效偏平淡，缺少“命中爽感（Juice）”**：
   - 全场粒子为单一未旋转实心方块 `fillRect`，无物理阻尼/形态分化（火花长拖尾、旋转冰晶碎棱、星芒、余烬、速度冲击线）；
   - 落雷仅为两段折线、拳风弧光为单层纯色扇形、冲击波为单细圆环、弹幕无彗星拖尾、伤害跳字无弹性弹出缓动与暴击微闪。

---

## 2. 核心设计契约

### 2.1 Nano Banana 高质感 Boss 像素资产重绘（连通洪泛去绿幕）
通过 `image-generator` 生成纯 `#00FF00` 绿幕高精细 16/32-bit 冬日黄铜发条像素资产并由 `scripts/process_v52_assets.py` 连通洪泛去绿幕切片落盘：
- `public/assets/sprites/boss_colossus.png`（`256×256`）：完整悬浮半身 + 冰晶渐变斗篷尾翼（彻底消灭腰部齐平硬切）、精细霜钢与做旧黄铜肩甲、胸口天文钟表盘与星芒冰冠的「永冬时钟圣像 · 一阶段」。
- `public/assets/sprites/boss_colossus_enraged.png`（`256×256`）：55% 血以下触发「极夜永冬暴走」的裂甲过载形态（胸口钟表裂开冰青/熔金能量裂隙、悬浮碎裂冰冠与炽亮寒芒）。
- `public/assets/sprites/boss_colossus_hand.png`（`128×128`）：独立可分离悬浮冰钢黄铜巨拳（左右镜像渲染），用于实装抬手重砸、双掌平推风暴、合掌蓄力零度激光、受击震退等精细多部件动作！
- `public/assets/sprites/tailor_spider.png`（`192×192`）：重绘为高质感「冰晶黄铜发条裁缝蛛王」（俯视朝南，刻面蓝晶腹甲 + 黄铜机械节肢 + 雕花巨剪），与裂湖寒螭、雪崩巨像保持同等工艺水准。
- `public/assets/sprites/fire_eater_yeti_sheet.png`（`320×480` 3×2 行走表 + 单帧兜底 `fire_eater_yeti.png`）：重绘为熔火炉笼胸甲 + 冰晶肩棘的「吞火霜兽王」，告别旧版扁平幼态小熊。
- `public/assets/sprites/frost_priest_sheet.png`（`288×432` 3×2 行走表 + 单帧兜底 `frost_priest.png`）：重绘为深蓝镶金长袍 + 摆动黄铜冰铃提灯的「霜铃歌者」。
- `public/assets/sprites/frost_rhino.png`（`160×160`）与 `icicle_caster.png`（`144×144`）：重绘为霜钢黄铜束带战犀与黄铜星盘陀螺棱镜炮台，并新增 `src/render/monsterCraftRenderer.ts` 为全场 17 类生态怪全部配齐专属前置/后置次级质感动画。

### 2.2 最后一关（山顶星穹天文台 P1）高张力双阶段 Boss 战重塑
1. **取消倒计时逃课，确立真正终局 Boss 战**：
   - `bossMaxHp` 提升至 `2800`（3 夜速览模式 `2200`），自带 `bossArmorShells = 3` 层**永冬时序冰甲**（有甲时减伤 `48%`，三镜星辰透镜齐射直接碎尽全部冰甲并使 Boss 进入 `4.5s` 虚弱易伤 `×1.6`！）；
   - `finale_p1` 不再因 `waveTimer <= 0` 自动跳关，必须真正击破永冬时钟圣像（`bossHp <= 0`）方可推进至 `finale_p2_knot`（保留右上角阶段状态显示，且随战斗持续升级暴风雪压力）；
   - **杜绝空地画空气白嫖伤害**：终局对 Boss 造成有效直伤需满足下列任一条件——① 圈杀/重击/收线命中场上寒潮敌军（将爆发能量传导削弱 Boss，单次上限可控）、② 圈爆/重击落冰掩体反砸 Boss、③ 爆发范围触及山顶北侧 Boss 冰环投影域（`y <= 210`）、④ 迎风替她挡寒潮充能并点亮 3 枚星辰透镜触发**星盘聚焦反击**（直削 `25%` 最大血量 + 碎甲 + 虚弱）。
2. **「永冬时钟圣像」5 套高区分度招式 + 55% 血二阶段「极夜永冬暴走」**：
   - **招式 A · 极寒风暴扇（Frost Gale Fan）**：双掌前推吹向沉睡的她；玩家迎风冲入风口硬扛可获得 `9.0s` 暖能过载（用于点亮星辰透镜），若漏防则大幅削减她的体温（体温跌至 `0` 时触发寒霜反噬扣除玩家 1 心并回弹至 `32` 警报，守护她具备真实博弈压力！）。
   - **招式 B · 时序螺旋弹幕（Clockwork Spiral Barrage）**：胸口指针逆转，双臂张开向全场旋射 `10~14` 枚螺旋冰晶弹幕（二阶段升级为双层反向螺旋）。
   - **招式 C · 寒渊落冰雨（Glacial Meteor Volley）**：高举巨拳砸落，在玩家走位预判点与星盘生成 `3`（二阶段 `4`）枚带红环倒计时的落冰预警，砸落造成大范围霜爆并遗留可挡风或反砸 Boss 的陨冰掩体！
   - **招式 D · 双拳震地冰环（Colossus Shock Ring）**：巨拳锤击星盘北缘掀起高速扩散的双层寒霜冲击环（可借轻跃/滑闪无敌帧帅气跃过）。
   - **招式 E · 零度扫射射线（Absolute-Zero Sweeping Beam · 二阶段 ≤55% HP 解锁！）**：双掌合聚胸口钟盘蓄力 `1.35s`（清晰红色激光瞄准线 + 聚能星环），随后以 `1.65s` 横扫全场的宽幅极寒射线，迫使玩家精准轻跃穿束或绕侧闪避！
   - **二阶段转阶段演出（55% HP）**：全场震颤 + 冰甲再生（`2` 层）+ 切换 `boss_colossus_enraged.png` 裂甲形态 + 加快刷怪与出招节拍 + 系统覆写告警日志。
3. **专属终局顶部雕花血甲条 + 她的暖度双显（`bossRenderer.ts`）**：
   - 在 `y = 94` 绘制终局 Boss 专属黄铜星盘大血条（含阶段刻度 `55%`、永冬冰甲盾徽、虚弱高亮）与紧随下方的「她的体温」暖心纤细进度条，信息一目了然。

### 2.3 Boss 与主角机器人（`UNIT-143`）精细质感动作系统
1. **新增 `src/render/bossRenderer.ts`**：
   - **终局 Boss 关节演出**：分层渲染【后景双层逆旋黄铜星盘环】→【悬浮冰雾与尾翼寒息】→【本体（呼吸起伏 + 受击弹性后仰 + 蓄力微震 + 二阶段裂甲切换）】→【胸口真实走时发光时钟指针】→【独立左右悬浮冰钢巨拳（按 `bossAction` 实时插值待机/吹风前推/举拳砸地/合掌射线/虚弱垂落）】→【二阶段零度激光束与落冰预警特效】。
   - **4 大守门小 Boss 专属动态质感层**：
     - 吞火霜兽：迈步落地霜尘波纹 + 过热态胸腹熔岩发光脉动 + 实景扇形冰焰吐息流；
     - 裂湖寒螭：多节冰鳞尾迹随航向平滑摆动（彻底消除单图僵硬自旋）+ 潜冰态冰面暗影龟裂波纹 + 破冰巨型冰浪飞溅；
     - 裁缝蛛王：双剪前端叠加实时开合闪烁的寒钢剪刃高光 + 冲锋蓄力蜷缩弹性缩放 + 钩墩丝线绷紧光点；
     - 雪崩巨像：双肩实时旋转黄铜齿轮 + 胸口吸聚态高速旋转立体风核漩涡与向心风带 + 冰棱裂地举拳微震。
   - 全部 Boss 统一具备受击弹性后座与挤压回弹、碎甲飞晶及虚弱金环抖动。
2. **升级主角机器人 `UNIT-143` 动作与材质细节（`src/render/topDownSprites.ts` + `GameWorld` 运动态字段）**：
   - 接入实时角速度压弯倾侧（`playerBankAngle`）、起步拉伸/急刹压扁弹性（`playerSquash`）、射击/重拳/受击后坐力（`playerRecoilX/Y`）与冲刺/织步滑闪 **4 帧铜金像素轮廓残影队列（`playerAfterimages`）**；
   - **静止呼吸与机械微动**：停驻时不再僵直，保持温和发条起伏、胸口 `<3` 炉心呼吸微光与冬夜寒气白雾吐息；
   - **活体机械组件叠加**：头顶黄铜发条钥匙随移速/冲刺/蓄力实时旋转、胸口 `<3` 暖光随心灯与连击真实脉动、颈后 4 节物理飘动短红围巾尾（全武器可见！）、急转压弯时冰刀划出亮晶晶弧线冰屑；
   - **三武器专属动作质感**：织环闭环瞬斩落点星芒与残影；绷弦红拳双侧悬浮缠线黄铜拳套随蓄力后拉震颤亮起红金螺旋劲力并在挥拳瞬间弹射伸展；飞梭织针发射带枪口星闪与后坐、右键收线带向心红金张力丝束！

### 2.4 高爽感战斗特效升级（新增 `src/render/vfxRenderer.ts`）
严格遵循 Spec 011 零 `ctx.filter` / 零 `ctx.shadowBlur` / 零每帧 `createRadialGradient` 性能铁律，利用预渲染 `drawGlowStamp()`、原生 GPU `'lighter'` 叠亮与锐利几何分层全面升级爽感：
1. **多形态物理粒子引擎**：扩展 `Particle` 可选 `shape?: 'pixel' | 'spark' | 'shard' | 'ring' | 'star' | 'ember'`、`rot`、`vrot`、`drag`、`gravity`，实现速度拉长火花束、旋转反光冰晶碎棱、十字闪星、上升暖橙余烬、微缩爆环等丰富质感；
2. **双层高反差冲击波 + 径向冲击速度线（`impactLines`）**：成圈爆发/重拳撞柱/破甲/Boss 招式炸出白热内芯 + 外扩主环 + 8~14 道锐利放射冲击线；
3. **多段分支锯齿高压落雷**：替代旧 2 段折线，渲染 5~7 段随机折角主雷 + 细微电弧分叉 + 落点电焦亮核；
4. **多层次月牙拳风涂抹（`meleeArcs`）与绯红丝刃斩痕（`threadSlashes`）**：外层热浪光带 + 中层速度涂抹月牙 + 前沿白热锐锋 + 细碎红毛线火星；
5. **闭合彩环“高潮瞬闪” + 弹幕彗星拖尾 + 弹性 Pop-in 伤害跳字 + 轻量屏幕冲击边缘脉冲（`impactFlashTimer`）**。

---

## 3. 验收标准（TDD / 验证清单）
- [x] Nano Banana 全套 8 组重绘高质感精灵（`boss_colossus`、`boss_colossus_enraged`、`boss_colossus_hand`、`tailor_spider`、`fire_eater_yeti_sheet`、`frost_priest_sheet`、`frost_rhino`、`icicle_caster`）全部四边连通洪泛去绿幕干净落盘并完成预加载。
- [x] `finale_p1` 难度与机制单测覆盖：
  - `bossMaxHp === 2800`（速览 `2200`）且初始携带 3 层永冬冰甲；
  - `waveTimer` 归零不再逃课跳关，必须击破 `bossHp <= 0` 才进入 `finale_p2_knot`；
  - 空地画空圈不再白嫖 Boss 血量，贴近北侧圣像投影域可直伤破甲；
  - 55% 血量以下自动切入二阶段「极夜永冬暴走」（再生 2 层冰甲、解锁零度扫射射线）；
  - 永冬圣像周期施放风暴扇、螺旋弹幕、落冰雨、震地霜环与二阶段激光，且星辰透镜三镜聚焦可稳定破尽冰甲并重创 Boss；
  - 沉睡的她体温归零触发真实寒霜反噬扣心并回弹至 34。
- [x] 机器人物理动作状态（`playerBankAngle`、`playerAfterimages`、`playerScarfTip`、`playerWindupAngle`、停驻呼吸）、全场 21 类敌怪/Boss 次级质感动画与新特效粒子形态在单测与渲染中零异常。
- [x] `npm test`（37/37）与 `npm run build`（`tsc && vite build`）全部通过，零 `ctx.filter` / 零 `ctx.shadowBlur`。
- [x] 本地浏览器 `1280×720` 实机视觉巡检确认终局一/二阶段、零度扫射射线、终局血条零遮挡、吞火霜兽王与霜壳战犀均清晰无报错。
