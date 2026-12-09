"""7 Side-Scrolling Martial Combat Animations (72 frames @ 16 FPS) for Phàm Nhân 'Tân Thủ' (`Hero_Rig`).

Coordinate & Bone-Roll Reference (guaranteed by `hero_rig_and_mesh.py`):
- Spine/Pelvis/Chest/Head/Backpack: +rot_x = lean FORWARD (+X), -rot_x = lean BACK (-X);
  -rot_y = open chest TOWARD camera (-Y), +rot_y = turn away (+Y);
  pelvis.location = (dy_world, dz_world, dx_world).
- Downward limbs (thigh/shin/upper_arm/forearm/hand/hair_back/gourd):
  +rot_x = swing FORWARD (+X) / UP, -rot_x = swing BACKWARD (-X) (natural knee bend!);
  -rot_z = swing OUT toward camera (-Y), +rot_z = swing IN/AWAY (+Y).
- Forward horizontal bones (foot/sword):
  +rot_x = pitch tip UP (+Z), -rot_x = pitch tip DOWN (-Z);
  +rot_z = sweep AWAY (+Y), -rot_z = sweep TOWARD camera (-Y).
- Backward horizontal bones (ribbon_1/ribbon_2/scabbard):
  +rot_x = droop DOWN, -rot_x = whip UP horizontally!
"""

from __future__ import annotations
import math
import bpy
from mathutils import Vector

ANIM_CLIPS = [
    {"name": "idle",    "label": "Đứng Thủ Kiếm",    "start": 1,  "count": 12, "fps": 14, "loop": True,  "hit_frames": []},
    {"name": "run",     "label": "Chạy Kinh Công",   "start": 13, "count": 12, "fps": 18, "loop": True,  "hit_frames": []},
    {"name": "jump",    "label": "Khinh Công Nhảy",  "start": 25, "count": 8,  "fps": 15, "loop": False, "hit_frames": []},
    {"name": "attack1", "label": "Hoành Trảm",       "start": 33, "count": 10, "fps": 18, "loop": False, "hit_frames": [36, 37, 38]},
    {"name": "attack2", "label": "Thượng Long Trảm", "start": 43, "count": 10, "fps": 18, "loop": False, "hit_frames": [46, 47, 48]},
    {"name": "attack3", "label": "Phá Thiên Trảm",   "start": 53, "count": 12, "fps": 18, "loop": False, "hit_frames": [58, 59, 60]},
    {"name": "dash",    "label": "Thuấn Bộ Lướt",    "start": 65, "count": 8,  "fps": 18, "loop": False, "hit_frames": []},
]


def _rad(deg: float) -> float:
    return math.radians(deg)


def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def _eval_keyframes(t: float, keys: list[tuple[float, dict[str, tuple[float, float, float]]]]) -> dict[str, tuple[float, float, float]]:
    """Interpolate dict of bone -> (rx, ry, rz) degrees smoothly across normalized t in [0, 1]."""
    if t <= keys[0][0]:
        return dict(keys[0][1])
    if t >= keys[-1][0]:
        return dict(keys[-1][1])
    for i in range(len(keys) - 1):
        t0, d0 = keys[i]
        t1, d1 = keys[i + 1]
        if t0 <= t <= t1:
            u = _smoothstep((t - t0) / max(1e-6, t1 - t0))
            all_keys = set(d0.keys()) | set(d1.keys())
            out: dict[str, tuple[float, float, float]] = {}
            for k in all_keys:
                v0 = d0.get(k, (0.0, 0.0, 0.0))
                v1 = d1.get(k, (0.0, 0.0, 0.0))
                out[k] = (_lerp(v0[0], v1[0], u), _lerp(v0[1], v1[1], u), _lerp(v0[2], v1[2], u))
            return out
    return dict(keys[-1][1])


def _reset_pose(arm: bpy.types.Object) -> None:
    for pb in arm.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)


def _apply_pose_dict(arm: bpy.types.Object, rots_deg: dict[str, tuple[float, float, float]], pelvis_world_dx_dz: tuple[float, float] = (0.0, 0.0)) -> None:
    _reset_pose(arm)
    dx, dz = pelvis_world_dx_dz
    # pelvis local axes: X=world +Y, Y=world +Z, Z=world +X
    arm.pose.bones['pelvis'].location = (0.0, dz, dx)
    for bname, (rx, ry, rz) in rots_deg.items():
        if bname in arm.pose.bones:
            arm.pose.bones[bname].rotation_euler = (_rad(rx), _rad(ry), _rad(rz))


