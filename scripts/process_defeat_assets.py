import os
from PIL import Image

SRC_PATH = r"C:\Users\渡边由彻\.gemini\antigravity\brain\7ecea214-9856-451a-9ae6-c8f9a7cd3f3d\gameover_bg_v2_1798345980649.jpg"
PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(PROJECT_DIR, "public", "assets", "defeat_bg.jpg")


def find_warm_peak(img: Image.Image, box: tuple[int, int, int, int]) -> tuple[int, int]:
    px = img.load()
    x0, y0, x1, y1 = box
    best_score = -1
    best_pt = ((x0 + x1) // 2, (y0 + y1) // 2)
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b = px[x, y]
            score = r * 2 + g - b * 2
            if score > best_score:
                best_score = score
                best_pt = (x, y)
    return best_pt


def main() -> None:
    if not os.path.exists(SRC_PATH):
        raise FileNotFoundError(f"Defeat background source missing: {SRC_PATH}")

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    img = Image.open(SRC_PATH).convert("RGB")
    print(f"Source size: {img.size}")
    if img.size != (1280, 720):
        img = img.resize((1280, 720), Image.Resampling.LANCZOS)

    img.save(OUT_PATH, "JPEG", quality=93, subsampling=0)
    print(f"Saved defeat background: {OUT_PATH} ({img.size})")

    lantern_pt = find_warm_peak(img, (420, 500, 560, 640))
    obs_pt = find_warm_peak(img, (380, 70, 480, 175))
    cottage_pt = find_warm_peak(img, (600, 460, 700, 540))
    print(f"Anchor lanternFlame: {lantern_pt}")
    print(f"Anchor summitObservatory: {obs_pt}")
    print(f"Anchor villageCottage: {cottage_pt}")


if __name__ == "__main__":
    main()
