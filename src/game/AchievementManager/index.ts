import { ACHIEVEMENTS, AchievementDef } from '../../data/missions';

export interface GameplayMetrics {
  completedMissionIds: number[];
  validAllocationsCount: number;
  caughtUnsafeRollbackCount: number;
  safeSequencesCompleted: number;
  diagnosedSafetyAllCorrect: boolean;
}

export function getAchievementDef(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

export function evaluateNewAchievements(
  metrics: GameplayMetrics,
  alreadyUnlocked: string[],
): AchievementDef[] {
  const unlockedSet = new Set(alreadyUnlocked);
  const newlyUnlocked: AchievementDef[] = [];

  const check = (id: string, condition: boolean) => {
    if (condition && !unlockedSet.has(id)) {
      const def = getAchievementDef(id);
      if (def) newlyUnlocked.push(def);
    }
  };

  check('FIRST_LINE', metrics.completedMissionIds.includes(1));
  check('RESOURCE_CONTROLLER', metrics.validAllocationsCount >= 1);
  check('SAFE_STATE_DETECTIVE', metrics.completedMissionIds.includes(2));
  check('SEQUENCE_MASTER', metrics.safeSequencesCompleted >= 1);
  check('DEADLOCK_PREVENTER', metrics.caughtUnsafeRollbackCount >= 1);
  check('CYBER_COMMANDER', metrics.completedMissionIds.includes(5));

  return newlyUnlocked;
}
