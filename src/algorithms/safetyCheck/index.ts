import {
  SystemState,
  Vector,
  ResourceComparison,
  addVectors,
  cloneVector,
  compareVectorsLE,
} from '../bankersAlgorithm';

export interface SafetyEvaluationStep {
  stepNumber: number;
  iteration: number;
  processIndex: number;
  processLabel: string;
  need: Vector;
  workBefore: Vector;
  allocation: Vector;
  workAfter: Vector | null;
  finishBefore: boolean[];
  finishAfter: boolean[];
  comparisons: ResourceComparison[];
  eligible: boolean;
  action: 'SKIPPED_FINISHED' | 'REJECTED_NEED_GT_WORK' | 'EXECUTED';
  explanation: string;
  sequenceSoFar: number[];
  sequenceLabelsSoFar: string[];
}

export interface SafetyCheckResult {
  isSafe: boolean;
  safeSequence: number[];
  safeSequenceLabels: string[];
  initialWork: Vector;
  finalWork: Vector;
  finish: boolean[];
  unfinishedProcesses: number[];
  unfinishedLabels: string[];
  steps: SafetyEvaluationStep[];
  iterations: number;
  summary: string;
  academicNote: string;
}

export interface ManualStepResult {
  eligible: boolean;
  alreadyFinished: boolean;
  processIndex: number;
  processLabel: string;
  need: Vector;
  workBefore: Vector;
  workAfter: Vector;
  allocation: Vector;
  finishAfter: boolean[];
  comparisons: ResourceComparison[];
  failingDetails: string[];
  explanation: string;
}

export function runSafetyCheck(state: SystemState): SafetyCheckResult {
  const n = state.allocation.length;
  const work: Vector = cloneVector(state.available);
  const finish: boolean[] = new Array<boolean>(n).fill(false);
  const safeSequence: number[] = [];
  const safeSequenceLabels: string[] = [];
  const steps: SafetyEvaluationStep[] = [];

  let stepNumber = 1;
  let iteration = 0;
  let madeProgress = true;

  while (safeSequence.length < n && madeProgress) {
    iteration += 1;
    madeProgress = false;

    for (let i = 0; i < n; i++) {
      const label = state.processLabels[i] ?? `P${i}`;

      if (finish[i]) {
        continue;
      }

      const workBefore = cloneVector(work);
      const finishBefore = [...finish];
      const needRow = state.need[i];
      const allocRow = state.allocation[i];

      const { passed, comparisons, failingDetails } = compareVectorsLE(
        needRow,
        workBefore,
        state.resourceLabels,
        'Need',
        'Work',
      );

      if (passed) {
        const workAfter = addVectors(workBefore, allocRow);
        for (let j = 0; j < work.length; j++) {
          work[j] = workAfter[j];
        }
        finish[i] = true;
        safeSequence.push(i);
        safeSequenceLabels.push(label);
        madeProgress = true;

        steps.push({
          stepNumber: stepNumber++,
          iteration,
          processIndex: i,
          processLabel: label,
          need: cloneVector(needRow),
          workBefore,
          allocation: cloneVector(allocRow),
          workAfter: cloneVector(workAfter),
          finishBefore,
          finishAfter: [...finish],
          comparisons,
          eligible: true,
          action: 'EXECUTED',
          explanation: `${label} can execute: Need [${needRow.join(', ')}] <= Work [${workBefore.join(', ')}]. Released Allocation [${allocRow.join(', ')}] -> Work is now [${workAfter.join(', ')}].`,
          sequenceSoFar: [...safeSequence],
          sequenceLabelsSoFar: [...safeSequenceLabels],
        });
      } else {
        steps.push({
          stepNumber: stepNumber++,
          iteration,
          processIndex: i,
          processLabel: label,
          need: cloneVector(needRow),
          workBefore,
          allocation: cloneVector(allocRow),
          workAfter: null,
          finishBefore,
          finishAfter: [...finish],
          comparisons,
          eligible: false,
          action: 'REJECTED_NEED_GT_WORK',
          explanation: `${label} cannot execute: ${failingDetails.join('; ')}. Waiting for resources to be released.`,
          sequenceSoFar: [...safeSequence],
          sequenceLabelsSoFar: [...safeSequenceLabels],
        });
      }
    }
  }

  const isSafe = finish.every(Boolean);
  const unfinishedProcesses = finish
    .map((done, i) => (done ? -1 : i))
    .filter((i) => i !== -1);
  const unfinishedLabels = unfinishedProcesses.map((i) => state.processLabels[i] ?? `P${i}`);

  const summary = isSafe
    ? `SAFE STATE verified. Valid safe sequence found: ${safeSequenceLabels.join(' -> ')}.`
    : `UNSAFE STATE detected. No remaining unfinished process (${unfinishedLabels.join(', ')}) satisfies Need <= Work [${work.join(', ')}].`;

  const academicNote = isSafe
    ? 'Every process can acquire its remaining Need, execute to completion, and release its Allocation back to Work without deadlock.'
    : 'Important distinction: an unsafe state does NOT guarantee deadlock has already occurred. It means the OS can no longer guarantee a deadlock-free execution order if all processes demand their maximum remaining resources. Banker’s Algorithm prevents entering this state (avoidance, not recovery).';

  return {
    isSafe,
    safeSequence,
    safeSequenceLabels,
    initialWork: cloneVector(state.available),
    finalWork: cloneVector(work),
    finish,
    unfinishedProcesses,
    unfinishedLabels,
    steps,
    iterations: iteration,
    summary,
    academicNote,
  };
}

