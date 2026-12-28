# DEADLOCK PROTOCOL — AAA Graphics Environment Setup

Local graphics pipeline, asset library, and optimization setup for **DEADLOCK PROTOCOL: CYBER DEFENCE** (`OSPPLabExam`), tuned for smooth performance on a **MacBook Air (8 GB RAM)**.

---

## 1. Installed Dependencies & Versions

Existing core versions were **preserved** (no blind React/Three.js upgrades or duplicate installs):

| Package | Version | Role |
|---|---|---|
| `react` / `react-dom` | `^18.3.1` | Core UI runtime (preserved) |
| `three` | `^0.170.0` | 3D WebGL engine (preserved) |
| `@react-three/fiber` | `^8.17.10` | React renderer for Three.js (preserved) |
| `@react-three/drei` | `^9.117.3` | R3F helpers: `Environment`, `useGLTF`, `useTexture`, `Html` (already installed) |
| `@react-three/postprocessing` | `^2.19.1` | Post-processing wrapper compatible with R3F v8 / React 18 |
| `postprocessing` | `^6.39.6` | EffectComposer backend (`Bloom`, `SSAO`/`N8AO`, `ToneMapping`, `Vignette`) |
| `r3f-perf` | `^7.2.3` | Optional live GPU/draw-call/FPS profiler during development |
| `@gltf-transform/cli` *(dev)* | `^4.5.1` | Local GLB/GLTF compression, resizing, deduplication, and LOD CLI |

---

## 2. Downloaded Starter Assets (Verified Integrity)

All starter assets were downloaded at **1K resolution** (~16.2 MB total) from **Poly Haven**'s public API and verified for HTTP status, non-HTML content type, and binary magic bytes (see `scripts/starter-assets-report.json`).

