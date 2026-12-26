import os
from collections import deque
from PIL import Image

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\1d92f435-e2c0-4680-b3b8-9e86c07c5290"
WORKTREE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UI_OUT_DIR = os.path.join(WORKTREE_DIR, "public", "assets", "ui")
AUG_OUT_DIR = os.path.join(WORKTREE_DIR, "public", "assets", "augments")
PREVIEW_OUT = os.path.join(WORKTREE_DIR, "docs", "assets", "augment_assets_preview.png")

os.makedirs(UI_OUT_DIR, exist_ok=True)
os.makedirs(AUG_OUT_DIR, exist_ok=True)
os.makedirs(os.path.dirname(PREVIEW_OUT), exist_ok=True)

CARD_SOURCES = {
    "card_silver_frame.png": "card_frame_silver_frosted_oak_1798265923844.jpg",
    "card_gold_frame.png": "gold_card_frame_antique_brass_oak_1798265927378.jpg",
    "card_prismatic_frame.png": "mythic_prismatic_card_frame_1798265928602.jpg",
}

SHEET_1_FILE = "winter_clockwork_skill_icons_4x2_1798265928792.jpg"
SHEET_1_IDS = [
    ["ember_thread", "prism_canvas", "volt_spool", "echo_knot"],
    ["clockwork_stars", "frost_braid", "campfire_rekindle", "swift_shuttle"],
]

SHEET_2_FILE = "winter_clockwork_skills_4x2_1798265928697.jpg"
SHEET_2_IDS = [
    ["thorn_weave", "harmonic_tether", "shepherd_cord", "pillar_compass"],
    ["spring_coil_fist", "wall_breaker_slam", "five_needle_loom", "barbed_recall"],
]


def is_outer_green(r: int, g: int, b: int) -> bool:
    return g > 135 and (g - max(r, b)) > 36


def is_pure_chroma_hole(r: int, g: int, b: int) -> bool:
    # Only punch out unmistakable bright neon chroma-key green inside icon holes
    return g > 195 and (g - max(r, b)) > 95 and r < 115 and b < 115


