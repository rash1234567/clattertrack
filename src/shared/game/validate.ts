import type { DailyChallenge } from '../daily';
import { replayGame } from './engine';
import type { GameInput, GameMode, GameState } from './types';

const MAX_TICKS = 40_000;
const MAX_INPUTS = 8_000;
const FREE_SEED = /^free-[a-z0-9]+-[a-z0-9]+$/;
const CHAR_PATTERN = /^[a-zA-Z '-]$/;

export type Submission = {
  mode: GameMode;
  seed: string;
  inputs: GameInput[];
  totalTicks: number;
};

export type ValidationResult =
  | { ok: true; state: GameState }
  | { ok: false; reason: string };

export function parseSubmission(value: unknown): Submission | null {
  if (!isRecord(value)) return null;
  const mode = value.mode;
  const seed = value.seed;
  const totalTicks = value.totalTicks;
  const inputs = value.inputs;
  if (mode !== 'free' && mode !== 'daily') return null;
  if (typeof seed !== 'string') return null;
  if (typeof totalTicks !== 'number') return null;
  if (!Array.isArray(inputs)) return null;

  const parsed: GameInput[] = [];
  for (const input of inputs) {
    const next = parseInput(input);
    if (!next) return null;
    parsed.push(next);
  }
  return { mode, seed, totalTicks, inputs: parsed };
}

/**
 * The server trusts a replay of the submitted inputs, not a client-sent score.
 * A crafted log can still describe a legal run. Devvit does not provide a
 * hidden authoritative game server, so this is the check the platform allows.
 */
export function validateSubmission(
  submission: Submission,
  today: DailyChallenge
): ValidationResult {
  if (
    !Number.isInteger(submission.totalTicks) ||
    submission.totalTicks < 0 ||
    submission.totalTicks > MAX_TICKS
  ) {
    return { ok: false, reason: 'That run duration is not valid.' };
  }
  if (submission.inputs.length > MAX_INPUTS) {
    return { ok: false, reason: 'That run has too many inputs.' };
  }
  if (submission.mode === 'daily' && submission.seed !== today.seed) {
    return { ok: false, reason: 'This daily challenge is not the current UTC challenge.' };
  }
  if (submission.mode === 'free' && !FREE_SEED.test(submission.seed)) {
    return { ok: false, reason: 'That free-play seed is not valid.' };
  }

  for (const input of submission.inputs) {
    if (!Number.isInteger(input.tick) || input.tick < 0 || input.tick > submission.totalTicks) {
      return { ok: false, reason: 'An input is outside the run.' };
    }
    if (input.type === 'char') {
      if (input.value.length !== 1 || !CHAR_PATTERN.test(input.value)) {
        return { ok: false, reason: 'An input contains an invalid character.' };
      }
    } else if (input.type === 'select') {
      if (!Number.isInteger(input.targetId) || input.targetId <= 0) {
        return { ok: false, reason: 'An input selects an invalid message.' };
      }
    }
  }

  const state = replayGame(
    submission.seed,
    submission.mode,
    submission.inputs,
    submission.totalTicks
  );
  if (state.status !== 'gameover' && state.status !== 'victory') {
    return { ok: false, reason: 'Only a finished run can be saved.' };
  }
  return { ok: true, state };
}

function parseInput(value: unknown): GameInput | null {
  if (!isRecord(value) || typeof value.tick !== 'number') return null;
  if (value.type === 'char' && typeof value.value === 'string') {
    return { tick: value.tick, type: 'char', value: value.value };
  }
  if (value.type === 'select' && typeof value.targetId === 'number') {
    return { tick: value.tick, type: 'select', targetId: value.targetId };
  }
  if (value.type === 'continue') return { tick: value.tick, type: 'continue' };
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
