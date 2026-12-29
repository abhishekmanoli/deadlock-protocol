"""
Generates and exports all 4 distinct, monumental Blender 4.5 LTS environments for DEADLOCK PROTOCOL:
  A. public/assets/environment/operations-centre/operations_centre.glb
  B. public/assets/environment/server-cathedral/server_cathedral.glb
  C. public/assets/environment/power-complex/industrial_power_complex.glb
  D. public/assets/environment/neural-core/neural_core_chamber.glb

Each also saves its own editable .blend source inside blender/scenes/.
"""

import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from world_materials import generate_world_textures, create_world_materials
from modular_lib import (
    get_col,
    box,
    cyl,
    torus,
    sign_plane,
    group,
    server_tower,
    operator_desk,
    glass_railing,
    export_environment_glb,
)


def fresh_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tex_dir = os.path.join(PROJECT_ROOT, "blender", "materials", "world_textures")
    gen = generate_world_textures(tex_dir)
    mats = create_world_materials(PROJECT_ROOT, gen)
    return mats


# ==============================================================================
# A. NEURAL OPERATIONS CENTRE (Mission 1 & 2 / Default Hub)
# ==============================================================================
def build_operations_centre():
    mats = fresh_scene()
    root = get_col("OperationsCentre")
    arch = get_col("Architecture", root)
    furn = get_col("Workstations", root)

    # Bright multi-tier architectural floor (18m x 18m) with radial expansion seams
    cyl("Ops_Floor_Base", 10.6, 0.3, (0, 0, -0.15), mats["floor_light_tile"], arch, verts=32)
    cyl("Ops_Floor_InnerDais", 3.6, 0.14, (0, 0, 0.07), mats["ceramic_white"], arch, verts=32)
    torus("Ops_Floor_CyanRing", 3.7, 0.06, (0, 0, 0.08), mats["emissive_cyan"], arch, major_seg=48)
    torus("Ops_Floor_OuterTrim", 8.8, 0.08, (0, 0, 0.04), mats["brushed_alu"], arch, major_seg=48)
    torus("Ops_Floor_MidTrim", 6.2, 0.035, (0, 0, 0.015), mats["graphite"], arch, major_seg=48)
    for si in range(8):
        sa = (si / 8) * math.pi * 2
        box(
            f"Ops_FloorSeam_{si}",
            (4.8, 0.04, 0.014),
            (math.cos(sa) * 6.3, math.sin(sa) * 6.3, 0.008),
            mats["graphite"],
            arch,
            rot=(0, 0, sa),
        )

    # Outer bright ceramic & brushed-steel rotunda walls (12-sided, panel seams, skirting & tall glass bays)
    for i in range(12):
        ang = (i / 12) * math.pi * 2
        wx, wy = math.cos(ang) * 11.4, math.sin(ang) * 11.4
        rot_z = ang + math.pi * 0.5
        if i in (0, 6):
            box(f"Ops_WallLow_{i}", (5.8, 0.32, 1.3), (wx, wy, 0.65), mats["ceramic_white"], arch, bevel=0.03, rot=(0, 0, rot_z))
            box(f"Ops_Window_{i}", (5.4, 0.08, 6.2), (wx, wy, 4.4), mats["glass_blue"], arch, rot=(0, 0, rot_z))
            box(f"Ops_WallTop_{i}", (5.8, 0.36, 1.2), (wx, wy, 8.1), mats["slate_steel"], arch, rot=(0, 0, rot_z))
            # Architectural window mullions
            for mx in (-1.75, 0.0, 1.75):
                ox = wx - math.sin(ang) * mx
                oy = wy + math.cos(ang) * mx
                box(f"Ops_Mullion_{i}_{mx}", (0.1, 0.14, 6.2), (ox, oy, 4.4), mats["graphite"], arch, rot=(0, 0, rot_z))
        else:
            box(f"Ops_Wall_{i}", (5.8, 0.34, 8.6), (wx, wy, 4.3), mats["ceramic_white"] if i % 2 == 0 else mats["slate_steel"], arch, bevel=0.04, rot=(0, 0, rot_z))
            # Recessed horizontal panel seam & baseboard skirting
            box(f"Ops_WallSkirt_{i}", (5.7, 0.42, 0.28), (wx, wy, 0.14), mats["graphite"], arch, rot=(0, 0, rot_z))
            box(f"Ops_WallSeamH_{i}", (5.65, 0.39, 0.08), (wx, wy, 3.1), mats["brushed_alu"], arch, rot=(0, 0, rot_z))
            box(f"Ops_WallVent_{i}", (2.2, 0.4, 0.45), (wx, wy, 5.45), mats["graphite"], arch, rot=(0, 0, rot_z))
        # Tall slender structural rib between walls
        pa = ang + math.pi / 12
        px, py = math.cos(pa) * 11.0, math.sin(pa) * 11.0
        box(f"Ops_Pillar_{i}", (0.58, 0.62, 8.8), (px, py, 4.4), mats["graphite"], arch, bevel=0.03, rot=(0, 0, pa + math.pi * 0.5))
        box(f"Ops_PillarLED_{i}", (0.07, 0.05, 7.2), (px * 0.96, py * 0.96, 4.2), mats["emissive_cyan" if i % 2 == 0 else "emissive_blue"], arch, rot=(0, 0, pa + math.pi * 0.5))
        # Overhead skylight structural spoke connecting pillar to ceiling light halo
        box(
            f"Ops_CeilingSpoke_{i}",
            (3.9, 0.24, 0.32),
            (math.cos(pa) * 8.9, math.sin(pa) * 8.9, 8.55),
            mats["brushed_alu"],
            arch,
            rot=(0, 0, pa),
        )

    # Perimeter server cabinets nestled against outer wall bays (outside collision radius!)
    for idx, deg in enumerate((65, 115, 200, 340)):
        rad = math.radians(deg)
        sx, sy = math.cos(rad) * 10.45, math.sin(rad) * 10.45
        server_tower(f"Ops_PerimRack_{idx}", (sx, sy, 0.0), rad + math.pi * 0.5, mats, furn, "emissive_cyan" if idx % 2 == 0 else "emissive_blue", height=2.9)

    # Heroic panoramic focal wall on North arc (3 wide architectural displays, NOT repetitive wallpaper)
    for idx, deg in enumerate((-24, 0, 24)):
        rad = math.radians(90 + deg)
        sx, sy = math.cos(rad) * 10.1, math.sin(rad) * 10.1
        rot_z = rad - math.pi * 0.5
        w_b = 4.2 if idx == 1 else 3.2
        h_b = 2.6 if idx == 1 else 2.2
        z_b = 2.85 if idx == 1 else 2.65
        box(f"Ops_PanoramaBezel_{idx}", (w_b, 0.16, h_b), (sx, sy, z_b), mats["graphite"], furn, bevel=0.02, rot=(0, 0, rot_z))
        sign_plane(
            f"Ops_PanoramaUI_{idx}",
            w_b - 0.24,
            h_b - 0.24,
            (sx * 0.985, sy * 0.985, z_b),
            (math.pi * 0.5, 0, rot_z),
            mats["screen_ops" if idx == 1 else "screen_server"],
            furn,
        )

    # Subtle slim upper architectural gallery ring (raised high to z=6.6 so it NEVER blocks sightlines!)
    torus("Ops_Mezzanine_Ring", 9.9, 0.22, (0, 0, 6.6), mats["slate_steel"], arch, major_seg=48, minor_seg=8)
    for i in range(10):
        ang = (i / 10) * math.pi * 2
        gx, gy = math.cos(ang) * 9.5, math.sin(ang) * 9.5
        glass_railing(f"Ops_MezzRail_{i}", 5.2, (gx, gy, 6.72), ang + math.pi * 0.5, mats, arch)

    # 4 Operator workstations arranged cleanly around the command dais
    for idx, deg in enumerate((42, 138, 222, 318)):
        rad = math.radians(deg)
        ox, oy = math.cos(rad) * 6.0, math.sin(rad) * 6.0
        operator_desk(f"Ops_Desk_{idx}", (ox, oy, 0.0), rad + math.pi * 0.5, mats, furn)

    # Low-profile sculpted central command dais (keeps forward view to hero displays 100% open!)
    cyl("Ops_Core_Base", 1.9, 0.68, (0, 0, 0.42), mats["graphite"], furn, verts=24)
    cyl("Ops_Core_Trim", 2.05, 0.09, (0, 0, 0.78), mats["brushed_alu"], furn, verts=24)
    cyl("Ops_Core_Glass", 1.78, 0.06, (0, 0, 0.84), mats["emissive_cyan"], furn, verts=24)

    # High airy skylight ceiling halo (8.8m high so normal gameplay camera sees space & depth, not ceiling!)
    cyl("Ops_Ceiling_Outer", 12.2, 0.35, (0, 0, 8.85), mats["graphite"], arch, verts=24)
    torus("Ops_Ceiling_LightRing", 7.4, 0.2, (0, 0, 8.5), mats["emissive_white"], arch, major_seg=48)
    torus("Ops_Ceiling_AccentRing", 4.6, 0.1, (0, 0, 8.4), mats["emissive_cyan"], arch, major_seg=48)

    export_environment_glb(
        os.path.join(PROJECT_ROOT, "public", "assets", "environment", "operations-centre", "operations_centre.glb"),
        os.path.join(PROJECT_ROOT, "blender", "scenes", "operations_centre.blend"),
    )


