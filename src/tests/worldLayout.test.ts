import { describe, expect, it } from 'vitest';
import {
  clampToWalkableWorld,
  GENERATOR_COORDS,
  getServerCoords,
  getZoneNameAt,
  isPointWalkable,
  PLAYER_SPAWN,
  SECURITY_DOORS,
  WALKABLE_ZONES,
} from '../scenes/worldLayout';

describe('worldLayout (7-Zone Connected Facility)', () => {
  it('places player spawn, all 5 core servers, doors, and generator inside walkable zones', () => {
    expect(isPointWalkable(PLAYER_SPAWN.x, PLAYER_SPAWN.z)).toBe(true);
    expect(isPointWalkable(GENERATOR_COORDS.x, GENERATOR_COORDS.z)).toBe(true);

    for (let i = 0; i < 5; i++) {
      const c = getServerCoords(i, 5);
      expect(isPointWalkable(c.x, c.z)).toBe(true);
    }

    for (const door of SECURITY_DOORS) {
      expect(isPointWalkable(door.x, door.z)).toBe(true);
    }
  });

  it('prevents walking outside facility bounds and clamps cleanly', () => {
    expect(isPointWalkable(50, 50)).toBe(false);
    const clamped = clampToWalkableWorld(50, 50, PLAYER_SPAWN.x, PLAYER_SPAWN.z);
    expect(isPointWalkable(clamped.x, clamped.z)).toBe(true);
  });

  it('reports accurate human-readable names across key zones', () => {
    expect(WALKABLE_ZONES.length).toBeGreaterThanOrEqual(7);
    expect(getZoneNameAt(0, 0)).toBe('Central Control Room');
    expect(getZoneNameAt(0, -15.4)).toBe('Main Server Hall');
    expect(getZoneNameAt(-17, 0)).toBe('Maintenance Area');
    expect(getZoneNameAt(17, 0)).toBe('Network Operations Center');
    expect(getZoneNameAt(0, 19)).toBe('Outdoor Facility Courtyard');
  });
});
