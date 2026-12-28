"""
Reusable Three.js-compatible GLB exporter for Blender 4.5 LTS.
Preserves object hierarchy & names, applies transforms, converts Z-up -> Y-up,
and prints triangle/object/file-size statistics.
"""

import os
import bpy


def count_scene_geometry(objects=None):
    objs = objects if objects is not None else [o for o in bpy.data.objects if o.type == "MESH"]
    mesh_count = len(objs)
    vert_count = sum(len(o.data.vertices) for o in objs if o.data)
    tri_count = 0
    for o in objs:
        if not o.data:
            continue
        for poly in o.data.polygons:
            if len(poly.vertices) >= 3:
                tri_count += len(poly.vertices) - 2
    return mesh_count, vert_count, tri_count


def export_glb(output_path: str, selected_only: bool = False):
    """Exports the current scene (or selected objects) as an optimized Three.js GLB."""
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    mesh_objs = [o for o in (bpy.context.selected_objects if selected_only else bpy.data.objects) if o.type == "MESH"]
    meshes, verts, tris = count_scene_geometry(mesh_objs)

    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format="GLB",
        use_selection=selected_only,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_extras=True,
        export_lights=False,
        export_cameras=False,
    )

    size_bytes = os.path.getsize(output_path)
    print(
        f"[export_glb] Exported {output_path} | "
        f"meshes={meshes}, verts={verts}, tris={tris}, size={size_bytes} bytes ({size_bytes / 1024:.1f} KB)"
    )
    return {
        "path": output_path,
        "meshes": meshes,
        "verts": verts,
        "tris": tris,
        "bytes": size_bytes,
    }
