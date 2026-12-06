#!/usr/bin/env python3
"""
Surgical HD-2D Pixel Art Puppet Part Extractor for Tiên Lộ.
Takes the 4 pose-locked reference sprites (mortal, qingyun, flame, shadow)
plus the 4-weapon sheet, removes the dark slate backdrop cleanly via border
flood-fill (preserving 1px dark ink outlines!), downscales 1/4 to exact 1:1
native art pixels (224x300), and slices modular anatomical pieces + masks.
"""
from collections import deque
from PIL import Image, ImageDraw
import json
import os

ART = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/9bf118d4-277c-471b-804f-ba89378851e4"
OUT_DIR = "/home/antigravity/chaoosmmo-commits/tien-lo/public/sprites/hd2d"
QA_DIR = os.path.join(ART, "tienlo_parts_qa")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(QA_DIR, exist_ok=True)

SOURCES = {
    "mortal": os.path.join(ART, "tienlo_phamnhan_pixel_1796525036788.jpg"),
    "qingyun": os.path.join(ART, "tienlo_set_qingyun_pixel_1796525265030.jpg"),
    "flame": os.path.join(ART, "tienlo_set_flame_pixel_1796525267155.jpg"),
    "shadow": os.path.join(ART, "tienlo_set_shadow_pixel_1796525268784.jpg"),
}
WEAPONS_SRC = os.path.join(ART, "tienlo_weapons_sheet_pixel_1796525269181.jpg")


def remove_bg_flood(im_rgb: Image.Image, tol: int = 24) -> Image.Image:
    """Remove solid dark-slate studio background by border BFS flood-fill."""
    w, h = im_rgb.size
    px = im_rgb.load()
    bg = px[8, 8]
    visited = [[False] * w for _ in range(h)]
    is_bg = [[False] * w for _ in range(h)]
    q = deque()

    def matches_bg(x: int, y: int) -> bool:
        r, g, b = px[x, y]
        return max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2])) <= tol

    # Seed from all 4 borders + known interior gaps between legs/arms
    seeds = []
    for x in range(w):
        seeds.append((x, 0))
        seeds.append((x, h - 1))
    for y in range(h):
        seeds.append((0, y))
        seeds.append((w - 1, y))
    # Interior background pockets (between arm/body and between legs)
    for sx, sy in [(w // 2, int(h * 0.78)), (int(w * 0.44), int(h * 0.45)), (int(w * 0.57), int(h * 0.44))]:
        if matches_bg(sx, sy):
            seeds.append((sx, sy))

    for sx, sy in seeds:
        if 0 <= sx < w and 0 <= sy < h and not visited[sy][sx] and matches_bg(sx, sy):
            visited[sy][sx] = True
            is_bg[sy][sx] = True
            q.append((sx, sy))

    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if matches_bg(nx, ny):
                    visited[ny][nx] = True
                    is_bg[ny][nx] = True
                    q.append((nx, ny))

    # 1-pass soft fringe cleanup on pixels bordering bg that are very close to bg color
    out = im_rgb.convert("RGBA")
    opx = out.load()
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                opx[x, y] = (0, 0, 0, 0)
            else:
                r, g, b = px[x, y]
                if max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2])) <= tol + 10:
                    # Only clear if adjacent to background (removes JPEG halo cleanly)
                    adj_bg = any(
                        0 <= x + dx < w and 0 <= y + dy < h and is_bg[y + dy][x + dx]
                        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                    )
                    if adj_bg:
                        opx[x, y] = (0, 0, 0, 0)
    return out


def keep_largest_component(im: Image.Image) -> Image.Image:
    """Remove disconnected floating pixels (like the floating green Spirit Qi flame on mortal)."""
    w, h = im.size
    px = im.load()
    visited = [[False] * w for _ in range(h)]
    best = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 20 and not visited[y][x]:
                comp = []
                q = deque([(x, y)])
                visited[y][x] = True
                while q:
                    cx, cy = q.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx] and px[nx, ny][3] > 20:
                            visited[ny][nx] = True
                            q.append((nx, ny))
                if len(comp) > len(best):
                    best = comp
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
    for cx, cy in best:
        opx[cx, cy] = px[cx, cy]
    return out


def mask_crop(im: Image.Image, pred) -> Image.Image:
    w, h = im.size
    px = im.load()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
    for y in range(h):
        for x in range(w):
            c = px[x, y]
            if c[3] > 20 and pred(x, y, c):
                opx[x, y] = c
    return out


