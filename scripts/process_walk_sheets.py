import glob
import os
from PIL import Image

ARTIFACT_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\ddacac92-8ba4-4ce3-aee1-ed48b571e190"
OUT_SPRITES = r"E:\Antigravity_Outputs\Hackthon\WEIPAI\public\assets\sprites"

# (glob_pattern, output_filename, align_mode: 'bottom' | 'center')
TARGETS = [
    ("unit143_sheet_raw*.jpg", "unit143_sheet.png", "bottom"),
    ("fire_eater_yeti_sheet_raw*.jpg", "fire_eater_yeti_sheet.png", "bottom"),
    ("frost_priest_sheet_raw*.jpg", "frost_priest_sheet.png", "center"),
    ("slime_sheet_raw*.jpg", "slime_sheet.png", "bottom"),
    ("split_snowball_sheet_raw*.jpg", "split_snowball_sheet.png", "bottom"),
    ("wisp_sheet_raw*.jpg", "wisp_sheet.png", "center"),
]


def chroma_key_rgba(img_rgb: Image.Image) -> Image.Image:
    """Cleanly remove #00FF00 green screen and despill anti-aliased edges."""
    rgba = img_rgb.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size

    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            green_excess = g - max(r, b)
            if g > 130 and green_excess > 48:
                px[x, y] = (0, 0, 0, 0)
            elif green_excess > 18:
                alpha = max(0, min(255, int(255 * (1.0 - (green_excess - 18) / 34.0))))
                clean_g = min(g, int((r + b) * 0.54 + 12))
                px[x, y] = (r, clean_g, b, alpha)
    return rgba


def find_latest(pattern: str) -> str | None:
    matches = glob.glob(os.path.join(ARTIFACT_DIR, pattern))
    if not matches:
        return None
    matches.sort(key=lambda p: os.path.getmtime(p), reverse=True)
    return matches[0]


def process_sheet(src_path: str, out_name: str, align_mode: str) -> None:
    src = Image.open(src_path).convert("RGB")
    sw, sh = src.size
    col_w = sw / 2.0
    row_h = sh / 3.0

    # 1. Chroma key all 6 cells (3 rows x 2 cols) and extract tight bboxes
    cropped_cells: list[Image.Image] = []
    max_dim = 1

    for row in range(3):
        for col in range(2):
            # tiny 1.5% trim inside each cell border to avoid neighboring bleed
            pad_x = col_w * 0.015
            pad_y = row_h * 0.012
            box = (
                int(col * col_w + pad_x),
                int(row * row_h + pad_y),
                int((col + 1) * col_w - pad_x),
                int((row + 1) * row_h - pad_y),
            )
            cell_rgba = chroma_key_rgba(src.crop(box))
            bbox = cell_rgba.getbbox()
            if bbox:
                cropped = cell_rgba.crop(bbox)
            else:
                cropped = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
            max_dim = max(max_dim, cropped.size[0], cropped.size[1])
            cropped_cells.append(cropped)

    # 2. Uniformly scale all 6 frames using the SAME scale factor into 128x128 tiles
    tile_size = 128
    usable = 114
    scale = usable / float(max_dim)
    sheet_out = Image.new("RGBA", (tile_size * 2, tile_size * 3), (0, 0, 0, 0))

    for idx, crop in enumerate(cropped_cells):
        row = idx // 2
        col = idx % 2
        nw = max(1, int(round(crop.size[0] * scale)))
        nh = max(1, int(round(crop.size[1] * scale)))
        resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)

        # Clean faint stray alpha noise (< 24)
        rpx = resized.load()
        for yy in range(nh):
            for xx in range(nw):
                r, g, b, a = rpx[xx, yy]
                if a < 24:
                    rpx[xx, yy] = (0, 0, 0, 0)

        tile = Image.new("RGBA", (tile_size, tile_size), (0, 0, 0, 0))
        paste_x = (tile_size - nw) // 2
        if align_mode == "bottom":
            paste_y = (tile_size - 6) - nh
        else:
            paste_y = (tile_size - nh) // 2
        tile.paste(resized, (paste_x, max(2, paste_y)), resized)
        sheet_out.paste(tile, (col * tile_size, row * tile_size))

    out_path = os.path.join(OUT_SPRITES, out_name)
    sheet_out.save(out_path, "PNG")
    print(f"[OK] {out_name} <- {os.path.basename(src_path)} (max_dim={max_dim}, scale={scale:.3f})")


if __name__ == "__main__":
    os.makedirs(OUT_SPRITES, exist_ok=True)
    for pattern, out_name, align in TARGETS:
        src = find_latest(pattern)
        if not src:
            print(f"[MISSING] {pattern}")
            continue
        process_sheet(src, out_name, align)
