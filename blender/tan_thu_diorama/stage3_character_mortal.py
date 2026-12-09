"""Stage 3: Stylized Wuxia Mortal Cultivator ("Tân Thủ" — 04_Character_Mortal).

Height: ~1.75m, Stylized Semi-Realistic adult proportions.
Local orientation: +X = forward, -Y = right (screen-left), +Y = left (screen-right), +Z = up.
Root rotated gently (+8° Z) for iconic 3/4 front-right Isometric heroic stance.
"""

from __future__ import annotations
import math
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

from stage1_scene_terrain import link_to_collection


def _smooth(mesh: bpy.types.Mesh) -> None:
    for p in mesh.polygons:
        p.use_smooth = True


def _add_subsurf(obj: bpy.types.Object, levels: int = 2) -> None:
    mod = obj.modifiers.new('Subsurf', type='SUBSURF')
    mod.levels = levels
    mod.render_levels = levels


def _attach(obj: bpy.types.Object, root: bpy.types.Object, col: bpy.types.Collection, mat: bpy.types.Material | None = None) -> bpy.types.Object:
    if mat is not None:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    obj.parent = root
    link_to_collection(obj, col)
    return obj


def _make_loft(
    name: str,
    rings_spec: list[tuple[Vector, float, float, float]],
    sides: int,
    root: bpy.types.Object,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
    cap_bottom: bool = True,
    cap_top: bool = True,
    subsurf: int = 2,
    fold_amp: float = 0.0,
    fold_freq: int = 5,
    ragged_bottom: bool = False,
) -> bpy.types.Object:
    """Create an organic lofted mesh from (center, rx, ry, yaw) cross-section rings."""
    bm = bmesh.new()
    rings = []
    n_r = len(rings_spec)
    for r_i, (center, rx, ry, yaw) in enumerate(rings_spec):
        cy, sy = math.cos(yaw), math.sin(yaw)
        ring = []
        for i in range(sides):
            a = (i / sides) * math.tau
            fold = 1.0 + fold_amp * math.sin(a * fold_freq + r_i * 0.7)
            lx = math.cos(a) * rx * fold
            ly = math.sin(a) * ry * fold
            wx = center.x + lx * cy - ly * sy
            wy = center.y + lx * sy + ly * cy
            wz = center.z
            if ragged_bottom and r_i == 0:
                wz += 0.022 * math.sin(a * 7.0 + 0.6) + 0.014 * math.cos(a * 11.0)
            ring.append(bm.verts.new((wx, wy, wz)))
        rings.append(ring)

    for k in range(n_r - 1):
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new([rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i]])

    if cap_bottom:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    _smooth(mesh)

    obj = bpy.data.objects.new(name, mesh)
    if subsurf > 0:
        _add_subsurf(obj, subsurf)
    return _attach(obj, root, col, mat)


def _make_limb_tube(
    name: str,
    pts: list[tuple[Vector, float]],
    sides: int,
    root: bpy.types.Object,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
    subsurf: int = 2,
) -> bpy.types.Object:
    """Create a smoothly tapered organic limb / sleeve / strap along a 3D polyline."""
    bm = bmesh.new()
    rings = []
    n = len(pts)
    for k, (p, rad) in enumerate(pts):
        if k == 0:
            tangent = (pts[1][0] - p).normalized()
        elif k == n - 1:
            tangent = (p - pts[k - 1][0]).normalized()
        else:
            tangent = (pts[k + 1][0] - pts[k - 1][0]).normalized()
        ref = Vector((0.0, 0.0, 1.0)) if abs(tangent.z) < 0.92 else Vector((1.0, 0.0, 0.0))
        u = tangent.cross(ref).normalized()
        v = tangent.cross(u).normalized()
        ring = []
        for i in range(sides):
            a = (i / sides) * math.tau
            co = p + (u * math.cos(a) + v * math.sin(a)) * rad
            ring.append(bm.verts.new(co))
        rings.append(ring)

    for k in range(n - 1):
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new([rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i]])
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    _smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    if subsurf > 0:
        _add_subsurf(obj, subsurf)
    return _attach(obj, root, col, mat)


def _make_curve_strand(
    name: str,
    pts: list[tuple[float, float, float, float]],  # (x, y, z, radius_factor)
    bevel: float,
    root: bpy.types.Object,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
    flat_ribbon: bool = False,
) -> bpy.types.Object:
    """Create a smooth tapered 3D NURBS hair lock, ribbon, or rope strand."""
    c = bpy.data.curves.new(name, type='CURVE')
    c.dimensions = '3D'
    c.bevel_depth = bevel
    c.bevel_resolution = 3
    c.resolution_u = 10
    c.use_fill_caps = True
    if flat_ribbon:
        c.extrude = bevel * 1.4
        c.bevel_depth = bevel * 0.25

    sp = c.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for i, (x, y, z, r) in enumerate(pts):
        sp.points[i].co = (x, y, z, 1.0)
        sp.points[i].radius = r
    sp.use_endpoint_u = True

    obj = bpy.data.objects.new(name, c)
    return _attach(obj, root, col, mat)