def _pose_idle(k: int, n: int) -> tuple[dict[str, tuple[float, float, float]], tuple[float, float]]:
    """Heroic Wuxia martial ready stance with calm breathing & flowing wind ribbons."""
    ph = (k / n) * math.tau
    br = math.sin(ph)
    br2 = math.sin(ph - 0.8)
    wind = math.sin(ph - 1.1)

    rots = {
        'pelvis':      (4.0 + br * 1.2, -10.0, 0.0),
        'spine':       (5.0 + br * 1.5, -5.0, 0.0),
        'chest':       (4.0 + br * 1.8, -6.0, 0.0),
        'neck':        (-4.0, 5.0, 0.0),
        'head':        (-5.0 - br * 1.4, 8.0, 0.0),

        # Heroic martial wide stance: Left leg forward, Right leg planted slightly back
        'thigh_L':     (20.0 + br * 1.5, 4.0, 5.0),
        'shin_L':      (-24.0 - br * 2.0, 0.0, 0.0),
        'foot_L':      (4.0, 0.0, 0.0),

        'thigh_R':     (-14.0 + br * 1.0, -5.0, -6.0),
        'shin_R':      (-14.0 - br * 1.5, 0.0, 0.0),
        'foot_R':      (22.0, 0.0, 0.0),

        # Right sword-arm poised crisply forward-down-out so entire forged sword blade reads cleanly!
        'shoulder_R':  (0.0, 0.0, -4.0),
        'upper_arm_R': (18.0 + br * 2.5, -8.0, -16.0),
        'forearm_R':   (32.0 + br2 * 2.0, 0.0, 4.0),
        'hand_R':      (8.0, 0.0, 0.0),
        'sword':       (18.0 + br2 * 1.5, 0.0, 4.0),

        # Left arm held forward in classic Wuxia sword-finger guard (`kiếm quyết`)!
        'shoulder_L':  (0.0, 0.0, 4.0),
        'upper_arm_L': (42.0 - br * 2.5, 8.0, 12.0),
        'forearm_L':   (58.0 + br2 * 2.5, 0.0, -14.0),
        'hand_L':      (15.0, 0.0, -8.0),

        # Secondary cloth/hair/gear sinusoidal breeze
        'hair_back':   (-8.0 - wind * 5.0, 0.0, 0.0),
        'ribbon_1':    (6.0 - wind * 8.0, 0.0, wind * 5.0),
        'ribbon_2':    (12.0 - math.sin(ph - 1.7) * 9.0, 0.0, -wind * 5.0),
        'backpack':    (-2.0 + br * 1.5, 0.0, 0.0),
        'gourd':       (-3.0 + br2 * 3.0, 0.0, -4.0),
        'scabbard':    (4.0 + br * 1.5, 0.0, 0.0),
    }
    return rots, (0.0, -0.038 + br * 0.014)


def _pose_run(k: int, n: int) -> tuple[dict[str, tuple[float, float, float]], tuple[float, float]]:
    """Dynamic athletic Side-Scrolling Wuxia sprint (12-frame seamless cycle)."""
    ph = (k / n) * math.tau
    s = math.sin(ph)
    c = math.cos(ph)
    bounce = -abs(math.cos(ph)) * 0.085 - 0.035

    # Right & Left opposite stride cycles
    th_L = 8.0 + 48.0 * s
    sh_L = -42.0 - 42.0 * max(0.0, -c) - 10.0 * max(0.0, s)
    ft_L = -10.0 - 22.0 * max(0.0, -s) + 12.0 * max(0.0, c)

    th_R = 8.0 - 48.0 * s
    sh_R = -42.0 - 42.0 * max(0.0, c) - 10.0 * max(0.0, -s)
    ft_R = -10.0 - 22.0 * max(0.0, s) + 12.0 * max(0.0, -c)

    # Left arm pumps strongly opposite to Left leg; Right sword-arm trails stylishly back-low!
    ua_L = 12.0 - 46.0 * s
    fa_L = 62.0 + 22.0 * max(0.0, -s)

    ua_R = -32.0 + 16.0 * s
    fa_R = 26.0 + 12.0 * c

    rots = {
        'pelvis':      (12.0, -8.0 + s * 8.0, 0.0),
        'spine':       (14.0, -6.0 - s * 6.0, 0.0),
        'chest':       (10.0, -6.0 - s * 10.0, 0.0),
        'neck':        (-12.0, 6.0, 0.0),
        'head':        (-16.0 + abs(s) * 3.0, 10.0, 0.0),

        'thigh_L':     (th_L, 0.0, 4.0),
        'shin_L':      (sh_L, 0.0, 0.0),
        'foot_L':      (ft_L, 0.0, 0.0),

        'thigh_R':     (th_R, 0.0, -4.0),
        'shin_R':      (sh_R, 0.0, 0.0),
        'foot_R':      (ft_R, 0.0, 0.0),

        'shoulder_L':  (0.0, 0.0, 5.0),
        'upper_arm_L': (ua_L, 4.0, 12.0),
        'forearm_L':   (fa_L, 0.0, -8.0),
        'hand_L':      (10.0, 0.0, 0.0),

        'shoulder_R':  (0.0, 0.0, -6.0),
        'upper_arm_R': (ua_R, -12.0, -22.0),
        'forearm_R':   (fa_R, 0.0, 0.0),
        'hand_R':      (-14.0, 0.0, 0.0),
        # Trailing sword pointed back-down cleanly like Dead Cells / Wuxia anime sprint!
        'sword':       (-135.0 + s * 8.0, 0.0, -8.0),

        # Streaming wind-swept hair, ribbons & bobbing gear!
        'hair_back':   (-36.0 - abs(c) * 10.0, 0.0, 0.0),
        'ribbon_1':    (-10.0 - math.sin(ph * 2.0 - 0.6) * 10.0, 0.0, 6.0),
        'ribbon_2':    (-4.0 - math.sin(ph * 2.0 - 1.4) * 12.0, 0.0, -6.0),
        'backpack':    (-8.0 + abs(c) * 6.0, 0.0, 0.0),
        'gourd':       (-24.0 - s * 14.0, 0.0, -8.0),
        'scabbard':    (-16.0 + abs(s) * 8.0, 0.0, 0.0),
    }
    return rots, (0.04, bounce)


