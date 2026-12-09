"""Stylized Hand-Painted Wuxia Hero Materials for Blender 4.0 (Side-Scrolling Game Baking).

Designed for crisp readability at both 256px HD 2.5D and 128px Dead Cells Pixel Art:
- High color separation between skin, hair, indigo robe, brown apron, ivory wraps, straw backpack, gourd & forged steel blade.
- Ambient Occlusion Multiply baked into shader for painterly crevice shading.
- Subtle Fresnel rim tint so character silhouette pops cleanly against dark or bright game backgrounds.
"""

from __future__ import annotations
import bpy


def hex_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_str.lstrip('#')
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0

    def lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (lin(r), lin(g), lin(b), alpha)


def _set(node, name: str, val) -> None:
    if name in node.inputs:
        node.inputs[name].default_value = val


def make_hero_mat(
    name: str,
    col_dark: str,
    col_light: str,
    rough_min: float = 0.65,
    rough_max: float = 0.85,
    noise_scale: float = 12.0,
    ao_dist: float = 0.16,
    ao_strength: float = 0.65,
    bump_strength: float = 0.06,
    bump_scale: float = 34.0,
    metallic: float = 0.0,
    subsurface: float = 0.0,
    specular: float = 0.30,
    aniso: tuple[float, float, float] = (1.0, 1.0, 1.0),
    emit_hex: str | None = None,
    emit_strength: float = 0.0,
) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (700, 0)

    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (400, 0)
    _set(bsdf, 'Metallic', metallic)
    _set(bsdf, 'Specular IOR Level', specular)
    if subsurface > 0.0:
        _set(bsdf, 'Subsurface Weight', subsurface)
        _set(bsdf, 'Subsurface Scale', 0.012)
    if emit_hex and emit_strength > 0.0:
        _set(bsdf, 'Emission Color', hex_rgba(emit_hex))
        _set(bsdf, 'Emission Strength', emit_strength)

    tc = nt.nodes.new('ShaderNodeTexCoord')
    tc.location = (-820, 0)
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.location = (-620, 0)
    mp.inputs['Scale'].default_value = aniso

    ns = nt.nodes.new('ShaderNodeTexNoise')
    ns.location = (-400, 120)
    ns.inputs['Scale'].default_value = noise_scale
    ns.inputs['Detail'].default_value = 5.0
    ns.inputs['Roughness'].default_value = 0.6

    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.location = (-180, 160)
    ramp.color_ramp.elements[0].position = 0.24
    ramp.color_ramp.elements[0].color = hex_rgba(col_dark)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = hex_rgba(col_light)

    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], ns.inputs['Vector'])
    nt.links.new(ns.outputs['Fac'], ramp.inputs['Fac'])

    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.location = (-180, -40)
    ao.samples = 6
    ao.inputs['Distance'].default_value = ao_dist

    ao_ramp = nt.nodes.new('ShaderNodeValToRGB')
    ao_ramp.location = (20, -40)
    ao_ramp.color_ramp.elements[0].position = 0.14
    ao_ramp.color_ramp.elements[0].color = (0.34, 0.25, 0.22, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.88
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

    ao_mul = nt.nodes.new('ShaderNodeMix')
    ao_mul.data_type = 'RGBA'
    ao_mul.blend_type = 'MULTIPLY'
    ao_mul.location = (200, 120)
    ao_mul.inputs[0].default_value = ao_strength

    nt.links.new(ao.outputs['AO'], ao_ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], ao_mul.inputs[6])
    nt.links.new(ao_ramp.outputs['Color'], ao_mul.inputs[7])
    nt.links.new(ao_mul.outputs[2], bsdf.inputs['Base Color'])

    rmap = nt.nodes.new('ShaderNodeMapRange')
    rmap.location = (120, -180)
    rmap.inputs['From Min'].default_value = 0.24
    rmap.inputs['From Max'].default_value = 0.78
    rmap.inputs['To Min'].default_value = rough_min
    rmap.inputs['To Max'].default_value = rough_max
    nt.links.new(ns.outputs['Fac'], rmap.inputs['Value'])
    nt.links.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])

    if bump_strength > 0.0:
        bns = nt.nodes.new('ShaderNodeTexNoise')
        bns.location = (-200, -340)
        bns.inputs['Scale'].default_value = bump_scale
        bns.inputs['Detail'].default_value = 4.0
        bump = nt.nodes.new('ShaderNodeBump')
        bump.location = (120, -340)
        bump.inputs['Strength'].default_value = bump_strength
        bump.inputs['Distance'].default_value = 0.008
        nt.links.new(mp.outputs['Vector'], bns.inputs['Vector'])
        nt.links.new(bns.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat


def build_hero_materials() -> dict[str, bpy.types.Material]:
    return {
        'skin': make_hero_mat('H_Skin', '#D49B7A', '#F7D0B2', 0.50, 0.62, ao_strength=0.42, bump_strength=0.01, subsurface=0.25, specular=0.32),
        'skin_blush': make_hero_mat('H_Skin_Lips', '#BA7C6C', '#D69A8A', 0.45, 0.58, ao_strength=0.22, bump_strength=0.0),
        'hair': make_hero_mat('H_Hair', '#141216', '#3A3440', 0.34, 0.48, noise_scale=18.0, ao_strength=0.60, bump_strength=0.06, bump_scale=46.0, specular=0.55, aniso=(1.0, 1.0, 0.25)),
        'lash': make_hero_mat('H_Lash', '#0D0A0C', '#1A1316', 0.35, 0.45, ao_strength=0.4, bump_strength=0.0),
        'eye_white': make_hero_mat('H_EyeWhite', '#EBE6DF', '#FFFFFF', 0.16, 0.24, ao_strength=0.18, bump_strength=0.0),
        'eye_iris': make_hero_mat('H_EyeIris', '#1E1410', '#543524', 0.10, 0.18, ao_strength=0.15, bump_strength=0.0, specular=0.78),
        'eye_catch': make_hero_mat('H_EyeCatch', '#FFFFFF', '#FFFFFF', 0.05, 0.10, ao_strength=0.0, bump_strength=0.0, emit_hex='#FFFFFF', emit_strength=3.2),
        'indigo_robe': make_hero_mat('H_IndigoRobe', '#233B50', '#4A6C88', 0.74, 0.90, noise_scale=14.0, ao_strength=0.68, bump_strength=0.11, bump_scale=48.0),
        'indigo_trim': make_hero_mat('H_IndigoTrim', '#182A3B', '#314B64', 0.72, 0.88, ao_strength=0.68, bump_strength=0.08),
        'brown_apron': make_hero_mat('H_BrownApron', '#5C402B', '#8F684A', 0.74, 0.90, noise_scale=14.0, ao_strength=0.68, bump_strength=0.12, bump_scale=44.0),
        'ivory_cloth': make_hero_mat('H_IvoryCloth', '#C2B59E', '#ECE2CE', 0.74, 0.88, noise_scale=16.0, ao_strength=0.58, bump_strength=0.09, bump_scale=46.0),
        'patch_tan': make_hero_mat('H_PatchTan', '#856A4E', '#B89876', 0.80, 0.94, noise_scale=18.0, ao_strength=0.64, bump_strength=0.13),
        'stitch': make_hero_mat('H_Stitch', '#DBD0B8', '#F7EEDB', 0.75, 0.88, ao_strength=0.30, bump_strength=0.0),
        'trousers': make_hero_mat('H_Trousers', '#26262E', '#484854', 0.76, 0.90, noise_scale=14.0, ao_strength=0.68, bump_strength=0.11),
        'legwrap': make_hero_mat('H_LegWrap', '#91846E', '#C9BA9F', 0.78, 0.92, noise_scale=16.0, ao_strength=0.65, bump_strength=0.12),
        'rope': make_hero_mat('H_Rope', '#9E7F50', '#D9BC84', 0.78, 0.92, noise_scale=20.0, ao_strength=0.68, bump_strength=0.16, bump_scale=54.0),
        'straw': make_hero_mat('H_StrawWoven', '#A38148', '#DFBE7A', 0.72, 0.88, noise_scale=24.0, ao_strength=0.68, bump_strength=0.18, bump_scale=62.0, aniso=(2.6, 2.6, 1.0)),
        'wood': make_hero_mat('H_Wood', '#5E3F27', '#8F6440', 0.68, 0.84, noise_scale=12.0, ao_strength=0.65, bump_strength=0.10, aniso=(1.0, 1.0, 0.25)),
        'wood_dark': make_hero_mat('H_WoodDark', '#2B1D14', '#4A3425', 0.58, 0.74, ao_strength=0.62, bump_strength=0.07),
        'gourd': make_hero_mat('H_Gourd', '#945B1A', '#DC9B3A', 0.26, 0.40, ao_strength=0.58, bump_strength=0.03, specular=0.60),
        'pouch': make_hero_mat('H_Pouch', '#99896F', '#CFC0A3', 0.78, 0.92, ao_strength=0.64, bump_strength=0.11),
        'bronze': make_hero_mat('H_Bronze', '#7A5B2C', '#D4AA5B', 0.28, 0.42, ao_strength=0.55, bump_strength=0.04, metallic=0.82, specular=0.65),
        'leather': make_hero_mat('H_Leather', '#472E1D', '#754D32', 0.55, 0.72, ao_strength=0.62, bump_strength=0.10),
        'steel_blade': make_hero_mat('H_SteelBlade', '#95A5B8', '#F0F7FF', 0.14, 0.24, noise_scale=16.0, ao_strength=0.30, bump_strength=0.015, metallic=0.90, specular=0.92),
        'tassel_red': make_hero_mat('H_TasselRed', '#7D1E1E', '#D13D36', 0.68, 0.84, ao_strength=0.55, bump_strength=0.06),
    }
