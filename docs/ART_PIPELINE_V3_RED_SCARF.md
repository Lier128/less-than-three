# 《Less Than Three (<3) // 小于三》v3.0 红毛线画圈实机分层美术管线说明

> 对应玩法总案：[GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md](./GDD_V3_RED_SCARF_LOOP_ROGUELIKE.md)
> 自动化处理脚本：[scripts/process_assets.py](../scripts/process_assets.py)

---

## 一、 已落地的实机分层资产清单（`public/assets/`）

1. **无网格宽阔溜冰舞台（一图双态，配合 Canvas `ctx.clip()` 圈内全彩绽放）**：
   - `public/assets/arena_village_color.jpg`：第一~五波《冬日星雪镇宽阔溜冰广场》（78% 中央纯净冰面，无棋盘格、无焊死角色与假 UI）。
   - `public/assets/arena_village_sketch.jpg`：由 Pillow 自动派生的**复古羊皮纸炭笔淡墨素描版**（拆出 `[2] 水彩调色盘` 后作为圈外世界底板；每次闭合红毛线圆圈时，圈内多边形直接透出 `arena_village_color.jpg` 全彩图层！）。
   - `public/assets/arena_finale_color.jpg` & `arena_finale_sketch.jpg`：山顶天文台《破碎星穹大星盘溜冰场》全彩与炭笔素描双态底板。

2. **绿幕自动抠图 + 去溢色（Despill）透明精灵表（`public/assets/sprites/*.png`）**：
   - `unit143.png`：穿冰刀滑行的发条木偶小邮差（颈部仅保留围巾结，长红围巾交由代码物理实时绘制）。
   - `slime.png`：冰霜史莱姆（碰红线产生擦线火星叠底分，不断线）。
   - `scissor_crab.png`：**剪刀冰蟹**（巨型红尖冰钳，蓄力红线预警冲锋剪断红毛线）。
   - `wisp.png`：寒风提灯幽灵。
   - `villager.png`：瑟瑟发抖的受困冬日居民（绕其画闭合圈即可温暖救起）。
   - `sleeping_girl.png`：终局正中央 `(640, 375)` 藤椅上沉睡的「她」。
   - `campfire.png`：场地篝火（圈入闭合环内直接触发蒸汽火海共振倍率）。
   - `boss_colossus.png`：终局北侧深渊悬浮的「长夜巨像」。

3. **程序化物理特效层（`src/render/canvasRenderer.ts`）**：
   - 双层阴影+针织纹理动态红毛线（拆掉 `[1] 黄铜煤油灯` 后化作流淌火光的暗夜燃烧火线）+ 线上真实悬挂并随连乘弹跳的 `1 ▸ 5` 号伙伴发光绳结；
   - 终局第 2 阶段无视一切感官滤镜的纯白星霜必见引导环，与第 3 阶段横跨 `1280×720` 全屏的 `<3` 像素爱心编织破晓动画。