def _pose_jump(k: int, n: int) -> tuple[dict[str, tuple[float, float, float]], tuple[float, float]]:
    """Khinh Công Jump: Crouch anticipation -> soaring martial tuck -> poised landing."""
    t = k / max(1, n - 1)
    keys = [
        (0.00, {  # f25: Crouch spring
            'pelvis': (18, -10, 0), 'spine': (14, -6, 0), 'chest': (10, -6, 0), 'head': (-24, 10, 0),
            'thigh_L': (52, 0, 6), 'shin_L': (-82, 0, 0), 'foot_L': (28, 0, 0),
            'thigh_R': (28, 0, -6), 'shin_R': (-68, 0, 0), 'foot_R': (36, 0, 0),
            'upper_arm_R': (-28, 0, -18), 'forearm_R': (35, 0, 0), 'sword': (-20, 0, -10),
            'upper_arm_L': (48, 0, 14), 'forearm_L': (75, 0, -10),
            'hair_back': (-12, 0, 0), 'ribbon_1': (12, 0, 0), 'ribbon_2': (18, 0, 0), 'gourd': (-10, 0, -6),
        }),
        (0.28, {  # f27: Launch rise
            'pelvis': (-4, -12, 0), 'spine': (-4, -6, 0), 'chest': (-4, -6, 0), 'head': (6, 12, 0),
            'thigh_L': (62, 0, 6), 'shin_L': (-95, 0, 0), 'foot_L': (-25, 0, 0),
            'thigh_R': (-22, 0, -6), 'shin_R': (-28, 0, 0), 'foot_R': (-35, 0, 0),
            'upper_arm_R': (68, -10, -24), 'forearm_R': (42, 0, 0), 'sword': (35, 0, 8),
            'upper_arm_L': (95, 0, 18), 'forearm_L': (48, 0, -12),
            'hair_back': (-22, 0, 0), 'ribbon_1': (26, 0, 0), 'ribbon_2': (32, 0, 0), 'gourd': (-18, 0, -8),
        }),
        (0.57, {  # f29: Airborne martial apex tuck
            'pelvis': (10, -14, 0), 'spine': (8, -6, 0), 'chest': (6, -6, 0), 'head': (-12, 14, 0),
            'thigh_L': (74, 0, 8), 'shin_L': (-105, 0, 0), 'foot_L': (-20, 0, 0),
            'thigh_R': (-8, 0, -8), 'shin_R': (-68, 0, 0), 'foot_R': (-28, 0, 0),
            'upper_arm_R': (46, -10, -26), 'forearm_R': (48, 0, 0), 'sword': (24, 0, 10),
            'upper_arm_L': (65, 0, 22), 'forearm_L': (68, 0, -15),
            'hair_back': (-48, 0, 0), 'ribbon_1': (-18, 0, 0), 'ribbon_2': (-10, 0, 0), 'gourd': (-26, 0, -12),
        }),
        (0.84, {  # f31: Descending preparation
            'pelvis': (8, -10, 0), 'spine': (8, -5, 0), 'chest': (6, -5, 0), 'head': (-10, 10, 0),
            'thigh_L': (36, 0, 6), 'shin_L': (-38, 0, 0), 'foot_L': (-10, 0, 0),
            'thigh_R': (-12, 0, -6), 'shin_R': (-32, 0, 0), 'foot_R': (-15, 0, 0),
            'upper_arm_R': (24, -8, -22), 'forearm_R': (38, 0, 0), 'sword': (12, 0, 5),
            'upper_arm_L': (52, 0, 18), 'forearm_L': (55, 0, -12),
            'hair_back': (-58, 0, 0), 'ribbon_1': (-42, 0, 0), 'ribbon_2': (-36, 0, 0), 'gourd': (-18, 0, -10),
        }),
        (1.00, {  # f32: Cushioned landing
            'pelvis': (16, -10, 0), 'spine': (12, -5, 0), 'chest': (8, -5, 0), 'head': (-18, 10, 0),
            'thigh_L': (46, 0, 6), 'shin_L': (-72, 0, 0), 'foot_L': (24, 0, 0),
            'thigh_R': (14, 0, -6), 'shin_R': (-52, 0, 0), 'foot_R': (32, 0, 0),
            'upper_arm_R': (10, -8, -18), 'forearm_R': (34, 0, 0), 'sword': (10, 0, 4),
            'upper_arm_L': (42, 0, 14), 'forearm_L': (62, 0, -12),
            'hair_back': (-26, 0, 0), 'ribbon_1': (-16, 0, 0), 'ribbon_2': (-10, 0, 0), 'gourd': (-8, 0, -6),
        }),
    ]
    # Compact vertical pelvis spring inside sprite cell (game engine drives actual jump height physics!)
    dz_curve = [-0.14, 0.00, 0.06, 0.10, 0.08, 0.04, 0.00, -0.10]
    dz = dz_curve[min(k, len(dz_curve) - 1)]
    return _eval_keyframes(t, keys), (0.02, dz)


