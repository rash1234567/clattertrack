/**
 * Every pacing and scoring knob lives here so difficulty is not scattered
 * through the gameplay code.
 */
export const RULES = {
  tickMs: 50,
  startingLives: 5,
  wordsPerLevel: 8,
  dailyWordGoal: 18,
  /** Brief level banner. The railway keeps moving while it shows. */
  levelClearTicks: 14,
  collisionPenalty: 40,
  /** Points lost and combo break when a wrong letter is typed. */
  typoPenalty: 10,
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
 * Messages that must be typed before the level ends.
 * Level 1 uses wordsPerLevel. Every later level asks for two more, with no cap.
 */
export function clearsToAdvance(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  return RULES.wordsPerLevel + (safe - 1) * 2;
}

/**
 * How long the train takes to glide forward after a cleared message.
 * The hop finishes before a quick player starts the next word.
 * Higher levels roll a little more slowly, and the glide never exceeds 1.05 seconds.
 */
export function trainGlideSeconds(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  return Math.min(1.05, (42 + (safe - 1) * 7) / 100);
}

/** Gap before another balloon can appear while one is still up. */
export function spawnGapMs(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  if (safe <= 1) return 2000;
  if (safe === 2) return 700;
  return Math.max(420, Math.round(560 * 0.92 ** (safe - 3)));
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
    speed: Math.min(0.55, 0.16 + step * 0.012 + Math.log2(safeLevel) * 0.004),
    spawnIntervalMs: spawnGapMs(safeLevel),
    maxActive: safeLevel <= 1 ? 1 : safeLevel === 2 ? 2 : RULES.maxLanes,
    maxWordLength: Math.min(36, 4 + Math.floor(step * 1.15)),
    allowPhrases: safeLevel >= 4,
    phraseChance: safeLevel < 4 ? 0 : Math.min(0.7, 0.18 + (safeLevel - 4) * 0.045),
  };
}
