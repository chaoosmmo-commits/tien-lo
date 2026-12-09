"""Master Modular Runner for Stylized Wuxia Diorama ("Tân Thủ").

Usage:
  blender -b --python build_all.py -- --stage 12       # Build & render Stage 1+2 (Terrain, Props, UI)
  blender -b --python build_all.py -- --stage all      # Build complete Diorama + Mortal Hero + Turntable
  blender -b --python build_all.py -- --stage all --import-glb /path/to/hero.glb  # Swap hero with Image-to-3D GLB!
"""

from __future__ import annotations
import argparse
import math
import os
import sys
import bpy
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from materials import build_material_library
from stage1_scene_terrain import (
    build_terrain_base,
    link_to_collection,
    setup_camera_and_lighting,
    setup_scene_and_collections,
)
from stage2_props_ui import build_all_props_and_ui


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if '--' in argv:
        argv = argv[argv.index('--') + 1:]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument('--stage', choices=['12', 'all'], default='all')
    p.add_argument('--samples', type=int, default=40)
    p.add_argument('--res', type=int, default=960, help='Width in px (height = 1.25x for 4:5 portrait diorama)')
    p.add_argument('--out-dir', default=os.path.join(SCRIPT_DIR, 'renders'))
    p.add_argument('--import-glb', default='', help='Optional external .glb character to place inside 04_Character_Mortal')
    p.add_argument('--extra-views', action='store_true', help='Also render closeup + side/back turntable views')
    return p.parse_args(argv)


def import_external_glb_character(glb_path: str, col: bpy.types.Collection, target_height: float = 1.75) -> None:
    """Import an external Image-to-3D .glb hero, normalize feet to Z=0 and height to 1.75m inside 04_Character_Mortal."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    imported = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in imported if o.type == 'MESH']
    if not meshes:
        return

    bpy.context.view_layer.update()
    min_z = 1e9
    max_z = -1e9
    cx_sum = 0.0
    cy_sum = 0.0
    for m in meshes:
        for corner in m.bound_box:
            wc = m.matrix_world @ Vector(corner)
            min_z = min(min_z, wc.z)
            max_z = max(max_z, wc.z)
            cx_sum += wc.x
            cy_sum += wc.y
    cnt = len(meshes) * 8
    cx, cy = cx_sum / cnt, cy_sum / cnt
    h = max(0.01, max_z - min_z)
    scale = target_height / h

    root = bpy.data.objects.new('Imported_Mortal_Root', None)
    link_to_collection(root, col)
    for o in imported:
        link_to_collection(o, col)
        if o.parent is None:
            o.parent = root
    root.scale = (scale, scale, scale)
    root.location = (-cx * scale, -cy * scale, -min_z * scale)
    print(f'[GLB] Imported {glb_path} -> normalized to {target_height}m at origin')


def render_to(filepath: str) -> None:
    scene = bpy.context.scene
    scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)
    print(f'[RENDER] Saved {filepath}')


def main() -> None:
    args = parse_args()
    os.makedirs(args.out_dir, exist_ok=True)
    res_x = args.res
    res_y = int(args.res * 1.25)

    # STAGE 1: Scene, Collections, Camera, Lighting & Diorama Terrain
    cols = setup_scene_and_collections(samples=args.samples, res_x=res_x, res_y=res_y)
    mats = build_material_library()
    cam_objs = setup_camera_and_lighting(cols['01_Camera_Lighting'])
    build_terrain_base(cols['02_Terrain_Base'], mats)

    # STAGE 2: Props & UI Selection Ring
    build_all_props_and_ui(cols, mats)

    if args.stage == '12':
        blend_path = os.path.join(args.out_dir, 'stage12_env.blend')
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)
        render_to(os.path.join(args.out_dir, 'render_stage12_env.png'))
        return

    # STAGE 3: Character ("Tân Thủ" Phàm Nhân)
    if args.import_glb and os.path.exists(args.import_glb):
        import_external_glb_character(args.import_glb, cols['04_Character_Mortal'])
    else:
        from stage3_character_mortal import build_mortal_character
        build_mortal_character(cols['04_Character_Mortal'], mats)

    # Save complete modular .blend file
    blend_path = os.path.join(args.out_dir, 'tan_thu_diorama.blend')
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f'[SAVE] {blend_path}')

    # Export clean .glb for Three.js / WebGL game preview!
    glb_out = os.path.join(args.out_dir, 'tan_thu_diorama.glb')
    bpy.ops.export_scene.gltf(filepath=glb_out, export_format='GLB', export_apply=True)
    print(f'[EXPORT] {glb_out}')

    # Render main Isometric Diorama shot (exact framing of reference image!)
    render_to(os.path.join(args.out_dir, 'render_final_iso.png'))

    if args.extra_views:
        cam = cam_objs['camera']
        scene = bpy.context.scene
        orig_loc = cam.location.copy()
        orig_rot = cam.rotation_euler.copy()
        orig_scale = cam.data.ortho_scale
        scene.cycles.samples = min(args.samples, 22)

        # View 2: Hero Upper-Body Closeup (Portrait)
        scene.render.resolution_x = 640
        scene.render.resolution_y = 640
        target = Vector((0.0, 0.0, 1.32))
        cam.location = target + Vector((8.0, -8.0, 3.2))
        cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
        cam.data.ortho_scale = 1.60
        render_to(os.path.join(args.out_dir, 'render_closeup_hero.png'))

        # View 3: Back-Left 3/4 view (shows Bamboo Backpack, Rolled Mat, Cloth Bundle & Scabbard!)
        target2 = Vector((0.0, 0.0, 1.00))
        cam.location = target2 + Vector((-9.0, -7.5, 5.5))
        cam.rotation_euler = (target2 - cam.location).to_track_quat('-Z', 'Y').to_euler()
        cam.data.ortho_scale = 2.75
        render_to(os.path.join(args.out_dir, 'render_back_backpack.png'))

        # View 4: Side-Scrolling 2D Game Camera Profile Preview (16:9 horizontal!)
        scene.render.resolution_x = 800
        scene.render.resolution_y = 450
        target3 = Vector((0.0, 0.0, 1.00))
        cam.location = Vector((0.0, -10.0, 1.45))
        cam.rotation_euler = (target3 - cam.location).to_track_quat('-Z', 'Y').to_euler()
        cam.data.ortho_scale = 3.4
        render_to(os.path.join(args.out_dir, 'render_side_scroll.png'))

        # Restore main isometric camera
        cam.location = orig_loc
        cam.rotation_euler = orig_rot
        cam.data.ortho_scale = orig_scale


if __name__ == '__main__':
    main()
