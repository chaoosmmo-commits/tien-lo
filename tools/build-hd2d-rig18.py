#!/usr/bin/env python3
"""
18-Joint Spine-Grade HD-2D Pixel Art Rig Slicer for Tiên Lộ.
Slices the reference mortal sprite + 3 upgrade outfits into 18 articulated
anatomical bones (Head, Hat, Chest, Pelvis, Gourd, Upper/Forearm x2,
Thigh/Shin/Foot x2) with smooth overlapping joint caps so knees bend 125°
and elbows bend 135° with ZERO gap artifacts, plus extracts all 6 HD-2D
weapons (2 Swords, 1 Greatsword, 1 Spear, 2 Recurve Bows with nock tips!).
"""
from collections import deque
from PIL import Image, ImageDraw
import json
import math
import os

ART = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/9bf118d4-277c-471b-804f-ba89378851e4"
OUT_DIR = "/home/antigravity/chaoosmmo-commits/tien-lo/public/sprites/rig18"
QA_DIR = os.path.join(ART, "tienlo_rig18_qa")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(QA_DIR, exist_ok=True)

SOURCES = {
    "mortal": os.path.join(ART, "tienlo_phamnhan_pixel_1796525036788.jpg"),
    "qingyun": os.path.join(ART, "tienlo_set_qingyun_pixel_1796525265030.jpg"),
    "flame": os.path.join(ART, "tienlo_set_flame_pixel_1796525267155.jpg"),
    "shadow": os.path.join(ART, "tienlo_set_shadow_pixel_1796525268784.jpg"),
}
WEAPONS_SRC = os.path.join(ART, "tienlo_weapons_sheet_pixel_1796525269181.jpg")
BOWS_SRC = os.path.join(ART, "tienlo_bows_sheet_pixel_1796528029259.jpg")


def remove_bg_flood(im_rgb: Image.Image, tol: int = 20) -> Image.Image:
    w, h = im_rgb.size
    px = im_rgb.load()
    bg = px[8, 8]
    visited = [[False] * w for _ in range(h)]
    is_bg = [[False] * w for _ in range(h)]
    q = deque()

    def matches_bg(x: int, y: int) -> bool:
        r, g, b = px[x, y]
        return max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2])) <= tol

    seeds = []
    for x in range(w):
        seeds.extend([(x, 0), (x, h - 1)])
    for y in range(h):
        seeds.extend([(0, y), (w - 1, y)])
    for sx, sy in [(w // 2, int(h * 0.78)), (int(w * 0.44), int(h * 0.45)), (int(w * 0.57), int(h * 0.44))]:
        if 0 <= sx < w and 0 <= sy < h and matches_bg(sx, sy):
            seeds.append((sx, sy))

    for sx, sy in seeds:
        if 0 <= sx < w and 0 <= sy < h and not visited[sy][sx] and matches_bg(sx, sy):
            visited[sy][sx] = True
            is_bg[sy][sx] = True
            q.append((sx, sy))

    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx] and matches_bg(nx, ny):
                visited[ny][nx] = True
                is_bg[ny][nx] = True
                q.append((nx, ny))

    out = im_rgb.convert("RGBA")
    opx = out.load()
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                opx[x, y] = (0, 0, 0, 0)
            else:
                r, g, b = px[x, y]
                if max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2])) <= tol + 5:
                    if any(
                        0 <= x + dx < w and 0 <= y + dy < h and is_bg[y + dy][x + dx]
                        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                    ):
                        opx[x, y] = (0, 0, 0, 0)
    return out


def keep_largest_component(im: Image.Image) -> Image.Image:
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


def clean_small_islands(im: Image.Image, min_size: int = 8) -> Image.Image:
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


