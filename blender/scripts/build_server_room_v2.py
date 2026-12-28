"""
Builds the Phase 3 AAA Cyberpunk Server Facility scene (server_room_v2):
  - Preserves original server_room_test.blend and server_room_test.glb completely untouched.
  - Saves editable Blender scene: blender/scenes/server_room_v2.blend
  - Exports Three.js-compatible GLB: public/assets/environment/server-rooms/server_room_v2.glb
  - Renders a cinematic 3/4 EEVEE preview PNG: blender/exports/server_room_v2_preview.png
"""

import math
import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from textures_v2 import generate_all_textures
from materials_v2 import create_v2_material_library
from asset_generators_v2 import (
    get_or_create_collection,
    build_layered_floor,
    create_detailed_wall_panel,
    create_enterprise_server_rack,
    build_ceiling_infrastructure,
    build_environmental_props,
)
from export_glb import export_glb


def aim_object_at(obj, target_xyz):
    direction = Vector(target_xyz) - obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    obj.rotation_euler = rot_quat.to_euler()


def setup_presentation_lighting_and_camera(collection):
    # Subtle dark navy world backdrop
    world = bpy.data.worlds.new("CyberWorld_V2")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.01, 0.018, 0.038, 1.0)
        bg.inputs["Strength"].default_value = 0.65

    def add_area(name, loc, target, energy, color, size_x, size_y):
        data = bpy.data.lights.new(name=name, type="AREA")
        data.energy = energy
        data.color = color
        data.shape = "RECTANGLE"
        data.size = size_x
        data.size_y = size_y
        obj = bpy.data.objects.new(name, data)
        obj.location = loc
        collection.objects.link(obj)
        aim_object_at(obj, target)
        return obj

    # Cool overhead industrial fill
    add_area("Light_Overhead_Key", (0.0, -1.65, 3.38), (0.0, 0.4, 0.8), 160.0, (0.78, 0.9, 1.0), 2.4, 0.6)
    # Electric blue & cyan server-bay rim accents
    add_area("Light_Rack1_Blue", (-1.85, -0.35, 2.7), (-1.55, 1.15, 1.2), 95.0, (0.16, 0.58, 1.0), 1.4, 0.4)
    add_area("Light_Rack2_Cyan", (1.85, -0.35, 2.7), (1.55, 1.15, 1.2), 95.0, (0.14, 0.9, 1.0), 1.4, 0.4)
    # Subtle purple accent wash on back monitor bay
    add_area("Light_Back_Purple", (0.0, 1.25, 3.15), (0.0, 1.9, 1.6), 48.0, (0.68, 0.36, 1.0), 1.4, 0.35)
    # Front-left cool bounce so dark graphite silhouettes remain readable
    add_area("Light_Front_Fill", (-3.2, -3.4, 2.4), (0.2, 0.9, 1.15), 85.0, (0.64, 0.78, 0.98), 2.2, 1.2)
    # Tiny amber warning accent near junction box
    amber_data = bpy.data.lights.new("Light_Amber_Junction", type="POINT")
    amber_data.energy = 12.0
    amber_data.color = (1.0, 0.58, 0.1)
    amber_data.shadow_soft_size = 0.2
    amber_obj = bpy.data.objects.new("Light_Amber_Junction", amber_data)
    amber_obj.location = (-0.25, 0.85, 0.62)
    collection.objects.link(amber_obj)

    # Cinematic 3/4 presentation camera (does NOT affect Three.js game camera)
    cam_data = bpy.data.cameras.new("PresentationCamera")
    cam_data.lens = 28.0
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("PresentationCamera", cam_data)
    cam_obj.location = (-2.95, -4.35, 2.22)
    collection.objects.link(cam_obj)
    aim_object_at(cam_obj, (0.25, 1.05, 1.42))
    bpy.context.scene.camera = cam_obj


def configure_render_preview(scene):
    engines = [i.identifier for i in scene.render.bl_rna.properties["engine"].enum_items]
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    scene.view_settings.exposure = 0.35
    if hasattr(scene, "eevee") and hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16


