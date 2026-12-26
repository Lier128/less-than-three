import collections
import os
from PIL import Image

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\c240f751-60a5-4ffa-b5cc-687532a1b4b6"
REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_SPRITES = os.path.join(REPO_DIR, "public", "assets", "sprites")

SHEETS = [
    ("avalanche_warden_walk_sheet_v3_1798286640387.jpg", "avalanche_warden_sheet.png", "avalanche_warden.png", 160, "bottom"),
    ("mirror_husk_unit_089_spritesheet_v2_1798286574480.jpg", "mirror_husk_sheet.png", "mirror_husk.png", 128, "bottom"),
    ("pendulum_golem_walk_sheet_v3_1798286632143.jpg", "pendulum_golem_sheet.png", "pendulum_golem.png", 128, "bottom"),
    ("storm_herald_walk_sheet_1798286558662.jpg", "storm_herald_sheet.png", "storm_herald.png", 128, "bottom"),
    ("ice_skater_wraith_spritesheet_1798286560877.jpg", "ice_skater_wraith_sheet.png", "ice_skater_wraith.png", 128, "bottom"),
    ("snow_roller_imp_spritesheet_1798286559087.jpg", "snow_roller_sheet.png", "snow_roller.png", 128, "bottom"),
]


def is_green_bg(r: int, g: int, b: int) -> bool:
    green_excess = g - max(r, b)
    return g > 118 and green_excess > 38


def flood_chroma_key_raw(cell_rgb: Image.Image) -> Image.Image:
    """四边连通洪泛清除 #00FF00 绿幕 + 仅清除高饱和纯绿封闭孔 + 两轮贴边 Despill（完整保护 UNIT-089 铜绿锈迹！）"""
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

    # 仅清除极高饱和 #00FF00 封闭孔洞（如腿间/法杖圈），绝不误伤铜绿锈迹或冰青色
    inner_q: collections.deque[tuple[int, int]] = collections.deque()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and g > 185 and (g - max(r, b)) > 95:
                px[x, y] = (0, 0, 0, 0)
                inner_q.append((x, y))
    while inner_q:
        cx, cy = inner_q.popleft()
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                r, g, b, a = px[nx, ny]
                if a > 0 and g > 140 and (g - max(r, b)) > 58:
                    px[nx, ny] = (0, 0, 0, 0)
                    inner_q.append((nx, ny))

    for _pass in range(2):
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
                if green_excess > 16:
                    new_a = max(0, min(a, int(a * (1.0 - (green_excess - 16) / 36.0))))
                    clean_g = min(g, int((r + b) * 0.52 + 12))
                    edge_updates.append((x, y, (r, clean_g, b, new_a)))
        for x, y, val in edge_updates:
            px[x, y] = val

    return rgba


def slice_walk_sheet_3x2(
    src_name: str,
    sheet_name: str,
    fallback_single_name: str,
    tile_size: int,
    align_mode: str,
) -> None:
    src_path = os.path.join(BRAIN_DIR, src_name)
    if not os.path.exists(src_path):
        raise FileNotFoundError(f"Walk sheet missing: {src_path}")
    src = Image.open(src_path).convert("RGB")
    sw, sh = src.size
    col_w = sw / 2.0
    row_h = sh / 3.0

    cropped_cells: list[Image.Image] = []
    max_dim = 1
    for row in range(3):
        for col in range(2):
            pad_x = col_w * 0.015
            pad_y = row_h * 0.012
            box = (
                int(col * col_w + pad_x),
                int(row * row_h + pad_y),
                int((col + 1) * col_w - pad_x),
                int((row + 1) * row_h - pad_y),
            )
            rgba = flood_chroma_key_raw(src.crop(box))
            bbox = rgba.getbbox()
            crop = rgba.crop(bbox) if bbox else Image.new("RGBA", (16, 16), (0, 0, 0, 0))
            max_dim = max(max_dim, crop.size[0], crop.size[1])
            cropped_cells.append(crop)

    usable = int(tile_size * 0.90)
    scale = usable / float(max_dim)
    sheet_out = Image.new("RGBA", (tile_size * 2, tile_size * 3), (0, 0, 0, 0))

    for idx, crop in enumerate(cropped_cells):
        row = idx // 2
        col = idx % 2
        nw = max(1, int(round(crop.size[0] * scale)))
        nh = max(1, int(round(crop.size[1] * scale)))
        resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
        rpx = resized.load()
        for yy in range(nh):
            for xx in range(nw):
                r, g, b, a = rpx[xx, yy]
                if a < 24:
                    rpx[xx, yy] = (0, 0, 0, 0)

        tile = Image.new("RGBA", (tile_size, tile_size), (0, 0, 0, 0))
        paste_x = (tile_size - nw) // 2
        paste_y = (tile_size - 6) - nh if align_mode == "bottom" else (tile_size - nh) // 2
        tile.paste(resized, (paste_x, max(2, paste_y)), resized)
        sheet_out.paste(tile, (col * tile_size, row * tile_size))

        if idx == 0 and fallback_single_name:
            tile.save(os.path.join(OUT_SPRITES, fallback_single_name), "PNG")

    sheet_out.save(os.path.join(OUT_SPRITES, sheet_name), "PNG")
    print(f"[OK] {sheet_name} ({tile_size*2}x{tile_size*3}) + {fallback_single_name}")


if __name__ == "__main__":
    os.makedirs(OUT_SPRITES, exist_ok=True)
    for item in SHEETS:
        slice_walk_sheet_3x2(*item)
