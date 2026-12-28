"""
Phase 3 Detailed Modular Asset Generators for DEADLOCK PROTOCOL (Blender 4.5 LTS).
Optimized for an 8 GB Intel MacBook Air: clean low-to-mid poly counts, shared materials,
UV-mapped graphics panels, enterprise server rack detailing, louvers, cable trays, and props.
"""

import math
import bpy


def get_or_create_collection(name: str, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    (parent if parent is not None else bpy.context.scene.collection).children.link(col)
    return col


def _link(obj, collection):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)


def _add_box(name: str, size, location, mat, collection, bevel: float = 0.0, rot=(0.0, 0.0, 0.0), parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0.0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    _link(obj, collection)
    if parent is not None:
        obj.parent = parent
    return obj


def _add_plane_sign(name: str, width: float, height: float, location, rot, mat, collection, parent=None):
    """Creates a clean UV-mapped quad facing local -Y (forward in Blender server room)."""
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=location, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (width, height, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    _link(obj, collection)
    if parent is not None:
        obj.parent = parent
    return obj


def _add_group(name: str, location, rot_z: float, collection):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_size = 0.25
    empty.location = location
    empty.rotation_euler = (0.0, 0.0, rot_z)
    collection.objects.link(empty)
    return empty


def _add_cable_arc(name: str, points, radius: float, mat, collection, parent=None):
    curve_data = bpy.data.curves.new(name=f"{name}_Curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = 2
    spline = curve_data.splines.new("NURBS")
    spline.points.add(len(points) - 1)
    for idx, (x, y, z) in enumerate(points):
        spline.points[idx].co = (x, y, z, 1.0)
    spline.use_endpoint_u = True
    spline.resolution_u = 8

    obj = bpy.data.objects.new(name, curve_data)
    obj.data.materials.append(mat)
    _link(obj, collection)
    # Convert curve cleanly to low-poly mesh for reliable GLB export
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    if parent is not None:
        obj.parent = parent
    return obj


def _add_bolts(prefix: str, coords, mat, collection, parent, radius: float = 0.018):
    for i, (x, y, z) in enumerate(coords):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=6, radius=radius, depth=0.018, location=(x, y, z), rotation=(math.pi * 0.5, 0.0, 0.0)
        )
        b = bpy.context.active_object
        b.name = f"{prefix}_Bolt_{i}"
        b.data.materials.append(mat)
        _link(b, collection)
        b.parent = parent


def build_layered_floor(mats: dict, collection):
    """Layered 6.8m x 5.2m industrial concrete floor with cable trench, cross-slats, trims & hazard strips."""
    root = _add_group("Floor_Assembly_V2", (0.0, 0.0, 0.0), 0.0, collection)

    # Subfloor base slab
    _add_box("Floor_SubBase", (6.8, 5.2, 0.14), (0.0, 0.0, -0.14), mats["graphite_matte"], collection, parent=root)

    # 6 modular concrete deck tiles around a central cable trench
    tile_x = [-2.18, 0.0, 2.18]
    tile_y = [-1.42, 1.38]
    for xi, tx in enumerate(tile_x):
        for yi, ty in enumerate(tile_y):
            tile = _add_box(
                f"Floor_ConcreteTile_{xi}_{yi}",
                (2.08, 2.12, 0.07),
                (tx, ty, -0.035),
                mats["concrete_floor"],
                collection,
                bevel=0.012,
                parent=root,
            )
            # Adjust UV tiling nicely so concrete grain scales naturally
            if tile.data.uv_layers.active:
                for loop in tile.data.uv_layers.active.data:
                    loop.uv.x *= 1.4
                    loop.uv.y *= 1.4

    # Raised brushed aluminium border curbs
    _add_box("Floor_Border_Front", (6.72, 0.12, 0.04), (0.0, -2.52, -0.01), mats["brushed_alu"], collection, parent=root)
    _add_box("Floor_Border_Left", (0.12, 5.1, 0.04), (-3.32, 0.0, -0.01), mats["brushed_alu"], collection, parent=root)
    _add_box("Floor_Border_Right", (0.12, 5.1, 0.04), (3.32, 0.0, -0.01), mats["brushed_alu"], collection, parent=root)

    # Central recessed cable trench with visible floor conduit & cross-slat grating
    _add_box("Floor_Trench_Bed", (6.5, 0.62, 0.04), (0.0, -0.02, -0.06), mats["graphite_matte"], collection, parent=root)
    for ci, cy in enumerate((-0.14, 0.0, 0.14)):
        _add_box(
            f"Floor_Trench_Cable_{ci}",
            (6.2, 0.055, 0.04),
            (0.0, cy, -0.035),
            mats["cable_sheath"],
            collection,
            parent=root,
        )
    # Grating cross-bars (instanced-feel clean low-poly slats)
    for gi in range(18):
        gx = -3.0 + gi * 0.35
        _add_box(
            f"Floor_GrateSlat_{gi:02d}",
            (0.05, 0.6, 0.02),
            (gx, -0.02, -0.008),
            mats["floor_grate"],
            collection,
            parent=root,
        )

    # Crisp cyan LED guide strips flanking cable trench
    _add_box("Floor_LED_Strip_N", (6.2, 0.026, 0.012), (0.0, 0.32, 0.004), mats["emissive_cyan"], collection, parent=root)
    _add_box("Floor_LED_Strip_S", (6.2, 0.026, 0.012), (0.0, -0.36, 0.004), mats["emissive_cyan"], collection, parent=root)

    # Industrial hazard warning stripes in front of server maintenance zone
    _add_plane_sign(
        "Floor_Hazard_FrontRacks", 4.6, 0.18, (0.0, 0.5, 0.006), (0.0, 0.0, 0.0), mats["hazard_stripe"], collection, parent=root
    )
    return root


def create_detailed_wall_panel(
    name: str,
    width: float,
    height: float,
    location,
    rot_z: float,
    mats: dict,
    collection,
    accent_key: str = "emissive_blue",
    add_vent: bool = False,
    add_maintenance_panel: bool = False,
):
    """Modular armored sci-fi wall panel with trims, bolts, optional louver vent & maintenance hatch."""
    root = _add_group(name, location, rot_z, collection)

    # Structural graphite core backing
    _add_box(f"{name}_Backing", (width, 0.22, height), (0.0, 0.0, height * 0.5), mats["graphite"], collection, bevel=0.015, parent=root)

    # Upper & lower angled armored plates
    _add_box(
        f"{name}_PlateLower", (width - 0.36, 0.09, height * 0.34), (0.0, -0.125, height * 0.23), mats["wall_panel"], collection, bevel=0.018, parent=root
    )
    _add_box(
        f"{name}_PlateUpper", (width - 0.36, 0.09, height * 0.36), (0.0, -0.125, height * 0.7), mats["wall_panel"], collection, bevel=0.018, parent=root
    )

    # Vertical heavy stanchions + corner anchor bolts
    for si, x_off in enumerate((-width * 0.5 + 0.12, width * 0.5 - 0.12)):
        _add_box(f"{name}_Stanchion_{si}", (0.24, 0.34, height), (x_off, -0.09, height * 0.5), mats["graphite"], collection, bevel=0.02, parent=root)
        _add_box(f"{name}_TrimRail_{si}", (0.05, 0.04, height - 0.3), (x_off * 0.9, -0.26, height * 0.5), mats["brushed_alu"], collection, parent=root)

    _add_bolts(
        name,
        [
            (-width * 0.38, -0.175, 0.45),
            (width * 0.38, -0.175, 0.45),
            (-width * 0.38, -0.175, height - 0.55),
            (width * 0.38, -0.175, height - 0.55),
        ],
        mats["bolt_steel"],
        collection,
        root,
    )

    # Baseboard kickplate & recessed emissive channel
    _add_box(f"{name}_Kickplate", (width, 0.3, 0.22), (0.0, -0.08, 0.11), mats["graphite_matte"], collection, parent=root)
    _add_box(f"{name}_EmissiveStrip", (width - 0.48, 0.032, 0.05), (0.0, -0.165, height * 0.455), mats[accent_key], collection, parent=root)

    # Optional wall ventilation louver grille
    if add_vent:
        _add_box(f"{name}_VentFrame", (1.1, 0.08, 0.56), (0.0, -0.18, 2.55), mats["graphite_matte"], collection, bevel=0.01, parent=root)
        for li in range(5):
            lz = 2.36 + li * 0.095
            _add_box(
                f"{name}_Louver_{li}",
                (0.98, 0.07, 0.028),
                (0.0, -0.205, lz),
                mats["brushed_alu"],
                collection,
                rot=(0.45, 0.0, 0.0),
                parent=root,
            )

    # Optional recessed maintenance service hatch
    if add_maintenance_panel:
        _add_box(f"{name}_MaintHatch", (0.72, 0.05, 0.85), (0.0, -0.18, 0.92), mats["graphite_matte"], collection, bevel=0.012, parent=root)
        _add_box(f"{name}_MaintHandle", (0.04, 0.04, 0.18), (0.24, -0.215, 0.92), mats["brushed_alu"], collection, parent=root)
        _add_box(f"{name}_MaintAmberLED", (0.08, 0.02, 0.025), (-0.22, -0.21, 1.24), mats["emissive_amber"], collection, parent=root)

    return root


def create_enterprise_server_rack(
    name: str,
    location,
    rot_z: float,
    mats: dict,
    collection,
    accent_key: str = "emissive_blue",
    label_key: str = "rack_01_label",
):
    """Detailed enterprise 42U server rack with blades, grilles, ports, LEDs, glass door & header label."""
    root = _add_group(name, location, rot_z, collection)
    rw, rd, rh = 0.96, 1.06, 2.42

    # Leveling feet
    for idx, (fx, fy) in enumerate(((-0.38, -0.42), (0.38, -0.42), (-0.38, 0.42), (0.38, 0.42))):
        _add_box(f"{name}_Foot_{idx}", (0.12, 0.12, 0.06), (fx, fy, 0.03), mats["brushed_alu"], collection, parent=root)

    # Main chassis enclosure
    _add_box(f"{name}_Chassis", (rw, rd, rh - 0.06), (0.0, 0.0, 0.06 + (rh - 0.06) * 0.5), mats["graphite_matte"], collection, bevel=0.02, parent=root)

    # Top header canopy & crisp numbered equipment badge
    _add_box(f"{name}_TopCanopy", (rw + 0.06, rd + 0.08, 0.18), (0.0, -0.02, rh + 0.09), mats["graphite"], collection, bevel=0.015, parent=root)
    _add_plane_sign(
        f"{name}_LabelPlaque",
        0.74,
        0.16,
        (0.0, -rd * 0.5 - 0.065, rh + 0.09),
        (math.pi * 0.5, 0.0, 0.0),
        mats[label_key],
        collection,
        parent=root,
    )

    # Front brushed aluminium vertical rails & glowing edge strips
    for idx, x_off in enumerate((-rw * 0.5 + 0.045, rw * 0.5 - 0.045)):
        _add_box(f"{name}_Rail_{idx}", (0.07, 0.09, rh - 0.14), (x_off, -rd * 0.5 - 0.015, rh * 0.5 + 0.02), mats["brushed_alu"], collection, parent=root)
        _add_box(f"{name}_EdgeGlow_{idx}", (0.018, 0.02, rh - 0.28), (x_off * 0.96, -rd * 0.5 - 0.056, rh * 0.5 + 0.02), mats[accent_key], collection, parent=root)

    # 8 varied rack-mounted modules (compute blades, perforated grilles, PDU with buttons & ports)
    unit_z = 0.22
    for u in range(8):
        is_vent = u in (2, 6)
        is_pdu = u == 4
        uh = 0.18 if is_vent else 0.22

        _add_box(
            f"{name}_Unit_{u:02d}",
            (rw - 0.18, 0.075, uh - 0.02),
            (0.0, -rd * 0.5 - 0.012, unit_z + uh * 0.5),
            mats["graphite"] if is_vent else mats["wall_panel"],
            collection,
            bevel=0.008,
            parent=root,
        )

        if is_vent:
            # Horizontal perforated vent ribs
            for s in range(3):
                sz = unit_z + 0.045 + s * 0.045
                _add_box(f"{name}_UnitVent_{u}_{s}", (rw - 0.28, 0.02, 0.014), (0.0, -rd * 0.5 - 0.052, sz), mats["floor_grate"], collection, parent=root)
        elif is_pdu:
            # Power buttons & port block strip
            for pi in range(5):
                px = -0.24 + pi * 0.12
                _add_box(f"{name}_Port_{u}_{pi}", (0.065, 0.02, 0.055), (px, -rd * 0.5 - 0.05, unit_z + 0.09), mats["graphite_matte"], collection, parent=root)
            _add_box(f"{name}_PwrBtn", (0.04, 0.022, 0.04), (0.28, -rd * 0.5 - 0.054, unit_z + 0.13), mats["emissive_amber"], collection, parent=root)
        else:
            # Drive handles & status LEDs (blue, cyan, occasional amber)
            for h_idx in range(3):
                hx = -0.2 + h_idx * 0.2
                _add_box(f"{name}_BayDivider_{u}_{h_idx}", (0.012, 0.022, uh - 0.06), (hx + 0.08, -rd * 0.5 - 0.05, unit_z + uh * 0.5), mats["graphite_matte"], collection, parent=root)
            led_key = "emissive_amber" if (u == 5 and label_key == "rack_02_label") else (accent_key if u % 2 == 0 else "emissive_cyan")
            _add_box(f"{name}_LED_Bar_{u}", (0.26, 0.016, 0.022), (-0.16, -rd * 0.5 - 0.052, unit_z + uh * 0.68), mats[led_key], collection, parent=root)
            _add_box(f"{name}_LED_Dot_{u}", (0.032, 0.016, 0.022), (0.24, -rd * 0.5 - 0.052, unit_z + uh * 0.68), mats["emissive_cyan"], collection, parent=root)

        unit_z += uh + 0.042

    # Smoked glass front door + slim aluminium frame + pull handle
    _add_box(f"{name}_GlassDoor", (rw - 0.15, 0.016, rh - 0.22), (0.0, -rd * 0.5 - 0.072, rh * 0.5 + 0.02), mats["glass_smoked"], collection, parent=root)
    _add_box(f"{name}_DoorHandle", (0.026, 0.035, 0.34), (rw * 0.5 - 0.12, -rd * 0.5 - 0.095, 1.24), mats["brushed_alu"], collection, parent=root)

    # Amber caution accent strip at base kickplate
    _add_plane_sign(
        f"{name}_BaseHazard", 0.72, 0.06, (0.0, -rd * 0.5 - 0.058, 0.11), (math.pi * 0.5, 0.0, 0.0), mats["hazard_stripe"], collection, parent=root
    )
    return root


def build_ceiling_infrastructure(mats: dict, collection):
    """Overhead structural I-beams, cable tray ladder, HVAC ducts, and recessed cyberpunk light coffers."""
    root = _add_group("Ceiling_Infrastructure_V2", (0.0, 0.0, 0.0), 0.0, collection)

    # Structural cross beams
    for idx, y_pos in enumerate((-1.2, 0.55, 2.05)):
        _add_box(f"Ceiling_Beam_{idx}", (6.7, 0.22, 0.26), (0.0, y_pos, 3.68), mats["graphite"], collection, bevel=0.015, parent=root)

    # Overhead laddered cable tray spanning behind racks
    _add_box("CableTray_Rail_A", (6.1, 0.05, 0.08), (0.0, 1.05, 2.98), mats["brushed_alu"], collection, parent=root)
    _add_box("CableTray_Rail_B", (6.1, 0.05, 0.08), (0.0, 1.48, 2.98), mats["brushed_alu"], collection, parent=root)
    for ri in range(13):
        rx = -2.8 + ri * 0.465
        _add_box(f"CableTray_Rung_{ri:02d}", (0.04, 0.46, 0.03), (rx, 1.265, 2.95), mats["floor_grate"], collection, parent=root)
    for bi, by in enumerate((1.16, 1.27, 1.38)):
        _add_box(f"CableTray_Bundle_{bi}", (5.9, 0.045, 0.045), (0.0, by, 3.01), mats["cable_sheath"], collection, parent=root)

    # Main industrial HVAC duct with bolted flanges & vent grille
    _add_box("HVAC_MainDuct", (5.8, 0.72, 0.44), (0.0, 0.0, 3.36), mats["vent_duct"], collection, bevel=0.02, parent=root)
    for fi, fx in enumerate((-2.5, -0.85, 0.85, 2.5)):
        _add_box(f"HVAC_Flange_{fi}", (0.08, 0.82, 0.54), (fx, 0.0, 3.36), mats["graphite"], collection, parent=root)
    _add_box("HVAC_Grille", (0.92, 0.54, 0.04), (0.0, 0.0, 3.125), mats["floor_grate"], collection, parent=root)

    # Recessed cyberpunk overhead light fixtures (cool white + blue/cyan + limited purple accent)
    fixtures = [
        ("LightCoffer_L", (-1.85, -0.95, 3.55), 2.0, "emissive_cyan"),
        ("LightCoffer_R", (1.85, -0.95, 3.55), 2.0, "emissive_blue"),
        ("LightCoffer_BackCenter", (0.0, 1.82, 3.52), 1.65, "emissive_purple"),
        ("LightCoffer_Main", (0.0, -1.65, 3.55), 2.4, "emissive_cool_white"),
    ]
    for fname, floc, flen, fmat in fixtures:
        _add_box(f"{fname}_Housing", (flen + 0.14, 0.24, 0.09), floc, mats["graphite"], collection, bevel=0.01, parent=root)
        _add_box(f"{fname}_LED", (flen, 0.1, 0.028), (floc[0], floc[1], floc[2] - 0.045), mats[fmat], collection, parent=root)

    return root


def build_environmental_props(mats: dict, collection):
    """Wall monitor, access-control keypad, EXIT sign, cable bundles, junction box & maintenance cart."""
    root = _add_group("Environmental_Props_V2", (0.0, 0.0, 0.0), 0.0, collection)

    # 1. Wall-mounted telemetry monitor (center back wall between the 2 racks)
    _add_box("Monitor_Bezel", (1.42, 0.08, 0.78), (0.0, 1.98, 1.86), mats["graphite"], collection, bevel=0.015, parent=root)
    _add_plane_sign(
        "Monitor_Screen",
        1.28,
        0.66,
        (0.0, 1.935, 1.86),
        (math.pi * 0.5, 0.0, 0.0),
        mats["monitor_telemetry"],
        collection,
        parent=root,
    )

    # 2. Security Access-Control Panel mounted on right side wall
    _add_box("AccessPanel_Body", (0.28, 0.07, 0.44), (2.94, -0.15, 1.38), mats["graphite"], collection, bevel=0.01, rot=(0.0, 0.0, -math.pi * 0.5), parent=root)
    _add_plane_sign(
        "AccessPanel_UI",
        0.22,
        0.36,
        (2.898, -0.15, 1.38),
        (math.pi * 0.5, 0.0, -math.pi * 0.5),
        mats["access_panel_ui"],
        collection,
        parent=root,
    )

    # 3. Emergency EXIT sign over right corridor edge
    _add_box("ExitSign_Housing", (0.64, 0.09, 0.25), (2.96, -0.5, 2.96), mats["graphite"], collection, bevel=0.01, rot=(0.0, 0.0, -math.pi * 0.5), parent=root)
    _add_plane_sign(
        "ExitSign_Face",
        0.56,
        0.2,
        (2.91, -0.5, 2.96),
        (math.pi * 0.5, 0.0, -math.pi * 0.5),
        mats["exit_sign"],
        collection,
        parent=root,
    )

    # 4. Central fiber junction box between racks with warning stripe & cable stubs
    _add_box("Junction_Body", (0.76, 0.52, 0.62), (0.0, 1.38, 0.31), mats["graphite"], collection, bevel=0.018, parent=root)
    _add_box("Junction_TopPlate", (0.8, 0.56, 0.045), (0.0, 1.38, 0.64), mats["brushed_alu"], collection, parent=root)
    _add_box("Junction_WarnLED", (0.09, 0.025, 0.03), (-0.22, 1.115, 0.5), mats["emissive_amber"], collection, parent=root)
    _add_box("Junction_StatusLED", (0.16, 0.025, 0.03), (0.14, 1.115, 0.5), mats["emissive_cyan"], collection, parent=root)
    _add_plane_sign(
        "Junction_Hazard", 0.64, 0.065, (0.0, 1.115, 0.14), (math.pi * 0.5, 0.0, 0.0), mats["hazard_stripe"], collection, parent=root
    )

    # 5. Overhead curved cable bundles arching from both racks up to the ceiling cable tray
    _add_cable_arc(
        "CableBundle_Rack1_A",
        [(-1.72, 1.25, 2.52), (-1.72, 1.26, 2.86), (-1.45, 1.26, 3.01)],
        0.042,
        mats["cable_sheath"],
        collection,
        parent=root,
    )
    _add_cable_arc(
        "CableBundle_Rack1_B",
        [(-1.38, 1.25, 2.52), (-1.38, 1.32, 2.82), (-1.12, 1.34, 3.01)],
        0.032,
        mats["brushed_alu"],
        collection,
        parent=root,
    )
    _add_cable_arc(
        "CableBundle_Rack2_A",
        [(1.72, 1.25, 2.52), (1.72, 1.26, 2.86), (1.45, 1.26, 3.01)],
        0.042,
        mats["cable_sheath"],
        collection,
        parent=root,
    )
    _add_cable_arc(
        "CableBundle_Rack2_B",
        [(1.38, 1.25, 2.52), (1.38, 1.32, 2.82), (1.12, 1.34, 3.01)],
        0.032,
        mats["brushed_alu"],
        collection,
        parent=root,
    )

    # 6. Compact rolling maintenance diagnostic cart near left front corner
    cart_x, cart_y = -2.42, -1.15
    _add_box("MaintCart_ShelfLow", (0.72, 0.44, 0.04), (cart_x, cart_y, 0.24), mats["graphite"], collection, bevel=0.01, parent=root)
    _add_box("MaintCart_ShelfTop", (0.72, 0.44, 0.04), (cart_x, cart_y, 0.84), mats["graphite"], collection, bevel=0.01, parent=root)
    for li, (lx, ly) in enumerate(((-0.32, -0.18), (0.32, -0.18), (-0.32, 0.18), (0.32, 0.18))):
        _add_box(f"MaintCart_Leg_{li}", (0.035, 0.035, 0.84), (cart_x + lx, cart_y + ly, 0.42), mats["brushed_alu"], collection, parent=root)
    _add_box("MaintCart_ToolCase", (0.34, 0.24, 0.14), (cart_x - 0.12, cart_y, 0.93), mats["wall_panel"], collection, bevel=0.01, parent=root)
    _add_box("MaintCart_DiagStrip", (0.14, 0.02, 0.025), (cart_x + 0.2, cart_y - 0.22, 0.84), mats["emissive_cyan"], collection, parent=root)

    return root
