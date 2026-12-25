import os
from PIL import Image, ImageChops, ImageEnhance, ImageFilter, ImageOps

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\81e3fad6-9c52-4e6c-b026-792382730811"
PROJECT_DIR = r"E:\Antigravity_Outputs\Hackthon\WEIPAI"
OUT_ASSETS = os.path.join(PROJECT_DIR, "public", "assets")
OUT_SPRITES = os.path.join(OUT_ASSETS, "sprites")

SRC_VILLAGE = os.path.join(BRAIN_DIR, "arena_winter_courtyard_color_1798211849113.jpg")
SRC_FINALE = os.path.join(BRAIN_DIR, "finale_boss_arena_observatory_1798212223489.jpg")
SRC_SHEET = os.path.join(BRAIN_DIR, "weipai_winter_sprite_sheet_1798212021337.jpg")


def make_vintage_sketch(img_rgb: Image.Image) -> Image.Image:
    """将全彩底图派生为温暖复古羊皮纸炭笔素描版（供拆掉[2]水彩调色盘时圈外衬底）"""
    gray = ImageOps.grayscale(img_rgb)
    gray = ImageEnhance.Contrast(gray).enhance(1.22)
    edges = gray.filter(ImageFilter.FIND_EDGES)
    inv_edges = ImageOps.invert(edges)
    inv_edges = ImageEnhance.Brightness(inv_edges).enhance(1.12)
    blended = ImageChops.multiply(gray, inv_edges)

    # 映射至温暖炭笔墨色 (#2B2523) -> 淡羊皮纸灰白 (#EBE1CE)
    sketch_rgb = ImageOps.colorize(blended, black="#262120", mid="#888078", white="#efe6d5")
    return sketch_rgb


def process_arena(src_path: str, color_name: str, sketch_name: str) -> None:
    img = Image.open(src_path).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    color_out = os.path.join(OUT_ASSETS, color_name)
    sketch_out = os.path.join(OUT_ASSETS, sketch_name)
    img.save(color_out, quality=92)
    sketch = make_vintage_sketch(img)
    sketch.save(sketch_out, quality=90)
    print(f"[OK] Arena saved: {color_name} + {sketch_name}")


def chroma_key_cell(cell_rgb: Image.Image) -> Image.Image:
    """抠除 #00FF00 绿幕、消除边缘绿溢（Despill），并居中裁切为正方形透明 PNG"""
    rgba = cell_rgb.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size

    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            # 绿幕显著度判定 (JPEG 抗锯齿兼容)
            green_excess = g - max(r, b)
            if g > 135 and green_excess > 52:
                px[x, y] = (0, 0, 0, 0)
            elif green_excess > 22:
                # 柔化边缘并去除绿边溢色 (Despill)
                alpha = max(0, min(255, int(255 * (1.0 - (green_excess - 22) / 34.0))))
                clean_g = min(g, int((r + b) * 0.55 + 15))
                px[x, y] = (r, clean_g, b, alpha)

    bbox = rgba.getbbox()
    if not bbox:
        return rgba.resize((128, 128))

    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    side = int(max(cw, ch) * 1.08)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(cropped, ((side - cw) // 2, (side - ch) // 2), cropped)
    return canvas.resize((128, 128), Image.Resampling.NEAREST)


def slice_sprites() -> None:
    sheet = Image.open(SRC_SHEET).convert("RGB")
    sw, sh = sheet.size
    cw = sw // 4
    ch = sh // 2

    names = [
        ["unit143.png", "slime.png", "scissor_crab.png", "wisp.png"],
        ["villager.png", "sleeping_girl.png", "campfire.png", "boss_colossus.png"],
    ]

    for row in range(2):
        for col in range(4):
            pad_x = int(cw * 0.03)
            pad_y = int(ch * 0.04)
            box = (
                col * cw + pad_x,
                row * ch + pad_y,
                (col + 1) * cw - pad_x,
                (row + 1) * ch - pad_y,
            )
            cell = sheet.crop(box)
            sprite = chroma_key_cell(cell)
            out_path = os.path.join(OUT_SPRITES, names[row][col])
            sprite.save(out_path, "PNG")
            print(f"[OK] Sliced transparent sprite: {names[row][col]}")


if __name__ == "__main__":
    os.makedirs(OUT_SPRITES, exist_ok=True)
    process_arena(SRC_VILLAGE, "arena_village_color.jpg", "arena_village_sketch.jpg")
    process_arena(SRC_FINALE, "arena_finale_color.jpg", "arena_finale_sketch.jpg")
    slice_sprites()
