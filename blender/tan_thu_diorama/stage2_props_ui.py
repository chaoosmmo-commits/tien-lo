"""Stage 2: Environment Props (03_Environment_Props) & UI Selection Ring (05_UI_SelectionRing).

Props faithfully matched to reference diorama:
  - Bamboo Grove (left corner): 6 segmented stalks with nodal rings + layered leaf clusters
  - Wooden Fences (front-left & back-right): irregular wooden posts + 2 rails + wrapped hemp ropes
  - "Tân Thủ" Arrow Signpost (front/bottom corner): tilted stake + arrow plank + extruded 3D Vietnamese text
  - L-Shaped Lantern Post + Ancient Square Hanging Paper Lantern + Wooden Crate (right corner)
  - Glowing Translucent UI Selection Ring beneath hero feet (Z = 0.015m)
"""

from __future__ import annotations
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

from stage1_scene_terrain import link_to_collection

FONT_CANDIDATES = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',
    '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',
]


def _pick_vn_font() -> bpy.types.VectorFont | None:
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            return bpy.data.fonts.load(p)
    return None


def _add_wood_post(
    name: str,
    p0: Vector,
    p1: Vector,
    r0: float,
    r1: float,
    sides: int,
    mat: bpy.types.Material,
    col: bpy.types.Collection,
    seed: int = 0,
) -> bpy.types.Object:
    """Create a hand-hewn tapered wooden post/rail between p0 and p1."""
    rng = random.Random(seed)
    vec = p1 - p0
    length = vec.length
    bm = bmesh.new()
    segs = 6
    rings = []
    for s in range(segs + 1):
        t = s / segs
        r = r0 + (r1 - r0) * t
        z = t * length
        ring = []
        for i in range(sides):
            a = (i / sides) * math.tau
            jitter = rng.uniform(0.91, 1.09)
            ring.append(bm.verts.new((math.cos(a) * r * jitter, math.sin(a) * r * jitter, z)))
        rings.append(ring)
    for s in range(segs):
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new([rings[s][i], rings[s][ni], rings[s + 1][ni], rings[s + 1][i]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.verts[0].co.z > length * 0.98 or e.verts[0].co.z < 0.01], offset=0.004, segments=1, affect='EDGES', clamp_overlap=True)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    obj.location = p0
    obj.rotation_euler = vec.to_track_quat('Z', 'Y').to_euler()
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def _add_rope_lashing(
    name: str,
    center: Vector,
    radius: float,
    rot_euler: tuple[float, float, float],
    mat: bpy.types.Material,
    col: bpy.types.Collection,
) -> bpy.types.Object:
    """Create crisscrossed 3D rope wraps around a wooden fence joint."""
    curve = bpy.data.curves.new(name, type='CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = 0.0085
    curve.bevel_resolution = 2
    curve.resolution_u = 8

    for cross in (-1.0, 1.0):
        sp = curve.splines.new('POLY')
        pts = 18
        sp.points.add(pts - 1)
        for i in range(pts):
            t = i / (pts - 1)
            ang = t * math.tau * 2.0
            x = math.cos(ang) * radius
            y = math.sin(ang) * radius
            z = (t - 0.5) * 0.045 + cross * math.sin(ang) * 0.022
            sp.points[i].co = (x, y, z, 1.0)

    obj = bpy.data.objects.new(name, curve)
    obj.location = center
    obj.rotation_euler = rot_euler
    obj.data.materials.append(mat)
    link_to_collection(obj, col)
    return obj


def build_bamboo_grove(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build 6 slender segmented bamboo stalks with nodal ridges + curved leaf clusters in Left corner."""
    rng = random.Random(108)
    stalk_specs = [
        # (x, y, height, radius, lean_x, lean_y)
        (-1.34, -1.24, 1.08, 0.026, -0.10, -0.05),
        (-1.26, -1.35, 0.92, 0.023, -0.04, -0.11),
        (-1.42, -1.12, 0.84, 0.021, -0.14, 0.02),
        (-1.20, -1.16, 0.76, 0.020, 0.04, -0.06),
        (-1.38, -1.33, 0.62, 0.018, -0.12, -0.10),
        (-1.14, -1.30, 0.56, 0.017, 0.05, -0.10),
    ]

    leaf_bm = bmesh.new()

    def add_leaf_cluster(origin: Vector, dir_hint: Vector, count: int) -> None:
        for _ in range(count):
            yaw = math.atan2(dir_hint.y, dir_hint.x) + rng.uniform(-1.3, 1.3)
            pitch = rng.uniform(-0.38, 0.55)
            llen = rng.uniform(0.11, 0.19)
            lwid = rng.uniform(0.016, 0.026)
            d = Vector((math.cos(yaw) * math.cos(pitch), math.sin(yaw) * math.cos(pitch), math.sin(pitch)))
            side = Vector((-math.sin(yaw), math.cos(yaw), 0.0)) * lwid
            up_arc = Vector((0.0, 0.0, 0.024))
            p0 = origin
            p1 = origin + d * (llen * 0.35) + up_arc
            p2 = origin + d * (llen * 0.72) + up_arc * 0.65
            p3 = origin + d * llen - Vector((0.0, 0.0, 0.015))
            v0 = leaf_bm.verts.new(p0)
            v1l = leaf_bm.verts.new(p1 - side)
            v1r = leaf_bm.verts.new(p1 + side)
            v2l = leaf_bm.verts.new(p2 - side * 0.55)
            v2r = leaf_bm.verts.new(p2 + side * 0.55)
            v3 = leaf_bm.verts.new(p3)
            leaf_bm.faces.new([v0, v1r, v2r, v3, v2l, v1l])

    for s_idx, (bx, by, height, rad, lx, ly) in enumerate(stalk_specs):
        bm = bmesh.new()
        nodes = 6
        sides = 10
        rings = []
        z_samples = []
        for n in range(nodes):
            t0 = n / nodes
            t1 = (n + 1) / nodes
            # Node ridge right at the joint (slightly flared ring!)
            if n == 0:
                z_samples.append((t0, 1.08))
            z_samples.append((t0 + 0.02, 1.15))
            z_samples.append((t0 + 0.045, 0.96))
            z_samples.append(((t0 + t1) * 0.5, 0.98))
            z_samples.append((t1 - 0.02, 1.03))
            if n == nodes - 1:
                z_samples.append((1.0, 0.72))

        for t, r_mul in z_samples:
            bend = t * t
            cx = bx + lx * bend
            cy = by + ly * bend
            cz = 0.0 + height * t
            r = rad * (1.0 - 0.25 * t) * r_mul
            ring = []
            for i in range(sides):
                a = (i / sides) * math.tau
                ring.append(bm.verts.new((cx + math.cos(a) * r, cy + math.sin(a) * r, cz)))
            rings.append(ring)

        for k in range(len(rings) - 1):
            for i in range(sides):
                ni = (i + 1) % sides
                bm.faces.new([rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i]])
        bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

        smesh = bpy.data.meshes.new(f'Bamboo_Stalk_{s_idx:02d}')
        bm.to_mesh(smesh)
        bm.free()
        for p in smesh.polygons:
            p.use_smooth = True
        sobj = bpy.data.objects.new(f'Bamboo_Stalk_{s_idx:02d}', smesh)
        sobj.data.materials.append(mats['bamboo'])
        link_to_collection(sobj, col)

        # Spawn natural bamboo leaf clusters on upper 3 nodal joints + tip
        for node_t in (0.52, 0.72, 0.88, 0.99):
            bend = node_t * node_t
            pos = Vector((bx + lx * bend, by + ly * bend, height * node_t))
            hint = Vector((lx - 0.08, ly - 0.05, 0.0))
            add_leaf_cluster(pos, hint, count=rng.randint(4, 7))

    bmesh.ops.recalc_face_normals(leaf_bm, faces=leaf_bm.faces)
    lmesh = bpy.data.meshes.new('Bamboo_Leaves_Combined')
    leaf_bm.to_mesh(lmesh)
    leaf_bm.free()
    lobj = bpy.data.objects.new('Bamboo_Leaves_Combined', lmesh)
    lobj.data.materials.append(mats['bamboo_leaf'])
    link_to_collection(lobj, col)


def build_wooden_fences(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build 2 rustic lashed wooden fences: Front-Left edge & Back-Right edge."""
    fences = [
        # (prefix, list of post (x, y, h, tilt_x, tilt_y))
        (
            'Fence_FrontLeft',
            [
                (-1.05, -1.34, 0.44, -0.02, 0.01),
                (-0.62, -1.35, 0.46, 0.01, -0.02),
                (-0.20, -1.34, 0.41, 0.03, 0.01),
            ],
        ),
        (
            'Fence_BackRight',
            [
                (-0.48, 1.32, 0.46, -0.02, -0.01),
                (-0.02, 1.31, 0.48, 0.01, 0.02),
                (0.44, 1.32, 0.45, 0.02, -0.01),
            ],
        ),
    ]

    for f_idx, (prefix, posts) in enumerate(fences):
        post_pts = []
        for i, (px, py, ph, tx, ty) in enumerate(posts):
            p0 = Vector((px, py, -0.02))
            p1 = Vector((px + tx, py + ty, ph))
            _add_wood_post(f'{prefix}_Post_{i}', p0, p1, 0.034, 0.029, 8, mats['wood_weathered'], col, seed=200 + f_idx * 20 + i)
            post_pts.append((p0, p1))

        # Two horizontal rails across all posts
        for r_idx, z_rail in enumerate((0.16, 0.34)):
            a0 = post_pts[0][0].lerp(post_pts[0][1], z_rail / 0.45)
            a1 = post_pts[-1][0].lerp(post_pts[-1][1], z_rail / 0.45)
            d = (a1 - a0).normalized()
            # Slightly offset rails onto front face of posts
            n_off = Vector((0.0, -0.032, 0.0)) if f_idx == 0 else Vector((0.0, -0.032, 0.0))
            _add_wood_post(
                f'{prefix}_Rail_{r_idx}',
                a0 - d * 0.14 + n_off,
                a1 + d * 0.14 + n_off,
                0.022, 0.020, 7,
                mats['wood_weathered'], col, seed=300 + f_idx * 10 + r_idx,
            )
            # Hemp rope lashing at every post-rail junction
            for p_i, (p0, p1) in enumerate(post_pts):
                joint = p0.lerp(p1, z_rail / 0.45) + n_off * 0.45
                _add_rope_lashing(f'{prefix}_Rope_{r_idx}_{p_i}', joint, 0.044, (0.0, 0.0, 0.3), mats['rope'], col)


def build_tan_thu_signpost(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build front-corner wooden arrow signpost with 3D extruded 'Tân Thủ' Vietnamese text."""
    base = Vector((1.16, -1.16, -0.02))
    top = Vector((1.14, -1.14, 0.46))
    _add_wood_post('Signpost_Stake', base, top, 0.030, 0.026, 8, mats['wood_weathered'], col, seed=401)

    # Arrow-shaped plank pointing toward Front-Right (+X,+Y diagonal so it points right on screen & faces camera!)
    bm = bmesh.new()
    outline = [
        (-0.25, -0.090),
        (0.17, -0.090),
        (0.29, 0.0),      # arrow tip pointing screen-right!
        (0.17, 0.090),
        (-0.25, 0.090),
    ]
    front_v = [bm.verts.new((px, -0.016, pz)) for (px, pz) in outline]
    back_v = [bm.verts.new((px, 0.016, pz)) for (px, pz) in outline]
    bm.faces.new(front_v)
    bm.faces.new(list(reversed(back_v)))
    n = len(outline)
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new([front_v[i], back_v[i], back_v[ni], front_v[ni]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.006, segments=2, affect='EDGES', clamp_overlap=True)

    pmesh = bpy.data.meshes.new('Signpost_ArrowPlank')
    bm.to_mesh(pmesh)
    bm.free()
    for p in pmesh.polygons:
        p.use_smooth = True

    plank = bpy.data.objects.new('Signpost_ArrowPlank', pmesh)
    plank_pos = Vector((1.17, -1.17, 0.31))
    plank_rot = Euler((0.0, math.radians(-5.0), math.radians(45.0)), 'XYZ')
    plank.location = plank_pos
    plank.rotation_euler = plank_rot
    plank.data.materials.append(mats['wood_weathered'])
    link_to_collection(plank, col)

    # 3D Text Object: "Tân Thủ" using Vietnamese TTF font -> converted cleanly to extruded Mesh!
    font_curve = bpy.data.curves.new(name='Sign_Text_TanThu', type='FONT')
    font_curve.body = 'Tân Thủ'
    font_curve.size = 0.098
    font_curve.extrude = 0.004
    font_curve.bevel_depth = 0.0008
    font_curve.align_x = 'CENTER'
    font_curve.align_y = 'CENTER'
    vn_font = _pick_vn_font()
    if vn_font is not None:
        font_curve.font = vn_font

    text_obj = bpy.data.objects.new('Sign_Text_TanThu', font_curve)
    # Place text flush on camera-facing (-Y local) side of the arrow plank
    local_mat = Matrix.Translation(plank_pos) @ plank_rot.to_matrix().to_4x4()
    local_text_tf = Matrix.Translation((-0.025, -0.019, 0.002)) @ Euler((math.radians(90.0), 0.0, 0.0), 'XYZ').to_matrix().to_4x4()
    text_obj.matrix_world = local_mat @ local_text_tf
    link_to_collection(text_obj, col)

    # Convert Font Object to Mesh cleanly
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    text_obj.select_set(True)
    bpy.context.view_layer.objects.active = text_obj
    bpy.ops.object.convert(target='MESH')
    text_mesh_obj = bpy.context.active_object
    text_mesh_obj.data.materials.clear()
    text_mesh_obj.data.materials.append(mats['text_dark'])


def build_lantern_post_and_crate(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build right-corner L-shaped lantern post, glowing ancient square lantern & strapped wooden crate."""
    # 1. L-Shaped Wooden Lantern Post (placed at back-right of Right corner)
    p_base = Vector((1.14, 1.38, -0.02))
    p_top = Vector((1.14, 1.38, 1.12))
    _add_wood_post('Lantern_Post_Main', p_base, p_top, 0.036, 0.032, 8, mats['wood_weathered'], col, seed=501)

    # Stone base collar around post foot
    bm_col = bmesh.new()
    bmesh.ops.create_cone(bm_col, cap_ends=True, cap_tris=False, segments=8, radius1=0.075, radius2=0.055, depth=0.07)
    m_col = bpy.data.meshes.new('Lantern_BaseStone')
    bm_col.to_mesh(m_col)
    bm_col.free()
    o_col = bpy.data.objects.new('Lantern_BaseStone', m_col)
    o_col.location = (1.14, 1.38, 0.03)
    o_col.data.materials.append(mats['flagstone'])
    link_to_collection(o_col, col)

    # Horizontal cantilever arm projecting toward (-Y) so lantern hangs cleanly over the crate!
    arm_a = Vector((1.14, 1.46, 1.04))
    arm_b = Vector((1.14, 0.94, 1.04))
    _add_wood_post('Lantern_Arm_Beam', arm_a, arm_b, 0.028, 0.025, 8, mats['wood_weathered'], col, seed=502)

    # Diagonal wooden knee brace supporting cantilever arm
    _add_wood_post(
        'Lantern_Brace',
        Vector((1.14, 1.37, 0.80)),
        Vector((1.14, 1.16, 1.04)),
        0.020, 0.019, 6,
        mats['wood_weathered'], col, seed=503,
    )

    # Rope loop tying lantern to cantilever beam
    _add_rope_lashing('Lantern_Hook_Rope', Vector((1.14, 1.00, 1.04)), 0.038, (0.0, math.radians(90.0), 0.0), mats['rope'], col)
    _add_wood_post(
        'Lantern_Hang_Cord',
        Vector((1.14, 1.00, 1.02)),
        Vector((1.14, 1.00, 0.89)),
        0.008, 0.008, 6,
        mats['rope'], col, seed=504,
    )

    # 2. Ancient Square Wooden-Framed Paper Lantern centered at (1.14, 1.00, 0.76)
    lc = Vector((1.14, 1.00, 0.76))
    # Glowing paper core
    bm_p = bmesh.new()
    bmesh.ops.create_cube(bm_p, size=1.0)
    for v in bm_p.verts:
        v.co.x *= 0.13
        v.co.y *= 0.13
        v.co.z *= 0.15
    m_p = bpy.data.meshes.new('Lantern_Paper_Core')
    bm_p.to_mesh(m_p)
    bm_p.free()
    o_p = bpy.data.objects.new('Lantern_Paper_Core', m_p)
    o_p.location = lc
    o_p.data.materials.append(mats['lantern_paper'])
    link_to_collection(o_p, col)

    # Dark wood cage: 4 corner posts + bottom tray + sloped pyramidal pagoda roof
    bm_f = bmesh.new()
    for sx in (-0.072, 0.072):
        for sy in (-0.072, 0.072):
            m = bmesh.ops.create_cube(bm_f, size=1.0)
            for v in m['verts']:
                v.co.x = v.co.x * 0.016 + sx
                v.co.y = v.co.y * 0.016 + sy
                v.co.z = v.co.z * 0.175
    # Bottom tray
    m = bmesh.ops.create_cube(bm_f, size=1.0)
    for v in m['verts']:
        v.co.x *= 0.165
        v.co.y *= 0.165
        v.co.z = v.co.z * 0.022 - 0.088
    # Sloped pyramidal pagoda cap
    roof_bot = [
        bm_f.verts.new((-0.108, -0.108, 0.082)),
        bm_f.verts.new((0.108, -0.108, 0.082)),
        bm_f.verts.new((0.108, 0.108, 0.082)),
        bm_f.verts.new((-0.108, 0.108, 0.082)),
    ]
    roof_top = [
        bm_f.verts.new((-0.036, -0.036, 0.145)),
        bm_f.verts.new((0.036, -0.036, 0.145)),
        bm_f.verts.new((0.036, 0.036, 0.145)),
        bm_f.verts.new((-0.036, 0.036, 0.145)),
    ]
    bm_f.faces.new(roof_top)
    bm_f.faces.new(list(reversed(roof_bot)))
    for i in range(4):
        ni = (i + 1) % 4
        bm_f.faces.new([roof_bot[i], roof_bot[ni], roof_top[ni], roof_top[i]])
    bmesh.ops.recalc_face_normals(bm_f, faces=bm_f.faces)

    m_f = bpy.data.meshes.new('Lantern_Wood_Frame')
    bm_f.to_mesh(m_f)
    bm_f.free()
    o_f = bpy.data.objects.new('Lantern_Wood_Frame', m_f)
    o_f.location = lc
    o_f.data.materials.append(mats['wood_dark'])
    link_to_collection(o_f, col)

    # 3. Square Wooden Crate with dark iron-wood corner trim straps right beneath lantern
    cc = Vector((1.12, 0.96, 0.165))
    bm_c = bmesh.new()
    bmesh.ops.create_cube(bm_c, size=0.31)
    bmesh.ops.bevel(bm_c, geom=list(bm_c.edges), offset=0.008, segments=2, affect='EDGES', clamp_overlap=True)
    m_c = bpy.data.meshes.new('Wooden_Crate_Body')
    bm_c.to_mesh(m_c)
    bm_c.free()
    o_c = bpy.data.objects.new('Wooden_Crate_Body', m_c)
    o_c.location = cc
    o_c.rotation_euler = (0.0, 0.0, math.radians(6.0))
    o_c.data.materials.append(mats['wood_weathered'])
    link_to_collection(o_c, col)

    # Crate reinforcement bands (2 horizontal straps + 4 vertical corner ribs)
    bm_b = bmesh.new()
    for bz in (-0.115, 0.115):
        m = bmesh.ops.create_cube(bm_b, size=1.0)
        for v in m['verts']:
            v.co.x *= 0.334
            v.co.y *= 0.334
            v.co.z = v.co.z * 0.036 + bz
    for sx in (-0.152, 0.152):
        for sy in (-0.152, 0.152):
            m = bmesh.ops.create_cube(bm_b, size=1.0)
            for v in m['verts']:
                v.co.x = v.co.x * 0.036 + sx
                v.co.y = v.co.y * 0.036 + sy
                v.co.z *= 0.330
    bmesh.ops.recalc_face_normals(bm_b, faces=bm_b.faces)
    m_b = bpy.data.meshes.new('Wooden_Crate_Straps')
    bm_b.to_mesh(m_b)
    bm_b.free()
    o_b = bpy.data.objects.new('Wooden_Crate_Straps', m_b)
    o_b.location = cc
    o_b.rotation_euler = o_c.rotation_euler
    o_b.data.materials.append(mats['wood_dark'])
    link_to_collection(o_b, col)


def build_ui_selection_ring(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build glowing translucent RPG character selection ring at Z = 0.018m under hero feet."""
    z = 0.018

    def add_arc_ring(bm: bmesh.types.BMesh, r_in: float, r_out: float, a0: float, a1: float, segs: int) -> None:
        v_in = []
        v_out = []
        for i in range(segs + 1):
            a = a0 + (a1 - a0) * (i / segs)
            v_in.append(bm.verts.new((math.cos(a) * r_in, math.sin(a) * r_in, z)))
            v_out.append(bm.verts.new((math.cos(a) * r_out, math.sin(a) * r_out, z)))
        for i in range(segs):
            bm.faces.new([v_in[i], v_out[i], v_out[i + 1], v_in[i + 1]])

    # Bright main outer ring + 4 cardinal ticks
    bm_main = bmesh.new()
    add_arc_ring(bm_main, 0.605, 0.640, 0.0, math.tau, 64)
    # 4 cardinal tick marks extending inward & outward along X and Y axes
    for k in range(4):
        a = k * (math.pi * 0.5)
        dx, dy = math.cos(a), math.sin(a)
        px, py = -dy * 0.014, dx * 0.014
        r0, r1 = 0.545, 0.720
        v0 = bm_main.verts.new((dx * r0 - px, dy * r0 - py, z + 0.001))
        v1 = bm_main.verts.new((dx * r0 + px, dy * r0 + py, z + 0.001))
        v2 = bm_main.verts.new((dx * r1 + px, dy * r1 + py, z + 0.001))
        v3 = bm_main.verts.new((dx * r1 - px, dy * r1 - py, z + 0.001))
        bm_main.faces.new([v0, v1, v2, v3])
    bmesh.ops.recalc_face_normals(bm_main, faces=bm_main.faces)

    m_main = bpy.data.meshes.new('UI_SelectionRing_Outer')
    bm_main.to_mesh(m_main)
    bm_main.free()
    o_main = bpy.data.objects.new('UI_SelectionRing_Outer', m_main)
    o_main.data.materials.append(mats['ui_ring_bright'])
    o_main.visible_shadow = False
    link_to_collection(o_main, col)

    # Inner dashed ring (20 segments) + soft inner halo ring
    bm_dash = bmesh.new()
    dashes = 20
    for i in range(dashes):
        a0 = (i / dashes) * math.tau
        a1 = a0 + (math.tau / dashes) * 0.58
        add_arc_ring(bm_dash, 0.525, 0.550, a0, a1, 4)
    add_arc_ring(bm_dash, 0.440, 0.610, 0.0, math.tau, 48)
    bmesh.ops.recalc_face_normals(bm_dash, faces=bm_dash.faces)

    m_dash = bpy.data.meshes.new('UI_SelectionRing_InnerDashed')
    bm_dash.to_mesh(m_dash)
    bm_dash.free()
    o_dash = bpy.data.objects.new('UI_SelectionRing_InnerDashed', m_dash)
    o_dash.data.materials.append(mats['ui_ring_soft'])
    o_dash.visible_shadow = False
    link_to_collection(o_dash, col)


def build_all_props_and_ui(cols: dict[str, bpy.types.Collection], mats: dict[str, bpy.types.Material]) -> None:
    """Populate 03_Environment_Props and 05_UI_SelectionRing."""
    env_col = cols['03_Environment_Props']
    ui_col = cols['05_UI_SelectionRing']
    build_bamboo_grove(env_col, mats)
    build_wooden_fences(env_col, mats)
    build_tan_thu_signpost(env_col, mats)
    build_lantern_post_and_crate(env_col, mats)
    build_ui_selection_ring(ui_col, mats)
