"""
Shared Blender 4.5 LTS architectural helpers for building all 4 DEADLOCK PROTOCOL environments.
Optimized for real-time Three.js rendering on an 8 GB Intel MacBook Air.
"""

import math
import bpy


def get_col(name: str, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    c = bpy.data.collections.new(name)
    (parent if parent is not None else bpy.context.scene.collection).children.link(c)
    return c


def link_to(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def box(name: str, size, loc, mat, col, bevel=0.0, rot=(0.0, 0.0, 0.0), parent=None, uv_scale=1.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    o.data.materials.append(mat)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0.0:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if uv_scale != 1.0 and o.data.uv_layers.active:
        for lp in o.data.uv_layers.active.data:
            lp.uv.x *= uv_scale
            lp.uv.y *= uv_scale
    link_to(o, col)
    if parent:
        o.parent = parent
    return o


def cyl(name: str, radius: float, depth: float, loc, mat, col, verts=16, rot=(0.0, 0.0, 0.0), parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    link_to(o, col)
    if parent:
        o.parent = parent
    return o


def torus(name: str, major_r: float, minor_r: float, loc, mat, col, major_seg=32, minor_seg=10, rot=(0.0, 0.0, 0.0), parent=None):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=major_seg,
        minor_segments=minor_seg,
        major_radius=major_r,
        minor_radius=minor_r,
        location=loc,
        rotation=rot,
    )
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    link_to(o, col)
    if parent:
        o.parent = parent
    return o


def sign_plane(name: str, w: float, h: float, loc, rot, mat, col, parent=None):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = (w, h, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    link_to(o, col)
    if parent:
        o.parent = parent
    return o


def group(name: str, loc=(0.0, 0.0, 0.0), rot_z=0.0, col=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    e.rotation_euler = (0.0, 0.0, rot_z)
    col.objects.link(e)
    return e


def server_tower(name: str, loc, rot_z: float, mats: dict, col, accent_key="emissive_blue", height=3.2):
    """Monumental detailed multi-bay server tower for The Server Cathedral."""
    root = group(name, loc, rot_z, col)
    w, d = 1.05, 1.15
    box(f"{name}_Chassis", (w, d, height), (0.0, 0.0, height * 0.5), mats["graphite"], col, bevel=0.025, parent=root)
    box(f"{name}_Crown", (w + 0.1, d + 0.1, 0.18), (0.0, 0.0, height + 0.09), mats["brushed_alu"], col, bevel=0.015, parent=root)
    for idx, x in enumerate((-w * 0.45, w * 0.45)):
        box(f"{name}_Rail_{idx}", (0.08, 0.08, height - 0.15), (x, -d * 0.5 - 0.02, height * 0.5), mats["brushed_alu"], col, parent=root)
        box(f"{name}_Glow_{idx}", (0.024, 0.024, height - 0.35), (x * 0.94, -d * 0.5 - 0.06, height * 0.5), mats[accent_key], col, parent=root)
    # Modular server blade tiers
    tiers = int((height - 0.5) // 0.36)
    for t in range(tiers):
        z = 0.38 + t * 0.36
        box(f"{name}_Blade_{t}", (w - 0.22, 0.07, 0.26), (0.0, -d * 0.5 - 0.015, z), mats["slate_steel"], col, bevel=0.01, parent=root)
        led = "emissive_amber" if (t % 5 == 4) else accent_key if t % 2 == 0 else "emissive_cyan"
        box(f"{name}_LED_{t}", (w - 0.38, 0.018, 0.028), (0.0, -d * 0.5 - 0.052, z + 0.05), mats[led], col, parent=root)
    box(f"{name}_Glass", (w - 0.16, 0.018, height - 0.28), (0.0, -d * 0.5 - 0.074, height * 0.5), mats["glass_blue"], col, parent=root)
    return root


def operator_desk(name: str, loc, rot_z: float, mats: dict, col):
    """Curved futuristic control workstation with dual displays."""
    root = group(name, loc, rot_z, col)
    box(f"{name}_Base", (2.2, 0.85, 0.78), (0.0, 0.0, 0.39), mats["ceramic_white"], col, bevel=0.03, parent=root)
    box(f"{name}_Top", (2.4, 1.0, 0.08), (0.0, -0.04, 0.82), mats["graphite"], col, bevel=0.02, parent=root)
    box(f"{name}_Trim", (2.3, 0.04, 0.04), (0.0, -0.52, 0.8), mats["emissive_cyan"], col, parent=root)
    # Dual curved monitors
    for idx, (mx, yaw) in enumerate(((-0.55, 0.18), (0.55, -0.18))):
        box(f"{name}_MonStand_{idx}", (0.08, 0.08, 0.35), (mx, 0.18, 1.02), mats["brushed_alu"], col, parent=root)
        box(f"{name}_MonFrame_{idx}", (0.98, 0.06, 0.56), (mx, 0.14, 1.32), mats["graphite"], col, bevel=0.015, rot=(0.0, 0.0, yaw), parent=root)
        sign_plane(
            f"{name}_MonUI_{idx}",
            0.88,
            0.46,
            (mx, 0.102, 1.32),
            (math.pi * 0.5, 0.0, yaw),
            mats["screen_ops" if idx == 0 else "screen_server"],
            col,
            parent=root,
        )
    return root


def glass_railing(name: str, length: float, loc, rot_z: float, mats: dict, col):
    root = group(name, loc, rot_z, col)
    box(f"{name}_Handrail", (length, 0.08, 0.07), (0.0, 0.0, 1.05), mats["brushed_alu"], col, parent=root)
    box(f"{name}_Glass", (length - 0.1, 0.03, 0.88), (0.0, 0.0, 0.56), mats["glass_clear"], col, parent=root)
    posts = max(2, int(length // 2.0) + 1)
    for i in range(posts):
        x = -length * 0.48 + (i / max(1, posts - 1)) * (length * 0.96)
        box(f"{name}_Post_{i}", (0.06, 0.08, 1.08), (x, 0.0, 0.54), mats["graphite"], col, parent=root)
    return root


def export_environment_glb(output_path: str, blend_path: str):
    import os
    os.makedirs(os.path.dirname(blend_path), exist_ok=True)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    tris = sum(max(0, len(p.vertices) - 2) for o in meshes for p in o.data.polygons)
    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_lights=False,
        export_cameras=False,
    )
    size_kb = os.path.getsize(output_path) / 1024.0
    print(f"[EXPORT] {output_path} | meshes={len(meshes)}, tris={tris}, size={size_kb:.1f} KB")