def _make_ellipsoid(
    name: str,
    loc: tuple[float, float, float],
    scale: tuple[float, float, float],
    rot_deg: tuple[float, float, float],
    root: bpy.types.Object,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
    subdiv: int = 2,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    _smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    return _attach(obj, root, col, mat)


def _make_patch(
    name: str,
    loc: tuple[float, float, float],
    size: tuple[float, float, float],
    rot_deg: tuple[float, float, float],
    root: bpy.types.Object,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
) -> bpy.types.Object:
    """Create a stitched rectangular cloth patch slightly raised on the tunic or knee."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.0025, segments=2, affect='EDGES', clamp_overlap=True)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    _smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    return _attach(obj, root, col, mat)


def _build_head_and_hair(root: bpy.types.Object, col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Sculpt stylized East Asian young cultivator head, calm expression, topknot, wooden hairpin & ribbons."""
    # Neck
    _make_loft(
        'Char_Neck',
        [
            (Vector((0.00, 0.0, 1.38)), 0.068, 0.072, 0.0),
            (Vector((0.01, 0.0, 1.44)), 0.056, 0.056, 0.0),
            (Vector((0.015, 0.0, 1.49)), 0.058, 0.056, 0.0),
        ],
        12, root, col, mats['skin'], subsurf=2,
    )

    # Sculpted Head (chin -> defined jaw -> cheekbones -> brow -> cranium, turned cleanly 3/4 toward Isometric camera!)
    head_rot = math.radians(-10.0)
    hc = Vector((0.025, 0.0, 1.595))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        # Heroic stylized RPG head proportion (~1:6.3 ratio so face reads clearly in Isometric!)
        sx = 0.118
        sy = 0.104
        sz = 0.132
        # Taper jawline & sculpted masculine chin below z = -0.15
        if z < -0.15:
            t = min(1.0, (-z - 0.15) / 0.85)
            sy *= 1.0 - 0.38 * t
            sx *= 1.0 - 0.14 * t
            if x > 0.25 and z < -0.45:
                x += 0.08 * (1.0 - abs(y))
        if x > 0.35 and -0.25 < z < 0.15:
            sy *= 1.04
        if x > 0.45 and 0.18 < z < 0.35:
            x += 0.045
        if x > 0.55 and 0.02 < z < 0.18 and 0.18 < abs(y) < 0.58:
            x -= 0.055
        v.co = Vector((x * sx, y * sy, z * sz))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hmesh = bpy.data.meshes.new('Char_Head_Sculpt')
    bm.to_mesh(hmesh)
    bm.free()
    _smooth(hmesh)
    head_obj = bpy.data.objects.new('Char_Head_Sculpt', hmesh)
    head_obj.location = hc
    head_obj.rotation_euler = (0.0, math.radians(3.0), head_rot)
    _add_subsurf(head_obj, 2)
    _attach(head_obj, root, col, mats['skin'])

    # Helper to place facial features in head-local coords (scaled smoothly with 1.2x head!)
    hmat = Matrix.Translation(hc) @ Euler((0.0, math.radians(3.0), head_rot), 'XYZ').to_matrix().to_4x4() @ Matrix.Scale(1.18, 4)

    def hpt(x: float, y: float, z: float) -> tuple[float, float, float]:
        p = hmat @ Vector((x, y, z))
        return (p.x, p.y, p.z)

    # Sculpted Nose Bridge & Tip
    _make_limb_tube(
        'Char_Nose',
        [
            (Vector(hpt(0.088, 0.0, 0.016)), 0.0085),
            (Vector(hpt(0.106, 0.0, -0.014)), 0.0115),
            (Vector(hpt(0.095, 0.0, -0.022)), 0.010),
        ],
        8, root, col, mats['skin'], subsurf=2,
    )
    # Ears
    for sgn, ename in ((-1.0, 'R'), (1.0, 'L')):
        _make_ellipsoid(
            f'Char_Ear_{ename}',
            hpt(-0.008, sgn * 0.088, -0.006),
            (0.017, 0.011, 0.029),
            (0.0, 8.0, sgn * 12.0),
            root, col, mats['skin'], subdiv=2,
        )

    # Calm Expressive Stylized Eyes (almond sclera + dark iris + bold angled martial eyebrows) + Calm Mouth
    for sgn, ename in ((-1.0, 'R'), (1.0, 'L')):
        _make_ellipsoid(
            f'Char_EyeWhite_{ename}',
            hpt(0.084, sgn * 0.032, 0.008),
            (0.013, 0.019, 0.010),
            (0.0, 0.0, sgn * -16.0),
            root, col, mats['eye_white'], subdiv=2,
        )
        _make_ellipsoid(
            f'Char_EyeIris_{ename}',
            hpt(0.092, sgn * 0.031, 0.008),
            (0.0085, 0.0105, 0.0092),
            (0.0, 0.0, sgn * -16.0),
            root, col, mats['eye_iris'], subdiv=2,
        )
        # Sculpted heroic angled dark eyebrow
        _make_curve_strand(
            f'Char_Brow_{ename}',
            [
                (*hpt(0.094, sgn * 0.013, 0.024), 0.78),
                (*hpt(0.090, sgn * 0.034, 0.031), 1.0),
                (*hpt(0.074, sgn * 0.055, 0.028), 0.55),
            ],
            0.0065, root, col, mats['hair'],
        )
    # Calm neutral lips
    _make_curve_strand(
        'Char_Lips',
        [
            (*hpt(0.085, -0.021, -0.047), 0.55),
            (*hpt(0.095, 0.0, -0.046), 1.0),
            (*hpt(0.085, 0.021, -0.047), 0.55),
        ],
        0.0066, root, col, mats['lips'],
    )

    # --- LUSH FULL HAIR CROWN + BACK VOLUME + SWEEPING BANGS + TOPKNOT + HAIRPIN + RIBBONS ---
    # Primary sculpted hair dome properly sized (0.132, 0.118, 0.130) to cleanly envelop the 1.18x skull!
    _make_ellipsoid(
        'Char_Hair_Cap',
        hpt(-0.018, 0.0, 0.026),
        (0.134, 0.120, 0.128),
        (0.0, -8.0, -10.0),
        root, col, mats['hair'], subdiv=3,
    )
    # Full rear-crown & occipital hair mass so back & temples look lush from every 360° angle!
    _make_ellipsoid(
        'Char_Hair_BackVolume',
        hpt(-0.036, 0.0, -0.014),
        (0.122, 0.116, 0.118),
        (0.0, -12.0, -10.0),
        root, col, mats['hair'], subdiv=3,
    )

    # 15 lush sweeping dark hair locks (center-parted windswept bangs + side locks + nape cascade)
    hair_strands = [
        # Windswept forehead bangs framing the brows heroically
        [(0.02, 0.00, 0.108, 1.1), (0.088, -0.014, 0.076, 0.90), (0.104, -0.042, 0.036, 0.50), (0.096, -0.062, 0.000, 0.14)],
        [(0.02, 0.01, 0.106, 1.1), (0.092, 0.022, 0.074, 0.88), (0.100, 0.050, 0.034, 0.48), (0.086, 0.068, -0.005, 0.14)],
        [(0.03, -0.03, 0.100, 1.0), (0.096, -0.052, 0.062, 0.82), (0.092, -0.074, 0.018, 0.42), (0.076, -0.086, -0.025, 0.14)],
        [(0.03, 0.035, 0.098, 1.0), (0.094, 0.058, 0.058, 0.80), (0.084, 0.078, 0.014, 0.40), (0.066, 0.086, -0.028, 0.14)],
        [(0.05, 0.00, 0.092, 0.85), (0.098, -0.008, 0.062, 0.65), (0.100, 0.005, 0.034, 0.22)],
        # Temple side locks framing cheeks/jaw
        [(0.00, -0.078, 0.068, 1.05), (0.030, -0.096, 0.012, 0.90), (0.022, -0.100, -0.052, 0.58), (0.005, -0.094, -0.110, 0.16)],
        [(0.00, 0.078, 0.068, 1.05), (0.028, 0.094, 0.010, 0.90), (0.020, 0.096, -0.048, 0.54), (0.004, 0.090, -0.102, 0.15)],
        # Lush back nape locks cascading behind neck/shoulders
        [(-0.04, -0.078, 0.05, 1.15), (-0.088, -0.095, -0.02, 1.0), (-0.112, -0.106, -0.108, 0.58), (-0.122, -0.116, -0.168, 0.16)],
        [(-0.06, -0.045, 0.04, 1.20), (-0.108, -0.064, -0.03, 1.05), (-0.128, -0.080, -0.118, 0.62), (-0.136, -0.090, -0.178, 0.16)],
        [(-0.07, 0.0, 0.035, 1.25), (-0.118, -0.01, -0.04, 1.05), (-0.132, -0.018, -0.128, 0.60), (-0.134, -0.022, -0.184, 0.16)],
        [(-0.06, 0.045, 0.04, 1.20), (-0.105, 0.060, -0.03, 1.0), (-0.122, 0.072, -0.114, 0.56), (-0.126, 0.078, -0.172, 0.15)],
        [(-0.04, 0.078, 0.05, 1.15), (-0.085, 0.090, -0.02, 0.95), (-0.102, 0.098, -0.098, 0.52), (-0.108, 0.102, -0.154, 0.15)],
    ]
    for idx, strand in enumerate(hair_strands):
        world_pts = [(*hpt(x, y, z), r) for (x, y, z, r) in strand]
        _make_curve_strand(f'Char_Hair_Lock_{idx:02d}', world_pts, 0.024, root, col, mats['hair'])

    # Topknot Bun (Búi Củ Tỏi) anchored solidly onto hair crown + Cloth Tie + Diagonal Wooden Hairpin!
    bun_pos = hpt(-0.030, -0.004, 0.140)
    _make_ellipsoid('Char_Topknot_Bun', bun_pos, (0.056, 0.054, 0.050), (0.0, -14.0, -10.0), root, col, mats['hair'], subdiv=3)
    # Cloth tie around base of topknot
    _make_ellipsoid('Char_Topknot_Tie', hpt(-0.026, -0.004, 0.114), (0.054, 0.052, 0.016), (0.0, -12.0, -10.0), root, col, mats['ivory_cloth'], subdiv=2)
    # Wooden hairpin skewering diagonally through bun
    _make_limb_tube(
        'Char_Wood_Hairpin',
        [
            (Vector(hpt(-0.024, -0.108, 0.114)), 0.0068),
            (Vector(hpt(-0.034, 0.098, 0.166)), 0.0038),
        ],
        8, root, col, mats['wood_weathered'], subsurf=1,
    )
    # 2 Fluttering Cloth Hair Ribbons trailing smoothly out of the topknot tie toward screen-left (-Y)!
    ribbon_1 = [
        (*hpt(-0.026, -0.038, 0.114), 1.0),
        (*hpt(-0.058, -0.098, 0.098), 0.95),
        (*hpt(-0.092, -0.158, 0.072), 0.80),
        (*hpt(-0.110, -0.212, 0.058), 0.55),
    ]
    ribbon_2 = [
        (*hpt(-0.032, -0.036, 0.108), 1.0),
        (*hpt(-0.068, -0.088, 0.072), 0.90),
        (*hpt(-0.098, -0.145, 0.034), 0.72),
        (*hpt(-0.118, -0.192, 0.014), 0.45),
    ]
    _make_curve_strand('Char_HairRibbon_01', ribbon_1, 0.012, root, col, mats['ivory_cloth'], flat_ribbon=True)
    _make_curve_strand('Char_HairRibbon_02', ribbon_2, 0.010, root, col, mats['ivory_cloth'], flat_ribbon=True)


def _build_hand(
    name: str,
    wrist: Vector,
    forward: Vector,
    up_hint: Vector,
    grip_closed: bool,
    root: bpy.types.Object,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
) -> None:
    """Create a clean stylized sculpted hand (palm + 4 curled fingers + opposing thumb)."""
    f = forward.normalized()
    r = f.cross(up_hint).normalized()
    u = r.cross(f).normalized()
    palm_c = wrist + f * 0.038
    rot_m = Matrix((f, r, u)).transposed().to_euler()
    rot_deg = tuple(math.degrees(a) for a in rot_m)

    _make_ellipsoid(f'{name}_Palm', (palm_c.x, palm_c.y, palm_c.z), (0.042, 0.036, 0.021), rot_deg, root, col, mat, subdiv=2)
    # 4 curled gripping fingers
    for fi in range(4):
        side_off = (fi - 1.5) * 0.016
        base = palm_c + f * 0.034 + r * side_off
        curl = -u * (0.032 if grip_closed else 0.016) + f * (0.016 if grip_closed else 0.032)
        mid = base + f * 0.020 - u * 0.008
        tip = base + curl
        _make_limb_tube(f'{name}_Finger_{fi}', [(base, 0.0085), (mid, 0.0075), (tip, 0.0060)], 6, root, col, mat, subsurf=1)
    # Opposing thumb
    t_base = palm_c + r * -0.028 + f * 0.008 - u * 0.006
    t_tip = palm_c + r * -0.014 + f * 0.044 - u * 0.024
    _make_limb_tube(f'{name}_Thumb', [(t_base, 0.010), (t_tip, 0.0075)], 6, root, col, mat, subsurf=1)


def _build_torso_and_arms(root: bpy.types.Object, col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build layered Bố Y cross-collar robe, patches, rolled sleeves, wrist wraps, braided rope belt & posed arms."""
    # 1. Ivory Inner Collar V-Neck visible at upper chest
    _make_loft(
        'Char_Inner_Tunic',
        [
            (Vector((0.00, 0.0, 1.15)), 0.115, 0.165, 0.0),
            (Vector((0.015, 0.0, 1.32)), 0.128, 0.185, 0.0),
            (Vector((0.008, 0.0, 1.40)), 0.095, 0.125, 0.0),
        ],
        16, root, col, mats['ivory_cloth'], subsurf=2,
    )

    # 2. Outer Faded Indigo Bố Y Robe (broad shoulders -> cinched waist -> ragged flared lower tunic!)
    _make_loft(
        'Char_Indigo_Robe',
        [
            (Vector((0.00, 0.0, 0.59)), 0.165, 0.215, 0.0),   # ragged frayed bottom hem
            (Vector((0.00, 0.0, 0.74)), 0.150, 0.195, 0.0),
            (Vector((0.00, 0.0, 0.90)), 0.122, 0.162, 0.0),   # cinched at rope belt
            (Vector((0.005, 0.0, 1.06)), 0.130, 0.180, 0.0),
            (Vector((0.012, 0.0, 1.24)), 0.145, 0.215, 0.0),  # broad heroic chest
            (Vector((0.005, 0.0, 1.38)), 0.128, 0.225, 0.0),  # shoulders
            (Vector((-0.005, 0.0, 1.41)), 0.088, 0.132, 0.0), # collar base
        ],
        20, root, col, mats['indigo_robe'], cap_bottom=False, subsurf=2, fold_amp=0.045, fold_freq=6, ragged_bottom=True,
    )

    # Cross-collar indigo lapel trims sweeping across chest in V-shape
    _make_curve_strand(
        'Char_Collar_Lapel_R',
        [(0.032, -0.092, 1.40, 1.0), (0.118, -0.055, 1.28, 1.1), (0.142, 0.025, 1.12, 1.1), (0.125, 0.088, 0.94, 0.9)],
        0.017, root, col, mats['indigo_robe'], flat_ribbon=True,
    )
    _make_curve_strand(
        'Char_Collar_Lapel_L',
        [(0.032, 0.092, 1.40, 1.0), (0.122, 0.048, 1.27, 1.0), (0.138, -0.015, 1.14, 0.95)],
        0.015, root, col, mats['ivory_cloth'], flat_ribbon=True,
    )

    # 3. Earthy-Brown Overlapping Diagonal Front Apron & Lower Hanging Tabard (iconic in image.png!)
    bm_ap = bmesh.new()
    # Sculpted curved apron slab hugging left chest & hanging down center-front below belt
    rows_z = [0.58, 0.72, 0.88, 1.04, 1.20, 1.36]
    # (y_min, y_max, x_front_radius) at each height
    spans = [
        (-0.075, 0.115, 0.162),
        (-0.068, 0.125, 0.148),
        (-0.055, 0.132, 0.125),
        (-0.015, 0.165, 0.134),
        (0.025, 0.185, 0.144),
        (0.065, 0.172, 0.124),
    ]
    cols_u = 8
    grid_f = []
    grid_b = []
    for rz_i, (z, (y0, y1, xr)) in enumerate(zip(rows_z, spans)):
        rf = []
        rb = []
        for ci in range(cols_u + 1):
            u = ci / cols_u
            y = y0 + (y1 - y0) * u
            # Follow curved chest/waist contour cleanly
            ang = max(-1.1, min(1.1, y / 0.21))
            x = math.cos(ang) * xr + 0.012
            zz = z
            if rz_i == 0:
                zz += 0.024 * math.sin(u * math.pi * 5.0) - 0.012 * (1.0 - abs(u - 0.5) * 2.0)
            rf.append(bm_ap.verts.new((x + 0.008, y, zz)))
            rb.append(bm_ap.verts.new((x - 0.005, y, zz)))
        grid_f.append(rf)
        grid_b.append(rb)
    for r in range(len(rows_z) - 1):
        for c in range(cols_u):
            bm_ap.faces.new([grid_f[r][c], grid_f[r][c + 1], grid_f[r + 1][c + 1], grid_f[r + 1][c]])
            bm_ap.faces.new([grid_b[r][c + 1], grid_b[r][c], grid_b[r + 1][c], grid_b[r + 1][c + 1]])
    for c in range(cols_u):
        bm_ap.faces.new([grid_b[0][c], grid_b[0][c + 1], grid_f[0][c + 1], grid_f[0][c]])
        bm_ap.faces.new([grid_f[-1][c], grid_f[-1][c + 1], grid_b[-1][c + 1], grid_b[-1][c]])
    for r in range(len(rows_z) - 1):
        bm_ap.faces.new([grid_b[r][0], grid_f[r][0], grid_f[r + 1][0], grid_b[r + 1][0]])
        bm_ap.faces.new([grid_f[r][-1], grid_b[r][-1], grid_b[r + 1][-1], grid_f[r + 1][-1]])
    bmesh.ops.recalc_face_normals(bm_ap, faces=bm_ap.faces)
    m_ap = bpy.data.meshes.new('Char_Brown_ApronPanel')
    bm_ap.to_mesh(m_ap)
    bm_ap.free()
    _smooth(m_ap)
    o_ap = bpy.data.objects.new('Char_Brown_ApronPanel', m_ap)
    _add_subsurf(o_ap, 1)
    _attach(o_ap, root, col, mats['brown_apron'])

    # Stitched Rectangular Fabric Patches (Right Shoulder + Left Chest + Right Hem)
    _make_patch('Char_Patch_RightShoulder', (0.04, -0.235, 1.31), (0.068, 0.018, 0.065), (8.0, 22.0, -14.0), root, col, mats['patch_tan'])
    _make_patch('Char_Patch_LeftChest', (0.142, 0.088, 1.09), (0.016, 0.064, 0.072), (0.0, -6.0, 26.0), root, col, mats['patch_tan'])

    # 4. Twisted Braided Hemp Rope Belt (2 double-helix coils around waist + central knot + hanging ends!)
    c_belt = bpy.data.curves.new('Char_Rope_Belt', type='CURVE')
    c_belt.dimensions = '3D'
    c_belt.bevel_depth = 0.0135
    c_belt.bevel_resolution = 3
    c_belt.resolution_u = 10
    for coil in range(2):
        sp = c_belt.splines.new('POLY')
        pts_n = 44
        sp.points.add(pts_n - 1)
        z_base = 0.905 + coil * 0.030
        for i in range(pts_n):
            a = (i / (pts_n - 1)) * math.tau
            twist = 0.008 * math.sin(a * 12.0 + coil * math.pi)
            rx = 0.142 + twist
            ry = 0.180 + twist
            z = z_base + 0.009 * math.cos(a * 12.0 + coil * math.pi) - 0.012 * math.cos(a)
            sp.points[i].co = (math.cos(a) * rx, math.sin(a) * ry, z, 1.0)
    o_belt = bpy.data.objects.new('Char_Rope_Belt', c_belt)
    _attach(o_belt, root, col, mats['rope'])

    # Central rope knot & 2 dangling knotted rope ends at front-left waist
    _make_ellipsoid('Char_Belt_Knot', (0.155, 0.055, 0.915), (0.025, 0.028, 0.024), (0.0, 0.0, 15.0), root, col, mats['rope'], subdiv=2)
    _make_curve_strand(
        'Char_Belt_Tail_1',
        [(0.155, 0.052, 0.905, 1.0), (0.172, 0.065, 0.81, 0.92), (0.180, 0.072, 0.72, 0.85)],
        0.011, root, col, mats['rope'],
    )
    _make_curve_strand(
        'Char_Belt_Tail_2',
        [(0.155, 0.042, 0.902, 1.0), (0.168, 0.030, 0.82, 0.90), (0.175, 0.020, 0.75, 0.82)],
        0.010, root, col, mats['rope'],
    )

    # 5. RIGHT ARM (-Y, Screen-Left): Raised across chest, gripping right backpack strap!
    r_sh = Vector((0.00, -0.215, 1.36))
    r_mid_u = Vector((0.05, -0.295, 1.24))
    r_el = Vector((0.10, -0.325, 1.12))
    r_fore = Vector((0.165, -0.240, 1.19))
    r_wr = Vector((0.180, -0.160, 1.245))

    # Short tapered indigo outer sleeve on upper arm (clean lean martial shoulder!)
    _make_limb_tube(
        'Char_Sleeve_Outer_R',
        [(r_sh, 0.068), (r_mid_u, 0.075), (r_mid_u + Vector((0.02, -0.02, -0.04)), 0.082)],
        14, root, col, mats['indigo_robe'], subsurf=2,
    )
    # Rolled ivory inner sleeve around elbow
    _make_limb_tube(
        'Char_Sleeve_Ivory_R',
        [(r_mid_u, 0.058), (r_el, 0.066), (r_el.lerp(r_fore, 0.65), 0.060)],
        12, root, col, mats['ivory_cloth'], subsurf=2,
    )
    # Forearm core + spiral cloth wrist bandages
    _make_limb_tube(
        'Char_Forearm_R',
        [(r_el, 0.046), (r_fore, 0.044), (r_wr, 0.036)],
        10, root, col, mats['skin'], subsurf=2,
    )
    for w_i in range(5):
        t = 0.25 + w_i * 0.155
        p_a = r_el.lerp(r_wr, t)
        p_b = r_el.lerp(r_wr, t + 0.11)
        _make_limb_tube(f'Char_WristWrap_R_{w_i}', [(p_a, 0.046 - w_i * 0.0015), (p_b, 0.044 - w_i * 0.0015)], 10, root, col, mats['legwrap'], subsurf=1)
    # Sculpted Right Hand gripping backpack strap!
    _build_hand('Char_Hand_R', r_wr, Vector((0.15, 0.95, 0.45)), Vector((0.0, 0.0, 1.0)), True, root, col, mats['skin'])

    # 6. LEFT ARM (+Y, Screen-Right): Reaching down-left to grip the sword hilt!
    l_sh = Vector((0.00, 0.205, 1.36))
    l_mid_u = Vector((0.02, 0.270, 1.24))
    l_el = Vector((0.04, 0.305, 1.13))
    l_fore = Vector((0.105, 0.330, 1.05))
    l_wr = Vector((0.170, 0.355, 0.995))

    _make_limb_tube(
        'Char_Sleeve_Outer_L',
        [(l_sh, 0.066), (l_mid_u, 0.072), (l_mid_u + Vector((0.01, 0.02, -0.04)), 0.078)],
        14, root, col, mats['indigo_robe'], subsurf=2,
    )
    _make_limb_tube(
        'Char_Sleeve_Ivory_L',
        [(l_mid_u, 0.056), (l_el, 0.064), (l_el.lerp(l_fore, 0.55), 0.056)],
        12, root, col, mats['ivory_cloth'], subsurf=2,
    )
    _make_limb_tube(
        'Char_Forearm_L',
        [(l_el, 0.045), (l_fore, 0.043), (l_wr, 0.036)],
        10, root, col, mats['skin'], subsurf=2,
    )
    for w_i in range(5):
        t = 0.32 + w_i * 0.145
        p_a = l_el.lerp(l_wr, t)
        p_b = l_el.lerp(l_wr, t + 0.10)
        _make_limb_tube(f'Char_WristWrap_L_{w_i}', [(p_a, 0.045 - w_i * 0.0014), (p_b, 0.043 - w_i * 0.0014)], 10, root, col, mats['legwrap'], subsurf=1)
    # Sculpted Left Hand gripping ancient sword hilt!
    _build_hand('Char_Hand_L', l_wr, Vector((0.55, 0.72, -0.40)), Vector((0.0, 0.0, 1.0)), True, root, col, mats['skin'])


def _build_legs_and_sandals(root: bpy.types.Object, col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build baggy charcoal trousers with knee patches, spiral calf leg-wraps (xà cạp), and woven straw sandals."""
    # Pelvis bridge under tunic
    _make_ellipsoid('Char_Pelvis', (0.0, 0.0, 0.84), (0.125, 0.175, 0.115), (0.0, 0.0, 0.0), root, col, mats['trousers'], subdiv=2)

    leg_specs = [
        # (name, hip, knee, ankle, foot_yaw_deg)
        ('R', Vector((0.02, -0.105, 0.84)), Vector((0.065, -0.155, 0.48)), Vector((0.070, -0.165, 0.085)), -12.0),
        ('L', Vector((-0.01, 0.105, 0.84)), Vector((0.005, 0.155, 0.48)), Vector((-0.035, 0.175, 0.085)), 24.0),
    ]

    for lname, hip, knee, ankle, fyaw in leg_specs:
        # Baggy charcoal upper trousers puffing naturally above knee wraps
        _make_loft(
            f'Char_Trouser_{lname}',
            [
                (knee + Vector((0.0, 0.0, -0.045)), 0.082, 0.080, 0.0),
                (knee + Vector((0.01, 0.0, 0.02)), 0.105, 0.102, 0.0),
                (hip.lerp(knee, 0.55), 0.112, 0.106, 0.0),
                (hip, 0.108, 0.104, 0.0),
            ],
            14, root, col, mats['trousers'], subsurf=2, fold_amp=0.06, fold_freq=5,
        )
        # Stitched knee patch
        p_loc = knee + Vector((0.092, -0.01 if lname == 'R' else 0.02, 0.02))
        _make_patch(f'Char_Patch_Knee_{lname}', (p_loc.x, p_loc.y, p_loc.z), (0.016, 0.062, 0.065), (4.0, 8.0, -10.0 if lname == 'R' else 18.0), root, col, mats['patch_tan'])

        # Inner calf core + 7 overlapping diagonal cloth leg-wraps (Xà Cạp)
        _make_limb_tube(
            f'Char_CalfCore_{lname}',
            [(knee + Vector((0.0, 0.0, -0.02)), 0.064), (knee.lerp(ankle, 0.5), 0.058), (ankle, 0.045)],
            12, root, col, mats['legwrap'], subsurf=2,
        )
        for bi in range(7):
            t = 0.06 + bi * 0.135
            pa = ankle.lerp(knee, t)
            pb = ankle.lerp(knee, t + 0.105)
            rad = 0.050 + 0.022 * t + (0.004 if bi % 2 == 0 else -0.002)
            _make_limb_tube(f'Char_LegWrap_{lname}_{bi}', [(pa, rad), (pb, rad * 1.03)], 12, root, col, mats['legwrap'], subsurf=1)

        # Woven Straw Sandal (Dép Rơm / Giày Cỏ) planted solidly at Z = 0.00..0.075m!
        yaw_r = math.radians(fyaw)
        fdir = Vector((math.cos(yaw_r), math.sin(yaw_r), 0.0))
        foot_c = Vector((ankle.x, ankle.y, 0.0)) + fdir * 0.058

        # Thick braided straw sole resting at Z=0.00..0.030m
        _make_ellipsoid(
            f'Char_SandalSole_{lname}',
            (foot_c.x, foot_c.y, 0.018),
            (0.132, 0.064, 0.020),
            (0.0, 0.0, fyaw),
            root, col, mats['straw_woven'], subdiv=3,
        )
        # Wrapped linen foot sock inside sandal
        _make_ellipsoid(
            f'Char_FootWrap_{lname}',
            (foot_c.x - fdir.x * 0.01, foot_c.y - fdir.y * 0.01, 0.048),
            (0.108, 0.052, 0.036),
            (0.0, 8.0, fyaw),
            root, col, mats['ivory_cloth'], subdiv=2,
        )
        # Straw sandal toe-cap & crisscrossed ankle straps
        rmat = Matrix.Translation((foot_c.x, foot_c.y, 0.0)) @ Euler((0.0, 0.0, yaw_r), 'XYZ').to_matrix().to_4x4()
        for strap_i, pts_l in enumerate([
            [(0.115, 0.0, 0.028), (0.04, 0.052, 0.065), (-0.06, 0.048, 0.055)],
            [(0.115, 0.0, 0.028), (0.04, -0.052, 0.065), (-0.06, -0.048, 0.055)],
            [(-0.075, -0.048, 0.068), (-0.01, 0.0, 0.088), (-0.075, 0.048, 0.068)],
        ]):
            w_pts = [(*(rmat @ Vector(p)), 1.0) for p in pts_l]
            _make_curve_strand(f'Char_SandalStrap_{lname}_{strap_i}', w_pts, 0.009, root, col, mats['rope'])


def _build_backpack_and_props(root: bpy.types.Object, col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build woven bamboo backpack, rolled straw mat, branch cloth bundle, gourd, pouch, bronze coin & ancient sword."""
    # 1. WOVEN BAMBOO / RATTAN BACKPACK (Gùi Mây Tre) slung behind back
    bp_c = Vector((-0.235, -0.035, 1.15))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= 0.22
        v.co.y *= 0.34
        v.co.z *= 0.42
        # Taper slightly narrower toward bottom like a real rustic bamboo pack
        if v.co.z < 0:
            v.co.x *= 0.84
            v.co.y *= 0.86
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.045, segments=3, affect='EDGES', clamp_overlap=True)
    m_bp = bpy.data.meshes.new('Char_Bamboo_Backpack')
    bm.to_mesh(m_bp)
    bm.free()
    _smooth(m_bp)
    o_bp = bpy.data.objects.new('Char_Bamboo_Backpack', m_bp)
    o_bp.location = bp_c
    o_bp.rotation_euler = (0.0, math.radians(-8.0), math.radians(-5.0))
    _attach(o_bp, root, col, mats['straw_woven'])

    # Bamboo vertical frame ribs on back of pack
    for sy in (-0.13, 0.13):
        _make_limb_tube(
            f'Char_Backpack_Frame_{sy:+.2f}',
            [
                (bp_c + Vector((-0.09, sy, -0.25)), 0.015),
                (bp_c + Vector((-0.11, sy, 0.22)), 0.015),
            ],
            8, root, col, mats['wood_weathered'], subsurf=1,
        )

    # Dual Wide Tan Shoulder Straps (Right chest strap runs RIGHT THROUGH his gripping right hand!!)
    _make_curve_strand(
        'Char_Backpack_Strap_R',
        [
            (-0.14, -0.14, 1.38, 1.0),
            (0.02, -0.165, 1.43, 1.05),
            (0.145, -0.155, 1.29, 1.0),   # right hand grips right here!
            (0.138, -0.140, 1.10, 0.95),
            (0.05, -0.175, 0.98, 0.95),
            (-0.14, -0.15, 0.97, 0.95),
        ],
        0.022, root, col, mats['patch_tan'], flat_ribbon=True,
    )
    _make_curve_strand(
        'Char_Backpack_Strap_L',
        [
            (-0.14, 0.13, 1.38, 1.0),
            (0.03, 0.155, 1.42, 1.05),
            (0.148, 0.138, 1.26, 1.0),
            (0.125, 0.160, 1.08, 0.95),
            (-0.14, 0.14, 0.97, 0.95),
        ],
        0.020, root, col, mats['patch_tan'], flat_ribbon=True,
    )

    # 2. ROLLED STRAW MAT (Chiếu Cói Cuộn Tròn) lashed horizontally on top of backpack!
    # Extended slightly to screen-left (-Y) so its concentric rolled spiral end is super iconic!
    mat_pos = Vector((-0.21, -0.075, 1.435))
    mat_rot = Euler((math.radians(90.0), math.radians(-12.0), math.radians(10.0)), 'XYZ')
    bm_m = bmesh.new()
    bmesh.ops.create_cone(bm_m, cap_ends=True, cap_tris=False, segments=20, radius1=0.092, radius2=0.090, depth=0.48)
    bmesh.ops.bevel(bm_m, geom=[e for e in bm_m.edges if abs(e.verts[0].co.z) > 0.22], offset=0.012, segments=2, affect='EDGES', clamp_overlap=True)
    m_mat = bpy.data.meshes.new('Char_Rolled_StrawMat')
    bm_m.to_mesh(m_mat)
    bm_m.free()
    _smooth(m_mat)
    o_mat = bpy.data.objects.new('Char_Rolled_StrawMat', m_mat)
    o_mat.location = mat_pos
    o_mat.rotation_euler = mat_rot
    _attach(o_mat, root, col, mats['straw_woven'])

    # Concentric dark spiral groove visible on the screen-left end of the rolled mat!
    rmat_tf = Matrix.Translation(mat_pos) @ mat_rot.to_matrix().to_4x4()
    spiral_pts = []
    for i in range(28):
        t = i / 27.0
        ang = t * math.tau * 2.5
        rad = 0.010 + t * 0.068
        p = rmat_tf @ Vector((math.cos(ang) * rad, math.sin(ang) * rad, 0.244))
        spiral_pts.append((p.x, p.y, p.z, 1.0))
    _make_curve_strand('Char_StrawMat_Spiral', spiral_pts, 0.0055, root, col, mats['wood_dark'])

    # Rope ties strapping the rolled straw mat tightly onto backpack
    for ry_off in (-0.11, 0.11):
        tie_pts = []
        for i in range(18):
            a = (i / 17.0) * math.tau
            p = rmat_tf @ Vector((math.cos(a) * 0.097, math.sin(a) * 0.097, ry_off))
            tie_pts.append((p.x, p.y, p.z, 1.0))
        _make_curve_strand(f'Char_MatTie_{ry_off:+.2f}', tie_pts, 0.009, root, col, mats['rope'])

    # 3. CURVED WOODEN BRANCH & HANGING CLOTH BUNDLE (Tay Nải Vải) on outer right (screen-left) side of backpack!
    _make_limb_tube(
        'Char_Pack_Stick',
        [
            (Vector((-0.18, -0.22, 0.90)), 0.014),
            (Vector((-0.20, -0.27, 1.15)), 0.015),
            (Vector((-0.19, -0.32, 1.34)), 0.012),
            (Vector((-0.17, -0.35, 1.39)), 0.009),
        ],
        8, root, col, mats['wood_weathered'], subsurf=1,
    )
    # Plump hanging cloth bundle (Tay Nải) dangling from branch at screen-left!
    _make_loft(
        'Char_Cloth_Bundle',
        [
            (Vector((-0.16, -0.355, 1.09)), 0.055, 0.055, 0.0),
            (Vector((-0.16, -0.365, 1.16)), 0.088, 0.085, 0.0),
            (Vector((-0.17, -0.350, 1.24)), 0.072, 0.068, 0.0),
            (Vector((-0.18, -0.335, 1.29)), 0.022, 0.022, 0.0),
            (Vector((-0.185, -0.345, 1.325)), 0.036, 0.028, 0.0),
        ],
        14, root, col, mats['pouch'], subsurf=2, fold_amp=0.06, fold_freq=5,
    )

    # 4. WAIST ACCESSORIES (Right-Front Hip — Screen-Left): Gourd + Cloth Pouch + Square-Hole Bronze Coin!
    # 4A. Glossy Double-Bulb Wooden Gourd (Hồ Lô Gỗ)
    g_root = bpy.data.objects.new('Char_Gourd_Root', None)
    g_root.location = (0.045, -0.245, 0.875)
    g_root.rotation_euler = (math.radians(-26.0), math.radians(-14.0), math.radians(-15.0))
    _attach(g_root, root, col)

    _make_loft(
        'Char_Wooden_Gourd',
        [
            (Vector((0.0, 0.0, -0.175)), 0.032, 0.032, 0.0),
            (Vector((0.0, 0.0, -0.135)), 0.074, 0.074, 0.0),   # plump bottom bulb
            (Vector((0.0, 0.0, -0.085)), 0.066, 0.066, 0.0),
            (Vector((0.0, 0.0, -0.055)), 0.034, 0.034, 0.0),   # pinched waist
            (Vector((0.0, 0.0, -0.015)), 0.050, 0.050, 0.0),   # upper bulb
            (Vector((0.0, 0.0, 0.020)), 0.018, 0.018, 0.0),    # spout neck
        ],
        16, g_root, col, mats['gourd'], subsurf=2,
    )
    _make_ellipsoid('Char_Gourd_Cork', (0.0, 0.0, 0.032), (0.015, 0.015, 0.016), (0.0, 0.0, 0.0), g_root, col, mats['wood_dark'], subdiv=1)
    # Waist cord loop tying gourd
    _make_ellipsoid('Char_Gourd_Cord', (0.0, 0.0, -0.055), (0.039, 0.039, 0.008), (0.0, 0.0, 0.0), g_root, col, mats['rope'], subdiv=2)

    # 4B. Small Cinched Cloth Pouch (Túi Vải Nhỏ) right next to gourd
    _make_loft(
        'Char_Waist_Pouch',
        [
            (Vector((0.145, -0.165, 0.745)), 0.042, 0.044, 0.0),
            (Vector((0.150, -0.168, 0.795)), 0.060, 0.062, 0.0),
            (Vector((0.146, -0.162, 0.848)), 0.048, 0.050, 0.0),
            (Vector((0.142, -0.155, 0.875)), 0.020, 0.020, 0.0),
            (Vector((0.140, -0.152, 0.895)), 0.032, 0.030, 0.0),
        ],
        14, root, col, mats['pouch'], subsurf=2, fold_amp=0.07, fold_freq=6,
    )

    # 4C. Ancient Round Bronze Coin with TRUE SQUARE CENTER HOLE (Đồng Xu Cổ Tròn Lỗ Vuông)!
    coin_pos = Vector((0.178, -0.125, 0.692))
    bm_c = bmesh.new()
    segs = 24
    r_out = 0.032
    r_sq = 0.0115
    thick = 0.007
    # Build annular mesh from square inner hole (4 sides -> 24 subdivided pts) to circular outer rim!
    outer_f, outer_b, inner_f, inner_b = [], [], [], []
    for i in range(segs):
        a = (i / segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        # Project ray onto axis-aligned square of half-size r_sq
        m = max(abs(ca), abs(sa), 1e-6)
        ix, iy = (ca / m) * r_sq, (sa / m) * r_sq
        ox, oy = ca * r_out, sa * r_out
        outer_f.append(bm_c.verts.new((thick * 0.5, ox, oy)))
        outer_b.append(bm_c.verts.new((-thick * 0.5, ox, oy)))
        inner_f.append(bm_c.verts.new((thick * 0.5, ix, iy)))
        inner_b.append(bm_c.verts.new((-thick * 0.5, ix, iy)))
    for i in range(segs):
        ni = (i + 1) % segs
        bm_c.faces.new([inner_f[i], outer_f[i], outer_f[ni], inner_f[ni]])
        bm_c.faces.new([outer_b[i], inner_b[i], inner_b[ni], outer_b[ni]])
        bm_c.faces.new([outer_f[i], outer_b[i], outer_b[ni], outer_f[ni]])
        bm_c.faces.new([inner_b[i], inner_f[i], inner_f[ni], inner_b[ni]])
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    m_c = bpy.data.meshes.new('Char_Ancient_Coin')
    bm_c.to_mesh(m_c)
    bm_c.free()
    _smooth(m_c)
    o_c = bpy.data.objects.new('Char_Ancient_Coin', m_c)
    o_c.location = coin_pos
    o_c.rotation_euler = (0.0, 0.0, math.radians(-38.0))  # face square hole clearly toward Isometric Camera!
    _attach(o_c, root, col, mats['coin_bronze'])
    # Hanging string from waist belt to coin
    _make_limb_tube('Char_Coin_String', [(Vector((0.155, -0.140, 0.87)), 0.0035), (coin_pos + Vector((0.0, 0.0, 0.028)), 0.0035)], 6, root, col, mats['rope'], subsurf=0)

    # 5. ANCIENT WUXIA SWORD (Kiếm Cổ Trang) in Wooden Scabbard slung diagonally across back-left hip into Left Hand!
    sw_tip = Vector((-0.24, -0.39, 0.72))       # chape tip peeking behind right hip (screen-left!)
    sw_guard = Vector((0.135, 0.285, 0.945))    # crossguard right in front of left hip
    sw_dir = (sw_guard - sw_tip).normalized()
    sw_pommel = sw_guard + sw_dir * 0.22        # hilt extends right through his gripping Left Hand!

    # Dark wooden scabbard (flattened oval cross-section)
    _make_limb_tube(
        'Char_Sword_Scabbard',
        [
            (sw_tip, 0.022),
            (sw_tip.lerp(sw_guard, 0.5), 0.028),
            (sw_guard - sw_dir * 0.015, 0.031),
        ],
        10, root, col, mats['wood_dark'], subsurf=2,
    )
    # Bronze scabbard chape tip & throat collar
    _make_limb_tube('Char_Sword_Chape', [(sw_tip - sw_dir * 0.04, 0.012), (sw_tip + sw_dir * 0.07, 0.025)], 10, root, col, mats['sword_metal'], subsurf=1)
    _make_limb_tube('Char_Sword_Collar', [(sw_guard - sw_dir * 0.05, 0.033), (sw_guard - sw_dir * 0.01, 0.034)], 10, root, col, mats['sword_metal'], subsurf=1)

    # Sculpted Crossguard (Kiếm Cách) perpendicular to sword axis
    sw_quat = sw_dir.to_track_quat('Z', 'Y')
    _make_ellipsoid(
        'Char_Sword_Guard',
        (sw_guard.x, sw_guard.y, sw_guard.z),
        (0.068, 0.022, 0.016),
        tuple(math.degrees(a) for a in sw_quat.to_euler()),
        root, col, mats['sword_metal'], subdiv=2,
    )
    # Wrapped leather hilt & bronze pommel
    _make_limb_tube('Char_Sword_Hilt', [(sw_guard + sw_dir * 0.01, 0.018), (sw_pommel - sw_dir * 0.02, 0.016)], 10, root, col, mats['leather_grip'], subsurf=1)
    _make_ellipsoid('Char_Sword_Pommel', (sw_pommel.x, sw_pommel.y, sw_pommel.z), (0.022, 0.022, 0.024), tuple(math.degrees(a) for a in sw_quat.to_euler()), root, col, mats['sword_metal'], subdiv=2)


def build_mortal_character(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Build complete Stylized Wuxia Mortal Cultivator ('Tân Thủ') inside 04_Character_Mortal."""
    root = bpy.data.objects.new('Character_Mortal_Root', None)
    root.empty_display_type = 'PLAIN_AXES'
    root.empty_display_size = 0.25
    # 3/4 front-right facing (-16° Z relative to +X) -> perfect iconic chest/face visibility from (+10, -10, +10) camera!
    root.location = (0.0, 0.0, 0.008)
    root.rotation_euler = Euler((0.0, 0.0, math.radians(-16.0)), 'XYZ')
    root.scale = (1.12, 1.12, 1.12)
    link_to_collection(root, col)

    _build_legs_and_sandals(root, col, mats)
    _build_torso_and_arms(root, col, mats)
    _build_head_and_hair(root, col, mats)
    _build_backpack_and_props(root, col, mats)

    return root
