"""
GRAPHICS 2.0 — Realistic PBR Material Library for all 4 DEADLOCK PROTOCOL worlds.
Strictly glTF 2.0 / Three.js MeshStandardMaterial compatible Principled BSDF setups.

Wires ALL existing CC0 1K Poly Haven PBR packs already stored in public/assets/materials/:
  - metal_plate (diff, nor_gl, rough, metal, arm)
  - concrete_floor_worn_001 (diff, nor_gl, rough, arm)
  - concrete_floor_damaged_01 (diff, nor_gl, rough, arm)
And upgrades crisp 1024x512 procedural UI displays & signage.
"""

import os
import bpy
import numpy as np


# Crisp 5x7 bitmap font for readable architectural signs & telemetry screens
FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "01010", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def _save_png(path: str, arr: np.ndarray, name: str) -> str:
    h, w, _ = arr.shape
    flipped = np.flipud(np.clip(arr, 0.0, 1.0)).astype(np.float32)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True)
    img.pixels.foreach_set(flipped.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    return path


def _draw_text(canvas, text: str, x0: int, y0: int, scale: int, color):
    h, w, _ = canvas.shape
    cx = x0
    for ch in text.upper():
        glyph = FONT.get(ch)
        if glyph:
            for r, row in enumerate(glyph):
                for c, bit in enumerate(row):
                    if bit == "1":
                        py0, py1 = max(0, y0 + r * scale), min(h, y0 + (r + 1) * scale)
                        px0, px1 = max(0, cx + c * scale), min(w, cx + (c + 1) * scale)
                        canvas[py0:py1, px0:px1] = color
        cx += 6 * scale


def generate_world_textures(tex_dir: str) -> dict:
    os.makedirs(tex_dir, exist_ok=True)
    out = {}

    # 1. Crisp 1024x512 Tactical Operations Main Display
    p = os.path.join(tex_dir, "screen_ops_main.png")
    img = np.zeros((512, 1024, 4), dtype=np.float32)
    img[:, :] = (0.018, 0.048, 0.095, 1.0)
    img[::32, :] = (0.045, 0.14, 0.24, 1.0)
    img[:, ::32] = (0.045, 0.14, 0.24, 1.0)
    img[::128, :] = (0.075, 0.24, 0.38, 1.0)
    img[:, ::128] = (0.075, 0.24, 0.38, 1.0)
    img[:10, :] = (0.14, 0.85, 0.98, 1.0)
    img[-8:, :] = (0.14, 0.85, 0.98, 1.0)
    img[10:76, :] = (0.032, 0.11, 0.20, 1.0)
    img[76:80, :] = (0.16, 0.72, 0.94, 1.0)
    _draw_text(img, "NEXUS-9 :: NEURAL OPS", 40, 26, 5, (0.82, 0.97, 1.0, 1.0))
    _draw_text(img, "SAFE", 856, 26, 5, (0.20, 0.92, 0.64, 1.0))

    # Resource allocation columns
    bars = [
        ("P0", 0.78, (0.22, 0.68, 1.0, 1.0)),
        ("P1", 0.62, (0.68, 0.40, 0.98, 1.0)),
        ("P2", 0.86, (0.14, 0.88, 0.62, 1.0)),
        ("P3", 0.48, (0.98, 0.66, 0.16, 1.0)),
        ("P4", 0.72, (0.18, 0.90, 0.98, 1.0)),
    ]
    for i, (lbl, ratio, col) in enumerate(bars):
        x0 = 48 + i * 86
        img[118:432, x0:x0 + 58] = (0.04, 0.095, 0.175, 1.0)
        img[118:122, x0:x0 + 58] = (0.12, 0.36, 0.56, 1.0)
        top = int(432 - ratio * 290)
        img[top:432, x0 + 6:x0 + 52] = col
        # Subtle segmented LED notches
        for sy in range(top, 430, 18):
            img[sy:sy + 3, x0 + 6:x0 + 52] = (0.02, 0.06, 0.12, 1.0)
        _draw_text(img, lbl, x0 + 8, 448, 4, (0.72, 0.90, 1.0, 1.0))

    # Right panel dual live telemetry waveforms + matrix mini-grid
    img[112:348, 504:984] = (0.024, 0.068, 0.13, 1.0)
    img[112:116, 504:984] = (0.14, 0.56, 0.78, 1.0)
    xs = np.arange(518, 970)
    ys1 = (205 + 56 * np.sin((xs - 518) * 0.042) + 18 * np.cos((xs - 518) * 0.13)).astype(int)
    ys2 = (268 + 34 * np.sin((xs - 518) * 0.032 + 1.4)).astype(int)
    for x, y1, y2 in zip(xs, ys1, ys2):
        img[max(122, y1 - 3):min(340, y1 + 4), x] = (0.20, 0.94, 1.0, 1.0)
        img[max(122, y2 - 2):min(340, y2 + 3), x] = (0.16, 0.90, 0.62, 1.0)

    img[372:476, 504:984] = (0.024, 0.068, 0.13, 1.0)
    for r in range(3):
        for c in range(10):
            y0 = 386 + r * 28
            x0 = 520 + c * 45
            col = (0.16, 0.86, 0.62, 1.0) if (r * 10 + c) % 6 != 0 else (0.98, 0.64, 0.14, 1.0)
            img[y0:y0 + 18, x0:x0 + 34] = col
    out["screen_ops"] = _save_png(p, img, "tex_screen_ops")

    # 2. Crisp 1024x512 Server Grid Diagnostic Display
    p2 = os.path.join(tex_dir, "screen_server_diag.png")
    img2 = np.zeros((512, 1024, 4), dtype=np.float32)
    img2[:, :] = (0.015, 0.042, 0.088, 1.0)
    img2[:10, :] = (0.18, 0.62, 1.0, 1.0)
    img2[-8:, :] = (0.18, 0.62, 1.0, 1.0)
    img2[10:74, :] = (0.03, 0.10, 0.18, 1.0)
    _draw_text(img2, "SERVER GRID DIAGNOSTICS", 40, 26, 5, (0.70, 0.94, 1.0, 1.0))
    for r in range(5):
        for c in range(8):
            y0, x0 = 112 + r * 74, 44 + c * 118
            active = (r * 8 + c) % 7 != 0
            border = (0.16, 0.72, 0.96, 1.0) if active else (0.98, 0.62, 0.14, 1.0)
            fill = (0.05, 0.24, 0.26, 1.0) if active else (0.28, 0.16, 0.04, 1.0)
            img2[y0:y0 + 54, x0:x0 + 98] = border
            img2[y0 + 4:y0 + 50, x0 + 4:x0 + 94] = fill
            bar_w = int(76 * (0.45 + 0.5 * ((r * 7 + c * 3) % 5) / 4))
            img2[y0 + 34:y0 + 44, x0 + 10:x0 + 10 + bar_w] = border
            img2[y0 + 12:y0 + 22, x0 + 12:x0 + 28] = (0.2, 0.94, 0.68, 1.0) if active else (1.0, 0.68, 0.18, 1.0)
    out["screen_server"] = _save_png(p2, img2, "tex_screen_server")

    # 3. Crisp 1024x128 Hazard Chevron Stripe (with subtle wear modulation)
    p3 = os.path.join(tex_dir, "hazard_chevron.png")
    img3 = np.zeros((128, 1024, 4), dtype=np.float32)
    yy, xx = np.mgrid[0:128, 0:1024]
    stripe = ((xx + yy) // 56) % 2 == 0
    wear = 0.88 + 0.12 * np.sin(xx * 0.05) * np.cos(yy * 0.11)
    img3[stripe] = (0.92, 0.58, 0.08, 1.0)
    img3[~stripe] = (0.10, 0.12, 0.15, 1.0)
    img3[:, :, :3] *= wear[:, :, None]
    out["hazard"] = _save_png(p3, img3, "tex_hazard_chevron")

    # 4. Crisp 1024x256 Power Warning Plaque
    p4 = os.path.join(tex_dir, "sign_power_warn.png")
    img4 = np.zeros((256, 1024, 4), dtype=np.float32)
    img4[:, :] = (0.10, 0.095, 0.078, 1.0)
    img4[:24, :] = (0.94, 0.60, 0.08, 1.0)
    img4[-24:, :] = (0.94, 0.60, 0.08, 1.0)
    img4[:, :18] = (0.94, 0.60, 0.08, 1.0)
    img4[:, -18:] = (0.94, 0.60, 0.08, 1.0)
    _draw_text(img4, "HIGH VOLTAGE", 92, 86, 12, (1.0, 0.78, 0.24, 1.0))
    out["sign_power"] = _save_png(p4, img4, "tex_sign_power")

    # 5. Crisp 1024x256 Neural Core Banner
    p5 = os.path.join(tex_dir, "sign_neural_core.png")
    img5 = np.zeros((256, 1024, 4), dtype=np.float32)
    img5[:, :] = (0.032, 0.068, 0.135, 1.0)
    img5[:16, :] = (0.18, 0.88, 1.0, 1.0)
    img5[-16:, :] = (0.68, 0.36, 1.0, 1.0)
    img5[28:32, 48:976] = (0.20, 0.78, 0.96, 1.0)
    img5[224:228, 48:976] = (0.62, 0.38, 0.98, 1.0)
    _draw_text(img5, "NEURAL CORE", 122, 86, 12, (0.86, 0.98, 1.0, 1.0))
    out["sign_core"] = _save_png(p5, img5, "tex_sign_core")

    return out


def _new_mat(name: str):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (160, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat, nt, bsdf


def _solid(name: str, color, metallic: float, roughness: float, emission=None, strength=0.0, alpha=1.0):
    mat, _, bsdf = _new_mat(name)
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None and strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0 and hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    return mat


def _img_node(nt, path: str, colorspace: str, loc):
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = img
    n.location = loc
    return n


def _sign_mat(name: str, path: str, strength: float = 1.9):
    mat, nt, bsdf = _new_mat(name)
    tex = _img_node(nt, path, "sRGB", (-300, 60))
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = strength
    bsdf.inputs["Roughness"].default_value = 0.24
    bsdf.inputs["Metallic"].default_value = 0.05
    return mat


def _pbr_textured_mat(
    name: str,
    diff_path: str,
    arm_path: str,
    nor_path: str,
    tint=(1.0, 1.0, 1.0, 1.0),
    normal_strength: float = 0.65,
    metallic_override: float | None = None,
    roughness_bias: float | None = None,
    fallback_color=(0.3, 0.35, 0.42, 1.0),
    fallback_metallic: float = 0.2,
    fallback_roughness: float = 0.5,
):
    """
    Creates a genuine glTF-compatible PBR material using packed ARM (AO/Roughness/Metallic)
    JPEG maps + Normal map + tinted Base Color map — keeping GLB sizes compact and crisp.
    """
    mat, nt, bsdf = _new_mat(name)
    if not (os.path.exists(diff_path) and os.path.exists(arm_path) and os.path.exists(nor_path)):
        bsdf.inputs["Base Color"].default_value = fallback_color
        bsdf.inputs["Metallic"].default_value = fallback_metallic
        bsdf.inputs["Roughness"].default_value = fallback_roughness
        return mat

    diff_n = _img_node(nt, diff_path, "sRGB", (-520, 260))
    arm_n = _img_node(nt, arm_path, "Non-Color", (-520, -20))
    nor_n = _img_node(nt, nor_path, "Non-Color", (-520, -300))

    # Split packed ARM JPEG: R = AO, G = Roughness, B = Metallic
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    sep.location = (-260, -20)
    nt.links.new(arm_n.outputs["Color"], sep.inputs["Color"])

    # Multiply Base Color by tint
    tint_mix = nt.nodes.new("ShaderNodeMix")
    tint_mix.data_type = "RGBA"
    tint_mix.blend_type = "MULTIPLY"
    tint_mix.inputs["Factor"].default_value = 1.0
    tint_mix.inputs[7].default_value = tint
    tint_mix.location = (-220, 260)
    nt.links.new(diff_n.outputs["Color"], tint_mix.inputs[6])

    # Subtle baked AO multiplication directly into Base Color for reliable glTF shading
    ao_mix = nt.nodes.new("ShaderNodeMix")
    ao_mix.data_type = "RGBA"
    ao_mix.blend_type = "MULTIPLY"
    ao_mix.inputs["Factor"].default_value = 0.45
    ao_mix.location = (-40, 260)
    nt.links.new(tint_mix.outputs[2], ao_mix.inputs[6])
    nt.links.new(sep.outputs["Red"], ao_mix.inputs[7])
    nt.links.new(ao_mix.outputs[2], bsdf.inputs["Base Color"])

    if roughness_bias is not None:
        r_map = nt.nodes.new("ShaderNodeMapRange")
        r_map.location = (-40, -20)
        r_map.inputs["To Min"].default_value = max(0.08, roughness_bias - 0.18)
        r_map.inputs["To Max"].default_value = min(0.95, roughness_bias + 0.18)
        nt.links.new(sep.outputs["Green"], r_map.inputs["Value"])
        nt.links.new(r_map.outputs["Result"], bsdf.inputs["Roughness"])
    else:
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])

    if metallic_override is not None:
        bsdf.inputs["Metallic"].default_value = metallic_override
    else:
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = normal_strength
    nm.location = (-160, -300)
    nt.links.new(nor_n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def create_world_materials(project_root: str, gen_tex: dict) -> dict:
    conc_dir = os.path.join(project_root, "public", "assets", "materials", "concrete")
    floor_dir = os.path.join(project_root, "public", "assets", "materials", "floors")
    metal_dir = os.path.join(project_root, "public", "assets", "materials", "metal")

    c_diff = os.path.join(conc_dir, "concrete_floor_worn_001_diff_1k.jpg")
    c_arm = os.path.join(conc_dir, "concrete_floor_worn_001_arm_1k.jpg")
    c_nor = os.path.join(conc_dir, "concrete_floor_worn_001_nor_gl_1k.jpg")

    f_diff = os.path.join(floor_dir, "concrete_floor_damaged_01_diff_1k.jpg")
    f_arm = os.path.join(floor_dir, "concrete_floor_damaged_01_arm_1k.jpg")
    f_nor = os.path.join(floor_dir, "concrete_floor_damaged_01_nor_gl_1k.jpg")

    m_diff = os.path.join(metal_dir, "metal_plate_diff_1k.jpg")
    m_arm = os.path.join(metal_dir, "metal_plate_arm_1k.jpg")
    m_nor = os.path.join(metal_dir, "metal_plate_nor_gl_1k.jpg")

    # Realistic PBR surfaces wired to the project's existing 1K CC0 maps
    concrete_mat = _pbr_textured_mat(
        "MAT_World_Concrete",
        c_diff, c_arm, c_nor,
        tint=(0.64, 0.70, 0.80, 1.0),
        normal_strength=0.68,
        metallic_override=0.12,
        roughness_bias=0.62,
        fallback_color=(0.30, 0.34, 0.40, 1.0),
    )
    floor_dark_mat = _pbr_textured_mat(
        "MAT_World_DarkTile",
        f_diff, f_arm, f_nor,
        tint=(0.34, 0.40, 0.50, 1.0),
        normal_strength=0.72,
        metallic_override=0.22,
        roughness_bias=0.48,
        fallback_color=(0.12, 0.15, 0.21, 1.0),
    )
    floor_light_mat = _pbr_textured_mat(
        "MAT_World_LightTile",
        c_diff, c_arm, c_nor,
        tint=(0.74, 0.80, 0.88, 1.0),
        normal_strength=0.38,
        metallic_override=0.20,
        roughness_bias=0.38,
        fallback_color=(0.36, 0.42, 0.50, 1.0),
    )
    ceramic_mat = _pbr_textured_mat(
        "MAT_World_CeramicPanel",
        c_diff, c_arm, c_nor,
        tint=(0.92, 0.96, 1.0, 1.0),
        normal_strength=0.22,
        metallic_override=0.10,
        roughness_bias=0.34,
        fallback_color=(0.70, 0.75, 0.82, 1.0),
    )
    brushed_alu_mat = _pbr_textured_mat(
        "MAT_World_BrushedAlu",
        m_diff, m_arm, m_nor,
        tint=(0.86, 0.92, 1.0, 1.0),
        normal_strength=0.42,
        metallic_override=0.82,
        roughness_bias=0.32,
        fallback_color=(0.54, 0.60, 0.68, 1.0),
    )
    graphite_mat = _pbr_textured_mat(
        "MAT_World_Graphite",
        m_diff, m_arm, m_nor,
        tint=(0.30, 0.34, 0.42, 1.0),
        normal_strength=0.52,
        metallic_override=0.72,
        roughness_bias=0.44,
        fallback_color=(0.14, 0.17, 0.22, 1.0),
    )
    slate_steel_mat = _pbr_textured_mat(
        "MAT_World_SlateSteel",
        m_diff, m_arm, m_nor,
        tint=(0.46, 0.54, 0.66, 1.0),
        normal_strength=0.48,
        metallic_override=0.66,
        roughness_bias=0.38,
        fallback_color=(0.22, 0.27, 0.35, 1.0),
    )
    painted_ind_mat = _pbr_textured_mat(
        "MAT_World_PaintedSteel",
        m_diff, m_arm, m_nor,
        tint=(0.48, 0.56, 0.66, 1.0),
        normal_strength=0.55,
        metallic_override=0.34,
        roughness_bias=0.50,
        fallback_color=(0.25, 0.31, 0.38, 1.0),
    )

    hazard_mat, h_nt, h_bsdf = _new_mat("MAT_World_Hazard")
    h_tex = _img_node(h_nt, gen_tex["hazard"], "sRGB", (-280, 60))
    h_nt.links.new(h_tex.outputs["Color"], h_bsdf.inputs["Base Color"])
    h_bsdf.inputs["Roughness"].default_value = 0.56
    h_bsdf.inputs["Metallic"].default_value = 0.08

    return {
        "ceramic_white": ceramic_mat,
        "brushed_alu": brushed_alu_mat,
        "graphite": graphite_mat,
        "slate_steel": slate_steel_mat,
        "painted_industrial": painted_ind_mat,
        "turbine_yellow": _solid("MAT_World_TurbineAmber", (0.76, 0.52, 0.14, 1.0), 0.45, 0.40),
        "pipe_blue": _solid("MAT_World_PipeBlue", (0.16, 0.42, 0.68, 1.0), 0.58, 0.34),
        "pipe_copper": _solid("MAT_World_PipeCopper", (0.66, 0.38, 0.22, 1.0), 0.86, 0.32),
        "rubber_cable": _solid("MAT_World_RubberCable", (0.09, 0.10, 0.12, 1.0), 0.05, 0.78),
        "concrete": concrete_mat,
        "floor_dark_tile": floor_dark_mat,
        "floor_light_tile": floor_light_mat,
        "glass_blue": _solid("MAT_World_SmokedGlass", (0.18, 0.52, 0.74, 1.0), 0.15, 0.08, alpha=0.28),
        "glass_clear": _solid("MAT_World_ClearGlass", (0.58, 0.82, 0.96, 1.0), 0.08, 0.06, alpha=0.20),
        "emissive_white": _solid("MAT_World_LightWhite", (0.94, 0.97, 1.0, 1.0), 0.0, 0.1, (0.92, 0.96, 1.0, 1.0), 3.4),
        "emissive_cyan": _solid("MAT_World_LightCyan", (0.14, 0.88, 1.0, 1.0), 0.0, 0.12, (0.16, 0.9, 1.0, 1.0), 4.0),
        "emissive_blue": _solid("MAT_World_LightBlue", (0.16, 0.56, 1.0, 1.0), 0.0, 0.15, (0.18, 0.6, 1.0, 1.0), 3.8),
        "emissive_amber": _solid("MAT_World_LightAmber", (1.0, 0.64, 0.14, 1.0), 0.0, 0.16, (1.0, 0.66, 0.16, 1.0), 3.6),
        "emissive_purple": _solid("MAT_World_LightPurple", (0.68, 0.34, 1.0, 1.0), 0.0, 0.18, (0.7, 0.38, 1.0, 1.0), 3.1),
        "emissive_green": _solid("MAT_World_LightGreen", (0.16, 0.9, 0.56, 1.0), 0.0, 0.15, (0.18, 0.92, 0.58, 1.0), 3.2),
        "hazard": hazard_mat,
        "screen_ops": _sign_mat("MAT_World_ScreenOps", gen_tex["screen_ops"], 1.85),
        "screen_server": _sign_mat("MAT_World_ScreenServer", gen_tex["screen_server"], 1.75),
        "sign_power": _sign_mat("MAT_World_SignPower", gen_tex["sign_power"], 1.35),
        "sign_core": _sign_mat("MAT_World_SignCore", gen_tex["sign_core"], 1.9),
    }
