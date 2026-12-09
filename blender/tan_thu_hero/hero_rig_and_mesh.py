"""Ultra-Detailed Sculpted & Rigged Wuxia Mortal Hero ("Phàm Nhân Tân Thủ") in Blender 4.0.

Zero diorama base/props — 100% pure character craft with full hierarchical Armature (`Hero_Rig`):
- Local coords: +X = forward (running/slashing right in Side-Scrolling!), -Y = hero right (toward camera), +Y = hero left, +Z = up.
- Feet soles sit cleanly at Z = 0.00m; total height ~1.76m (1:6.4 heroic Wuxia stylized proportion).
- Sculpted East Asian face: upper/lower lash lids, almond sclera, warm-brown iris + catchlights, nose bridge/nostrils, defined jaw/cheekbones, calm lips.
- 24 flattened-bevel sculpted anime/Wuxia hair locks + high topknot bun + cloth tie + wooden hairpin + animated dual cloth ribbons.
- Layered Indigo Bố Y robe with V-collar, earthy-brown diagonal apron, stitched patches with thread dots, braided double-helix rope belt, baggy charcoal trousers, spiral calf xà cạp, woven straw sandals.
- Full iconic gear: woven bamboo backpack + concentric rolled straw mat + stick & cloth bundle (tay nải), glossy gourd (hồ lô), pouch, square-hole bronze coin, wooden scabbard on hip & forged ancient iron sword (Thô Thiết Kiếm) bound to right hand for real side-scrolling swordplay!
"""

from __future__ import annotations
import math
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix


def _smooth(mesh: bpy.types.Mesh) -> None:
    for p in mesh.polygons:
        p.use_smooth = True


def _subsurf(obj: bpy.types.Object, lv: int = 2) -> None:
    m = obj.modifiers.new('Subsurf', type='SUBSURF')
    m.levels = lv
    m.render_levels = lv


def _link(obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def _bind_bone(obj: bpy.types.Object, arm: bpy.types.Object, bone_name: str, col: bpy.types.Collection, mat: bpy.types.Material | None = None) -> bpy.types.Object:
    """Bind rigid/segmented mesh cleanly to an Armature bone keeping exact world rest transform."""
    if mat is not None:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    _link(obj, col)
    # Compute transform relative to bone tail (Blender parent_type='BONE' attaches to bone TAIL in bone local space!)
    bpy.context.view_layer.update()
    pbone = arm.pose.bones[bone_name]
    bone_tail_world = arm.matrix_world @ pbone.matrix @ Matrix.Translation((0.0, pbone.length, 0.0))
    orig_world = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = 'BONE'
    obj.parent_bone = bone_name
    obj.matrix_parent_inverse = bone_tail_world.inverted()
    obj.matrix_world = orig_world
    return obj


def _bind_armature_weights(
    obj: bpy.types.Object,
    arm: bpy.types.Object,
    weight_fn,
    col: bpy.types.Collection,
    mat: bpy.types.Material,
) -> bpy.types.Object:
    """Bind deforming cloth/torso mesh to Armature with smooth analytic vertex weights (0 distortion!)."""
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    _link(obj, col)
    obj.parent = arm
    mod = obj.modifiers.new('Armature', type='ARMATURE')
    mod.object = arm

    vgroups: dict[str, bpy.types.VertexGroup] = {}
    for v in obj.data.vertices:
        wmap = weight_fn(v.co)
        total = sum(wmap.values())
        if total <= 1e-6:
            continue
        for bname, w in wmap.items():
            if w <= 1e-5:
                continue
            if bname not in vgroups:
                vgroups[bname] = obj.vertex_groups.new(name=bname)
            vgroups[bname].add([v.index], w / total, 'REPLACE')
    return obj


def _make_hair_profile() -> bpy.types.Object:
    """Create a sleek flattened diamond/crescent cross-section curve for crisp anime/Wuxia hair ribbons (NEVER round spaghetti!)."""
    c = bpy.data.curves.new('Hair_Bevel_Profile', type='CURVE')
    c.dimensions = '2D'
    sp = c.splines.new('POLY')
    pts = [
        (0.0, 0.014, 0.0),
        (0.022, 0.002, 0.0),
        (0.0, -0.009, 0.0),
        (-0.022, 0.002, 0.0),
    ]
    sp.points.add(len(pts) - 1)
    for i, (x, y, z) in enumerate(pts):
        sp.points[i].co = (x, y, z, 1.0)
    sp.use_cyclic_u = True
    obj = bpy.data.objects.new('Hair_Bevel_Profile', c)
    return obj


def _make_ribbon_curve(
    name: str,
    pts: list[tuple[float, float, float, float]],
    profile_obj: bpy.types.Object | None,
    scale_r: float,
    tilt_rad: float = 0.0,
) -> bpy.types.Object:
    c = bpy.data.curves.new(name, type='CURVE')
    c.dimensions = '3D'
    c.resolution_u = 10
    c.use_fill_caps = True
    if profile_obj is not None:
        c.bevel_mode = 'OBJECT'
        c.bevel_object = profile_obj
    else:
        c.bevel_depth = scale_r
        c.bevel_resolution = 3

    sp = c.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for i, (x, y, z, r) in enumerate(pts):
        sp.points[i].co = (x, y, z, 1.0)
        sp.points[i].radius = r * (scale_r if profile_obj is not None else 1.0)
        sp.points[i].tilt = tilt_rad
    sp.use_endpoint_u = True
    return bpy.data.objects.new(name, c)


def _loft_obj(
    name: str,
    rings_spec: list[tuple[Vector, float, float]],
    sides: int = 18,
    cap_bot: bool = True,
    cap_top: bool = True,
    fold_amp: float = 0.0,
    fold_freq: int = 6,
    ragged_bot: bool = False,
    subsurf: int = 2,
) -> bpy.types.Object:
    bm = bmesh.new()
    rings = []
    for ri, (c, rx, ry) in enumerate(rings_spec):
        ring = []
        for i in range(sides):
            a = (i / sides) * math.tau
            fold = 1.0 + fold_amp * math.sin(a * fold_freq + ri * 0.65)
            wx = c.x + math.cos(a) * rx * fold
            wy = c.y + math.sin(a) * ry * fold
            wz = c.z
            if ragged_bot and ri == 0:
                wz += 0.024 * math.sin(a * 7.0 + 0.5) + 0.015 * math.cos(a * 11.0 - 0.3)
            ring.append(bm.verts.new((wx, wy, wz)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new([rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i]])
    if cap_bot:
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
        _subsurf(obj, subsurf)
    return obj


def _tube_obj(name: str, pts: list[tuple[Vector, float]], sides: int = 12, subsurf: int = 2, cap_ends: bool = True) -> bpy.types.Object:
    bm = bmesh.new()
    rings = []
    n = len(pts)
    for k, (p, rad) in enumerate(pts):
        if k == 0:
            t = (pts[1][0] - p).normalized()
        elif k == n - 1:
            t = (p - pts[k - 1][0]).normalized()
        else:
            t = (pts[k + 1][0] - pts[k - 1][0]).normalized()
        ref = Vector((0.0, 0.0, 1.0)) if abs(t.z) < 0.92 else Vector((1.0, 0.0, 0.0))
        u = t.cross(ref).normalized()
        v = t.cross(u).normalized()
        ring = [bm.verts.new(p + (u * math.cos(i / sides * math.tau) + v * math.sin(i / sides * math.tau)) * rad) for i in range(sides)]
        rings.append(ring)
    for k in range(n - 1):
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new([rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i]])
    if cap_ends:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    _smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    if subsurf > 0:
        _subsurf(obj, subsurf)
    return obj


def _ellipsoid_obj(name: str, loc: tuple[float, float, float], sc: tuple[float, float, float], rot_deg: tuple[float, float, float] = (0, 0, 0), subdiv: int = 2) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    for v in bm.verts:
        v.co.x *= sc[0]
        v.co.y *= sc[1]
        v.co.z *= sc[2]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    _smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    return obj


def _patch_with_stitches(
    name: str,
    loc: tuple[float, float, float],
    size: tuple[float, float, float],
    rot_deg: tuple[float, float, float],
    arm: bpy.types.Object,
    bone_name: str,
    col: bpy.types.Collection,
    mats: dict[str, bpy.types.Material],
) -> None:
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.002, segments=2, affect='EDGES', clamp_overlap=True)
    m = bpy.data.meshes.new(name)
    bm.to_mesh(m)
    bm.free()
    _smooth(m)
    o = bpy.data.objects.new(name, m)
    o.location = loc
    o.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    _bind_bone(o, arm, bone_name, col, mats['patch_tan'])

    # Crisp perimeter thread stitch marks!
    sbm = bmesh.new()
    for sz in (-0.38, 0.38):
        for sy in (-0.32, 0.0, 0.32):
            r = bmesh.ops.create_cube(sbm, size=1.0)
            for v in r['verts']:
                v.co.x = v.co.x * (size[0] * 1.25)
                v.co.y = v.co.y * 0.004 + sy * size[1]
                v.co.z = v.co.z * 0.011 + sz * size[2]
    sm = bpy.data.meshes.new(f'{name}_Stitches')
    sbm.to_mesh(sm)
    sbm.free()
    so = bpy.data.objects.new(f'{name}_Stitches', sm)
    so.location = loc
    so.rotation_euler = o.rotation_euler
    _bind_bone(so, arm, bone_name, col, mats['stitch'])


