import { CAMPAIGN_MISSIONS, MissionDefinition } from '../../data/missions';

export function getMissionById(id: number): MissionDefinition {
  return CAMPAIGN_MISSIONS.find((m) => m.id === id) ?? CAMPAIGN_MISSIONS[0];
}

export function getTotalMissions(): number {
  return CAMPAIGN_MISSIONS.length;
}

export function isMissionUnlocked(missionId: number, completedMissionIds: number[]): boolean {
  if (missionId === 1) return true;
  return completedMissionIds.includes(missionId - 1) || completedMissionIds.includes(missionId);
}

export function getNextMissionId(currentId: number): number | null {
  const idx = CAMPAIGN_MISSIONS.findIndex((m) => m.id === currentId);
  if (idx === -1 || idx + 1 >= CAMPAIGN_MISSIONS.length) return null;
  return CAMPAIGN_MISSIONS[idx + 1].id;
}
