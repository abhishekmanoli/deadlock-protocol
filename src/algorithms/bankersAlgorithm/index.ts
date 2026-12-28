export type Matrix = number[][];
export type Vector = number[];

export interface ProcessMeta {
  id: string;
  name: string;
  shortName: string;
  role: string;
  color: string;
  accentColor: string;
  description: string;
}

export interface ResourceMeta {
  id: string;
  name: string;
  shortName: string;
  unit: string;
  color: string;
}

export interface SystemState {
  allocation: Matrix;
  max: Matrix;
  available: Vector;
  need: Matrix;
  total: Vector;
  processLabels: string[];
  resourceLabels: string[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface ResourceComparison {
  resourceIndex: number;
  resourceLabel: string;
  leftValue: number;
  rightValue: number;
  operator: '<=';
  passed: boolean;
  reason?: string;
}

export const DEFAULT_PROCESS_METAS: ProcessMeta[] = [
  {
    id: 'P0',
    name: 'Authentication Server',
    shortName: 'AUTH',
    role: 'Identity & Zero-Trust Gate',
    color: '#3b82f6',
    accentColor: '#60a5fa',
    description: 'Verifies commander credentials, cryptographic keys, and session tokens across the grid.',
  },
  {
    id: 'P1',
    name: 'Database Server',
    shortName: 'DB-CORE',
    role: 'Encrypted Vault Cluster',
    color: '#06b6d4',
    accentColor: '#22d3ee',
    description: 'Stores threat signatures, incident telemetry, and active network topology.',
  },
  {
    id: 'P2',
    name: 'Firewall System',
    shortName: 'FW-SHIELD',
    role: 'Perimeter Packet Defence',
    color: '#ef4444',
    accentColor: '#f87171',
    description: 'Filters hostile intrusions, blocks DDoS floods, and isolates compromised conduits.',
  },
  {
    id: 'P3',
    name: 'Network Monitoring',
    shortName: 'NET-MON',
    role: 'Deep Packet Telemetry',
    color: '#a855f7',
    accentColor: '#c084fc',
    description: 'Analyzes real-time traffic anomalies and predicts resource contention spikes.',
  },
  {
    id: 'P4',
    name: 'Backup & Recovery',
    shortName: 'BKUP-REC',
    role: 'Resilience & Snapshot Vault',
    color: '#10b981',
    accentColor: '#34d399',
    description: 'Maintains hot failover images and restores compromised nodes instantly.',
  },
  {
    id: 'P5',
    name: 'AI Threat Engine',
    shortName: 'AI-CORE',
    role: 'Predictive Intrusion Model',
    color: '#f59e0b',
    accentColor: '#fbbf24',
    description: 'Scores adversarial packets using real-time heuristic inference.',
  },
  {
    id: 'P6',
    name: 'Crypto Relay Hub',
    shortName: 'CRYPTO',
    role: 'Quantum Key Distribution',
    color: '#ec4899',
    accentColor: '#f472b6',
    description: 'Rotates tunnel encryption keys between command sectors.',
  },
  {
    id: 'P7',
    name: 'Edge Proxy Array',
    shortName: 'EDGE-PX',
    role: 'Traffic Load Balancer',
    color: '#14b8a6',
    accentColor: '#2dd4bf',
    description: 'Absorbs burst connections and balances load across active nodes.',
  },
];

export const DEFAULT_RESOURCE_METAS: ResourceMeta[] = [
  { id: 'R0', name: 'CPU Compute Units', shortName: 'CPU', unit: 'cores', color: '#38bdf8' },
  { id: 'R1', name: 'RAM Memory Units', shortName: 'RAM', unit: 'GB', color: '#a855f7' },
  { id: 'R2', name: 'Network Bandwidth', shortName: 'BW', unit: 'Gbps', color: '#10b981' },
  { id: 'R3', name: 'Storage I/O Channels', shortName: 'I/O', unit: 'lanes', color: '#f59e0b' },
  { id: 'R4', name: 'GPU Tensor Slices', shortName: 'GPU', unit: 'units', color: '#f43f5e' },
];

export function getProcessMeta(index: number, label?: string): ProcessMeta {
  const base = DEFAULT_PROCESS_METAS[index];
  if (base) return label ? { ...base, id: label } : base;
  return {
    id: label ?? `P${index}`,
    name: `Auxiliary Node ${index}`,
    shortName: `NODE-${index}`,
    role: 'Dynamic Infrastructure Node',
    color: '#64748b',
    accentColor: '#94a3b8',
    description: 'Dynamically provisioned cyber defence station.',
  };
}

export function getResourceMeta(index: number, label?: string): ResourceMeta {
  const base = DEFAULT_RESOURCE_METAS[index];
  if (base) return label ? { ...base, shortName: label } : base;
  return {
    id: `R${index}`,
    name: `Resource ${index}`,
    shortName: label ?? `R${index}`,
    unit: 'units',
    color: '#38bdf8',
  };
}

export function cloneMatrix(matrix: Matrix): Matrix {
  return matrix.map((row) => [...row]);
}

export function cloneVector(vec: Vector): Vector {
  return [...vec];
}

export function computeNeedMatrix(max: Matrix, allocation: Matrix): Matrix {
  return max.map((maxRow, i) =>
    maxRow.map((maxVal, j) => maxVal - (allocation[i]?.[j] ?? 0)),
  );
}

export function computeAllocatedTotals(allocation: Matrix, numResources: number): Vector {
  const totals = new Array<number>(numResources).fill(0);
  for (let i = 0; i < allocation.length; i++) {
    for (let j = 0; j < numResources; j++) {
      totals[j] += allocation[i]?.[j] ?? 0;
    }
  }
  return totals;
}

export function computeTotalResources(allocation: Matrix, available: Vector): Vector {
  const allocated = computeAllocatedTotals(allocation, available.length);
  return available.map((avail, j) => avail + allocated[j]);
}

export function verifyResourceConservation(state: SystemState): boolean {
  const numResources = state.available.length;
  const allocated = computeAllocatedTotals(state.allocation, numResources);
  for (let j = 0; j < numResources; j++) {
    if (allocated[j] + state.available[j] !== state.total[j]) {
      return false;
    }
  }
  return true;
}

export function validateSystemInputs(
  allocation: Matrix,
  max: Matrix,
  available: Vector,
): ValidationResult {
  const errors: string[] = [];

  if (!Array.isArray(allocation) || !Array.isArray(max) || !Array.isArray(available)) {
    return { valid: false, errors: ['Allocation, Max, and Available must all be arrays.'] };
  }

  const numProcesses = allocation.length;
  const numResources = available.length;

  if (numProcesses === 0) {
    errors.push('At least 1 process is required.');
  }
  if (numResources === 0) {
    errors.push('At least 1 resource type is required.');
  }
  if (max.length !== numProcesses) {
    errors.push(`Max matrix row count (${max.length}) must match Allocation row count (${numProcesses}).`);
  }

  for (let j = 0; j < numResources; j++) {
    const val = available[j];
    if (typeof val !== 'number' || !Number.isFinite(val) || !Number.isInteger(val) || val < 0) {
      errors.push(`Available[${j}] must be a non-negative integer (got ${String(val)}).`);
    }
  }

  for (let i = 0; i < numProcesses; i++) {
    if (!Array.isArray(allocation[i]) || allocation[i].length !== numResources) {
      errors.push(`Allocation row P${i} must have ${numResources} values.`);
      continue;
    }
    if (!Array.isArray(max[i]) || max[i].length !== numResources) {
      errors.push(`Max row P${i} must have ${numResources} values.`);
      continue;
    }

    for (let j = 0; j < numResources; j++) {
      const alloc = allocation[i][j];
      const maxVal = max[i][j];
      if (!Number.isInteger(alloc) || alloc < 0) {
        errors.push(`Allocation[P${i}][R${j}] must be a non-negative integer (got ${String(alloc)}).`);
      }
      if (!Number.isInteger(maxVal) || maxVal < 0) {
        errors.push(`Max[P${i}][R${j}] must be a non-negative integer (got ${String(maxVal)}).`);
      }
      if (Number.isInteger(alloc) && Number.isInteger(maxVal) && alloc > maxVal) {
        errors.push(
          `Allocation[P${i}][R${j}] (${alloc}) cannot exceed Max[P${i}][R${j}] (${maxVal}).`,
        );
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function createSystemState(
  allocation: Matrix,
  max: Matrix,
  available: Vector,
  processLabels?: string[],
  resourceLabels?: string[],
): SystemState {
  const validation = validateSystemInputs(allocation, max, available);
  if (!validation.valid) {
    throw new Error(`Invalid system state: ${validation.errors.join(' ')}`);
  }

  const clonedAlloc = cloneMatrix(allocation);
  const clonedMax = cloneMatrix(max);
  const clonedAvail = cloneVector(available);
  const need = computeNeedMatrix(clonedMax, clonedAlloc);
  const total = computeTotalResources(clonedAlloc, clonedAvail);

  const pLabels =
    processLabels && processLabels.length === clonedAlloc.length
      ? [...processLabels]
      : clonedAlloc.map((_, i) => `P${i}`);

  const rLabels =
    resourceLabels && resourceLabels.length === clonedAvail.length
      ? [...resourceLabels]
      : clonedAvail.map((_, j) => DEFAULT_RESOURCE_METAS[j]?.shortName ?? `R${j}`);

  return {
    allocation: clonedAlloc,
    max: clonedMax,
    available: clonedAvail,
    need,
    total,
    processLabels: pLabels,
    resourceLabels: rLabels,
  };
}

export function compareVectorsLE(
  left: Vector,
  right: Vector,
  resourceLabels: string[],
  leftName = 'Need',
  rightName = 'Work',
): { passed: boolean; comparisons: ResourceComparison[]; failingDetails: string[] } {
  const comparisons: ResourceComparison[] = [];
  const failingDetails: string[] = [];

  for (let j = 0; j < left.length; j++) {
    const label = resourceLabels[j] ?? `R${j}`;
    const passed = left[j] <= right[j];
    const reason = passed
      ? `${label}: ${left[j]} <= ${right[j]} (OK)`
      : `${label}: ${left[j]} > ${right[j]} (${leftName} exceeds ${rightName})`;
    comparisons.push({
      resourceIndex: j,
      resourceLabel: label,
      leftValue: left[j],
      rightValue: right[j],
      operator: '<=',
      passed,
      reason,
    });
    if (!passed) {
      failingDetails.push(reason);
    }
  }

  return {
    passed: failingDetails.length === 0,
    comparisons,
    failingDetails,
  };
}

export function addVectors(a: Vector, b: Vector): Vector {
  return a.map((val, j) => val + b[j]);
}

export function subtractVectors(a: Vector, b: Vector): Vector {
  return a.map((val, j) => val - b[j]);
}

export function generateRandomScenario(
  numProcesses: number,
  numResources: number,
  ensureSafe = true,
  seed?: number,
): SystemState {
  let s = seed ?? Math.floor(Math.random() * 1_000_000) + 1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  const randInt = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

  if (ensureSafe) {
    // Construct a guaranteed-safe state by picking a hidden execution order,
    // realistic allocations, and sufficient initial available resources.
    const allocation: Matrix = Array.from({ length: numProcesses }, () =>
      Array.from({ length: numResources }, () => randInt(0, 3)),
    );
    const max: Matrix = allocation.map((row) =>
      row.map((val) => val + randInt(1, 5)),
    );
    const need = computeNeedMatrix(max, allocation);

    // Random permutation of process indices
    const order = Array.from({ length: numProcesses }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const k = Math.floor(rand() * (i + 1));
      [order[i], order[k]] = [order[k], order[i]];
    }

    // Back-compute minimal available vector needed for that order
    const available: Vector = new Array(numResources).fill(0);
    for (let j = 0; j < numResources; j++) {
      let currentWork = 0;
      let deficit = 0;
      for (const pIdx of order) {
        if (need[pIdx][j] > currentWork) {
          deficit += need[pIdx][j] - currentWork;
          currentWork = need[pIdx][j];
        }
        currentWork += allocation[pIdx][j];
      }
      // Keep it tight enough to be an interesting puzzle (small slack 0..1)
      available[j] = Math.max(0, deficit + randInt(0, 1));
    }

    return createSystemState(allocation, max, available);
  }

  // Generate a likely-unsafe scenario (high needs, scarce available)
  const allocation: Matrix = Array.from({ length: numProcesses }, () =>
    Array.from({ length: numResources }, () => randInt(1, 3)),
  );
  const max: Matrix = allocation.map((row) =>
    row.map((val) => val + randInt(3, 6)),
  );
  const available: Vector = Array.from({ length: numResources }, () => randInt(0, 1));
  return createSystemState(allocation, max, available);
}
