# DEADLOCK PROTOCOL — Blender 4.5 LTS Asset Pipeline

Modular Blender workspace for authoring and exporting optimized Three.js `.glb` environment assets targeting an **8 GB Intel MacBook Air (`x86_64`)**.

## Directory Structure

```text
blender/
├── scenes/        # Editable .blend files (e.g., server_room_test.blend)
├── models/        # Individual reusable modular .blend assets
├── scripts/       # Python generators & Three.js GLB export pipeline
├── materials/     # Shared material references / textures
├── exports/       # Optional staging exports before copying to public/
└── references/    # Concept art / layout sketches
```

## Scripts

- `scripts/materials_lib.py` — Reusable Blender 4.5 `Principled BSDF` PBR materials (`MAT_DarkMetal_Structural`, `MAT_BrushedSteel_Trim`, `MAT_IndustrialFloor_Deck`, `MAT_ServerChassis_Obsidian`, `MAT_VentDuct_Aluminum`, `MAT_Emissive_ElectricBlue`, `MAT_Emissive_CyberCyan`, `MAT_Emissive_AccentPurple`, `MAT_Glass_SmokedPanel`).
- `scripts/asset_generators.py` — Modular generators for:
  - Industrial floor sections
  - Sci-fi armored wall panels
  - 42U server racks with blade bays, LEDs, and smoked glass
  - Ceiling HVAC ventilation ducts
  - Cyberpunk linear lighting fixtures
  - Cable/power junction props
- `scripts/export_glb.py` — Three.js-compatible GLB exporter (`export_yup=True`, transforms applied, materials exported, object names preserved).
- `scripts/build_server_room_test.py` — Generates `blender/scenes/server_room_test.blend` and exports `public/assets/environment/server-rooms/server_room_test.glb`.

## Running Blender in Background Mode

```bash
/Applications/Blender.app/Contents/MacOS/Blender \
  --background \
  --python blender/scripts/build_server_room_test.py
```

## Optional GLB Optimization

```bash
npm run assets:optimize -- \
  public/assets/environment/server-rooms/server_room_test.glb \
  public/assets/environment/server-rooms/server_room_test.opt.glb
```

*(Does not overwrite existing gameplay or character assets.)*