def add_rounded_joint_cap(part: Image.Image, full_src: Image.Image, cx: int, cy: int, rad: int) -> Image.Image:
    """Include rounded overlapping pixels from full_src within radius rad around joint (cx, cy) so bending leaves 0 gap."""
    w, h = part.size
    ppx = part.load()
    spx = full_src.load()
    r2 = rad * rad
    for y in range(max(0, cy - rad), min(h, cy + rad + 1)):
        for x in range(max(0, cx - rad), min(w, cx + rad + 1)):
            if (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2:
                if ppx[x, y][3] < 20 and spx[x, y][3] > 20:
                    ppx[x, y] = spx[x, y]
    return part


def save_part(im: Image.Image, path: str, pivot_x: int, pivot_y: int) -> dict:
    bbox = im.getbbox()
    if not bbox:
        im.crop((0, 0, 1, 1)).save(path)
        return {"file": os.path.basename(path), "w": 1, "h": 1, "ox": 0, "oy": 0}
    x0, y0, x1, y1 = bbox
    im.crop((x0, y0, x1, y1)).save(path)
    return {
        "file": os.path.basename(path),
        "w": x1 - x0,
        "h": y1 - y0,
        "ox": pivot_x - x0,
        "oy": pivot_y - y0,
    }


def main():
    W, H = 224, 300
    clean_sets = {}
    for name, src_path in SOURCES.items():
        im = Image.open(src_path).convert("RGB")
        small = Image.new("RGB", (W, H))
        spx, dpx = im.load(), small.load()
        for y in range(H):
            sy = min(im.height - 1, y * 4 + 2)
            for x in range(W):
                sx = min(im.width - 1, x * 4 + 2)
                dpx[x, y] = spx[sx, sy]
        rgba = keep_largest_component(remove_bg_flood(small, tol=19))
        clean_sets[name] = rgba

    # 18-JOINT CANONICAL SKELETON COORDINATES (224x300 HD-2D Space)
    J = {
        "pelvis": [111, 132],
        "waist": [111, 118],
        "neck": [108, 66],
        "shoulderF": [89, 80],
        "elbowF": [84, 117],
        "wristF": [88, 155],
        "shoulderB": [128, 84],
        "elbowB": [138, 114],
        "wristB": [160, 124],
        "hipF": [100, 154],
        "kneeF": [96, 212],
        "ankleF": [95, 265],
        "hipB": [121, 154],
        "kneeB": [124, 210],
        "ankleB": [125, 260],
        "gourd": [99, 120],
        "eyeLeft": [112, 44],
        "eyeRight": [122, 44],
        "mark": [118, 39],
    }

    manifest = {
        "canvas": {"w": W, "h": H, "footY": 284, "centerX": 111},
        "joints": J,
        "head": {},
        "hats": {},
        "tops": {},
        "bottoms": {},
        "weapons": {},
    }

    # --- 1. CLEAN BASE HEAD ---
    qy = clean_sets["qingyun"]
    def is_clean_head(x, y, c):
        if not (82 <= x <= 136 and 25 <= y <= 70):
            return False
        r, g, b, _ = c
        if y < 34 and r > 125 and g > 140 and b > 130:
            return False
        if y >= 56:
            is_skin_or_ink = (r > g + 8 and r > 105) or (r + g + b < 120)
            if not is_skin_or_ink or x < 98 or x > 124:
                return False
        return True
    base_head = clean_small_islands(mask_crop(qy, is_clean_head), 20)
    manifest["head"]["base"] = save_part(base_head, os.path.join(OUT_DIR, "head_base.png"), *J["neck"])

    # --- 2. 4 HATS ---
    mo, fl, sh = clean_sets["mortal"], clean_sets["flame"], clean_sets["shadow"]
    qpx = qy.load()
    def is_mortal_band(x, y, c):
        if not (76 <= x <= 135 and 24 <= y <= 63):
            return False
        if x <= 97 and y >= 34:
            return True
        r, g, b, _ = c
        qr, qg, qb, _ = qpx[x, y]
        return y <= 39 and (r + g + b) - (qr + qg + qb) > 85 and (r + g + b) > 280
    manifest["hats"]["mortal"] = save_part(clean_small_islands(mask_crop(mo, is_mortal_band), 6), os.path.join(OUT_DIR, "hat_mortal.png"), *J["neck"])
    manifest["hats"]["qingyun"] = save_part(clean_small_islands(mask_crop(qy, lambda x, y, c: 86 <= x <= 122 and 10 <= y <= 33 and (y <= 26 or (c[0] > 115 and c[1] > 130))), 8), os.path.join(OUT_DIR, "hat_qingyun.png"), *J["neck"])
    manifest["hats"]["flame"] = save_part(clean_small_islands(mask_crop(fl, lambda x, y, c: 84 <= x <= 124 and 6 <= y <= 34 and (y <= 26 or (c[0] > 120 and c[1] > 85 and c[2] < 110))), 8), os.path.join(OUT_DIR, "hat_flame.png"), *J["neck"])
    manifest["hats"]["shadow"] = save_part(clean_small_islands(mask_crop(sh, lambda x, y, c: 68 <= x <= 154 and 15 <= y <= 55 and not (96 <= x <= 132 and y >= 39)), 12), os.path.join(OUT_DIR, "hat_shadow.png"), *J["neck"])

    # --- 3. 18-JOINT TOPS (CHEST, PELVIS, GOURD, UPPER/FOREARM F&B) + BOTTOMS (THIGH/SHIN/FOOT F&B) ---
    for name, rgba in clean_sets.items():
        def is_arm_f_region(x, y, _c):
            if y < 68 or y > 176:
                return False
            if name == "qingyun":
                return x < (97 if y < 105 else (93 if y < 135 else 99))
            if name == "flame":
                return x < (100 if y < 96 else (93 if y < 142 else 98))
            if name == "mortal":
                return x < (96 if y < 106 else (89 if y < 145 else 97))
            return x < (96 if y < 106 else (92 if y < 142 else 98))

        def is_arm_b_region(x, y, _c):
            if y < 74 or y > 168:
                return False
            if name == "qingyun":
                return x >= 129 and (y <= 146 or x >= 138)
            return x >= 127 and y <= 138

        # Separate Upper Arm F & Forearm F cleanly at elbowF (84, 117) with rounded overlap caps!
        upper_af = clean_small_islands(mask_crop(rgba, lambda x, y, c: is_arm_f_region(x, y, c) and y <= 123), 10)
        upper_af = add_rounded_joint_cap(upper_af, rgba, J["shoulderF"][0], J["shoulderF"][1], 7)
        upper_af = add_rounded_joint_cap(upper_af, rgba, J["elbowF"][0], J["elbowF"][1], 7)

        fore_af = clean_small_islands(mask_crop(rgba, lambda x, y, c: is_arm_f_region(x, y, c) and y >= 112), 10)
        fore_af = add_rounded_joint_cap(fore_af, rgba, J["elbowF"][0], J["elbowF"][1], 6)

        # Separate Upper Arm B & Forearm B cleanly at elbowB (138, 114)!
        upper_ab = clean_small_islands(mask_crop(rgba, lambda x, y, c: is_arm_b_region(x, y, c) and x <= 144 and y <= 125), 8)
        upper_ab = add_rounded_joint_cap(upper_ab, rgba, J["shoulderB"][0], J["shoulderB"][1], 7)
        upper_ab = add_rounded_joint_cap(upper_ab, rgba, J["elbowB"][0], J["elbowB"][1], 6)

        fore_ab = clean_small_islands(mask_crop(rgba, lambda x, y, c: is_arm_b_region(x, y, c) and x >= 133), 8)
        fore_ab = add_rounded_joint_cap(fore_ab, rgba, J["elbowB"][0], J["elbowB"][1], 5)

        # Separate Chest (upper torso y=60..125) & Pelvis/Belt/Tunic Hem (y=115..max_y)!
        max_torso_y = 166 if name in ("mortal", "shadow") else (154 if name == "qingyun" else 174)
        def in_torso_x(x, y, c):
            return not is_arm_f_region(x + 4, y, c) and not is_arm_b_region(x - 4, y, c)

        def is_mortal_gourd(x, y, c):
            return 85 <= x <= 103 and 118 <= y <= 150 and (c[0] > c[2] + 20 or c[0] + c[1] + c[2] < 95)

        chest = clean_small_islands(mask_crop(rgba, lambda x, y, c: 60 <= y <= 125 and in_torso_x(x, y, c)), 18)
        pelvis = clean_small_islands(
            mask_crop(
                rgba,
                lambda x, y, c: 115 <= y <= max_torso_y and in_torso_x(x, y, c) and not (name == "mortal" and is_mortal_gourd(x, y, c)),
            ),
            18,
        )

        # Optional swinging waist gourd extracted cleanly for mortal!
        gourd_meta = None
        if name == "mortal":
            gourd = clean_small_islands(mask_crop(rgba, is_mortal_gourd), 12)
            gourd_meta = save_part(gourd, os.path.join(OUT_DIR, "top_mortal_gourd.png"), *J["gourd"])

        manifest["tops"][name] = {
            "chest": save_part(chest, os.path.join(OUT_DIR, f"top_{name}_chest.png"), *J["waist"]),
            "pelvis": save_part(pelvis, os.path.join(OUT_DIR, f"top_{name}_pelvis.png"), *J["pelvis"]),
            "upperArmF": save_part(upper_af, os.path.join(OUT_DIR, f"top_{name}_uarmF.png"), *J["shoulderF"]),
            "forearmF": save_part(fore_af, os.path.join(OUT_DIR, f"top_{name}_farmF.png"), *J["elbowF"]),
            "upperArmB": save_part(upper_ab, os.path.join(OUT_DIR, f"top_{name}_uarmB.png"), *J["shoulderB"]),
            "forearmB": save_part(fore_ab, os.path.join(OUT_DIR, f"top_{name}_farmB.png"), *J["elbowB"]),
            "gourd": gourd_meta,
        }

        # Separate Legs into THIGH + SHIN + FOOT with solid rounded hip/knee/ankle overlap caps!
        min_leg_y = 160 if name == "flame" else 146
        def in_leg_f(x, y, c):
            if y < min_leg_y:
                return False
            if y < 166 and is_arm_f_region(x, y, c):
                return False
            return x < (112 if name == "qingyun" else 113)

        def in_leg_b(x, y, c):
            if y < min_leg_y:
                return False
            if name == "qingyun" and y < 164 and is_arm_b_region(x, y, c):
                return False
            return x >= (111 if name == "qingyun" else 112)

        thigh_f = clean_small_islands(mask_crop(rgba, lambda x, y, c: in_leg_f(x, y, c) and y <= 219), 14)
        thigh_f = add_rounded_joint_cap(thigh_f, rgba, J["kneeF"][0], J["kneeF"][1], 9)
        # Fill rounded solid upper hip joint cap behind tunic so lifting thigh 90 deg never shows a gap!
        tf_px = thigh_f.load()
        sample_px = rgba.load()[98, 194] if rgba.load()[98, 194][3] > 20 else (58, 58, 70, 255)
        for yy in range(J["hipF"][1] - 6, J["hipF"][1] + 28):
            for xx in range(J["hipF"][0] - 11, J["hipF"][0] + 10):
                dx_h = (xx - J["hipF"][0]) / 10.5
                dy_h = (yy - (J["hipF"][1] + 10)) / 18.0
                if dx_h * dx_h + dy_h * dy_h <= 1.0 and tf_px[xx, yy][3] < 20:
                    tf_px[xx, yy] = (sample_px[0], sample_px[1], sample_px[2], 255)

        shin_f = clean_small_islands(mask_crop(rgba, lambda x, y, c: in_leg_f(x, y, c) and 205 <= y <= 270), 14)
        shin_f = add_rounded_joint_cap(shin_f, rgba, J["kneeF"][0], J["kneeF"][1], 8)
        foot_f = clean_small_islands(mask_crop(rgba, lambda x, y, c: in_leg_f(x, y, c) and y >= 261), 10)
        foot_f = add_rounded_joint_cap(foot_f, rgba, J["ankleF"][0], J["ankleF"][1], 5)

        thigh_b = clean_small_islands(mask_crop(rgba, lambda x, y, c: in_leg_b(x, y, c) and y <= 217), 14)
        thigh_b = add_rounded_joint_cap(thigh_b, rgba, J["kneeB"][0], J["kneeB"][1], 9)
        shin_b = clean_small_islands(mask_crop(rgba, lambda x, y, c: in_leg_b(x, y, c) and 203 <= y <= 265), 14)
        shin_b = add_rounded_joint_cap(shin_b, rgba, J["kneeB"][0], J["kneeB"][1], 8)
        foot_b = clean_small_islands(mask_crop(rgba, lambda x, y, c: in_leg_b(x, y, c) and y >= 256), 10)
        foot_b = add_rounded_joint_cap(foot_b, rgba, J["ankleB"][0], J["ankleB"][1], 5)

        manifest["bottoms"][name] = {
            "thighF": save_part(thigh_f, os.path.join(OUT_DIR, f"bot_{name}_thighF.png"), *J["hipF"]),
            "shinF": save_part(shin_f, os.path.join(OUT_DIR, f"bot_{name}_shinF.png"), *J["kneeF"]),
            "footF": save_part(foot_f, os.path.join(OUT_DIR, f"bot_{name}_footF.png"), *J["ankleF"]),
            "thighB": save_part(thigh_b, os.path.join(OUT_DIR, f"bot_{name}_thighB.png"), *J["hipB"]),
            "shinB": save_part(shin_b, os.path.join(OUT_DIR, f"bot_{name}_shinB.png"), *J["kneeB"]),
            "footB": save_part(foot_b, os.path.join(OUT_DIR, f"bot_{name}_footB.png"), *J["ankleB"]),
        }

    # --- 4. EXTRACT 4 BLADED/POLEARM WEAPONS ---
    w_src = Image.open(WEAPONS_SRC).convert("RGB")
    w_small = Image.new("RGB", (256, 256))
    wspx, wdpx = w_src.load(), w_small.load()
    for y in range(256):
        for x in range(256):
            wdpx[x, y] = wspx[x * 4 + 2, y * 4 + 2]
    w_rgba = remove_bg_flood(w_small, tol=26)

    for wid, x0, x1, grip_ratio in [("iron", 0, 62, 0.85), ("jade", 62, 128, 0.84), ("flame", 128, 198, 0.84), ("spear", 198, 256, 0.62)]:
        col_im = clean_small_islands(w_rgba.crop((x0, 0, x1, 256)), 15)
        bbox = col_im.getbbox()
        if bbox:
            bx0, by0, bx1, by1 = bbox
            crop = col_im.crop((bx0, by0, bx1, by1))
            crop.save(os.path.join(OUT_DIR, f"wpn_{wid}.png"))
            cw, ch = bx1 - bx0, by1 - by0
            manifest["weapons"][wid] = {"file": f"wpn_{wid}.png", "w": cw, "h": ch, "gripX": cw // 2, "gripY": int(ch * grip_ratio)}

    # --- 5. EXTRACT 2 HD-2D RECURVE BOWS (Facing RIGHT, exact top/bottom string nock tips!) ---
    b_src = Image.open(BOWS_SRC).convert("RGB")
    b_small = Image.new("RGB", (256, 256))
    bspx, bdpx = b_src.load(), b_small.load()
    for y in range(256):
        for x in range(256):
            bdpx[x, y] = bspx[x * 4 + 2, y * 4 + 2]
    b_rgba = remove_bg_flood(b_small, tol=26)

    bow_defs = [
        ("bow_wood", 68, 126, False),  # Right-facing rustic wooden recurve bow
        ("bow_jade", 128, 190, True),  # Jade-gold recurve bow flipped to face right!
    ]
    for wid, x0, x1, flip_h in bow_defs:
        col_im = clean_small_islands(b_rgba.crop((x0, 0, x1, 256)), 15)
        if flip_h:
            col_im = col_im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        bbox = col_im.getbbox()
        if bbox:
            bx0, by0, bx1, by1 = bbox
            crop = col_im.crop((bx0, by0, bx1, by1))
            crop.save(os.path.join(OUT_DIR, f"wpn_{wid}.png"))
            cw, ch = bx1 - bx0, by1 - by0
            # Locate top nock tip (leftmost opaque pixel near y=4..12) and bottom nock tip (near ch-12..ch-4)
            cpx = crop.load()
            top_xs = [x for y in range(3, min(14, ch)) for x in range(cw) if cpx[x, y][3] > 80]
            bot_xs = [x for y in range(max(0, ch - 14), ch - 3) for x in range(cw) if cpx[x, y][3] > 80]
            mid_xs = [x for x in range(cw) if cpx[x, ch // 2][3] > 80]
            grip_x = (min(mid_xs) + max(mid_xs)) // 2 if mid_xs else cw - 8
            manifest["weapons"][wid] = {
                "file": f"wpn_{wid}.png",
                "w": cw,
                "h": ch,
                "gripX": grip_x,
                "gripY": ch // 2,
                "nockTopX": min(top_xs) + 2 if top_xs else 6,
                "nockTopY": 8,
                "nockBotX": min(bot_xs) + 2 if bot_xs else 6,
                "nockBotY": ch - 8,
            }

    with open(os.path.join(OUT_DIR, "manifest18.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    # Quick QA Strip showing all 18 sliced parts + 2 bows
    qa = Image.new("RGB", (920, 340), (14, 21, 36))
    dr = ImageDraw.Draw(qa)
    parts_preview = [
        ("head_base.png", 10, 26),
        ("top_mortal_chest.png", 90, 26),
        ("top_mortal_pelvis.png", 170, 26),
        ("top_mortal_uarmF.png", 250, 26),
        ("top_mortal_farmF.png", 310, 26),
        ("top_mortal_uarmB.png", 370, 26),
        ("top_mortal_farmB.png", 430, 26),
        ("bot_mortal_thighF.png", 10, 150),
        ("bot_mortal_shinF.png", 90, 150),
        ("bot_mortal_footF.png", 170, 150),
        ("bot_mortal_thighB.png", 250, 150),
        ("bot_mortal_shinB.png", 330, 150),
        ("bot_mortal_footB.png", 410, 150),
        ("wpn_bow_wood.png", 520, 40),
        ("wpn_bow_jade.png", 610, 40),
        ("wpn_iron.png", 700, 40),
        ("wpn_jade.png", 765, 40),
        ("wpn_spear.png", 830, 40),
    ]
    for fn, px, py in parts_preview:
        im = Image.open(os.path.join(OUT_DIR, fn))
        qa.paste(im, (px, py), im)
        dr.text((px, py - 12), fn.replace("top_mortal_", "").replace("bot_mortal_", "").replace(".png", ""), fill=(253, 224, 71))
    qa_path = os.path.join(QA_DIR, "rig18_parts_qa.jpg")
    qa.save(qa_path, "JPEG", quality=90)
    print("RIG-18 EXTRACTED OK! Parts & Bows ready:", qa_path)


if __name__ == "__main__":
    main()
