import { describe, expect, it } from 'vitest';
import {
  computeNeedMatrix,
  createSystemState,
  generateRandomScenario,
  validateSystemInputs,
  verifyResourceConservation,
} from '../algorithms/bankersAlgorithm';
import {
  evaluateManualSafeStep,
  findAllSafeSequences,
  runSafetyCheck,
} from '../algorithms/safetyCheck';
import { evaluateResourceRequest } from '../algorithms/resourceRequest';

import { CAMPAIGN_MISSIONS } from '../data/missions';
import { buildStateFromScenario, SAMPLE_SCENARIOS } from '../data/sampleScenarios';

const defaultAlloc = [
  [0, 1, 0],
  [2, 0, 0],
  [3, 0, 2],
  [2, 1, 1],
  [0, 0, 2],
];

const defaultMax = [
  [7, 5, 3],
  [3, 2, 2],
  [9, 0, 2],
  [2, 2, 2],
  [4, 3, 3],
];

const defaultAvail = [3, 3, 2];

describe("Banker's Algorithm Engine", () => {
  it('1. computes Need matrix, resource conservation, and safe sequence for default 5x3 scenario', () => {
    const state = createSystemState(defaultAlloc, defaultMax, defaultAvail);

    expect(state.need).toEqual([
      [7, 4, 3],
      [1, 2, 2],
      [6, 0, 0],
      [0, 1, 1],
      [4, 3, 1],
    ]);
    expect(state.total).toEqual([10, 5, 7]);
    expect(verifyResourceConservation(state)).toBe(true);

    const safety = runSafetyCheck(state);
    expect(safety.isSafe).toBe(true);
    expect(safety.safeSequenceLabels).toEqual(['P1', 'P3', 'P4', 'P0', 'P2']);
    expect(safety.finalWork).toEqual([10, 5, 7]);
    expect(safety.finish.every(Boolean)).toBe(true);
  });

  it('2. detects an unsafe state scenario correctly', () => {
    const state = createSystemState(
      [
        [2, 1, 0],
        [3, 0, 1],
        [1, 2, 1],
      ],
      [
        [5, 4, 3],
        [6, 3, 3],
        [4, 5, 3],
      ],
      [1, 1, 0],
    );

    const safety = runSafetyCheck(state);
    expect(safety.isSafe).toBe(false);
    expect(safety.unfinishedProcesses.length).toBeGreaterThan(0);
    expect(safety.academicNote.toLowerCase()).toContain('avoidance');
  });

  it('3. grants valid safe resource request (P1 requests [1, 0, 2])', () => {
    const state = createSystemState(defaultAlloc, defaultMax, defaultAvail);
    const result = evaluateResourceRequest(state, 1, [1, 0, 2]);

    expect(result.granted).toBe(true);
    expect(result.outcome).toBe('GRANTED');
    expect(result.rolledBack).toBe(false);
    expect(result.resultingState.available).toEqual([2, 3, 0]);
    expect(result.resultingState.allocation[1]).toEqual([3, 0, 2]);
    expect(result.resultingState.need[1]).toEqual([0, 2, 0]);
    expect(verifyResourceConservation(result.resultingState)).toBe(true);
    expect(result.safetyResult?.isSafe).toBe(true);
  });

  it('4. rejects resource request exceeding Need', () => {
    const state = createSystemState(defaultAlloc, defaultMax, defaultAvail);
    const result = evaluateResourceRequest(state, 3, [1, 0, 0]); // Need[P3] = [0, 1, 1]

    expect(result.granted).toBe(false);
    expect(result.outcome).toBe('DENIED_EXCEEDS_NEED');
    expect(result.needCheckPassed).toBe(false);
    expect(result.rolledBack).toBe(false);
    expect(result.resultingState).toEqual(state);
  });

  it('5. rejects resource request exceeding Available', () => {
    const state = createSystemState(defaultAlloc, defaultMax, defaultAvail);
    const result = evaluateResourceRequest(state, 0, [4, 0, 0]); // Need[P0]=[7,4,3], Avail=[3,3,2]

    expect(result.granted).toBe(false);
    expect(result.outcome).toBe('DENIED_EXCEEDS_AVAILABLE');
    expect(result.needCheckPassed).toBe(true);
    expect(result.availableCheckPassed).toBe(false);
    expect(result.rolledBack).toBe(false);
    expect(result.resultingState).toEqual(state);
  });

  it('6. rejects and rolls back request that passes Need & Available checks but produces an unsafe state (P0 requests [0, 2, 0] after P1 granted [1, 0, 2])', () => {
    const initial = createSystemState(defaultAlloc, defaultMax, defaultAvail);
    // From initial [3,3,2], P0 requesting [0,2,0] IS safe (P3 -> P1 -> P0 -> P2 -> P4)
    expect(evaluateResourceRequest(initial, 0, [0, 2, 0]).granted).toBe(true);

    // Classic Silberschatz sequence: first grant P1 [1,0,2] -> Available becomes [2,3,0]
    const afterP1 = evaluateResourceRequest(initial, 1, [1, 0, 2]);
    expect(afterP1.granted).toBe(true);

    // Now P0 requests [0,2,0] -> passes Need and Available, but tentative [2,1,0] is UNSAFE!
    const result = evaluateResourceRequest(afterP1.resultingState, 0, [0, 2, 0]);
    expect(result.granted).toBe(false);
    expect(result.outcome).toBe('DENIED_UNSAFE_ROLLBACK');
    expect(result.needCheckPassed).toBe(true);
    expect(result.availableCheckPassed).toBe(true);
    expect(result.rolledBack).toBe(true);
    expect(result.tentativeState?.available).toEqual([2, 1, 0]);
    expect(result.resultingState.available).toEqual([2, 3, 0]);
    expect(result.resultingState.allocation[0]).toEqual([0, 1, 0]);
    expect(result.safetyResult?.isSafe).toBe(false);
  });

  it('7. handles zero available resources accurately (safe when Need is [0,0,0])', () => {
    const safeZero = createSystemState(
      [
        [2, 2],
        [1, 1],
      ],
      [
        [2, 2],
        [3, 3],
      ],
      [0, 0],
    );
    const res = runSafetyCheck(safeZero);
    expect(res.isSafe).toBe(true);
    expect(res.safeSequenceLabels).toEqual(['P0', 'P1']);
    expect(res.finalWork).toEqual([3, 3]);

    const unsafeZero = createSystemState(
      [
        [1, 0],
        [0, 1],
      ],
      [
        [2, 1],
        [1, 2],
      ],
      [0, 0],
    );
    expect(runSafetyCheck(unsafeZero).isSafe).toBe(false);
  });

  it('8. handles different process counts and resource counts (e.g., 4x4)', () => {
    const state = createSystemState(
      [
        [0, 0, 1, 2],
        [1, 0, 0, 0],
        [1, 3, 5, 4],
        [0, 6, 3, 2],
      ],
      [
        [0, 0, 1, 2],
        [1, 7, 5, 0],
        [2, 3, 5, 6],
        [0, 6, 5, 2],
      ],
      [1, 5, 2, 0],
    );
    const safety = runSafetyCheck(state);
    expect(safety.isSafe).toBe(true);
    expect(verifyResourceConservation(state)).toBe(true);
    expect(safety.safeSequence.length).toBe(4);
  });

  it('9. finds multiple valid safe sequences and validates manual step execution', () => {
    const state = createSystemState(defaultAlloc, defaultMax, defaultAvail);
    const all = findAllSafeSequences(state, 20);
    expect(all.count).toBeGreaterThan(1);

    // P3 is also eligible first since Need[P3] = [0,1,1] <= [3,3,2]
    const stepP3 = evaluateManualSafeStep(state, [false, false, false, false, false], [3, 3, 2], 3);
    expect(stepP3.eligible).toBe(true);
    expect(stepP3.workAfter).toEqual([5, 4, 3]);

    // P2 is NOT eligible first since Need[P2] = [6,0,0] > [3,3,2]
    const stepP2 = evaluateManualSafeStep(state, [false, false, false, false, false], [3, 3, 2], 2);
    expect(stepP2.eligible).toBe(false);
    expect(stepP2.failingDetails[0]).toContain('CPU');
  });

  it('10. rejects invalid inputs (negative values, Allocation > Max, mismatched dimensions)', () => {
    expect(validateSystemInputs([[3, 0]], [[2, 1]], [1, 1]).valid).toBe(false);
    expect(validateSystemInputs([[-1, 0]], [[2, 1]], [1, 1]).valid).toBe(false);
    expect(validateSystemInputs([[0, 1]], [[2, 2]], [1]).valid).toBe(false);
    expect(validateSystemInputs([[0, 1]], [[2, 2], [1, 1]], [1, 1]).valid).toBe(false);
    expect(() => createSystemState([[5, 0]], [[2, 1]], [0, 0])).toThrow();
    expect(computeNeedMatrix([[5, 4]], [[2, 1]])).toEqual([[3, 3]]);
  });

  it('11. generates deterministic valid random safe scenarios', () => {
    const scenario = generateRandomScenario(6, 4, true, 42);
    expect(scenario.allocation.length).toBe(6);
    expect(scenario.available.length).toBe(4);
    expect(verifyResourceConservation(scenario)).toBe(true);
    expect(runSafetyCheck(scenario).isSafe).toBe(true);
  });

  it('12. validates all Sample Scenarios match their expectedSafe flags', () => {
    for (const sc of SAMPLE_SCENARIOS) {
      const state = buildStateFromScenario(sc);
      expect(verifyResourceConservation(state)).toBe(true);
      expect(runSafetyCheck(state).isSafe).toBe(sc.expectedSafe);
    }
  });

  it('13. validates all Campaign Missions are mathematically sound and solvable', () => {
    for (const m of CAMPAIGN_MISSIONS) {
      const state = createSystemState(m.allocation, m.max, m.available);
      expect(verifyResourceConservation(state)).toBe(true);

      if (m.kind === 'SAFE_SEQUENCE_PUZZLE' || m.kind === 'FINAL_CHALLENGE') {
        expect(runSafetyCheck(state).isSafe).toBe(true);
      }

      if (m.kind === 'SAFETY_EVALUATION' && m.safetyCases) {
        const results = m.safetyCases.map((sc) =>
          runSafetyCheck(createSystemState(sc.allocation, sc.max, sc.available)).isSafe,
        );
        expect(results).toEqual([true, false, true]);
      }

      if (m.id === 2 && m.requests) {
        let cur = state;
        const outcomes = m.requests.map((r) => {
          const ev = evaluateResourceRequest(cur, r.processIndex, r.request);
          if (ev.granted) cur = ev.resultingState;
          return ev.outcome;
        });
        expect(outcomes).toEqual([
          'GRANTED',
          'DENIED_EXCEEDS_NEED',
          'DENIED_UNSAFE_ROLLBACK',
        ]);
      }
    }
  });
});
