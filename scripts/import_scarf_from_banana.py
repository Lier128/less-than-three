"""
Import a web-generated Nano Banana sprite sheet (chroma-key #00FF00 green background)
into the game's seamless knitted scarf textures:
  - public/assets/sprites/scarf_tile.png
  - public/assets/sprites/scarf_tail.png
  - public/assets/sprites/scarf_tile_fire.png
  - public/assets/sprites/scarf_tail_fire.png

Usage:
  python scripts/import_scarf_from_banana.py path/to/banana_scarf_sheet.png
  python scripts/import_scarf_from_banana.py --tile path/to/tile.png --tail path/to/tail.png
"""

from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
SPRITES_DIR = ROOT / "public" / "assets" / "sprites"


def remove_chroma_green(img: Image.Image) -> Image.Image:
    """Chroma-key pure green (#00FF00) background with clean despill on fringes."""
    rgba = img.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size

    # Sample top-left corner to adapt to slight green-screen hue shifts
    bg_r, bg_g, bg_b, _ = px[2, 2]
    is_green_bg = bg_g > max(bg_r, bg_b) + 35

    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if is_green_bg:
                excess_g = g - max(r, b)
                if excess_g > 42 and g > 90:
                    px[x, y] = (0, 0, 0, 0)
                elif excess_g > 18 and g > 70:
                    # Semi-transparent soft edge + green despill
                    alpha = int(max(0, min(255, (42 - excess_g) / 24.0 * 255)))
                    new_g = min(g, max(r, b))
                    px[x, y] = (r, new_g, b, alpha)
                elif excess_g > 0:
                    px[x, y] = (r, min(g, max(r, b) + 4), b, a)
            else:
                # Fallback: white/near-uniform corner key
                dist = abs(r - bg_r) + abs(g - bg_g) + abs(b - bg_b)
                if dist < 45:
                    px[x, y] = (0, 0, 0, 0)

    return rgba


def split_top_bottom_rows(cutout: Image.Image) -> tuple[Image.Image, Image.Image]:
    """Find the vertical gap separating top strip (tile) and bottom strip (tail)."""
    w, h = cutout.size
    px = cutout.load()
    row_counts = [sum(1 for x in range(w) if px[x, y][3] > 30) for y in range(h)]

    # Find contiguous occupied vertical bands
    bands: list[tuple[int, int]] = []
    in_band = False
    start = 0
    for y, cnt in enumerate(row_counts):
        if cnt > 8 and not in_band:
            start = y
            in_band = True
        elif cnt <= 8 and in_band:
            if y - start >= 12:
                bands.append((start, y))
            in_band = False
    if in_band and h - start >= 12:
        bands.append((start, h))

    if len(bands) < 2:
        mid = h // 2
        return cutout.crop((0, 0, w, mid)), cutout.crop((0, mid, w, h))

    top_band = bands[0]
    bot_band = bands[-1]
    return (
        cutout.crop((0, max(0, top_band[0] - 2), w, min(h, top_band[1] + 2))),
        cutout.crop((0, max(0, bot_band[0] - 2), w, min(h, bot_band[1] + 2))),
    )


def crop_tight(img: Image.Image, pad: int = 0) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        return img
    x0, y0, x1, y1 = bbox
    return img.crop((
        max(0, x0 - pad),
        max(0, y0 - pad),
        min(img.width, x1 + pad),
        min(img.height, y1 + pad),
    ))


