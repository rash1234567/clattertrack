export type GameMode = 'free' | 'daily';

export type EngineStatus = 'playing' | 'levelup' | 'gameover' | 'victory';

export type Target = {
  id: number;
  text: string;
  progress: number;
  /** 1 is the right edge. 0 is the locomotive. */
  x: number;
  lane: number;
  speed: number;
  spawnedTick: number;
};

export type GameState = {
  seed: string;
  mode: GameMode;
  status: EngineStatus;
  paused: boolean;
  level: number;
  lives: number;
  score: number;
  combo: number;
  bestCombo: number;
  correctChars: number;
  incorrectChars: number;
  wordsCleared: number;
  wordsThisLevel: number;
  collisions: number;
  elapsedMs: number;
  tick: number;
  freezeTicks: number;
  targets: Target[];
  nextId: number;
  wordIndex: number;
  spawnWaitTicks: number;
  activeTargetId: number | null;
  dailyGoal: number;
  dailyComplete: boolean;
};

export type CharInput = {
  tick: number;
  type: 'char';
  value: string;
};

export type SelectInput = {
  tick: number;
  type: 'select';
  targetId: number;
};

export type GameInput = CharInput | SelectInput;