# ==============================================================================
# B. THE SERVER CATHEDRAL (Mission 3: Safe Sequence)
# ==============================================================================
def build_server_cathedral():
    mats = fresh_scene()
    root = get_col("ServerCathedral")
    arch = get_col("Architecture", root)
    racks = get_col("ServerTowers", root)

    # Grand nave floor (18m x 22m) with segmented central aisle seams
    box("Cath_Floor_Main", (18.0, 22.0, 0.24), (0, 0, -0.12), mats["concrete"], arch, uv_scale=3.0)
    box("Cath_Aisle_Center", (5.6, 21.4, 0.06), (0, 0, 0.01), mats["floor_light_tile"], arch, bevel=0.015, uv_scale=2.5)
    for sx in (-2.9, 2.9):
        box(f"Cath_AisleGlow_{sx}", (0.12, 21.0, 0.025), (sx, 0, 0.03), mats["emissive_cyan"], arch)
    for sy in (-8.4, -5.6, -2.8, 0.0, 2.8, 5.6, 8.4):
        box(f"Cath_AisleSeam_{sy}", (5.5, 0.08, 0.015), (0, sy, 0.038), mats["graphite"], arch)

    # Outer cathedral walls with brushed-aluminium pilasters
    for sx in (-8.8, 8.8):
        box(f"Cath_Wall_{sx}", (0.4, 22.2, 8.6), (sx, 0, 4.3), mats["slate_steel"], arch)
    box("Cath_Wall_North", (18.0, 0.45, 8.6), (0, 10.9, 4.3), mats["graphite"], arch)
    box("Cath_Wall_South", (18.0, 0.45, 8.6), (0, -10.9, 4.3), mats["graphite"], arch)

    # Giant illuminated server grid apse display on North end
    box("Cath_Apse_Bezel", (6.8, 0.2, 3.8), (0, 10.55, 4.2), mats["graphite"], arch, bevel=0.03)
    sign_plane("Cath_Apse_UI", 6.3, 3.3, (0, 10.42, 4.2), (math.pi * 0.5, 0, 0), mats["screen_server"], arch)

    # 12 Monumental 4.2m Tall Server Towers lining both sides of the nave
    for i in range(6):
        y = -6.8 + i * 2.85
        server_tower(f"Cath_Tower_L_{i}", (-5.0, y, 0.0), math.pi * 0.5, mats, racks, "emissive_blue" if i % 2 == 0 else "emissive_cyan", height=4.2)
        server_tower(f"Cath_Tower_R_{i}", (5.0, y, 0.0), -math.pi * 0.5, mats, racks, "emissive_cyan" if i % 2 == 0 else "emissive_blue", height=4.2)

    # 5 Vaulted Cathedral Structural Arch Ribs soaring overhead
    for i in range(5):
        y = -8.0 + i * 4.0
        for sx in (-7.2, 7.2):
            box(f"Cath_RibCol_{i}_{sx}", (0.7, 0.72, 8.4), (sx, y, 4.2), mats["graphite"], arch, bevel=0.03)
            box(f"Cath_RibLight_{i}_{sx}", (0.08, 0.08, 7.6), (sx * 0.94, y, 4.1), mats["emissive_blue"], arch)
        box(f"Cath_RibBeam_{i}", (15.2, 0.65, 0.72), (0, y, 8.05), mats["graphite"], arch, bevel=0.03)
        box(f"Cath_OverheadLED_{i}", (4.2, 0.22, 0.06), (0, y, 7.65), mats["emissive_white"], arch)

    # Elevated glass-railed mezzanine walkways along both sides (Z = 4.6m)
    for sx in (-7.2, 7.2):
        box(f"Cath_Mezz_{sx}", (2.4, 21.0, 0.22), (sx, 0, 4.6), mats["brushed_alu"], arch)
        glass_railing(f"Cath_MezzRail_{sx}", 20.6, (sx * 0.84, 0, 4.7), math.pi * 0.5, mats, arch)

    # Overhead laddered cable trays + HVAC ventilation ducts with flange collars
    for sx in (-4.8, 4.8):
        box(f"Cath_CableTray_{sx}", (0.85, 20.8, 0.14), (sx, 0, 5.15), mats["brushed_alu"], arch)
        box(f"Cath_CableBundle_{sx}", (0.45, 20.4, 0.12), (sx, 0, 5.26), mats["rubber_cable"], arch)
    for sx in (-1.9, 1.9):
        cyl(f"Cath_HVAC_{sx}", 0.42, 21.0, (sx, 0, 6.75), mats["brushed_alu"], arch, verts=12, rot=(math.pi * 0.5, 0, 0))
        for fy in (-7.5, -2.5, 2.5, 7.5):
            torus(f"Cath_HVACCollar_{sx}_{fy}", 0.45, 0.045, (sx, fy, 6.75), mats["graphite"], arch, major_seg=18, minor_seg=6, rot=(math.pi * 0.5, 0, 0))

    # High ceiling deck
    box("Cath_Ceiling", (18.2, 22.4, 0.35), (0, 0, 8.55), mats["graphite"], arch)

    export_environment_glb(
        os.path.join(PROJECT_ROOT, "public", "assets", "environment", "server-cathedral", "server_cathedral.glb"),
        os.path.join(PROJECT_ROOT, "blender", "scenes", "server_cathedral.blend"),
    )


