# DEADLOCK PROTOCOL: CYBER DEFENCE

A playable **3D third-person Operating Systems learning game** simulating **Banker's Algorithm (Deadlock Avoidance)** inside a connected 7-zone futuristic cyber-defence facility.

> *"ONE WRONG ALLOCATION. THE ENTIRE NETWORK COULD COLLAPSE."*

---

## How to Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in a WebGL-enabled browser (Chrome recommended).

### Tests & Build

```bash
npm test      # Runs Vitest suite (algorithm, animations, save/load, world layout)
npm run build # Type-checks with TypeScript and builds production bundle
```

---

## Controls

| Key | Action |
|---|---|
| `W / A / S / D` or Arrows | Move Alex (smooth acceleration & turning) |
| `Shift` | Sprint (`6.2 m/s`, triggers Mixamo Running animation) |
| `C` | Toggle Crouch (slower movement, lowered camera, quiet footsteps) |
| `Mouse` | Orbit third-person camera around Alex (Pointer Lock or click-drag fallback) |
| `E` | Interact with servers, terminals, sliding security doors, & power generator |
| `TAB` | Toggle **Academic Transparency Mode** (full matrices & safety trace) |
| `ESC` | Close active terminal / toggle Pause menu |

---

## Connected 7-Zone Facility

1. **Central Control Room** — AI Core hologram, Command Table, `P0` Auth Server, `P1` Database Server, Mission Briefing Terminal, Banker's 3D Visualizer/Sandbox Terminal, and Security Console.
2. **Main Server Hall (North)** — Loads Blender-authored `server_room_v2.glb` (`1.85 MB`, 21 PBR materials) and `P4` Backup & Recovery Server.
3. **Maintenance Area (West)** — Interactive auxiliary power generator (`portable_generator_1k.gltf`, restore power for `+150 XP` & `+25%` health) and `P2` Firewall Server.
4. **Network Operations Center (East)** — Telemetry displays, operations desks, and `P3` Network Monitoring Server.
5. **Industrial Corridors** — Floor guidance lighting connecting all wings cleanly.
6. **Security Checkpoint (South)** — Interactive sliding security gate (`[E]`).
7. **Outdoor Facility Courtyard (South Exterior)** — Entrance archway, lamp posts, and instanced perimeter bollards.

---

## Missions (5 Interconnected Operations)

1. **`M-01` System Initialization** — Explore the facility and press `[E]` at all 5 server bays (`P0–P4`) to inspect Allocation, Max, and Need.
2. **`M-02` Resource Crisis** — Respond to live alerting requests (`GRANT` / `DENY`) evaluated by the real Resource-Request Algorithm (includes safe grant, exceeds Need, and unsafe rollback).
3. **`M-03` Safe Sequence** — Execute all 5 systems in ANY mathematically legal safe sequence (`Need ≤ Work`) and watch blue/purple/green energy orbs return to the central AI Core.
4. **`M-04` Network Emergency** — Triage 5 high-pressure competing requests across the facility without entering an unsafe state.
5. **`M-05` Commander Challenge** — Independently stabilize the razor-edge `Available = [1, 1, 2]` scenario.

Also includes **Free Play Sandbox** (custom `n×m` matrices, 6 presets, randomizer, step/auto-play, live Process ↔ Resource Flow Graph) and **Training Simulator** (12 interactive concept modules).

---

## Technical Architecture

- **Frontend**: React `18.3.1`, TypeScript `5.6`, Vite `6.0`, Zustand `5.0`, Framer Motion `11.15`, Lucide React.
- **3D & Graphics**: Three.js `0.170`, React Three Fiber `8.17`, Drei `9.117`, `@react-three/postprocessing` `2.19`, `r3f-perf` `7.2`, `@gltf-transform/cli` `4.5`.
- **Character & Animations**: Mixamo `ALEX.fbx` (`1.85m`, grounded `y = 0`) with 53/53 retargeted `AnimationMixer` clips (`Alex_idle.fbx`, `Alex_Walking.fbx`, `Alex_Running.fbx`) and smooth reversal-safe velocity-driven crossfades.
- **Blender Pipeline**: `Blender 4.5.18 LTS` modular Python scripts in `blender/scripts/` (see `blender/README.md`).
- **Graphics Setup & Asset Licences**: All external Poly Haven HDRIs/textures/models are **CC0 1.0 Public Domain** (see `docs/GRAPHICS_SETUP.md`).
- **Audio**: Procedural Web Audio API synthesizer (`src/game/audioEngine.ts`) — server-room hum, ventilation airflow, cadence-synced footsteps, sliding doors, generator restore, terminal beeps, alarms, and victory fanfare with separate **Ambient** and **SFX** volume controls.
- **Persistence**: Safe versioned `localStorage` save/continue system (`src/game/saveManager.ts`) handling missing or corrupted data gracefully.

---

## Performance Presets (8 GB Intel MacBook Air)

Switch anytime via **Main Menu → `SETTINGS`** or **Pause → `SETTINGS`**:
- **`LOW`**: Shadows off, DPR `1.0`, lowest memory footprint.
- **`BALANCED`** *(default)*: `1024` shadow map, DPR up to `1.5`, selective post-processing disabled by default.
- **`HIGH`**: `2048` shadow map, higher DPR.
