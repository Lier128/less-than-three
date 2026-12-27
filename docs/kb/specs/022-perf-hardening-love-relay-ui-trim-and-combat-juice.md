# Spec 022 · 性能根治与防回退门禁、传爱救援接力、轻量心火随行、画面文案精简与战斗爽感跃升

- **状态**：`Verified`
- **日期**：2026-12-27
- **触发背景**：
  1. v6.0~v6.2 叠加俯视精灵、场内气泡、护盾动态标签、CSS 滤镜/阴影动画后，游戏再次出现掉帧与瞬时卡顿，需要彻底根治并建立自动化防回退防线。
  2. 当前救人流程偏机械（“为了救人而救人”），且救出后直接让多个完整小人跟在机器人屁股后面显突兀、添杂乱且拖慢性能，需要真正把「传递爱」的过程做实，并以更轻量的视觉方式展现同行羁绊。
  3. 当前画面文字过多（顶部多行 HUD、三重重复护盾文字、长句战斗跳字、高频气泡、刷怪汉字预警、多重木牌标签）导致信息混杂，需要系统性精简减噪。
  4. 战斗手感与正反馈可进一步拉满（方向镜头踢击、微缩放打击感、层次化击杀/破甲音效、武器节拍感、传爱回响炽光一击），同时保证 0 额外性能负担。

---

## 1. 性能彻底修复与防回退门禁（杜绝再次变卡）

### 1.1 根因清零清单
1. **消除动态字符串击穿离屏缓存（每 0.1s / 每帧新建 GPU Canvas）**：
   - 彻底移除 `stageAndVfxRenderer.ts` 中每 0.1s 变化一次的 `护盾 X.Xs` Canvas 木牌标签、`topDownSprites.ts` 中冷却篝火的 `复燃 X.Xs` / `燃尽 Xs移` 动态倒计时木牌标签，以及 `canvasRenderer.ts` 终局落幕中用 `toFixed(3)` 拼接颜色字符串调用 `drawGlowStamp`（改为固定色 + `alpha` 参数）。
   - `finale_p2_knot` / `await_uninstall_hold` 等进度提示改为固定静态文案 + 已有圆环进度条，杜绝每帧新建离屏标签画布。
   - `spriteCache.ts` 内的 `drawGlowStamp` 增加稳定键规范与上限保护；`vfxRenderer.ts` 的 `getPopupBitmap` 为纯数字跳字（如 `-128`）提供轻量缓存池与容量保护，且控制同帧最大新建位图数。
2. **消除战斗中途首次受击/冰冻 `getImageData` CPU-GPU 同步卡顿**：
   - `spriteCache.ts` 的 `getTintedSprite()` 中，`'flash'`（受击亮白）、`'frozen'`（冰封蓝晶）、`'ash'`（灰烬熄灭）全部改用 **100% GPU `source-atop` 合成**，彻底消除 `getImageData` / `putImageData` CPU 像素循环回传！
   - 仅 `'grayscale'` 保留单次共享 `cpuScratchCanvas` 像素灰度变换，且提供惰性安全回退。
3. **消除每帧 CJK 气泡 `measureText` + `fillText` 与 O(N²) 查表**：
   - `npcAndLoveRenderer.ts` 的 `drawWorldSpeechBubbles()` 引入离屏位图缓存（按 `speaker|text|tone` 预渲染整张气泡卡片），每帧仅执行 1 次 `ctx.drawImage()`，零每帧 `measureText` / `fillText` / `roundRect`。
   - `canvasRenderer.ts` 新手引导飘带与 Boss 血条标题缓存/简化，消除每帧重复 `measureText`。
   - `drawTopDownEnemy` 与 `stageEcologyRenderer` 对双犬/棱镜连线改用 `Map<number, Enemy>` 帧级 O(1) 查找（告别 O(N²) `.find()`）。
   - `scarfRenderer.ts` 采样步距优化至 `11px` 并消除热路径数组分配；模块级复用 `setLineDash` 常量数组；热路径列表更新（`systemLogs`、`enemyProjectiles`、`projectiles`、`iceSilkWalls`、`paintedZones`、`flyingThreads`、`flyingFlowers`、`spawnTelegraphs`、`iceCracks`）改用原地紧缩消除高频 GC 抖动。
4. **消除覆盖在 60fps Canvas 上方的 CSS 合成杀手**：
   - `stardew.css` 彻底删除 `.opening-whisper-bar` / `.brass-ticker-strip` 上的 `filter: drop-shadow(...)`，删除 `.shield-heart-badge` 上每帧重绘的 `box-shadow` 动画 `@keyframes shieldHeartPulse`（改为纯 GPU 合成的 `transform` 轻呼吸）。
   - 为 `#game-canvas` 启用独立 GPU 合成层（`transform: translateZ(0)`），为 `#hud-root` 启用 `contain: layout style`。
