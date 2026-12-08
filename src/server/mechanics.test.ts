import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { dailyChallenge } from '../shared/daily';
import {
  clearsToAdvance,
  getLevelConfig,
  levelForWordIndex,
  RULES,
  trainGlideSeconds,
} from '../shared/difficulty';
import {
  activeTarget,
  applyChar,
  continueLevel,
  createGame,
  cycleTarget,
  replayGame,
  selectTarget,
  setPaused,
  shouldKeepTypingFocus,
  step,
} from '../shared/game/engine';
import type { GameInput, GameState } from '../shared/game/types';
import { parseSubmission, validateSubmission } from '../shared/game/validate';
import { BOARD_ORIENTATION, boardLayoutStyle } from '../shared/layout';
import { applyRun, emptyRecords, rankScores } from '../shared/records';
import type { RunInput } from '../shared/records';
import { accuracyOf, clearScore, levelClearBonus, wordsPerMinute } from '../shared/scoring';
import { recordDailyCompletion } from '../shared/streak';
import { wordForIndex } from '../shared/words';

function clearActive(state: GameState): GameState {
  const target =
    state.targets.find((item) => item.id === state.activeTargetId) ?? state.targets[0];
  if (!target) return state;
  let next = state;
  for (const character of target.text.slice(target.progress)) {
    next = applyChar(next, character);
  }
  return next;
}

function fillTargets(seed: string, count: number): GameState {
  const neededLevel = count >= 3 ? 5 : 2;
  let state = createGame(seed, 'free');
  for (let guard = 0; guard < 40000; guard += 1) {
    if (state.targets.length >= count && state.level >= neededLevel) return state;
    if (state.status === 'gameover') break;
    if (state.status === 'levelup') {
      state = continueLevel(state);
      continue;
    }
    const shouldClear =
      state.status === 'playing' && state.targets.length > 0 && state.level < neededLevel;
    state = shouldClear ? clearActive(state) : step(state);
  }
  return state;
}

function reachLevel(seed: string, level: number): GameState {
  let state = createGame(seed, 'free');
  for (let guard = 0; guard < 200000 && state.level < level && state.status !== 'gameover'; guard += 1) {
    if (state.status === 'levelup') {
      state = continueLevel(state);
      continue;
    }
    const canClear = state.status === 'playing' && state.targets.length > 0;
    state = canClear ? clearActive(state) : step(state);
  }
  return state;
}

function untilHit(state: GameState): GameState {
  const lives = state.lives;
  let next = state;
  for (let guard = 0; guard < 8000; guard += 1) {
    if (next.status === 'gameover' || next.lives < lives) return next;
    next = step(next);
  }
  throw new Error('expected a collision');
}