def build_armature(col: bpy.types.Collection) -> bpy.types.Object:
    """Create full hierarchical Side-Scrolling Martial Armature (`Hero_Rig`) in neutral T/A combat-ready rest pose."""
    arm_data = bpy.data.armatures.new('Hero_Rig_Data')
    arm_data.display_type = 'STICK'
    arm = bpy.data.objects.new('Hero_Rig', arm_data)
    _link(arm, col)

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    def add_bone(
        name: str,
        head: tuple[float, float, float],
        tail: tuple[float, float, float],
        parent: str | None = None,
        connect: bool = False,
        roll_vec: tuple[float, float, float] | None = None,
    ) -> None:
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if roll_vec is not None:
            b.align_roll(Vector(roll_vec))
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect

    # Spine & Head chain (local +Y = +Z up, local +Z = +X forward, local +X = +Y into screen -> +rot_x = lean forward!)
    add_bone('root', (0.0, 0.0, 0.0), (0.0, 0.0, 0.25), roll_vec=(1.0, 0.0, 0.0))
    add_bone('pelvis', (0.0, 0.0, 0.88), (0.0, 0.0, 1.02), 'root', False, roll_vec=(1.0, 0.0, 0.0))
    add_bone('spine', (0.0, 0.0, 1.02), (0.0, 0.0, 1.22), 'pelvis', True, roll_vec=(1.0, 0.0, 0.0))
    add_bone('chest', (0.0, 0.0, 1.22), (0.0, 0.0, 1.43), 'spine', True, roll_vec=(1.0, 0.0, 0.0))
    add_bone('neck', (0.0, 0.0, 1.43), (0.0, 0.0, 1.50), 'chest', True, roll_vec=(1.0, 0.0, 0.0))
    add_bone('head', (0.0, 0.0, 1.50), (0.0, 0.0, 1.74), 'neck', True, roll_vec=(1.0, 0.0, 0.0))

    # Secondary-motion hair, ribbons & waist gear bones!
    # Downward secondary bones: roll +X -> local +X = -Y (toward camera), so +rot_x swings tip FORWARD (+X), -rot_x swings BACKWARD (-X)!
    add_bone('hair_back', (-0.08, 0.0, 1.56), (-0.18, 0.0, 1.38), 'head', False, roll_vec=(1.0, 0.0, 0.0))
    # Backward horizontal bones: roll -Z -> local +X = -Y, so +rot_x droops down, -rot_x whips UP!
    add_bone('ribbon_1', (-0.06, -0.02, 1.71), (-0.28, -0.06, 1.66), 'head', False, roll_vec=(0.0, 0.0, -1.0))
    add_bone('ribbon_2', (-0.06, 0.02, 1.70), (-0.26, 0.05, 1.62), 'head', False, roll_vec=(0.0, 0.0, -1.0))
    add_bone('backpack', (-0.21, 0.0, 1.20), (-0.21, 0.0, 1.45), 'chest', False, roll_vec=(1.0, 0.0, 0.0))
    add_bone('gourd', (0.04, -0.21, 0.88), (0.04, -0.24, 0.72), 'pelvis', False, roll_vec=(1.0, 0.0, 0.0))
    add_bone('scabbard', (-0.12, 0.14, 0.88), (-0.42, 0.18, 0.70), 'pelvis', False, roll_vec=(0.0, 0.0, -1.0))

    # Arms: downward bones with roll +X -> local +X = -Y (toward camera)!
    # Thus +rot_x ALWAYS swings arm/forearm/hand FORWARD (+X) & UP, -rot_x swings BACKWARD (-X)!
    # And +rot_z swings inward (+Y), -rot_z swings outward toward camera (-Y)!
    for sgn, side in ((-1.0, 'R'), (1.0, 'L')):
        add_bone(f'shoulder_{side}', (0.0, sgn * 0.06, 1.37), (0.0, sgn * 0.20, 1.37), 'chest', False, roll_vec=(0.0, 0.0, 1.0))
        add_bone(f'upper_arm_{side}', (0.0, sgn * 0.20, 1.37), (0.0, sgn * 0.24, 1.11), f'shoulder_{side}', True, roll_vec=(1.0, 0.0, 0.0))
        add_bone(f'forearm_{side}', (0.0, sgn * 0.24, 1.11), (0.04, sgn * 0.24, 0.87), f'upper_arm_{side}', True, roll_vec=(1.0, 0.0, 0.0))
        add_bone(f'hand_{side}', (0.04, sgn * 0.24, 0.87), (0.06, sgn * 0.24, 0.77), f'forearm_{side}', True, roll_vec=(1.0, 0.0, 0.0))

    # Sword attached directly to Right Hand (`hand_R`) — local +Y = +X, local +Z = +Z, local +X = -Y!
    # Thus +rot_x pitches sword tip UP, -rot_x pitches tip DOWN; +rot_z sweeps away (+Y), -rot_z sweeps toward camera (-Y)!
    add_bone('sword', (0.06, -0.24, 0.82), (0.88, -0.24, 0.82), 'hand_R', False, roll_vec=(0.0, 0.0, 1.0))

    # Legs: downward thigh/shin with roll +X -> +rot_x swings FORWARD (+X), -rot_x swings BACKWARD (-X, natural knee bend!)
    # Forward foot with roll +Z -> +rot_x lifts toe UP, -rot_x points toe DOWN!
    for sgn, side in ((-1.0, 'R'), (1.0, 'L')):
        add_bone(f'thigh_{side}', (0.0, sgn * 0.105, 0.88), (0.02, sgn * 0.115, 0.48), 'pelvis', False, roll_vec=(1.0, 0.0, 0.0))
        add_bone(f'shin_{side}', (0.02, sgn * 0.115, 0.48), (0.0, sgn * 0.115, 0.08), f'thigh_{side}', True, roll_vec=(1.0, 0.0, 0.0))
        add_bone(f'foot_{side}', (0.0, sgn * 0.115, 0.08), (0.14, sgn * 0.115, 0.02), f'shin_{side}', True, roll_vec=(0.0, 0.0, 1.0))

    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'
    return arm