def _pose_attack1(k: int, n: int) -> tuple[dict[str, tuple[float, float, float]], tuple[float, float]]:
    """Combo Hit 1 — Hoành Trảm: Coiled shoulder windup -> explosive horizontal forward cleave (chest open 3/4 to camera!)."""
    t = k / max(1, n - 1)
    keys = [
        (0.00, {  # f33: Start coiled windup pulling sword back-high
            'pelvis': (6, -18, 0), 'spine': (6, -12, 0), 'chest': (4, -14, 0), 'head': (-6, 22, 0),
            'thigh_L': (28, 0, 6), 'shin_L': (-38, 0, 0), 'foot_L': (8, 0, 0),
            'thigh_R': (-24, 0, -6), 'shin_R': (-22, 0, 0), 'foot_R': (32, 0, 0),
            'upper_arm_R': (-24, -12, -32), 'forearm_R': (52, 0, -10), 'hand_R': (12, 0, 0), 'sword': (48, 0, -24),
            'upper_arm_L': (66, 10, 14), 'forearm_L': (60, 0, -16),
            'hair_back': (-14, 0, 0), 'ribbon_1': (4, 0, 0), 'ribbon_2': (10, 0, 0), 'gourd': (-8, 0, -6),
        }),
        (0.24, {  # f35: Peak coiled anticipation — blade drawn behind shoulder ready to unleash!
            'pelvis': (8, -28, 0), 'spine': (8, -18, 0), 'chest': (6, -20, 0), 'head': (-8, 34, 0),
            'thigh_L': (36, 0, 8), 'shin_L': (-52, 0, 0), 'foot_L': (14, 0, 0),
            'thigh_R': (-28, 0, -8), 'shin_R': (-30, 0, 0), 'foot_R': (38, 0, 0),
            'upper_arm_R': (-44, -18, -42), 'forearm_R': (58, 0, -12), 'hand_R': (10, 0, 0), 'sword': (62, 0, -28),
            'upper_arm_L': (78, 12, 16), 'forearm_L': (52, 0, -18),
            'hair_back': (-18, 0, 0), 'ribbon_1': (8, 0, 8), 'ribbon_2': (14, 0, -6), 'gourd': (-14, 0, -10),
        }),
        (0.46, {  # f37: EXPLOSIVE IMPACT — full lunging RAZOR-HORIZONTAL forward cleave (world sword ~+4°!)
            'pelvis': (14, -8, 0), 'spine': (12, -6, 0), 'chest': (10, -4, 0), 'head': (-16, 12, 0),
            'thigh_L': (52, 0, 6), 'shin_L': (-60, 0, 0), 'foot_L': (10, 0, 0),
            'thigh_R': (-40, 0, -6), 'shin_R': (-16, 0, 0), 'foot_R': (42, 0, 0),
            'upper_arm_R': (86, 8, -24), 'forearm_R': (14, 0, 8), 'hand_R': (0, 0, 0), 'sword': (-92, 0, 14),
            'upper_arm_L': (-36, -8, 22), 'forearm_L': (48, 0, -10),
            'hair_back': (-42, 0, 0), 'ribbon_1': (-14, 0, -8), 'ribbon_2': (-8, 0, 8), 'gourd': (-28, 0, -12),
        }),
        (0.70, {  # f39: Fierce follow-through sweeping forward-across
            'pelvis': (12, 4, 0), 'spine': (10, 4, 0), 'chest': (8, 4, 0), 'head': (-14, -4, 0),
            'thigh_L': (46, 0, 6), 'shin_L': (-54, 0, 0), 'foot_L': (8, 0, 0),
            'thigh_R': (-34, 0, -6), 'shin_R': (-18, 0, 0), 'foot_R': (36, 0, 0),
            'upper_arm_R': (82, 16, 14), 'forearm_R': (28, 0, 22), 'hand_R': (6, 0, 10), 'sword': (-118, 0, 32),
            'upper_arm_L': (-42, -10, 24), 'forearm_L': (54, 0, -10),
            'hair_back': (-36, 0, 0), 'ribbon_1': (-10, 0, -10), 'ribbon_2': (-4, 0, 8), 'gourd': (-22, 0, -10),
        }),
        (1.00, {  # f42: Smooth martial recovery toward idle
            'pelvis': (6, -10, 0), 'spine': (5, -5, 0), 'chest': (4, -6, 0), 'head': (-5, 8, 0),
            'thigh_L': (24, 0, 5), 'shin_L': (-28, 0, 0), 'foot_L': (4, 0, 0),
            'thigh_R': (-18, 0, -6), 'shin_R': (-16, 0, 0), 'foot_R': (24, 0, 0),
            'upper_arm_R': (24, -6, -16), 'forearm_R': (34, 0, 4), 'hand_R': (8, 0, 0), 'sword': (16, 0, 4),
            'upper_arm_L': (40, 8, 12), 'forearm_L': (58, 0, -14),
            'hair_back': (-14, 0, 0), 'ribbon_1': (0, 0, 0), 'ribbon_2': (6, 0, 0), 'gourd': (-6, 0, -6),
        }),
    ]
    dx_curve = [-0.06, -0.10, -0.08, 0.04, 0.16, 0.20, 0.18, 0.14, 0.08, 0.02]
    dz_curve = [-0.06, -0.10, -0.12, -0.14, -0.15, -0.14, -0.12, -0.09, -0.06, -0.04]
    idx = min(k, len(dx_curve) - 1)
    return _eval_keyframes(t, keys), (dx_curve[idx], dz_curve[idx])