describe('typing', () => {
  it('clears only the finished target and scores it', () => {
    const start = createGame('free-abc-def', 'free');
    const target = start.targets[0];
    assert.ok(target);
    let state = start;
    for (const character of target.text) {
      state = applyChar(state, character);
    }
    assert.equal(state.wordsCleared, 1);
    assert.equal(state.correctChars, target.text.length);
    assert.equal(
      state.targets.some((item) => item.id === target.id),
      false
    );
    assert.ok(state.score > 0);
  });

  it('rejects incorrect characters without advancing', () => {
    const start = createGame('free-abc-def', 'free');
    const target = start.targets[0];
    assert.ok(target);
    const first = target.text[0]?.toLowerCase() ?? '';
    const wrong = first === 'q' ? 'x' : 'q';
    const missed = applyChar(start, wrong);
    assert.equal(missed.targets[0]?.progress, 0);
    assert.equal(missed.correctChars, 0);
    assert.equal(missed.incorrectChars, 1);
    assert.equal(missed.combo, 0);
    assert.equal(missed.score, 0);

    const typed = applyChar(start, first.toUpperCase());
    assert.equal(typed.targets[0]?.progress, 1);
    assert.equal(typed.correctChars, 1);
    assert.equal(typed.incorrectChars, 0);

    const nextLetter = typed.targets[0]?.text[1]?.toLowerCase() ?? '';
    const wrongAfter = nextLetter === 'q' ? 'x' : 'q';
    const kept = applyChar(typed, wrongAfter);
    assert.equal(kept.activeTargetId, typed.activeTargetId);
    assert.equal(kept.targets[0]?.progress, 1);
    assert.equal(kept.correctChars, 1);
    assert.equal(kept.incorrectChars, 1);
    assert.equal(kept.combo, 0);
    assert.equal(kept.score, 0);
  });

  it('breaks the combo and takes points on a wrong key after a clear', () => {
    const start = createGame('free-abc-def', 'free');
    const target = start.targets[0];
    assert.ok(target);
    let cleared = start;
    for (const character of target.text) cleared = applyChar(cleared, character);
    assert.ok(cleared.combo >= 1);
    assert.ok(cleared.score > RULES.typoPenalty);

    const next = cleared.targets[0];
    assert.ok(next);
    const first = next.text[0]?.toLowerCase() ?? '';
    const wrong = first === 'q' ? 'x' : 'q';
    const rejected = applyChar(cleared, wrong);
    assert.equal(rejected.combo, 0);
    assert.equal(rejected.incorrectChars, cleared.incorrectChars + 1);
    assert.equal(rejected.score, cleared.score - RULES.typoPenalty);
    assert.equal(rejected.targets[0]?.progress, 0);
  });

  it('switches targets and clears only the selected one', () => {
    const state = fillTargets('free-switch-1-ab', 2);
    assert.ok(state.targets.length >= 2);
    const current = activeTarget(state);
    const other = state.targets.find((target) => target.id !== current?.id);
    assert.ok(current && other);

    const selected = selectTarget(state, other.id);
    assert.equal(selected.activeTargetId, other.id);
    assert.equal(selected.score, state.score);
    assert.equal(selectTarget(selected, other.id).score, state.score);

    const cycled = cycleTarget(selected, 1);
    assert.notEqual(cycled.activeTargetId, null);

    let cleared = selected;
    for (const character of other.text) cleared = applyChar(cleared, character);
    assert.equal(
      cleared.targets.some((target) => target.id === other.id),
      false
    );
    assert.equal(
      cleared.targets.some((target) => target.id === current.id),
      true
    );
    assert.equal(cleared.targets.find((target) => target.id === current.id)?.progress, 0);
  });

  it('auto-switches when the typed character matches another message', () => {
    let found: GameState | null = null;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const state = fillTargets(`free-${attempt.toString(16)}-zz`, 2);
      const current = activeTarget(state);
      const other = state.targets.find((target) => target.id !== current?.id);
      const currentChar = current?.text[0]?.toLowerCase();
      const otherChar = other?.text[0]?.toLowerCase();
      if (current && other && currentChar && otherChar && currentChar !== otherChar) {
        found = state;
        break;
      }
    }
    assert.ok(found);
    const current = activeTarget(found);
    const other = found.targets.find((target) => target.id !== current?.id);
    assert.ok(current && other);
    const typed = applyChar(found, other.text[0] ?? 'a');
    assert.equal(typed.activeTargetId, other.id);
    assert.equal(typed.targets.find((target) => target.id === other.id)?.progress, 1);
    assert.equal(typed.targets.find((target) => target.id === current.id)?.progress, 0);
  });
});