def build_v2():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    tex_dir = os.path.join(PROJECT_ROOT, "blender", "materials", "generated")
    generated_tex = generate_all_textures(tex_dir)
    mats = create_v2_material_library(PROJECT_ROOT, generated_tex)

    col_root = get_or_create_collection("ServerRoom_V2")
    col_arch = get_or_create_collection("Architecture", col_root)
    col_racks = get_or_create_collection("ServerRacks", col_root)
    col_props = get_or_create_collection("Props", col_root)
    col_pres = get_or_create_collection("Presentation", col_root)

    # 1. Layered concrete floor + recessed cable trench + hazard warning stripes
    build_layered_floor(mats, col_arch)

    # 2. Modular armored sci-fi walls with louver vents & maintenance hatch
    create_detailed_wall_panel("Wall_Back_L", 2.2, 3.7, (-2.2, 2.38, 0.0), 0.0, mats, col_arch, "emissive_blue", add_vent=True)
    create_detailed_wall_panel("Wall_Back_C", 2.2, 3.7, (0.0, 2.38, 0.0), 0.0, mats, col_arch, "emissive_cyan", add_maintenance_panel=True)
    create_detailed_wall_panel("Wall_Back_R", 2.2, 3.7, (2.2, 2.38, 0.0), 0.0, mats, col_arch, "emissive_blue", add_vent=True)

    create_detailed_wall_panel("Wall_Side_L1", 2.2, 3.7, (-3.28, 1.32, 0.0), math.pi * 0.5, mats, col_arch, "emissive_cyan")
    create_detailed_wall_panel("Wall_Side_L2", 2.2, 3.7, (-3.28, -0.88, 0.0), math.pi * 0.5, mats, col_arch, "emissive_blue", add_vent=True)

    create_detailed_wall_panel("Wall_Side_R1", 2.2, 3.7, (3.28, 1.32, 0.0), -math.pi * 0.5, mats, col_arch, "emissive_cyan")
    create_detailed_wall_panel("Wall_Side_R2", 2.2, 3.7, (3.28, -0.88, 0.0), -math.pi * 0.5, mats, col_arch, "emissive_blue", add_maintenance_panel=True)

    # 3. Two enterprise-grade 42U server racks
    create_enterprise_server_rack("ServerRack_01_Blue", (-1.55, 1.25, 0.0), 0.0, mats, col_racks, "emissive_blue", "rack_01_label")
    create_enterprise_server_rack("ServerRack_02_Cyan", (1.55, 1.25, 0.0), 0.0, mats, col_racks, "emissive_cyan", "rack_02_label")

    # 4. Ceiling beams, cable tray, HVAC duct, and recessed light coffers
    build_ceiling_infrastructure(mats, col_arch)

    # 5. Monitor, access panel, EXIT sign, junction box, cable bundles & maintenance cart
    build_environmental_props(mats, col_props)

    # 6. Lighting & presentation camera (NOT exported to GLB)
    setup_presentation_lighting_and_camera(col_pres)
    configure_render_preview(scene)

    # Pack generated + external textures so .blend is completely portable
    bpy.ops.file.pack_all()

    blend_path = os.path.join(PROJECT_ROOT, "blender", "scenes", "server_room_v2.blend")
    os.makedirs(os.path.dirname(blend_path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[build_server_room_v2] Saved scene: {blend_path}")

    # Export GLB (excludes lights/cameras automatically)
    glb_path = os.path.join(
        PROJECT_ROOT, "public", "assets", "environment", "server-rooms", "server_room_v2.glb"
    )
    export_glb(glb_path, selected_only=False)

    # Render fast visual presentation preview PNG unless --skip-render is passed
    if "--skip-render" not in sys.argv:
        preview_path = os.path.join(PROJECT_ROOT, "blender", "exports", "server_room_v2_preview.png")
        os.makedirs(os.path.dirname(preview_path), exist_ok=True)
        scene.render.filepath = preview_path
        bpy.ops.render.render(write_still=True)
        print(f"[build_server_room_v2] Rendered preview: {preview_path}")
    else:
        print("[build_server_room_v2] Skipped headless EEVEE render (--skip-render).")


if __name__ == "__main__":
    build_v2()
