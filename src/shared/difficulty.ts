/**
 * Every pacing and scoring knob lives here so difficulty is not scattered
 * through the gameplay code.
 */
export const RULES = {
  tickMs: 50,
  startingLives: 5,
  wordsPerLevel: 6,
  dailyWordGoal: 18,
  /** Brief level banner. The railway keeps moving while it shows. */
  levelClearTicks: 14,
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

/**
 * Clears required before the level number increases.
 * The count starts at the early-game pace and grows slowly, with no level cap.
 */
export function clearsToAdvance(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  return Math.min(10, RULES.wordsPerLevel + Math.floor((safe - 1) / 3));
}

/** Level implied by how many messages have already been dealt from a seed. */
export function levelForWordIndex(index: number): number {
  let level = 1;
  let cursor = Math.max(0, Math.floor(index));
  while (cursor >= clearsToAdvance(level)) {
    cursor -= clearsToAdvance(level);
    level += 1;
  }
  return level;
}

export function getLevelConfig(level: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  const step = safeLevel - 1;

  return {
    speed: Math.min(0.4, 0.046 + step * 0.0085 + Math.log2(safeLevel) * 0.003),
    spawnIntervalMs: Math.max(1100, Math.round(2000 * 0.97 ** step)),
    maxActive: RULES.maxLanes,
    maxWordLength: Math.min(36, 4 + Math.floor(step * 1.15)),
    allowPhrases: safeLevel >= 4,
    phraseChance: safeLevel < 4 ? 0 : Math.min(0.7, 0.18 + (safeLevel - 4) * 0.045),
  };
}
