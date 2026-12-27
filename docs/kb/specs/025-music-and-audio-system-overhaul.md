# Spec 025 · 整套音乐与音效系统深度升级（情境分轨 BGM + 双轨交叉淡化 + 打击感 SFX）

- **状态**：`Verified`
- **日期**：2026-12-27
- **目标**：彻底取代旧版“全场景共用单一欢快 C 大调三角波八音盒”的简陋配乐，构建一套按情境精准定位情绪（冬夜清冷、紧促战斗、高危暴雪、Boss 高燃死斗、终局史诗圣战、篝火温情、终局割爱悲伤、破晓含泪重逢、战败熄灯哀伤）的完整音乐导演、双轨无缝交叉淡化引擎与分层打击感音效系统。

## 1. 现状痛点
1. `src/audio/soundEngine.ts` 全程仅以 350ms 定时器循环 12 音 C 大调三角波旋律，标题、战斗、Boss 战、篝火、悲剧割爱与战败界面音乐完全相同，过于轻松且简陋。
2. 战斗缺乏鼓点、弦乐驱动力与 Boss 压迫感；普通音效全靠原始单振荡器，缺少噪声瞬态、低频下潜与防削波压缩器。
3. 缺少音量调节/静音控件与场景情绪切换机制。

## 2. 情境音乐定位矩阵（9 轨 PeriTune CC-BY 4.0 原声 + 静默转场）

全部曲目均经人工试听验证并优先采用官方无缝循环 `_loop.mp3` 版本，存储于 `public/assets/audio/`，版权与署名记录于 `public/assets/audio/CREDITS.md`：

| Cue ID | 对应场景 | 情绪定位 | 采用曲目（PeriTune） | 淡入淡出 | 特殊动态处理 |
| --- | --- | --- | --- | --- | --- |
| `title` | `phase === 'title'` | 清冷冬夜、孤灯微暖、温柔宿命 | `bgm_title.mp3` (`Peritune_Pale_Warmth.mp3`) | `1.2s` | 柔和基准增益，冬夜寂静氛围 |
| `battle_early` | 第 1–2 夜常规战（雪镇 / 松林） | 紧促、灵动、有驱动力的动作战斗 | `bgm_battle_early.mp3` (`PerituneMaterial_BattleField5_loop.mp3`) | `0.75s` | 强鼓点与疾走提琴，立刻拉起战斗节奏 |
| `battle_late` | 第 3–5 夜高危战（冰湖 / 古桥 / 绝岭） | 沉重、高压、暗夜风雪与发条急迫感 | `bgm_battle_late.mp3` (`PerituneMaterial_Thunderclap_loop.mp3`) | `0.75s` | 暗黑童话疾走交响，危机感阶梯升级 |
| `boss` | 任意守关小 Boss 或镜影 `UNIT-143Ω` 现身 | 凌厉、高燃、强敌死斗博弈 | `bgm_boss.mp3` (`PeriTune_Relentless_loop.mp3`) | `0.55s` | 登场叠加低沉战号提示音，击败清场后平滑退场 |
| `finale_boss` | 山顶终局 P1（永冬时钟圣像 1/2/3 阶段） | 全场最燃、史诗神圣而悲壮的决战 | `bgm_finale_boss.mp3` (`PerituneMaterial_Dramatic5_loop.mp3`) | `0.65s` | 随圣像 P1→P2→P3 阶段平滑微升 `playbackRate` (`1.00 → 1.03 → 1.06`) 与激励亮度 |
| `campfire` | `phase === 'draft'` 与清怪开启「破晓传送门」 | 温情治愈、炉火微暖与一丝割爱不舍 | `bgm_campfire.mp3` (`PerituneMaterial_Memories6_loop.mp3`) | `1.1s~1.4s` | `gift_ceremony` 割爱剥离瞬间柔和避让（Ducking `0.45`）突出 `1-4-3` 割爱回响 |
| `sacrifice` | 山顶终局 P2（缩线 / 卸载 `<3` 核心 / 关机） | 极致悲伤、撕心裂肺却克制的孤寂牺牲 | `bgm_sacrifice.mp3` (`PerituneMaterial_Grief2_loop.mp3`) | `1.1s` | 孤寂八音盒 + 泣声弦乐；长按卸载随进度渐暗并激活 `1-4-3` 心跳；关机进入水底极深低通 + 心跳独白 |
| `dawn_reunion` | 山顶终局 P3（归还感官 / 画心）→ `victory` 落幕 | 泪中带光、温情重逢、春回破晓希望 | `bgm_dawn_reunion.mp3` (`PerituneMaterial_Dawning_Tale.mp3`) | `1.5s` | P3 至 `victory` 全屏电影落幕不断轨延续，`ended` 态温柔收敛至 `0.78×` 留白 |
| `defeat` | `phase === 'gameover'`（心灯暂熄） | 清冷、克制、哀伤而留存余温 | `bgm_defeat.mp3` (`PerituneMaterial_Hesitation_Piano_loop.mp3`) | `1.6s` | 哀伤独奏小调钢琴，严丝合缝贴合冬夜休眠画面 |
| `silence` | `phase === 'dying'`（1.65s 心灯燃尽演出） | 骤然窒息与发条停摆 | 静音收束 | `0.55s` | 快速淡出战斗曲并拉低低通，把舞台交给 `playPlayerDeath()` 机械崩停与余搏心跳 |