describe('collisions, levels, and restarts', () => {
  it('removes a life, breaks the combo, and ends the run at zero lives', () => {
    let state = clearActive(createGame('free-abc-def', 'free'));
    assert.equal(state.combo, 1);
    const scored = state.score;
    state = untilHit(state);
    assert.equal(state.lives, RULES.startingLives - 1);
    assert.equal(state.combo, 0);
    assert.equal(state.collisions, 1);
    assert.equal(state.score, Math.max(0, scored - RULES.collisionPenalty));

    while (state.status !== 'gameover') state = untilHit(state);
    assert.equal(state.lives, 0);
    assert.equal(step(state), state);

    const restarted = createGame('free-abc-def', 'free');
    assert.equal(restarted.lives, RULES.startingLives);
    assert.equal(restarted.score, 0);
    assert.equal(restarted.status, 'playing');
    assert.equal(restarted.targets[0]?.text, createGame('free-abc-def', 'free').targets[0]?.text);
  });

  it('raises difficulty and allows more simultaneous messages', () => {
    const first = getLevelConfig(1);
    const second = getLevelConfig(2);
    const later = getLevelConfig(5);
    assert.equal(first.maxActive, 1);
    assert.equal(second.maxActive, 2);
    assert.equal(later.maxActive, RULES.maxLanes);
    assert.equal(first.spawnIntervalMs, 2000);
    assert.equal(second.spawnIntervalMs, 700);
    assert.ok(later.speed > first.speed);
    assert.ok(later.spawnIntervalMs < first.spawnIntervalMs);
    assert.equal(first.allowPhrases, false);
    assert.equal(getLevelConfig(4).allowPhrases, true);
    assert.ok(first.maxWordLength <= 4);
    assert.equal(getLevelConfig(20).speed > getLevelConfig(6).speed, true);
    assert.equal(getLevelConfig(20).spawnIntervalMs <= getLevelConfig(6).spawnIntervalMs, true);
    assert.equal(clearsToAdvance(1), RULES.wordsPerLevel);
    assert.equal(clearsToAdvance(2), RULES.wordsPerLevel + 2);
    assert.equal(clearsToAdvance(3), RULES.wordsPerLevel + 4);
    assert.ok(clearsToAdvance(12) > clearsToAdvance(1));
    assert.equal(trainGlideSeconds(1), 0.42);
    assert.ok(trainGlideSeconds(4) > trainGlideSeconds(1));
    assert.equal(trainGlideSeconds(40), 1.05);
    assert.equal(levelForWordIndex(0), 1);

    let flowing = createGame('free-flow-2s', 'free');
    assert.equal(flowing.targets.length, 1);
    while (flowing.level < 2 && flowing.status !== 'gameover') {
      if (flowing.status === 'levelup') flowing = continueLevel(flowing);
      else if (flowing.targets.length > 0) flowing = clearActive(flowing);
      else flowing = step(flowing);
    }
    assert.equal(flowing.level, 2);
    const clearedBeforeOverlap = flowing.wordsCleared;
    const wait = Math.round(second.spawnIntervalMs / RULES.tickMs);
    for (let index = 0; index < wait; index += 1) flowing = step(flowing);
    assert.equal(flowing.wordsCleared, clearedBeforeOverlap);
    assert.ok(flowing.targets.length >= 2);

    const pair = fillTargets('free-pair-2-ab', 2);
    assert.equal(pair.level >= 2, true);
    assert.ok(pair.targets.length >= 2);
    const crowd = fillTargets('free-crowd-3-ab', 3);
    assert.equal(crowd.level >= 5, true);
    assert.ok(crowd.targets.length >= 3);
  });

  it('adds combo and level bonuses from actual clears', () => {
    let state = clearActive(createGame('free-abc-def', 'free'));
    for (let guard = 0; guard < 5000 && state.targets.length === 0; guard += 1) {
      state = step(state);
    }
    state = clearActive(state);
    assert.equal(state.combo, 2);
    assert.equal(state.bestCombo, 2);

    let leveled = createGame('free-level-1-ab', 'free');
    while (leveled.level === 1 && leveled.status !== 'gameover') {
      if (leveled.status === 'levelup') leveled = continueLevel(leveled);
      else if (leveled.status === 'playing' && leveled.targets.length > 0) leveled = clearActive(leveled);
      else leveled = step(leveled);
    }
    assert.ok(leveled.level > 1);
    assert.equal(levelClearBonus(1), 140);
  });
});