# ==============================================================================
# C. INDUSTRIAL POWER COMPLEX (Mission 4: Network Emergency)
# ==============================================================================
def build_industrial_power_complex():
    mats = fresh_scene()
    root = get_col("PowerComplex")
    arch = get_col("Architecture", root)
    mach = get_col("Machinery", root)

    # Industrial concrete floor + yellow hazard safety lane
    box("Pwr_Floor", (18.4, 18.4, 0.24), (0, 0, -0.12), mats["concrete"], arch, uv_scale=3.2)
    box("Pwr_CenterWalkway", (4.4, 17.6, 0.05), (0, 0, 0.015), mats["floor_light_tile"], arch)
    for sx in (-2.35, 2.35):
        sign_plane(f"Pwr_Hazard_{sx}", 16.5, 0.24, (sx, 0, 0.03), (0, 0, math.pi * 0.5), mats["hazard"], arch)

    # Rugged painted steel walls + vertical structural pilasters & horizontal ribbing
    for i, (wx, wy, w, d) in enumerate([
        (0, 9.1, 18.6, 0.45),
        (0, -9.1, 18.6, 0.45),
        (-9.1, 0, 0.45, 18.6),
        (9.1, 0, 0.45, 18.6),
    ]):
        box(f"Pwr_Wall_{i}", (w, d, 7.6), (wx, wy, 3.8), mats["painted_industrial"], arch, uv_scale=2.2)
    for px in (-6.0, 0.0, 6.0):
        box(f"Pwr_Pilaster_N_{px}", (0.48, 0.58, 7.6), (px, 8.82, 3.8), mats["graphite"], arch)
        box(f"Pwr_Pilaster_S_{px}", (0.48, 0.58, 7.6), (px, -8.82, 3.8), mats["graphite"], arch)
    for py in (-5.0, 0.0, 5.0):
        box(f"Pwr_Pilaster_W_{py}", (0.58, 0.48, 7.6), (-8.82, py, 3.8), mats["graphite"], arch)
        box(f"Pwr_Pilaster_E_{py}", (0.58, 0.48, 7.6), (8.82, py, 3.8), mats["graphite"], arch)

    # 2 Massive Horizontal Turbine-Generators (left & right bays)
    for side, sx in (("L", -5.4), ("R", 5.4)):
        g = group(f"Pwr_Turbine_{side}", (sx, 2.0, 0.0), 0.0, mach)
        box(f"Pwr_TurbPlinth_{side}", (3.2, 6.2, 0.65), (0, 0, 0.325), mats["graphite"], mach, bevel=0.03, parent=g)
        cyl(f"Pwr_TurbDrum_{side}", 1.15, 4.8, (0, 0, 1.85), mats["turbine_yellow"], mach, verts=20, rot=(math.pi * 0.5, 0, 0), parent=g)
        # Cooling fin rings
        for ri in range(6):
            ry = -1.9 + ri * 0.76
            torus(f"Pwr_TurbFin_{side}_{ri}", 1.18, 0.08, (0, ry, 1.85), mats["graphite"], mach, major_seg=24, minor_seg=6, rot=(math.pi * 0.5, 0, 0), parent=g)
        cyl(f"Pwr_TurbCap_{side}", 0.78, 0.65, (0, -2.55, 1.85), mats["brushed_alu"], mach, verts=16, rot=(math.pi * 0.5, 0, 0), parent=g)
        box(f"Pwr_TurbAmberBeacon_{side}", (0.28, 0.28, 0.3), (0, -2.4, 3.15), mats["emissive_amber"], mach, parent=g)

    # 3 High-Voltage Transformers with insulator bushings along North wall
    for ti, tx in enumerate((-4.8, 0.0, 4.8)):
        box(f"Pwr_TransBody_{ti}", (2.2, 1.5, 2.2), (tx, 6.8, 1.1), mats["slate_steel"], mach, bevel=0.03)
        for bi in (-0.65, 0.0, 0.65):
            cyl(f"Pwr_Bushing_{ti}_{bi}", 0.14, 0.85, (tx + bi, 6.8, 2.55), mats["ceramic_white"], mach, verts=10)
            cyl(f"Pwr_Cap_{ti}_{bi}", 0.16, 0.12, (tx + bi, 6.8, 3.0), mats["pipe_copper"], mach, verts=10)
        sign_plane(f"Pwr_WarnSign_{ti}", 1.25, 0.32, (tx, 6.02, 1.55), (math.pi * 0.5, 0, 0), mats["sign_power"], mach)

    # Thick overhead coolant (blue) & steam (copper) pipes with steel flange collars
    for pi, px in enumerate((-6.8, -3.2, 3.2, 6.8)):
        mat_p = mats["pipe_blue"] if pi % 2 == 0 else mats["pipe_copper"]
        cyl(f"Pwr_Pipe_{pi}", 0.26, 17.6, (px, 0, 5.2), mat_p, arch, verts=14, rot=(math.pi * 0.5, 0, 0))
        for fy in (-6.0, -1.5, 3.0, 7.0):
            torus(f"Pwr_PipeFlange_{pi}_{fy}", 0.3, 0.04, (px, fy, 5.2), mats["graphite"], arch, major_seg=18, minor_seg=6, rot=(math.pi * 0.5, 0, 0))
    cyl("Pwr_CrossPipe", 0.3, 17.4, (0, 5.2, 4.4), mats["pipe_blue"], arch, verts=14, rot=(0, math.pi * 0.5, 0))

    # Overhead gantry crane I-beam (painted industrial amber!)
    box("Pwr_CraneBeam", (17.6, 0.55, 0.65), (0, -1.5, 6.15), mats["turbine_yellow"], arch, bevel=0.02)
    box("Pwr_CraneHook", (0.65, 0.65, 0.55), (1.4, -1.5, 5.55), mats["graphite"], arch)

    # Elevated maintenance catwalk along south side
    box("Pwr_Platform", (17.2, 2.8, 0.22), (0, -7.4, 2.6), mats["brushed_alu"], arch)
    glass_railing("Pwr_PlatRail", 16.8, (0, -6.05, 2.7), 0.0, mats, arch)

    # Bright overhead industrial light bays & ceiling
    box("Pwr_Ceiling", (18.6, 18.6, 0.35), (0, 0, 7.55), mats["graphite"], arch)
    for ly in (-4.5, 0.0, 4.5):
        box(f"Pwr_LightBar_{ly}", (9.5, 0.38, 0.08), (0, ly, 7.28), mats["emissive_white"], arch)
        box(f"Pwr_AmberStrip_{ly}", (0.6, 0.22, 0.08), (-6.2, ly, 7.28), mats["emissive_amber"], arch)
        box(f"Pwr_AmberStripR_{ly}", (0.6, 0.22, 0.08), (6.2, ly, 7.28), mats["emissive_amber"], arch)

    export_environment_glb(
        os.path.join(PROJECT_ROOT, "public", "assets", "environment", "power-complex", "industrial_power_complex.glb"),
        os.path.join(PROJECT_ROOT, "blender", "scenes", "industrial_power_complex.blend"),
    )


