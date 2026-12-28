"""
Generates crisp, lightweight procedural PNG textures for DEADLOCK PROTOCOL server_room_v2
using numpy + Blender's built-in image writer (zero external Python dependencies).
Outputs into blender/materials/generated/ so they embed cleanly inside server_room_v2.glb.
"""

import os
import bpy
import numpy as np


# Minimal 5x7 uppercase bitmap font for sharp, readable rack labels & EXIT sign
FONT_5X7 = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}


def _save_rgba(path: str, arr: np.ndarray, name: str) -> str:
    """Writes an RGBA float32 [0..1] array (height, width, 4) top-down to PNG."""
    h, w, _ = arr.shape
    # Blender expects bottom-up pixel order
    flipped = np.flipud(np.clip(arr, 0.0, 1.0)).astype(np.float32)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True)
    img.pixels.foreach_set(flipped.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    return path


def _draw_text(canvas: np.ndarray, text: str, x0: int, y0: int, scale: int, color):
    h, w, _ = canvas.shape
    cx = x0
    for ch in text.upper():
        glyph = FONT_5X7.get(ch)
        if glyph:
            for r, row in enumerate(glyph):
                for c, bit in enumerate(row):
                    if bit == "1":
                        py0 = max(0, y0 + r * scale)
                        py1 = min(h, y0 + (r + 1) * scale)
                        px0 = max(0, cx + c * scale)
                        px1 = min(w, cx + (c + 1) * scale)
                        canvas[py0:py1, px0:px1] = color
        cx += 6 * scale


def generate_rack_label(out_path: str, text: str, subtext: str, accent_rgb) -> str:
    w, h = 512, 128
    img = np.zeros((h, w, 4), dtype=np.float32)
    img[:, :] = (0.04, 0.055, 0.085, 1.0)
    # Outer accent border
    img[:6, :] = (*accent_rgb, 1.0)
    img[-6:, :] = (*accent_rgb, 1.0)
    img[:, :8] = (*accent_rgb, 1.0)
    img[:, -8:] = (*accent_rgb, 1.0)
    # Side status indicator block
    img[22:106, 22:48] = (*accent_rgb, 1.0)
    # Main readable label
    _draw_text(img, text, 72, 24, 7, (0.94, 0.98, 1.0, 1.0))
    _draw_text(img, subtext, 74, 86, 4, (*accent_rgb, 1.0))
    # Subtle barcode bars on right
    for i in range(10):
        bx = 416 + i * 7
        bw = 4 if i % 3 == 0 else 2
        img[26:102, bx:bx + bw] = (0.72, 0.84, 0.95, 0.85)
    return _save_rgba(out_path, img, f"tex_{text}")


def generate_hazard_stripe(out_path: str) -> str:
    w, h = 512, 64
    img = np.zeros((h, w, 4), dtype=np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    stripe = ((xx + yy) // 28) % 2 == 0
    img[stripe] = (0.92, 0.56, 0.06, 1.0)  # Industrial amber
    img[~stripe] = (0.05, 0.06, 0.08, 1.0)  # Dark charcoal
    # Subtle top/bottom trim border
    img[:4, :] = (0.08, 0.09, 0.11, 1.0)
    img[-4:, :] = (0.08, 0.09, 0.11, 1.0)
    return _save_rgba(out_path, img, "tex_hazard_stripe")


def generate_monitor_telemetry(out_path: str) -> str:
    w, h = 512, 256
    img = np.zeros((h, w, 4), dtype=np.float32)
    img[:, :] = (0.015, 0.035, 0.075, 1.0)

    # Subtle grid
    img[::32, :] = (0.05, 0.16, 0.28, 1.0)
    img[:, ::32] = (0.05, 0.16, 0.28, 1.0)

    # Border & top header bar
    img[:6, :] = (0.12, 0.78, 0.96, 1.0)
    img[-4:, :] = (0.12, 0.78, 0.96, 1.0)
    img[:, :4] = (0.12, 0.78, 0.96, 1.0)
    img[:, -4:] = (0.12, 0.78, 0.96, 1.0)
    img[6:38, 4:-4] = (0.03, 0.11, 0.22, 1.0)
    _draw_text(img, "CORE GRID", 20, 14, 3, (0.2, 0.9, 1.0, 1.0))

    # Resource utilization bar chart (left panel)
    bars = [
        (0.76, (0.16, 0.62, 1.0, 1.0)),
        (0.58, (0.64, 0.34, 0.98, 1.0)),
        (0.84, (0.14, 0.88, 0.64, 1.0)),
        (0.45, (0.95, 0.62, 0.12, 1.0)),
        (0.68, (0.16, 0.86, 0.96, 1.0)),
    ]
    for idx, (ratio, col) in enumerate(bars):
        bx0 = 26 + idx * 42
        bx1 = bx0 + 26
        by1 = 224
        by0 = int(by1 - ratio * 150)
        img[70:by1, bx0:bx1] = (0.05, 0.09, 0.16, 1.0)
        img[by0:by1, bx0:bx1] = col

    # Right waveform graph
    xs = np.arange(256, 488)
    wave_y1 = (128 + 34 * np.sin((xs - 256) * 0.075) + 12 * np.cos((xs - 256) * 0.19)).astype(int)
    wave_y2 = (165 + 22 * np.sin((xs - 256) * 0.055 + 1.2)).astype(int)
    for x, y1, y2 in zip(xs, wave_y1, wave_y2):
        img[max(44, y1 - 2):min(244, y1 + 3), x] = (0.14, 0.92, 0.98, 1.0)
        img[max(44, y2 - 2):min(244, y2 + 2), x] = (0.16, 0.88, 0.56, 1.0)

    # Corner amber status pip
    img[14:28, 466:492] = (0.95, 0.62, 0.12, 1.0)
    return _save_rgba(out_path, img, "tex_monitor_telemetry")


def generate_exit_sign(out_path: str) -> str:
    w, h = 256, 96
    img = np.zeros((h, w, 4), dtype=np.float32)
    img[:, :] = (0.02, 0.16, 0.11, 1.0)
    img[:6, :] = (0.12, 0.92, 0.58, 1.0)
    img[-6:, :] = (0.12, 0.92, 0.58, 1.0)
    img[:, :6] = (0.12, 0.92, 0.58, 1.0)
    img[:, -6:] = (0.12, 0.92, 0.58, 1.0)
    _draw_text(img, "EXIT", 38, 20, 8, (0.78, 1.0, 0.9, 1.0))
    return _save_rgba(out_path, img, "tex_exit_sign")


def generate_access_panel_ui(out_path: str) -> str:
    w, h = 256, 384
    img = np.zeros((h, w, 4), dtype=np.float32)
    img[:, :] = (0.025, 0.045, 0.09, 1.0)
    img[:8, :] = (0.14, 0.72, 0.98, 1.0)
    img[-8:, :] = (0.14, 0.72, 0.98, 1.0)
    img[:, :8] = (0.14, 0.72, 0.98, 1.0)
    img[:, -8:] = (0.14, 0.72, 0.98, 1.0)
    # Top card scanner glow bar
    img[26:62, 28:-28] = (0.08, 0.34, 0.48, 1.0)
    img[36:52, 42:-42] = (0.18, 0.92, 1.0, 1.0)
    # Status amber LED dot
    img[80:98, 28:56] = (0.98, 0.62, 0.08, 1.0)
    img[80:98, 72:228] = (0.08, 0.18, 0.32, 1.0)
    # 3x4 keypad buttons
    for r in range(4):
        for c in range(3):
            y0 = 128 + r * 58
            x0 = 32 + c * 68
            col = (0.12, 0.85, 0.56, 1.0) if (r == 3 and c == 2) else (0.92, 0.28, 0.28, 1.0) if (r == 3 and c == 0) else (0.16, 0.46, 0.78, 1.0)
            img[y0:y0 + 44, x0:x0 + 54] = col
    return _save_rgba(out_path, img, "tex_access_panel_ui")


def generate_all_textures(out_dir: str) -> dict:
    os.makedirs(out_dir, exist_ok=True)
    return {
        "rack_01_label": generate_rack_label(
            os.path.join(out_dir, "label_rack_01.png"), "RACK-01", "P0 AUTH", (0.14, 0.56, 1.0)
        ),
        "rack_02_label": generate_rack_label(
            os.path.join(out_dir, "label_rack_02.png"), "RACK-02", "P1 CORE", (0.12, 0.88, 0.98)
        ),
        "hazard_stripe": generate_hazard_stripe(os.path.join(out_dir, "hazard_stripe.png")),
        "monitor_telemetry": generate_monitor_telemetry(os.path.join(out_dir, "monitor_telemetry.png")),
        "exit_sign": generate_exit_sign(os.path.join(out_dir, "exit_sign.png")),
        "access_panel_ui": generate_access_panel_ui(os.path.join(out_dir, "access_panel_ui.png")),
    }
