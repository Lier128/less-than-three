import os
from collections import deque
from PIL import Image

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\a223cf6d-1789-431e-93f1-de569e3eda47"
WORKTREE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BG_SRC = os.path.join(BRAIN_DIR, "clockwork_courier_pixelart_v2_1798298162558.jpg")
LOGO_SRC = os.path.join(BRAIN_DIR, "less_than_three_logo_1798298112711.jpg")

BG_OUT = os.path.join(WORKTREE_DIR, "public", "assets", "title_bg.jpg")
LOGO_OUT = os.path.join(WORKTREE_DIR, "public", "assets", "ui", "title_logo.png")
PREVIEW_OUT = os.path.join(WORKTREE_DIR, "docs", "assets", "title_assets_preview.png")


def is_outer_green(r: int, g: int, b: int) -> bool:
    return g > 130 and (g - max(r, b)) > 34


def is_pure_chroma_hole(r: int, g: int, b: int) -> bool:
    return g > 185 and (g - max(r, b)) > 80 and r < 120 and b < 120


def remove_greenscreen(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    visited = [[False] * w for _ in range(h)]
    bg = [[False] * w for _ in range(h)]
    q = deque()

    # 1. 四边连通洪泛清除外围纯绿幕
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

    # 2. 清除字母内部封闭孔洞中的纯亮绿（如 e、a、蝴蝶结环内）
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

    for y in range(h):
        for x in range(w):
            if bg[y][x]:
                px[x, y] = (0, 0, 0, 0)

    # 3. 仅针对紧邻透明边界 3px 内做两轮贴边 Despill，清除 JPEG 绿边溢色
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
                if green_excess > 14:
                    if d == 1 and green_excess > 45 and g > 100:
                        px[x, y] = (0, 0, 0, 0)
                    else:
                        new_g = min(g, mx + 4)
                        new_a = a if d > 1 else max(0, min(255, int(a * (1.0 - max(0, green_excess - 18) / 120.0))))
                        px[x, y] = (r, new_g, b, new_a)

    return rgba


def main() -> None:
    for p in (BG_SRC, LOGO_SRC):
        if not os.path.exists(p):
            raise FileNotFoundError(f"Source image missing: {p}")

    os.makedirs(os.path.dirname(BG_OUT), exist_ok=True)
    os.makedirs(os.path.dirname(LOGO_OUT), exist_ok=True)
    os.makedirs(os.path.dirname(PREVIEW_OUT), exist_ok=True)

    # 1. 输出 1280×720 高清无字冬夜像素背景图
    bg = Image.open(BG_SRC).convert("RGB")
    if bg.size != (1280, 720):
        bg = bg.resize((1280, 720), Image.Resampling.LANCZOS)
    bg.save(BG_OUT, "JPEG", quality=93, subsampling=0)
    print(f"Saved background: {BG_OUT} ({bg.size})")

    # 2. 抠出透明像素标题徽标并适度等比输出（宽 640px 保持高清晰度）
    logo_raw = Image.open(LOGO_SRC)
    logo_clean = remove_greenscreen(logo_raw)
    bbox = logo_clean.getbbox()
    if not bbox:
        raise RuntimeError("Title logo cutout produced empty image.")
    cropped = logo_clean.crop(bbox)
    cw, ch = cropped.size
    target_w = 640
    target_h = max(1, int(round(ch * (target_w / cw))))
    resized = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)
    pad = 8
    out_logo = Image.new("RGBA", (target_w + pad * 2, target_h + pad * 2), (0, 0, 0, 0))
    out_logo.paste(resized, (pad, pad), resized)
    out_logo.save(LOGO_OUT, "PNG")
    print(f"Saved title logo: {LOGO_OUT} ({out_logo.size})")

    # 3. 合成模拟预览图检验抠图边缘在深蓝夜空下零绿边
    preview = bg.convert("RGBA")
    logo_thumb = out_logo.resize((420, int(round(out_logo.height * (420 / out_logo.width)))), Image.Resampling.LANCZOS)
    preview.paste(logo_thumb, (790, 96), logo_thumb)
    preview.save(PREVIEW_OUT, "PNG")
    print(f"Saved preview check: {PREVIEW_OUT}")


if __name__ == "__main__":
    main()