describe('scoring formulas', () => {
  it('calculates clear score, accuracy, and words per minute', () => {
    assert.equal(
      clearScore({ text: 'cat', level: 1, progressX: 1, clearMs: 0, combo: 1 }),
      216
    );
    assert.equal(accuracyOf(8, 2), 0.8);
    assert.equal(accuracyOf(0, 0), 1);
    assert.ok(Math.abs(wordsPerMinute(50, 60000) - 10) < 0.0001);
    assert.equal(wordsPerMinute(10, 0), 0);
  });
});

describe('daily challenge and streaks', () => {
  it('keeps the same challenge for a UTC day', () => {
    const morning = dailyChallenge(new Date(Date.UTC(2026, 11, 7, 1, 0, 0)));
    const evening = dailyChallenge(new Date(Date.UTC(2026, 11, 7, 23, 30, 0)));
    const nextDay = dailyChallenge(new Date(Date.UTC(2026, 11, 8, 0, 0, 0)));
    assert.equal(morning.date, '2026-12-07');
    assert.equal(morning.timezone, 'UTC');
    assert.equal(morning.seed, evening.seed);
    assert.equal(morning.goal, RULES.dailyWordGoal);
    assert.notEqual(morning.seed, nextDay.seed);

    const first = Array.from({ length: morning.goal }, (_, index) =>
      wordForIndex(morning.seed, index)
    );
    const second = Array.from({ length: evening.goal }, (_, index) =>
      wordForIndex(evening.seed, index)
    );
    assert.deepEqual(first, second);
    const opening = first[0];
    assert.ok(opening);
    assert.ok(opening.length <= 4);
  });

  it('increments a streak once per UTC date and keeps the best', () => {
    const first = recordDailyCompletion(
      { current: 0, best: 0, lastCompletedUtc: null },
      '2026-12-07'
    );
    assert.equal(first.incremented, true);
    assert.equal(first.state.current, 1);
    const repeat = recordDailyCompletion(first.state, '2026-12-07');
    assert.equal(repeat.incremented, false);
    assert.equal(repeat.state.current, 1);
    const next = recordDailyCompletion(repeat.state, '2026-12-08');
    assert.equal(next.state.current, 2);
    assert.equal(next.state.best, 2);
    const gap = recordDailyCompletion(next.state, '2026-12-10');
    assert.equal(gap.state.current, 1);
    assert.equal(gap.state.best, 2);
  });

  it('persists best scores without inventing players or repeat streak credit', () => {
    const base: RunInput = {
      userId: 't2_ada',
      username: 'ada',
      utcDate: '2026-12-07',
      mode: 'daily',
      score: 120,
      dailyComplete: true,
    };
    const first = applyRun(emptyRecords(), base);
    assert.equal(first.streakIncremented, true);
    assert.equal(first.profile.streak, 1);
    assert.equal(first.records.daily.t2_ada, 120);
    assert.equal(first.records.allTime.t2_ada, 120);

    const replay = applyRun(first.records, { ...base, score: 80 });
    assert.equal(replay.streakIncremented, false);
    assert.equal(replay.profile.streak, 1);
    assert.equal(replay.records.daily.t2_ada, 120);

    const better = applyRun(replay.records, { ...base, score: 200 });
    assert.equal(better.records.daily.t2_ada, 200);
    assert.equal(better.profile.streak, 1);
    assert.equal(better.profile.bestStreak, 1);

    const tomorrow = applyRun(better.records, { ...base, utcDate: '2026-12-08', score: 50 });
    assert.equal(tomorrow.profile.streak, 2);
    assert.equal(tomorrow.profile.bestStreak, 2);

    const free = applyRun(emptyRecords(), {
      ...base,
      mode: 'free',
      score: 90,
      dailyComplete: false,
      awardStreak: true,
    });
    assert.equal(free.profile.streak, 1);
    assert.equal(free.profile.lastDailyUtc, null);
    assert.equal(free.records.daily.t2_ada, undefined);
    assert.equal(free.records.allTime.t2_ada, 90);
    const freeAgain = applyRun(free.records, {
      ...base,
      mode: 'free',
      utcDate: '2026-12-07',
      score: 10,
      dailyComplete: false,
      awardStreak: false,
    });
    assert.equal(freeAgain.profile.streak, 1);

    const zero = applyRun(emptyRecords(), { ...base, score: 0, dailyComplete: false });
    assert.deepEqual(zero.records.allTime, {});
    assert.deepEqual(zero.records.daily, {});

    const board = rankScores(better.records.allTime, better.records.profiles, 10, 't2_ada');
    assert.equal(board.length, 1);
    assert.equal(board[0]?.username, 'ada');
    assert.equal(board[0]?.you, true);
    assert.equal(board[0]?.score, 200);
  });
});

