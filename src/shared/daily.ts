import { RULES } from './difficulty';
import { utcDateString } from './utc';

/**
 * The daily challenge is shared by every player on the same UTC date.
 * Reopening the game does not roll a new challenge until 00:00 UTC.
 */
export type DailyChallenge = {
  date: string;
  seed: string;
  goal: number;
  timezone: 'UTC';
};

export function dailyChallenge(now: Date): DailyChallenge {
  const date = utcDateString(now);
  return {
    date,
    seed: `daily:${date}`,
    goal: RULES.dailyWordGoal,
    timezone: 'UTC',
  };
}
