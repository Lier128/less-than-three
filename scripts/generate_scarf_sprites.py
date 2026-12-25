"""
Generate hand-crafted 16-bit pixel-art knitted red wool scarf sprites:
  - public/assets/sprites/scarf_tile.png       (96x28, 2x crisp pixel-art seamless braided knit)
  - public/assets/sprites/scarf_tail.png       (84x36, 2x crisp matching cuff stripes + flowing wool tassels)
  - public/assets/sprites/scarf_tile_fire.png  (96x28, glowing night ember-gold knit)
  - public/assets/sprites/scarf_tail_fire.png  (84x36, glowing night ember-gold cuff + tassels)

Also renders a visual verification composite on top of arena_village_color.jpg and arena_finale_color.jpg
so the rendered curved scarf can be inspected directly.
"""

from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SPRITES_DIR = ROOT / "public" / "assets" / "sprites"
PREVIEW_PATH = ROOT / "docs" / "assets" / "scarf_preview_check.png"


WOOL_PALETTE = {
    "outline": (72, 18, 30, 255),        # #48121e warm dark wine outline
    "deep": (132, 20, 38, 255),          # #841426 ply valley crease
    "shade": (172, 28, 48, 255),         # #ac1c30 lower shadow wool
    "mid": (214, 42, 62, 255),           # #d62a3e rich crimson wool body
    "bright": (240, 72, 90, 255),        # #f0485a sunlit scarlet ply
    "lit": (252, 118, 134, 255),         # #fc7686 soft coral-rose plush wool crest
    "spec": (255, 166, 178, 255),        # #ffa6b2 soft fuzzy wool loft (not plastic!)
    "cream": (255, 242, 202, 255),       # #fff2ca winter knit cream stripe
    "gold": (244, 192, 82, 255),         # #f4c052 cozy honey-gold weave
    "gold_shade": (196, 134, 40, 255),   # #c48628 gold crease
    "gold_lit": (255, 236, 162, 255),    # #ffeca2 gold highlight
}

FIRE_PALETTE = {
    "outline": (86, 24, 10, 255),        # #56180a charred ember outline
    "deep": (150, 32, 10, 255),          # #96200a deep ember groove
    "shade": (194, 54, 14, 255),         # #c2360e burnt vermilion
    "mid": (236, 90, 18, 255),           # #ec5a12 glowing fire wool
    "bright": (255, 144, 38, 255),       # #ff9026 bright flame ridge
    "lit": (255, 198, 82, 255),          # #ffc652 molten gold wool loft
    "spec": (255, 236, 162, 255),        # #ffeca2 warm ember sheen
    "cream": (255, 246, 206, 255),
    "gold": (255, 212, 92, 255),
    "gold_shade": (212, 132, 24, 255),
    "gold_lit": (255, 248, 208, 255),
}


