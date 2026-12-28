import { MissionDefinition } from '../../data/missions';

export interface MissionProgressSnapshot {
  mission: MissionDefinition;
  inspectedCount: number;
  validAllocations: number;
  requestsResolved: number;
  totalRequests: number;
  safetyCasesResolved: number;
  totalSafetyCases: number;
  finishedCount: number;
  totalProcesses: number;
}

export function computeMissionCompletionRatio(snap: MissionProgressSnapshot): number {
  const { mission } = snap;
  switch (mission.kind) {
    case 'INSPECT_SYSTEMS':
      return Math.min(1, snap.inspectedCount / (mission.requiredInspections ?? snap.totalProcesses));
    case 'ALLOCATE_CONTROL':
      return Math.min(1, snap.validAllocations / (mission.allocationTarget?.minTotalGrant ?? 1));
    case 'RESOURCE_REQUEST_CHALLENGE':
    case 'ATTACK_DEFENCE':
      return snap.totalRequests > 0 ? Math.min(1, snap.requestsResolved / snap.totalRequests) : 1;
    case 'SAFETY_EVALUATION':
      return snap.totalSafetyCases > 0
        ? Math.min(1, snap.safetyCasesResolved / snap.totalSafetyCases)
        : 1;
    case 'SAFE_SEQUENCE_PUZZLE':
    case 'FINAL_CHALLENGE':
      return snap.totalProcesses > 0 ? Math.min(1, snap.finishedCount / snap.totalProcesses) : 1;
    default:
      return 0;
  }
}

export function isMissionObjectiveMet(snap: MissionProgressSnapshot): boolean {
  return computeMissionCompletionRatio(snap) >= 1;
}
