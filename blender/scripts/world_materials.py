"""
Coherent, bright-architectural PBR Material Library for all 4 DEADLOCK PROTOCOL worlds.
Strictly glTF 2.0 / Three.js MeshStandardMaterial compatible Principled BSDF setups.
Uses real 1K CC0 concrete/metal maps where helpful, plus crisp procedural signage PNGs.
"""

import os
import bpy
import numpy as np


# Compact crisp 5x7 font for readable architectural signs & screens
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
    "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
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

    # 1. Telemetry Panoramic Screen
    p = os.path.join(tex_dir, "screen_ops_main.png")
    img = np.zeros((256, 512, 4), dtype=np.float32)
    img[:, :] = (0.025, 0.075, 0.145, 1.0)
    img[::24, :] = (0.07, 0.24, 0.38, 1.0)
    img[:, ::32] = (0.07, 0.24, 0.38, 1.0)
    img[:8, :] = (0.14, 0.85, 0.98, 1.0)
    img[-6:, :] = (0.14, 0.85, 0.98, 1.0)
    img[8:42, :] = (0.04, 0.16, 0.28, 1.0)
    _draw_text(img, "NEURAL OPS", 24, 15, 3, (0.75, 0.97, 1.0, 1.0))
    for i, (ratio, col) in enumerate([
        (0.78, (0.2, 0.68, 1.0, 1.0)),
        (0.62, (0.68, 0.38, 0.98, 1.0)),
        (0.86, (0.14, 0.88, 0.62, 1.0)),
        (0.48, (0.98, 0.66, 0.14, 1.0)),
        (0.72, (0.18, 0.9, 0.98, 1.0)),
    ]):
        x0 = 28 + i * 44
        img[70:228, x0:x0 + 28] = (0.05, 0.12, 0.22, 1.0)
        img[int(228 - ratio * 145):228, x0:x0 + 28] = col
    xs = np.arange(264, 492)
    ys1 = (132 + 36 * np.sin((xs - 264) * 0.065) + 12 * np.cos((xs - 264) * 0.18)).astype(int)
    ys2 = (175 + 22 * np.sin((xs - 264) * 0.05 + 1.4)).astype(int)
    for x, y1, y2 in zip(xs, ys1, ys2):
        img[max(48, y1 - 2):min(242, y1 + 3), x] = (0.2, 0.94, 1.0, 1.0)
        img[max(48, y2 - 2):min(242, y2 + 2), x] = (0.18, 0.92, 0.6, 1.0)
    out["screen_ops"] = _save_png(p, img, "tex_screen_ops")

    # 2. Server Cathedral Screen
    p2 = os.path.join(tex_dir, "screen_server_diag.png")
    img2 = np.zeros((256, 512, 4), dtype=np.float32)
    img2[:, :] = (0.02, 0.06, 0.12, 1.0)
    img2[:8, :] = (0.18, 0.62, 1.0, 1.0)
    img2[-6:, :] = (0.18, 0.62, 1.0, 1.0)
    _draw_text(img2, "SERVER GRID", 24, 18, 3, (0.65, 0.92, 1.0, 1.0))
    for r in range(5):
        for c in range(8):
            y0, x0 = 64 + r * 36, 28 + c * 58
            active = (r * 8 + c) % 7 != 0
            col = (0.16, 0.88, 0.65, 1.0) if active else (0.98, 0.62, 0.12, 1.0)
            img2[y0:y0 + 24, x0:x0 + 44] = col
    out["screen_server"] = _save_png(p2, img2, "tex_screen_server")

    # 3. Hazard Chevron Stripe
    p3 = os.path.join(tex_dir, "hazard_chevron.png")
    img3 = np.zeros((64, 512, 4), dtype=np.float32)
    yy, xx = np.mgrid[0:64, 0:512]
    stripe = ((xx + yy) // 28) % 2 == 0
    img3[stripe] = (0.96, 0.62, 0.08, 1.0)
    img3[~stripe] = (0.11, 0.13, 0.17, 1.0)
    out["hazard"] = _save_png(p3, img3, "tex_hazard_chevron")

    # 4. Power Warning Plaque
    p4 = os.path.join(tex_dir, "sign_power_warn.png")
    img4 = np.zeros((128, 512, 4), dtype=np.float32)
    img4[:, :] = (0.12, 0.11, 0.08, 1.0)
    img4[:14, :] = (0.96, 0.62, 0.08, 1.0)
    img4[-14:, :] = (0.96, 0.62, 0.08, 1.0)
    _draw_text(img4, "HIGH VOLTAGE", 44, 38, 6, (1.0, 0.78, 0.24, 1.0))
    out["sign_power"] = _save_png(p4, img4, "tex_sign_power")

    # 5. Core Chamber Sign
    p5 = os.path.join(tex_dir, "sign_neural_core.png")
    img5 = np.zeros((128, 512, 4), dtype=np.float32)
    img5[:, :] = (0.04, 0.08, 0.16, 1.0)
    img5[:8, :] = (0.2, 0.9, 1.0, 1.0)
    img5[-8:, :] = (0.68, 0.38, 1.0, 1.0)
    _draw_text(img5, "NEURAL CORE", 62, 40, 6, (0.85, 0.98, 1.0, 1.0))
    out["sign_core"] = _save_png(p5, img5, "tex_sign_core")

    return out


def _new_mat(name: str):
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


def _sign_mat(name: str, path: str, strength: float = 2.0):
    mat, nt, bsdf = _new_mat(name)
    tex = _img_node(nt, path, "sRGB", (-300, 60))
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = strength
    bsdf.inputs["Roughness"].default_value = 0.25
    bsdf.inputs["Metallic"].default_value = 0.05
    return mat


def create_world_materials(project_root: str, gen_tex: dict) -> dict:
    conc_dir = os.path.join(project_root, "public", "assets", "materials", "concrete")
    diff_p = os.path.join(conc_dir, "concrete_floor_worn_001_diff_1k.jpg")
    rough_p = os.path.join(conc_dir, "concrete_floor_worn_001_rough_1k.jpg")
    nor_p = os.path.join(conc_dir, "concrete_floor_worn_001_nor_gl_1k.jpg")

    # Bright-slate industrial concrete (NOT pitch black!)
    concrete_mat, c_nt, c_bsdf = _new_mat("MAT_World_Concrete")
    if os.path.exists(diff_p) and os.path.exists(rough_p) and os.path.exists(nor_p):
        d = _img_node(c_nt, diff_p, "sRGB", (-440, 220))
        r = _img_node(c_nt, rough_p, "Non-Color", (-440, -60))
        n = _img_node(c_nt, nor_p, "Non-Color", (-440, -320))
        mix = c_nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs[7].default_value = (0.62, 0.68, 0.78, 1.0)
        mix.location = (-160, 220)
        c_nt.links.new(d.outputs["Color"], mix.inputs[6])
        c_nt.links.new(mix.outputs[2], c_bsdf.inputs["Base Color"])
        c_nt.links.new(r.outputs["Color"], c_bsdf.inputs["Roughness"])
        nm = c_nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.65
        nm.location = (-160, -320)
        c_nt.links.new(n.outputs["Color"], nm.inputs["Color"])
        c_nt.links.new(nm.outputs["Normal"], c_bsdf.inputs["Normal"])
        c_bsdf.inputs["Metallic"].default_value = 0.14
    else:
        c_bsdf.inputs["Base Color"].default_value = (0.28, 0.32, 0.38, 1.0)
        c_bsdf.inputs["Roughness"].default_value = 0.56
        c_bsdf.inputs["Metallic"].default_value = 0.14

    hazard_mat, h_nt, h_bsdf = _new_mat("MAT_World_Hazard")
    h_tex = _img_node(h_nt, gen_tex["hazard"], "sRGB", (-280, 60))
    h_nt.links.new(h_tex.outputs["Color"], h_bsdf.inputs["Base Color"])
    h_bsdf.inputs["Roughness"].default_value = 0.58
    h_bsdf.inputs["Metallic"].default_value = 0.05

    return {
        # Coherent bright sci-fi architectural palette
        "ceramic_white": _solid("MAT_World_CeramicPanel", (0.72, 0.77, 0.84, 1.0), 0.12, 0.34),
        "brushed_alu": _solid("MAT_World_BrushedAlu", (0.52, 0.58, 0.66, 1.0), 0.90, 0.30),
        "graphite": _solid("MAT_World_Graphite", (0.14, 0.17, 0.22, 1.0), 0.78, 0.42),
        "slate_steel": _solid("MAT_World_SlateSteel", (0.22, 0.27, 0.35, 1.0), 0.72, 0.38),
        "painted_industrial": _solid("MAT_World_PaintedSteel", (0.25, 0.31, 0.38, 1.0), 0.35, 0.48),
        "turbine_yellow": _solid("MAT_World_TurbineAmber", (0.76, 0.52, 0.14, 1.0), 0.45, 0.42),
        "pipe_blue": _solid("MAT_World_PipeBlue", (0.16, 0.42, 0.68, 1.0), 0.58, 0.36),
        "pipe_copper": _solid("MAT_World_PipeCopper", (0.64, 0.36, 0.22, 1.0), 0.88, 0.34),
        "rubber_cable": _solid("MAT_World_RubberCable", (0.09, 0.1, 0.12, 1.0), 0.05, 0.78),
        "concrete": concrete_mat,
        "floor_dark_tile": _solid("MAT_World_DarkTile", (0.11, 0.14, 0.19, 1.0), 0.35, 0.42),
        "floor_light_tile": _solid("MAT_World_LightTile", (0.34, 0.40, 0.48, 1.0), 0.28, 0.36),
        "glass_blue": _solid("MAT_World_SmokedGlass", (0.18, 0.52, 0.74, 1.0), 0.15, 0.08, alpha=0.28),
        "glass_clear": _solid("MAT_World_ClearGlass", (0.58, 0.82, 0.96, 1.0), 0.08, 0.06, alpha=0.20),
        "emissive_white": _solid("MAT_World_LightWhite", (0.94, 0.97, 1.0, 1.0), 0.0, 0.1, (0.92, 0.96, 1.0, 1.0), 3.6),
        "emissive_cyan": _solid("MAT_World_LightCyan", (0.14, 0.88, 1.0, 1.0), 0.0, 0.12, (0.16, 0.9, 1.0, 1.0), 4.2),
        "emissive_blue": _solid("MAT_World_LightBlue", (0.16, 0.56, 1.0, 1.0), 0.0, 0.15, (0.18, 0.6, 1.0, 1.0), 4.0),
        "emissive_amber": _solid("MAT_World_LightAmber", (1.0, 0.64, 0.14, 1.0), 0.0, 0.16, (1.0, 0.66, 0.16, 1.0), 3.8),
        "emissive_purple": _solid("MAT_World_LightPurple", (0.68, 0.34, 1.0, 1.0), 0.0, 0.18, (0.7, 0.38, 1.0, 1.0), 3.2),
        "emissive_green": _solid("MAT_World_LightGreen", (0.16, 0.9, 0.56, 1.0), 0.0, 0.15, (0.18, 0.92, 0.58, 1.0), 3.4),
        "hazard": hazard_mat,
        "screen_ops": _sign_mat("MAT_World_ScreenOps", gen_tex["screen_ops"], 1.9),
        "screen_server": _sign_mat("MAT_World_ScreenServer", gen_tex["screen_server"], 1.8),
        "sign_power": _sign_mat("MAT_World_SignPower", gen_tex["sign_power"], 1.4),
        "sign_core": _sign_mat("MAT_World_SignCore", gen_tex["sign_core"], 2.0),
    }
