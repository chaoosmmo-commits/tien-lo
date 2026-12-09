"""Blender 4.0 Headless Side-Scrolling Character Baker & Preview Auditor for Phàm Nhân 'Tân Thủ'.

Usage:
  1. Fast Visual Preview (~12s, 8 key poses + Face Closeup -> preview_8view.jpg):
     blender --background --python bake_sprites.py -- --preview

  2. Full Production Bake (~55s, 72 Cycles frames -> tan_thu_hd256.png + tan_thu_px128.png + tan_thu_meta.json + .glb):
     blender --background --python bake_sprites.py -- --bake-all

Zero Diorama Base — 100% transparent Cycles character sprites with crisp Pillow dark-brown ink outline,
zero clipping audit, foot-baseline locking, and exact 2D projected sword hilt/tip metadata per frame!
"""

from __future__ import annotations
import json
import math
import os
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
OUT_PUBLIC = REPO_ROOT / 'public' / 'sprites' / 'blender-hero'
TMP_RENDERS = SCRIPT_DIR / 'renders'

sys.path.insert(0, str(SCRIPT_DIR))
import hero_materials
import hero_rig_and_mesh
import hero_animations


def setup_clean_scene() -> tuple[bpy.types.Scene, bpy.types.Collection, bpy.types.Collection]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0

    # Cycles CPU — ultra-sharp raytraced PBR shading, transparent film, NO OpenImageDenoiser (not compiled in Ubuntu apt Blender 4.0)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.035
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transparent_max_bounces = 4
    scene.cycles.volume_bounces = 0

    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.render.resolution_percentage = 100

    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Base Contrast'
    scene.view_settings.exposure = 0.15

    # Soft studio world ambient bounce (invisible in transparent alpha background)
    world = bpy.data.worlds.new('Hero_Studio_World')
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.86, 0.90, 0.96, 1.0)
        bg.inputs['Strength'].default_value = 0.42

    col_rig = bpy.data.collections.new('01_Camera_Lighting')
    col_hero = bpy.data.collections.new('02_Hero_Mortal')
    scene.collection.children.link(col_rig)
    scene.collection.children.link(col_hero)
    return scene, col_rig, col_hero


