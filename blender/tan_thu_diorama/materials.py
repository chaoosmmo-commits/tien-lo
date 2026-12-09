"""Stylized Hand-Painted PBR Material Library for Wuxia Diorama (Blender 4.0+).

Uses Principled BSDF + Ambient Occlusion (Multiply) + Procedural Noise/ColorRamp
for painterly brush-stroke richness, crevice depth, and tactile roughness variation.
"""

from __future__ import annotations
import bpy


def hex_to_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    """Convert sRGB hex string (#RRGGBB) to linear RGBA for Blender shader sockets."""
    h = hex_str.lstrip('#')
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0

    def srgb_to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), alpha)


def _set_input(node, name: str, value) -> None:
    if name in node.inputs:
        node.inputs[name].default_value = value


def make_stylized_pbr(
    name: str,
    col_dark: str,
    col_light: str,
    rough_min: float = 0.72,
    rough_max: float = 0.90,
    noise_scale: float = 8.0,
    noise_detail: float = 6.0,
    ao_dist: float = 0.22,
    ao_strength: float = 0.65,
    bump_strength: float = 0.08,
    bump_scale: float = 18.0,
    metallic: float = 0.0,
    subsurface: float = 0.0,
    aniso_stretch: tuple[float, float, float] = (1.0, 1.0, 1.0),
    z_moss_hex: str | None = None,
) -> bpy.types.Material:
    """Create a Hand-Painted Stylized PBR material with AO-multiplied crevices & noise variation."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (700, 0)

    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (380, 0)
    _set_input(bsdf, 'Metallic', metallic)
    _set_input(bsdf, 'Specular IOR Level', 0.25 if metallic < 0.2 else 0.55)
    if subsurface > 0.0:
        _set_input(bsdf, 'Subsurface Weight', subsurface)
        _set_input(bsdf, 'Subsurface Scale', 0.015)

    tex_coord = nt.nodes.new('ShaderNodeTexCoord')
    tex_coord.location = (-860, 0)

    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.location = (-660, 0)
    mapping.inputs['Scale'].default_value = aniso_stretch

    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.location = (-440, 120)
    noise.inputs['Scale'].default_value = noise_scale
    noise.inputs['Detail'].default_value = noise_detail
    noise.inputs['Roughness'].default_value = 0.62

    ramp_col = nt.nodes.new('ShaderNodeValToRGB')
    ramp_col.location = (-200, 180)
    ramp_col.color_ramp.elements[0].position = 0.25
    ramp_col.color_ramp.elements[0].color = hex_to_rgba(col_dark)
    ramp_col.color_ramp.elements[1].position = 0.78
    ramp_col.color_ramp.elements[1].color = hex_to_rgba(col_light)

    nt.links.new(tex_coord.outputs['Object'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])
    nt.links.new(noise.outputs['Fac'], ramp_col.inputs['Fac'])

    color_out = ramp_col.outputs['Color']

    # Optional moss-on-top blend for rocks/cutaway cliffs
    if z_moss_hex is not None:
        geom = nt.nodes.new('ShaderNodeNewGeometry')
        geom.location = (-460, 420)
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        sep.location = (-260, 420)
        moss_ramp = nt.nodes.new('ShaderNodeValToRGB')
        moss_ramp.location = (-80, 420)
        moss_ramp.color_ramp.elements[0].position = 0.68
        moss_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        moss_ramp.color_ramp.elements[1].position = 0.86
        moss_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

        moss_mix = nt.nodes.new('ShaderNodeMix')
        moss_mix.data_type = 'RGBA'
        moss_mix.location = (80, 260)
        moss_mix.inputs[7].default_value = hex_to_rgba(z_moss_hex)

        nt.links.new(geom.outputs['Normal'], sep.inputs['Vector'])
        nt.links.new(sep.outputs['Z'], moss_ramp.inputs['Fac'])
        nt.links.new(moss_ramp.outputs['Color'], moss_mix.inputs[0])
        nt.links.new(color_out, moss_mix.inputs[6])
        color_out = moss_mix.outputs[2]

    # Ambient Occlusion multiplied into Base Color for hand-painted crevice depth
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.location = (-180, -20)
    ao.samples = 8
    ao.inputs['Distance'].default_value = ao_dist

    ao_ramp = nt.nodes.new('ShaderNodeValToRGB')
    ao_ramp.location = (20, -20)
    ao_ramp.color_ramp.elements[0].position = 0.12
    ao_ramp.color_ramp.elements[0].color = (0.36, 0.28, 0.24, 1.0)  # warm painterly shadow tint
    ao_ramp.color_ramp.elements[1].position = 0.88
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)

    ao_mul = nt.nodes.new('ShaderNodeMix')
    ao_mul.data_type = 'RGBA'
    ao_mul.blend_type = 'MULTIPLY'
    ao_mul.location = (180, 140)
    ao_mul.inputs[0].default_value = ao_strength

    nt.links.new(ao.outputs['AO'], ao_ramp.inputs['Fac'])
    nt.links.new(color_out, ao_mul.inputs[6])
    nt.links.new(ao_ramp.outputs['Color'], ao_mul.inputs[7])
    nt.links.new(ao_mul.outputs[2], bsdf.inputs['Base Color'])

    # Roughness variation from Noise + MapRange
    rough_map = nt.nodes.new('ShaderNodeMapRange')
    rough_map.location = (80, -180)
    rough_map.inputs['From Min'].default_value = 0.25
    rough_map.inputs['From Max'].default_value = 0.78
    rough_map.inputs['To Min'].default_value = rough_min
    rough_map.inputs['To Max'].default_value = rough_max
    nt.links.new(noise.outputs['Fac'], rough_map.inputs['Value'])
    nt.links.new(rough_map.outputs['Result'], bsdf.inputs['Roughness'])

    # Subtle hand-painted surface grain bump
    if bump_strength > 0.0:
        b_noise = nt.nodes.new('ShaderNodeTexNoise')
        b_noise.location = (-220, -340)
        b_noise.inputs['Scale'].default_value = bump_scale
        b_noise.inputs['Detail'].default_value = 5.0
        bump = nt.nodes.new('ShaderNodeBump')
        bump.location = (120, -340)
        bump.inputs['Strength'].default_value = bump_strength
        bump.inputs['Distance'].default_value = 0.012
        nt.links.new(mapping.outputs['Vector'], b_noise.inputs['Vector'])
        nt.links.new(b_noise.outputs['Fac'], bump.inputs['Height'])
        nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat


def make_emissive_material(name: str, hex_col: str, strength: float = 4.0, alpha: float = 1.0) -> bpy.types.Material:
    """Create glowing paper lantern or UI selection ring material."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (400, 0)

    if alpha < 0.999:
        mat.blend_method = 'BLEND'
        mix = nt.nodes.new('ShaderNodeMixShader')
        mix.location = (180, 0)
        mix.inputs['Fac'].default_value = alpha
        trans = nt.nodes.new('ShaderNodeBsdfTransparent')
        trans.location = (-80, 90)
        em = nt.nodes.new('ShaderNodeEmission')
        em.location = (-80, -60)
        em.inputs['Color'].default_value = hex_to_rgba(hex_col)
        em.inputs['Strength'].default_value = strength
        nt.links.new(trans.outputs['BSDF'], mix.inputs[1])
        nt.links.new(em.outputs['Emission'], mix.inputs[2])
        nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    else:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        bsdf.location = (120, 0)
        col = hex_to_rgba(hex_col)
        _set_input(bsdf, 'Base Color', col)
        _set_input(bsdf, 'Roughness', 0.8)
        _set_input(bsdf, 'Emission Color', col)
        _set_input(bsdf, 'Emission Strength', strength)
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat


