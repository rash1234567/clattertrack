/**
 * Every pacing and scoring knob lives here so difficulty is not scattered
 * through the gameplay code.
 */
export const RULES = {
  tickMs: 50,
  startingLives: 3,
  wordsPerLevel: 6,
  dailyWordGoal: 18,
  levelClearTicks: 22,
  collisionPenalty: 40,
  maxLanes: 3,
} as const;

export type LevelConfig = {
  speed: number;
  spawnIntervalMs: number;
  maxActive: number;
  maxWordLength: number;
  allowPhrases: boolean;
  phraseChance: number;
};

export function getLevelConfig(level: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  const step = safeLevel - 1;
  let maxActive = 1;
  if (safeLevel >= 2) maxActive = 2;
  if (safeLevel >= 5) maxActive = 3;

  return {
    speed: Math.min(0.26, 0.05 + step * 0.015),
    spawnIntervalMs: Math.max(680, 2700 - step * 170),
    maxActive,
    maxWordLength: Math.min(28, 4 + step * 2),
    allowPhrases: safeLevel >= 4,
    phraseChance: safeLevel >= 7 ? 0.5 : safeLevel >= 4 ? 0.22 : 0,
  };
}