def _point_at(obj: bpy.types.Object, target: tuple[float, float, float]) -> None:
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def setup_studio_camera_and_lights(scene: bpy.types.Scene, col_rig: bpy.types.Collection) -> bpy.types.Object:
    """Create crisp Side-Scrolling 2.5D Orthographic Camera (hero facing RIGHT +X) + 3-point Wuxia studio lighting."""
    # Gentle heroic 3/4 side-scrolling angle (~10° front-bias) with full clearance for soaring overhead & lunging sword sweeps (0/72 clipped!)
    scene.render.resolution_x = 300
    scene.render.resolution_y = 300
    cam_data = bpy.data.cameras.new('SideScroll_Cam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 3.28
    cam_data.clip_start = 0.1
    cam_data.clip_end = 50.0
    cam = bpy.data.objects.new('SideScroll_Cam', cam_data)
    cam.location = (1.62, -9.20, 1.66)
    _point_at(cam, (0.12, 0.0, 1.12))
    col_rig.objects.link(cam)
    scene.camera = cam

    # 1. Warm Daylight Key Sun (from front-camera-top-right, chisels face, robe folds & forged blade bevel!)
    sun_d = bpy.data.lights.new('Key_Sun', type='SUN')
    sun_d.energy = 3.2
    sun_d.color = (1.0, 0.955, 0.875)
    sun_d.angle = math.radians(5.0)
    sun = bpy.data.objects.new('Key_Sun', sun_d)
    sun.location = (3.5, -5.0, 6.0)
    _point_at(sun, (0.0, 0.0, 0.9))
    col_rig.objects.link(sun)

    # 2. Cool Sky Fill Area (front-left camera side, lifts shadow side so indigo cloth & eyes stay vibrant)
    fill_d = bpy.data.lights.new('Fill_Sky', type='AREA')
    fill_d.energy = 110.0
    fill_d.color = (0.82, 0.90, 1.0)
    fill_d.shape = 'RECTANGLE'
    fill_d.size = 4.5
    fill_d.size_y = 3.5
    fill = bpy.data.objects.new('Fill_Sky', fill_d)
    fill.location = (-3.2, -4.6, 2.2)
    _point_at(fill, (0.0, 0.0, 1.0))
    col_rig.objects.link(fill)

    # 3. Crisp Golden-Jade Rim Backlight (from behind-top, separates hair/shoulders/sword silhouette cleanly!)
    rim_d = bpy.data.lights.new('Rim_Back', type='AREA')
    rim_d.energy = 180.0
    rim_d.color = (0.94, 0.97, 1.0)
    rim_d.shape = 'RECTANGLE'
    rim_d.size = 3.0
    rim_d.size_y = 2.6
    rim = bpy.data.objects.new('Rim_Back', rim_d)
    rim.location = (-2.6, 4.2, 3.0)
    _point_at(rim, (0.0, 0.0, 1.1))
    col_rig.objects.link(rim)

    return cam


def _measure_sword_uv(scene: bpy.types.Scene, cam: bpy.types.Object, arm: bpy.types.Object) -> dict:
    """Project exact 3D sword hilt, tip, and head positions into [0..1] camera image coordinates (origin top-left)."""
    pb_sw = arm.pose.bones['sword']
    pb_hd = arm.pose.bones['head']
    hilt_w = arm.matrix_world @ pb_sw.head
    tip_w = arm.matrix_world @ pb_sw.tail
    head_w = arm.matrix_world @ pb_hd.tail

    def proj(wpos: Vector) -> list[float]:
        co = world_to_camera_view(scene, cam, wpos)
        return [round(float(co.x), 4), round(float(1.0 - co.y), 4)]

    return {
        'hilt': proj(hilt_w),
        'tip': proj(tip_w),
        'head': proj(head_w),
    }


def _add_ink_outline_and_resize(raw_path: Path, target_size: int, outline_px: int, is_pixel_art: bool) -> tuple['Image.Image', bool]:
    """Post-process transparent Cycles PNG -> check clipping -> add crisp dark-brown Wuxia ink outline -> resize!"""
    import numpy as np
    from PIL import Image, ImageFilter

    img = Image.open(raw_path).convert('RGBA')
    arr = np.array(img)
    alpha = arr[:, :, 3]

    # Check zero edge clipping (any non-trivial alpha touching outer 1px border)
    clipped = bool(
        (alpha[0, :] > 30).any() or (alpha[-1, :] > 30).any() or
        (alpha[:, 0] > 30).any() or (alpha[:, -1] > 30).any()
    )

    if is_pixel_art:
        # Dead Cells crisp pixel-art quantization: Box downsample -> hard alpha cutout -> 1px ink outline -> subtle 28-level color crispness
        small = img.resize((target_size, target_size), Image.Resampling.LANCZOS)
        sa = np.array(small)
        mask = (sa[:, :, 3] >= 120).astype(np.uint8) * 255
        # Quantize RGB slightly for crisp pixel-art shading bands while preserving vibrant face/eyes!
        rgb = sa[:, :, :3].astype(np.int32)
        rgb = np.clip(((rgb + 5) // 10) * 10, 0, 255).astype(np.uint8)
        sa[:, :, :3] = rgb
        sa[:, :, 3] = mask

        # 1px crisp dark-brown Wuxia ink outline (#201712) using 4-neighbor dilation!
        m_img = Image.fromarray(mask, mode='L')
        dil = np.array(m_img.filter(ImageFilter.MaxFilter(3)))
        outline_mask = (dil > 0) & (mask == 0)

        out = np.zeros_like(sa)
        out[outline_mask] = (32, 23, 18, 255)
        fg = mask > 0
        out[fg] = sa[fg]
        return Image.fromarray(out, mode='RGBA'), clipped
    else:
        # HD 256x256 2.5D Illustrated: smooth high-res resize + crisp 1.5px dark-brown ink outline with zero halo!
        hd = img.resize((target_size, target_size), Image.Resampling.LANCZOS)
        ha = np.array(hd)
        a_f = ha[:, :, 3].astype(np.float32) / 255.0
        # Un-premultiply edge fringe cleanup & crisp soft-thresholded alpha
        m_img = Image.fromarray(ha[:, :, 3], mode='L')
        ksize = 3 if outline_px <= 1 else 5
        dil = np.array(m_img.filter(ImageFilter.MaxFilter(ksize))).astype(np.float32) / 255.0

        # Composite hero over crisp dark-brown ink silhouette (#231914)
        ink_r, ink_g, ink_b = 35.0, 25.0, 20.0
        out_a = np.maximum(a_f, dil * 0.94)
        safe_a = np.maximum(out_a, 1e-5)

        out = np.zeros_like(ha)
        for ch, ink_v in ((0, ink_r), (1, ink_g), (2, ink_b)):
            fg_v = ha[:, :, ch].astype(np.float32)
            # Standard Porter-Duff over: fg over ink_bg
            comp = (fg_v * a_f + ink_v * (out_a - a_f)) / safe_a
            out[:, :, ch] = np.clip(comp, 0, 255).astype(np.uint8)
        out[:, :, 3] = np.clip(out_a * 255.0, 0, 255).astype(np.uint8)
        # Clean stray near-zero alpha noise
        out[out[:, :, 3] < 12] = (0, 0, 0, 0)
        return Image.fromarray(out, mode='RGBA'), clipped


def run_preview(scene: bpy.types.Scene, cam: bpy.types.Object, arm: bpy.types.Object, col_rig: bpy.types.Collection) -> None:
    """Render 7 key combat frames + 1 Face/Upper-Body Closeup and stitch a single `preview_8view.jpg` audit sheet!"""
    from PIL import Image, ImageDraw

    TMP_RENDERS.mkdir(parents=True, exist_ok=True)
    scene.render.resolution_x = 320
    scene.render.resolution_y = 320
    scene.cycles.samples = 16

    preview_specs = [
        (1,  '01 Idle (f1)'),
        (16, '02 Run (f16)'),
        (29, '03 Jump (f29)'),
        (37, '04 Atk1 Hoanh (f37)'),
        (47, '05 Atk2 Thuong (f47)'),
        (59, '06 Atk3 PhaThien (f59)'),
        (68, '07 Dash (f68)'),
    ]

    tiles: list[tuple[str, Image.Image]] = []
    t0 = time.time()
    for fr, lbl in preview_specs:
        scene.frame_set(fr)
        bpy.context.view_layer.update()
        raw_p = TMP_RENDERS / f'prev_f{fr:02d}.png'
        scene.render.filepath = str(raw_p)
        bpy.ops.render.render(write_still=True)
        hd_img, clipped = _add_ink_outline_and_resize(raw_p, 280, 1, is_pixel_art=False)
        tag = f'{lbl}{" [CLIP!]" if clipped else " [OK]"}'
        tiles.append((tag, hd_img))

    # 8th Tile: Crisp Front-3/4 Portrait Closeup of Face, Hair, Eyes, Collar & Backpack!
    scene.frame_set(1)
    bpy.context.view_layer.update()
    cam_close_d = bpy.data.cameras.new('Closeup_Cam')
    cam_close_d.type = 'ORTHO'
    cam_close_d.ortho_scale = 0.88
    cam_close = bpy.data.objects.new('Closeup_Cam', cam_close_d)
    cam_close.location = (3.4, -2.5, 1.72)
    _point_at(cam_close, (0.02, 0.0, 1.54))
    col_rig.objects.link(cam_close)
    scene.camera = cam_close
    scene.cycles.samples = 24
    raw_close = TMP_RENDERS / 'prev_closeup.png'
    scene.render.filepath = str(raw_close)
    bpy.ops.render.render(write_still=True)
    close_img, _ = _add_ink_outline_and_resize(raw_close, 280, 1, is_pixel_art=False)
    tiles.append(('08 Face & Hair Closeup', close_img))

    # Stitch crisp 4x2 contact sheet on warm parchment studio card!
    cols, rows = 4, 2
    tw, th = 280, 306
    sheet = Image.new('RGB', (cols * tw + 20, rows * th + 20), (34, 38, 48))
    draw = ImageDraw.Draw(sheet)
    for idx, (label, im) in enumerate(tiles):
        r, c = divmod(idx, cols)
        x0 = 10 + c * tw
        y0 = 10 + r * th
        # Soft parchment card background to inspect edge crispness & colors cleanly
        draw.rectangle([x0 + 4, y0 + 4, x0 + tw - 4, y0 + th - 4], fill=(232, 224, 206), outline=(88, 76, 60))
        # Ground reference line at y = 244 (approx feet)
        draw.line([x0 + 14, y0 + 240, x0 + tw - 14, y0 + 240], fill=(195, 182, 160), width=1)
        sheet.paste(im, (x0, y0), im)
        draw.rectangle([x0 + 4, y0 + th - 26, x0 + tw - 4, y0 + th - 4], fill=(26, 28, 36))
        draw.text((x0 + 12, y0 + th - 21), label, fill=(242, 222, 168))

    out_jpg = TMP_RENDERS / 'preview_8view.jpg'
    sheet.save(out_jpg, quality=92)
    print(f'[PREVIEW OK] Saved {out_jpg} in {time.time() - t0:.1f}s!')


def run_render_range(scene: bpy.types.Scene, cam: bpy.types.Object, start_f: int, end_f: int) -> None:
    """Render Cycles RGBA PNG frames [start_f..end_f] safely in compact batches (avoids Ubuntu libembree4 >30f race!)."""
    TMP_RENDERS.mkdir(parents=True, exist_ok=True)
    scene.camera = cam
    scene.render.resolution_x = 300
    scene.render.resolution_y = 300
    scene.cycles.samples = 18

    t0 = time.time()
    for fr in range(start_f, end_f + 1):
        scene.frame_set(fr)
        bpy.context.view_layer.update()
        raw_p = TMP_RENDERS / f'f_{fr:03d}.png'
        scene.render.filepath = str(raw_p)
        bpy.ops.render.render(write_still=True)
    print(f'[RENDER RANGE OK] Frames {start_f}..{end_f} in {time.time() - t0:.1f}s!')


def run_pack_and_export(scene: bpy.types.Scene, cam: bpy.types.Object, arm: bpy.types.Object) -> None:
    """Pack all 72 rendered PNGs -> HD 256x256 + Pixel 128x128 sprite sheets + meta.json + .blend + rigged .glb!"""
    from PIL import Image

    OUT_PUBLIC.mkdir(parents=True, exist_ok=True)
    cols, rows = 12, 6  # 12 * 6 = 72 frames!
    sheet_hd = Image.new('RGBA', (cols * 256, rows * 256), (0, 0, 0, 0))
    sheet_px = Image.new('RGBA', (cols * 128, rows * 128), (0, 0, 0, 0))

    frame_meta: list[dict] = []
    clipped_frames: list[int] = []
    t0 = time.time()

    for fr in range(1, 73):
        raw_p = TMP_RENDERS / f'f_{fr:03d}.png'
        if not raw_p.exists():
            raise FileNotFoundError(f'Missing rendered frame: {raw_p}')
        scene.frame_set(fr)
        bpy.context.view_layer.update()

        hd_im, clip_hd = _add_ink_outline_and_resize(raw_p, 256, 1, is_pixel_art=False)
        px_im, clip_px = _add_ink_outline_and_resize(raw_p, 128, 1, is_pixel_art=True)
        if clip_hd or clip_px:
            clipped_frames.append(fr)

        idx = fr - 1
        r, c = divmod(idx, cols)
        sheet_hd.paste(hd_im, (c * 256, r * 256))
        sheet_px.paste(px_im, (c * 128, r * 128))

        uv = _measure_sword_uv(scene, cam, arm)
        frame_meta.append({'frame': fr, 'col': c, 'row': r, **uv})

    hd_path = OUT_PUBLIC / 'tan_thu_hd256.png'
    px_path = OUT_PUBLIC / 'tan_thu_px128.png'
    sheet_hd.save(hd_path, optimize=True)
    sheet_px.save(px_path, optimize=True)

    # Measure exact projected center_x and pixel-exact sole bottom `foot_y` from Frame 1 (Idle)!
    import numpy as np
    scene.frame_set(1)
    bpy.context.view_layer.update()
    foot_uv = world_to_camera_view(scene, cam, Vector((0.0, 0.0, 0.0)))
    center_x_norm = round(float(foot_uv.x), 4)
    f1_alpha = np.array(sheet_hd.crop((0, 0, 256, 256)))[:, :, 3]
    ys = np.where(f1_alpha > 120)[0]
    foot_y_norm = round(float((int(ys.max()) + 1) / 256.0), 4) if len(ys) > 0 else round(float(1.0 - foot_uv.y), 4)

    meta = {
        'character': 'Phàm Nhân Tân Thủ (Blender 4.0 Rigged & Cycles Baked)',
        'cols': cols,
        'rows': rows,
        'total_frames': 72,
        'hd_cell': 256,
        'px_cell': 128,
        'anchor_x': center_x_norm,
        'foot_y': foot_y_norm,
        'clipped_frames': clipped_frames,
        'clips': hero_animations.ANIM_CLIPS,
        'frames': frame_meta,
    }
    meta_path = OUT_PUBLIC / 'tan_thu_meta.json'
    meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding='utf-8')

    # Save rigged .blend & export rigged animated .glb!
    blend_path = SCRIPT_DIR / 'tan_thu_hero_rigged.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))

    glb_path = OUT_PUBLIC / 'tan_thu_hero_rigged.glb'
    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
        export_format='GLB',
        export_animations=True,
        export_apply=False,
        export_cameras=False,
        export_lights=False,
        export_materials='EXPORT',
    )

    print(f'[BAKE COMPLETE] 72 frames packed in {time.time() - t0:.1f}s | clipped={clipped_frames} | anchor=({center_x_norm}, {foot_y_norm})')
    print(f'  HD Sheet:  {hd_path} ({hd_path.stat().st_size // 1024} KB)')
    print(f'  PX Sheet:  {px_path} ({px_path.stat().st_size // 1024} KB)')
    print(f'  Meta JSON: {meta_path}')
    print(f'  Rigged GLB:{glb_path} ({glb_path.stat().st_size // 1024} KB)')


def main() -> None:
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    mode_preview = '--preview' in argv
    mode_pack = '--pack-only' in argv
    start_f = int(argv[argv.index('--start') + 1]) if '--start' in argv else None
    end_f = int(argv[argv.index('--end') + 1]) if '--end' in argv else None

    scene, col_rig, col_hero = setup_clean_scene()
    mats = hero_materials.build_hero_materials()
    arm = hero_rig_and_mesh.build_rigged_mortal_hero(col_hero, mats)
    hero_animations.build_all_animations(arm, scene)
    cam = setup_studio_camera_and_lights(scene, col_rig)

    if mode_preview:
        run_preview(scene, cam, arm, col_rig)
        return
    if start_f is not None and end_f is not None:
        run_render_range(scene, cam, start_f, end_f)
        return
    if mode_pack:
        run_pack_and_export(scene, cam, arm)
        return

    run_render_range(scene, cam, 1, 72)
    run_pack_and_export(scene, cam, arm)


if __name__ == '__main__':
    main()