def build_material_library() -> dict[str, bpy.types.Material]:
    """Build and return all named stylized Wuxia materials."""
    mats: dict[str, bpy.types.Material] = {}

    # --- Terrain & Environment ---
    mats['dirt_path'] = make_stylized_pbr(
        'M_Dirt_Path', '#B28F63', '#D6B78B', 0.80, 0.94,
        noise_scale=5.5, ao_dist=0.25, ao_strength=0.68, bump_strength=0.10, bump_scale=22.0,
    )
    mats['grass_top'] = make_stylized_pbr(
        'M_Grass_Top', '#5E7C3C', '#90AC56', 0.78, 0.92,
        noise_scale=7.0, ao_dist=0.24, ao_strength=0.70, bump_strength=0.12, bump_scale=28.0,
    )
    mats['earth_cutaway'] = make_stylized_pbr(
        'M_Earth_Cutaway', '#4F3524', '#855E3F', 0.82, 0.96,
        noise_scale=5.0, ao_dist=0.28, ao_strength=0.72, bump_strength=0.18, bump_scale=16.0,
        aniso_stretch=(1.0, 1.0, 3.8),
    )
    mats['flagstone'] = make_stylized_pbr(
        'M_Flagstone', '#8B8578', '#B8B1A2', 0.72, 0.88,
        noise_scale=9.0, ao_dist=0.18, ao_strength=0.72, bump_strength=0.10, bump_scale=24.0,
    )
    mats['moss_rock'] = make_stylized_pbr(
        'M_Moss_Rock', '#696F6C', '#9BA19B', 0.74, 0.90,
        noise_scale=7.0, ao_dist=0.20, ao_strength=0.72, bump_strength=0.14, bump_scale=20.0,
        z_moss_hex='#7C9A4B',
    )
    mats['wood_weathered'] = make_stylized_pbr(
        'M_Wood_Weathered', '#69492F', '#9B714B', 0.74, 0.90,
        noise_scale=10.0, ao_dist=0.18, ao_strength=0.68, bump_strength=0.12, bump_scale=28.0,
        aniso_stretch=(1.0, 1.0, 0.25),
    )
    mats['wood_dark'] = make_stylized_pbr(
        'M_Wood_Dark', '#2E2017', '#4D3728', 0.65, 0.82,
        noise_scale=10.0, ao_dist=0.16, ao_strength=0.65, bump_strength=0.08, bump_scale=26.0,
    )
    mats['rope'] = make_stylized_pbr(
        'M_Hemp_Rope', '#9E7F52', '#CBB07E', 0.82, 0.95,
        noise_scale=18.0, ao_dist=0.12, ao_strength=0.72, bump_strength=0.18, bump_scale=48.0,
    )
    mats['bamboo'] = make_stylized_pbr(
        'M_Bamboo_Stalk', '#5A7D3B', '#88AF58', 0.52, 0.68,
        noise_scale=10.0, ao_dist=0.15, ao_strength=0.62, bump_strength=0.05, bump_scale=30.0,
        aniso_stretch=(2.0, 2.0, 0.2),
    )
    mats['bamboo_leaf'] = make_stylized_pbr(
        'M_Bamboo_Leaf', '#4F7735', '#7EA94E', 0.62, 0.78,
        noise_scale=12.0, ao_dist=0.12, ao_strength=0.55, bump_strength=0.04,
    )
    mats['flower_white'] = make_stylized_pbr('M_Flower_White', '#E6E0D0', '#FFFDF5', 0.65, 0.80, ao_strength=0.35, bump_strength=0.0)
    mats['flower_yellow'] = make_stylized_pbr('M_Flower_Yellow', '#D9A02E', '#FFDA5E', 0.62, 0.78, ao_strength=0.35, bump_strength=0.0)
    mats['flower_pink'] = make_stylized_pbr('M_Flower_Pink', '#BA687A', '#E89EB0', 0.64, 0.80, ao_strength=0.35, bump_strength=0.0)
    mats['lantern_paper'] = make_emissive_material('M_Lantern_Paper', '#FFE394', strength=4.2, alpha=1.0)
    mats['text_dark'] = make_stylized_pbr('M_Sign_Text', '#22150D', '#3B2618', 0.78, 0.90, ao_strength=0.5, bump_strength=0.02)

    # --- UI Selection Ring ---
    mats['ui_ring_bright'] = make_emissive_material('M_UI_Ring_Bright', '#FFFFFF', strength=1.7, alpha=0.78)
    mats['ui_ring_soft'] = make_emissive_material('M_UI_Ring_Soft', '#FFFBF0', strength=1.2, alpha=0.45)

    # --- Character (Phàm Nhân "Tân Thủ") ---
    mats['skin'] = make_stylized_pbr(
        'M_Char_Skin', '#C28262', '#E8B394', 0.56, 0.68,
        noise_scale=14.0, ao_dist=0.14, ao_strength=0.58, bump_strength=0.02, subsurface=0.18,
    )
    mats['lips'] = make_stylized_pbr('M_Char_Lips', '#9E5E4E', '#C48170', 0.48, 0.60, ao_strength=0.4, bump_strength=0.01)
    mats['hair'] = make_stylized_pbr(
        'M_Char_Hair', '#171210', '#332722', 0.42, 0.58,
        noise_scale=16.0, ao_dist=0.14, ao_strength=0.68, bump_strength=0.08, bump_scale=42.0,
        aniso_stretch=(1.0, 1.0, 0.35),
    )
    mats['eye_white'] = make_stylized_pbr('M_Char_EyeWhite', '#DCD4C8', '#FAF6EE', 0.25, 0.35, ao_strength=0.3, bump_strength=0.0)
    mats['eye_iris'] = make_stylized_pbr('M_Char_EyeIris', '#150F0C', '#2B1F18', 0.12, 0.20, ao_strength=0.2, bump_strength=0.0)

    mats['indigo_robe'] = make_stylized_pbr(
        'M_Char_IndigoRobe', '#334C6B', '#547599', 0.78, 0.92,
        noise_scale=14.0, ao_dist=0.16, ao_strength=0.70, bump_strength=0.12, bump_scale=45.0,
    )
    mats['brown_apron'] = make_stylized_pbr(
        'M_Char_BrownApron', '#5C4330', '#8B694D', 0.78, 0.92,
        noise_scale=14.0, ao_dist=0.16, ao_strength=0.70, bump_strength=0.12, bump_scale=42.0,
    )
    mats['ivory_cloth'] = make_stylized_pbr(
        'M_Char_IvoryCloth', '#B5A790', '#DFD4C0', 0.78, 0.90,
        noise_scale=15.0, ao_dist=0.14, ao_strength=0.64, bump_strength=0.10, bump_scale=44.0,
    )
    mats['patch_tan'] = make_stylized_pbr(
        'M_Char_PatchTan', '#7D654E', '#A88C6E', 0.82, 0.94,
        noise_scale=18.0, ao_dist=0.12, ao_strength=0.68, bump_strength=0.14, bump_scale=52.0,
    )
    mats['trousers'] = make_stylized_pbr(
        'M_Char_Trousers', '#2B292E', '#48454D', 0.78, 0.92,
        noise_scale=14.0, ao_dist=0.16, ao_strength=0.70, bump_strength=0.11, bump_scale=44.0,
    )
    mats['legwrap'] = make_stylized_pbr(
        'M_Char_LegWrap', '#8A7E6A', '#BAAC93', 0.80, 0.93,
        noise_scale=16.0, ao_dist=0.14, ao_strength=0.68, bump_strength=0.13, bump_scale=48.0,
    )
    mats['straw_woven'] = make_stylized_pbr(
        'M_Char_StrawWoven', '#9E7F4A', '#D4B474', 0.76, 0.90,
        noise_scale=22.0, ao_dist=0.15, ao_strength=0.70, bump_strength=0.18, bump_scale=58.0,
        aniso_stretch=(2.5, 2.5, 1.0),
    )
    mats['gourd'] = make_stylized_pbr(
        'M_Char_Gourd', '#945F20', '#D1943C', 0.30, 0.44,
        noise_scale=10.0, ao_dist=0.14, ao_strength=0.62, bump_strength=0.04, bump_scale=22.0,
    )
    mats['coin_bronze'] = make_stylized_pbr(
        'M_Char_BronzeCoin', '#7D6032', '#C79F56', 0.30, 0.46,
        noise_scale=16.0, ao_dist=0.10, ao_strength=0.60, bump_strength=0.05, metallic=0.78,
    )
    mats['pouch'] = make_stylized_pbr(
        'M_Char_Pouch', '#96876F', '#C7B89E', 0.80, 0.92,
        noise_scale=16.0, ao_dist=0.14, ao_strength=0.68, bump_strength=0.12, bump_scale=44.0,
    )
    mats['leather_grip'] = make_stylized_pbr(
        'M_Char_LeatherGrip', '#4A3120', '#734E34', 0.62, 0.78,
        noise_scale=16.0, ao_dist=0.12, ao_strength=0.65, bump_strength=0.12, bump_scale=38.0,
    )
    mats['sword_metal'] = make_stylized_pbr(
        'M_Char_SwordMetal', '#6E6658', '#B8A88A', 0.32, 0.48,
        noise_scale=14.0, ao_dist=0.12, ao_strength=0.58, bump_strength=0.04, metallic=0.80,
    )

    mats['terrain_unified'] = make_unified_terrain_material()

    return mats


