from collections import deque
import os
from PIL import Image

BRAIN_DIR = r"C:\Users\渡边由彻\.gemini\antigravity\brain\81e3fad6-9c52-4e6c-b026-792382730811"
OUT_DIR = r"E:\Antigravity_Outputs\Hackthon\WEIPAI\public\assets\ui"


def strip_outer_dark_bg(src_path: str, out_path: str, max_width: int, thresh: int = 34) -> None:
    """
    仅从四角外边界执行 BFS 洪水填充透明抠边，绝不误伤顶部拱门内的深色雪夜星空！
    随后紧贴雕花木框/蝴蝶结/冰凌外沿裁切并等比缩放输出高清 PNG。
    """
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    px = img.load()

    # 采样四个角落的平均外背景色
    corners = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]]
    bg_r = sum(c[0] for c in corners) // 4
    bg_g = sum(c[1] for c in corners) // 4
    bg_b = sum(c[2] for c in corners) // 4

    visited = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()
    for sx, sy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        q.append((sx, sy))
        visited[sy * w + sx] = 1

    while q:
        x, y = q.popleft()
        r, g, b, _ = px[x, y]
        dist = abs(r - bg_r) + abs(g - bg_g) + abs(b - bg_b)
        if dist <= thresh * 3:
            px[x, y] = (0, 0, 0, 0)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    idx = ny * w + nx
                    if not visited[idx]:
                        visited[idx] = 1
                        q.append((nx, ny))

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    cw, ch = img.size
    if cw > max_width:
        nh = int(ch * (max_width / cw))
        img = img.resize((max_width, nh), Image.Resampling.LANCZOS)

    img.save(out_path, "PNG")
    print(f"[OK] Modal frame processed: {os.path.basename(out_path)} ({img.size[0]}x{img.size[1]})")


if __name__ == "__main__":
    os.makedirs(OUT_DIR, exist_ok=True)
    jobs = [
        ("winter_courier_ui_modal_frame_1798215634818.jpg", "modal_title_frame.png", 760),
        ("defeat_modal_frame_1798215710782.jpg", "modal_defeat_frame.png", 760),
        ("campfire_gift_modal_frame_1798215761924.jpg", "modal_campfire_frame.png", 920),
    ]
    # 若破晓凯旋框也已生成则自动一并处理
    for fname in os.listdir(BRAIN_DIR):
        if "victory" in fname.lower() and fname.endswith(".jpg"):
            jobs.append((fname, "modal_victory_frame.png", 760))
            break

    for src_name, dst_name, mw in jobs:
        src = os.path.join(BRAIN_DIR, src_name)
        if os.path.exists(src):
            strip_outer_dark_bg(src, os.path.join(OUT_DIR, dst_name), mw)
