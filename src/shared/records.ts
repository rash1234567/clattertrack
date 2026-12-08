import type { GameMode } from './game/types';
import { recordDailyCompletion } from './streak';

export type StoredProfile = {
  username: string | null;
  streak: number;
  bestStreak: number;
  lastDailyUtc: string | null;
  lastStreakUtc: string | null;
  bestFreeScore: number;
  bestDailyScore: number;
};

export type ScoreMap = Record<string, number>;

export type SavedRecords = {
  profiles: Record<string, StoredProfile>;
  allTime: ScoreMap;
  daily: ScoreMap;
};

export type RunInput = {
  userId: string;
  username: string | null;
  utcDate: string;
  mode: GameMode;
  score: number;
  dailyComplete: boolean;
  /** Set by the server when this UTC day has not already raised the streak. */
  awardStreak?: boolean;
};

export type RunResult = {
  records: SavedRecords;
  profile: StoredProfile;
  streakIncremented: boolean;
  allTimeScore: number | null;
  dailyScore: number | null;
};

export type RankedEntry = {
  rank: number;
  userId: string;
  username: string | null;
  score: number;
  you: boolean;
};

export function emptyProfile(): StoredProfile {
  return {
    username: null,
    streak: 0,
    bestStreak: 0,
    lastDailyUtc: null,
    lastStreakUtc: null,
    bestFreeScore: 0,
    bestDailyScore: 0,
  };
}

export function emptyRecords(): SavedRecords {
  return { profiles: {}, allTime: {}, daily: {} };
}

export function profileFromFields(fields: Record<string, string>): StoredProfile {
  return {
    username: fields.username ? fields.username : null,
    streak: readInt(fields.streak),
    bestStreak: readInt(fields.bestStreak),
    lastDailyUtc: fields.lastDailyUtc ? fields.lastDailyUtc : null,
    lastStreakUtc: fields.lastStreakUtc ? fields.lastStreakUtc : null,
    bestFreeScore: readInt(fields.bestFreeScore),
    bestDailyScore: readInt(fields.bestDailyScore),
  };
}

export function profileFields(profile: StoredProfile): Record<string, string> {
  return {
    username: profile.username ?? '',
    streak: String(profile.streak),
    bestStreak: String(profile.bestStreak),
    lastDailyUtc: profile.lastDailyUtc ?? '',
    lastStreakUtc: profile.lastStreakUtc ?? '',
    bestFreeScore: String(profile.bestFreeScore),
    bestDailyScore: String(profile.bestDailyScore),
  };
}

/**
 * Updates one player's stored records.
 * A score is kept only when it is higher than the score already stored.
 * A finished run raises the streak once per UTC date. Start run counts.
 * Clearing the daily challenge is recorded separately.
 * Zero scores do not create leaderboard entries.
 */
export function applyRun(records: SavedRecords, input: RunInput): RunResult {
  const existing = records.profiles[input.userId] ?? emptyProfile();
  let profile: StoredProfile = {
    ...existing,
    username: input.username ?? existing.username,
  };
  let streakIncremented = false;
  const awardStreak = input.awardStreak ?? (input.mode === 'daily' && input.dailyComplete);

  if (awardStreak) {
    const streak = recordDailyCompletion(
      {
        current: profile.streak,
        best: profile.bestStreak,
        lastCompletedUtc: profile.lastStreakUtc,
      },
      input.utcDate
    );
    profile = {
      ...profile,
      streak: streak.state.current,
      bestStreak: streak.state.best,
      lastStreakUtc: streak.state.lastCompletedUtc,
    };
    streakIncremented = streak.incremented;
  }

  if (input.mode === 'daily' && input.dailyComplete) {
    profile = { ...profile, lastDailyUtc: input.utcDate };
  }

  const allTime = { ...records.allTime };
  const daily = { ...records.daily };
  let allTimeScore: number | null = null;
  let dailyScore: number | null = null;

  if (input.score > 0) {
    const previousAll = allTime[input.userId] ?? 0;
    if (input.score > previousAll) {
      allTime[input.userId] = input.score;
      allTimeScore = input.score;
    }
    if (input.mode === 'free' && input.score > profile.bestFreeScore) {
      profile = { ...profile, bestFreeScore: input.score };
    }
    if (input.mode === 'daily') {
      const previousDaily = daily[input.userId] ?? 0;
      if (input.score > previousDaily) {
        daily[input.userId] = input.score;
        dailyScore = input.score;
      }
      if (input.score > profile.bestDailyScore) {
        profile = { ...profile, bestDailyScore: input.score };
      }
    }
  }

  return {
    records: {
      profiles: { ...records.profiles, [input.userId]: profile },
      allTime,
      daily,
    },
    profile,
    streakIncremented,
    allTimeScore,
    dailyScore,
  };
}

export function rankScores(
  scores: ScoreMap,
  profiles: Record<string, StoredProfile>,
  limit: number,
  you: string | null
): RankedEntry[] {
  const rows: { userId: string; score: number }[] = [];
  for (const [userId, score] of Object.entries(scores)) {
    if (score > 0) rows.push({ userId, score });
  }
  rows.sort((a, b) => b.score - a.score || a.userId.localeCompare(b.userId));
  return rows.slice(0, limit).map((row, index) => ({
    rank: index + 1,
    userId: row.userId,
    username: profiles[row.userId]?.username ?? null,
    score: row.score,
    you: you !== null && row.userId === you,
  }));
}

function readInt(value: string | undefined): number {
  if (!value) return 0;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}