def remove_greenscreen(img: Image.Image, punch_holes: bool = True) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    visited = [[False] * w for _ in range(h)]
    bg = [[False] * w for _ in range(h)]
    q = deque()

    # Seed BFS from all 4 borders
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_outer_green(r, g, b) and not visited[y][x]:
                visited[y][x] = True
                bg[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if is_outer_green(r, g, b) and not visited[y][x]:
                visited[y][x] = True
                bg[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_outer_green(r, g, b):
                    visited[ny][nx] = True
                    bg[ny][nx] = True
                    q.append((nx, ny))

    # Optionally punch unmistakable bright neon green interior holes (e.g. between needles/loops)
    if punch_holes:
        hole_q = deque()
        for y in range(h):
            for x in range(w):
                if not bg[y][x]:
                    r, g, b, _ = px[x, y]
                    if is_pure_chroma_hole(r, g, b):
                        bg[y][x] = True
                        hole_q.append((x, y))
        while hole_q:
            cx, cy = hole_q.popleft()
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h and not bg[ny][nx]:
                    r, g, b, _ = px[nx, ny]
                    if is_outer_green(r, g, b):
                        bg[ny][nx] = True
                        hole_q.append((nx, ny))

    # Apply transparency
    for y in range(h):
        for x in range(w):
            if bg[y][x]:
                px[x, y] = (0, 0, 0, 0)

    # Edge-only despill (clean green JPEG fringe within 2px of transparent boundary)
    edge_dist = [[99] * w for _ in range(h)]
    eq = deque()
    for y in range(h):
        for x in range(w):
            if bg[y][x]:
                edge_dist[y][x] = 0
                eq.append((x, y))
    while eq:
        cx, cy = eq.popleft()
        cd = edge_dist[cy][cx]
        if cd >= 3:
            continue
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and edge_dist[ny][nx] > cd + 1:
                edge_dist[ny][nx] = cd + 1
                eq.append((nx, ny))

    for y in range(h):
        for x in range(w):
            d = edge_dist[y][x]
            if 1 <= d <= 3:
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                mx = max(r, b)
                green_excess = g - mx
                if green_excess > 18:
                    # If 1px fringe is overwhelmingly green, fade alpha cleanly
                    if d == 1 and green_excess > 55 and g > 110:
                        px[x, y] = (0, 0, 0, 0)
                    else:
                        new_g = min(g, mx + 6)
                        new_a = a if d > 1 else max(0, min(255, int(a * (1.0 - max(0, green_excess - 25) / 140.0))))
                        px[x, y] = (r, new_g, b, new_a)

    return rgba


def trim_and_fit(img: Image.Image, target_w: int, target_h: int, pad: int = 4) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        return Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    avail_w = target_w - pad * 2
    avail_h = target_h - pad * 2
    scale = min(avail_w / cw, avail_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    canvas.paste(resized, ((target_w - nw) // 2, (target_h - nh) // 2), resized)
    return canvas


def process_cards():
    cards = []
    for out_name, src_name in CARD_SOURCES.items():
        src_path = os.path.join(BRAIN_DIR, src_name)
        im = Image.open(src_path)
        clean = remove_greenscreen(im, punch_holes=(out_name == "card_prismatic_frame.png"))
        bbox = clean.getbbox()
        if bbox:
            clean = clean.crop(bbox)
        # Keep crisp aspect ratio at high resolution (360x540)
        fitted = trim_and_fit(clean, 360, 540, pad=2)
        out_path = os.path.join(UI_OUT_DIR, out_name)
        fitted.save(out_path, "PNG")
        print(f"Saved card: {out_path} ({fitted.size})")
        cards.append(fitted)
    return cards


def process_icon_sheet(src_name: str, grid_ids: list[list[str]]):
    src_path = os.path.join(BRAIN_DIR, src_name)
    im = Image.open(src_path)
    w, h = im.size
    cols = len(grid_ids[0])
    rows = len(grid_ids)
    cell_w = w / cols
    cell_h = h / rows
    out_icons = []
    for r in range(rows):
        for c in range(cols):
            relic_id = grid_ids[r][c]
            x0 = int(round(c * cell_w))
            y0 = int(round(r * cell_h))
            x1 = int(round((c + 1) * cell_w))
            y1 = int(round((r + 1) * cell_h))
            cell = im.crop((x0, y0, x1, y1))
            clean = remove_greenscreen(cell, punch_holes=True)
            fitted = trim_and_fit(clean, 96, 96, pad=5)
            out_path = os.path.join(AUG_OUT_DIR, f"{relic_id}.png")
            fitted.save(out_path, "PNG")
            print(f"Saved icon: {out_path}")
            out_icons.append((relic_id, fitted))
    return out_icons


def build_preview(cards, icons):
    # Dark winter navy backdrop so any leftover green fringe is 100% obvious
    pw, ph = 1140, 820
    board = Image.new("RGBA", (pw, ph), (20, 26, 42, 255))
    # Top row: 3 cards scaled down to 260x390
    for i, card in enumerate(cards):
        thumb = card.resize((260, 390), Image.Resampling.LANCZOS)
        board.paste(thumb, (60 + i * 340, 24), thumb)
    # Bottom rows: 16 icons (8 per row)
    for idx, (_rid, icon) in enumerate(icons):
        row = idx // 8
        col = idx % 8
        board.paste(icon, (60 + col * 128, 445 + row * 124), icon)
    board.save(PREVIEW_OUT, "PNG")
    print(f"Saved preview: {PREVIEW_OUT}")


if __name__ == "__main__":
    cards = process_cards()
    icons = process_icon_sheet(SHEET_1_FILE, SHEET_1_IDS)
    icons += process_icon_sheet(SHEET_2_FILE, SHEET_2_IDS)
    build_preview(cards, icons)