def _pose_attack2(k: int, n: int) -> tuple[dict[str, tuple[float, float, float]], tuple[float, float]]:
    """Combo Hit 2 — Thượng Long Trảm: Low crouched coil -> soaring forward-upward dragon uppercut (world sword ~+52°!)."""
    t = k / max(1, n - 1)
    keys = [
        (0.00, {  # f43: Drop low, coil sword low-forward-down
            'pelvis': (20, -4, 0), 'spine': (16, -2, 0), 'chest': (12, -2, 0), 'head': (-24, 6, 0),
            'thigh_L': (54, 0, 6), 'shin_L': (-76, 0, 0), 'foot_L': (22, 0, 0),
            'thigh_R': (-22, 0, -6), 'shin_R': (-42, 0, 0), 'foot_R': (42, 0, 0),
            'upper_arm_R': (-12, 6, -22), 'forearm_R': (18, 0, 6), 'hand_R': (-14, 0, 0), 'sword': (-46, 0, -10),
            'upper_arm_L': (56, 10, 14), 'forearm_L': (70, 0, -14),
            'hair_back': (-18, 0, 0), 'ribbon_1': (6, 0, 0), 'ribbon_2': (12, 0, 0), 'gourd': (-12, 0, -8),
        }),
        (0.24, {  # f45: Deepest crouch coil before rising dragon slash!
            'pelvis': (24, -2, 0), 'spine': (20, 0, 0), 'chest': (16, 0, 0), 'head': (-30, 4, 0),
            'thigh_L': (62, 0, 8), 'shin_L': (-86, 0, 0), 'foot_L': (26, 0, 0),
            'thigh_R': (-18, 0, -8), 'shin_R': (-54, 0, 0), 'foot_R': (46, 0, 0),
            'upper_arm_R': (-24, 8, -26), 'forearm_R': (14, 0, 6), 'hand_R': (-18, 0, 0), 'sword': (-54, 0, -14),
            'upper_arm_L': (48, 12, 16), 'forearm_L': (82, 0, -14),
            'hair_back': (-12, 0, 0), 'ribbon_1': (10, 0, 0), 'ribbon_2': (16, 0, 0), 'gourd': (-16, 0, -10),
        }),
        (0.48, {  # f47: RISING DRAGON IMPACT — blade slicing dramatically FORWARD-UP at +54°!
            'pelvis': (-4, -18, 0), 'spine': (-8, -14, 0), 'chest': (-10, -16, 0), 'head': (12, 24, 0),
            'thigh_L': (42, 0, 6), 'shin_L': (-38, 0, 0), 'foot_L': (-6, 0, 0),
            'thigh_R': (-34, 0, -6), 'shin_R': (-16, 0, 0), 'foot_R': (28, 0, 0),
            'upper_arm_R': (112, -12, -24), 'forearm_R': (14, 0, 0), 'hand_R': (8, 0, 0), 'sword': (-82, 0, -4),
            'upper_arm_L': (-28, -8, 22), 'forearm_L': (45, 0, -10),
            'hair_back': (-38, 0, 0), 'ribbon_1': (-12, 0, 6), 'ribbon_2': (-6, 0, -6), 'gourd': (-26, 0, -12),
        }),
        (0.72, {  # f49: Heroic soaring apex follow-through (blade pointing +72° high skyward!)
            'pelvis': (-8, -22, 0), 'spine': (-10, -16, 0), 'chest': (-10, -18, 0), 'head': (14, 26, 0),
            'thigh_L': (32, 0, 6), 'shin_L': (-28, 0, 0), 'foot_L': (-4, 0, 0),
            'thigh_R': (-28, 0, -6), 'shin_R': (-14, 0, 0), 'foot_R': (24, 0, 0),
            'upper_arm_R': (138, -14, -24), 'forearm_R': (18, 0, 0), 'hand_R': (10, 0, 0), 'sword': (-96, 0, -6),
            'upper_arm_L': (-36, -8, 20), 'forearm_L': (52, 0, -10),
            'hair_back': (-28, 0, 0), 'ribbon_1': (-4, 0, 4), 'ribbon_2': (2, 0, -4), 'gourd': (-18, 0, -10),
        }),
        (1.00, {  # f52: Settle back into fighting stance
            'pelvis': (6, -10, 0), 'spine': (5, -5, 0), 'chest': (4, -6, 0), 'head': (-5, 8, 0),
            'thigh_L': (24, 0, 5), 'shin_L': (-28, 0, 0), 'foot_L': (4, 0, 0),
            'thigh_R': (-16, 0, -6), 'shin_R': (-16, 0, 0), 'foot_R': (22, 0, 0),
            'upper_arm_R': (34, -8, -18), 'forearm_R': (34, 0, 4), 'hand_R': (10, 0, 0), 'sword': (10, 0, 4),
            'upper_arm_L': (38, 6, 14), 'forearm_L': (56, 0, -14),
            'hair_back': (-12, 0, 0), 'ribbon_1': (0, 0, 0), 'ribbon_2': (6, 0, 0), 'gourd': (-6, 0, -6),
        }),
    ]
    dx_curve = [-0.04, -0.06, -0.04, 0.08, 0.18, 0.20, 0.16, 0.10, 0.05, 0.02]
    dz_curve = [-0.14, -0.18, -0.18, -0.04, 0.08, 0.10, 0.05, 0.00, -0.03, -0.04]
    idx = min(k, len(dx_curve) - 1)
    return _eval_keyframes(t, keys), (dx_curve[idx], dz_curve[idx])


