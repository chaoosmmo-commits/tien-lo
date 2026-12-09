"""Stage 1: Scene Setup, Collections, Isometric Camera, Lighting & Diorama Terrain Base.

Collections created:
  1. 01_Camera_Lighting
  2. 02_Terrain_Base
  3. 03_Environment_Props
  4. 04_Character_Mortal
  5. 05_UI_SelectionRing
"""

from __future__ import annotations
import math
import random
import bpy
import bmesh
from mathutils import Vector, Euler

from materials import hex_to_rgba

COLLECTION_NAMES = [
    '01_Camera_Lighting',
    '02_Terrain_Base',
    '03_Environment_Props',
    '04_Character_Mortal',
    '05_UI_SelectionRing',
]


def link_to_collection(obj: bpy.types.Object, col: bpy.types.Collection) -> None:
    """Link object exclusively to the specified collection."""
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def setup_scene_and_collections(samples: int = 48, res_x: int = 1024, res_y: int = 1280) -> dict[str, bpy.types.Collection]:
    """Reset scene, set Metric units, configure Cycles + AgX + Freestyle, and create 5 Collections."""
    bpy.ops.wm.read_factory_settings(use_empty=True)

    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0

    # Render Engine: Cycles CPU (100% deterministic headless, true AO Multiply + soft shadows + Freestyle)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 6

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'

    # Color Management: AgX
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Base Contrast'
    scene.view_settings.exposure = 0.05
    scene.view_settings.gamma = 1.0

    # World background: Warm parchment cream (#EFE9DC) for camera rays + gentle skylight for illumination
    world = bpy.data.worlds.new('Wuxia_Diorama_World')
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputWorld')
    out.location = (500, 0)
    mix = nt.nodes.new('ShaderNodeMixShader')
    mix.location = (260, 0)
    lp = nt.nodes.new('ShaderNodeLightPath')
    lp.location = (-80, 220)

    bg_cam = nt.nodes.new('ShaderNodeBackground')
    bg_cam.location = (-80, -100)
    bg_cam.inputs['Color'].default_value = hex_to_rgba('#FFF7E6')
    bg_cam.inputs['Strength'].default_value = 2.05

    bg_env = nt.nodes.new('ShaderNodeBackground')
    bg_env.location = (-80, 60)
    bg_env.inputs['Color'].default_value = hex_to_rgba('#E6ECFA')
    bg_env.inputs['Strength'].default_value = 0.58

    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
    nt.links.new(bg_env.outputs['Background'], mix.inputs[1])
    nt.links.new(bg_cam.outputs['Background'], mix.inputs[2])
    nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])

    # Collections
    cols: dict[str, bpy.types.Collection] = {}
    for cname in COLLECTION_NAMES:
        c = bpy.data.collections.new(cname)
        scene.collection.children.link(c)
        cols[cname] = c

    # Stylized 2.5D Wuxia ink outlines via Freestyle (dark brown #2A2018, excluding UI selection ring)
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = 'ABSOLUTE'
    scene.render.line_thickness = 1.40
    vl = scene.view_layers[0]
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(132.0)
    if len(fs.linesets) == 0:
        ls = fs.linesets.new('Wuxia_Ink')
    else:
        ls = fs.linesets[0]
        ls.name = 'Wuxia_Ink'
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_external_contour = True
    ls.select_edge_mark = False
    ls.select_by_collection = True
    ls.collection = cols['05_UI_SelectionRing']
    ls.collection_negation = 'EXCLUSIVE'
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new('Wuxia_LineStyle')
    ls.linestyle.color = hex_to_rgba('#2A2018')[:3]
    ls.linestyle.alpha = 0.86
    ls.linestyle.thickness = 1.30

    return cols