def build_scarf_tile(pal: dict[str, tuple[int, int, int, int]]) -> Image.Image:
    """
    Build a 48x14 (native pixel-art grid, 4 repeats of 12px braided knit cable)
    horizontally seamless plush knitted wool scarf tile, then upscale 2x nearest -> 96x28.
    """
    w, h = 48, 14
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()

    # Period = 12 art pixels => 4 seamless repeats across 48px
    period = 12

    for x in range(w):
        p = x % period
        repeat_idx = x // period

        # Gently scalloped braided cable silhouette: puffs out 1px at cable bellies (p in 2..7)
        # and tucks in 1px at cable crossings (p in 10,11,0) so it reads unmistakably as braided wool!
        top_edge = 1 if (p in (0, 11)) else 0
        bot_edge = 12 if (p in (5, 6)) else 13
        # Keep top and bottom gently offset by half a phase (classic 2-strand twisted rope silhouette!)
        top_edge = 2 if p in (0, 1, 11) else 1
        bot_edge = 11 if p in (5, 6, 7) else 12

        for y in range(h):
            if y < top_edge or y > bot_edge:
                continue

            # Outer crisp dark wine pixel outline
            if y == top_edge or y == bot_edge:
                px[x, y] = pal["outline"]
                continue

            # Inner vertical coordinate normalized 0..1 from top inside to bottom inside
            inner_h = max(1, bot_edge - top_edge - 2)
            v = (y - (top_edge + 1)) / inner_h  # 0.0 (top) .. 1.0 (bottom)

            # Diagonal twisted 2-ply braid phase: diagonal slanted ridge across the scarf
            # diag runs smoothly mod period so x=0 and x=47 tile seamlessly!
            diag = (x - (y - 6.5) * 1.15) % period
            # Secondary counter-twist for knit stitch diamond depth
            knit_v = (x + (y - 6.5) * 0.85) % 6

            # Distance from ply groove (groove at diag near 0 / period)
            groove_dist = min(diag, period - diag)

            # Determine base ply shading (top sunlit -> bottom shaded + 3D ply puff)
            if groove_dist < 1.15:
                # Deep diagonal crease between twisted wool plies
                color = pal["deep"] if v > 0.25 else pal["shade"]
            elif groove_dist < 2.05:
                # Transition slope into crease
                if v < 0.38:
                    color = pal["mid"]
                elif v < 0.72:
                    color = pal["shade"]
                else:
                    color = pal["deep"]
            else:
                # Crown of the plush twisted wool ply!
                # Center-top of the ply belly (diag around 5..7) catches the warmest light
                crown_dist = abs(diag - 5.8)
                if v < 0.22:
                    color = pal["lit"] if crown_dist < 2.2 else pal["bright"]
                elif v < 0.48:
                    # Soft fuzzy wool loft dithering across crown (avoids glossy candy-cane dot)
                    if crown_dist < 1.8 and ((x + y) % 2 == 0):
                        color = pal["spec"]
                    elif crown_dist < 3.1:
                        color = pal["lit"]
                    else:
                        color = pal["bright"]
                elif v < 0.74:
                    # Subtle knit stitch rib modulation inside mid belly
                    if knit_v < 1.2 and crown_dist > 2.2:
                        color = pal["shade"]
                    elif crown_dist < 2.2:
                        color = pal["bright"]
                    else:
                        color = pal["mid"]
                else:
                    # Rounded lower wool belly + subtle bounce light before dark bottom outline
                    if y == bot_edge - 1:
                        color = pal["deep"] if crown_dist > 2.4 else pal["shade"]
                    else:
                        color = pal["mid"] if crown_dist < 2.0 else pal["shade"]

            px[x, y] = color

    # Upscale 2x nearest-neighbor for crisp 16-bit pixel art at HiDPI / rotated sampling
    return img.resize((w * 2, h * 2), Image.Resampling.NEAREST)


def build_scarf_tail(pal: dict[str, tuple[int, int, int, int]], tile_2x: Image.Image) -> Image.Image:
    """
    Build a 48x22 native pixel-art scarf tail cap (upscaled 2x -> 96x44):
      - Right side (x = 29..47): exact continuation of the knitted scarf body (aligned at y=4..17)
      - Cuff band (x = 20..29): softly curved cozy cream + honey-gold hand-knitted winter scarf stripes
      - Left fringe (x = 1..19): 5 gracefully flowing, tapered plush crimson & gold pixel wool tassels
    Pivot point (cuff join): x = 29 (58px in 2x), y = 11 (22px in 2x).
    """
    w, h = 48, 22
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()

    tile_1x = tile_2x.resize((48, 14), Image.Resampling.NEAREST)
    tpx = tile_1x.load()

    # 1. Copy matching knitted scarf continuation into x = 22..47 (shifted +4px so y=4..17)
    for x in range(22, w):
        src_x = (x - 22) % 48
        for ty in range(14):
            c = tpx[src_x, ty]
            if c[3] > 0:
                px[x, ty + 4] = c

    # 2. Paint cozy rounded winter scarf knit cuff with cream & honey-gold stripes (x = 20..29)
    for x in range(20, 30):
        # Gently rounded cuff silhouette (flares slightly outward toward fringe)
        top_y = 4 if x <= 23 else 5
        bot_y = 17 if x <= 23 else 16
        # Clear above/below
        for yy in range(0, top_y):
            px[x, yy] = (0, 0, 0, 0)
        for yy in range(bot_y + 1, h):
            px[x, yy] = (0, 0, 0, 0)

        px[x, top_y] = pal["outline"]
        px[x, bot_y] = pal["outline"]

        for y in range(top_y + 1, bot_y):
            v = (y - (top_y + 1)) / max(1, (bot_y - top_y - 2))
            stitch = (y + x) % 2 == 0
            if x in (27, 28):
                # Warm cream knit stripe
                if v < 0.35:
                    px[x, y] = pal["cream"]
                elif v < 0.72:
                    px[x, y] = pal["gold_lit"] if stitch else pal["cream"]
                else:
                    px[x, y] = pal["gold"]
            elif x == 29:
                # Soft crimson weave blend into main braid (no harsh hard vertical line!)
                px[x, y] = pal["bright"] if v < 0.35 else (pal["mid"] if v < 0.7 else pal["shade"])
            elif x in (25, 26):
                # Cozy crimson divider rib
                px[x, y] = pal["lit"] if v < 0.28 else (pal["mid"] if v < 0.72 else pal["deep"])
            elif x in (22, 23, 24):
                # Honey-gold knit stripe with soft top highlight
                if x == 23 and 0.14 < v < 0.52:
                    px[x, y] = pal["gold_lit"]
                elif v < 0.66:
                    px[x, y] = pal["gold"]
                else:
                    px[x, y] = pal["gold_shade"]
            elif x == 21:
                # Plush crimson hem collar
                px[x, y] = pal["lit"] if v < 0.32 else (pal["mid"] if v < 0.7 else pal["deep"])
            elif x == 20:
                # Stitched cuff edge with golden tassel knots
                px[x, y] = pal["gold_lit"] if y in (6, 10, 11, 15) else pal["outline"]

    # 3. Paint 5 flowing, gracefully fanning plush wool fringe tassels (x = 2..19)
    # (start_y, end_y, length, col_main, col_hi, curve_bend)
    tassels = [
        (5.6, 2.5, 16.5, pal["mid"], pal["bright"], -1.35),
        (8.0, 6.2, 17.5, pal["bright"], pal["lit"], -0.65),
        (10.6, 10.6, 18.5, pal["gold"], pal["gold_lit"], 0.35),   # Cozy golden center thread
        (13.2, 15.0, 17.5, pal["mid"], pal["bright"], 0.65),
        (15.6, 18.7, 16.5, pal["shade"], pal["mid"], 1.35),
    ]

    tassel_points: list[tuple[int, int, tuple[int, int, int, int]]] = []
    for y0, y1, length, col_main, col_hi, bend in tassels:
        steps = int(length * 3)
        for s in range(steps + 1):
            t = s / steps
            fx = 19.3 - t * length
            fy = y0 + (y1 - y0) * t + math.sin(t * math.pi) * bend
            ix = int(round(fx))
            iy = int(round(fy))
            if 1 <= ix < 20 and 1 <= iy < h - 1:
                col = col_hi if (t < 0.42 or t > 0.85) else col_main
                tassel_points.append((ix, iy, col))
                # Soft tiny rounded wool knot puff at tip
                if t > 0.90 and 1 <= iy + 1 < h - 1:
                    tassel_points.append((ix, iy + 1, col_main))

    # Crisp dark-wine outline around tassel silhouettes
    for ix, iy, _ in tassel_points:
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nx, ny = ix + dx, iy + dy
            if 0 <= nx < 20 and 0 <= ny < h and px[nx, ny][3] == 0:
                px[nx, ny] = pal["outline"]

    for ix, iy, col in tassel_points:
        px[ix, iy] = col

    return img.resize((w * 2, h * 2), Image.Resampling.NEAREST)