describe('score validation and orientation', () => {
  it('replays a run and rejects unfinished or forged payloads', () => {
    const seed = 'free-abc-def';
    let state = createGame(seed, 'free');
    const word = state.targets[0];
    assert.ok(word);
    const inputs: GameInput[] = [];
    for (const value of word.text) {
      inputs.push({ tick: state.tick, type: 'char', value });
      state = applyChar(state, value);
    }
    let steps = 0;
    for (let index = 0; index < 12; index += 1) {
      state = step(state);
      steps += 1;
    }
    const replayed = replayGame(seed, 'free', inputs, steps);
    assert.equal(replayed.score, state.score);
    assert.equal(replayed.wordsCleared, state.wordsCleared);

    const today = dailyChallenge(new Date(Date.UTC(2026, 11, 7)));
    const unfinished = validateSubmission(
      { mode: 'free', seed, inputs, totalTicks: steps },
      today
    );
    assert.equal(unfinished.ok, false);

    let finished = createGame(seed, 'free');
    let finishedSteps = 0;
    while (finished.status !== 'gameover' && finishedSteps < 8000) {
      finished = step(finished);
      finishedSteps += 1;
    }
    const accepted = validateSubmission(
      { mode: 'free', seed, inputs: [], totalTicks: finishedSteps },
      today
    );
    assert.equal(accepted.ok, true);
    if (accepted.ok) assert.equal(accepted.state.score, finished.score);

    const wrongDay = validateSubmission(
      { mode: 'daily', seed: 'daily:1999-01-01', inputs: [], totalTicks: finishedSteps },
      today
    );
    assert.equal(wrongDay.ok, false);

    const forged = validateSubmission(
      {
        mode: 'free',
        seed,
        inputs: [{ tick: 0, type: 'char', value: '!!' }],
        totalTicks: 1,
      },
      today
    );
    assert.equal(forged.ok, false);
    assert.equal(parseSubmission({ mode: 'nope' }), null);
    const huge = validateSubmission(
      { mode: 'free', seed, inputs: [], totalTicks: 500_000 },
      today
    );
    assert.equal(huge.ok, false);
  });

  it('keeps the railway horizontal', () => {
    const style = boardLayoutStyle();
    assert.equal(BOARD_ORIENTATION, 'horizontal');
    assert.equal(style.transform, 'none');
    assert.equal(style.writingMode, 'horizontal-tb');
    assert.equal(style.transform.includes('rotate'), false);
    const css = readFileSync(new URL('../client/index.css', import.meta.url), 'utf8');
    assert.equal(css.includes('rotate(90'), false);
    assert.equal(css.includes('writing-mode: vertical'), false);
    assert.equal(css.includes('.ct-play {'), true);
    assert.equal(css.includes('overflow: hidden'), true);
  });
});

