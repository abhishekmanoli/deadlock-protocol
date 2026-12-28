"""
Phase 3 AAA Cyberpunk / Industrial PBR Material Library (Blender 4.5 LTS).
Coherent palette: dark graphite metal, brushed aluminium, worn 1K concrete floor (CC0 Poly Haven),
smoked glass, electric blue / cyan emissives, subtle purple accents, and amber warning indicators.
All materials strictly use glTF 2.0-compatible Principled BSDF setups.
"""

import os
import bpy


def _get_or_create(name: str):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (420, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (80, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat, nt, bsdf


def _solid_pbr(
    name: str,
    base_color,
    metallic: float,
    roughness: float,
    emission_color=None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
):
    mat, _, bsdf = _get_or_create(name)
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Alpha"].default_value = alpha
    if emission_color is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = emission_color
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0 and hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    return mat


def _textured_image(nt, path: str, colorspace: str, loc):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = img
    node.location = loc
    return node


def _emissive_sign_material(name: str, tex_path: str, strength: float = 2.6):
    mat, nt, bsdf = _get_or_create(name)
    tex = _textured_image(nt, tex_path, "sRGB", (-320, 60))
    bsdf.inputs["Metallic"].default_value = 0.05
    bsdf.inputs["Roughness"].default_value = 0.22
    bsdf.inputs["Emission Strength"].default_value = strength
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    return mat


def create_v2_material_library(project_root: str, generated_tex: dict) -> dict:
    concrete_dir = os.path.join(project_root, "public", "assets", "materials", "concrete")
    diff_path = os.path.join(concrete_dir, "concrete_floor_worn_001_diff_1k.jpg")
    rough_path = os.path.join(concrete_dir, "concrete_floor_worn_001_rough_1k.jpg")
    nor_path = os.path.join(concrete_dir, "concrete_floor_worn_001_nor_gl_1k.jpg")

    # Concrete floor using real 1K CC0 PBR textures when available
    floor_mat, nt, bsdf = _get_or_create("MAT_V2_IndustrialConcrete")
    if os.path.exists(diff_path) and os.path.exists(rough_path) and os.path.exists(nor_path):
        diff = _textured_image(nt, diff_path, "sRGB", (-440, 220))
        rough = _textured_image(nt, rough_path, "Non-Color", (-440, -60))
        nor = _textured_image(nt, nor_path, "Non-Color", (-440, -340))

        # Slightly darken concrete via glTF-safe Hue/Value mix or BaseColor factor
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs[7].default_value = (0.28, 0.34, 0.44, 1.0)
        mix.location = (-160, 220)
        nt.links.new(diff.outputs["Color"], mix.inputs[6])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])

        nt.links.new(rough.outputs["Color"], bsdf.inputs["Roughness"])
        bsdf.inputs["Metallic"].default_value = 0.22

        norm_map = nt.nodes.new("ShaderNodeNormalMap")
        norm_map.inputs["Strength"].default_value = 0.75
        norm_map.location = (-160, -340)
        nt.links.new(nor.outputs["Color"], norm_map.inputs["Color"])
        nt.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])
    else:
        bsdf.inputs["Base Color"].default_value = (0.06, 0.075, 0.105, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.25
        bsdf.inputs["Roughness"].default_value = 0.56

    # Hazard stripe material
    hazard_mat, h_nt, h_bsdf = _get_or_create("MAT_V2_HazardStripe")
    h_tex = _textured_image(h_nt, generated_tex["hazard_stripe"], "sRGB", (-320, 60))
    h_nt.links.new(h_tex.outputs["Color"], h_bsdf.inputs["Base Color"])
    h_bsdf.inputs["Metallic"].default_value = 0.08
    h_bsdf.inputs["Roughness"].default_value = 0.62

    return {
        "graphite": _solid_pbr("MAT_V2_DarkGraphite", (0.048, 0.058, 0.082, 1.0), 0.78, 0.42),
        "graphite_matte": _solid_pbr("MAT_V2_GraphiteMatte", (0.032, 0.038, 0.054, 1.0), 0.55, 0.62),
        "brushed_alu": _solid_pbr("MAT_V2_BrushedAluminium", (0.28, 0.32, 0.38, 1.0), 0.92, 0.29),
        "wall_panel": _solid_pbr("MAT_V2_WallPanel", (0.095, 0.118, 0.158, 1.0), 0.74, 0.44),
        "concrete_floor": floor_mat,
        "floor_grate": _solid_pbr("MAT_V2_FloorGrate", (0.035, 0.042, 0.058, 1.0), 0.85, 0.48),
        "vent_duct": _solid_pbr("MAT_V2_VentDuct", (0.24, 0.27, 0.33, 1.0), 0.88, 0.36),
        "cable_sheath": _solid_pbr("MAT_V2_CableSheath", (0.028, 0.03, 0.04, 1.0), 0.15, 0.68),
        "bolt_steel": _solid_pbr("MAT_V2_BoltSteel", (0.42, 0.46, 0.52, 1.0), 0.95, 0.24),
        "glass_smoked": _solid_pbr("MAT_V2_SmokedGlass", (0.06, 0.2, 0.32, 1.0), 0.12, 0.08, alpha=0.22),
        "emissive_blue": _solid_pbr(
            "MAT_V2_EmissiveBlue", (0.08, 0.48, 1.0, 1.0), 0.0, 0.15, (0.14, 0.56, 1.0, 1.0), 4.8
        ),
        "emissive_cyan": _solid_pbr(
            "MAT_V2_EmissiveCyan", (0.08, 0.88, 0.98, 1.0), 0.0, 0.12, (0.15, 0.9, 1.0, 1.0), 5.2
        ),
        "emissive_purple": _solid_pbr(
            "MAT_V2_EmissivePurple", (0.62, 0.28, 0.98, 1.0), 0.0, 0.18, (0.66, 0.33, 0.98, 1.0), 3.0
        ),
        "emissive_amber": _solid_pbr(
            "MAT_V2_EmissiveAmber", (0.98, 0.58, 0.06, 1.0), 0.0, 0.18, (1.0, 0.6, 0.08, 1.0), 4.2
        ),
        "emissive_cool_white": _solid_pbr(
            "MAT_V2_OverheadLED", (0.78, 0.92, 1.0, 1.0), 0.0, 0.1, (0.76, 0.9, 1.0, 1.0), 3.8
        ),
        "hazard_stripe": hazard_mat,
        "rack_01_label": _emissive_sign_material("MAT_V2_Label_Rack01", generated_tex["rack_01_label"], 2.2),
        "rack_02_label": _emissive_sign_material("MAT_V2_Label_Rack02", generated_tex["rack_02_label"], 2.2),
        "monitor_telemetry": _emissive_sign_material("MAT_V2_MonitorTelemetry", generated_tex["monitor_telemetry"], 2.4),
        "exit_sign": _emissive_sign_material("MAT_V2_ExitSign", generated_tex["exit_sign"], 3.0),
        "access_panel_ui": _emissive_sign_material("MAT_V2_AccessPanelUI", generated_tex["access_panel_ui"], 2.2),
    }