def render_curve_preview(
    bg_path: Path,
    tile: Image.Image,
    tail: Image.Image,
    pts: list[tuple[float, float]],
    ribbon_h: float = 13.0,
    tile_world_len: float = 46.0,
) -> Image.Image:
    """Simulate the exact Canvas 2D sliced-ribbon mapping on top of a game background for visual review."""
    bg = Image.open(bg_path).convert("RGBA")
    overlay = Image.new("RGBA", bg.size, (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)

    # Resample smoothly
    cum = [0.0]
    for i in range(1, len(pts)):
        cum.append(cum[-1] + math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
    total_len = cum[-1]
    step = 3.2
    count = int(total_len / step)
    samples = []
    seg = 0
    for k in range(count + 1):
        ts = (k / count) * total_len
        while seg < len(cum) - 2 and cum[seg + 1] < ts:
            seg += 1
        t = (ts - cum[seg]) / max(1e-6, cum[seg + 1] - cum[seg])
        x = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * t
        y = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * t
        samples.append((x, y, ts))

    # 1. Soft shadow & warm ice reflection
    shadow_pts = [(x, y + 4.5) for x, y, _ in samples]
    odraw.line(shadow_pts, fill=(32, 46, 86, 62), width=11, joint="curve")
    refl_pts = [(x, y + 2.2) for x, y, _ in samples]
    odraw.line(refl_pts, fill=(220, 48, 72, 34), width=15, joint="curve")
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=1.2))
    bg = Image.alpha_composite(bg, overlay)

    # 2. Slice-map the seamless knitted tile along the curve
    tw, th = tile.size
    for i in range(len(samples) - 1):
        x0, y0, s0 = samples[i]
        x1, y1, s1 = samples[i + 1]
        # Skip the first 10px where the tail sprite sits
        if s1 < 10.0:
            continue
        dx = x1 - x0
        dy = y1 - y0
        seg_len = math.hypot(dx, dy)
        if seg_len < 0.2:
            continue
        ang_deg = -math.degrees(math.atan2(dy, dx))
        u0 = (s0 % tile_world_len) / tile_world_len
        sx0 = int(u0 * tw) % tw
        sw = max(2, int(round((seg_len / tile_world_len) * tw)) + 1)
        if sx0 + sw <= tw:
            crop = tile.crop((sx0, 0, sx0 + sw, th))
        else:
            part1 = tile.crop((sx0, 0, tw, th))
            part2 = tile.crop((0, 0, (sx0 + sw) - tw, th))
            crop = Image.new("RGBA", (sw, th))
            crop.paste(part1, (0, 0))
            crop.paste(part2, (tw - sx0, 0))

        dw = max(2, int(round(seg_len + 1.8)))
        dh = int(round(ribbon_h))
        piece = crop.resize((dw, dh), Image.Resampling.BILINEAR)
        rot = piece.rotate(ang_deg, resample=Image.Resampling.BICUBIC, expand=True)
        mx = int(round((x0 + x1) * 0.5 - rot.width * 0.5))
        my = int(round((y0 + y1) * 0.5 - rot.height * 0.5))
        bg.alpha_composite(rot, (mx, my))

    # 3. Stamp matching tail sprite seamlessly at the tail end
    tx0, ty0, _ = samples[0]
    tx1, ty1, _ = samples[min(5, len(samples) - 1)]
    tail_ang_deg = -math.degrees(math.atan2(ty1 - ty0, tx1 - tx0))
    scale = ribbon_h / 28.0
    tw_d = int(round(tail.width * scale))
    th_d = int(round(tail.height * scale))
    tail_scaled = tail.resize((tw_d, th_d), Image.Resampling.BILINEAR)
    # Shift anchor so the cuff/body join (x ~ 54% of tail sprite) aligns cleanly over samples[3]
    tail_rot = tail_scaled.rotate(tail_ang_deg, resample=Image.Resampling.BICUBIC, expand=True)
    ax, ay, _ = samples[min(3, len(samples) - 1)]
    bg.alpha_composite(tail_rot, (int(round(ax - tail_rot.width * 0.5)), int(round(ay - tail_rot.height * 0.5))))

    return bg