def _pose_attack3(k: int, n: int) -> tuple[dict[str, tuple[float, float, float]], tuple[float, float]]:
    """Combo Hit 3 Finisher — Phá Thiên Trảm: Aerial overhead leap -> devastating downward heaven-cleave (chest 3/4 to camera!)."""
    t = k / max(1, n - 1)
    keys = [
        (0.00, {  # f53: Spring crouch charging Qi
            'pelvis': (18, -12, 0), 'spine': (14, -6, 0), 'chest': (10, -6, 0), 'head': (-20, 12, 0),
            'thigh_L': (50, 0, 6), 'shin_L': (-78, 0, 0), 'foot_L': (24, 0, 0),
            'thigh_R': (22, 0, -6), 'shin_R': (-62, 0, 0), 'foot_R': (34, 0, 0),
            'upper_arm_R': (68, -8, -18), 'forearm_R': (52, 0, 6), 'hand_R': (10, 0, 0), 'sword': (-42, 0, 6),
            'upper_arm_L': (68, 8, 16), 'forearm_L': (56, 0, -6),
            'hair_back': (-14, 0, 0), 'ribbon_1': (10, 0, 0), 'ribbon_2': (16, 0, 0), 'gourd': (-10, 0, -6),
        }),
        (0.28, {  # f56: AIRBORNE ZENITH — sword raised straight overhead ready to cleave heaven!
            'pelvis': (-10, -18, 0), 'spine': (-12, -10, 0), 'chest': (-14, -12, 0), 'head': (18, 20, 0),
            'thigh_L': (66, 0, 8), 'shin_L': (-100, 0, 0), 'foot_L': (-26, 0, 0),
            'thigh_R': (-24, 0, -8), 'shin_R': (-56, 0, 0), 'foot_R': (-32, 0, 0),
            'upper_arm_R': (156, -12, -20), 'forearm_R': (18, 0, 6), 'hand_R': (12, 0, 0), 'sword': (-86, 0, 4),
            'upper_arm_L': (142, 12, 18), 'forearm_L': (30, 0, -10),
            'hair_back': (-28, 0, 0), 'ribbon_1': (16, 0, 0), 'ribbon_2': (22, 0, 0), 'gourd': (-24, 0, -12),
        }),
        (0.52, {  # f59: HEAVEN-CLEAVING IMPACT — blade slamming dramatically FORWARD-DOWN (-32°) in deep lunge!
            'pelvis': (22, -8, 0), 'spine': (18, -6, 0), 'chest': (14, -6, 0), 'head': (-26, 12, 0),
            'thigh_L': (62, 0, 6), 'shin_L': (-74, 0, 0), 'foot_L': (16, 0, 0),
            'thigh_R': (-42, 0, -6), 'shin_R': (-22, 0, 0), 'foot_R': (46, 0, 0),
            'upper_arm_R': (74, 8, -20), 'forearm_R': (14, 0, 6), 'hand_R': (-12, 0, 0), 'sword': (-52, 0, 8),
            'upper_arm_L': (-42, -8, 22), 'forearm_L': (52, 0, -10),
            'hair_back': (-48, 0, 0), 'ribbon_1': (-18, 0, -8), 'ribbon_2': (-12, 0, 8), 'gourd': (-32, 0, -14),
        }),
        (0.74, {  # f61: Heroic deep-crouch impact hold (blade slicing low forward!)
            'pelvis': (24, -6, 0), 'spine': (20, -4, 0), 'chest': (16, -4, 0), 'head': (-28, 10, 0),
            'thigh_L': (64, 0, 6), 'shin_L': (-78, 0, 0), 'foot_L': (18, 0, 0),
            'thigh_R': (-44, 0, -6), 'shin_R': (-24, 0, 0), 'foot_R': (48, 0, 0),
            'upper_arm_R': (56, 10, -20), 'forearm_R': (16, 0, 6), 'hand_R': (-16, 0, 0), 'sword': (-58, 0, 10),
            'upper_arm_L': (-46, -10, 24), 'forearm_L': (58, 0, -10),
            'hair_back': (-40, 0, 0), 'ribbon_1': (-12, 0, -6), 'ribbon_2': (-6, 0, 6), 'gourd': (-22, 0, -12),
        }),
        (1.00, {  # f64: Rise cleanly back to ready stance
            'pelvis': (6, -10, 0), 'spine': (5, -5, 0), 'chest': (4, -6, 0), 'head': (-5, 8, 0),
            'thigh_L': (24, 0, 5), 'shin_L': (-28, 0, 0), 'foot_L': (4, 0, 0),
            'thigh_R': (-16, 0, -6), 'shin_R': (-16, 0, 0), 'foot_R': (22, 0, 0),
            'upper_arm_R': (22, -6, -16), 'forearm_R': (34, 0, 4), 'hand_R': (8, 0, 0), 'sword': (16, 0, 4),
            'upper_arm_L': (40, 6, 12), 'forearm_L': (58, 0, -14),
            'hair_back': (-12, 0, 0), 'ribbon_1': (0, 0, 0), 'ribbon_2': (6, 0, 0), 'gourd': (-6, 0, -6),
        }),
    ]
    dx_curve = [-0.08, -0.06, 0.00, 0.08, 0.16, 0.22, 0.26, 0.24, 0.20, 0.14, 0.08, 0.02]
    dz_curve = [-0.16, 0.00, 0.14, 0.22, 0.14, -0.08, -0.18, -0.20, -0.18, -0.14, -0.08, -0.04]
    idx = min(k, len(dx_curve) - 1)
    return _eval_keyframes(t, keys), (dx_curve[idx], dz_curve[idx])


