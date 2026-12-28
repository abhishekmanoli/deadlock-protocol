"""
Reusable, glTF/Three.js-compatible PBR material library for Blender 4.5 LTS.
All materials strictly use Principled BSDF sockets supported by Blender's glTF 2.0 exporter
so they map cleanly to Three.js MeshStandardMaterial.
"""

import bpy


def _get_or_create(name: str):
    if name in bpy.data.materials:
        mat = bpy.data.materials[name]
    else:
        mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    return mat


def _set_principled(
    mat,
    base_color,
    metallic: float = 0.0,
    roughness: float = 0.5,
    emission_color=None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
):
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (300, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Alpha"].default_value = alpha

    if emission_color is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = emission_color
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if alpha < 1.0:
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "OPAQUE"
    return mat


def create_material_library() -> dict:
    """Builds and returns the reusable cyberpunk/industrial material dictionary."""
    return {
        "dark_metal": _set_principled(
            _get_or_create("MAT_DarkMetal_Structural"),
            base_color=(0.045, 0.068, 0.115, 1.0),
            metallic=0.86,
            roughness=0.38,
        ),
        "brushed_steel": _set_principled(
            _get_or_create("MAT_BrushedSteel_Trim"),
            base_color=(0.18, 0.22, 0.29, 1.0),
            metallic=0.92,
            roughness=0.28,
        ),
        "industrial_floor": _set_principled(
            _get_or_create("MAT_IndustrialFloor_Deck"),
            base_color=(0.055, 0.072, 0.105, 1.0),
            metallic=0.42,
            roughness=0.46,
        ),
        "floor_grate": _set_principled(
            _get_or_create("MAT_FloorGrate_Channel"),
            base_color=(0.025, 0.032, 0.048, 1.0),
            metallic=0.78,
            roughness=0.52,
        ),
        "server_chassis": _set_principled(
            _get_or_create("MAT_ServerChassis_Obsidian"),
            base_color=(0.028, 0.038, 0.062, 1.0),
            metallic=0.72,
            roughness=0.40,
        ),
        "server_blade": _set_principled(
            _get_or_create("MAT_ServerBlade_Face"),
            base_color=(0.07, 0.095, 0.145, 1.0),
            metallic=0.82,
            roughness=0.34,
        ),
        "vent_duct": _set_principled(
            _get_or_create("MAT_VentDuct_Aluminum"),
            base_color=(0.24, 0.28, 0.34, 1.0),
            metallic=0.88,
            roughness=0.36,
        ),
        "emissive_blue": _set_principled(
            _get_or_create("MAT_Emissive_ElectricBlue"),
            base_color=(0.06, 0.42, 1.0, 1.0),
            metallic=0.0,
            roughness=0.15,
            emission_color=(0.12, 0.52, 1.0, 1.0),
            emission_strength=4.5,
        ),
        "emissive_cyan": _set_principled(
            _get_or_create("MAT_Emissive_CyberCyan"),
            base_color=(0.08, 0.85, 0.96, 1.0),
            metallic=0.0,
            roughness=0.12,
            emission_color=(0.13, 0.88, 0.98, 1.0),
            emission_strength=5.2,
        ),
        "emissive_purple": _set_principled(
            _get_or_create("MAT_Emissive_AccentPurple"),
            base_color=(0.62, 0.28, 0.98, 1.0),
            metallic=0.0,
            roughness=0.2,
            emission_color=(0.66, 0.33, 0.97, 1.0),
            emission_strength=3.6,
        ),
        "glass_smoked": _set_principled(
            _get_or_create("MAT_Glass_SmokedPanel"),
            base_color=(0.06, 0.22, 0.34, 1.0),
            metallic=0.1,
            roughness=0.08,
            alpha=0.28,
        ),
    }