def make_unified_terrain_material() -> bpy.types.Material:
    """Seamless hand-painted terrain shader: organic dirt path + mossy grass + cutaway earth strata (ZERO quad steps!)."""
    name = 'M_Diorama_Terrain_Unified'
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (1100, 0)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (820, 0)
    _set_input(bsdf, 'Specular IOR Level', 0.18)
    _set_input(bsdf, 'Roughness', 0.86)

    tc = nt.nodes.new('ShaderNodeTexCoord')
    tc.location = (-1200, 0)
    geom = nt.nodes.new('ShaderNodeNewGeometry')
    geom.location = (-1200, -360)

    sep_pos = nt.nodes.new('ShaderNodeSeparateXYZ')
    sep_pos.location = (-980, 140)
    nt.links.new(tc.outputs['Object'], sep_pos.inputs['Vector'])

    sep_nrm = nt.nodes.new('ShaderNodeSeparateXYZ')
    sep_nrm.location = (-980, -360)
    nt.links.new(geom.outputs['Normal'], sep_nrm.inputs['Vector'])

    # Organic painter noise (breaks straight edges into soft brushed silhouettes)
    n_warp = nt.nodes.new('ShaderNodeTexNoise')
    n_warp.location = (-980, -80)
    n_warp.inputs['Scale'].default_value = 2.6
    n_warp.inputs['Detail'].default_value = 5.0
    n_warp.inputs['Roughness'].default_value = 0.65
    nt.links.new(tc.outputs['Object'], n_warp.inputs['Vector'])

    n_fine = nt.nodes.new('ShaderNodeTexNoise')
    n_fine.location = (-740, 420)
    n_fine.inputs['Scale'].default_value = 8.5
    n_fine.inputs['Detail'].default_value = 6.0
    nt.links.new(tc.outputs['Object'], n_fine.inputs['Vector'])

    # --- 1. Compute smooth radial/diagonal distance for Dirt Road vs Grass on top ---
    # Road runs along y ≈ -0.12*x + 0.04, plus circular plaza around (0,0)
    m_x = nt.nodes.new('ShaderNodeMath')
    m_x.operation = 'MULTIPLY'
    m_x.inputs[1].default_value = 0.14
    nt.links.new(sep_pos.outputs['X'], m_x.inputs[0])

    m_add = nt.nodes.new('ShaderNodeMath')
    m_add.operation = 'ADD'
    nt.links.new(sep_pos.outputs['Y'], m_add.inputs[0])
    nt.links.new(m_x.outputs['Value'], m_add.inputs[1])

    m_abs = nt.nodes.new('ShaderNodeMath')
    m_abs.operation = 'ABSOLUTE'
    nt.links.new(m_add.outputs['Value'], m_abs.inputs[0])

    # Add painterly warp (-0.30 .. +0.30) to road distance
    m_w = nt.nodes.new('ShaderNodeMapRange')
    m_w.inputs['From Min'].default_value = 0.2
    m_w.inputs['From Max'].default_value = 0.8
    m_w.inputs['To Min'].default_value = -0.34
    m_w.inputs['To Max'].default_value = 0.34
    nt.links.new(n_warp.outputs['Fac'], m_w.inputs['Value'])

    m_road_d = nt.nodes.new('ShaderNodeMath')
    m_road_d.operation = 'ADD'
    nt.links.new(m_abs.outputs['Value'], m_road_d.inputs[0])
    nt.links.new(m_w.outputs['Result'], m_road_d.inputs[1])

    # Grass mask: 0 = Dirt Road, 1 = Lush Mossy Grass
    road_ramp = nt.nodes.new('ShaderNodeValToRGB')
    road_ramp.color_ramp.elements[0].position = 0.62
    road_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    road_ramp.color_ramp.elements[1].position = 0.86
    road_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(m_road_d.outputs['Value'], road_ramp.inputs['Fac'])

    # Painterly dirt palette
    dirt_ramp = nt.nodes.new('ShaderNodeValToRGB')
    dirt_ramp.color_ramp.elements[0].position = 0.28
    dirt_ramp.color_ramp.elements[0].color = hex_to_rgba('#AD8A5E')
    dirt_ramp.color_ramp.elements[1].position = 0.76
    dirt_ramp.color_ramp.elements[1].color = hex_to_rgba('#D8BA8E')
    nt.links.new(n_fine.outputs['Fac'], dirt_ramp.inputs['Fac'])

    # Painterly moss-grass palette
    grass_ramp = nt.nodes.new('ShaderNodeValToRGB')
    grass_ramp.color_ramp.elements[0].position = 0.25
    grass_ramp.color_ramp.elements[0].color = hex_to_rgba('#5C7A3B')
    grass_ramp.color_ramp.elements[1].position = 0.78
    grass_ramp.color_ramp.elements[1].color = hex_to_rgba('#96B258')
    nt.links.new(n_fine.outputs['Fac'], grass_ramp.inputs['Fac'])

    top_mix = nt.nodes.new('ShaderNodeMix')
    top_mix.data_type = 'RGBA'
    nt.links.new(road_ramp.outputs['Color'], top_mix.inputs[0])
    nt.links.new(dirt_ramp.outputs['Color'], top_mix.inputs[6])
    nt.links.new(grass_ramp.outputs['Color'], top_mix.inputs[7])

    # --- 2. Stratified dark brown earth for cutaway walls ---
    strata_map = nt.nodes.new('ShaderNodeMapping')
    strata_map.inputs['Scale'].default_value = (1.2, 1.2, 5.2)
    nt.links.new(tc.outputs['Object'], strata_map.inputs['Vector'])

    n_strata = nt.nodes.new('ShaderNodeTexNoise')
    n_strata.inputs['Scale'].default_value = 3.8
    n_strata.inputs['Detail'].default_value = 6.0
    nt.links.new(strata_map.outputs['Vector'], n_strata.inputs['Vector'])

    earth_ramp = nt.nodes.new('ShaderNodeValToRGB')
    earth_ramp.color_ramp.elements[0].position = 0.26
    earth_ramp.color_ramp.elements[0].color = hex_to_rgba('#4B3221')
    earth_ramp.color_ramp.elements[1].position = 0.76
    earth_ramp.color_ramp.elements[1].color = hex_to_rgba('#875F3E')
    nt.links.new(n_strata.outputs['Fac'], earth_ramp.inputs['Fac'])

    # --- 3. Combine Top vs Cutaway using smooth Normal.Z + thin organic grass turf overhang near Z=0 ---
    # Overhang turf on upper 5cm of cliff where grass_mask is high
    z_lip_noise = nt.nodes.new('ShaderNodeMapRange')
    z_lip_noise.inputs['From Min'].default_value = 0.2
    z_lip_noise.inputs['From Max'].default_value = 0.8
    z_lip_noise.inputs['To Min'].default_value = -0.04
    z_lip_noise.inputs['To Max'].default_value = 0.04
    nt.links.new(n_warp.outputs['Fac'], z_lip_noise.inputs['Value'])

    z_plus = nt.nodes.new('ShaderNodeMath')
    z_plus.operation = 'ADD'
    nt.links.new(sep_pos.outputs['Z'], z_plus.inputs[0])
    nt.links.new(z_lip_noise.outputs['Result'], z_plus.inputs[1])

    lip_ramp = nt.nodes.new('ShaderNodeValToRGB')
    lip_ramp.color_ramp.elements[0].position = 0.0
    lip_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    # Use MapRange from [-0.065, -0.025] -> [0, 1] for crisp organic top turf lip!
    lip_map = nt.nodes.new('ShaderNodeMapRange')
    lip_map.inputs['From Min'].default_value = -0.068
    lip_map.inputs['From Max'].default_value = -0.025
    lip_map.inputs['To Min'].default_value = 0.0
    lip_map.inputs['To Max'].default_value = 1.0
    nt.links.new(z_plus.outputs['Value'], lip_map.inputs['Value'])

    nrm_map = nt.nodes.new('ShaderNodeMapRange')
    nrm_map.inputs['From Min'].default_value = 0.42
    nrm_map.inputs['From Max'].default_value = 0.65
    nrm_map.inputs['To Min'].default_value = 0.0
    nrm_map.inputs['To Max'].default_value = 1.0
    nt.links.new(sep_nrm.outputs['Z'], nrm_map.inputs['Value'])

    top_mask = nt.nodes.new('ShaderNodeMath')
    top_mask.operation = 'MAXIMUM'
    nt.links.new(nrm_map.outputs['Result'], top_mask.inputs[0])
    nt.links.new(lip_map.outputs['Result'], top_mask.inputs[1])

    final_col = nt.nodes.new('ShaderNodeMix')
    final_col.data_type = 'RGBA'
    nt.links.new(top_mask.outputs['Value'], final_col.inputs[0])
    nt.links.new(earth_ramp.outputs['Color'], final_col.inputs[6])
    nt.links.new(top_mix.outputs[2], final_col.inputs[7])

    # Multiply Ambient Occlusion for painterly hand-drawn depth!
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = 8
    ao.inputs['Distance'].default_value = 0.28
    ao_ramp = nt.nodes.new('ShaderNodeValToRGB')
    ao_ramp.color_ramp.elements[0].position = 0.12
    ao_ramp.color_ramp.elements[0].color = (0.38, 0.29, 0.24, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.88
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs['AO'], ao_ramp.inputs['Fac'])

    ao_mul = nt.nodes.new('ShaderNodeMix')
    ao_mul.data_type = 'RGBA'
    ao_mul.blend_type = 'MULTIPLY'
    ao_mul.inputs[0].default_value = 0.72
    nt.links.new(final_col.outputs[2], ao_mul.inputs[6])
    nt.links.new(ao_ramp.outputs['Color'], ao_mul.inputs[7])
    nt.links.new(ao_mul.outputs[2], bsdf.inputs['Base Color'])

    # Subtle painterly bump
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.14
    bump.inputs['Distance'].default_value = 0.015
    nt.links.new(n_fine.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return mat

