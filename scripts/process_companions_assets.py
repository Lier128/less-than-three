import collections
import os
from PIL import Image

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\0c48601b-61bd-4a7f-87e6-f3dec72c1124"
PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_SPRITES = os.path.join(PROJECT_DIR, "public", "assets", "sprites")

SRC_BATCH1 = os.path.join(BRAIN_DIR, "winter_traveler_spritesheet_1798270043141.jpg")
SRC_BATCH2 = os.path.join(BRAIN_DIR, "winter_travelers_sprites_2x2_1798270249597.jpg")


def is_green_bg(r: int, g: int, b: int) -> bool:
    green_excess = g - max(r, b)
    return g > 125 and green_excess > 42


def flood_chroma_key(cell_rgb: Image.Image, target_size: int = 128) -> Image.Image:
    """
    从四周边界连通洪泛清除 #00FF00 纯绿幕（严密保护角色内部画板绿点、冰晶等像素不被误抠），
    仅对紧贴透明像素 2px 内的边缘执行柔边去绿溢（Despill）。
    """
    rgba = cell_rgb.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size

    visited = [[False] * w for _ in range(h)]
    q: collections.deque[tuple[int, int]] = collections.deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_green_bg(r, g, b) and not visited[y][x]:
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if is_green_bg(r, g, b) and not visited[y][x]:
                visited[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_green_bg(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # 清除封闭内部高亮绿洞（如守林人提灯支架缝隙），同时保护盲眼女画师调色盘上的低饱和绿颜料点
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and g > 165 and (g - max(r, b)) > 68:
                px[x, y] = (0, 0, 0, 0)

    # 仅对紧邻透明边缘的像素执行 Despill + 柔边抗锯齿
    edge_updates: list[tuple[int, int, tuple[int, int, int, int]]] = []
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
            if not near_trans:
                continue
            green_excess = g - max(r, b)
            if green_excess > 14:
                new_a = max(0, min(255, int(255 * (1.0 - (green_excess - 14) / 36.0))))
                clean_g = min(g, int((r + b) * 0.52 + 12))
                edge_updates.append((x, y, (r, clean_g, b, new_a)))

    for x, y, val in edge_updates:
        px[x, y] = val

    bbox = rgba.getbbox()
    if not bbox:
        return Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))

    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    side = int(max(cw, ch) * 1.10)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    # 底部脚底略偏下居中对齐，视觉体量统一
    canvas.paste(cropped, ((side - cw) // 2, int((side - ch) * 0.56)), cropped)
    return canvas.resize((target_size, target_size), Image.Resampling.LANCZOS)


def slice_2x2(src_path: str, names: list[list[str]], target_size: int = 128) -> None:
    if not os.path.exists(src_path):
        raise FileNotFoundError(f"Missing raw sheet: {src_path}")
    sheet = Image.open(src_path).convert("RGB")
    sw, sh = sheet.size
    cw = sw / 2.0
    ch = sh / 2.0
    for r in range(2):
        for c in range(2):
            name = names[r][c]
            pad_x = cw * 0.015
            pad_y = ch * 0.015
            box = (
                int(c * cw + pad_x),
                int(r * ch + pad_y),
                int((c + 1) * cw - pad_x),
                int((r + 1) * ch - pad_y),
            )
            sprite = flood_chroma_key(sheet.crop(box), target_size=target_size)
            out_path = os.path.join(OUT_SPRITES, name)
            sprite.save(out_path, "PNG")
            print(f"[OK] Sliced companion sprite: {name} ({target_size}x{target_size})")


if __name__ == "__main__":
    os.makedirs(OUT_SPRITES, exist_ok=True)
    slice_2x2(
        SRC_BATCH1,
        [
            ["companion_painter.png", "companion_match_girl.png"],
            ["companion_shiba.png", "companion_grandpa.png"],
        ],
        target_size=128,
    )
    slice_2x2(
        SRC_BATCH2,
        [
            ["companion_sculptor.png", "companion_forester.png"],
            ["companion_postman.png", "companion_diviner.png"],
        ],
        target_size=128,
    )
