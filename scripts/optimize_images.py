import os
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

IMG_ROOT = r"C:\Users\Arman\.gemini\antigravity\scratch\german-visual-vocab\public\images"

def opt_one(path: str):
    try:
        with Image.open(path) as im:
            if im.mode != "RGB":
                im = im.convert("RGB")
            im.thumbnail((280, 210), Image.Resampling.LANCZOS)
            im.save(path, format="JPEG", quality=58, optimize=True, progressive=True)
        return os.path.getsize(path)
    except Exception:
        return 0

if __name__ == "__main__":
    files = []
    for root, _, fnames in os.walk(IMG_ROOT):
        for fn in fnames:
            if fn.lower().endswith(".jpg"):
                files.append(os.path.join(root, fn))
    with ProcessPoolExecutor(max_workers=8) as ex:
        sizes = list(ex.map(opt_one, files))
    total_mb = sum(sizes) / (1024 * 1024)
    print(f"Optimized {len(files)} images -> total size: {total_mb:.2f} MB")
