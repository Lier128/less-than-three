"""
v5.4 三把红毛线武器高精细 16-bit 像素精灵切片与精绘脚本（Spec 014）
- weapon_taut_gauntlet.png (96x96): 缠红线黄铜发条重拳套（水平朝右，左拳垂直镜像即成完美对拳）
- weapon_loop_charm.png (80x80): 鎏金齿轮绕线织梭挂坠（清除齿轮环内部闭合绿洞）
- weapon_shuttle_needle.png (96x48): 32x16 真像素逐格精绘黄铜红玉织梭长针（3x 最近邻放大）
"""

from collections import deque
from pathlib import Path
from PIL import Image

BRAIN_DIR = Path(
    r"C:\Users\渡边由彻\.gemini\antigravity\brain\c240f751-60a5-4ffa-b5cc-687532a1b4b6"
)
OUT_DIR = Path(r"e:\Antigravity_Outputs\Hackthon\WEIPAI\public\assets\sprites")


def remove_greenscreen_flood(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    def is_bg_green(r: int, g: int, b: int) -> bool:
        return g >= 110 and (g - r) >= 34 and (g - b) >= 34

    visited = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_bg_green(r, g, b):
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if visited[y][x]:
                continue
            r, g, b, _ = px[x, y]
            if is_bg_green(r, g, b):
                visited[y][x] = True
                q.append((x, y))

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_bg_green(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # 清除齿轮环与指环内部高饱和度闭合纯绿孔洞（两张原图均为暖铜+猩红，不含绿色材质）
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and g >= 140 and (g - r) >= 55 and (g - b) >= 55:
                px[x, y] = (0, 0, 0, 0)

    # 两轮贴边 Despill 清除抗锯齿绿晕
    for _ in range(2):
        edge_coords: list[tuple[int, int]] = []
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                near_trans = False
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 0:
                        near_trans = True
                        break
                if near_trans:
                    edge_coords.append((x, y))

        for x, y in edge_coords:
            r, g, b, a = px[x, y]
            if g > max(r, b) + 18 and g >= 95:
                if (g - max(r, b)) >= 48 and max(r, b) < 120:
                    px[x, y] = (0, 0, 0, 0)
                else:
                    ng = min(g, max(r, b))
                    px[x, y] = (r, ng, b, a)

    return rgba


def fit_centered(rgba: Image.Image, target_w: int, target_h: int, margin: int = 4) -> Image.Image:
    bbox = rgba.getbbox()
    if not bbox:
        return Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    crop = rgba.crop(bbox)
    cw, ch = crop.size
    avail_w = max(1, target_w - margin * 2)
    avail_h = max(1, target_h - margin * 2)
    scale = min(avail_w / cw, avail_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - nw) // 2
    oy = (target_h - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def build_pixel_shuttle_needle() -> Image.Image:
    """
    64x32 高精细 16/32-bit 像素「黄铜红玉织梭长针」（水平朝右 +X，2x 最近邻放大至 128x64），
    像素精细度与 weapon_taut_gauntlet / weapon_loop_charm 完全一致：
    - 右侧修长双面开刃寒银鎏金针尖
    - 中段弧形船式黄铜发条织梭护手 + 刻面红宝石核
    - 尾端镂空椭圆黄铜针眼 + 双缕飘逸猩红丝结
    """
    from PIL import ImageDraw

    w, h = 64, 32
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()

    O = (43, 20, 12, 255)      # 深棕描边
    D = (116, 61, 24, 255)     # 古铜暗部
    B = (196, 132, 52, 255)    # 黄铜主色
    G = (248, 204, 98, 255)    # 鎏金亮面
    Y = (255, 244, 196, 255)   # 极光高光
    S = (164, 188, 212, 255)   # 银钢暗面
    M = (218, 234, 248, 255)   # 银钢中面
    W = (250, 253, 255, 255)   # 针刃极亮面
    K = (130, 20, 40, 255)     # 暗猩红影
    R = (232, 68, 86, 255)     # 绯红主色
    P = (255, 160, 188, 255)   # 红玉/红丝高光

    draw = ImageDraw.Draw(img)

    # 1. 尾端双缕绯红丝带结（x=2..11）
    draw.polygon([(2, 10), (9, 13), (12, 15), (9, 16), (3, 13)], fill=R)
    draw.polygon([(2, 21), (9, 18), (12, 16), (9, 15), (3, 18)], fill=R)
    draw.line([(3, 11), (8, 13)], fill=P, width=1)
    draw.line([(3, 20), (8, 18)], fill=K, width=1)
    draw.rectangle([(9, 14), (12, 17)], fill=R)
    px[10, 14] = P
    px[10, 17] = K

    # 2. 椭圆黄铜针眼（x=11..22, y=11..20，中间镂空）
    draw.ellipse([(11, 11), (22, 20)], fill=B)
    draw.arc([(11, 11), (22, 20)], 190, 350, fill=G)
    draw.arc([(11, 11), (22, 20)], 20, 160, fill=D)
    draw.ellipse([(14, 13), (19, 18)], fill=(0, 0, 0, 0))

    # 3. 船形鎏金织梭护手（x=20..36, y=7..24）
    shuttle_poly = [
        (20, 12),
        (24, 8),
        (31, 8),
        (36, 12),
        (37, 15),
        (37, 16),
        (36, 19),
        (31, 23),
        (24, 23),
        (20, 19),
    ]
    draw.polygon(shuttle_poly, fill=B)
    # 上沿亮金高光 + 下沿古铜阴影
    draw.polygon([(22, 12), (25, 9), (31, 9), (34, 12), (32, 14), (24, 14)], fill=G)
    draw.line([(25, 10), (30, 10)], fill=Y, width=1)
    draw.polygon([(22, 19), (25, 22), (31, 22), (34, 19), (32, 18), (24, 18)], fill=D)

    # 护手中央镶嵌菱形红宝石核 + 金边托座
    draw.polygon([(28, 11), (32, 15), (32, 16), (28, 20), (24, 16), (24, 15)], fill=D)
    draw.polygon([(28, 12), (31, 15), (31, 16), (28, 19), (25, 16), (25, 15)], fill=R)
    px[27, 14] = P
    px[28, 14] = P
    px[27, 15] = Y
    px[29, 17] = K

    # 4. 修长双面开刃寒银鎏金针尖（x=36..61, y=12..19 收尖于 x=61）
    draw.polygon([(36, 12), (61, 15), (61, 16), (36, 19)], fill=M)
    draw.polygon([(36, 12), (61, 15), (36, 15)], fill=W)
    draw.polygon([(36, 16), (61, 16), (36, 19)], fill=S)
    # 针脊中线鎏金血槽
    draw.line([(37, 15), (54, 15)], fill=G, width=1)
    draw.line([(37, 16), (50, 16)], fill=Y, width=1)
    # 护手衔接黄铜箍圈
    draw.rectangle([(36, 11), (38, 20)], fill=G)
    draw.line([(38, 12), (38, 19)], fill=D, width=1)

    # 5. 自动生成 1px 干脆深棕外轮廓描边（保持针眼内部通透）
    outlined = img.copy()
    opx = outlined.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                has_opaque = False
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 0:
                        has_opaque = True
                        break
                if has_opaque:
                    opx[x, y] = O

    return outlined.resize((128, 64), Image.Resampling.NEAREST)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    gauntlet_src = BRAIN_DIR / "clockwork_brass_yarn_gauntlet_sprite_1798297778843.jpg"
    gauntlet_out = OUT_DIR / "weapon_taut_gauntlet.png"
    gauntlet_img = fit_centered(remove_greenscreen_flood(Image.open(gauntlet_src)), 96, 96, margin=3)
    gauntlet_img.save(gauntlet_out)
    print(f"[OK] {gauntlet_out.name} ({gauntlet_img.size[0]}x{gauntlet_img.size[1]})")

    charm_src = BRAIN_DIR / "clockwork_bobbin_charm_sprite_1798297773613.jpg"
    charm_out = OUT_DIR / "weapon_loop_charm.png"
    charm_img = fit_centered(remove_greenscreen_flood(Image.open(charm_src)), 80, 80, margin=4)
    charm_img.save(charm_out)
    print(f"[OK] {charm_out.name} ({charm_img.size[0]}x{charm_img.size[1]})")

    needle_out = OUT_DIR / "weapon_shuttle_needle.png"
    needle_img = build_pixel_shuttle_needle()
    needle_img.save(needle_out)
    print(f"[OK] {needle_out.name} ({needle_img.size[0]}x{needle_img.size[1]})")


if __name__ == "__main__":
    main()