def setup_camera_and_lighting(col: bpy.types.Collection) -> dict[str, bpy.types.Object]:
    """Create True Isometric Orthographic Camera + Warm Sun + Cool Fill Area + Lantern Point Light."""
    objs: dict[str, bpy.types.Object] = {}

    # 1. Isometric Orthographic Camera (60°, 0°, 45° — heroic RPG elevation matching reference!)
    cam_data = bpy.data.cameras.new('Iso_Camera')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 4.95
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new('Iso_Camera', cam_data)
    target = Vector((0.0, 0.0, 0.72))
    # Direction from 60° pitch, 45° yaw: unit vector along camera +Z = (sin60*sin45, -sin60*cos45, cos60)
    p60 = math.radians(60.0)
    y45 = math.radians(45.0)
    cam_dir = Vector((math.sin(p60) * math.sin(y45), -math.sin(p60) * math.cos(y45), math.cos(p60)))
    cam_obj.location = target + cam_dir * 16.0
    cam_obj.rotation_euler = Euler((p60, 0.0, y45), 'XYZ')
    link_to_collection(cam_obj, col)
    bpy.context.scene.camera = cam_obj
    objs['camera'] = cam_obj

    # 2. Primary Warm Daylight SUN Light (casts soft stylized shadows back-left!)
    sun_data = bpy.data.lights.new('Key_Sun_Warm', type='SUN')
    sun_data.color = hex_to_rgba('#FFF4E0')[:3]
    sun_data.energy = 3.1
    sun_data.angle = math.radians(5.5)
    sun_obj = bpy.data.objects.new('Key_Sun_Warm', sun_data)
    sun_obj.location = (5.0, -4.0, 7.0)
    sun_obj.rotation_euler = Euler((math.radians(46.0), math.radians(18.0), math.radians(28.0)), 'XYZ')
    link_to_collection(sun_obj, col)
    objs['sun'] = sun_obj

    # 3. Cool Sky Fill AREA Light (softens shadow side gently)
    fill_data = bpy.data.lights.new('Fill_Sky_Cool', type='AREA')
    fill_data.color = hex_to_rgba('#D6E6FF')[:3]
    fill_data.energy = 65.0
    fill_data.size = 4.5
    fill_obj = bpy.data.objects.new('Fill_Sky_Cool', fill_data)
    fill_obj.location = (-4.5, -2.5, 4.5)
    direction = (Vector((0.0, 0.0, 0.7)) - fill_obj.location).to_track_quat('-Z', 'Y')
    fill_obj.rotation_euler = direction.to_euler()
    link_to_collection(fill_obj, col)
    objs['fill'] = fill_obj

    # 4. Warm Amber POINT Light inside the Hanging Lantern (right corner)
    pt_data = bpy.data.lights.new('Lantern_Point_Warm', type='POINT')
    pt_data.color = hex_to_rgba('#FFB84D')[:3]
    pt_data.energy = 24.0
    pt_data.shadow_soft_size = 0.055
    pt_obj = bpy.data.objects.new('Lantern_Point_Warm', pt_data)
    pt_obj.location = (1.14, 1.00, 0.76)  # synced directly with lantern paper core in stage2_props_ui.py
    link_to_collection(pt_obj, col)
    objs['lantern_light'] = pt_obj

    return objs


def _path_distance(x: float, y: float) -> float:
    """Distance from the diagonal dirt road curving from Front-Right (+1.6, -0.1) to Back-Left (-1.6, +0.25)."""
    # Road centerline: y_center(x) = -0.10 * x + 0.06 + 0.14 * sin(x * 1.1)
    yc = -0.10 * x + 0.06 + 0.12 * math.sin(x * 1.05)
    return abs(y - yc)


