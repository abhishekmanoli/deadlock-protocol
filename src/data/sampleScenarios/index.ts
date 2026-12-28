import { createSystemState, SystemState, Vector } from '../../algorithms/bankersAlgorithm';

export interface SampleScenario {
  id: string;
  name: string;
  tag: string;
  description: string;
  expectedSafe: boolean;
  allocation: number[][];
  max: number[][];
  available: number[];
  processLabels?: string[];
  resourceLabels?: string[];
  suggestedRequests?: {
    processIndex: number;
    request: Vector;
    label: string;
  }[];
}

export const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    id: 'default-5x3',
    name: 'Classic Cyber Grid (5×3)',
    tag: 'DEFAULT ESA',
    description:
      'Standard Silberschatz 5-process, 3-resource Banker’s Algorithm scenario. Total resources: CPU=10, RAM=5, BW=7.',
    expectedSafe: true,
    allocation: [
      [0, 1, 0],
      [2, 0, 0],
      [3, 0, 2],
      [2, 1, 1],
      [0, 0, 2],
    ],
    max: [
      [7, 5, 3],
      [3, 2, 2],
      [9, 0, 2],
      [2, 2, 2],
      [4, 3, 3],
    ],
    available: [3, 3, 2],
    suggestedRequests: [
      { processIndex: 1, request: [1, 0, 2], label: 'P1 requests [1, 0, 2] (Grant First -> Safe)' },
      { processIndex: 0, request: [0, 2, 0], label: 'P0 requests [0, 2, 0] (Unsafe AFTER P1!)' },
      { processIndex: 4, request: [3, 3, 0], label: 'P4 requests [3, 3, 0] (Check Safety)' },
      { processIndex: 3, request: [1, 0, 0], label: 'P3 requests [1, 0, 0] (Exceeds Need)' },
    ],
  },
  {
    id: 'unsafe-grid',
    name: 'Contention Breach (Unsafe 5×3)',
    tag: 'UNSAFE STATE',
    description:
      'Heavy resource contention with critically low Available pool. Demonstrates why an unsafe state cannot guarantee a safe sequence.',
    expectedSafe: false,
    allocation: [
      [1, 1, 0],
      [2, 0, 1],
      [3, 1, 1],
      [1, 2, 0],
      [0, 0, 2],
    ],
    max: [
      [7, 4, 3],
      [5, 3, 3],
      [8, 2, 3],
      [4, 5, 2],
      [4, 3, 4],
    ],
    available: [1, 0, 0],
  },
  {
    id: 'zero-available',
    name: 'Zero-Slack Lockdown (4×3)',
    tag: 'EDGE CASE',
    description:
      'Available vector is [0, 0, 0]! Still SAFE because P0 already holds everything it needs (Need = [0, 0, 0]) and can release resources first.',
    expectedSafe: true,
    allocation: [
      [2, 2, 1],
      [1, 1, 2],
      [2, 0, 1],
      [0, 1, 1],
    ],
    max: [
      [2, 2, 1],
      [3, 3, 3],
      [4, 2, 3],
      [3, 3, 3],
    ],
    available: [0, 0, 0],
  },
  {
    id: 'tight-margin',
    name: 'Razor Edge Defence (5×3)',
    tag: 'CHALLENGE',
    description:
      'Only a narrow execution path keeps all five cyber-defence nodes online. Wrong choices stall early.',
    expectedSafe: true,
    allocation: [
      [1, 0, 1],
      [2, 1, 0],
      [1, 2, 1],
      [0, 1, 2],
      [2, 0, 1],
    ],
    max: [
      [5, 3, 4],
      [3, 1, 2],
      [4, 4, 3],
      [2, 2, 3],
      [7, 4, 4],
    ],
    available: [1, 1, 2],
  },
  {
    id: 'quad-resource',
    name: 'Multi-Vector Core (4×4)',
    tag: '4 RESOURCES',
    description:
      'Extended scenario including a 4th resource type (Storage I/O Channels) to demonstrate scalability beyond 3 resources.',
    expectedSafe: true,
    allocation: [
      [0, 0, 1, 2],
      [1, 0, 0, 0],
      [1, 3, 5, 4],
      [0, 6, 3, 2],
    ],
    max: [
      [0, 0, 1, 2],
      [1, 7, 5, 0],
      [2, 3, 5, 6],
      [0, 6, 5, 2],
    ],
    available: [1, 5, 2, 0],
    resourceLabels: ['CPU', 'RAM', 'BW', 'I/O'],
  },
  {
    id: 'six-node-siege',
    name: 'Global Infrastructure Siege (6×3)',
    tag: '6 PROCESSES',
    description:
      'Large-scale infrastructure adding P5 (AI Threat Engine). Test multiple competing safe sequences.',
    expectedSafe: true,
    allocation: [
      [1, 0, 1],
      [1, 1, 0],
      [2, 1, 1],
      [0, 2, 1],
      [1, 0, 2],
      [2, 1, 0],
    ],
    max: [
      [4, 2, 3],
      [2, 2, 1],
      [6, 3, 2],
      [1, 3, 2],
      [3, 2, 4],
      [5, 3, 2],
    ],
    available: [2, 1, 2],
  },
];

export function buildStateFromScenario(scenario: SampleScenario): SystemState {
  return createSystemState(
    scenario.allocation,
    scenario.max,
    scenario.available,
    scenario.processLabels,
    scenario.resourceLabels,
  );
}

export function getDefaultScenario(): SampleScenario {
  return SAMPLE_SCENARIOS[0];
}
