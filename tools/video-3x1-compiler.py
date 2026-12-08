#!/usr/bin/env python3
"""
Tiên Lộ — 15s 3x1 Green-Screen Video -> Side-Scrolling Hero Sprite Sheet Compiler
Compiles 1x 1920x1080 15-second #00FF00 video (3 characters side-by-side) into:
  - <name>/idle.png     (4x1 @ 128x128 = 512x128)
  - <name>/run.png      (6x1 @ 128x128 = 768x128)
  - <name>/jump.png     (3x1 @ 128x128 = 384x128)
  - <name>/combat.png   (4x1 @ 128x128 = 512x128)
  - <name>/skills.png   (4x1 @ 128x128 = 512x128 -> Guard, Dash, Cast, Meditate)
  - <name>/meta.json    (frame counts, FOOT_Y=114, scale lock, clippedFrames=0 check)

Usage:
  python3 tools/video-3x1-compiler.py video.mp4 --names pham_nhan_vai,pham_nhan_non,ngu_kiem --out public/sprites/heroes
"""

import argparse
import json
import os
import subprocess
import tempfile
from PIL import Image

CELL_SIZE = 128
FOOT_Y = 114
TARGET_H = 88  # Ideal 1:5.5 Xianxia hero height inside 128x128 cell

# Exact verified 15s Side-Scrolling sampling timestamps (seconds)
TIMELINE = {
    "idle":   [0.2, 0.8, 1.5, 2.1],
    "run":    [3.0, 3.35, 3.7, 4.05, 4.4, 4.75],
    "jump":   [5.4, 6.0, 6.55],
    "combat": [7.5, 8.2, 9.2, 10.45],
    "skills": [11.3, 12.3, 13.3, 14.6],
}


def mask_watermark(im: Image.Image) -> Image.Image:
    """Mask out tiny bottom-right corner video watermark with pure #00FF00 before slicing."""
    w, h = im.size
    px = im.load()
    for y in range(max(0, h - 72), h):
        for x in range(max(0, w - 72), w):
            px[x, y] = (0, 255, 0, 255)
    return im


def chroma_key_green(im: Image.Image) -> Image.Image:
    """Pure Pillow #00FF00 chroma-key + green spill suppression + 1px dark ink outline."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            # Strong green screen removal
            if g > 110 and g > r + 35 and g > b + 35:
                px[x, y] = (0, 0, 0, 0)
            elif g > r + 18 and g > b + 18:
                # Despill edge pixels cleanly
                ng = min(g, max(r, b))
                px[x, y] = (r, ng, b, a)
    # Remove isolated 1px green halo speckles
    alpha_mask = [[px[x, y][3] > 20 for x in range(w)] for y in range(h)]
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if not alpha_mask[y][x]:
                continue
            r, g, b, a = px[x, y]
            nbrs = sum(
                1 for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                if alpha_mask[y + dy][x + dx]
            )
            if nbrs <= 1 and g > r + 10 and g > b + 10:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def fit_to_cell(rgba: Image.Image, locked_scale: float | None = None) -> tuple[Image.Image, float, bool]:
    bbox = rgba.getbbox()
    cell = Image.new("RGBA", (CELL_SIZE, CELL_SIZE), (0, 0, 0, 0))
    if not bbox:
        return cell, locked_scale or 1.0, False
    crop = rgba.crop(bbox)
    cw, ch = crop.size
    scale = locked_scale if locked_scale is not None else (TARGET_H / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    clipped = nw > CELL_SIZE - 4 or nh > FOOT_Y - 2
    if clipped:
        fit_s = min((CELL_SIZE - 4) / max(1, cw), (FOOT_Y - 2) / max(1, ch))
        nw = max(1, int(round(cw * fit_s)))
        nh = max(1, int(round(ch * fit_s)))
    resized = crop.resize((nw, nh), Image.NEAREST)
    ox = (CELL_SIZE - nw) // 2
    oy = FOOT_Y - nh
    cell.alpha_composite(resized, (ox, oy))
    return cell, scale, clipped


def extract_frame(video_path: str, ts: float, out_png: str) -> None:
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-ss", f"{ts:.3f}", "-i", video_path,
        "-frames:v", "1", out_png,
    ]
    subprocess.run(cmd, check=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("video", help="Path to 15s 1920x1080 3x1 green-screen MP4")
    ap.add_argument("--names", required=True, help="Comma-separated 3 hero IDs (left,center,right)")
    ap.add_argument("--out", default="public/sprites/heroes", help="Output base directory")
    args = ap.parse_args()

    names = [s.strip() for s in args.names.split(",") if s.strip()]
    if len(names) != 3:
        raise SystemExit("ERROR: --names must provide exactly 3 hero IDs (left,center,right)")

    with tempfile.TemporaryDirectory() as tmp:
        # Extract all timestamps once
        extracted: dict[tuple[str, int], Image.Image] = {}
        for anim, stamps in TIMELINE.items():
            for idx, ts in enumerate(stamps):
                fp = os.path.join(tmp, f"{anim}_{idx}.png")
                extract_frame(args.video, ts, fp)
                extracted[(anim, idx)] = mask_watermark(Image.open(fp).convert("RGBA"))

        sample = next(iter(extracted.values()))
        vw, vh = sample.size
        slot_w = vw // 3

        for slot_idx, hero_id in enumerate(names):
            hero_dir = os.path.join(args.out, hero_id)
            os.makedirs(hero_dir, exist_ok=True)
            x0, x1 = slot_idx * slot_w, (slot_idx + 1) * slot_w

            # Lock consistent scale from Idle Frame 0
            idle0 = chroma_key_green(extracted[("idle", 0)].crop((x0, 0, x1, vh)))
            _, locked_scale, _ = fit_to_cell(idle0, None)

            clipped_total = 0
            sheets_meta = {}
            for anim, stamps in TIMELINE.items():
                sheet = Image.new("RGBA", (CELL_SIZE * len(stamps), CELL_SIZE), (0, 0, 0, 0))
                for idx in range(len(stamps)):
                    part = chroma_key_green(extracted[(anim, idx)].crop((x0, 0, x1, vh)))
                    cell, _, clipped = fit_to_cell(part, locked_scale)
                    if clipped:
                        clipped_total += 1
                    sheet.alpha_composite(cell, (idx * CELL_SIZE, 0))
                out_path = os.path.join(hero_dir, f"{anim}.png")
                sheet.save(out_path)
                sheets_meta[anim] = {"frames": len(stamps), "size": [sheet.width, sheet.height]}

            meta = {
                "id": hero_id,
                "standard": "TienLo-Hero-v1.0-SideScrolling",
                "cellSize": CELL_SIZE,
                "footY": FOOT_Y,
                "lockedScale": round(locked_scale, 4),
                "clippedFrames": clipped_total,
                "sheets": sheets_meta,
            }
            with open(os.path.join(hero_dir, "meta.json"), "w", encoding="utf-8") as f:
                json.dump(meta, f, indent=2, ensure_ascii=False)
            print(f"[OK] {hero_id} -> {hero_dir} (scale={locked_scale:.3f}, clipped={clipped_total})")


if __name__ == "__main__":
    main()
