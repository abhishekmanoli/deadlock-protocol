import {
  SystemState,
  Vector,
  ResourceComparison,
  addVectors,
  cloneMatrix,
  cloneVector,
  compareVectorsLE,
  createSystemState,
  subtractVectors,
} from '../bankersAlgorithm';
import { runSafetyCheck, SafetyCheckResult } from '../safetyCheck';

export type RequestOutcome =
  | 'GRANTED'
  | 'DENIED_INVALID'
  | 'DENIED_EXCEEDS_NEED'
  | 'DENIED_EXCEEDS_AVAILABLE'
  | 'DENIED_UNSAFE_ROLLBACK';

export interface ResourceRequestEvaluation {
  processIndex: number;
  processLabel: string;
  request: Vector;
  granted: boolean;
  outcome: RequestOutcome;
  rolledBack: boolean;
  needCheckPassed: boolean;
  needComparisons: ResourceComparison[];
  availableCheckPassed: boolean;
  availableComparisons: ResourceComparison[];
  previousState: SystemState;
  tentativeState: SystemState | null;
  resultingState: SystemState;
  safetyResult: SafetyCheckResult | null;
  reason: string;
  detailedSteps: string[];
  academicNote: string;
}

export function evaluateResourceRequest(
  state: SystemState,
  processIndex: number,
  request: Vector,
): ResourceRequestEvaluation {
  const n = state.allocation.length;
  const m = state.available.length;
  const detailedSteps: string[] = [];

  if (processIndex < 0 || processIndex >= n) {
    return {
      processIndex,
      processLabel: `P${processIndex}`,
      request: cloneVector(request),
      granted: false,
      outcome: 'DENIED_INVALID',
      rolledBack: false,
      needCheckPassed: false,
      needComparisons: [],
      availableCheckPassed: false,
      availableComparisons: [],
      previousState: state,
      tentativeState: null,
      resultingState: state,
      safetyResult: null,
      reason: `Invalid process index ${processIndex}. Must be between 0 and ${n - 1}.`,
      detailedSteps: [`Validation failed: process index ${processIndex} is out of range.`],
      academicNote: 'Every request must originate from a valid active process Pi.',
    };
  }

  const label = state.processLabels[processIndex] ?? `P${processIndex}`;

  if (request.length !== m || request.some((v) => !Number.isInteger(v) || v < 0)) {
    return {
      processIndex,
      processLabel: label,
      request: cloneVector(request),
      granted: false,
      outcome: 'DENIED_INVALID',
      rolledBack: false,
      needCheckPassed: false,
      needComparisons: [],
      availableCheckPassed: false,
      availableComparisons: [],
      previousState: state,
      tentativeState: null,
      resultingState: state,
      safetyResult: null,
      reason: `Request vector must contain ${m} non-negative integers.`,
      detailedSteps: [`Validation failed: Request [${request.join(', ')}] contains invalid values.`],
      academicNote: 'A resource request vector Request[i] must have non-negative integer units for each resource type.',
    };
  }

  const processNeed = state.need[processIndex];
  const currentAvailable = state.available;

  // Step 1: Request[i] <= Need[i]
  const needCheck = compareVectorsLE(
    request,
    processNeed,
    state.resourceLabels,
    'Request',
    'Need',
  );
  detailedSteps.push(
    needCheck.passed
      ? `Step 1 PASS — Request [${request.join(', ')}] <= Need[${label}] [${processNeed.join(', ')}].`
      : `Step 1 FAIL — Request exceeds Need[${label}]: ${needCheck.failingDetails.join('; ')}.`,
  );

  if (!needCheck.passed) {
    return {
      processIndex,
      processLabel: label,
      request: cloneVector(request),
      granted: false,
      outcome: 'DENIED_EXCEEDS_NEED',
      rolledBack: false,
      needCheckPassed: false,
      needComparisons: needCheck.comparisons,
      availableCheckPassed: false,
      availableComparisons: [],
      previousState: state,
      tentativeState: null,
      resultingState: state,
      safetyResult: null,
      reason: `ERROR: ${label} has exceeded its declared maximum claim. ${needCheck.failingDetails.join('; ')}.`,
      detailedSteps,
      academicNote:
        'Under Banker’s Algorithm, if Request[i] > Need[i], the OS raises an error condition because the process exceeded the maximum resources it declared upfront.',
    };
  }

  // Step 2: Request[i] <= Available
  const availCheck = compareVectorsLE(
    request,
    currentAvailable,
    state.resourceLabels,
    'Request',
    'Available',
  );
  detailedSteps.push(
    availCheck.passed
      ? `Step 2 PASS — Request [${request.join(', ')}] <= Available [${currentAvailable.join(', ')}].`
      : `Step 2 WAIT — Insufficient Available resources: ${availCheck.failingDetails.join('; ')}.`,
  );

  if (!availCheck.passed) {
    return {
      processIndex,
      processLabel: label,
      request: cloneVector(request),
      granted: false,
      outcome: 'DENIED_EXCEEDS_AVAILABLE',
      rolledBack: false,
      needCheckPassed: true,
      needComparisons: needCheck.comparisons,
      availableCheckPassed: false,
      availableComparisons: availCheck.comparisons,
      previousState: state,
      tentativeState: null,
      resultingState: state,
      safetyResult: null,
      reason: `${label} must WAIT: requested resources are not currently available (${availCheck.failingDetails.join('; ')}).`,
      detailedSteps,
      academicNote:
        'When Request[i] <= Need[i] but Request[i] > Available, the request is not an error — the process simply waits until other processes release enough resources.',
    };
  }

  // Step 3: Tentatively allocate resources
  const tentativeAlloc = cloneMatrix(state.allocation);
  tentativeAlloc[processIndex] = addVectors(tentativeAlloc[processIndex], request);
  const tentativeAvail = subtractVectors(state.available, request);

  const tentativeState = createSystemState(
    tentativeAlloc,
    state.max,
    tentativeAvail,
    state.processLabels,
    state.resourceLabels,
  );

  detailedSteps.push(
    `Step 3 TENTATIVE ALLOCATION — Available: [${state.available.join(', ')}] -> [${tentativeAvail.join(', ')}]; Allocation[${label}]: [${state.allocation[processIndex].join(', ')}] -> [${tentativeAlloc[processIndex].join(', ')}]; Need[${label}]: [${state.need[processIndex].join(', ')}] -> [${tentativeState.need[processIndex].join(', ')}].`,
  );

  // Step 4: Run Safety Algorithm on tentative state
  const safetyResult = runSafetyCheck(tentativeState);

  if (safetyResult.isSafe) {
    detailedSteps.push(
      `Step 4 SAFETY CHECK PASS — Tentative state is SAFE. Sequence: ${safetyResult.safeSequenceLabels.join(' -> ')}.`,
    );
    detailedSteps.push(`Step 5 COMMIT — Request GRANTED to ${label}.`);

    return {
      processIndex,
      processLabel: label,
      request: cloneVector(request),
      granted: true,
      outcome: 'GRANTED',
      rolledBack: false,
      needCheckPassed: true,
      needComparisons: needCheck.comparisons,
      availableCheckPassed: true,
      availableComparisons: availCheck.comparisons,
      previousState: state,
      tentativeState,
      resultingState: tentativeState,
      safetyResult,
      reason: `SAFE TO GRANT: Allocating [${request.join(', ')}] to ${label} keeps the system in a SAFE state (${safetyResult.safeSequenceLabels.join(' -> ')}).`,
      detailedSteps,
      academicNote:
        'Because the tentative state has at least one valid safe sequence, the OS commits the allocation permanently.',
    };
  }

  // Unsafe -> Roll back!
  detailedSteps.push(
    `Step 4 SAFETY CHECK FAIL — Tentative state is UNSAFE! Unfinished: ${safetyResult.unfinishedLabels.join(', ')} with final Work [${safetyResult.finalWork.join(', ')}].`,
  );
  detailedSteps.push(
    `Step 5 ROLLBACK — Reverted Allocation[${label}], Need[${label}], and Available back to previous safe snapshot. ${label} must WAIT.`,
  );

  return {
    processIndex,
    processLabel: label,
    request: cloneVector(request),
    granted: false,
    outcome: 'DENIED_UNSAFE_ROLLBACK',
    rolledBack: true,
    needCheckPassed: true,
    needComparisons: needCheck.comparisons,
    availableCheckPassed: true,
    availableComparisons: availCheck.comparisons,
    previousState: state,
    tentativeState,
    resultingState: state,
    safetyResult,
    reason: `UNSAFE — ROLLED BACK: Request passed Need and Available checks, but granting it would leave ${safetyResult.unfinishedLabels.join(', ')} unable to finish (Work [${safetyResult.finalWork.join(', ')}]).`,
    detailedSteps,
    academicNote:
      'Banker’s Algorithm avoids deadlock by rolling back any tentative allocation that leads to an UNSAFE state. Remember: an unsafe state is not necessarily already deadlocked, but deadlock can no longer be prevented if all processes claim their Max.',
  };
}