# ==============================================================================
# D. NEURAL CORE CHAMBER (Mission 5: Final Commander Challenge)
# ==============================================================================
def build_neural_core_chamber():
    mats = fresh_scene()
    root = get_col("NeuralCoreChamber")
    arch = get_col("Architecture", root)
    core = get_col("QuantumCore", root)

    # Multi-tier circular sanctuary floor (20m diameter)
    cyl("Core_Floor_Tier1", 10.6, 0.3, (0, 0, -0.15), mats["floor_dark_tile"], arch, verts=32)
    cyl("Core_Floor_Tier2", 7.4, 0.14, (0, 0, 0.07), mats["floor_light_tile"], arch, verts=32)
    torus("Core_Floor_RingCyan", 7.45, 0.07, (0, 0, 0.1), mats["emissive_cyan"], arch, major_seg=48)
    torus("Core_Floor_RingPurple", 4.6, 0.06, (0, 0, 0.12), mats["emissive_purple"], arch, major_seg=48)

    # Outer luminous sanctuary rotunda wall (16-sided with vertical fins & radial bridge ribs)
    for i in range(16):
        ang = (i / 16) * math.pi * 2
        wx, wy = math.cos(ang) * 10.3, math.sin(ang) * 10.3
        rot_z = ang + math.pi * 0.5
        box(f"Core_Wall_{i}", (4.1, 0.36, 9.2), (wx, wy, 4.6), mats["graphite"] if i % 2 == 0 else mats["ceramic_white"], arch, bevel=0.04, rot=(0, 0, rot_z))
        box(f"Core_WallSkirt_{i}", (4.05, 0.44, 0.32), (wx, wy, 0.16), mats["slate_steel"], arch, rot=(0, 0, rot_z))
        box(f"Core_WallSeam_{i}", (4.05, 0.42, 0.1), (wx, wy, 4.4), mats["brushed_alu"], arch, rot=(0, 0, rot_z))
        px, py = math.cos(ang) * 9.2, math.sin(ang) * 9.2
        if i % 2 == 1:
            box(f"Core_ConduitArch_{i}", (0.42, 0.48, 8.8), (px * 0.9, py * 0.9, 4.6), mats["brushed_alu"], arch, rot=(0, 0, rot_z))
            box(f"Core_ConduitGlow_{i}", (0.12, 0.1, 7.6), (px * 0.85, py * 0.85, 4.4), mats["emissive_cyan" if (i // 2) % 2 == 0 else "emissive_purple"], arch, rot=(0, 0, rot_z))
            # Overhead radial energy rib linking pillar to quantum crown hub
            box(f"Core_CeilingRib_{i}", (4.6, 0.24, 0.34), (math.cos(ang) * 5.8, math.sin(ang) * 5.8, 8.6), mats["graphite"], arch, rot=(0, 0, ang))
    # Containment core structural collars around glass cylinder
    for cz in (1.7, 4.1, 6.5):
        torus(f"Core_GlassCollar_{cz}", 2.02, 0.09, (0, 0, cz), mats["graphite"], core, major_seg=36, minor_seg=8)

    # MASSIVE SUSPENDED CENTRAL COMPUTATIONAL QUANTUM CORE
    cyl("Core_Pedestal_Base", 2.8, 0.72, (0, 0, 0.36), mats["graphite"], core, verts=24)
    cyl("Core_Pedestal_Trim", 2.95, 0.12, (0, 0, 0.74), mats["brushed_alu"], core, verts=24)
    cyl("Core_Column_Beam", 0.55, 7.8, (0, 0, 4.4), mats["emissive_cyan"], core, verts=16)
    cyl("Core_Containment_Glass", 1.95, 6.2, (0, 0, 4.1), mats["glass_blue"], core, verts=24)
    # 3 concentric sculptural gimbal rings framing the quantum core
    torus("Core_Gimbal_A", 2.65, 0.14, (0, 0, 4.0), mats["brushed_alu"], core, major_seg=48, rot=(0.45, 0.25, 0))
    torus("Core_Gimbal_B", 3.15, 0.1, (0, 0, 4.0), mats["emissive_cyan"], core, major_seg=48, rot=(-0.55, 0.4, 0))
    torus("Core_Gimbal_C", 3.55, 0.08, (0, 0, 4.0), mats["emissive_purple"], core, major_seg=48, rot=(math.pi * 0.5, 0, 0))
    # Upper crown suspension hub
    cyl("Core_Crown_Hub", 3.2, 0.85, (0, 0, 8.2), mats["graphite"], core, verts=24)
    torus("Core_Crown_Glow", 3.3, 0.14, (0, 0, 7.85), mats["emissive_white"], core, major_seg=36)

    # 4 Floating Vertical Holographic Data Monoliths
    for idx, deg in enumerate((45, 135, 225, 315)):
        rad = math.radians(deg)
        mx, my = math.cos(rad) * 5.9, math.sin(rad) * 5.9
        rot_z = rad - math.pi * 0.5
        box(f"Core_MonolithFrame_{idx}", (1.5, 0.14, 2.7), (mx, my, 2.4), mats["graphite"], core, bevel=0.02, rot=(0, 0, rot_z))
        sign_plane(
            f"Core_MonolithUI_{idx}",
            1.32,
            2.42,
            (mx * 0.975, my * 0.975, 2.4),
            (math.pi * 0.5, 0, rot_z),
            mats["screen_ops" if idx % 2 == 0 else "screen_server"],
            core,
        )

    # NEURAL CORE illuminated banner raised cleanly above the gimbal rings
    sign_plane("Core_HeaderSign", 4.8, 1.2, (0, 9.6, 7.15), (math.pi * 0.5, 0, 0), mats["sign_core"], arch)

    # Elevated gallery skylight ring
    cyl("Core_Ceiling", 11.2, 0.35, (0, 0, 9.15), mats["graphite"], arch, verts=32)
    torus("Core_Ceiling_Halo", 7.2, 0.2, (0, 0, 8.85), mats["emissive_white"], arch, major_seg=48)

    export_environment_glb(
        os.path.join(PROJECT_ROOT, "public", "assets", "environment", "neural-core", "neural_core_chamber.glb"),
        os.path.join(PROJECT_ROOT, "blender", "scenes", "neural_core_chamber.blend"),
    )


if __name__ == "__main__":
    print("[build_all_worlds] Building A: Neural Operations Centre...")
    build_operations_centre()
    print("[build_all_worlds] Building B: The Server Cathedral...")
    build_server_cathedral()
    print("[build_all_worlds] Building C: Industrial Power Complex...")
    build_industrial_power_complex()
    print("[build_all_worlds] Building D: Neural Core Chamber...")
    build_neural_core_chamber()
    print("[build_all_worlds] ALL 4 ENVIRONMENTS BUILT & EXPORTED!")