def _pose_dash(k: int, n: int) -> tuple[dict[str, tuple[float, float, float]], tuple[float, float]]:
    """Thuấn Bộ — Ultra-low aerodynamic Wuxia phantom dash, sword trailing sleekly low behind hip!"""
    t = k / max(1, n - 1)
    keys = [
        (0.00, {  # f65: Sharp compress launch
            'pelvis': (20, -10, 0), 'spine': (14, -6, 0), 'chest': (10, -6, 0), 'head': (-28, 12, 0),
            'thigh_L': (54, 0, 6), 'shin_L': (-74, 0, 0), 'foot_L': (16, 0, 0),
            'thigh_R': (-40, 0, -6), 'shin_R': (-26, 0, 0), 'foot_R': (46, 0, 0),
            'upper_arm_R': (-28, -10, -20), 'forearm_R': (14, 0, 0), 'hand_R': (-12, 0, 0), 'sword': (-128, 0, -10),
            'upper_arm_L': (58, 10, 14), 'forearm_L': (72, 0, -16),
            'hair_back': (-36, 0, 0), 'ribbon_1': (-16, 0, 0), 'ribbon_2': (-10, 0, 0), 'gourd': (-30, 0, -12),
        }),
        (0.42, {  # f68: Peak horizontal phantom dash velocity — sword trailing low & horizontal behind hip!
            'pelvis': (26, -12, 0), 'spine': (16, -8, 0), 'chest': (12, -8, 0), 'head': (-36, 16, 0),
            'thigh_L': (62, 0, 6), 'shin_L': (-86, 0, 0), 'foot_L': (-18, 0, 0),
            'thigh_R': (-54, 0, -6), 'shin_R': (-30, 0, 0), 'foot_R': (-28, 0, 0),
            'upper_arm_R': (-32, -12, -24), 'forearm_R': (10, 0, 0), 'hand_R': (-14, 0, 0), 'sword': (-136, 0, -12),
            'upper_arm_L': (68, 12, 16), 'forearm_L': (82, 0, -18),
            'hair_back': (-58, 0, 0), 'ribbon_1': (-26, 0, 4), 'ribbon_2': (-20, 0, -4), 'gourd': (-46, 0, -16),
        }),
        (0.75, {  # f70: Skidding heel-brake deceleration
            'pelvis': (14, -14, 0), 'spine': (10, -8, 0), 'chest': (8, -8, 0), 'head': (-18, 14, 0),
            'thigh_L': (48, 0, 6), 'shin_L': (-38, 0, 0), 'foot_L': (24, 0, 0),
            'thigh_R': (-32, 0, -6), 'shin_R': (-54, 0, 0), 'foot_R': (36, 0, 0),
            'upper_arm_R': (-20, -10, -20), 'forearm_R': (24, 0, 0), 'hand_R': (-8, 0, 0), 'sword': (-112, 0, -8),
            'upper_arm_L': (52, 8, 16), 'forearm_L': (62, 0, -14),
            'hair_back': (-42, 0, 0), 'ribbon_1': (-16, 0, 0), 'ribbon_2': (-10, 0, 0), 'gourd': (-28, 0, -12),
        }),
        (1.00, {  # f72: Recover cleanly
            'pelvis': (6, -10, 0), 'spine': (5, -5, 0), 'chest': (4, -6, 0), 'head': (-5, 8, 0),
            'thigh_L': (22, 0, 5), 'shin_L': (-26, 0, 0), 'foot_L': (4, 0, 0),
            'thigh_R': (-16, 0, -6), 'shin_R': (-16, 0, 0), 'foot_R': (22, 0, 0),
            'upper_arm_R': (18, -8, -16), 'forearm_R': (32, 0, 4), 'hand_R': (8, 0, 0), 'sword': (16, 0, 4),
            'upper_arm_L': (42, 8, 12), 'forearm_L': (58, 0, -14),
            'hair_back': (-14, 0, 0), 'ribbon_1': (0, 0, 0), 'ribbon_2': (6, 0, 0), 'gourd': (-6, 0, -6),
        }),
    ]
    dz_curve = [-0.14, -0.18, -0.18, -0.16, -0.14, -0.12, -0.08, -0.04]
    return _eval_keyframes(t, keys), (0.08, dz_curve[min(k, len(dz_curve) - 1)])


