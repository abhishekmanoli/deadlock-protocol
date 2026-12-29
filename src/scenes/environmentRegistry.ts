export type EnvironmentId = 'ops' | 'cathedral' | 'power' | 'core';

export interface EnvironmentLighting {
  bgColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  accentColor: string;
  accentIntensity: number;
  secondaryAccentColor?: string;
  secondaryAccentIntensity?: number;
  keyPosition?: [number, number, number];
  rimColor?: string;
  rimPosition?: [number, number, number];
  hdriIntensity: number;
  exposure: number;
}

export interface SectorPortal {
  id: string;
  label: string;
  targetEnv: EnvironmentId;
  x: number;
  z: number;
  rotY: number;
  color: string;
}

export interface ObbCollider {
  x: number;
  z: number;
  hx: number; // half width along local X
  hz: number; // half depth along local Y (Blender) / rotated Z
  rotZ: number; // Blender Z rotation (radians)
}

export interface EnvironmentConfig {
  id: EnvironmentId;
  name: string;
  shortName: string;
  subtitle: string;
  glbUrl: string;
  blendSource: string;
  hdriUrl: string;
  spawn: { x: number; z: number; yaw: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  camBounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
  camMaxY?: number;
  defaultCamDistance?: number;
  defaultCamPitch?: number;
  shoulderOffset?: number;
  centerCollider: { x: number; z: number; radius: number } | null;
  propColliders?: ObbCollider[];
  getFloorHeight?: (x: number, z: number) => number;
  stationCoords: { x: number; z: number }[];
  briefingCoords: { x: number; z: number };
  resourceCoords: { x: number; z: number };
  securityCoords: { x: number; z: number };
  portals: SectorPortal[];
  lighting: EnvironmentLighting;
  defaultMissions: number[];
}

export const ENVIRONMENTS: Record<EnvironmentId, EnvironmentConfig> = {
  ops: {
    id: 'ops',
    name: 'Neural Operations Centre',
    shortName: 'OPS CENTRE',
    subtitle: 'Curved Panoramic Command Rotunda',
    glbUrl: '/assets/environment/operations-centre/operations_centre.glb',
    blendSource: 'blender/scenes/operations_centre.blend',
    hdriUrl: '/assets/hdr/machine_shop_02_1k.hdr',
    spawn: { x: 0, z: 6.4, yaw: 0 },
    bounds: { minX: -9.4, maxX: 9.4, minZ: -9.0, maxZ: 9.2 },
    camBounds: { minX: -9.8, maxX: 9.8, minZ: -9.4, maxZ: 9.8 },
    camMaxY: 4.8,
    defaultCamDistance: 4.2,
    defaultCamPitch: 0.14,
    shoulderOffset: 0.36,
    centerCollider: { x: 0, z: 0, radius: 2.2 },
    // Solid OBB colliders for all 4 dual-monitor operator desks (Ops_Desk_0..3: 2.4m x 1.0m at r = 6.0m)
    propColliders: [42, 138, 222, 318].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const bx = Math.cos(rad) * 6.0;
      const by = Math.sin(rad) * 6.0;
      return {
        x: bx,
        z: -by,
        hx: 1.24,
        hz: 0.54,
        rotZ: rad + Math.PI * 0.5,
      };
    }),
    // Matches Blender Ops_Floor_InnerDais (radius 3.6m, top y = +0.14m) with smooth edge step-up
    getFloorHeight: (x, z) => {
      const r = Math.hypot(x, z);
      if (r <= 3.62) return 0.14;
      if (r < 3.86) return 0.14 * (1 - (r - 3.62) / 0.24);
      return 0;
    },
    stationCoords: [
      { x: -6.4, z: -2.4 }, // P0
      { x: 6.4, z: -2.4 },  // P1
      { x: -6.6, z: 3.4 },  // P2
      { x: 6.6, z: 3.4 },   // P3
      { x: 0, z: -6.8 },    // P4
    ],
    briefingCoords: { x: 2.9, z: 5.7 },
    resourceCoords: { x: -2.9, z: 5.7 },
    securityCoords: { x: 0, z: -4.2 },
    portals: [
      { id: 'portal-ops-cathedral', label: 'SERVER CATHEDRAL', targetEnv: 'cathedral', x: -8.6, z: 0.4, rotY: Math.PI / 2, color: '#22d3ee' },
      { id: 'portal-ops-power', label: 'POWER COMPLEX', targetEnv: 'power', x: 8.6, z: 0.4, rotY: -Math.PI / 2, color: '#fbbf24' },
      { id: 'portal-ops-core', label: 'NEURAL CORE', targetEnv: 'core', x: 0, z: -8.6, rotY: 0, color: '#a855f7' },
    ],
    lighting: {
      bgColor: '#0c182c',
      fogColor: '#102038',
      fogNear: 18,
      fogFar: 44,
      ambientColor: '#cde2ff',
      ambientIntensity: 0.42,
      hemiSky: '#8bd8ff',
      hemiGround: '#1a2a3f',
      hemiIntensity: 0.66,
      keyColor: '#eef6ff',
      keyIntensity: 1.24,
      keyPosition: [6.5, 13, 8.5],
      rimColor: '#67e8f9',
      rimPosition: [-8, 8.5, -7],
      accentColor: '#38bdf8',
      accentIntensity: 2.4,
      secondaryAccentColor: '#818cf8',
      secondaryAccentIntensity: 0.9,
      hdriIntensity: 0.56,
      exposure: 0.98,
    },
    defaultMissions: [1, 2],
  },
  cathedral: {
    id: 'cathedral',
    name: 'The Server Cathedral',
    shortName: 'CATHEDRAL',
    subtitle: 'Monumental Vaulted Data-Centre Nave',
    glbUrl: '/assets/environment/server-cathedral/server_cathedral.glb',
    blendSource: 'blender/scenes/server_cathedral.blend',
    hdriUrl: '/assets/hdr/machine_shop_02_1k.hdr',
    spawn: { x: 0, z: 6.6, yaw: 0 },
    bounds: { minX: -3.2, maxX: 3.2, minZ: -9.6, maxZ: 9.8 },
    camBounds: { minX: -3.3, maxX: 3.3, minZ: -9.8, maxZ: 9.9 },
    camMaxY: 4.5,
    defaultCamDistance: 4.0,
    defaultCamPitch: 0.14,
    shoulderOffset: 0.28,
    centerCollider: null,
    // Matches Blender Cath_Aisle_Center (width 5.6m, top y = +0.04m)
    getFloorHeight: (x) => {
      const ax = Math.abs(x);
      if (ax <= 2.82) return 0.04;
      if (ax < 2.98) return 0.04 * (1 - (ax - 2.82) / 0.16);
      return 0;
    },
    stationCoords: [
      { x: -2.35, z: 2.8 },  // P0
      { x: 2.35, z: 2.8 },   // P1
      { x: -2.35, z: -2.4 }, // P2
      { x: 2.35, z: -2.4 },  // P3
      { x: 0, z: -7.2 },     // P4
    ],
    briefingCoords: { x: -1.8, z: 5.2 },
    resourceCoords: { x: 1.8, z: 5.2 },
    securityCoords: { x: 0, z: 0.2 },
    portals: [
      { id: 'portal-cath-ops', label: 'OPS CENTRE', targetEnv: 'ops', x: 0, z: 9.4, rotY: Math.PI, color: '#38bdf8' },
      { id: 'portal-cath-power', label: 'POWER COMPLEX', targetEnv: 'power', x: 0, z: -9.2, rotY: 0, color: '#fbbf24' },
    ],
    lighting: {
      bgColor: '#091324',
      fogColor: '#0d1b32',
      fogNear: 15,
      fogFar: 36,
      ambientColor: '#bfd9ff',
      ambientIntensity: 0.40,
      hemiSky: '#7dd3fc',
      hemiGround: '#16243a',
      hemiIntensity: 0.68,
      keyColor: '#dceeff',
      keyIntensity: 1.28,
      keyPosition: [4.5, 12.5, 9.5],
      rimColor: '#38bdf8',
      rimPosition: [-6.5, 9, -9.5],
      accentColor: '#22d3ee',
      accentIntensity: 3.0,
      secondaryAccentColor: '#60a5fa',
      secondaryAccentIntensity: 1.25,
      hdriIntensity: 0.58,
      exposure: 0.98,
    },
    defaultMissions: [3],
  },
  power: {
    id: 'power',
    name: 'Industrial Power Complex',
    shortName: 'POWER PLANT',
    subtitle: 'Heavy Turbine & High-Voltage Facility',
    glbUrl: '/assets/environment/power-complex/industrial_power_complex.glb',
    blendSource: 'blender/scenes/industrial_power_complex.blend',
    hdriUrl: '/assets/hdr/peppermint_powerplant_1k.hdr',
    spawn: { x: 0, z: 2.4, yaw: 0 },
    bounds: { minX: -2.6, maxX: 2.6, minZ: -5.4, maxZ: 5.0 },
    // Keep camera strictly inside z <= 5.5 so it never clips into the south elevated catwalk (z = 6.05)
    camBounds: { minX: -2.7, maxX: 2.7, minZ: -5.4, maxZ: 5.5 },
    camMaxY: 4.1,
    defaultCamDistance: 3.4,
    defaultCamPitch: 0.12,
    shoulderOffset: 0.24,
    centerCollider: null,
    // Matches Blender Pwr_CenterWalkway (width 4.4m, top y = +0.04m)
    getFloorHeight: (x) => {
      const ax = Math.abs(x);
      if (ax <= 2.22) return 0.04;
      if (ax < 2.38) return 0.04 * (1 - (ax - 2.22) / 0.16);
      return 0;
    },
    stationCoords: [
      { x: -1.9, z: 0.4 },   // P0
      { x: 1.9, z: 0.4 },    // P1
      { x: -1.9, z: -2.6 },  // P2
      { x: 1.9, z: -2.6 },   // P3
      { x: 0, z: -4.6 },     // P4
    ],
    briefingCoords: { x: -1.8, z: 3.7 },
    resourceCoords: { x: 1.8, z: 3.7 },
    securityCoords: { x: 0, z: -1.1 },
    portals: [
      { id: 'portal-pwr-ops', label: 'OPS CENTRE', targetEnv: 'ops', x: 0, z: 4.8, rotY: Math.PI, color: '#38bdf8' },
      { id: 'portal-pwr-core', label: 'NEURAL CORE', targetEnv: 'core', x: 0, z: -5.2, rotY: 0, color: '#a855f7' },
    ],
    lighting: {
      bgColor: '#13161e',
      fogColor: '#1a1f29',
      fogNear: 16,
      fogFar: 38,
      ambientColor: '#ffe7c4',
      ambientIntensity: 0.44,
      hemiSky: '#fcd98b',
      hemiGround: '#202634',
      hemiIntensity: 0.64,
      keyColor: '#ffebd1',
      keyIntensity: 1.32,
      keyPosition: [6.0, 11.5, 7.5],
      rimColor: '#7fb6e6',
      rimPosition: [-7.5, 8.0, -7.0],
      accentColor: '#f59e0b',
      accentIntensity: 2.6,
      secondaryAccentColor: '#38bdf8',
      secondaryAccentIntensity: 1.05,
      hdriIntensity: 0.62,
      exposure: 1.0,
    },
    defaultMissions: [4],
  },
  core: {
    id: 'core',
    name: 'Neural Core Chamber',
    shortName: 'NEURAL CORE',
    subtitle: 'Quantum Computation Sanctuary',
    glbUrl: '/assets/environment/neural-core/neural_core_chamber.glb',
    blendSource: 'blender/scenes/neural_core_chamber.blend',
    hdriUrl: '/assets/hdr/machine_shop_02_1k.hdr',
    spawn: { x: 0, z: 4.7, yaw: 0 },
    bounds: { minX: -7.6, maxX: 7.6, minZ: -7.6, maxZ: 7.4 },
    // Keep camera strictly inside conduit pillar ring (r = 7.8)
    camBounds: { minX: -7.5, maxX: 7.5, minZ: -7.5, maxZ: 7.5 },
    camMaxY: 4.8,
    defaultCamDistance: 3.2,
    defaultCamPitch: 0.12,
    shoulderOffset: 0.28,
    centerCollider: { x: 0, z: 0, radius: 3.1 },
    // Solid OBB colliders for all 4 floating vertical holographic monoliths (Core_MonolithFrame_0..3 at r = 5.9m)
    propColliders: [45, 135, 225, 315].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const bx = Math.cos(rad) * 5.9;
      const by = Math.sin(rad) * 5.9;
      return {
        x: bx,
        z: -by,
        hx: 0.82,
        hz: 0.22,
        rotZ: rad - Math.PI * 0.5,
      };
    }),
    // Matches Blender Core_Floor_Tier2 (radius 7.4m, top y = +0.14m) with smooth edge step-up
    getFloorHeight: (x, z) => {
      const r = Math.hypot(x, z);
      if (r <= 7.42) return 0.14;
      if (r < 7.66) return 0.14 * (1 - (r - 7.42) / 0.24);
      return 0;
    },
    stationCoords: [
      { x: -5.8, z: -2.2 }, // P0
      { x: 5.8, z: -2.2 },  // P1
      { x: -5.6, z: 3.6 },  // P2
      { x: 5.6, z: 3.6 },   // P3
      { x: 0, z: -6.2 },    // P4
    ],
    briefingCoords: { x: 2.8, z: 4.6 },
    resourceCoords: { x: -2.8, z: 4.6 },
    securityCoords: { x: 0, z: -4.1 },
    portals: [
      { id: 'portal-core-ops', label: 'OPS CENTRE', targetEnv: 'ops', x: 0, z: 7.1, rotY: Math.PI, color: '#38bdf8' },
      { id: 'portal-core-cathedral', label: 'SERVER CATHEDRAL', targetEnv: 'cathedral', x: -7.2, z: 0, rotY: Math.PI / 2, color: '#22d3ee' },
    ],
    lighting: {
      bgColor: '#091124',
      fogColor: '#0e1934',
      fogNear: 18,
      fogFar: 44,
      ambientColor: '#c8ddff',
      ambientIntensity: 0.40,
      hemiSky: '#a78bfa',
      hemiGround: '#14203a',
      hemiIntensity: 0.68,
      keyColor: '#e6f4ff',
      keyIntensity: 1.22,
      keyPosition: [5.5, 13.5, 8.0],
      rimColor: '#c084fc',
      rimPosition: [-8.0, 9.0, -8.0],
      accentColor: '#22d3ee',
      accentIntensity: 3.1,
      secondaryAccentColor: '#a855f7',
      secondaryAccentIntensity: 1.5,
      hdriIntensity: 0.58,
      exposure: 0.98,
    },
    defaultMissions: [5],
  },
};

export const ENVIRONMENT_LIST: EnvironmentConfig[] = [
  ENVIRONMENTS.ops,
  ENVIRONMENTS.cathedral,
  ENVIRONMENTS.power,
  ENVIRONMENTS.core,
];

export function getEnvironmentForMission(missionId: number): EnvironmentId {
  if (missionId === 3) return 'cathedral';
  if (missionId === 4) return 'power';
  if (missionId === 5) return 'core';
  return 'ops';
}
