import { clearsToAdvance, getLevelConfig, RULES } from '../difficulty';
import { applyCollisionPenalty, clearScore, levelClearBonus } from '../scoring';
import type { GameInput, GameMode, GameState, Target } from './types';
import { wordForIndex } from '../words';

const CHAR_PATTERN = /^[a-zA-Z '-]$/;

export function isPlayableChar(value: string): boolean {
  return value.length === 1 && CHAR_PATTERN.test(value);
}

export function createGame(seed: string, mode: GameMode): GameState {
  const state: GameState = {
    seed,
    mode,
    status: 'playing',
    paused: false,
    level: 1,
    lives: RULES.startingLives,
    score: 0,
    combo: 0,
    bestCombo: 0,
    correctChars: 0,
    incorrectChars: 0,
    wordsCleared: 0,
    wordsThisLevel: 0,
    chapters: [{ level: 1, typed: [], missed: [] }],
    fallen: [],
    collisions: 0,
    elapsedMs: 0,
    tick: 0,
    freezeTicks: 0,
    targets: [],
    nextId: 1,
    wordIndex: 0,
    spawnWaitTicks: 0,
    activeTargetId: null,
    dailyGoal: mode === 'daily' ? RULES.dailyWordGoal : 0,
    dailyComplete: false,
  };
  return spawnTarget(state);
}

export function setPaused(state: GameState, paused: boolean): GameState {
  if (state.status === 'gameover' || state.status === 'victory') return state;
  if (state.paused === paused) return state;
  return { ...state, paused };
}

export function shouldKeepTypingFocus(status: GameState['status'], paused: boolean): boolean {
  return !paused && status === 'playing';
}

export function continueLevel(state: GameState): GameState {
  if (state.paused || state.status !== 'levelup') return state;
  return spawnTarget({
    ...state,
    status: 'playing',
    level: state.level + 1,
    wordsThisLevel: 0,
    chapters: [...state.chapters, { level: state.level + 1, typed: [], missed: [] }],
    freezeTicks: 0,
    targets: [],
    activeTargetId: null,
    spawnWaitTicks: 0,
  });
}

export function selectTarget(state: GameState, targetId: number): GameState {
  if (!canAct(state)) return state;
  if (!state.targets.some((target) => target.id === targetId)) return state;
  if (state.activeTargetId === targetId) return state;
  return { ...state, activeTargetId: targetId };
}

export function cycleTarget(state: GameState, direction: 1 | -1): GameState {
  if (state.targets.length === 0) return state;
  const ordered = orderedTargets(state.targets);
  const currentIndex = ordered.findIndex((target) => target.id === state.activeTargetId);
  const nextIndex = (currentIndex + direction + ordered.length) % ordered.length;
  const next = ordered[nextIndex];
  if (!next) return state;
  return selectTarget(state, next.id);
}

export function targetBySlot(state: GameState, slot: number): Target | null {
  return orderedTargets(state.targets)[slot] ?? null;
}

export function activeTarget(state: GameState): Target | null {
  return state.targets.find((target) => target.id === state.activeTargetId) ?? null;
}

export function applyChar(state: GameState, value: string): GameState {
  if (!canAct(state)) return state;
  if (!isPlayableChar(value)) {
    return rejectChar(state);
  }

  const typed = value.toLowerCase();
  const current = activeTarget(state);
  if (current && nextCharacter(current) === typed) {
    return advanceTarget(state, current);
  }

  // Letters already typed stay. A wrong key does not clear the word or jump away.
  if (current && current.progress > 0) {
    return rejectChar(state);
  }

  const matches = state.targets.filter((target) => nextCharacter(target) === typed);
  const chosen = [...matches].sort((a, b) => a.x - b.x || a.id - b.id)[0];
  if (!chosen) {
    return rejectChar(state);
  }
  return advanceTarget({ ...state, activeTargetId: chosen.id }, chosen);
}

function rejectChar(state: GameState): GameState {
  return {
    ...state,
    incorrectChars: state.incorrectChars + 1,
    combo: 0,
    score: Math.max(0, state.score - RULES.typoPenalty),
  };
}

export function step(state: GameState): GameState {
  if (state.paused || state.status === 'gameover' || state.status === 'victory') {
    return state;
  }

  if (state.status === 'levelup') return state;

  const moved = moveAndCollide({
    ...state,
    elapsedMs: state.elapsedMs + RULES.tickMs,
    tick: state.tick + 1,
  });
  if (moved.status === 'gameover' || moved.status === 'victory') return moved;
  return updateSpawn(moved);
}

export function replayGame(
  seed: string,
  mode: GameMode,
  inputs: GameInput[],
  totalTicks: number
): GameState {
  let state = createGame(seed, mode);
  const groups = new Map<number, GameInput[]>();
  for (const input of inputs) {
    const list = groups.get(input.tick) ?? [];
    list.push(input);
    groups.set(input.tick, list);
  }

  for (let index = 0; index < totalTicks; index += 1) {
    state = applyGrouped(state, groups);
    if (state.status === 'gameover' || state.status === 'victory') return state;
    state = step(state);
  }
  return applyGrouped(state, groups);
}

function applyGrouped(state: GameState, groups: Map<number, GameInput[]>): GameState {
  const queued = groups.get(state.tick);
  if (!queued) return state;
  groups.delete(state.tick);
  let next = state;
  for (const input of queued) {
    if (input.type === 'char') next = applyChar(next, input.value);
    else if (input.type === 'select') next = selectTarget(next, input.targetId);
    else next = continueLevel(next);
  }
  return next;
}

function advanceTarget(state: GameState, target: Target): GameState {
  const progress = target.progress + 1;
  const correctChars = state.correctChars + 1;
  if (progress < target.text.length) {
    return {
      ...state,
      correctChars,
      activeTargetId: target.id,
      targets: state.targets.map((item) =>
        item.id === target.id ? { ...item, progress } : item
      ),
    };
  }
  return clearTarget({ ...state, correctChars, activeTargetId: target.id }, target);
}

function clearTarget(state: GameState, target: Target): GameState {
  const combo = state.combo + 1;
  const points = clearScore({
    text: target.text,
    level: state.level,
    progressX: target.x,
    clearMs: (state.tick - target.spawnedTick) * RULES.tickMs,
    combo,
  });
  const targets = state.targets.filter((item) => item.id !== target.id);
  const wordsCleared = state.wordsCleared + 1;
  const wordsThisLevel = state.wordsThisLevel + 1;
  const next: GameState = {
    ...state,
    targets,
    score: state.score + points,
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
    wordsCleared,
    wordsThisLevel,
    chapters: appendChapter(state.chapters, 'typed', target.text),
    activeTargetId: chooseActive(targets, null),
  };

  if (state.mode === 'daily' && wordsCleared >= state.dailyGoal) {
    return { ...next, status: 'victory', dailyComplete: true, freezeTicks: 0 };
  }

  const finishedLevel = wordsThisLevel >= clearsToAdvance(state.level);
  if (finishedLevel) {
    return {
      ...next,
      score: next.score + levelClearBonus(state.level),
      status: 'levelup',
      freezeTicks: 0,
    };
  }
  if (next.targets.length === 0) return refillAfterClear(next, state.level);
  return next;
}

function refillAfterClear(state: GameState, level: number): GameState {
  let spawned = spawnTarget(state);
  if (level >= 2 && spawned.targets.length < getLevelConfig(level).maxActive) {
    spawned = spawnTarget({ ...spawned, spawnWaitTicks: 0 });
  }
  return spawned;
}

function moveAndCollide(state: GameState): GameState {
  const moved = state.targets.map((target) => ({
    ...target,
    x: target.x - target.speed * (RULES.tickMs / 1000),
  }));
  const survivors = moved.filter((target) => target.x > 0);
  const lost = moved.filter((target) => target.x <= 0);
  if (lost.length === 0) return { ...state, targets: moved };

  const lives = Math.max(0, state.lives - lost.length);
  const fallen = [
    ...state.fallen,
    ...lost.map((target) => ({ id: target.id, text: target.text })),
  ];
  return {
    ...state,
    targets: lives === 0 ? [] : survivors,
    lives,
    fallen,
    chapters: lost.reduce(
      (chapters, target) => appendChapter(chapters, 'missed', target.text),
      state.chapters
    ),
    score: applyCollisionPenalty(state.score, lost.length),
    combo: 0,
    collisions: state.collisions + lost.length,
    status: lives === 0 ? 'gameover' : state.status,
    activeTargetId: lives === 0 ? null : chooseActive(survivors, state.activeTargetId),
  };
}

function appendChapter(
  chapters: GameState['chapters'],
  field: 'typed' | 'missed',
  text: string
): GameState['chapters'] {
  const next = chapters.map((chapter) => ({
    level: chapter.level,
    typed: [...chapter.typed],
    missed: [...chapter.missed],
  }));
  const current = next[next.length - 1];
  if (!current) return [{ level: 1, typed: field === 'typed' ? [text] : [], missed: field === 'missed' ? [text] : [] }];
  current[field].push(text);
  return next;
}

function updateSpawn(state: GameState): GameState {
  if (state.status !== 'playing' && state.status !== 'levelup') return state;
  const config = getLevelConfig(state.level);
  if (state.targets.length === 0) return spawnTarget({ ...state, spawnWaitTicks: 0 });
  const spawnWaitTicks = state.spawnWaitTicks > 0 ? state.spawnWaitTicks - 1 : 0;
  const cooled = { ...state, spawnWaitTicks };
  if (spawnWaitTicks > 0) return cooled;
  if (cooled.targets.length >= config.maxActive) return cooled;
  return spawnTarget(cooled);
}

function canAct(state: GameState): boolean {
  return !state.paused && state.status === 'playing';
}

function spawnTarget(state: GameState): GameState {
  const config = getLevelConfig(state.level);
  if (state.targets.length >= config.maxActive) return state;
  const text = wordForIndex(state.seed, state.wordIndex);
  const target: Target = {
    id: state.nextId,
    text,
    progress: 0,
    x: 1,
    lane: firstFreeLane(state.targets, config.maxActive),
    speed: speedFor(text, config.speed),
    spawnedTick: state.tick,
  };
  const targets = [...state.targets, target];
  return {
    ...state,
    targets,
    nextId: state.nextId + 1,
    wordIndex: state.wordIndex + 1,
    spawnWaitTicks: Math.max(1, Math.round(config.spawnIntervalMs / RULES.tickMs)),
    activeTargetId: state.activeTargetId ?? target.id,
  };
}

function speedFor(text: string, base: number): number {
  const relief = Math.min(0.28, Math.max(0, text.length - 4) * 0.018);
  return base * (1 - relief);
}

function firstFreeLane(targets: Target[], maxActive: number): number {
  const used = new Set(targets.map((target) => target.lane));
  for (let lane = 0; lane < maxActive; lane += 1) {
    if (!used.has(lane)) return lane;
  }
  return 0;
}

function chooseActive(targets: Target[], preferred: number | null): number | null {
  if (preferred !== null && targets.some((target) => target.id === preferred)) {
    return preferred;
  }
  return orderedByThreat(targets)[0]?.id ?? null;
}

function orderedTargets(targets: Target[]): Target[] {
  return [...targets].sort((a, b) => a.lane - b.lane || a.id - b.id);
}

function orderedByThreat(targets: Target[]): Target[] {
  return [...targets].sort((a, b) => a.x - b.x || a.id - b.id);
}

function nextCharacter(target: Target): string {
  return target.text[target.progress]?.toLowerCase() ?? '';
}