def _build_sculpted_head_and_hair(arm: bpy.types.Object, col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Sculpt handsome East Asian Wuxia young swordsman face + sleek parted bangs + topknot & graceful S-curve ribbons."""
    # Refined compact neck tucked seamlessly into collar
    neck = _loft_obj(
        'H_Neck',
        [
            (Vector((0.00, 0.0, 1.37)), 0.068, 0.072),
            (Vector((0.006, 0.0, 1.43)), 0.054, 0.054),
            (Vector((0.012, 0.0, 1.50)), 0.054, 0.052),
        ],
        14, subsurf=2,
    )
    _bind_bone(neck, arm, 'neck', col, mats['skin'])

    # Sculpted Head (clean handsome V-jaw, refined cheekbones, subtle brow & nose plane, tucked naturally onto neck!)
    hc = Vector((0.016, 0.0, 1.585))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        sx, sy, sz = 0.115, 0.104, 0.126
        # Smooth V-taper masculine jawline & natural chin
        if z < -0.08:
            t = min(1.0, (-z - 0.08) / 0.92)
            sy *= 1.0 - 0.36 * (t ** 1.15)
            sx *= 1.0 - 0.10 * t
            if x > 0.25 and z < -0.52:
                x += 0.06 * (1.0 - min(1.0, abs(y) * 1.5))
        # Subtle brow plane + cheekbones
        if x > 0.50 and 0.16 < z < 0.34:
            x += 0.036
        if x > 0.40 and -0.22 < z < 0.04 and 0.25 < abs(y) < 0.68:
            sy *= 1.03
        # Gentle eye socket shading
        if x > 0.58 and 0.02 < z < 0.18 and 0.16 < abs(y) < 0.62:
            x -= 0.048
        # Back skull nape taper
        if x < -0.35 and z < -0.25:
            sx *= 0.88
        v.co = hc + Vector((x * sx, y * sy, z * sz))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hm = bpy.data.meshes.new('H_Head_Sculpt')
    bm.to_mesh(hm)
    bm.free()
    _smooth(hm)
    ho = bpy.data.objects.new('H_Head_Sculpt', hm)
    _subsurf(ho, 2)
    _bind_bone(ho, arm, 'head', col, mats['skin'])

    def p(dx: float, dy: float, dz: float) -> tuple[float, float, float]:
        return (hc.x + dx, hc.y + dy, hc.z + dz)

    # Sleek Stylized Anime/Wuxia Nose Bridge (clean subtle profile, no bulbous nostrils!)
    nose = _tube_obj(
        'H_Nose',
        [
            (Vector(p(0.105, 0.0, 0.016)), 0.0065),
            (Vector(p(0.123, 0.0, -0.014)), 0.0085),
            (Vector(p(0.111, 0.0, -0.022)), 0.0068),
        ],
        10, subsurf=2,
    )
    _bind_bone(nose, arm, 'head', col, mats['skin'])
    for sgn, en in ((-1.0, 'R'), (1.0, 'L')):
        ear = _ellipsoid_obj(f'H_Ear_{en}', p(-0.008, sgn * 0.103, -0.006), (0.016, 0.010, 0.030), (0, 10, sgn * 14), subdiv=2)
        _bind_bone(ear, arm, 'head', col, mats['skin'])

    # HANDSOME STYLIZED ANIME/WUXIA EYES: Wide Almond Sclera + Crisp Upper Lash Arc + Deep Iris + Dual Catchlights + Sharp Masculine Eyebrows!
    for sgn, en in ((-1.0, 'R'), (1.0, 'L')):
        eyew = _ellipsoid_obj(f'H_EyeWhite_{en}', p(0.097, sgn * 0.041, 0.008), (0.012, 0.023, 0.0105), (0, 0, sgn * -18), subdiv=2)
        _bind_bone(eyew, arm, 'head', col, mats['eye_white'])

        iris = _ellipsoid_obj(f'H_EyeIris_{en}', p(0.104, sgn * 0.040, 0.008), (0.008, 0.0115, 0.0102), (0, 0, sgn * -18), subdiv=2)
        _bind_bone(iris, arm, 'head', col, mats['eye_iris'])

        catch = _ellipsoid_obj(f'H_EyeCatch_{en}', p(0.111, sgn * 0.036, 0.012), (0.0026, 0.0030, 0.0030), (0, 0, 0), subdiv=1)
        _bind_bone(catch, arm, 'head', col, mats['eye_catch'])

        # Sleek curved dark upper eyelash rim
        lash = _make_ribbon_curve(
            f'H_Eyelid_U_{en}',
            [
                (*p(0.110, sgn * 0.020, 0.010), 0.50),
                (*p(0.110, sgn * 0.041, 0.018), 1.0),
                (*p(0.093, sgn * 0.062, 0.012), 0.70),
            ],
            None, 0.0038,
        )
        _bind_bone(lash, arm, 'head', col, mats['lash'])

        # Sharp resolute Wuxia masculine eyebrow
        brow = _make_ribbon_curve(
            f'H_Eyebrow_{en}',
            [
                (*p(0.112, sgn * 0.016, 0.027), 0.80),
                (*p(0.106, sgn * 0.042, 0.036), 1.0),
                (*p(0.086, sgn * 0.066, 0.033), 0.40),
            ],
            None, 0.0052,
        )
        _bind_bone(brow, arm, 'head', col, mats['hair'])

    # Refined Subtle Resolute Mouth (sleek delicate curve — NOT thick worm lips!)
    lips = _make_ribbon_curve(
        'H_Lips',
        [
            (*p(0.101, -0.018, -0.046), 0.40),
            (*p(0.108, 0.0, -0.047), 0.90),
            (*p(0.101, 0.018, -0.046), 0.40),
        ],
        None, 0.0026,
    )
    _bind_bone(lips, arm, 'head', col, mats['skin_blush'])

    # --- LUSH ANIME/WUXIA SCULPTED HAIR (Flat Diamond-Profile Ribbons — parted cleanly around eyes!) ---
    hair_prof = _make_hair_profile()
    _link(hair_prof, col)
    hair_prof.hide_render = True
    hair_prof.hide_viewport = True

    # Full sculpted inner hair volume cap covering entire cranium + occipital back
    hcap1 = _ellipsoid_obj('H_Hair_Crown', p(-0.020, 0.0, 0.032), (0.130, 0.118, 0.124), (0, -8, 0), subdiv=3)
    _bind_bone(hcap1, arm, 'head', col, mats['hair'])
    hcap2 = _ellipsoid_obj('H_Hair_Occipital', p(-0.042, 0.0, -0.010), (0.118, 0.114, 0.112), (0, -14, 0), subdiv=3)
    _bind_bone(hcap2, arm, 'head', col, mats['hair'])

    # Gracefully parted bangs & sharp temple framing locks (NEVER poking eyes!)
    head_locks = [
        ([(0.02, -0.008, 0.124, 1.35), (0.098, -0.036, 0.092, 1.25), (0.115, -0.070, 0.042, 0.80), (0.096, -0.088, -0.008, 0.16)], 20),
        ([(0.02, 0.008, 0.124, 1.35), (0.098, 0.036, 0.092, 1.25), (0.115, 0.070, 0.042, 0.80), (0.096, 0.088, -0.008, 0.16)], -20),
        ([(0.035, 0.0, 0.118, 0.95), (0.104, -0.010, 0.088, 0.78), (0.114, -0.014, 0.052, 0.22)], 8),
        ([(0.01, -0.05, 0.114, 1.30), (0.082, -0.090, 0.060, 1.15), (0.088, -0.108, -0.006, 0.70), (0.068, -0.108, -0.072, 0.16)], 36),
        ([(0.01, 0.05, 0.114, 1.30), (0.082, 0.090, 0.060, 1.15), (0.088, 0.108, -0.006, 0.70), (0.068, 0.108, -0.072, 0.16)], -36),
        ([(-0.01, -0.085, 0.084, 1.28), (0.022, -0.114, 0.012, 1.12), (0.012, -0.115, -0.068, 0.70), (-0.010, -0.105, -0.138, 0.16)], 60),
        ([(-0.01, 0.085, 0.084, 1.28), (0.022, 0.114, 0.012, 1.12), (0.012, 0.115, -0.068, 0.70), (-0.010, 0.105, -0.138, 0.16)], -60),
        ([(0.055, -0.04, 0.112, 1.22), (0.008, -0.05, 0.136, 1.15), (-0.035, -0.02, 0.152, 0.85)], 0),
        ([(0.055, 0.04, 0.112, 1.22), (0.008, 0.05, 0.136, 1.15), (-0.035, 0.02, 0.152, 0.85)], 0),
    ]
    for i, (pts, tilt) in enumerate(head_locks):
        wpts = [(*p(dx, dy, dz), r) for (dx, dy, dz, r) in pts]
        lk = _make_ribbon_curve(f'H_Hair_Front_{i:02d}', wpts, hair_prof, 1.0, math.radians(tilt))
        _bind_bone(lk, arm, 'head', col, mats['hair'])

    # Flowing Back Hair Cascade (bound to secondary-motion `hair_back` bone)
    back_locks = [
        [(-0.04, -0.09, 0.05, 1.32), (-0.10, -0.11, -0.04, 1.22), (-0.135, -0.118, -0.14, 0.80), (-0.15, -0.125, -0.23, 0.18)],
        [(-0.06, -0.05, 0.04, 1.42), (-0.125, -0.065, -0.05, 1.30), (-0.16, -0.075, -0.16, 0.82), (-0.175, -0.085, -0.25, 0.18)],
        [(-0.07, 0.0, 0.035, 1.48), (-0.138, 0.0, -0.06, 1.32), (-0.172, 0.0, -0.17, 0.85), (-0.185, 0.0, -0.26, 0.18)],
        [(-0.06, 0.05, 0.04, 1.42), (-0.125, 0.065, -0.05, 1.30), (-0.16, 0.075, -0.16, 0.82), (-0.175, 0.085, -0.25, 0.18)],
        [(-0.04, 0.09, 0.05, 1.32), (-0.10, 0.11, -0.04, 1.22), (-0.135, 0.118, -0.14, 0.80), (-0.15, 0.125, -0.23, 0.18)],
    ]
    for i, pts in enumerate(back_locks):
        wpts = [(*p(dx, dy, dz), r) for (dx, dy, dz, r) in pts]
        lk = _make_ribbon_curve(f'H_Hair_Back_{i:02d}', wpts, hair_prof, 1.12, 0.0)
        _bind_bone(lk, arm, 'hair_back', col, mats['hair'])

    # High Topknot Bun (Búi Củ Tỏi) + Cloth Band + Diagonal Wooden Hairpin (Trâm Gỗ)
    bun = _ellipsoid_obj('H_Topknot_Bun', p(-0.036, 0.0, 0.156), (0.056, 0.054, 0.050), (0, -14, 0), subdiv=3)
    _bind_bone(bun, arm, 'head', col, mats['hair'])
    tie = _ellipsoid_obj('H_Topknot_Tie', p(-0.032, 0.0, 0.128), (0.056, 0.054, 0.017), (0, -14, 0), subdiv=2)
    _bind_bone(tie, arm, 'head', col, mats['ivory_cloth'])
    pin = _tube_obj('H_Hairpin', [(Vector(p(-0.030, -0.110, 0.134)), 0.0062), (Vector(p(-0.042, 0.100, 0.180)), 0.0034)], 8, subsurf=1)
    _bind_bone(pin, arm, 'head', col, mats['wood'])

    # Two Graceful S-Curved Flowing Cloth Hair Ribbons (draping elegantly downward-back!)
    r1 = _make_ribbon_curve(
        'H_HairRibbon_1',
        [(*p(-0.048, -0.026, 0.124), 0.55), (*p(-0.13, -0.044, 0.092), 0.72), (*p(-0.22, -0.055, 0.038), 0.65), (*p(-0.30, -0.062, 0.012), 0.32)],
        hair_prof, 0.65, math.radians(82),
    )
    _bind_bone(r1, arm, 'ribbon_1', col, mats['ivory_cloth'])
    r2 = _make_ribbon_curve(
        'H_HairRibbon_2',
        [(*p(-0.052, 0.022, 0.118), 0.52), (*p(-0.12, 0.036, 0.066), 0.68), (*p(-0.20, 0.046, 0.002), 0.60), (*p(-0.27, 0.054, -0.042), 0.30)],
        hair_prof, 0.60, math.radians(82),
    )
    _bind_bone(r2, arm, 'ribbon_2', col, mats['ivory_cloth'])


def _build_torso_robe_and_belt(arm: bpy.types.Object, col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build smooth Armature-deforming Layered Indigo Bố Y Robe + Brown Apron + Crossed Collar + Patches + Rope Belt."""
    def torso_weights(co: Vector) -> dict[str, float]:
        z = co.z
        if z < 0.86:
            # Lower tunic flaps follow pelvis + slight leg stride blend!
            side_w = min(0.45, max(0.0, (0.86 - z) / 0.28) * 0.45)
            leg_b = 'thigh_R' if co.y < 0.0 else 'thigh_L'
            return {'pelvis': 1.0 - side_w, leg_b: side_w}
        if z < 1.04:
            t = (z - 0.86) / 0.18
            return {'pelvis': 1.0 - t, 'spine': t}
        if z < 1.24:
            t = (z - 1.04) / 0.20
            return {'spine': 1.0 - t, 'chest': t}
        return {'chest': 1.0}

    # 1. Ivory Inner Tunic V-Neck
    inner = _loft_obj(
        'H_Inner_IvoryTunic',
        [
            (Vector((0.0, 0.0, 1.15)), 0.112, 0.158),
            (Vector((0.010, 0.0, 1.32)), 0.125, 0.178),
            (Vector((0.005, 0.0, 1.41)), 0.088, 0.115),
        ],
        16, subsurf=2,
    )
    _bind_armature_weights(inner, arm, torso_weights, col, mats['ivory_cloth'])

    # 2. Outer Faded Indigo Bố Y Robe (sculpted shoulders -> athletic cinched waist -> frayed ragged lower tunic!)
    robe = _loft_obj(
        'H_Indigo_Robe',
        [
            (Vector((0.0, 0.0, 0.56)), 0.172, 0.215),   # ragged flared bottom hem
            (Vector((0.0, 0.0, 0.72)), 0.152, 0.194),
            (Vector((0.0, 0.0, 0.90)), 0.120, 0.156),   # cinched waist
            (Vector((0.004, 0.0, 1.06)), 0.128, 0.176),
            (Vector((0.012, 0.0, 1.24)), 0.142, 0.208),  # athletic chest
            (Vector((0.005, 0.0, 1.38)), 0.122, 0.215),  # crisp shoulders
            (Vector((-0.005, 0.0, 1.41)), 0.082, 0.124),
        ],
        22, cap_bot=False, fold_amp=0.042, fold_freq=6, ragged_bot=True, subsurf=2,
    )
    _bind_armature_weights(robe, arm, torso_weights, col, mats['indigo_robe'])

    # Crisp Crossed V-Collar Lapels (dark indigo trim + ivory under-lapel)
    lapel_r = _make_ribbon_curve(
        'H_Lapel_R',
        [(0.025, -0.088, 1.41, 1.0), (0.115, -0.052, 1.29, 1.1), (0.138, 0.028, 1.12, 1.1), (0.122, 0.085, 0.93, 0.9)],
        None, 0.015,
    )
    _bind_bone(lapel_r, arm, 'chest', col, mats['indigo_trim'])
    lapel_l = _make_ribbon_curve(
        'H_Lapel_L',
        [(0.025, 0.088, 1.41, 1.0), (0.118, 0.045, 1.28, 1.0), (0.134, -0.018, 1.15, 0.9)],
        None, 0.013,
    )
    _bind_bone(lapel_l, arm, 'chest', col, mats['ivory_cloth'])

    # 3. Earthy-Brown Overlapping Diagonal Front Apron & Lower Hanging Flap (deforms smoothly with spine/pelvis!)
    bm_ap = bmesh.new()
    rows_z = [0.55, 0.70, 0.88, 1.04, 1.20, 1.36]
    spans = [
        (-0.072, 0.115, 0.168),
        (-0.065, 0.122, 0.152),
        (-0.052, 0.128, 0.126),
        (-0.012, 0.158, 0.134),
        (0.026, 0.180, 0.144),
        (0.062, 0.166, 0.122),
    ]
    cols_u = 8
    gf, gb = [], []
    for rzi, (z, (y0, y1, xr)) in enumerate(zip(rows_z, spans)):
        rf, rb = [], []
        for ci in range(cols_u + 1):
            u = ci / cols_u
            y = y0 + (y1 - y0) * u
            ang = max(-1.1, min(1.1, y / 0.21))
            x = math.cos(ang) * xr + 0.010
            zz = z + (0.022 * math.sin(u * math.pi * 5.0) - 0.012 * (1.0 - abs(u - 0.5) * 2.0) if rzi == 0 else 0.0)
            rf.append(bm_ap.verts.new((x + 0.008, y, zz)))
            rb.append(bm_ap.verts.new((x - 0.005, y, zz)))
        gf.append(rf)
        gb.append(rb)
    for r in range(len(rows_z) - 1):
        for c in range(cols_u):
            bm_ap.faces.new([gf[r][c], gf[r][c + 1], gf[r + 1][c + 1], gf[r + 1][c]])
            bm_ap.faces.new([gb[r][c + 1], gb[r][c], gb[r + 1][c], gb[r + 1][c + 1]])
    for c in range(cols_u):
        bm_ap.faces.new([gb[0][c], gb[0][c + 1], gf[0][c + 1], gf[0][c]])
        bm_ap.faces.new([gf[-1][c], gf[-1][c + 1], gb[-1][c + 1], gb[-1][c]])
    for r in range(len(rows_z) - 1):
        bm_ap.faces.new([gb[r][0], gf[r][0], gf[r + 1][0], gb[r + 1][0]])
        bm_ap.faces.new([gf[r][-1], gb[r][-1], gb[r + 1][-1], gf[r + 1][-1]])
    bmesh.ops.recalc_face_normals(bm_ap, faces=bm_ap.faces)
    map_m = bpy.data.meshes.new('H_Brown_Apron')
    bm_ap.to_mesh(map_m)
    bm_ap.free()
    _smooth(map_m)
    o_ap = bpy.data.objects.new('H_Brown_Apron', map_m)
    _subsurf(o_ap, 1)
    _bind_armature_weights(o_ap, arm, torso_weights, col, mats['brown_apron'])

    # Stitched Fabric Patches with crisp white thread dashes!
    _patch_with_stitches('H_Patch_ChestL', (0.140, 0.088, 1.09), (0.012, 0.060, 0.068), (0, -6, 26), arm, 'spine', col, mats)
    _patch_with_stitches('H_Patch_HemR', (0.115, -0.145, 0.72), (0.012, 0.056, 0.058), (0, 6, -42), arm, 'pelvis', col, mats)

    # 4. Double-Helix Twisted Hemp Rope Belt + Central Knot + Hanging Rope Ends (bound to `pelvis`)
    cb = bpy.data.curves.new('H_Rope_Belt', type='CURVE')
    cb.dimensions = '3D'
    cb.bevel_depth = 0.0135
    cb.bevel_resolution = 3
    cb.resolution_u = 10
    for coil in range(2):
        sp = cb.splines.new('POLY')
        pts_n = 44
        sp.points.add(pts_n - 1)
        zb = 0.895 + coil * 0.028
        for i in range(pts_n):
            a = (i / (pts_n - 1)) * math.tau
            tw = 0.007 * math.sin(a * 12.0 + coil * math.pi)
            sp.points[i].co = (math.cos(a) * (0.136 + tw), math.sin(a) * (0.172 + tw), zb + 0.008 * math.cos(a * 12.0 + coil * math.pi), 1.0)
    ob = bpy.data.objects.new('H_Rope_Belt', cb)
    _bind_bone(ob, arm, 'pelvis', col, mats['rope'])

    knot = _ellipsoid_obj('H_Belt_Knot', (0.148, 0.045, 0.905), (0.024, 0.028, 0.022), (0, 0, 12), subdiv=2)
    _bind_bone(knot, arm, 'pelvis', col, mats['rope'])
    t1 = _make_ribbon_curve('H_Belt_Tail_1', [(0.148, 0.042, 0.895, 1.0), (0.165, 0.054, 0.80, 0.92), (0.172, 0.062, 0.71, 0.84)], None, 0.0105)
    _bind_bone(t1, arm, 'pelvis', col, mats['rope'])
    t2 = _make_ribbon_curve('H_Belt_Tail_2', [(0.148, 0.032, 0.892, 1.0), (0.162, 0.022, 0.81, 0.88), (0.168, 0.014, 0.74, 0.80)], None, 0.0095)
    _bind_bone(t2, arm, 'pelvis', col, mats['rope'])


def _build_arms_hands_and_sword(arm: bpy.types.Object, col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build sleek indigo sleeves, rolled ivory elbow cuffs, wrapped forearms, sculpted gripping hands & Ancient Iron Sword!"""
    for sgn, side in ((-1.0, 'R'), (1.0, 'L')):
        sh = Vector((0.0, sgn * 0.20, 1.37))
        mid_u = Vector((0.0, sgn * 0.22, 1.24))
        el = Vector((0.0, sgn * 0.24, 1.11))
        wr = Vector((0.04, sgn * 0.24, 0.87))

        # Seamless sculpted deltoid shoulder cap bridging torso robe cleanly into sleeve (0 ball-joint seam!)
        sh_cap = _ellipsoid_obj(f'H_ShoulderCap_{side}', (0.0, sgn * 0.185, 1.365), (0.095, 0.090, 0.082), (0, 0, 0), subdiv=2)
        _bind_bone(sh_cap, arm, f'shoulder_{side}', col, mats['indigo_robe'])

        # Tapered indigo short sleeve on upper arm
        slv = _tube_obj(f'H_Sleeve_Indigo_{side}', [(sh, 0.072), (mid_u, 0.075), (mid_u.lerp(el, 0.45), 0.079)], 14, subsurf=2)
        _bind_bone(slv, arm, f'upper_arm_{side}', col, mats['indigo_robe'])
        if side == 'R':
            _patch_with_stitches('H_Patch_ShoulderR', (0.005, -0.284, 1.26), (0.012, 0.056, 0.062), (0, 6, -90), arm, 'upper_arm_R', col, mats)

        # Rolled ivory inner sleeve around lower upper-arm & elbow joint
        iv1 = _tube_obj(f'H_Sleeve_IvoryU_{side}', [(mid_u, 0.056), (el, 0.062)], 12, subsurf=2)
        _bind_bone(iv1, arm, f'upper_arm_{side}', col, mats['ivory_cloth'])
        el_cap = _ellipsoid_obj(f'H_ElbowCap_{side}', (el.x, el.y, el.z), (0.058, 0.058, 0.058), (0, 0, 0), subdiv=2)
        _bind_bone(el_cap, arm, f'forearm_{side}', col, mats['ivory_cloth'])

        # Forearm skin core + rolled upper ivory cuff + 5 spiral cloth wrist wraps
        iv2 = _tube_obj(f'H_Sleeve_IvoryF_{side}', [(el, 0.058), (el.lerp(wr, 0.36), 0.052)], 12, subsurf=2)
        _bind_bone(iv2, arm, f'forearm_{side}', col, mats['ivory_cloth'])
        farm = _tube_obj(f'H_Forearm_{side}', [(el.lerp(wr, 0.30), 0.044), (wr, 0.036)], 10, subsurf=2)
        _bind_bone(farm, arm, f'forearm_{side}', col, mats['skin'])

        for wi in range(5):
            t = 0.36 + wi * 0.125
            pa = el.lerp(wr, t)
            pb = el.lerp(wr, t + 0.095)
            wb = _tube_obj(f'H_WristWrap_{side}_{wi}', [(pa, 0.045 - wi * 0.0014), (pb, 0.043 - wi * 0.0014)], 10, subsurf=1)
            _bind_bone(wb, arm, f'forearm_{side}', col, mats['legwrap'])

        # Sculpted Hand (palm + 4 curled fingers + thumb) bound cleanly to `hand_{side}`!
        palm_c = wr + Vector((0.015, 0.0, -0.045))
        palm = _ellipsoid_obj(f'H_HandPalm_{side}', (palm_c.x, palm_c.y, palm_c.z), (0.038, 0.022, 0.042), (0, 0, 0), subdiv=2)
        _bind_bone(palm, arm, f'hand_{side}', col, mats['skin'])
        for fi in range(4):
            fx_off = (fi - 1.5) * 0.015
            b0 = palm_c + Vector((fx_off, 0.0, -0.036))
            b1 = b0 + Vector((0.0, -sgn * 0.022, -0.018))
            b2 = b0 + Vector((0.0, -sgn * 0.034, 0.002))
            fg = _tube_obj(f'H_Finger_{side}_{fi}', [(b0, 0.0085), (b1, 0.0075), (b2, 0.0062)], 6, subsurf=1)
            _bind_bone(fg, arm, f'hand_{side}', col, mats['skin'])
        th = _tube_obj(
            f'H_Thumb_{side}',
            [(palm_c + Vector((0.026, -sgn * 0.012, -0.005)), 0.010), (palm_c + Vector((0.030, -sgn * 0.032, -0.032)), 0.0078)],
            6, subsurf=1,
        )
        _bind_bone(th, arm, f'hand_{side}', col, mats['skin'])

    # --- FORGED ANCIENT WUXIA IRON SWORD ("Thô Thiết Cổ Kiếm") bound to `sword` bone (child of `hand_R`!) ---
    # Bone `sword` starts at palm (0.06, -0.24, 0.82) pointing along +X to (0.88, -0.24, 0.82)
    sc = Vector((0.06, -0.24, 0.82))
    # Wrapped leather hilt (-0.11 .. +0.09 along X) + bronze pommel + crimson sword tassel!
    hilt = _tube_obj('H_Sword_Hilt', [(sc + Vector((-0.11, 0, 0)), 0.017), (sc + Vector((0.09, 0, 0)), 0.018)], 10, subsurf=1)
    _bind_bone(hilt, arm, 'sword', col, mats['leather'])
    pom = _ellipsoid_obj('H_Sword_Pommel', (sc.x - 0.125, sc.y, sc.z), (0.022, 0.022, 0.022), (0, 0, 0), subdiv=2)
    _bind_bone(pom, arm, 'sword', col, mats['bronze'])
    tassel = _make_ribbon_curve(
        'H_Sword_Tassel',
        [(sc.x - 0.14, sc.y, sc.z, 0.6), (sc.x - 0.21, sc.y, sc.z - 0.03, 1.0), (sc.x - 0.28, sc.y, sc.z - 0.06, 0.55)],
        None, 0.011,
    )
    _bind_bone(tassel, arm, 'sword', col, mats['tassel_red'])

    # Winged Bronze Crossguard (Kiếm Cách) + Bronze Habaki Collar
    guard = _ellipsoid_obj('H_Sword_Guard', (sc.x + 0.095, sc.y, sc.z), (0.020, 0.030, 0.082), (0, 0, 0), subdiv=2)
    _bind_bone(guard, arm, 'sword', col, mats['bronze'])
    habaki = _ellipsoid_obj('H_Sword_Habaki', (sc.x + 0.122, sc.y, sc.z), (0.024, 0.016, 0.035), (0, 0, 0), subdiv=1)
    _bind_bone(habaki, arm, 'sword', col, mats['bronze'])

    # Sculpted Double-Edged Tapered Steel Blade with Diamond Cross-Section & Central Fuller Ridge!
    bm_bl = bmesh.new()
    # Profile slices along X from +0.10 to +0.96 (blade length = 86cm — bold, crisp silhouette in side-scrolling!)
    slices = [
        (0.10, 0.012, 0.030),
        (0.45, 0.010, 0.026),
        (0.78, 0.008, 0.021),
        (0.90, 0.005, 0.012),
    ]
    rings_b = []
    for bx, wy, wz in slices:
        # Diamond cross section: top edge (+Z), right ridge (+Y), bottom edge (-Z), left ridge (-Y)
        r = [
            bm_bl.verts.new((sc.x + bx, sc.y, sc.z + wz)),
            bm_bl.verts.new((sc.x + bx, sc.y + wy, sc.z)),
            bm_bl.verts.new((sc.x + bx, sc.y, sc.z - wz)),
            bm_bl.verts.new((sc.x + bx, sc.y - wy, sc.z)),
        ]
        rings_b.append(r)
    tip_v = bm_bl.verts.new((sc.x + 0.98, sc.y, sc.z))
    for k in range(len(rings_b) - 1):
        for i in range(4):
            ni = (i + 1) % 4
            bm_bl.faces.new([rings_b[k][i], rings_b[k][ni], rings_b[k + 1][ni], rings_b[k + 1][i]])
    for i in range(4):
        ni = (i + 1) % 4
        bm_bl.faces.new([rings_b[-1][i], rings_b[-1][ni], tip_v])
    bm_bl.faces.new(list(reversed(rings_b[0])))
    bmesh.ops.recalc_face_normals(bm_bl, faces=bm_bl.faces)
    m_bl = bpy.data.meshes.new('H_Sword_Blade')
    bm_bl.to_mesh(m_bl)
    bm_bl.free()
    o_bl = bpy.data.objects.new('H_Sword_Blade', m_bl)
    _bind_bone(o_bl, arm, 'sword', col, mats['steel_blade'])


def _build_legs_and_sandals(arm: bpy.types.Object, col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build pelvis, baggy charcoal trousers with knee patches, spiral calf xà cạp, and braided straw sandals."""
    pelv = _ellipsoid_obj('H_Pelvis', (0.0, 0.0, 0.85), (0.125, 0.172, 0.115), (0, 0, 0), subdiv=2)
    _bind_bone(pelv, arm, 'pelvis', col, mats['trousers'])

    for sgn, side in ((-1.0, 'R'), (1.0, 'L')):
        hip = Vector((0.0, sgn * 0.105, 0.88))
        knee = Vector((0.02, sgn * 0.115, 0.48))
        ankle = Vector((0.0, sgn * 0.115, 0.08))

        # Baggy charcoal trousers puffing nicely over the calf leg-wraps
        tr = _loft_obj(
            f'H_Trouser_{side}',
            [
                (knee + Vector((0.0, 0.0, -0.04)), 0.084, 0.082),
                (knee + Vector((0.008, 0.0, 0.03)), 0.108, 0.104),
                (hip.lerp(knee, 0.52), 0.114, 0.108),
                (hip, 0.106, 0.102),
            ],
            16, fold_amp=0.055, fold_freq=5, subsurf=2,
        )
        _bind_bone(tr, arm, f'thigh_{side}', col, mats['trousers'])
        # Smooth knee joint cap so bent knees never show seams!
        kcap = _ellipsoid_obj(f'H_KneeCap_{side}', (knee.x, knee.y, knee.z), (0.082, 0.080, 0.075), (0, 0, 0), subdiv=2)
        _bind_bone(kcap, arm, f'thigh_{side}', col, mats['trousers'])

        # Stitched knee patch
        _patch_with_stitches(f'H_Patch_Knee_{side}', (knee.x + 0.090, knee.y, knee.z + 0.03), (0.012, 0.058, 0.062), (0, 8, 0), arm, f'thigh_{side}', col, mats)

        # Calf core + 7 overlapping diagonal cloth leg-wraps (`xà cạp`)
        calf = _tube_obj(f'H_Calf_{side}', [(knee, 0.066), (knee.lerp(ankle, 0.5), 0.058), (ankle, 0.044)], 12, subsurf=2)
        _bind_bone(calf, arm, f'shin_{side}', col, mats['legwrap'])
        for bi in range(7):
            t = 0.06 + bi * 0.135
            pa = ankle.lerp(knee, t)
            pb = ankle.lerp(knee, t + 0.105)
            rad = 0.050 + 0.022 * t + (0.004 if bi % 2 == 0 else -0.002)
            band = _tube_obj(f'H_LegWrap_{side}_{bi}', [(pa, rad), (pb, rad * 1.03)], 12, subsurf=1)
            _bind_bone(band, arm, f'shin_{side}', col, mats['legwrap'])

        # Woven Straw Sandal (`dép rơm`) resting cleanly at Z = 0.00!
        fc = Vector((ankle.x + 0.055, ankle.y, 0.0))
        sole = _ellipsoid_obj(f'H_SandalSole_{side}', (fc.x, fc.y, 0.018), (0.132, 0.064, 0.019), (0, 0, 0), subdiv=3)
        _bind_bone(sole, arm, f'foot_{side}', col, mats['straw'])
        sock = _ellipsoid_obj(f'H_FootWrap_{side}', (fc.x - 0.01, fc.y, 0.048), (0.108, 0.052, 0.036), (0, 8, 0), subdiv=2)
        _bind_bone(sock, arm, f'foot_{side}', col, mats['ivory_cloth'])
        for si, lpts in enumerate([
            [(fc.x + 0.11, fc.y, 0.028), (fc.x + 0.04, fc.y + 0.052, 0.064), (fc.x - 0.06, fc.y + 0.048, 0.056)],
            [(fc.x + 0.11, fc.y, 0.028), (fc.x + 0.04, fc.y - 0.052, 0.064), (fc.x - 0.06, fc.y - 0.048, 0.056)],
            [(fc.x - 0.07, fc.y - 0.048, 0.068), (fc.x - 0.01, fc.y, 0.088), (fc.x - 0.07, fc.y + 0.048, 0.068)],
        ]):
            st = _make_ribbon_curve(f'H_SandalStrap_{side}_{si}', [(*pt, 1.0) for pt in lpts], None, 0.0085)
            _bind_bone(st, arm, f'foot_{side}', col, mats['rope'])


def _build_gear_and_props(arm: bpy.types.Object, col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Build woven bamboo backpack + rolled straw mat + hanging cloth bundle + gourd + pouch + square-hole bronze coin + wooden scabbard."""
    # 1. WOVEN BAMBOO BACKPACK (`gùi mây tre`, bound to `backpack` bone)
    bp_c = Vector((-0.22, 0.0, 1.18))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= 0.21
        v.co.y *= 0.33
        v.co.z *= 0.40
        if v.co.z < 0:
            v.co.x *= 0.84
            v.co.y *= 0.86
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.042, segments=3, affect='EDGES', clamp_overlap=True)
    mbp = bpy.data.meshes.new('H_Bamboo_Backpack')
    bm.to_mesh(mbp)
    bm.free()
    _smooth(mbp)
    obp = bpy.data.objects.new('H_Bamboo_Backpack', mbp)
    obp.location = bp_c
    obp.rotation_euler = (0, math.radians(-8), 0)
    _bind_bone(obp, arm, 'backpack', col, mats['straw'])

    for sy in (-0.125, 0.125):
        rib = _tube_obj(f'H_Pack_Rib_{sy:+.2f}', [(bp_c + Vector((-0.09, sy, -0.23)), 0.014), (bp_c + Vector((-0.11, sy, 0.21)), 0.014)], 8, subsurf=1)
        _bind_bone(rib, arm, 'backpack', col, mats['wood'])

    # Wide shoulder straps wrapping over chest (`chest` bone)
    for sgn, sn in ((-1.0, 'R'), (1.0, 'L')):
        st = _make_ribbon_curve(
            f'H_Pack_Strap_{sn}',
            [(-0.14, sgn * 0.13, 1.38, 1.0), (0.02, sgn * 0.150, 1.41, 1.05), (0.128, sgn * 0.142, 1.24, 1.0), (0.115, sgn * 0.150, 1.04, 0.95), (-0.14, sgn * 0.13, 0.98, 0.95)],
            None, 0.017,
        )
        _bind_bone(st, arm, 'chest', col, mats['patch_tan'])

    # Rolled Straw Mat (`chiếu cói cuộn tròn`) lashed across top of backpack with concentric spiral end facing camera (-Y)!
    mp = Vector((-0.20, -0.02, 1.45))
    mr = Euler((math.radians(90.0), math.radians(-10.0), 0.0), 'XYZ')
    bm_m = bmesh.new()
    bmesh.ops.create_cone(bm_m, cap_ends=True, cap_tris=False, segments=22, radius1=0.090, radius2=0.088, depth=0.46)
    bmesh.ops.bevel(bm_m, geom=[e for e in bm_m.edges if abs(e.verts[0].co.z) > 0.21], offset=0.012, segments=2, affect='EDGES', clamp_overlap=True)
    mm = bpy.data.meshes.new('H_Rolled_StrawMat')
    bm_m.to_mesh(mm)
    bm_m.free()
    _smooth(mm)
    om = bpy.data.objects.new('H_Rolled_StrawMat', mm)
    om.location = mp
    om.rotation_euler = mr
    _bind_bone(om, arm, 'backpack', col, mats['straw'])

    rmat_tf = Matrix.Translation(mp) @ mr.to_matrix().to_4x4()
    sp_pts = []
    for i in range(30):
        t = i / 29.0
        a = t * math.tau * 2.6
        rad = 0.008 + t * 0.068
        pt = rmat_tf @ Vector((math.cos(a) * rad, math.sin(a) * rad, 0.233))
        sp_pts.append((pt.x, pt.y, pt.z, 1.0))
    sp_obj = _make_ribbon_curve('H_Mat_Spiral', sp_pts, None, 0.0055)
    _bind_bone(sp_obj, arm, 'backpack', col, mats['wood_dark'])
    for ryo in (-0.11, 0.11):
        tpts = [(*(rmat_tf @ Vector((math.cos(i / 17 * math.tau) * 0.095, math.sin(i / 17 * math.tau) * 0.095, ryo))), 1.0) for i in range(18)]
        _bind_bone(_make_ribbon_curve(f'H_Mat_Tie_{ryo:+.2f}', tpts, None, 0.0085), arm, 'backpack', col, mats['rope'])

    # Curved Stick + Hanging Cloth Bundle (`tay nải vải`) on right/camera side of pack!
    stk = _tube_obj('H_Pack_Stick', [(Vector((-0.20, -0.18, 0.94)), 0.013), (Vector((-0.23, -0.23, 1.22)), 0.014), (Vector((-0.26, -0.26, 1.38)), 0.010)], 8, subsurf=1)
    _bind_bone(stk, arm, 'backpack', col, mats['wood'])
    bnd = _loft_obj(
        'H_Cloth_Bundle',
        [
            (Vector((-0.27, -0.27, 1.08)), 0.052, 0.052),
            (Vector((-0.28, -0.28, 1.15)), 0.084, 0.080),
            (Vector((-0.27, -0.27, 1.23)), 0.068, 0.066),
            (Vector((-0.26, -0.26, 1.28)), 0.020, 0.020),
            (Vector((-0.26, -0.26, 1.315)), 0.034, 0.028),
        ],
        14, fold_amp=0.06, fold_freq=5, subsurf=2,
    )
    _bind_bone(bnd, arm, 'backpack', col, mats['pouch'])

    # 2. GLOSSY WOODEN GOURD (`hồ lô`) + CLOTH POUCH + SQUARE-HOLE BRONZE COIN (bound to swinging `gourd` bone!)
    gc = Vector((0.04, -0.22, 0.87))
    gourd = _loft_obj(
        'H_Wooden_Gourd',
        [
            (gc + Vector((0.0, -0.03, -0.165)), 0.030, 0.030),
            (gc + Vector((0.0, -0.04, -0.125)), 0.072, 0.072),
            (gc + Vector((0.0, -0.03, -0.075)), 0.064, 0.064),
            (gc + Vector((0.0, -0.02, -0.045)), 0.032, 0.032),
            (gc + Vector((0.0, -0.01, -0.008)), 0.048, 0.048),
            (gc + Vector((0.0, 0.0, 0.024)), 0.018, 0.018),
        ],
        16, subsurf=2,
    )
    _bind_bone(gourd, arm, 'gourd', col, mats['gourd'])
    cork = _ellipsoid_obj('H_Gourd_Cork', (gc.x, gc.y, gc.z + 0.035), (0.015, 0.015, 0.016), (0, 0, 0), subdiv=1)
    _bind_bone(cork, arm, 'gourd', col, mats['wood_dark'])
    gcord = _ellipsoid_obj('H_Gourd_Cord', (gc.x, gc.y - 0.02, gc.z - 0.045), (0.038, 0.038, 0.008), (0, 0, 0), subdiv=2)
    _bind_bone(gcord, arm, 'gourd', col, mats['rope'])

    pouch = _loft_obj(
        'H_Waist_Pouch',
        [
            (Vector((0.125, -0.165, 0.74)), 0.040, 0.042),
            (Vector((0.132, -0.172, 0.79)), 0.058, 0.060),
            (Vector((0.128, -0.165, 0.845)), 0.045, 0.048),
            (Vector((0.122, -0.155, 0.875)), 0.020, 0.020),
            (Vector((0.120, -0.152, 0.895)), 0.030, 0.028),
        ],
        14, fold_amp=0.07, fold_freq=6, subsurf=2,
    )
    _bind_bone(pouch, arm, 'gourd', col, mats['pouch'])

    # Ancient Round Bronze Coin with TRUE SQUARE CENTER HOLE
    cc = Vector((0.148, -0.160, 0.688))
    bmc = bmesh.new()
    segs = 24
    ro, rs, tk = 0.032, 0.0115, 0.007
    of, ob, inf, inb = [], [], [], []
    for i in range(segs):
        a = (i / segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        m = max(abs(ca), abs(sa), 1e-6)
        ix, iy = (ca / m) * rs, (sa / m) * rs
        ox, oy = ca * ro, sa * ro
        of.append(bmc.verts.new((ox, -tk * 0.5, oy)))
        ob.append(bmc.verts.new((ox, tk * 0.5, oy)))
        inf.append(bmc.verts.new((ix, -tk * 0.5, iy)))
        inb.append(bmc.verts.new((ix, tk * 0.5, iy)))
    for i in range(segs):
        ni = (i + 1) % segs
        bmc.faces.new([inf[i], of[i], of[ni], inf[ni]])
        bmc.faces.new([ob[i], inb[i], inb[ni], ob[ni]])
        bmc.faces.new([of[i], ob[i], ob[ni], of[ni]])
        bmc.faces.new([inb[i], inf[i], inf[ni], inb[ni]])
    bmesh.ops.recalc_face_normals(bmc, faces=bmc.faces)
    mc = bpy.data.meshes.new('H_Bronze_Coin')
    bmc.to_mesh(mc)
    bmc.free()
    _smooth(mc)
    oc = bpy.data.objects.new('H_Bronze_Coin', mc)
    oc.location = cc
    _bind_bone(oc, arm, 'gourd', col, mats['bronze'])

    # 3. EMPTY WOODEN SCABBARD slung diagonally at back-left hip (`scabbard` bone)
    sc_a = Vector((0.05, 0.16, 0.90))
    sc_b = Vector((-0.56, 0.20, 0.64))
    scab = _tube_obj('H_Scabbard', [(sc_b, 0.020), (sc_b.lerp(sc_a, 0.5), 0.026), (sc_a, 0.030)], 10, subsurf=2)
    _bind_bone(scab, arm, 'scabbard', col, mats['wood_dark'])
    chape = _tube_obj('H_Scabbard_Chape', [(sc_b - (sc_a - sc_b).normalized() * 0.04, 0.011), (sc_b + (sc_a - sc_b).normalized() * 0.07, 0.023)], 10, subsurf=1)
    _bind_bone(chape, arm, 'scabbard', col, mats['bronze'])
    collar = _tube_obj('H_Scabbard_Collar', [(sc_a - (sc_a - sc_b).normalized() * 0.05, 0.032), (sc_a, 0.033)], 10, subsurf=1)
    _bind_bone(collar, arm, 'scabbard', col, mats['bronze'])


def build_rigged_mortal_hero(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> bpy.types.Object:
    """Build complete sculpted & rigged Phàm Nhân 'Tân Thủ' and return Armature `Hero_Rig`."""
    arm = build_armature(col)
    _build_legs_and_sandals(arm, col, mats)
    _build_torso_robe_and_belt(arm, col, mats)
    _build_arms_hands_and_sword(arm, col, mats)
    _build_sculpted_head_and_hair(arm, col, mats)
    _build_gear_and_props(arm, col, mats)
    return arm