## 3. 核心架构与模块设计
1. **`src/audio/musicDirector.ts`**（纯函数状态决策 + 曲目元数据）：
   - 导出 `MusicCueId`、`MusicSceneSnapshot`、`ResolvedMusicState`、`MUSIC_TRACK_META` 与纯函数 `resolveMusicCue(snapshot)`；
   - 导出 `getPrefetchCueIds(cue)` 用于后台预加载下一个大概率触发的曲目（例如在 `title` 预取 `battle_early`，在 `battle_early` 预取 `boss` 与 `campfire`，在 `finale_boss` 预取 `sacrifice` 与 `dawn_reunion`）。
2. **`src/audio/bgmPlayer.ts`**（WebAudio 双轨 A/B 等功率交叉淡化引擎）：
   - `AudioBufferSourceNode` + 自动首尾静默修剪（`trimSilenceBounds`，上限 120ms）实现零间隙无缝循环；
   - 独立 WebAudio 信号链：`DeckA/DeckB → bgmSenseFilter (感官低通) → bgmMoodFilter (卸载/濒死滤镜) → bgmDuckGain → bgmBusGain → masterCompressor → destination`；
   - 保留 `[3] 发条八音盒` 感官缺失联动：`muffled = true` 时平滑下潜 `bgmSenseFilter` 至 `340Hz`（水底听音感）并按 `1-4-3` 节奏轻奏温暖双搏心跳；
   - 离线/解码失败时自动回退至**分情境多声部 WebAudio 程序化配乐**（悲伤小调 / 紧促战斗鼓点脉冲 / 温情和弦 / 史诗低音），绝不退回旧版欢快 C 大调循环；
   - 标签页切至后台（`document.hidden`）自动安全暂停，回到前台自动恢复。
3. **`src/audio/soundEngine.ts`**（全面升级的音频总线与战斗打击 SFX）：
   - 引入主总线 `DynamicsCompressorNode` 防止多怪连爆削波爆音；
   - 预生成共享白噪/粉噪 `AudioBuffer`（零运行期内存分配）；
   - 强化全部核心战斗 SFX（重拳低频下潜 + 物理脆响、合环鞭抽 + 伙伴和声、冰甲结晶爆裂、火焰轰鸣、Boss 登场低沉战号 `playBossIntro()`、传送门破晓风铃 `playPortalOpen()`、温润木质 UI 轻点 `playUiHover()` / `playUiConfirm()`），同时 100% 向后兼容全部既有公开方法；
   - 暴露统一 `syncMusicState(snapshot)`、音量控制 (`setBgmVolume` / `setSfxVolume` / `toggleMute` / `getAudioSettings`) 并持久化至 `localStorage`。
4. **全界面极简黄铜音控胶囊（`src/ui/hud.ts` + `src/styles/stardew.css`）**：
   - 在视口安全角落常驻轻巧黄铜音控胶囊（支持 `M` 键一键静音，点击展开当前曲目氛围名 + BGM/SFX 双滑条）；
   - 严格遵守 `src/render/perfGuard.test.ts` 性能红线（零 `backdrop-filter`、零 `filter: drop-shadow`、零动画 `box-shadow`）。

## 4. 可验证验收标准（Acceptance Criteria）
1. **单测门禁**：新增 `src/audio/musicDirector.test.ts`，覆盖全部 10 种场景/阶段、早晚夜切换、Boss 登场/清场开传送门切回温情、终局 P1 三阶段增速、P2 卸载渐暗与关机水底心跳、P3 延续至 `victory` 不断轨、死亡演出静默收束至 `gameover` 挽歌、以及无头 Node 环境零异常调用 `SoundEngine`。
2. **既有回归**：`npm test` 全部单测（含 `perfGuard.test.ts`）通过，`npm run build` (`tsc && vite build`) 零错误，9 份音频文件完整落盘 `public/assets/audio/` 并打进 `dist/assets/audio/`。
3. **实机核验**：通过本地 Vite 预览验证各 `?preview=` 场景（标题页 / 第 1 夜战斗 / 镜像 Boss 战 / 篝火整备 / 终局圣像 / P2 卸载 / P3 破晓 / 战败熄灯）音控胶囊布局无重叠、无控制台报错、切场时曲目标识与音频总线状态准确切换。
