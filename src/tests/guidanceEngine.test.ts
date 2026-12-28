import { describe, expect, it } from 'vitest';
import { createSystemState } from '../algorithms/bankersAlgorithm';
import { CAMPAIGN_MISSIONS } from '../data/missions';
import { ENVIRONMENTS } from '../scenes/environmentRegistry';
import {
  computeMissionGuidance,
  createStuckTracker,
  evaluateStuckAssistance,
} from '../game/guidanceEngine';

describe('Intelligent Mission Guidance Engine', () => {
  it('guides Chapter 1 through uninspected stations without repeating completed bays', () => {
    const mission = CAMPAIGN_MISSIONS[0];
    const state = createSystemState(mission.allocation, mission.max, mission.available);
    const g0 = computeMissionGuidance({
      mission,
      env: ENVIRONMENTS.ops,
      systemState: state,
      workVector: state.available,
      finishFlags: [false, false, false, false, false],
      inspectedProcessIndices: [],
      currentRequestIndex: 0,
      playerX: 0,
      playerZ: 6.4,
      playerYaw: 0,
      helpLevel: 'DISCOVERY',
      isMobile: false,
    });
    expect(g0.target?.processIndex).toBe(0);
    expect(g0.actionInstruction).toContain('W / A / S / D');

    const g1 = computeMissionGuidance({
      mission,
      env: ENVIRONMENTS.ops,
      systemState: state,
      workVector: state.available,
      finishFlags: [false, false, false, false, false],
      inspectedProcessIndices: [0, 1],
      currentRequestIndex: 0,
      playerX: 0,
      playerZ: 6.4,
      playerYaw: 0,
      helpLevel: 'DISCOVERY',
      isMobile: false,
    });
    expect(g1.target?.processIndex).toBe(2);
    expect(g1.hints.stepByStep).toContain('Need = Max − Allocation');
  });

  it('never tells mobile users to press [E]', () => {
    const mission = CAMPAIGN_MISSIONS[0];
    const state = createSystemState(mission.allocation, mission.max, mission.available);
    const p0 = ENVIRONMENTS.ops.stationCoords[0];
    const g = computeMissionGuidance({
      mission,
      env: ENVIRONMENTS.ops,
      systemState: state,
      workVector: state.available,
      finishFlags: [false, false, false, false, false],
      inspectedProcessIndices: [],
      currentRequestIndex: 0,
      playerX: p0.x,
      playerZ: p0.z + 1.0,
      playerYaw: 0,
      helpLevel: 'DISCOVERY',
      isMobile: true,
    });
    expect(g.actionInstruction).toContain('Tap INTERACT');
    expect(g.actionInstruction).not.toContain('[E]');
    expect(g.atlasTip).not.toContain('[e]');
  });

  it('dynamically guides Chapter 3 & 5 to a mathematically eligible process (Need <= Work)', () => {
    const ch5 = CAMPAIGN_MISSIONS[4];
    const state = createSystemState(ch5.allocation, ch5.max, ch5.available);
    const g = computeMissionGuidance({
      mission: ch5,
      env: ENVIRONMENTS.core,
      systemState: state,
      workVector: state.available, // [1, 1, 2]
      finishFlags: [false, false, false, false, false],
      inspectedProcessIndices: [],
      currentRequestIndex: 0,
      playerX: 0,
      playerZ: 4.7,
      playerYaw: 0,
      helpLevel: 'GUIDED',
      isMobile: false,
    });
    expect(g.target?.processIndex).toBeDefined();
    const idx = g.target!.processIndex!;
    const eligible = state.need[idx].every((val, j) => val <= state.available[j]);
    expect(eligible).toBe(true);
  });

  it('builds real worked Need/Available proof hints for Chapter 2 requests', () => {
    const ch2 = CAMPAIGN_MISSIONS[1];
    const state = createSystemState(ch2.allocation, ch2.max, ch2.available);
    const g = computeMissionGuidance({
      mission: ch2,
      env: ENVIRONMENTS.ops,
      systemState: state,
      workVector: state.available,
      finishFlags: [false, false, false, false, false],
      inspectedProcessIndices: [],
      currentRequestIndex: 1, // P3 requests [1,0,0] exceeding Need [0,1,1]
      playerX: 0,
      playerZ: 6.4,
      playerYaw: 0,
      helpLevel: 'GUIDED',
      isMobile: false,
    });
    expect(g.target?.processIndex).toBe(3);
    expect(g.hints.stepByStep).toContain('FAIL');
  });

  it('cooldown-gates stuck alerts so players are never spammed', () => {
    const mission = CAMPAIGN_MISSIONS[0];
    const state = createSystemState(mission.allocation, mission.max, mission.available);
    const p0 = ENVIRONMENTS.ops.stationCoords[0];
    const g = computeMissionGuidance({
      mission,
      env: ENVIRONMENTS.ops,
      systemState: state,
      workVector: state.available,
      finishFlags: [false, false, false, false, false],
      inspectedProcessIndices: [],
      currentRequestIndex: 0,
      playerX: p0.x,
      playerZ: p0.z + 1.0,
      playerYaw: 0,
      helpLevel: 'DISCOVERY',
      isMobile: false,
    });
    const tracker = createStuckTracker(0, p0.x, p0.z + 1.0);
    const first = evaluateStuckAssistance({
      tracker,
      nowMs: 10000,
      playerX: p0.x,
      playerZ: p0.z + 1.0,
      completedCount: 0,
      mistakeCount: 0,
      guidance: g,
      isMobile: false,
    });
    expect(first?.key).toBe('near');

    const immediateSecond = evaluateStuckAssistance({
      tracker,
      nowMs: 12000,
      playerX: p0.x,
      playerZ: p0.z + 1.0,
      completedCount: 0,
      mistakeCount: 0,
      guidance: g,
      isMobile: false,
    });
    expect(immediateSecond).toBeNull();
  });
});
