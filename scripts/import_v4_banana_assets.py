"""
Import Nano Banana v4.0 arenas (16:9) and 2x2 chroma-key (#00FF00) top-down sprite sheets
directly into public/assets/ with automatic vintage charcoal sketch derivation and green despill.

Usage:
  python scripts/import_v4_banana_assets.py \
    --pine path/to/pine.png \
    --lake path/to/lake.png \
    --bridge path/to/bridge.png \
    --monsters path/to/monsters_2x2.png \
    --bosses path/to/robot_bosses_2x2.png
"""

from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image, ImageChops, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT_ASSETS = ROOT / "public" / "assets"
OUT_SPRITES = OUT_ASSETS / "sprites"


def make_vintage_sketch(img_rgb: Image.Image) -> Image.Image:
    gray = ImageOps.grayscale(img_rgb)
    gray = ImageEnhance.Contrast(gray).enhance(1.22)
    edges = gray.filter(ImageFilter.FIND_EDGES)
    inv_edges = ImageOps.invert(edges)
    inv_edges = ImageEnhance.Brightness(inv_edges).enhance(1.12)
    blended = ImageChops.multiply(gray, inv_edges)
    return ImageOps.colorize(blended, black="#262120", mid="#888078", white="#efe6d5")


def import_arena(src: str, stem: str) -> None:
    img = Image.open(src).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    OUT_ASSETS.mkdir(parents=True, exist_ok=True)
    img.save(OUT_ASSETS / f"{stem}_color.jpg", quality=92)
    make_vintage_sketch(img).save(OUT_ASSETS / f"{stem}_sketch.jpg", quality=90)
    print(f"[OK] Imported arena: {stem}_color.jpg + {stem}_sketch.jpg")


def chroma_key_cell(cell_rgb: Image.Image, target_size: int = 128) -> Image.Image:
    rgba = cell_rgb.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            excess = g - max(r, b)
            if g > 120 and excess > 46:
                px[x, y] = (0, 0, 0, 0)
            elif excess > 20:
                alpha = max(0, min(255, int(255 * (1.0 - (excess - 20) / 26.0))))
                px[x, y] = (r, min(g, int((r + b) * 0.55 + 12)), b, alpha)
    bbox = rgba.getbbox()
    if not bbox:
        return rgba.resize((target_size, target_size))
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    side = int(max(cw, ch) * 1.08)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(cropped, ((side - cw) // 2, (side - ch) // 2), cropped)
    return canvas.resize((target_size, target_size), Image.Resampling.LANCZOS)


def slice_2x2(sheet_path: str, names: list[list[str]], size: int = 128) -> None:
    sheet = Image.open(sheet_path).convert("RGB")
    sw, sh = sheet.size
    cw, ch = sw // 2, sh // 2
    OUT_SPRITES.mkdir(parents=True, exist_ok=True)
    for r in range(2):
        for c in range(2):
            pad_x, pad_y = int(cw * 0.03), int(ch * 0.03)
            cell = sheet.crop((c * cw + pad_x, r * ch + pad_y, (c + 1) * cw - pad_x, (r + 1) * ch - pad_y))
            out = chroma_key_cell(cell, size)
            out.save(OUT_SPRITES / names[r][c], "PNG")
            print(f"[OK] Sliced sprite: {names[r][c]}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pine", help="Pine Forest arena image")
    ap.add_argument("--lake", help="Frozen Lake arena image")
    ap.add_argument("--bridge", help="Clocktower Bridge arena image")
    ap.add_argument("--monsters", help="2x2 new monsters sprite sheet")
    ap.add_argument("--bosses", help="2x2 robot + minibosses + awakened girl sheet")
    args = ap.parse_args()

    if args.pine:
        import_arena(args.pine, "arena_pine_forest")
    if args.lake:
        import_arena(args.lake, "arena_frozen_lake")
    if args.bridge:
        import_arena(args.bridge, "arena_clocktower_bridge")
    if args.monsters:
        slice_2x2(
            args.monsters,
            [["frost_rhino.png", "frost_priest.png"], ["split_snowball.png", "icicle_caster.png"]],
            size=128,
        )
    if args.bosses:
        slice_2x2(
            args.bosses,
            [["unit143_robot.png", "tailor_spider.png"], ["fire_eater_yeti.png", "awakened_girl.png"]],
            size=160,
        )


if __name__ == "__main__":
    main()