| Asset | Type | Local Path | Size | Licence | Source |
|---|---|---|---|---|---|
| `machine_shop_02_1k.hdr` | HDRI (1K) | `public/assets/hdr/machine_shop_02_1k.hdr` | 1,655 KB | **CC0 1.0 (Public Domain)** | [Poly Haven](https://polyhaven.com/a/machine_shop_02) |
| `peppermint_powerplant_1k.hdr` | HDRI (1K) | `public/assets/hdr/peppermint_powerplant_1k.hdr` | 1,732 KB | **CC0 1.0 (Public Domain)** | [Poly Haven](https://polyhaven.com/a/peppermint_powerplant) |
| `concrete_floor_worn_001` | PBR Set (diff, nor_gl, rough, arm) | `public/assets/materials/concrete/` | 551 KB | **CC0 1.0 (Public Domain)** | [Poly Haven](https://polyhaven.com/a/concrete_floor_worn_001) |
| `concrete_floor_damaged_01` | PBR Set (diff, nor_gl, rough, arm) | `public/assets/materials/floors/` | 2,568 KB | **CC0 1.0 (Public Domain)** | [Poly Haven](https://polyhaven.com/a/concrete_floor_damaged_01) |
| `metal_plate` | PBR Set (diff, nor_gl, rough, arm, metal) | `public/assets/materials/metal/` | 4,030 KB | **CC0 1.0 (Public Domain)** | [Poly Haven](https://polyhaven.com/a/metal_plate) |
| `modular_airduct_rectangular_01` | GLTF Model + bin + 1K textures (8 files) | `public/assets/environment/industrial/modular_airduct_rectangular_01/` | 2,702 KB | **CC0 1.0 (Public Domain)** | [Poly Haven](https://polyhaven.com/a/modular_airduct_rectangular_01) |
| `portable_generator` | GLTF Model + bin + 1K textures (6 files) | `public/assets/environment/props/portable_generator/` | 3,354 KB | **CC0 1.0 (Public Domain)** | [Poly Haven](https://polyhaven.com/a/portable_generator) |

### Licence Information
All assets downloaded from Poly Haven are released under **CC0 1.0 Universal (Public Domain Dedication)** — free for academic, non-commercial, and commercial use with no attribution required (though credited here for transparency).

### Existing Preserved Character & Animation Assets
- `public/assets/characters/ALEX.fbx`
- `public/assets/animations/Alex_idle.fbx`
- `public/assets/animations/Alex_Walking.fbx`
- `public/assets/animations/Alex_Running.fbx`

---

## 3. Asset Library Directory Structure

```text
public/assets/
├── animations/                    # Mixamo FBX animations (preserved)
├── audio/                         # Optional local SFX / ambient audio
├── characters/                    # ALEX.fbx (preserved)
├── environment/
│   ├── architecture/              # Walls, pillars, structural trims
│   ├── industrial/                # modular_airduct_rectangular_01/
│   ├── props/                     # portable_generator/
│   ├── server-rooms/              # Server racks, terminal housings
│   └── vegetation/                # Optional interior planters/biomes
├── hdr/                           # 1K HDRI lighting environments
├── materials/
│   ├── concrete/                  # concrete_floor_worn_001 (1K PBR)
│   ├── floors/                    # concrete_floor_damaged_01 (1K PBR)
│   ├── glass/                     # Glass roughness/normal overlays
│   └── metal/                     # metal_plate (1K PBR)
├── textures/                      # Misc decals, emissive UI strips
└── vfx/                           # Particle sprites, glow masks
```

---

## 4. Asset Optimization Pipeline

Included helper scripts:
- `scripts/optimize-assets.mjs` (`npm run assets:optimize`) — wraps `@gltf-transform/cli`
- `scripts/download-starter-assets.mjs` (`npm run assets:download`) — re-verifies or re-downloads the starter CC0 pack

### Common Commands

```bash
# Resize textures to 1K + dedup + prune + Meshopt compression (recommended default)
npm run assets:optimize -- input.glb output.glb

# Use Draco geometry compression instead of Meshopt
npm run assets:optimize -- input.glb output.glb --draco

# Prepare a 50% simplified LOD mesh
npm run assets:optimize -- input.glb output_lod1.glb --lod --max-size=512

# Encode textures to KTX2 / Basis Universal (requires KTX-Software `toktx` installed locally)
npm run assets:optimize -- input.glb output.glb --ktx2
```

---

## 5. Importing Assets into React Three Fiber

```tsx
import { Environment, useGLTF, useTexture } from '@react-three/drei';
import { EffectComposer, Bloom, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { DEFAULT_GRAPHICS_CONFIG, STARTER_ASSET_MANIFEST } from './scenes/graphicsConfig';

// 1. HDRI Lighting (opt-in — keep disabled in 'low' preset)
<Environment
  files={STARTER_ASSET_MANIFEST.hdr.primary}
  environmentIntensity={DEFAULT_GRAPHICS_CONFIG.hdri.intensity}
/>

// 2. PBR Material Set
const floorMaps = useTexture({
  map: '/assets/materials/concrete/concrete_floor_worn_001_diff_1k.jpg',
  normalMap: '/assets/materials/concrete/concrete_floor_worn_001_nor_gl_1k.jpg',
  roughnessMap: '/assets/materials/concrete/concrete_floor_worn_001_rough_1k.jpg',
  aoMap: '/assets/materials/concrete/concrete_floor_worn_001_arm_1k.jpg',
});

// 3. GLTF Prop Model
function GeneratorProp() {
  const { scene } = useGLTF('/assets/environment/props/portable_generator/portable_generator_1k.gltf');
  return <primitive object={scene} castShadow receiveShadow />;
}

// 4. Selective Post-Processing (disabled by default via DEFAULT_GRAPHICS_CONFIG.postProcessing.enabled = false)
{DEFAULT_GRAPHICS_CONFIG.postProcessing.enabled && (
  <EffectComposer multisampling={0}>
    <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.45} />
    <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
  </EffectComposer>
)}
```

---

## 6. Performance Recommendations (MacBook Air 8 GB RAM)

- Keep **1K textures & 1K HDRIs** as the default (4K maps quickly spike unified RAM/VRAM).
- Keep `dpr={[1, 1.5]}` and `shadow-mapSize={[1024, 1024]}` (preset: `balanced` in `src/scenes/graphicsConfig.ts`).
- Keep post-processing **opt-in**; when enabling Bloom, use `multisampling={0}` + `mipmapBlur` and avoid stacking heavy SSAO + DOF simultaneously.
- Use `<Instances>` or `InstancedMesh` when scattering repeated airducts, cables, or server rack trims.
- Compress newly added GLTF props with Meshopt via `npm run assets:optimize`.
- Use `r3f-perf` (`<Perf position="top-left" />`) **only during profiling**, never enabled for production/demo builds.

---

## 7. Pending Optional Manual Steps

1. **KTX2 / Basis Universal (`toktx`)**: Not currently installed on this system (no system-level software was installed without permission). To enable `--ktx2` texture encoding later, install Khronos **KTX-Software** from [github.com/KhronosGroup/KTX-Software/releases](https://github.com/KhronosGroup/KTX-Software/releases) or via Homebrew (`brew install --cask ktx-software`).
2. **Additional Curated Assets (Optional Manual Downloads)**:
   - **ambientCG** (`CC0`): Concrete panels, perforated server flooring, brushed dark metal (`1K-JPG` packs) → drop into `public/assets/materials/`.
   - **Quaternius** (`CC0`): Sci-fi Modular Kit / Cyber props (`GLB/GLTF`) → drop into `public/assets/environment/server-rooms/` or `props/`.
   - **Sketchfab / Fab**: If you grab additional models manually, verify licence allows redistribution/academic demos and run `npm run assets:optimize` before importing.
