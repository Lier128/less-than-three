import collections
import os
from PIL import Image

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\c240f751-60a5-4ffa-b5cc-687532a1b4b6"
REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_SPRITES = os.path.join(REPO_DIR, "public", "assets", "sprites")

SRC_COLOSSUS = os.path.join(BRAIN_DIR, "chronos_frost_colossus_sprite_sheet_1798272882188.jpg")
SRC_HAND_SPIDER = os.path.join(BRAIN_DIR, "eternal_winter_boss_sprites_v2_1798272921851.jpg")
SRC_YETI_SHEET = os.path.join(BRAIN_DIR, "fire_eater_yeti_king_spritesheet_v3_1798273778294.jpg")
SRC_PRIEST_SHEET = os.path.join(BRAIN_DIR, "frost_bell_choir_acolyte_spritesheet_v2_1798273722034.jpg")
SRC_RHINO_CASTER = os.path.join(BRAIN_DIR, "frost_rhino_prism_sentinel_sheet_v2_1798273733712.jpg")


def is_green_bg(r: int, g: int, b: int) -> bool:
    green_excess = g - max(r, b)
    return g > 118 and green_excess > 38


def flood_chroma_key_raw(cell_rgb: Image.Image) -> Image.Image:
    """
    四边连通洪泛清除 #00FF00 绿幕 + 清除封闭纯绿孔洞（剪刀孔/法杖环/角缝）+ 两轮贴边 Despill，
    返回紧裁前 RGBA 图。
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

    # 清除封闭内部高亮绿洞并小范围连通扩张
    inner_q: collections.deque[tuple[int, int]] = collections.deque()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and g > 175 and (g - max(r, b)) > 82:
                px[x, y] = (0, 0, 0, 0)
                inner_q.append((x, y))
    while inner_q:
        cx, cy = inner_q.popleft()
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                r, g, b, a = px[nx, ny]
                if a > 0 and g > 130 and (g - max(r, b)) > 48:
                    px[nx, ny] = (0, 0, 0, 0)
                    inner_q.append((nx, ny))

    # 两轮贴边 Despill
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
                if green_excess > 14:
                    new_a = max(0, min(a, int(a * (1.0 - (green_excess - 14) / 36.0))))
                    clean_g = min(g, int((r + b) * 0.52 + 10))
                    edge_updates.append((x, y, (r, clean_g, b, new_a)))
        for x, y, val in edge_updates:
            px[x, y] = val

    return rgba


def flood_chroma_key(cell_rgb: Image.Image, target_size: int = 256) -> Image.Image:
    rgba = flood_chroma_key_raw(cell_rgb)
    bbox = rgba.getbbox()
    if not bbox:
        return Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    side = int(max(cw, ch) * 1.06)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(cropped, ((side - cw) // 2, (side - ch) // 2), cropped)
    return canvas.resize((target_size, target_size), Image.Resampling.LANCZOS)


def slice_two_panel(src_path: str, left_name: str, right_name: str, left_size: int, right_size: int) -> None:
    if not os.path.exists(src_path):
        raise FileNotFoundError(f"Source sprite sheet missing: {src_path}")
    sheet = Image.open(src_path).convert("RGB")
    sw, sh = sheet.size
    mid = sw // 2
    pad = int(sw * 0.008)

    left_img = flood_chroma_key(sheet.crop((pad, pad, mid - pad, sh - pad)), target_size=left_size)
    right_img = flood_chroma_key(sheet.crop((mid + pad, pad, sw - pad, sh - pad)), target_size=right_size)

    left_img.save(os.path.join(OUT_SPRITES, left_name), "PNG")
    right_img.save(os.path.join(OUT_SPRITES, right_name), "PNG")
    print(f"[OK] Saved {left_name} ({left_size}x{left_size}) & {right_name} ({right_size}x{right_size})")


def slice_walk_sheet_3x2(
    src_path: str,
    sheet_name: str,
    fallback_single_name: str,
    tile_size: int = 160,
    align_mode: str = "bottom",
) -> None:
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
    print(f"[OK] Walk sheet {sheet_name} ({tile_size*2}x{tile_size*3}) + {fallback_single_name}")


if __name__ == "__main__":
    os.makedirs(OUT_SPRITES, exist_ok=True)
    slice_two_panel(
        SRC_COLOSSUS,
        "boss_colossus.png",
        "boss_colossus_enraged.png",
        left_size=256,
        right_size=256,
    )
    slice_two_panel(
        SRC_HAND_SPIDER,
        "boss_colossus_hand.png",
        "tailor_spider.png",
        left_size=144,
        right_size=192,
    )
    slice_two_panel(
        SRC_RHINO_CASTER,
        "frost_rhino.png",
        "icicle_caster.png",
        left_size=160,
        right_size=144,
    )
    slice_walk_sheet_3x2(
        SRC_YETI_SHEET,
        "fire_eater_yeti_sheet.png",
        "fire_eater_yeti.png",
        tile_size=160,
        align_mode="bottom",
    )
    slice_walk_sheet_3x2(
        SRC_PRIEST_SHEET,
        "frost_priest_sheet.png",
        "frost_priest.png",
        tile_size=144,
        align_mode="center",
    )
