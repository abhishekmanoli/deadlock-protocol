import { Vector } from '../../algorithms/bankersAlgorithm';

export type MissionKind =
  | 'INSPECT_SYSTEMS'
  | 'ALLOCATE_CONTROL'
  | 'RESOURCE_REQUEST_CHALLENGE'
  | 'SAFETY_EVALUATION'
  | 'SAFE_SEQUENCE_PUZZLE'
  | 'ATTACK_DEFENCE'
  | 'FINAL_CHALLENGE';

export interface IncomingRequestDef {
  id: string;
  processIndex: number;
  request: Vector;
  flavorText: string;
  hint: string;
}

export interface SafetyEvalCase {
  id: string;
  title: string;
  allocation: number[][];
  max: number[][];
  available: number[];
  briefing: string;
  hint: string;
}

export type HelpLevel = 'DISCOVERY' | 'GUIDED' | 'CHALLENGE';

export interface MissionDefinition {
  id: number;
  code: string;
  chapterLabel?: string;
  sectorName?: string;
  helpLevelDefault?: HelpLevel;
  atlasDialogue?: string[];
  title: string;
  subtitle: string;
  kind: MissionKind;
  conceptFocus: string[];
  storyIntro: string;
  objectives: string[];
  hints: string[];
  educationalNote: string;
  allocation: number[][];
  max: number[][];
  available: number[];
  xpReward: number;
  perfectBonusXp: number;
  requiredInspections?: number;
  allocationTarget?: {
    processIndex: number;
    minTotalGrant: number;
  };
  requests?: IncomingRequestDef[];
  safetyCases?: SafetyEvalCase[];
}

const CLASSIC_ALLOC = [
  [0, 1, 0],
  [2, 0, 0],
  [3, 0, 2],
  [2, 1, 1],
  [0, 0, 2],
];

const CLASSIC_MAX = [
  [7, 5, 3],
  [3, 2, 2],
  [9, 0, 2],
  [2, 2, 2],
  [4, 3, 3],
];

const CLASSIC_AVAIL = [3, 3, 2];