def clean_small_islands(im: Image.Image, min_size: int = 10) -> Image.Image:
    w, h = im.size
    px = im.load()
    visited = [[False] * w for _ in range(h)]
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 20 and not visited[y][x]:
                comp = []
                q = deque([(x, y)])
                visited[y][x] = True
                while q:
                    cx, cy = q.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx] and px[nx, ny][3] > 20:
                            visited[ny][nx] = True
                            q.append((nx, ny))
                if len(comp) >= min_size:
                    for cx, cy in comp:
                        opx[cx, cy] = px[cx, cy]
    return out


def save_trimmed_part(im: Image.Image, path: str, pivot_x: int, pivot_y: int) -> dict:
    bbox = im.getbbox()
    if not bbox:
        im.crop((0, 0, 1, 1)).save(path)
        return {"file": os.path.basename(path), "w": 1, "h": 1, "ox": 0, "oy": 0}
    x0, y0, x1, y1 = bbox
    crop = im.crop((x0, y0, x1, y1))
    crop.save(path)
    return {
        "file": os.path.basename(path),
        "w": x1 - x0,
        "h": y1 - y0,
        "ox": pivot_x - x0,
        "oy": pivot_y - y0,
    }


def main():
    # Downscale all 4 character images cleanly 1/4 -> 224x300 (1:1 exact art pixels!)
    W, H = 224, 300
    clean_sets = {}
    for name, src_path in SOURCES.items():
        im = Image.open(src_path).convert("RGB")
        # Downscale using BOX/NEAREST carefully: sample center of each 4x4 art pixel block!
        # Center-sampling (offset +2) avoids JPEG block edge artifacts!
        small = Image.new("RGB", (W, H))
        spx = im.load()
        dpx = small.load()
        for y in range(H):
            sy = min(im.height - 1, y * 4 + 2)
            for x in range(W):
                sx = min(im.width - 1, x * 4 + 2)
                dpx[x, y] = spx[sx, sy]
        rgba = remove_bg_flood(small, tol=26)
        rgba = keep_largest_component(rgba)
        clean_sets[name] = rgba

    # Exact canonical joint pivots in 224x300 space (1/4 of 896x1200!)
    manifest = {
        "canvas": {"w": W, "h": H, "footY": 284, "centerX": 111},
        "joints": {
            "waist": [111, 130],
            "neck": [108, 66],
            "shoulderFront": [89, 80],
            "shoulderBack": [129, 84],
            "hipFront": [102, 152],
            "hipBack": [121, 152],
            "handFront": [89, 159],
            "handBack": [162, 124],
            "eyeLeft": [112, 44],
            "eyeRight": [122, 44],
            "mark": [118, 39],
        },
        "head": {},
        "hats": {},
        "tops": {},
        "bottoms": {},
        "weapons": {},
    }

    # --- 1. EXTRACT CLEAN BASE HEAD (bare face + hair + bare neck ONLY — zero collar pixels!) ---
    qy = clean_sets["qingyun"]
    def is_clean_head(x, y, c):
        if not (82 <= x <= 136 and 25 <= y <= 70):
            return False
        r, g, b, _ = c
        # Trim white/jade crown pixels above hair bun
        if y < 34 and r > 125 and g > 140 and b > 130:
            return False
        # Below jaw (y >= 56), keep ONLY warm skin neck pixels (strip teal/white robe collar!)
        if y >= 56:
            is_skin_or_ink = (r > g + 8 and r > 105) or (r + g + b < 120)
            if not is_skin_or_ink:
                return False
            # Keep narrow neck column only
            if x < 98 or x > 124:
                return False
        return True
    base_head = clean_small_islands(mask_crop(qy, is_clean_head), 20)
    manifest["head"]["base"] = save_trimmed_part(base_head, os.path.join(OUT_DIR, "head_base.png"), 108, 66)

    # --- 2. EXTRACT 4 DISTINCT HATS ---
    mo = clean_sets["mortal"]
    qpx = qy.load()
    def is_mortal_band(x, y, c):
        if not (76 <= x <= 135 and 24 <= y <= 63):
            return False
        if x <= 97 and y >= 34:
            return True
        r, g, b, _ = c
        qr, qg, qb, _ = qpx[x, y]
        luma = r + g + b
        qluma = qr + qg + qb
        return y <= 39 and luma - qluma > 85 and luma > 280
    hat_mortal = clean_small_islands(mask_crop(mo, is_mortal_band), 6)
    manifest["hats"]["mortal"] = save_trimmed_part(hat_mortal, os.path.join(OUT_DIR, "hat_mortal.png"), 108, 66)

    def is_qy_crown(x, y, c):
        if not (86 <= x <= 122 and 10 <= y <= 33):
            return False
        r, g, b, _ = c
        return y <= 26 or (r > 115 and g > 130)
    hat_qy = clean_small_islands(mask_crop(qy, is_qy_crown), 8)
    manifest["hats"]["qingyun"] = save_trimmed_part(hat_qy, os.path.join(OUT_DIR, "hat_qingyun.png"), 108, 66)

    fl = clean_sets["flame"]
    def is_fl_crown(x, y, c):
        if not (84 <= x <= 124 and 6 <= y <= 34):
            return False
        r, g, b, _ = c
        return y <= 26 or (r > 120 and g > 85 and b < 110)
    hat_fl = clean_small_islands(mask_crop(fl, is_fl_crown), 8)
    manifest["hats"]["flame"] = save_trimmed_part(hat_fl, os.path.join(OUT_DIR, "hat_flame.png"), 108, 66)

    sh = clean_sets["shadow"]
    def is_bamboo_hat(x, y, c):
        if not (68 <= x <= 154 and 15 <= y <= 55):
            return False
        if 96 <= x <= 132 and y >= 39:
            return False
        return True
    hat_sh = clean_small_islands(mask_crop(sh, is_bamboo_hat), 12)
    manifest["hats"]["shadow"] = save_trimmed_part(hat_sh, os.path.join(OUT_DIR, "hat_shadow.png"), 108, 66)

    # --- 3. EXTRACT 4 MODULAR TOPS & 4 BOTTOMS ---
    for name, rgba in clean_sets.items():
        def is_front_arm(x, y, _c):
            if y < 68 or y > 176:
                return False
            if name == "qingyun":
                split_x = 97 if y < 105 else (93 if y < 135 else 99)
                return x < split_x
            if name == "flame":
                split_x = 100 if y < 96 else (93 if y < 142 else 98)
                return x < split_x
            if name == "mortal":
                split_x = 96 if y < 106 else (90 if y < 145 else 97)
                return x < split_x
            split_x = 96 if y < 106 else (92 if y < 142 else 98)
            return x < split_x

        def is_back_arm(x, y, _c):
            if y < 74 or y > 168:
                return False
            if name == "qingyun":
                return x >= 129 and (y <= 146 or x >= 138)
            if name == "flame":
                return x >= 127 and y <= 138
            return x >= 127 and y <= 138

        def is_torso(x, y, _c):
            if y < 60:
                return False
            max_y = 168 if name in ("mortal", "shadow") else (154 if name == "qingyun" else 174)
            if y > max_y:
                return False
            if is_front_arm(x + 4, y, _c):
                return False
            if is_back_arm(x - 4, y, _c):
                return False
            return True

        def is_leg_front(x, y, _c):
            min_y = 162 if name == "flame" else 138
            if y < min_y:
                return False
            if name == "qingyun":
                if y < 172 and is_front_arm(x, y, _c):
                    return False
                return x < 112
            if y < 170 and is_front_arm(x, y, _c):
                return False
            return x < 113

        def is_leg_back(x, y, _c):
            min_y = 162 if name == "flame" else 138
            if y < min_y:
                return False
            if name == "qingyun":
                if y < 166 and is_back_arm(x, y, _c):
                    return False
                return x >= 111
            return x >= 112

        arm_f = clean_small_islands(mask_crop(rgba, is_front_arm), 12)
        arm_b = clean_small_islands(mask_crop(rgba, is_back_arm), 12)
        torso = clean_small_islands(mask_crop(rgba, is_torso), 20)
        leg_f = clean_small_islands(mask_crop(rgba, is_leg_front), 20)
        leg_b = clean_small_islands(mask_crop(rgba, is_leg_back), 20)

        manifest["tops"][name] = {
            "torso": save_trimmed_part(torso, os.path.join(OUT_DIR, f"top_{name}_torso.png"), 111, 130),
            "armFront": save_trimmed_part(arm_f, os.path.join(OUT_DIR, f"top_{name}_armF.png"), 89, 80),
            "armBack": save_trimmed_part(arm_b, os.path.join(OUT_DIR, f"top_{name}_armB.png"), 129, 84),
        }
        manifest["bottoms"][name] = {
            "legFront": save_trimmed_part(leg_f, os.path.join(OUT_DIR, f"bot_{name}_legF.png"), 102, 152),
            "legBack": save_trimmed_part(leg_b, os.path.join(OUT_DIR, f"bot_{name}_legB.png"), 121, 152),
        }

    # --- 4. EXTRACT 4 HD-2D PIXEL WEAPONS (1024x1024 -> 1/4 = 256x256, 4 columns) ---
    w_src = Image.open(WEAPONS_SRC).convert("RGB")
    w_small = Image.new("RGB", (256, 256))
    wspx, wdpx = w_src.load(), w_small.load()
    for y in range(256):
        for x in range(256):
            wdpx[x, y] = wspx[x * 4 + 2, y * 4 + 2]
    w_rgba = remove_bg_flood(w_small, tol=26)

    wpn_defs = [
        ("iron", 0, 62, 0.85),     # Phàm Thiết Kiếm
        ("jade", 62, 128, 0.84),   # Thanh Trúc Phi Kiếm
        ("flame", 128, 198, 0.84), # Liệt Hỏa Trọng Kiếm
        ("spear", 198, 256, 0.62), # Phá Thiên Long Thương
    ]
    for wid, x0, x1, grip_ratio in wpn_defs:
        col_im = clean_small_islands(w_rgba.crop((x0, 0, x1, 256)), 15)
        bbox = col_im.getbbox()
        if bbox:
            bx0, by0, bx1, by1 = bbox
            crop = col_im.crop((bx0, by0, bx1, by1))
            crop.save(os.path.join(OUT_DIR, f"wpn_{wid}.png"))
            cw, ch = bx1 - bx0, by1 - by0
            manifest["weapons"][wid] = {
                "file": f"wpn_{wid}.png",
                "w": cw,
                "h": ch,
                "gripX": cw // 2,
                "gripY": int(ch * grip_ratio),
            }

    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    # --- 5. BUILD VISUAL QA CONTACT SHEET OF EXTRACTED PARTS + MIX-AND-MATCH TEST ---
    qa = Image.new("RGB", (920, 620), (16, 24, 38))
    dr = ImageDraw.Draw(qa)

    # Row 1: 4 clean full sprites + 4 weapons
    for i, name in enumerate(["mortal", "qingyun", "flame", "shadow"]):
        im = clean_sets[name]
        qa.paste(im, (10 + i * 165, 22), im)
        dr.text((22 + i * 165, 6), f"CLEAN: {name.upper()}", fill=(253, 224, 71))

    for i, wid in enumerate(["iron", "jade", "flame", "spear"]):
        wim = Image.open(os.path.join(OUT_DIR, f"wpn_{wid}.png"))
        qa.paste(wim, (680 + i * 58, 30), wim)
        dr.text((682 + i * 58, 6), wid, fill=(94, 234, 212))

    # Row 2: Live Mix-and-Match Assembly Check (proves 0px seam drift across mismatched outfits!)
    combos = [
        ("Mortal + Bamboo Hat", "mortal", "mortal", "shadow"),
        ("Flame Top + Mortal Legs", "flame", "mortal", "flame"),
        ("Qingyun Top + Shadow Legs", "qingyun", "shadow", "qingyun"),
        ("Shadow Top + Flame Legs", "shadow", "flame", "mortal"),
    ]
    for i, (label, top_k, bot_k, hat_k) in enumerate(combos):
        ox = 10 + i * 226
        oy = 320
        canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        def paste_part(info, px, py):
            pim = Image.open(os.path.join(OUT_DIR, info["file"]))
            canvas.alpha_composite(pim, (px - info["ox"], py - info["oy"]))
        # Layer order: armBack -> legBack -> legFront -> torso -> head -> hat -> armFront
        paste_part(manifest["tops"][top_k]["armBack"], 129, 84)
        paste_part(manifest["bottoms"][bot_k]["legBack"], 121, 152)
        paste_part(manifest["bottoms"][bot_k]["legFront"], 102, 152)
        paste_part(manifest["tops"][top_k]["torso"], 111, 130)
        paste_part(manifest["head"]["base"], 108, 66)
        paste_part(manifest["hats"][hat_k], 108, 66)
        paste_part(manifest["tops"][top_k]["armFront"], 89, 80)
        qa.paste(canvas, (ox, oy), canvas)
        dr.text((ox + 16, oy - 14), label, fill=(125, 211, 252))

    qa_path = os.path.join(QA_DIR, "extracted_parts_qa.jpg")
    qa.save(qa_path, "JPEG", quality=92)
    print("EXTRACTED OK! Manifest & QA saved to:", qa_path)


if __name__ == "__main__":
    main()
