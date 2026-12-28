"""
Builds and exports the modular futuristic server-room test asset for DEADLOCK PROTOCOL:
  - Industrial floor deck (with cable grate & cyan seam lighting)
  - 3 back metallic modular sci-fi wall panels + 2 side wing panels
  - Overhead structural beam + 2 ceiling HVAC ventilation ducts
  - 2 futuristic 42U server racks (electric blue & cyber cyan emissives)
  - Central cable/power junction box prop
  - Suspended cyberpunk linear lighting fixtures

Outputs:
  - blender/scenes/server_room_test.blend
  - public/assets/environment/server-rooms/server_room_test.glb
"""

import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from materials_lib import create_material_library
from asset_generators import (
    get_or_create_collection,
    create_industrial_floor_section,
    create_scifi_wall_panel,
    create_server_rack,
    create_ceiling_vent_duct,
    create_lighting_fixture,
    create_cable_junction_prop,
)
from export_glb import export_glb


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def build_server_room_test():
    clear_scene()
    mats = create_material_library()

    col_env = get_or_create_collection("ServerRoom_Test")
    col_arch = get_or_create_collection("Architecture", parent=col_env)
    col_props = get_or_create_collection("Props", parent=col_env)
    col_lights = get_or_create_collection("Fixtures", parent=col_env)

    # 1. Modular industrial floor (6m wide x 4.4m deep, two joined tiles)
    create_industrial_floor_section("Floor_Tile_A", 3.0, 4.4, (-1.5, 0.0, 0.0), mats, col_arch)
    create_industrial_floor_section("Floor_Tile_B", 3.0, 4.4, (1.5, 0.0, 0.0), mats, col_arch)

    # 2. Back modular sci-fi wall panels + side return wings
    create_scifi_wall_panel("Wall_Back_L", 2.0, 3.6, (-2.0, 2.1, 0.0), 0.0, mats, col_arch, "emissive_blue")
    create_scifi_wall_panel("Wall_Back_C", 2.0, 3.6, (0.0, 2.1, 0.0), 0.0, mats, col_arch, "emissive_cyan")
    create_scifi_wall_panel("Wall_Back_R", 2.0, 3.6, (2.0, 2.1, 0.0), 0.0, mats, col_arch, "emissive_blue")

    create_scifi_wall_panel("Wall_Side_L", 2.0, 3.6, (-3.05, 1.15, 0.0), math.pi * 0.5, mats, col_arch, "emissive_cyan")
    create_scifi_wall_panel("Wall_Side_R", 2.0, 3.6, (3.05, 1.15, 0.0), -math.pi * 0.5, mats, col_arch, "emissive_cyan")

    # 3. Two hero server racks with distinct blue & cyan emissives
    create_server_rack("ServerRack_01_Blue", (-1.55, 1.15, 0.0), 0.0, mats, col_props, "emissive_blue")
    create_server_rack("ServerRack_02_Cyan", (1.55, 1.15, 0.0), 0.0, mats, col_props, "emissive_cyan")

    # 4. Central industrial power/fiber junction prop
    create_cable_junction_prop("JunctionBox_Center", (0.0, 1.35, 0.0), mats, col_props)

    # 5. Overhead ceiling ventilation ducts
    create_ceiling_vent_duct("VentDuct_Main_A", 5.6, (0.0, 1.1, 3.22), 0.0, mats, col_arch)
    create_ceiling_vent_duct("VentDuct_Side_B", 3.6, (-1.75, 0.1, 3.35), math.pi * 0.5, mats, col_arch)

    # 6. Cyberpunk linear lighting fixtures
    create_lighting_fixture("LightFixture_Cyan_L", 2.2, (-1.55, 0.0, 3.46), 0.0, mats, col_lights, "emissive_cyan")
    create_lighting_fixture("LightFixture_Blue_R", 2.2, (1.55, 0.0, 3.46), 0.0, mats, col_lights, "emissive_blue")
    create_lighting_fixture("LightFixture_Center", 1.8, (0.0, 1.75, 3.46), 0.0, mats, col_lights, "emissive_purple")

    # Save editable .blend scene
    blend_path = os.path.join(PROJECT_ROOT, "blender", "scenes", "server_room_test.blend")
    os.makedirs(os.path.dirname(blend_path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[build_server_room_test] Saved scene: {blend_path}")

    # Export real-time GLB into public/assets/environment/server-rooms/
    glb_path = os.path.join(
        PROJECT_ROOT, "public", "assets", "environment", "server-rooms", "server_room_test.glb"
    )
    export_glb(glb_path, selected_only=False)


if __name__ == "__main__":
    build_server_room_test()