export const CAMPAIGN_MISSIONS: MissionDefinition[] = [
  {
    id: 1,
    code: 'CH-01',
    chapterLabel: 'CHAPTER 1',
    sectorName: 'Neural Operations Centre',
    helpLevelDefault: 'DISCOVERY',
    title: 'System Breach',
    subtitle: 'NEXUS-9 Recon & Resource Allocation',
    kind: 'INSPECT_SYSTEMS',
    conceptFocus: ['Processes', 'Resources', 'Allocation'],
    atlasDialogue: [
      'ATLAS: "Systems recovery engineer Alex — thank goodness you are online."',
      'ATLAS: "Year 2149. A corrupted patch scrambled my resource allocator across NEXUS-9."',
      'ATLAS: "Five critical city subsystems (P0–P4) now compete for finite CPU, RAM, and Bandwidth. Explore the Operations Centre and inspect every node."',
    ],
    storyIntro:
      'Year 2149. A corrupted update destabilized ATLAS, the central AI managing NEXUS-9. Walk to all five critical server stations (P0–P4) and press [E] to inspect how finite CPU, RAM, and Bandwidth are currently allocated.',
    objectives: [
      'Explore the facility using WASD and approach all 5 server bays (P0–P4).',
      'Press [E] at each station to open its holographic terminal and inspect Allocation, Max, and Need.',
      'Return awareness to the central resource pool (Available: CPU 3, RAM 3, BW 2).',
    ],
    hints: [
      'Follow the glowing floor conduits radiating from the Central AI Hologram to each server bay.',
      'Press Shift to sprint between distant stations; use the top-right radar minimap to track unvisited bays.',
      'Need[i][j] = Max[i][j] − Allocation[i][j] is computed live inside every server terminal.',
    ],
    educationalNote:
      'Every running process in Banker’s Algorithm declares its Max demand upfront, currently holds Allocation, and still requires Need = Max − Allocation to finish.',
    allocation: CLASSIC_ALLOC,
    max: CLASSIC_MAX,
    available: CLASSIC_AVAIL,
    xpReward: 300,
    perfectBonusXp: 150,
    requiredInspections: 5,
  },
  {
    id: 2,
    code: 'CH-02',
    chapterLabel: 'CHAPTER 2',
    sectorName: 'Neural Operations Centre',
    helpLevelDefault: 'DISCOVERY',
    title: 'Resource Diagnostics',
    subtitle: 'Allocation, Maximum, Available & Triage',
    kind: 'RESOURCE_REQUEST_CHALLENGE',
    conceptFocus: ['Allocation', 'Maximum', 'Available', 'Request Validation'],
    atlasDialogue: [
      'ATLAS: "Diagnostics complete — but systems are now transmitting live emergency requests."',
      'ATLAS: "Every process declared a Maximum limit and currently holds an Allocation. Compare each incoming Request against Need and Available before deciding."',
      'ATLAS: "One reckless grant could lock NEXUS-9 out of any safe recovery path."',
    ],
    storyIntro:
      'Live resource requests are hitting the Operations Centre. Follow the pulsing amber beacons, press [E], examine Allocation, Max, Need, and Available, and approve ONLY requests proven safe by Banker’s Algorithm.',
    objectives: [
      'Locate each alerting server bay using the radar beacon and overhead marker.',
      'Press [E] to inspect Allocation, Max, Need, and Available inside its terminal.',
      'Correctly triage all 3 competing requests without entering an unsafe state.',
    ],
    hints: [
      'First check Request <= Need, then Request <= Available, then verify the tentative state stays SAFE.',
      'After P1 is granted [1, 0, 2], Available drops to [2, 3, 0] — check P0’s next request carefully!',
      'Press [TAB] or visit the Security Control Console to trace the full mathematical proof.',
    ],
    educationalNote:
      'A request passing Request <= Need and Request <= Available can STILL be unsafe! Banker’s Algorithm tentatively allocates, runs the Safety Check, and rolls back if no safe sequence survives.',
    allocation: CLASSIC_ALLOC,
    max: CLASSIC_MAX,
    available: CLASSIC_AVAIL,
    xpReward: 350,
    perfectBonusXp: 200,
    requests: [
      {
        id: 'm2-r1',
        processIndex: 1,
        request: [1, 0, 2],
        flavorText: 'DB-CORE requests emergency index rebuild burst to lock down encrypted vault telemetry.',
        hint: 'Need[P1]=[1,2,2], Available=[3,3,2]. Tentative Available=[2,3,0]. Check if a safe sequence still exists!',
      },
      {
        id: 'm2-r2',
        processIndex: 3,
        request: [1, 0, 0],
        flavorText: 'NET-MON demands an extra CPU core beyond its declared maximum claim.',
        hint: 'Compare Request [1,0,0] directly against Need[P3] = [0,1,1].',
      },
      {
        id: 'm2-r3',
        processIndex: 0,
        request: [0, 2, 0],
        flavorText: 'AUTH requests 2 RAM units for zero-trust session cache expansion.',
        hint: 'Passes Need and Available — but with tentative Available [2,1,0], can ANY station finish?',
      },
    ],
  },
  {
    id: 3,
    code: 'CH-03',
    chapterLabel: 'CHAPTER 3',
    sectorName: 'The Server Cathedral',
    helpLevelDefault: 'GUIDED',
    title: "The Banker's Protocol",
    subtitle: 'Need Calculation & Safety Algorithm',
    kind: 'SAFE_SEQUENCE_PUZZLE',
    conceptFocus: ['Need Calculation', 'Work Vector', 'Safety Algorithm', 'Safe Sequence'],
    atlasDialogue: [
      'ATLAS: "We have entered the Server Cathedral. My core integrity check demands a real Safe Sequence."',
      'ATLAS: "Calculate Need = Max − Allocation for each station. Only execute a node when its Need fits inside current Work."',
      'ATLAS: "Watch the reclaimed energy return to the pool — it unlocks the next system."',
    ],
    storyIntro:
      'Inside the Server Cathedral, run the Safety Algorithm physically across the five racks. Press [E] at any process whose Need ≤ Work to execute it, release its Allocation back to Work, and build a valid Safe Sequence.',
    objectives: [
      'Walk to an eligible server bay satisfying Need[i] <= Work and press [E].',
      'Click EXECUTE PROCESS to run it and watch its blue/purple/green resources return to the central core.',
      'Bring all 5 systems to completion (Finish[i] = true for all i).',
    ],
    hints: [
      'At initial Work = [3, 3, 2], both P1 (Need [1,2,2]) and P3 (Need [0,1,1]) can execute safely.',
      'Multiple valid safe sequences exist — the algorithm accepts ANY mathematically legal order.',
      'Watch the glowing resource streams return to the central AI Core after each valid completion.',
    ],
    educationalNote:
      'When a process finishes safely, its entire Allocation is added back to Work. Once every Finish[i] is true, Work equals Total system resources.',
    allocation: CLASSIC_ALLOC,
    max: CLASSIC_MAX,
    available: CLASSIC_AVAIL,
    xpReward: 400,
    perfectBonusXp: 250,
  },
  {
    id: 4,
    code: 'CH-04',
    chapterLabel: 'CHAPTER 4',
    sectorName: 'Industrial Power Complex',
    helpLevelDefault: 'GUIDED',
    title: 'Deadlock Crisis',
    subtitle: 'Safe vs Unsafe States Under Pressure',
    kind: 'ATTACK_DEFENCE',
    conceptFocus: ['Safe State', 'Unsafe State', 'Resource Request Validation', 'Rollback'],
    atlasDialogue: [
      'ATLAS: "WARNING! Power Complex surges are triggering cascading resource requests across five waves!"',
      'ATLAS: "Remember: an unsafe state is NOT yet a deadlock — it means I lose my guarantee of deadlock avoidance."',
      'ATLAS: "Reject deceptive requests that pass initial checks but destroy every surviving safe sequence."',
    ],
    storyIntro:
      'In the Industrial Power Complex, corrupted spikes hit five turbines simultaneously. Sprint between alerting bays, validate every wave with Banker’s Algorithm, and block unsafe transitions before NEXUS-9 collapses.',
    objectives: [
      'Respond to all 5 high-pressure attack-wave requests at their respective server bays.',
      'Catch deceptive requests that pass initial checks but force an unsafe state.',
      'Keep Network Integrity above 0%.',
    ],
    hints: [
      'Approved requests permanently reduce Available for all subsequent waves!',
      'Always read the CURRENT Need and Available inside the holographic server terminal.',
      'Remember: an unsafe state is not deadlock yet — it means avoidance is lost.',
    ],
    educationalNote:
      'Real operating systems execute Banker’s Algorithm continuously on evolving states. Each committed grant shrinks headroom for future competing processes.',
    allocation: [
      [1, 0, 1],
      [2, 1, 0],
      [2, 0, 1],
      [1, 1, 1],
      [0, 1, 2],
    ],
    max: [
      [5, 3, 3],
      [3, 2, 2],
      [6, 1, 2],
      [2, 2, 2],
      [3, 3, 3],
    ],
    available: [2, 2, 2],
    xpReward: 450,
    perfectBonusXp: 300,
    requests: [
      {
        id: 'm4-r1',
        processIndex: 3,
        request: [1, 1, 0],
        flavorText: 'WAVE 1 — NET-MON requests inspection cores to isolate botnet swarm.',
        hint: 'Check Need[P3] = [1,1,1] and Available = [2,2,2].',
      },
      {
        id: 'm4-r2',
        processIndex: 0,
        request: [1, 2, 1],
        flavorText: 'WAVE 2 — AUTH attempts full credential firewall expansion.',
        hint: 'Compare carefully against the CURRENT Available vector after Wave 1.',
      },
      {
        id: 'm4-r3',
        processIndex: 1,
        request: [1, 0, 2],
        flavorText: 'WAVE 3 — DB-CORE locks onto threat signature vault sync.',
        hint: 'Check updated Need[P1] and remaining Available.',
      },
      {
        id: 'm4-r4',
        processIndex: 4,
        request: [2, 0, 0],
        flavorText: 'WAVE 4 — BKUP-REC requests emergency CPU for failover snapshot.',
        hint: 'Check if granting leaves enough Work for ANY remaining node to complete.',
      },
      {
        id: 'm4-r5',
        processIndex: 2,
        request: [1, 0, 1],
        flavorText: 'WAVE 5 — FW-SHIELD requests final counter-intrusion boost.',
        hint: 'Verify Need[P2], Available, and trace the full safety sequence.',
      },
    ],
  },
  {
    id: 5,
    code: 'CH-05',
    chapterLabel: 'CHAPTER 5',
    sectorName: 'Neural Core Chamber',
    helpLevelDefault: 'CHALLENGE',
    title: 'Protocol Restoration',
    subtitle: 'Final ATLAS Core Recovery',
    kind: 'FINAL_CHALLENGE',
    conceptFocus: ['Full Banker’s Algorithm', 'Autonomous Safe Sequence', 'Zero-Hint Recovery'],
    atlasDialogue: [
      'ATLAS: "This is my central Neural Core. Only [1, 1, 2] headroom remains."',
      'ATLAS: "No automatic guidance this time, Alex. Verify every Need vector yourself and bring all five processes safely online."',
      'ATLAS: "Restore NEXUS-9."',
    ],
    storyIntro:
      'Final chapter at the central ATLAS core. With razor-thin Available headroom ([1, 1, 2]) and no automatic hints, determine the exact valid Safe Sequence yourself and restore NEXUS-9 to full operation.',
    objectives: [
      'Inspect stations and independently determine the legal Safe Sequence.',
      'Execute all 5 servers in order with minimal errors.',
      'Restore 100% network safety across the entire facility.',
    ],
    hints: [
      'With Work = [1, 1, 2], inspect every station — only ONE server can execute first!',
      'Each completed station dramatically unlocks new candidates.',
      'Visit the Security Control Console only if you want to verify your reasoning academically.',
    ],
    educationalNote:
      'Banker’s Algorithm is a deadlock avoidance algorithm. Mastering both Resource-Request checks and Safe Sequence verification proves complete operational command.',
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
    xpReward: 600,
    perfectBonusXp: 400,
  },
];

