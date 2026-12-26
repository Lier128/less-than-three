import collections
import os
from PIL import Image

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\9b32ecf3-8f30-4872-bc64-576800b7c3e9"
REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_SPRITES = os.path.join(REPO_DIR, "public", "assets", "sprites")
OUT_UI = os.path.join(REPO_DIR, "public", "assets", "ui")


def is_green_bg(r: int, g: int, b: int) -> bool:
    green_excess = g - max(r, b)
    return g > 118 and green_excess > 38


def flood_chroma_key_raw(cell_rgb: Image.Image, aggressive_inner: bool = True) -> Image.Image:
    """
    四边连通洪泛清除 #00FF00 绿幕 + 仅清除高饱和纯绿封闭孔（保护橄榄绿小妖肤色、松针与铜绿锈迹）
    + 两轮贴边 Despill，返回紧裁前 RGBA 图。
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

    # 清除高饱和纯绿封闭孔（护盾环中心、武器环缝、齿轮孔等），严格高阈值绝不伤及松针/铜锈/小妖肤色
    if aggressive_inner:
        inner_q: collections.deque[tuple[int, int]] = collections.deque()
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a > 0 and g > 190 and (g - max(r, b)) > 105:
                    px[x, y] = (0, 0, 0, 0)
                    inner_q.append((x, y))
        while inner_q:
            cx, cy = inner_q.popleft()
            for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    r, g, b, a = px[nx, ny]
                    if a > 0 and g > 132 and (g - max(r, b)) > 52:
                        px[nx, ny] = (0, 0, 0, 0)
                        inner_q.append((nx, ny))

    # 两轮贴边 Despill：去除贴近透明边缘的绿幕溢色与半透绿雾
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
                    new_a = max(0, min(a, int(a * (1.0 - (green_excess - 14) / 34.0))))
                    clean_g = min(g, int((r + b) * 0.52 + 10))
                    edge_updates.append((x, y, (r, clean_g, b, new_a)))
        for x, y, val in edge_updates:
            px[x, y] = val

    return rgba


def save_square_sprite(cell_rgb: Image.Image, out_path: str, size: int, aggressive_inner: bool = True) -> None:
    rgba = flood_chroma_key_raw(cell_rgb, aggressive_inner=aggressive_inner)
    bbox = rgba.getbbox()
    if not bbox:
        raise RuntimeError(f"Empty bbox after chroma-key for {out_path}")
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    side = int(max(cw, ch) * 1.06)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(cropped, ((side - cw) // 2, (side - ch) // 2), cropped)
    out = canvas.resize((size, size), Image.Resampling.LANCZOS)
    # 清理缩放后极低 alpha 噪点
    opx = out.load()
    for y in range(size):
        for x in range(size):
            r, g, b, a = opx[x, y]
            if a < 18:
                opx[x, y] = (0, 0, 0, 0)
    out.save(out_path, "PNG")
    print(f"[OK] {os.path.relpath(out_path, REPO_DIR)} ({size}x{size})")


def save_aspect_ui(cell_rgb: Image.Image, out_path: str, target_w: int) -> None:
    rgba = flood_chroma_key_raw(cell_rgb, aggressive_inner=True)
    bbox = rgba.getbbox()
    if not bbox:
        raise RuntimeError(f"Empty bbox after chroma-key for {out_path}")
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    target_h = max(1, int(round(ch * (target_w / float(cw)))))
    out = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)
    opx = out.load()
    for y in range(target_h):
        for x in range(target_w):
            r, g, b, a = opx[x, y]
            if a < 18:
                opx[x, y] = (0, 0, 0, 0)
    out.save(out_path, "PNG")
    print(f"[OK] {os.path.relpath(out_path, REPO_DIR)} ({target_w}x{target_h})")


def slice_2x2(
    src_filename: str,
    specs: list[tuple[str, str, int, bool]],
) -> None:
    """specs order: [TL, TR, BL, BR] of (out_dir, filename, size, aggressive_inner)"""
    src_path = os.path.join(BRAIN_DIR, src_filename)
    if not os.path.exists(src_path):
        raise FileNotFoundError(f"Missing source sheet: {src_path}")
    img = Image.open(src_path).convert("RGB")
    w, h = img.size
    mx, my = w // 2, h // 2
    pad = int(w * 0.008)
    boxes = [
        (pad, pad, mx - pad, my - pad),
        (mx + pad, pad, w - pad, my - pad),
        (pad, my + pad, mx - pad, h - pad),
        (mx + pad, my + pad, w - pad, h - pad),
    ]
    for box, (out_dir, fname, sz, agg) in zip(boxes, specs):
        save_square_sprite(img.crop(box), os.path.join(out_dir, fname), sz, aggressive_inner=agg)


if __name__ == "__main__":
    os.makedirs(OUT_SPRITES, exist_ok=True)
    os.makedirs(OUT_UI, exist_ok=True)

    # Batch 1: 3 New Top-Down Bosses + Final Boss Phase 3
    slice_2x2(
        "bosses_sprite_sheet_2x2_v3_1798303794885.jpg",
        [
            (OUT_SPRITES, "lantern_warden.png", 224, True),
            (OUT_SPRITES, "mirror_self.png", 200, True),
            (OUT_SPRITES, "frost_executioner.png", 224, True),
            (OUT_SPRITES, "boss_colossus_phase3.png", 256, True),
        ],
    )

    # Batch 2: 2 New Top-Down Elites + 2 Upgraded Old Bosses (True Top-Down)
    slice_2x2(
        "winter_clockwork_enemies_topdown_sheet_1798303837066.jpg",
        [
            (OUT_SPRITES, "frost_bomber.png", 144, True),
            (OUT_SPRITES, "prism_weaver.png", 160, True),
            (OUT_SPRITES, "fire_eater_yeti_td.png", 224, True),
            (OUT_SPRITES, "avalanche_warden_td.png", 224, True),
        ],
    )

    # Batch 3: 4 Upgraded Old Elites (True Top-Down)
    slice_2x2(
        "topdown_winter_clockwork_spritesheet_2x2_1798303782103.jpg",
        [
            (OUT_SPRITES, "pendulum_golem_td.png", 160, True),
            (OUT_SPRITES, "mirror_husk_td.png", 160, True),
            (OUT_SPRITES, "frost_priest_td.png", 160, True),
            (OUT_SPRITES, "storm_herald_td.png", 160, True),
        ],
    )

    # Batch 4: 4 Upgraded Old Mobs (True Top-Down)
    slice_2x2(
        "winter_enemies_topdown_spritesheet_1798303778495.jpg",
        [
            (OUT_SPRITES, "slime_td.png", 128, True),
            (OUT_SPRITES, "wisp_td.png", 128, True),
            (OUT_SPRITES, "split_snowball_td.png", 144, True),
            (OUT_SPRITES, "ice_skater_wraith_td.png", 160, True),
        ],
    )

    # Batch 5: Snow Roller Top-Down + Shield Ring + Deflect Orb + Frost Scythe VFX
    slice_2x2(
        "winter_boss_spritesheet_2x2_1798303778029.jpg",
        [
            (OUT_SPRITES, "snow_roller_td.png", 144, False),  # 保护小妖橄榄绿肤色与尖耳！
            (OUT_SPRITES, "vfx_yarn_shield_ring.png", 192, True),
            (OUT_SPRITES, "vfx_deflect_orb.png", 144, True),
            (OUT_SPRITES, "vfx_frost_scythe.png", 160, True),
        ],
    )

    # Batch 6A: 3 Custom Weapon Emblems + Top-Down Dawn Portal
    slice_2x2(
        "weipai_emblems_portal_sheet_1798303772325.jpg",
        [
            (OUT_UI, "weapon_emblem_loop.png", 160, True),
            (OUT_UI, "weapon_emblem_fist.png", 160, True),
            (OUT_UI, "weapon_emblem_shuttle.png", 160, True),
            (OUT_SPRITES, "stage_portal.png", 224, True),
        ],
    )

    # Batch 6B: Ornate Boss HP Bar Frame & Winter HUD Ribbon Frame
    ui_path = os.path.join(BRAIN_DIR, "winter_ui_frames_sheet_1798303776352.jpg")
    if not os.path.exists(ui_path):
        raise FileNotFoundError(f"Missing UI frames sheet: {ui_path}")
    ui_img = Image.open(ui_path).convert("RGB")
    uw, uh = ui_img.size
    mid_y = int(uh * 0.49)
    save_aspect_ui(ui_img.crop((8, 8, uw - 8, mid_y)), os.path.join(OUT_UI, "boss_bar_frame.png"), 640)
    save_aspect_ui(ui_img.crop((8, mid_y, uw - 8, uh - 8)), os.path.join(OUT_UI, "hud_ribbon_frame.png"), 640)
