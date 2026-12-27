import os
from collections import deque
from PIL import Image

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\2f4f4211-618e-4f7a-a1df-fcbcc6d02bf4"
PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_UI_DIR = os.path.join(PROJECT_DIR, "public", "assets", "ui")
PREVIEW_OUT = os.path.join(PROJECT_DIR, "docs", "assets", "v65_ui_assets_preview.png")

SOURCES = {
    "test_bench_frame": os.path.join(BRAIN_DIR, "cozy_winter_rpg_ui_panel_frame_1798348253389.jpg"),
    "pause_menu_frame": os.path.join(BRAIN_DIR, "winter_pause_menu_frame_1798348224128.jpg"),
    "hud_exit_btn": os.path.join(BRAIN_DIR, "pause_exit_medallion_icon_1798348222270.jpg"),
    "test_bench_emblem": os.path.join(BRAIN_DIR, "clockwork_yarn_weaver_emblem_1798348222291.jpg"),
}


def is_outer_green(r: int, g: int, b: int, has_pine: bool) -> bool:
    excess = g - max(r, b)
    if has_pine:
        return (g > 158 and excess > 68) or (g > 205 and excess > 46)
    return g > 135 and excess > 38


def is_pure_chroma_hole(r: int, g: int, b: int) -> bool:
    return g > 175 and (g - max(r, b)) > 72 and r < 130 and b < 130


def remove_greenscreen(img: Image.Image, has_pine: bool = False, remove_holes: bool = True) -> Image.Image:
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
            if is_outer_green(r, g, b, has_pine) and not visited[y][x]:
                visited[y][x] = True
                bg[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if is_outer_green(r, g, b, has_pine) and not visited[y][x]:
                visited[y][x] = True
                bg[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_outer_green(r, g, b, has_pine):
                    visited[ny][nx] = True
                    bg[ny][nx] = True
                    q.append((nx, ny))

    # 2. 清除徽章内部封闭孔洞中的纯亮绿（齿轮镂空、指环孔洞等）
    if remove_holes:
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
                    if is_outer_green(r, g, b, has_pine):
                        bg[ny][nx] = True
                        hole_q.append((nx, ny))

    for y in range(h):
        for x in range(w):
            if bg[y][x]:
                px[x, y] = (0, 0, 0, 0)

    # 3. 紧邻透明边界 3px 内做贴边 Despill（带松针帧保护深松绿，仅去亮绿溢边）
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
                if has_pine:
                    if g > 148 and green_excess > 48:
                        if d == 1 and green_excess > 64:
                            px[x, y] = (0, 0, 0, 0)
                        else:
                            new_g = min(g, mx + 22)
                            new_a = a if d > 1 else max(0, min(255, int(a * 0.72)))
                            px[x, y] = (r, new_g, b, new_a)
                else:
                    if green_excess > 14:
                        if d == 1 and green_excess > 42 and g > 96:
                            px[x, y] = (0, 0, 0, 0)
                        else:
                            new_g = min(g, mx + 4)
                            new_a = a if d > 1 else max(0, min(255, int(a * (1.0 - max(0, green_excess - 16) / 115.0))))
                            px[x, y] = (r, new_g, b, new_a)

    return rgba


def fit_square_icon(img: Image.Image, size: int = 96, pad: int = 4) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        raise RuntimeError("Icon cutout produced empty image.")
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    inner = size - pad * 2
    scale = min(inner / cw, inner / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(resized, ((size - nw) // 2, (size - nh) // 2), resized)
    return out


def fit_frame(img: Image.Image, target_w: int, pad: int = 4) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        raise RuntimeError("Frame cutout produced empty image.")
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    nw = target_w
    nh = max(1, int(round(ch * (target_w / cw))))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (nw + pad * 2, nh + pad * 2), (0, 0, 0, 0))
    out.paste(resized, (pad, pad), resized)
    return out


def main() -> None:
    for key, path in SOURCES.items():
        if not os.path.exists(path):
            raise FileNotFoundError(f"Missing Nano Banana source [{key}]: {path}")

    os.makedirs(OUT_UI_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(PREVIEW_OUT), exist_ok=True)

    outputs: dict[str, Image.Image] = {}

    bench_raw = Image.open(SOURCES["test_bench_frame"])
    bench_clean = remove_greenscreen(bench_raw, has_pine=True, remove_holes=False)
    bench_out = fit_frame(bench_clean, target_w=880, pad=2)
    bench_path = os.path.join(OUT_UI_DIR, "test_bench_frame.png")
    bench_out.save(bench_path, "PNG")
    outputs["test_bench_frame"] = bench_out
    print(f"Saved {bench_path}: {bench_out.size}")

    pause_raw = Image.open(SOURCES["pause_menu_frame"])
    pause_clean = remove_greenscreen(pause_raw, has_pine=True, remove_holes=False)
    pause_out = fit_frame(pause_clean, target_w=540, pad=2)
    pause_path = os.path.join(OUT_UI_DIR, "pause_menu_frame.png")
    pause_out.save(pause_path, "PNG")
    outputs["pause_menu_frame"] = pause_out
    print(f"Saved {pause_path}: {pause_out.size}")

    exit_raw = Image.open(SOURCES["hud_exit_btn"])
    exit_clean = remove_greenscreen(exit_raw, has_pine=False, remove_holes=True)
    exit_out = fit_square_icon(exit_clean, size=96, pad=3)
    exit_path = os.path.join(OUT_UI_DIR, "hud_exit_btn.png")
    exit_out.save(exit_path, "PNG")
    outputs["hud_exit_btn"] = exit_out
    print(f"Saved {exit_path}: {exit_out.size}")

    emb_raw = Image.open(SOURCES["test_bench_emblem"])
    emb_clean = remove_greenscreen(emb_raw, has_pine=False, remove_holes=True)
    emb_out = fit_square_icon(emb_clean, size=96, pad=3)
    emb_path = os.path.join(OUT_UI_DIR, "test_bench_emblem.png")
    emb_out.save(emb_path, "PNG")
    outputs["test_bench_emblem"] = emb_out
    print(f"Saved {emb_path}: {emb_out.size}")

    # 拼合一张深靛冬夜背景核验图，检查四套资产抠图边缘零绿边与透明孔洞干净度
    sheet = Image.new("RGBA", (1280, 720), (16, 22, 40, 255))
    b_thumb = bench_out.resize((660, int(round(bench_out.height * 660 / bench_out.width))), Image.Resampling.LANCZOS)
    sheet.paste(b_thumb, (24, 30), b_thumb)

    p_thumb = pause_out.resize((360, int(round(pause_out.height * 360 / pause_out.width))), Image.Resampling.LANCZOS)
    sheet.paste(p_thumb, (715, 28), p_thumb)

    e_thumb = exit_out.resize((128, 128), Image.Resampling.NEAREST)
    m_thumb = emb_out.resize((128, 128), Image.Resampling.NEAREST)
    sheet.paste(e_thumb, (1112, 60), e_thumb)
    sheet.paste(m_thumb, (1112, 220), m_thumb)

    sheet.save(PREVIEW_OUT, "PNG")
    print(f"Saved preview sheet: {PREVIEW_OUT}")


if __name__ == "__main__":
    main()