export interface TrainingTopic {
  id: string;
  number: number;
  title: string;
  badge: string;
  formula?: string;
  formulaLegend?: string;
  summary: string;
  keyPoints: string[];
  visualType:
    | 'PROCESSES'
    | 'RESOURCES'
    | 'DEADLOCK'
    | 'AVOIDANCE'
    | 'BANKER'
    | 'ALLOCATION'
    | 'MAX'
    | 'NEED'
    | 'AVAILABLE'
    | 'SAFE_STATE'
    | 'UNSAFE_STATE'
    | 'SAFE_SEQUENCE';
  quickCheck: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export const TRAINING_TOPICS: TrainingTopic[] = [
  {
    id: 'process',
    number: 1,
    title: 'What is a Process?',
    badge: 'FUNDAMENTAL',
    summary:
      'A process is a running program contending for finite OS resources. In our cyber defence grid, each critical service (P0–P4) is modeled as a process.',
    keyPoints: [
      'P0: Authentication Server — identity & token checks',
      'P1: Database Server — encrypted threat storage',
      'P2: Firewall System — intrusion filtering',
      'P3: Network Monitoring — anomaly telemetry',
      'P4: Backup & Recovery — failover snapshots',
    ],
    visualType: 'PROCESSES',
    quickCheck: {
      question: 'In Banker’s Algorithm, what does each process Pi represent?',
      options: [
        'A competing execution unit requesting OS resources',
        'A hardware cable connecting servers',
        'A permanently idle backup disk',
      ],
      correctIndex: 0,
      explanation: 'Each process Pi holds Allocated resources, declares Max demand, and has remaining Need.',
    },
  },
  {
    id: 'resources',
    number: 2,
    title: 'What are Resources?',
    badge: 'FUNDAMENTAL',
    formula: 'Total[j] = Available[j] + ∑ Allocation[i][j]',
    formulaLegend: 'Conservation law for every resource type j (CPU, RAM, BW)',
    summary:
      'Resources are finite hardware or logical units that processes need to finish. Every resource unit is either currently allocated to a process or sitting in the Available pool.',
    keyPoints: [
      'CPU Compute Units (cores)',
      'RAM Memory Units (GB)',
      'Network Bandwidth Units (Gbps)',
      'Total resources stay constant unless hardware changes',
    ],
    visualType: 'RESOURCES',
    quickCheck: {
      question: 'If Total CPU = 10 and 7 cores are allocated, what is Available CPU?',
      options: ['17 cores', '3 cores', '7 cores'],
      correctIndex: 1,
      explanation: 'Available = Total − Allocated = 10 − 7 = 3 cores.',
    },
  },
  {
    id: 'deadlock',
    number: 3,
    title: 'What is Deadlock?',
    badge: 'CORE RISK',
    summary:
      'Deadlock occurs when a set of processes are permanently blocked, each holding at least one resource and waiting for a resource held by another process in the same cycle.',
    keyPoints: [
      'Mutual Exclusion: resources cannot be shared simultaneously',
      'Hold and Wait: holding units while waiting for more',
      'No Preemption: resources cannot be forcibly revoked',
      'Circular Wait: P0 waits for P1, P1 waits for P0',
    ],
    visualType: 'DEADLOCK',
    quickCheck: {
      question: 'Which condition forms a closed waiting loop between processes?',
      options: ['Fast Scheduling', 'Circular Wait', 'Virtual Paging'],
      correctIndex: 1,
      explanation: 'All four Coffman conditions (including Circular Wait) must hold simultaneously for deadlock.',
    },
  },
  {
    id: 'avoidance',
    number: 4,
    title: 'What is Deadlock Avoidance?',
    badge: 'STRATEGY',
    summary:
      'Unlike deadlock recovery (fixing deadlock after it breaks the system), deadlock avoidance inspects every resource request BEFORE granting it so the OS never enters an unsafe state.',
    keyPoints: [
      'Requires advance knowledge of each process’s Max claim',
      'Evaluates safety dynamically on every request',
      'Keeps the system strictly inside the SAFE zone',
      'Prevents deadlocks proactively rather than killing processes later',
    ],
    visualType: 'AVOIDANCE',
    quickCheck: {
      question: 'Banker’s Algorithm is classified as which type of deadlock handling?',
      options: ['Deadlock Recovery', 'Deadlock Avoidance', 'Deadlock Ignorance'],
      correctIndex: 1,
      explanation: 'Banker’s Algorithm avoids deadlock by refusing requests that lead to unsafe states.',
    },
  },
  {
    id: 'bankers',
    number: 5,
    title: 'What is Banker’s Algorithm?',
    badge: 'ALGORITHM',
    formula: 'Check Request ≤ Need → Check Request ≤ Available → Tentative Alloc → Safety Check',
    formulaLegend: 'Named after a banker ensuring enough cash remains to satisfy at least one customer',
    summary:
      'Designed by Edsger Dijkstra, Banker’s Algorithm treats the OS like a cautious bank granting loans only if there exists a sequence allowing every customer to complete and repay.',
    keyPoints: [
      'Part 1: Safety Algorithm — verifies if a safe sequence exists',
      'Part 2: Resource-Request Algorithm — tests new requests before committing',
      'Rolls back unsafe tentative allocations immediately',
    ],
    visualType: 'BANKER',
    quickCheck: {
      question: 'What happens if a tentative allocation fails the Safety Algorithm?',
      options: [
        'It is committed anyway',
        'All tentative changes are rolled back and the process waits',
        'The OS deletes the Max matrix',
      ],
      correctIndex: 1,
      explanation: 'Rolling back preserves the previous known-safe state and forces the requesting process to wait.',
    },
  },
  {
    id: 'allocation',
    number: 6,
    title: 'Allocation Matrix',
    badge: 'MATRIX',
    formula: 'Allocation[i][j] = units of resource j currently held by Pi',
    formulaLegend: 'Shape: n processes × m resource types',
    summary:
      'The Allocation matrix records exactly how many units of each resource type are currently assigned to each running system.',
    keyPoints: [
      'Each row represents one process (P0–Pn-1)',
      'Each column represents one resource type (CPU, RAM, BW)',
      'Allocation[i][j] can never exceed Max[i][j]',
    ],
    visualType: 'ALLOCATION',
    quickCheck: {
      question: 'What does Allocation[2][0] = 3 mean?',
      options: [
        'P2 currently holds 3 units of resource 0 (CPU)',
        'P0 needs 3 units of P2',
        'There are 3 firewalls online',
      ],
      correctIndex: 0,
      explanation: 'Row index 2 is P2, column index 0 is CPU Compute Units.',
    },
  },
  {
    id: 'max',
    number: 7,
    title: 'Maximum Matrix',
    badge: 'MATRIX',
    formula: 'Max[i][j] = maximum units of resource j that Pi may ever request',
    formulaLegend: 'Declared upfront when the process enters the system',
    summary:
      'The Max matrix captures each process’s worst-case total resource demand over its entire lifetime.',
    keyPoints: [
      'Must be declared before Banker’s Algorithm runs',
      'Any request pushing Allocation above Max is an error',
      'Used together with Allocation to compute Need',
    ],
    visualType: 'MAX',
    quickCheck: {
      question: 'What happens if a process asks for resources exceeding its Max claim?',
      options: [
        'The request is granted from reserve memory',
        'Error condition — Request exceeds declared Need',
        'Max is doubled automatically',
      ],
      correctIndex: 1,
      explanation: 'Exceeding Max means Request > Need, which violates the process’s declared contract.',
    },
  },
  {
    id: 'need',
    number: 8,
    title: 'Need Matrix',
    badge: 'FORMULA',
    formula: 'Need[i][j] = Max[i][j] − Allocation[i][j]',
    formulaLegend: 'Remaining resources required for Pi to finish execution',
    summary:
      'Need tells the Safety Algorithm exactly how many more units each process requires to complete and release everything it holds.',
    keyPoints: [
      'Never manually guessed — always calculated from Max − Allocation',
      'If Need[i] = [0, 0, 0], process Pi can finish immediately even if Available = [0, 0, 0]',
      'When resources are granted, Need shrinks by Request',
    ],
    visualType: 'NEED',
    quickCheck: {
      question: 'If Max[P0] = [7, 5, 3] and Allocation[P0] = [0, 1, 0], what is Need[P0]?',
      options: ['[7, 6, 3]', '[7, 4, 3]', '[0, 4, 3]'],
      correctIndex: 1,
      explanation: '[7−0, 5−1, 3−0] = [7, 4, 3].',
    },
  },
  {
    id: 'available',
    number: 9,
    title: 'Available Vector',
    badge: 'VECTOR',
    formula: 'Available[j] = Total[j] − ∑ Allocation[i][j]',
    formulaLegend: 'Free units currently unassigned and ready for allocation',
    summary:
      'Available is a 1D vector tracking free resource units right now. During the Safety Algorithm, Work starts as a copy of Available.',
    keyPoints: [
      'Length equals the number of resource types (m)',
      'Shrinks when a request is granted',
      'Grows as processes finish and release their Allocation (in Work simulation)',
    ],
    visualType: 'AVAILABLE',
    quickCheck: {
      question: 'What is Work initialized to at the start of the Safety Algorithm?',
      options: ['All zeros', 'A copy of Available', 'The Max matrix'],
      correctIndex: 1,
      explanation: 'Work starts equal to Available so the real Available vector is not corrupted during simulation.',
    },
  },
  {
    id: 'safe-state',
    number: 10,
    title: 'What is a Safe State?',
    badge: 'SAFETY',
    formula: '∀i, Finish[i] = true',
    formulaLegend: 'Guaranteed deadlock-free completion path exists',
    summary:
      'A system is SAFE if there exists at least one ordering of all processes in which each process can satisfy Need[i] ≤ Work using currently available units plus resources released by earlier processes.',
    keyPoints: [
      'A safe state can NEVER enter deadlock while Banker’s rules are enforced',
      'At least one complete sequence finishes every process',
      'Example: classic 5×3 grid reaches Finish = [T, T, T, T, T]',
    ],
    visualType: 'SAFE_STATE',
    quickCheck: {
      question: 'How many safe sequences are required for a state to be SAFE?',
      options: ['At least one', 'All n! permutations', 'Exactly two'],
      correctIndex: 0,
      explanation: 'Even a single valid safe sequence proves the system is in a safe state.',
    },
  },
  {
    id: 'unsafe-state',
    number: 11,
    title: 'What is an Unsafe State?',
    badge: 'CRITICAL DISTINCTION',
    summary:
      'A state is UNSAFE if no safe sequence can be found. CRITICAL ESA NOTE: an unsafe state does NOT mean deadlock has already occurred — it means deadlock is now possible if all processes claim their Max.',
    keyPoints: [
      'Deadlock ⇒ Unsafe (always)',
      'Unsafe ⇏ Deadlock (not necessarily!)',
      'Unsafe means the OS has lost its guarantee of avoidance',
      'Banker’s Algorithm rejects requests that would transition into this state',
    ],
    visualType: 'UNSAFE_STATE',
    quickCheck: {
      question: 'Does entering an unsafe state immediately guarantee a deadlock?',
      options: [
        'Yes, the computer freezes immediately',
        'No — it only means the OS cannot guarantee deadlock avoidance',
        'Only when CPU is 100%',
      ],
      correctIndex: 1,
      explanation: 'A process might release resources before claiming Max. Unsafe means deadlock can no longer be ruled out.',
    },
  },
  {
    id: 'safe-sequence',
    number: 12,
    title: 'What is a Safe Sequence?',
    badge: 'EXECUTION ORDER',
    formula: 'Work ← Work + Allocation[i]  when  Need[i] ≤ Work',
    formulaLegend: 'Repeat until all Finish[i] = true',
    summary:
      'A safe sequence is an explicit ordering such as P1 → P3 → P4 → P0 → P2 where every process can obtain its remaining Need from Work and release its Allocation back to the pool.',
    keyPoints: [
      'Safe sequences are calculated dynamically, never hardcoded',
      'Multiple valid safe sequences often exist (e.g., P3 can run before P1!)',
      'At the end of a valid sequence, Work equals Total resources',
    ],
    visualType: 'SAFE_SEQUENCE',
    quickCheck: {
      question: 'After every process in a safe sequence finishes, what equals Work?',
      options: ['[0, 0, 0]', 'Total system resources', 'Initial Need[P0]'],
      correctIndex: 1,
      explanation: 'Every allocated unit has been released back into Work, so Work = Total.',
    },
  },
];

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: 'shield' | 'cpu' | 'search' | 'layers' | 'lock' | 'crown';
  xpBonus: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'FIRST_LINE',
    title: 'FIRST LINE OF DEFENCE',
    description: 'Complete Mission 1 (System Initialization) and inspect every station.',
    icon: 'shield',
    xpBonus: 100,
  },
  {
    id: 'RESOURCE_CONTROLLER',
    title: 'RESOURCE CONTROLLER',
    description: 'Execute a valid resource allocation verified by Banker’s Algorithm.',
    icon: 'cpu',
    xpBonus: 120,
  },
  {
    id: 'SAFE_STATE_DETECTIVE',
    title: 'SAFE STATE DETECTIVE',
    description: 'Complete Mission 2 (Resource Crisis) by triaging live server requests accurately.',
    icon: 'search',
    xpBonus: 150,
  },
  {
    id: 'SEQUENCE_MASTER',
    title: 'SEQUENCE MASTER',
    description: 'Solve a full Safe Sequence puzzle dynamically without stalling.',
    icon: 'layers',
    xpBonus: 180,
  },
  {
    id: 'DEADLOCK_PREVENTER',
    title: 'DEADLOCK PREVENTER',
    description: 'Catch and roll back a deceptive request that passed Need & Available checks but caused an unsafe state.',
    icon: 'lock',
    xpBonus: 200,
  },
  {
    id: 'CYBER_COMMANDER',
    title: 'CYBER COMMANDER',
    description: 'Complete the Commander Challenge (Mission 5).',
    icon: 'crown',
    xpBonus: 300,
  },
];