5. **自适应帧耗时护栏（`src/render/perfGuard.ts`）+ 自动化静态回归门禁（`src/render/perfGuard.test.ts`）**：
   - `main.ts` 监控滚动帧渲染耗时 EMA，若弱设备连续超时则自动切入 `liteMode` 降级次级装饰光效，永不掉成幻灯片。
   - 新增 `src/render/perfGuard.test.ts` 纳入 `npm test` 永久校验：静态扫描 `src/render/` 与 `src/styles/stardew.css`，一旦有人再次引入 `ctx.filter`、`ctx.shadowBlur`、`backdrop-filter`、战斗 HUD `filter: drop-shadow`、动画 `box-shadow`、动态 `toFixed(` 传入 `drawWoodPillTag`/`drawGlowStamp`，直接测试红灯拦截！

---

## 2. 「传递爱」救援体验重构 + 轻量「心火萤光」随行展现

### 2.1 救人过程：「以我之暖，递爱接力」
1. **靠近递暖（Pre-Rescue Warmth Link）**：
   - 当 `UNIT-143` 贴近受困旅人（`< 175px`）或红毛线环绕其身旁时，从主角胸口 `<3` 心炉向旅人拉出一道柔和脉动的**「传爱红金暖丝」**，沿线有细小暖心星点从机器人流向旅人，旅人冰罩由内向外泛起玫瑰金融冰暖晕——直觉表达“我把胸口的暖分给你”。
2. **破冰传爱（Love Relay Burst on Rescue）**：
   - 救出瞬间，旅人短暂欢跃（`1.15s`）并触发真正的**「传递爱」双向回响**：
     - **① 暖爱春涟（Love Ripple）**：以旅人为中心绽放玫瑰暖金春色涟漪（清散 `230px` 内敌方弹幕、震退并融甲周围寒影），展现“爱能融化风雪”。
     - **② 爱向下传（Pass Love Onward）**：旅人立刻发出一道清晰的**「传爱星丝彗星（`LoveRelayPulse`）」**把收到的暖意继续传递出去：
       - 若场上仍有其他冰封旅人 → 传爱光丝飞向下一位旅人，瞬间为其补满体温并点亮暖光！
       - 否则若场上有未亮灯塔/熄灭篝火 → 传爱光丝飞去重新点燃一处灯火！
       - 同时始终分出一缕温柔暖星向北方山顶（沉睡的她）升空飞去，寓意每一份分出的爱都在为山顶蓄暖！
     - **③ 暖意回赠（Love Empowered Next Strike）**：旅人将一缕心火回赠至主角身上，赋予 **1 层「传爱炽光」（`loveEmpowerTimer = 6.5s`）** + 刷新/延长一次织绒护盾（若护盾未激活则赐予 `3.8s` 暖盾）+ 短暂疾滑暖流；主角下一次核心爆发（画圈收网 / 绷弦重拳 / 飞梭扯线）将消耗「传爱炽光」，打出玫瑰暖金绽放的**「传爱一击」**（范围 `+25%`、额外 `+1` 破甲、花瓣爆裂与和弦音效）！
     - 破冰欢跃结束后，旅人沿着暖光小径轻快隐去奔赴前方篝火歇脚，**不再突兀地紧跟在机器人屁股后面滑行**！

### 2.2 救人后的轻量化展现：「心火萤光（Warmth Wisps）」
1. **常规战斗（`playing` / `finale_p1`）**：
   - `world.fieldCompanions` 保留全部同行数据，但渲染层**彻底取消在战场上拖着一堆 `38×38` 小人满屏乱跑**的做法！
   - 每位已救出的旅人改以一枚极轻盈的**「心火萤光」**（`5~7px` 专属色暖光微粒 + 极淡丝尾 + 极小像素特征色晕）在 `UNIT-143` 肩后温柔伴飞（或当破晓传送门开启时化作暖光萤火群环绕传送门指引）。
   - 协同触发时，对应旅人的「心火萤光」瞬间轻闪绽放 2 颗微星，既传达“他们一直以心光陪着你”，又零遮挡、零违和、极省 GPU！
2. **真人现身的恰当时机**：
   - **篝火整备（`draft`）**：旅人们已在篝火边等你，展现温暖围炉重逢。
   - **山顶终局 P3（`finale_p3_heart` & `victory`）**：当她呼唤大家借光时，全体旅人真实从风雪中归来环立星盘见证破晓——因为战斗中只是心光陪伴，终局真人齐聚反而更加催泪震撼！

---

## 3. 画面精简减噪契约

