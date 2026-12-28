export const XP_VALUES = {
  CORRECT_RESOURCE_DECISION: 100,
  CORRECT_SAFE_SEQUENCE_STEP: 150,
  MISSION_COMPLETE: 300,
  INSPECT_STATION: 25,
  TRAINING_CHECK: 50,
} as const;

export interface RankInfo {
  level: number;
  title: string;
  currentXp: number;
  levelStartXp: number;
  nextLevelXp: number;
  progressPercent: number;
}

const RANK_THRESHOLDS = [
  { level: 1, xp: 0, title: 'CADET ANALYST' },
  { level: 2, xp: 300, title: 'NODE OPERATOR' },
  { level: 3, xp: 800, title: 'DEFENCE SPECIALIST' },
  { level: 4, xp: 1500, title: 'SAFETY ARCHITECT' },
  { level: 5, xp: 2400, title: 'PROTOCOL DIRECTOR' },
  { level: 6, xp: 3500, title: 'CYBER COMMANDER' },
];

export function computeRank(xp: number): RankInfo {
  let current = RANK_THRESHOLDS[0];
  let next = RANK_THRESHOLDS[1];

  for (let i = 0; i < RANK_THRESHOLDS.length; i++) {
    if (xp >= RANK_THRESHOLDS[i].xp) {
      current = RANK_THRESHOLDS[i];
      next = RANK_THRESHOLDS[i + 1] ?? {
        level: current.level + 1,
        xp: current.xp + 1500,
        title: 'SUPREME COMMANDER',
      };
    }
  }

  const span = Math.max(1, next.xp - current.xp);
  const progressPercent = Math.min(100, Math.round(((xp - current.xp) / span) * 100));

  return {
    level: current.level,
    title: current.title,
    currentXp: xp,
    levelStartXp: current.xp,
    nextLevelXp: next.xp,
    progressPercent,
  };
}
