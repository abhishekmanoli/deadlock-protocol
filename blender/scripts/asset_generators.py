"""
Modular, real-time-optimized Blender 4.5 asset generators for DEADLOCK PROTOCOL.
Designed for an 8 GB Intel MacBook Air: crisp silhouettes, low polygon budgets,
clean object naming, and reusable PBR materials.
"""

import math
import bpy


def get_or_create_collection(name: str, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    target_parent = parent if parent is not None else bpy.context.scene.collection
    target_parent.children.link(col)
    return col


def _link_obj(obj, collection):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)


def _add_box(name: str, size, location, mat, collection, bevel: float = 0.0, rot_euler=(0.0, 0.0, 0.0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location, rotation=rot_euler)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (size[0], size[1], size[2])
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    if bevel > 0.0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 1
        bpy.ops.object.modifier_apply(modifier=mod.name)

    _link_obj(obj, collection)
    return obj


def _make_group_root(name: str, location, rot_z: float, collection):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_size = 0.25
    empty.location = location
    empty.rotation_euler = (0.0, 0.0, rot_z)
    collection.objects.link(empty)
    return empty


def create_industrial_floor_section(
    name: str,
    width: float,
    depth: float,
    location,
    mats: dict,
    collection,
):
    """Modular raised industrial floor slab with recessed cable grate and cyan seam trim."""
    root = _make_group_root(name, location, 0.0, collection)

    slab = _add_box(
        f"{name}_Slab",
        (width, depth, 0.16),
        (0.0, 0.0, -0.08),
        mats["industrial_floor"],
        collection,
        bevel=0.015,
    )
    slab.parent = root

    # Recessed dark steel cable grate running lengthwise
    grate = _add_box(
        f"{name}_CableGrate",
        (width - 0.5, 0.52, 0.03),
        (0.0, 0.0, -0.005),
        mats["floor_grate"],
        collection,
    )
    grate.parent = root

    # Modular tile seam trim strips
    for i, y_off in enumerate((-depth * 0.5 + 0.06, depth * 0.5 - 0.06)):
        trim = _add_box(
            f"{name}_SeamTrim_{i}",
            (width - 0.1, 0.04, 0.015),
            (0.0, y_off, 0.004),
            mats["brushed_steel"],
            collection,
        )
        trim.parent = root

    # Subtle cyan LED floor guide strips flanking cable grate
    for i, y_off in enumerate((-0.30, 0.30)):
        strip = _add_box(
            f"{name}_FloorLight_{i}",
            (width - 0.7, 0.03, 0.012),
            (0.0, y_off, 0.005),
            mats["emissive_cyan"],
            collection,
        )
        strip.parent = root

    return root


def create_scifi_wall_panel(
    name: str,
    width: float,
    height: float,
    location,
    rot_z: float,
    mats: dict,
    collection,
    accent_key: str = "emissive_blue",
):
    """Modular armored sci-fi wall panel with vertical stanchions and emissive accent bar."""
    root = _make_group_root(name, location, rot_z, collection)

    # Main wall backing
    back = _add_box(
        f"{name}_Panel",
        (width, 0.18, height),
        (0.0, 0.0, height * 0.5),
        mats["dark_metal"],
        collection,
        bevel=0.02,
    )
    back.parent = root

    # Recessed upper & lower armor plates
    for idx, (z_center, p_h) in enumerate(((height * 0.24, height * 0.36), (height * 0.68, height * 0.38))):
        plate = _add_box(
            f"{name}_ArmorPlate_{idx}",
            (width - 0.36, 0.08, p_h),
            (0.0, -0.11, z_center),
            mats["brushed_steel"],
            collection,
            bevel=0.02,
        )
        plate.parent = root

    # Left & right vertical structural stanchions
    for idx, x_off in enumerate((-width * 0.5 + 0.12, width * 0.5 - 0.12)):
        col = _add_box(
            f"{name}_Stanchion_{idx}",
            (0.22, 0.32, height),
            (x_off, -0.1, height * 0.5),
            mats["dark_metal"],
            collection,
            bevel=0.02,
        )
        col.parent = root

    # Horizontal baseboard & cornice
    baseboard = _add_box(
        f"{name}_Baseboard",
        (width, 0.28, 0.2),
        (0.0, -0.08, 0.1),
        mats["server_chassis"],
        collection,
    )
    baseboard.parent = root

    # Glowing horizontal sci-fi light strip
    light_bar = _add_box(
        f"{name}_LightStrip",
        (width - 0.52, 0.03, 0.055),
        (0.0, -0.145, height * 0.455),
        mats[accent_key],
        collection,
    )
    light_bar.parent = root

    return root


def create_server_rack(
    name: str,
    location,
    rot_z: float,
    mats: dict,
    collection,
    accent_key: str = "emissive_blue",
):
    """Real-time optimized 42U futuristic server rack with blades, status LEDs, and glass door frame."""
    root = _make_group_root(name, location, rot_z, collection)

    rack_w, rack_d, rack_h = 0.92, 1.02, 2.35

    # Outer chassis enclosure (slightly inset front for depth)
    chassis = _add_box(
        f"{name}_Chassis",
        (rack_w, rack_d, rack_h),
        (0.0, 0.0, rack_h * 0.5),
        mats["server_chassis"],
        collection,
        bevel=0.025,
    )
    chassis.parent = root

    # Corner vertical steel trim rails
    for idx, x_off in enumerate((-rack_w * 0.5 + 0.04, rack_w * 0.5 - 0.04)):
        rail = _add_box(
            f"{name}_Rail_{idx}",
            (0.08, 0.09, rack_h - 0.06),
            (x_off, -rack_d * 0.5 - 0.015, rack_h * 0.5),
            mats["brushed_steel"],
            collection,
        )
        rail.parent = root

        # Vertical emissive accent edge strip
        edge = _add_box(
            f"{name}_EdgeGlow_{idx}",
            (0.022, 0.022, rack_h - 0.24),
            (x_off * 0.98, -rack_d * 0.5 - 0.055, rack_h * 0.5),
            mats[accent_key],
            collection,
        )
        edge.parent = root

    # 6 modular server blades with emissive status LED strips
    blade_count = 6
    start_z = 0.32
    spacing = 0.31
    for i in range(blade_count):
        z_pos = start_z + i * spacing
        blade = _add_box(
            f"{name}_Blade_{i:02d}",
            (rack_w - 0.2, 0.08, 0.24),
            (0.0, -rack_d * 0.5 - 0.01, z_pos),
            mats["server_blade"],
            collection,
            bevel=0.01,
        )
        blade.parent = root

        led_mat = mats[accent_key] if i % 2 == 0 else mats["emissive_cyan" if accent_key == "emissive_blue" else "emissive_blue"]
        led = _add_box(
            f"{name}_LED_{i:02d}",
            (rack_w - 0.34, 0.018, 0.028),
            (0.0, -rack_d * 0.5 - 0.052, z_pos + 0.05),
            led_mat,
            collection,
        )
        led.parent = root

    # Top exhaust plenum cap
    top_cap = _add_box(
        f"{name}_TopCap",
        (rack_w + 0.06, rack_d + 0.04, 0.1),
        (0.0, 0.0, rack_h + 0.05),
        mats["dark_metal"],
        collection,
        bevel=0.015,
    )
    top_cap.parent = root

    # Smoked front glass door sheet
    glass = _add_box(
        f"{name}_FrontGlass",
        (rack_w - 0.16, 0.018, rack_h - 0.2),
        (0.0, -rack_d * 0.5 - 0.068, rack_h * 0.5),
        mats["glass_smoked"],
        collection,
    )
    glass.parent = root

    return root


def create_ceiling_vent_duct(
    name: str,
    length: float,
    location,
    rot_z: float,
    mats: dict,
    collection,
):
    """Industrial ceiling HVAC duct with flanged collars, hangers, and vent grille."""
    root = _make_group_root(name, location, rot_z, collection)

    w, h = 0.68, 0.44
    duct = _add_box(
        f"{name}_Body",
        (length, w, h),
        (0.0, 0.0, 0.0),
        mats["vent_duct"],
        collection,
        bevel=0.02,
    )
    duct.parent = root

    # Flanged joint collars
    flange_count = max(2, int(length // 2.0) + 1)
    for i in range(flange_count):
        x_pos = -length * 0.45 + (i / max(1, flange_count - 1)) * (length * 0.9)
        flange = _add_box(
            f"{name}_Flange_{i}",
            (0.07, w + 0.09, h + 0.09),
            (x_pos, 0.0, 0.0),
            mats["dark_metal"],
            collection,
        )
        flange.parent = root

    # Underside exhaust vent grille
    grille = _add_box(
        f"{name}_Grille",
        (0.75, w - 0.14, 0.04),
        (0.0, 0.0, -h * 0.5 - 0.015),
        mats["floor_grate"],
        collection,
    )
    grille.parent = root

    # Ceiling hanger rods
    for idx, x_pos in enumerate((-length * 0.34, length * 0.34)):
        rod = _add_box(
            f"{name}_Hanger_{idx}",
            (0.05, 0.05, 0.42),
            (x_pos, 0.0, h * 0.5 + 0.21),
            mats["dark_metal"],
            collection,
        )
        rod.parent = root

    return root


def create_lighting_fixture(
    name: str,
    length: float,
    location,
    rot_z: float,
    mats: dict,
    collection,
    accent_key: str = "emissive_cyan",
):
    """Sleek suspended cyberpunk linear LED light bar."""
    root = _make_group_root(name, location, rot_z, collection)

    housing = _add_box(
        f"{name}_Housing",
        (length, 0.18, 0.08),
        (0.0, 0.0, 0.04),
        mats["dark_metal"],
        collection,
        bevel=0.01,
    )
    housing.parent = root

    diffuser = _add_box(
        f"{name}_Diffuser",
        (length - 0.12, 0.09, 0.03),
        (0.0, 0.0, -0.01),
        mats[accent_key],
        collection,
    )
    diffuser.parent = root

    return root


def create_cable_junction_prop(
    name: str,
    location,
    mats: dict,
    collection,
):
    """Compact industrial power/fiber junction crate with twin conduit stubs."""
    root = _make_group_root(name, location, 0.0, collection)

    box = _add_box(
        f"{name}_Box",
        (0.76, 0.48, 0.52),
        (0.0, 0.0, 0.26),
        mats["dark_metal"],
        collection,
        bevel=0.02,
    )
    box.parent = root

    panel = _add_box(
        f"{name}_StatusStrip",
        (0.54, 0.03, 0.05),
        (0.0, -0.245, 0.4),
        mats["emissive_purple"],
        collection,
    )
    panel.parent = root

    for idx, x_off in enumerate((-0.22, 0.22)):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=10,
            radius=0.045,
            depth=0.45,
            location=(x_off, -0.28, 0.045),
            rotation=(math.pi * 0.5, 0.0, 0.0),
        )
        conduit = bpy.context.active_object
        conduit.name = f"{name}_Conduit_{idx}"
        conduit.data.materials.append(mats["brushed_steel"])
        _link_obj(conduit, collection)
        conduit.parent = root

    return root