def make_horizontally_seamless(strip: Image.Image, target_h: int = 28) -> Image.Image:
    """Trim 6% end caps from a horizontal strip and cross-blend edges for seamless tiling."""
    tight = crop_tight(strip, pad=0)
    trim = max(4, int(tight.width * 0.08))
    core = tight.crop((trim, 0, max(trim + 32, tight.width - trim), tight.height))

    # Scale cleanly to target_h (28px -> 2x HiDPI for ~13.8px rendered height)
    scale = target_h / max(1, core.height)
    target_w = max(64, min(192, int(round(core.width * scale))))
    resized = core.resize((target_w, target_h), Image.Resampling.LANCZOS)

    # Cross-fade left/right 12% overlap so x=0 and x=w-1 join seamlessly
    blend_w = max(8, target_w // 8)
    out_w = target_w - blend_w
    out = Image.new("RGBA", (out_w, target_h), (0, 0, 0, 0))
    src_px = resized.load()
    dst_px = out.load()

    for y in range(target_h):
        for x in range(out_w):
            if x < blend_w:
                t = x / float(blend_w)
                a = src_px[x, y]
                b = src_px[x + out_w, y]
                dst_px[x, y] = tuple(int(round(b[c] * (1 - t) + a[c] * t)) for c in range(4))
            else:
                dst_px[x, y] = src_px[x, y]
    return out


def normalize_tail(tail_img: Image.Image, tile_h: int = 28) -> Image.Image:
    """Scale tail sprite so its right-side scarf height matches tile_h and fits 96x44."""
    tight = crop_tight(tail_img, pad=1)
    # Estimate scarf body height from the right 25% of the tail sprite
    right_part = tight.crop((int(tight.width * 0.72), 0, tight.width, tight.height))
    rb = right_part.getbbox()
    body_h = (rb[3] - rb[1]) if rb else tight.height
    scale = tile_h / max(1, body_h)

    new_w = max(32, int(round(tight.width * scale)))
    new_h = max(tile_h, int(round(tight.height * scale)))
    scaled = tight.resize((new_w, new_h), Image.Resampling.LANCZOS)

    # Center vertically into a clean 96x44 canvas with right-aligned body join
    canvas = Image.new("RGBA", (96, 44), (0, 0, 0, 0))
    paste_x = max(0, 96 - new_w)
    paste_y = (44 - new_h) // 2
    canvas.alpha_composite(scaled, (paste_x, paste_y))
    return canvas


def to_fire_ember_palette(img: Image.Image) -> Image.Image:
    """Derive warm glowing molten-gold ember night version from the red wool sprite."""
    out = img.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            lum = (0.35 * r + 0.50 * g + 0.15 * b) / 255.0
            nr = min(255, int(r * 1.08 + 22))
            ng = min(255, int(g * 1.45 + lum * 130))
            nb = min(255, int(b * 0.45 + max(0.0, lum - 0.65) * 180))
            px[x, y] = (nr, ng, nb, a)
    return ImageEnhance.Contrast(out).enhance(1.06)


def main() -> None:
    parser = argparse.ArgumentParser(description="Import Nano Banana scarf sprite sheet into public/assets/sprites/")
    parser.add_argument("sheet", nargs="?", help="Two-row chroma-key sprite sheet PNG/JPG")
    parser.add_argument("--tile", help="Optional separate seamless tile image")
    parser.add_argument("--tail", help="Optional separate tail tassel image")
    args = parser.parse_args()

    if args.tile and args.tail:
        tile_raw = remove_chroma_green(Image.open(args.tile))
        tail_raw = remove_chroma_green(Image.open(args.tail))
    elif args.sheet:
        cutout = remove_chroma_green(Image.open(args.sheet))
        tile_raw, tail_raw = split_top_bottom_rows(cutout)
    else:
        raise SystemExit("Please pass a sprite sheet path or both --tile and --tail.")

    wool_tile = make_horizontally_seamless(tile_raw, target_h=28)
    wool_tail = normalize_tail(tail_raw, tile_h=28)
    fire_tile = to_fire_ember_palette(wool_tile)
    fire_tail = to_fire_ember_palette(wool_tail)

    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    wool_tile.save(SPRITES_DIR / "scarf_tile.png")
    wool_tail.save(SPRITES_DIR / "scarf_tail.png")
    fire_tile.save(SPRITES_DIR / "scarf_tile_fire.png")
    fire_tail.save(SPRITES_DIR / "scarf_tail_fire.png")
    print(f"Imported scarf sprites -> {SPRITES_DIR}")
    print(f"  scarf_tile.png: {wool_tile.size}, scarf_tail.png: {wool_tail.size}")


if __name__ == "__main__":
    main()