1. **顶部 HUD 精简（`src/ui/hud.ts` & `src/styles/stardew.css`）**：
   - 删除冗余的 `#yarn-shield-box` 重复横条（护盾已由心灯旁紧凑金盾徽章 + 角色身上直观护盾环与倒计时弧双重清晰表达）。
   - 左上状态栏收束为极清透 2 行（第 1 行：心灯 + 紧凑护盾 + 干花；第 2 行：武器短名 + 极简状态 + 紧凑右键技能胶囊 + 倾心/信物短标），删除冗长像素数字与长前缀。
   - 顶部护符牌缩窄精炼（头像 + 星级 + 信物宝石 + 短名，详细效果悬停查看）。
   - 右上月晷精简：去冗余距离标签，将 `剩余寒影 X` 简写为 `寒影 X`，心印 `我 · 爱 · 你` 保持精致紧凑。
   - 底部打字纸带改为**单行紧凑暖木条**（最长显示 `3.2s`，只展示最打动人的一句短语，彻底告别双行大黑字代码墙遮挡冰场底部）。
2. **Canvas 场内文字大幅减噪**：
   - 取消角色头顶 `护盾 X.Xs` 木牌、取消熄灭/冷却篝火 `复燃 X.Xs` 木牌（已有圆环读条）、取消刷怪预警圈上的中文怪名标签（改用纯视觉 `!` / 精英双红环）。
   - `CAPS.POPUPS` 从 `16` 收束至 `8`，常规战斗跳字精简为 2~5 字利落词（`破甲!`、`弹反!`、`背袭!`、`传爱!`、`-128`），常规触发取消 `subLabel` 副标题。
   - 战斗中场内气泡上限收束为 **1 条**（终局演出最多 2 条），彻底关闭每 8 秒刷屏的常规战斗随行闲聊气泡；气泡文案精炼短促。
   - 首波新手引导条精简为紧凑单行（≤ 18 字）。

---

## 4. 战斗爽感跃升契约（Zero-Lag Combat Juice）

1. **方向镜头踢击 + 弹性微缩放打击感（`camKickX/Y` + `camZoomPunch`）**：
   - `GameWorld` 新增弹簧阻尼衰减的 `camKickX`、`camKickY` 与 `camZoomPunch`（上限 `0.038`，纯 GPU 仿射变换零开销），在核心爆破、满蓄重拳、多针收线、Boss 弹反破防、多杀与「传爱一击」时触发利落镜头冲击感！
2. **立体打击声学分层（`src/audio/soundEngine.ts`）**：
   - 新增带低频重锤下潜与脆响瞬态的 `playImpactPunch(intensity)`、随连击升调的 `playKillPop(combo, isElite)` 与温暖上行和弦 `playLoveRelay()`，全部内置频控与自动断连护栏。
3. **三武器手感与连杀节奏加强**：
   - **织环**：闭环瞬间新增向心收束闪环 + 更利落的斩环白刃，多怪一锅端反馈拉满。
   - **绷弦**：快拳加入三段节奏（第 3 拳带微冲击火花与更干脆击退），满蓄【炽弦刚拳】与撞柱保龄球自带强镜头踢击与低音重拳音效。
   - **飞梭**：射针钉中怪物新增清脆金属钉入音 + 火星；右键收线按针数逐段提音与拉扯微缩放爆破。
   - **连杀节奏徽章**：`comboCount >= 2` 时在右上/画布轻巧呈现极简连击跳动（不堆文字），连杀高潮伴随升调清脆击杀音。

---

## 5. 可验证验收标准
- [x] `src/render/perfGuard.test.ts` 通过：静态防回退门禁覆盖 `ctx.filter`、`ctx.shadowBlur`、`backdrop-filter`、`stardew.css` 动画 `box-shadow` / `drop-shadow`、动态数值进 `drawWoodPillTag`/`drawGlowStamp`、`'flash'`/`'frozen'` 零 `getImageData`。
- [x] `vitest` 单测覆盖：救人触发「传爱星丝（`loveRelayPulses`）」向下一位旅人/篝火/北方山顶传递暖意、清除周围敌方弹幕、授予「传爱炽光（`loveEmpowerTimer`）」、下次核心爆发消耗并增幅；`fieldCompanions` 保持轻量化心火微光伴飞且不再阻塞主画面。
- [x] `vitest` 单测覆盖：战斗镜头踢击与微缩放（`camKickX/Y`、`camZoomPunch`）随重击触发并平滑归零；`CAPS.POPUPS <= 6` 且常规战斗气泡上限为 1。
- [x] `npm test` 全部通过（70/70），`npm run build` 零报错通过。
- [x] 实机浏览器打开预览（`?preview=living_npcs` 与 `?preview=v6_bosses`），0 控制台报错，核验画面清爽度、传爱暖丝、轻量心火微光与战斗打击感。