def _keyframe_all_bones(arm: bpy.types.Object, frame: int) -> None:
    for pb in arm.pose.bones:
        pb.keyframe_insert(data_path='rotation_euler', frame=frame)
        if pb.name == 'pelvis':
            pb.keyframe_insert(data_path='location', frame=frame)


def build_all_animations(arm: bpy.types.Object, scene: bpy.types.Scene) -> list[dict]:
    """Keyframe all 72 frames (7 clips) onto `Hero_Rig` with crisp linear per-frame baking."""
    scene.frame_start = 1
    scene.frame_end = 72
    scene.render.fps = 16

    if arm.animation_data is None:
        arm.animation_data_create()
    action = bpy.data.actions.new('Hero_SideScroll_Combat_72f')
    arm.animation_data.action = action

    evaluators = {
        'idle': _pose_idle,
        'run': _pose_run,
        'jump': _pose_jump,
        'attack1': _pose_attack1,
        'attack2': _pose_attack2,
        'attack3': _pose_attack3,
        'dash': _pose_dash,
    }

    for clip in ANIM_CLIPS:
        fn = evaluators[clip['name']]
        start = clip['start']
        count = clip['count']
        for k in range(count):
            frame = start + k
            rots, (dx, dz) = fn(k, count)
            _apply_pose_dict(arm, rots, (dx, dz))
            _keyframe_all_bones(arm, frame)

    # Set all keyframes to LINEAR interpolation so adjacent clips NEVER overshoot across boundaries!
    for fc in action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'

    scene.frame_set(1)
    bpy.context.view_layer.update()
    return ANIM_CLIPS
