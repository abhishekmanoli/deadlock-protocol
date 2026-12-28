export type TerminalKind =
  | 'SERVER'
  | 'BRIEFING'
  | 'RESOURCE_MONITOR'
  | 'SECURITY_CONSOLE'
  | 'DOOR'
  | 'GENERATOR';

export interface InteractableTarget {
  id: string;
  kind: TerminalKind;
  processIndex?: number;
  doorId?: string;
  label: string;
  promptText: string;
  subLabel: string;
  color: string;
  x: number;
  z: number;
  colliderRadius: number;
  interactRadius: number;
}

export interface WalkableZone {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SecurityDoorDef {
  id: string;
  label: string;
  x: number;
  z: number;
  width: number;
  axis: 'X' | 'Z'; // Door panel slides along X (blocks Z travel) or Z
  unlockMissionHint: string;
  defaultUnlocked: boolean;
}

export const FACILITY_BOUNDARY_RADIUS = 23.0;
export const CENTRAL_TABLE_COLLIDER = { x: 0, z: 0, radius: 3.15 };
export const PLAYER_SPAWN = { x: 0, z: 10.8, yaw: 0 }; // Central Control Room facing Mission Terminal & AI Core
export const PLAYER_RADIUS = 0.58;
export const PLAYER_EYE_HEIGHT = 1.72;

// Connected 7-Zone Walkable Floor Bounds (prevents falling through floors & guarantees continuous corridors)
export const WALKABLE_ZONES: WalkableZone[] = [
  { id: 'control-room', name: 'Central Control Room', minX: -12.6, maxX: 12.6, minZ: -11.4, maxZ: 12.2 },
  { id: 'corridor-north', name: 'North Corridor', minX: -3.1, maxX: 3.1, minZ: -13.6, maxZ: -10.5 },
  { id: 'server-hall', name: 'Main Server Hall', minX: -5.2, maxX: 5.2, minZ: -18.2, maxZ: -12.8 },
  { id: 'corridor-west', name: 'West Corridor', minX: -14.0, maxX: -11.5, minZ: -2.8, maxZ: 3.0 },
  { id: 'maintenance', name: 'Maintenance Area', minX: -20.2, maxX: -13.2, minZ: -5.2, maxZ: 5.4 },
  { id: 'corridor-east', name: 'East Corridor', minX: 11.5, maxX: 14.0, minZ: -2.8, maxZ: 3.0 },
  { id: 'network-ops', name: 'Network Operations Center', minX: 13.2, maxX: 20.2, minZ: -5.2, maxZ: 5.4 },
  { id: 'checkpoint', name: 'Security Checkpoint', minX: -5.4, maxX: 5.4, minZ: 11.4, maxZ: 16.5 },
  { id: 'outdoor', name: 'Outdoor Facility Courtyard', minX: -9.5, maxX: 9.5, minZ: 15.8, maxZ: 22.8 },
];

export const SECURITY_DOORS: SecurityDoorDef[] = [
  {
    id: 'checkpoint-door',
    label: 'CHECKPOINT GATE',
    x: 0,
    z: 12.3,
    width: 3.8,
    axis: 'X',
    unlockMissionHint: 'Press [E] to toggle Security Checkpoint Gate',
    defaultUnlocked: true,
  },
  {
    id: 'server-hall-door',
    label: 'SERVER HALL SECURITY DOOR',
    x: 0,
    z: -11.6,
    width: 3.8,
    axis: 'X',
    unlockMissionHint: 'Press [E] to unlock Main Server Hall Door',
    defaultUnlocked: true,
  },
];

// 5 core server stations spread across the connected complex + Free Play extra slots
export const SERVER_BAY_COORDS: { x: number; z: number }[] = [
  { x: -7.4, z: -4.4 },  // P0: Authentication Server (Control Room NW)
  { x: 7.4, z: -4.4 },   // P1: Database Server (Control Room NE)
  { x: -16.8, z: -2.0 }, // P2: Firewall Server (Maintenance Area)
  { x: 16.8, z: -2.0 },  // P3: Network Monitoring Server (Network Ops Center)
  { x: 0, z: -15.4 },    // P4: Backup & Recovery Server (Main Server Hall — inside server_room_v2.glb bay!)
  // Extra slots for Free Play (P5–P7)
  { x: -7.4, z: 3.8 },
  { x: 7.4, z: 3.8 },
  { x: 0, z: -8.2 },
];

export function getServerCoords(index: number, totalCount: number): { x: number; z: number } {
  if (SERVER_BAY_COORDS[index]) {
    return SERVER_BAY_COORDS[index];
  }
  const angle = (index / Math.max(1, totalCount)) * Math.PI * 2 - Math.PI / 2;
  return {
    x: Math.cos(angle) * 8.8,
    z: Math.sin(angle) * 8.8,
  };
}

export const GENERATOR_COORDS = { x: -17.2, z: 2.8 };

export const UTILITY_TERMINALS: InteractableTarget[] = [
  {
    id: 'briefing-terminal',
    kind: 'BRIEFING',
    label: 'MISSION BRIEFING TERMINAL',
    promptText: 'OPEN MISSION BRIEFING TERMINAL',
    subLabel: 'Campaign Operations & Training Lab',
    color: '#38bdf8',
    x: 0,
    z: 7.4,
    colliderRadius: 1.05,
    interactRadius: 3.8,
  },
  {
    id: 'resource-monitor',
    kind: 'RESOURCE_MONITOR',
    label: 'RESOURCE & BANKER TERMINAL',
    promptText: 'OPEN BANKER 3D VISUALIZER & SANDBOX',
    subLabel: 'Live Graph · Custom Matrices · Free Play',
    color: '#10b981',
    x: -6.8,
    z: 8.6,
    colliderRadius: 1.1,
    interactRadius: 3.9,
  },
  {
    id: 'security-console',
    kind: 'SECURITY_CONSOLE',
    label: 'SECURITY CONTROL CONSOLE',
    promptText: 'OPEN ACADEMIC SECURITY CONSOLE',
    subLabel: 'Full Matrices · Safety Trace · Log',
    color: '#a855f7',
    x: 6.8,
    z: 8.6,
    colliderRadius: 1.1,
    interactRadius: 3.9,
  },
  {
    id: 'aux-generator',
    kind: 'GENERATOR',
    label: 'AUXILIARY POWER GENERATOR',
    promptText: 'RESTORE AUXILIARY POWER',
    subLabel: 'Maintenance Bay Backup Feed',
    color: '#fbbf24',
    x: GENERATOR_COORDS.x,
    z: GENERATOR_COORDS.z,
    colliderRadius: 1.25,
    interactRadius: 3.9,
  },
];

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export function buildFacilityColliders(processCount: number): CircleCollider[] {
  const colliders: CircleCollider[] = [CENTRAL_TABLE_COLLIDER];
  for (let i = 0; i < processCount; i++) {
    const pos = getServerCoords(i, processCount);
    colliders.push({ x: pos.x, z: pos.z, radius: 1.65 });
  }
  for (const t of UTILITY_TERMINALS) {
    colliders.push({ x: t.x, z: t.z, radius: t.colliderRadius });
  }
  return colliders;
}

export function getZoneNameAt(x: number, z: number): string {
  for (const zone of WALKABLE_ZONES) {
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      return zone.name;
    }
  }
  return 'Facility Perimeter';
}

export function isPointWalkable(x: number, z: number, margin = 0): boolean {
  for (const zone of WALKABLE_ZONES) {
    if (
      x >= zone.minX + margin &&
      x <= zone.maxX - margin &&
      z >= zone.minZ + margin &&
      z <= zone.maxZ - margin
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves a desired (x, z) into the nearest walkable point inside the connected 7-zone complex.
 * Keeps Alex strictly inside floor corridors/rooms and prevents falling off world edges.
 */
export function clampToWalkableWorld(
  x: number,
  z: number,
  prevX: number,
  prevZ: number,
  radius = PLAYER_RADIUS,
): { x: number; z: number } {
  if (isPointWalkable(x, z, radius)) return { x, z };
  // Allow axis sliding cleanly along corridor walls
  if (isPointWalkable(x, prevZ, radius)) return { x, z: prevZ };
  if (isPointWalkable(prevX, z, radius)) return { x: prevX, z };
  if (isPointWalkable(prevX, prevZ, radius)) return { x: prevX, z: prevZ };
  return { x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z };
}
