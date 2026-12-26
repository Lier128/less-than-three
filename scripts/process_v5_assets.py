import collections
import os
from PIL import Image, ImageChops, ImageEnhance, ImageFilter, ImageOps

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\934e31c3-9c40-492e-8b83-f10d615e07f2"
WORKTREE_DIR = r"E:\Antigravity_Outputs\Hackthon\WEIPAI-worktrees\feat-stage-ecology-v5"
OUT_ASSETS = os.path.join(WORKTREE_DIR, "public", "assets")
OUT_SPRITES = os.path.join(OUT_ASSETS, "sprites")

SRC_RIDGE = os.path.join(BRAIN_DIR, "arena_blizzard_ridge_raw_1798266037350.jpg")
SRC_BOSSES = os.path.join(BRAIN_DIR, "bosses_v5_sheet_raw_1798266075913.jpg")
SRC_BATCH1 = os.path.join(BRAIN_DIR, "monsters_v5_batch1_raw_1798266035719.jpg")
SRC_BATCH2 = os.path.join(BRAIN_DIR, "monsters_v5_batch2_raw_1798266036792.jpg")


def make_vintage_sketch(img_rgb: Image.Image) -> Image.Image:
    gray = ImageOps.grayscale(img_rgb)
    gray = ImageEnhance.Contrast(gray).enhance(1.22)
    edges = gray.filter(ImageFilter.FIND_EDGES)
    inv_edges = ImageOps.invert(edges)
    inv_edges = ImageEnhance.Brightness(inv_edges).enhance(1.12)
    blended = ImageChops.multiply(gray, inv_edges)
    return ImageOps.colorize(blended, black="#262120", mid="#888078", white="#efe6d5")


def process_arena(src_path: str, color_name: str, sketch_name: str) -> None:
    img = Image.open(src_path).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    img.save(os.path.join(OUT_ASSETS, color_name), quality=92)
    make_vintage_sketch(img).save(os.path.join(OUT_ASSETS, sketch_name), quality=90)
    print(f"[OK] Arena saved: {color_name} + {sketch_name}")


def is_green_bg(r: int, g: int, b: int) -> bool:
    green_excess = g - max(r, b)
    return g > 125 and green_excess > 42


def flood_chroma_key(cell_rgb: Image.Image, target_size: int = 128) -> Image.Image:
    """
    从四周边界连通洪泛清除 #00FF00 纯绿幕（保护怪物内部铜绿/冰青像素不被误抠），
    并对紧贴透明边缘 2px 内的抗锯齿像素执行柔边去绿溢（Despill）。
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

    # 清除封闭内部纯高亮绿洞（仅针对极其饱和的 #00FF00 漏洞，绝不误伤铜绿锈迹）
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and g > 200 and (g - max(r, b)) > 110:
                px[x, y] = (0, 0, 0, 0)

    # 仅对紧邻透明像素的边缘执行 Despill + 柔化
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
                new_a = max(0, min(255, int(255 * (1.0 - (green_excess - 16) / 38.0))))
                clean_g = min(g, int((r + b) * 0.52 + 12))
                edge_updates.append((x, y, (r, clean_g, b, new_a)))

    for x, y, val in edge_updates:
        px[x, y] = val

    bbox = rgba.getbbox()
    if not bbox:
        return Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))

    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    side = int(max(cw, ch) * 1.08)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(cropped, ((side - cw) // 2, (side - ch) // 2), cropped)
    return canvas.resize((target_size, target_size), Image.Resampling.LANCZOS)


def slice_grid(src_path: str, cols: int, rows: int, names: list[list[str]], target_size: int = 128) -> None:
    sheet = Image.open(src_path).convert("RGB")
    sw, sh = sheet.size
    cw = sw / float(cols)
    ch = sh / float(rows)
    for r in range(rows):
        for c in range(cols):
            name = names[r][c]
            if not name:
                continue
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
            print(f"[OK] Sliced sprite: {name} ({target_size}x{target_size})")


if __name__ == "__main__":
    os.makedirs(OUT_SPRITES, exist_ok=True)
    process_arena(SRC_RIDGE, "arena_blizzard_ridge_color.jpg", "arena_blizzard_ridge_sketch.jpg")
    slice_grid(
        SRC_BOSSES,
        cols=2,
        rows=1,
        names=[["abyssal_ice_eel.png", "avalanche_warden.png"]],
        target_size=160,
    )
    slice_grid(
        SRC_BATCH1,
        cols=2,
        rows=2,
        names=[
            ["snow_roller.png", "pine_burrower.png"],
            ["lantern_moth.png", "ice_skater_wraith.png"],
        ],
        target_size=128,
    )
    slice_grid(
        SRC_BATCH2,
        cols=2,
        rows=3,
        names=[
            ["glacier_turtle.png", "glacier_turtle_flipped.png"],
            ["clockwork_hound.png", "pendulum_golem.png"],
            ["storm_herald.png", "mirror_husk.png"],
        ],
        target_size=128,
    )
