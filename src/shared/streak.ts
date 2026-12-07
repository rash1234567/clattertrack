import { previousUtcDate } from './utc';

/**
 * Streaks are UTC-day completions of the daily challenge.
 * Finishing the same UTC date again does not increase the streak.
 * Missing a UTC day resets the current streak the next time the player finishes.
 * The best streak is preserved.
 */
export type StreakState = {
  current: number;
  best: number;
  lastCompletedUtc: string | null;
};

export function recordDailyCompletion(
  state: StreakState,
  todayUtc: string
): { state: StreakState; incremented: boolean } {
  if (state.lastCompletedUtc === todayUtc) {
    return { state, incremented: false };
  }
  const continued = state.lastCompletedUtc === previousUtcDate(todayUtc);
  const current = continued ? state.current + 1 : 1;
  const best = Math.max(state.best, current);
  return {
    state: {
      current,
      best,
      lastCompletedUtc: todayUtc,
    },
    incremented: true,
  };
}