export function getEligibleProcesses(
  state: SystemState,
  finish: boolean[],
  work: Vector,
): number[] {
  const eligible: number[] = [];
  for (let i = 0; i < state.allocation.length; i++) {
    if (finish[i]) continue;
    const { passed } = compareVectorsLE(state.need[i], work, state.resourceLabels);
    if (passed) eligible.push(i);
  }
  return eligible;
}

export function evaluateManualSafeStep(
  state: SystemState,
  finish: boolean[],
  work: Vector,
  processIndex: number,
): ManualStepResult {
  const label = state.processLabels[processIndex] ?? `P${processIndex}`;
  const needRow = cloneVector(state.need[processIndex]);
  const allocRow = cloneVector(state.allocation[processIndex]);
  const workBefore = cloneVector(work);

  if (finish[processIndex]) {
    return {
      eligible: false,
      alreadyFinished: true,
      processIndex,
      processLabel: label,
      need: needRow,
      workBefore,
      workAfter: cloneVector(work),
      allocation: allocRow,
      finishAfter: [...finish],
      comparisons: [],
      failingDetails: [`${label} has already finished.`],
      explanation: `${label} is already marked Finish = true and has released its allocated resources.`,
    };
  }

  const { passed, comparisons, failingDetails } = compareVectorsLE(
    needRow,
    workBefore,
    state.resourceLabels,
    'Need',
    'Work',
  );

  if (!passed) {
    return {
      eligible: false,
      alreadyFinished: false,
      processIndex,
      processLabel: label,
      need: needRow,
      workBefore,
      workAfter: cloneVector(work),
      allocation: allocRow,
      finishAfter: [...finish],
      comparisons,
      failingDetails,
      explanation: `${label} CANNOT execute right now because ${failingDetails.join(' and ')}.`,
    };
  }

  const workAfter = addVectors(workBefore, allocRow);
  const finishAfter = [...finish];
  finishAfter[processIndex] = true;

  return {
    eligible: true,
    alreadyFinished: false,
    processIndex,
    processLabel: label,
    need: needRow,
    workBefore,
    workAfter,
    allocation: allocRow,
    finishAfter,
    comparisons,
    failingDetails: [],
    explanation: `${label} EXECUTED! Need [${needRow.join(', ')}] <= Work [${workBefore.join(', ')}]. Released [${allocRow.join(', ')}] -> Work = [${workAfter.join(', ')}].`,
  };
}

export function findAllSafeSequences(
  state: SystemState,
  limit = 12,
): { count: number; truncated: boolean; sequences: number[][]; labeledSequences: string[][] } {
  const n = state.allocation.length;
  const sequences: number[][] = [];
  let truncated = false;

  const backtrack = (work: Vector, finish: boolean[], current: number[]) => {
    if (sequences.length >= limit) {
      truncated = true;
      return;
    }
    if (current.length === n) {
      sequences.push([...current]);
      return;
    }
    for (let i = 0; i < n; i++) {
      if (finish[i]) continue;
      const { passed } = compareVectorsLE(state.need[i], work, state.resourceLabels);
      if (passed) {
        finish[i] = true;
        current.push(i);
        backtrack(addVectors(work, state.allocation[i]), finish, current);
        current.pop();
        finish[i] = false;
      }
    }
  };

  backtrack(cloneVector(state.available), new Array<boolean>(n).fill(false), []);

  return {
    count: sequences.length,
    truncated,
    sequences,
    labeledSequences: sequences.map((seq) => seq.map((i) => state.processLabels[i] ?? `P${i}`)),
  };
}