def _create_flat_stone(
    name: str,
    loc: tuple[float, float, float],
    rx: float,
    ry: float,
    thick: float,
    yaw: float,
    rng: random.Random,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
) -> bpy.types.Object:
    """Create a hand-beveled irregular polygon paving flagstone."""
    sides = rng.randint(5, 7)
    bm = bmesh.new()
    top_verts = []
    bot_verts = []
    for i in range(sides):
        a = (i / sides) * math.tau + rng.uniform(-0.18, 0.18)
        r_var = rng.uniform(0.82, 1.14)
        px = math.cos(a) * rx * r_var
        py = math.sin(a) * ry * r_var
        bot_verts.append(bm.verts.new((px * 1.06, py * 1.06, -thick * 0.5)))
        top_verts.append(bm.verts.new((px, py, thick * 0.5 + rng.uniform(-0.004, 0.005))))
    bm.faces.new(top_verts)
    bm.faces.new(list(reversed(bot_verts)))
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new([bot_verts[i], bot_verts[ni], top_verts[ni], top_verts[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.012, segments=2, affect='EDGES', clamp_overlap=True)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = (rng.uniform(-0.03, 0.03), rng.uniform(-0.03, 0.03), yaw)
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def _create_rock(
    name: str,
    loc: tuple[float, float, float],
    scale: tuple[float, float, float],
    rng: random.Random,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
) -> bpy.types.Object:
    """Create a stylized faceted-organic mossy boulder."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        wobble = 0.85 + 0.25 * math.sin(nx * 3.1 + rng.uniform(0, 0.4)) * math.cos(ny * 2.7)
        v.co.x *= scale[0] * wobble
        v.co.y *= scale[1] * wobble
        v.co.z *= scale[2] * (0.65 if nz < 0 else 1.0) * wobble
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = (rng.uniform(-0.15, 0.15), rng.uniform(-0.15, 0.15), rng.uniform(0, math.tau))
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def build_terrain_base(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Build 3.2m x 3.2m x 0.46m cutaway diorama soil block + flagstones + boulders + grass + wildflowers."""
    rng = random.Random(2026)

    # 1. Main Diorama Soil Block (3.2m x 3.2m, top at Z=0.0, bottom at Z=-0.46)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= 3.2
        v.co.y *= 3.2
        v.co.z = 0.0 if v.co.z > 0 else -0.46

    # Subdivide heavily so cutaway side displacement & road/grass material separation look crisp and organic
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=22, use_grid_fill=True)

    # Organic gentle surface rolling + slight turf lip overhang on top edges + cutaway tapering near bottom
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        edge_d = max(abs(x), abs(y))
        if z > -0.02:
            # Top surface: flat around character center, gentle organic mounds near grassy edges
            center_r = math.hypot(x, y)
            flat_mask = min(1.0, max(0.0, (center_r - 0.72) / 0.65))
            h_var = (
                0.022 * math.sin(x * 2.1 + 0.5) * math.cos(y * 1.9 - 0.3)
                + 0.012 * math.sin(x * 4.7 - y * 3.8)
            ) * flat_mask
            # Slight lush raised grass rim at corners
            if _path_distance(x, y) > 0.72:
                h_var += 0.024 * flat_mask
            v.co.z = h_var
            # Subtle grassy turf lip overhanging cutaway sides slightly
            if edge_d > 1.56:
                v.co.x *= 1.012
                v.co.y *= 1.012
        else:
            # Cutaway vertical walls: slightly taper inward near bottom & add stratified rocky ridges
            depth_t = (-z) / 0.46  # 0 at top -> 1 at bottom
            strata = 0.042 * math.sin(z * 26.0 + x * 2.5 + y * 2.2)
            crag = 0.032 * math.cos(x * 5.2 - y * 4.8 + z * 11.0)
            taper = 1.0 - 0.045 * (depth_t ** 1.4)
            if edge_d > 1.50:
                v.co.x = v.co.x * taper + (strata + crag) * (1.0 if x > 0 else -1.0) * (0.35 + 0.65 * depth_t)
                v.co.y = v.co.y * taper + (strata - crag) * (1.0 if y > 0 else -1.0) * (0.35 + 0.65 * depth_t)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new('Diorama_Soil_Base')
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new('Diorama_Soil_Base', mesh)
    obj.data.materials.append(mats['terrain_unified'])
    for poly in obj.data.polygons:
        poly.use_smooth = True

    # Add authentic Blender Displace Modifier (CLOUDS texture) masked only to cutaway walls via vertex group!
    vg = obj.vertex_groups.new(name='Cutaway_Sides')
    for v in obj.data.vertices:
        edge_d = max(abs(v.co.x), abs(v.co.y))
        if v.co.z < -0.04 and v.co.z > -0.43 and edge_d > 1.45:
            vg.add([v.index], 1.0, 'REPLACE')

    tex = bpy.data.textures.new('Cutaway_Clouds', type='CLOUDS')
    tex.noise_scale = 0.32
    tex.noise_depth = 3
    disp = obj.modifiers.new('Cutaway_Displace', type='DISPLACE')
    disp.texture = tex
    disp.strength = 0.075
    disp.mid_level = 0.5
    disp.vertex_group = 'Cutaway_Sides'

    link_to_collection(obj, col)

    # 2. Embedded Cutaway Boulders protruding subtly out of the Front-Left (Y=-1.6) & Front-Right (X=+1.6) soil cross-sections
    cutaway_rocks = [
        (0.82, -1.59, -0.25, (0.14, 0.08, 0.10)),
        (-0.22, -1.58, -0.28, (0.16, 0.08, 0.11)),
        (-1.05, -1.58, -0.22, (0.12, 0.07, 0.09)),
        (1.58, -0.82, -0.27, (0.08, 0.16, 0.10)),
        (1.59, 0.15, -0.24, (0.08, 0.14, 0.09)),
        (1.58, 0.92, -0.28, (0.08, 0.15, 0.10)),
    ]
    for idx, (rx, ry, rz, sc) in enumerate(cutaway_rocks):
        _create_rock(f'Cutaway_Stone_{idx:02d}', (rx, ry, rz), sc, rng, mats['flagstone'], col)

    # 3. Beveled Irregular Paving Flagstones along the diagonal road (Front-Right -> Center -> Back-Left)
    flagstone_coords = [
        # Front-Right road approach (dense & iconic in reference!)
        (1.36, -0.34, 0.18, 0.13), (1.18, -0.52, 0.16, 0.12), (1.34, 0.02, 0.17, 0.13),
        (1.06, -0.14, 0.17, 0.13), (0.94, -0.42, 0.15, 0.11), (0.86, 0.12, 0.16, 0.12),
        (0.76, -0.20, 0.15, 0.11), (0.64, -0.52, 0.14, 0.10), (1.16, 0.24, 0.15, 0.11),
        (0.56, 0.14, 0.13, 0.10), (0.98, 0.36, 0.12, 0.09), (0.68, -0.02, 0.13, 0.10),
        # Back-Left road continuation behind hero
        (-0.74, 0.16, 0.15, 0.11), (-0.92, -0.08, 0.16, 0.12), (-1.12, 0.12, 0.17, 0.13),
        (-1.26, -0.18, 0.14, 0.10), (-1.04, 0.42, 0.14, 0.11), (-0.64, -0.22, 0.13, 0.10),
        (-1.34, 0.30, 0.15, 0.11), (-0.80, 0.46, 0.13, 0.10),
        # Small stepping pebbles near center plaza perimeter
        (0.46, -0.78, 0.11, 0.08), (-0.42, -0.72, 0.10, 0.08), (0.28, 0.72, 0.11, 0.08),
    ]
    for idx, (fx, fy, rx, ry) in enumerate(flagstone_coords):
        _create_flat_stone(
            f'Road_Flagstone_{idx:02d}',
            (fx, fy, 0.012),
            rx, ry, 0.036,
            rng.uniform(-0.6, 0.6),
            rng, mats['flagstone'], col,
        )

    # 4. Moss-topped Rocks around grassy corners (exact placement matching image.png)
    surface_rocks = [
        (0.86, -1.36, 0.06, (0.19, 0.16, 0.13)),   # Prominent rock left of Tân Thủ sign
        (1.06, -1.10, 0.03, (0.09, 0.08, 0.06)),   # Small pebble near sign
        (0.32, 1.18, 0.05, (0.16, 0.13, 0.10)),    # Rock near back-right fence
        (1.18, 1.38, 0.04, (0.12, 0.10, 0.08)),    # Rock near lantern base
        (1.36, 0.76, 0.04, (0.11, 0.09, 0.07)),    # Rock front of crate
        (-1.28, -0.82, 0.04, (0.12, 0.10, 0.08)),  # Rock near bamboo & fence
        (-0.88, 1.24, 0.05, (0.15, 0.13, 0.10)),   # Rock top-back corner
    ]
    for idx, (rx, ry, rz, sc) in enumerate(surface_rocks):
        _create_rock(f'Moss_Boulder_{idx:02d}', (rx, ry, rz), sc, rng, mats['moss_rock'], col)

    # 5. Low Stylized Grass Tufts + Wildflower Clusters (merged into 1 clean mesh per material!)
    tuft_bm = bmesh.new()
    flower_bms = {
        'white': bmesh.new(),
        'yellow': bmesh.new(),
        'pink': bmesh.new(),
    }

    def add_grass_tuft(cx: float, cy: float, cz: float, blades: int = 5, h_scale: float = 1.0) -> None:
        for _ in range(blades):
            ang = rng.uniform(0, math.tau)
            lean = rng.uniform(0.03, 0.08) * h_scale
            h = rng.uniform(0.07, 0.14) * h_scale
            w = rng.uniform(0.014, 0.024)
            dx, dy = math.cos(ang), math.sin(ang)
            px, py = -dy * w, dx * w
            ox = cx + rng.uniform(-0.04, 0.04)
            oy = cy + rng.uniform(-0.04, 0.04)
            v0 = tuft_bm.verts.new((ox - px, oy - py, cz))
            v1 = tuft_bm.verts.new((ox + px, oy + py, cz))
            v2 = tuft_bm.verts.new((ox + dx * lean * 0.45 + px * 0.55, oy + dy * lean * 0.45 + py * 0.55, cz + h * 0.55))
            v3 = tuft_bm.verts.new((ox + dx * lean * 0.45 - px * 0.55, oy + dy * lean * 0.45 - py * 0.55, cz + h * 0.55))
            v4 = tuft_bm.verts.new((ox + dx * lean, oy + dy * lean, cz + h))
            tuft_bm.faces.new([v0, v1, v2, v3])
            tuft_bm.faces.new([v3, v2, v4])

    def add_flower(bm_f: bmesh.types.BMesh, fx: float, fy: float, fz: float) -> None:
        r = rng.uniform(0.018, 0.028)
        m = bmesh.ops.create_icosphere(bm_f, subdivisions=1, radius=r)
        for v in m['verts']:
            v.co.z *= 0.55
            v.co += Vector((fx, fy, fz))

    # Scatter grass & wildflowers across the 4 grassy corners + perimeter (avoiding road & center)
    grass_zones = [
        # (cx, cy, radius, count, flower_palette)
        (1.05, -1.24, 0.34, 18, ['white', 'yellow']),      # Front sign corner
        (-1.26, -1.20, 0.34, 18, ['pink', 'yellow']),      # Left bamboo corner
        (-0.58, -1.34, 0.32, 14, ['yellow', 'white']),     # Along front-left fence
        (0.18, 1.24, 0.38, 16, ['yellow', 'white']),       # Along back-right fence
        (1.22, 1.18, 0.34, 15, ['white', 'yellow']),       # Lantern & crate corner
        (-0.85, 1.18, 0.38, 14, ['white', 'pink']),        # Back-top corner
    ]
    for gx, gy, rad, cnt, fcols in grass_zones:
        for _ in range(cnt):
            px = max(-1.52, min(1.52, gx + rng.uniform(-rad, rad)))
            py = max(-1.52, min(1.52, gy + rng.uniform(-rad, rad)))
            if math.hypot(px, py) < 0.80:
                continue
            add_grass_tuft(px, py, 0.015, blades=rng.randint(4, 7), h_scale=rng.uniform(0.85, 1.35))
            if rng.random() < 0.42:
                fc = rng.choice(fcols)
                add_flower(flower_bms[fc], px + rng.uniform(-0.04, 0.04), py + rng.uniform(-0.04, 0.04), rng.uniform(0.06, 0.11))

    bmesh.ops.recalc_face_normals(tuft_bm, faces=tuft_bm.faces)
    tuft_mesh = bpy.data.meshes.new('Grass_Tufts_Combined')
    tuft_bm.to_mesh(tuft_mesh)
    tuft_bm.free()
    tuft_obj = bpy.data.objects.new('Grass_Tufts_Combined', tuft_mesh)
    tuft_obj.data.materials.append(mats['grass_top'])
    link_to_collection(tuft_obj, col)

    for cname, fbm in flower_bms.items():
        if len(fbm.verts) == 0:
            fbm.free()
            continue
        bmesh.ops.recalc_face_normals(fbm, faces=fbm.faces)
        fm = bpy.data.meshes.new(f'Wildflowers_{cname}')
        fbm.to_mesh(fm)
        fbm.free()
        fo = bpy.data.objects.new(f'Wildflowers_{cname}', fm)
        fo.data.materials.append(mats[f'flower_{cname}'])
        link_to_collection(fo, col)

    return obj