describe('balloons and continuous levels', () => {
  it('pops a balloon only after the whole message and keeps the next one ready', () => {
    const start = createGame('free-abc-def', 'free');
    const target = start.targets[0];
    assert.ok(target);
    const partial = applyChar(start, target.text[0] ?? 'a');
    assert.equal(partial.wordsCleared, 0);
    assert.equal(partial.targets.some((item) => item.id === target.id), true);
    assert.equal(partial.targets.find((item) => item.id === target.id)?.progress, 1);

    const cleared = clearActive(start);
    assert.equal(cleared.wordsCleared, 1);
    assert.equal(cleared.targets.some((item) => item.id === target.id), false);
    assert.ok(cleared.targets.length > 0);
    assert.equal(cleared.status === 'playing' || cleared.status === 'levelup', true);
    assert.equal(cleared.level >= 1, true);
  });

  it('leaves the other balloon and its progress alone', () => {
    const state = fillTargets('free-switch-1-ab', 2);
    const current = activeTarget(state);
    const other = state.targets.find((target) => target.id !== current?.id);
    assert.ok(current && other);
    const marked = applyChar(selectTarget(state, other.id), other.text[0] ?? 'a');
    const kept = marked.targets.find((target) => target.id === other.id);
    assert.equal(kept?.progress, 1);
    const cleared = clearActive(selectTarget(marked, current.id));
    assert.equal(cleared.targets.some((target) => target.id === current.id), false);
    assert.equal(cleared.targets.find((target) => target.id === other.id)?.progress, 1);
  });

  it('advances from level 4 through level 5 and beyond without resetting', () => {
    const fourth = reachLevel('free-level-4-ab', 4);
    assert.equal(fourth.level, 4);
    assert.ok(fourth.lives > 0);
    const fifth = reachLevel('free-level-5-ab', 5);
    assert.equal(fifth.level, 5);
    assert.equal(fifth.status === 'playing' || fifth.status === 'levelup', true);
    const sixth = reachLevel('free-level-6-ab', 6);
    assert.ok(sixth.level >= 6);
    assert.ok(sixth.score > fifth.score || sixth.wordsCleared > fifth.wordsCleared);
    assert.ok(getLevelConfig(5).speed > getLevelConfig(4).speed);
    assert.ok(getLevelConfig(6).speed > getLevelConfig(5).speed);
    assert.ok(getLevelConfig(6).maxWordLength >= getLevelConfig(5).maxWordLength);
  });

  it('lists the level words and waits for continue before the next level', () => {
    let state = createGame('free-abc-def', 'free');
    const words: string[] = [];
    while (state.status === 'playing' && state.level === 1) {
      const word = activeTarget(state)?.text;
      assert.ok(word);
      words.push(word);
      state = clearActive(state);
    }
    assert.equal(state.status, 'levelup');
    assert.equal(state.level, 1);
    assert.deepEqual(state.chapters[0]?.typed, words);
    assert.deepEqual(state.chapters[0]?.missed, []);
    assert.equal(step(state), state);
    const next = continueLevel(state);
    assert.equal(next.level, 2);
    assert.equal(next.status, 'playing');
    assert.equal(next.chapters.length, 2);
    assert.deepEqual(next.chapters[0]?.typed, words);
    assert.deepEqual(next.chapters[1], { level: 2, typed: [], missed: [] });
    assert.ok(next.targets.length > 0);

    const firstMiss = untilHit(next);
    assert.equal(firstMiss.fallen.length, 1);
    assert.equal(firstMiss.chapters[1]?.missed.length, 1);
    assert.equal(firstMiss.lives, RULES.startingLives - 1);
    const secondMiss = untilHit(firstMiss);
    assert.equal(secondMiss.fallen.length, 2);
    assert.equal(secondMiss.chapters[1]?.missed.length, 2);
    assert.equal(secondMiss.status, 'playing');
  });

  it('pauses without rotating the run or dropping the active balloon', () => {
    const start = createGame('free-abc-def', 'free');
    const paused = setPaused(start, true);
    assert.equal(step(paused), paused);
    assert.equal(paused.level, 1);
    assert.equal(paused.targets.length, start.targets.length);
    assert.equal(applyChar(paused, 'a'), paused);
    assert.equal(shouldKeepTypingFocus('playing', false), true);
    assert.equal(shouldKeepTypingFocus('levelup', false), false);
    assert.equal(shouldKeepTypingFocus('playing', true), false);
    assert.equal(shouldKeepTypingFocus('gameover', false), false);
  });
});