def main() -> None:
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)

    wool_tile = build_scarf_tile(WOOL_PALETTE)
    wool_tail = build_scarf_tail(WOOL_PALETTE, wool_tile)
    fire_tile = build_scarf_tile(FIRE_PALETTE)
    fire_tail = build_scarf_tail(FIRE_PALETTE, fire_tile)

    wool_tile.save(SPRITES_DIR / "scarf_tile.png")
    wool_tail.save(SPRITES_DIR / "scarf_tail.png")
    fire_tile.save(SPRITES_DIR / "scarf_tile_fire.png")
    fire_tail.save(SPRITES_DIR / "scarf_tail_fire.png")

    # Build a graceful figure-skating S-loop curve for visual verification
    curve_pts = []
    for i in range(90):
        t = i / 89.0
        ang = t * math.pi * 2.15 - 0.6
        cx = 620 + math.cos(ang) * (170 - t * 45) + math.sin(t * math.pi * 2) * 40
        cy = 365 + math.sin(ang) * (115 - t * 20)
        curve_pts.append((cx, cy))

    village_preview = render_curve_preview(
        ROOT / "public" / "assets" / "arena_village_color.jpg",
        wool_tile,
        wool_tail,
        curve_pts,
    )
    # Crop around the scarf loop + attach 4x sprite sheet strip at bottom for inspection
    crop_box = (300, 160, 980, 560)
    cropped = village_preview.crop(crop_box)
    sheet = Image.new("RGBA", (cropped.width, cropped.height + 140), (28, 22, 34, 255))
    sheet.paste(cropped, (0, 0))

    # Show 3x magnified wool & fire sprites on the bottom bar
    sheet.alpha_composite(wool_tile.resize((wool_tile.width * 2, wool_tile.height * 2), Image.Resampling.NEAREST), (20, cropped.height + 16))
    sheet.alpha_composite(wool_tail.resize((wool_tail.width * 2, wool_tail.height * 2), Image.Resampling.NEAREST), (235, cropped.height + 8))
    sheet.alpha_composite(fire_tile.resize((fire_tile.width * 2, fire_tile.height * 2), Image.Resampling.NEAREST), (20, cropped.height + 78))
    sheet.alpha_composite(fire_tail.resize((fire_tail.width * 2, fire_tail.height * 2), Image.Resampling.NEAREST), (235, cropped.height + 70))

    sheet.save(PREVIEW_PATH)
    print(f"Saved sprites to {SPRITES_DIR} and preview to {PREVIEW_PATH}")


if __name__ == "__main__":
    main()
