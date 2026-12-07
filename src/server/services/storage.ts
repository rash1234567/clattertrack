import { redis } from '@devvit/web/server';
import type { LeaderboardSnapshot, PublicProfile } from '../../shared/api';
import { toPublicProfile } from '../../shared/api';
import type { RankedEntry, RunInput, StoredProfile } from '../../shared/records';
import {
  applyRun,
  emptyProfile,
  emptyRecords,
  profileFields,
  profileFromFields,
} from '../../shared/records';

const ALL_TIME_KEY = 'lb:alltime';

function dailyKey(utcDate: string): string {
  return `lb:daily:${utcDate}`;
}

function profileKey(userId: string): string {
  return `profile:${userId}`;
}

function claimKey(userId: string): string {
  return `daily-claim:${userId}`;
}

export async function readProfile(userId: string): Promise<StoredProfile> {
  const fields = await redis.hGetAll(profileKey(userId));
  return profileFromFields(fields);
}

export async function readLeaderboard(
  utcDate: string,
  userId: string | null
): Promise<LeaderboardSnapshot> {
  const [daily, allTime] = await Promise.all([
    readTop(dailyKey(utcDate), 10, userId),
    readTop(ALL_TIME_KEY, 10, userId),
  ]);
  return { daily, allTime };
}

export async function readRank(key: string, userId: string): Promise<number | null> {
  const [rank, count] = await Promise.all([redis.zRank(key, userId), redis.zCard(key)]);
  if (rank === undefined || count <= 0) return null;
  const score = await redis.zScore(key, userId);
  if (score === undefined || score <= 0) return null;
  return count - rank;
}

/**
 * Persists a validated run in Redis.
 * Daily streak credit is claimed once per UTC date with HSETNX.
 * Leaderboard scores replace a player's entry only when the new score is higher.
 */
export async function persistRun(
  input: RunInput
): Promise<{ profile: PublicProfile; streakIncremented: boolean }> {
  let stored = await readProfile(input.userId);
  let run = input;

  if (input.mode === 'daily' && input.dailyComplete) {
    const claim = await redis.hSetNX(claimKey(input.userId), input.utcDate, '1');
    if (claim === 0) {
      stored = await readProfile(input.userId);
      run = { ...input, dailyComplete: false };
    }
  }

  const [allTimeScore, dailyScore] = await Promise.all([
    readScore(ALL_TIME_KEY, input.userId),
    readScore(dailyKey(input.utcDate), input.userId),
  ]);
  const records = emptyRecords();
  records.profiles[input.userId] = stored;
  if (allTimeScore > 0) records.allTime[input.userId] = allTimeScore;
  if (dailyScore > 0) records.daily[input.userId] = dailyScore;

  const applied = applyRun(records, run);
  await redis.hSet(profileKey(input.userId), profileFields(applied.profile));
  if (applied.allTimeScore !== null) {
    await redis.zAdd(ALL_TIME_KEY, { member: input.userId, score: applied.allTimeScore });
  }
  if (applied.dailyScore !== null) {
    await redis.zAdd(dailyKey(input.utcDate), {
      member: input.userId,
      score: applied.dailyScore,
    });
  }

  return {
    profile: toPublicProfile(applied.profile, input.utcDate),
    streakIncremented: applied.streakIncremented,
  };
}

export function allTimeBoardKey(): string {
  return ALL_TIME_KEY;
}

export function dailyBoardKey(utcDate: string): string {
  return dailyKey(utcDate);
}

async function readTop(key: string, limit: number, userId: string | null): Promise<RankedEntry[]> {
  const count = await redis.zCard(key);
  if (count <= 0) return [];
  const rows = await redis.zRange(key, 0, limit - 1, { by: 'rank', reverse: true });
  const entries: RankedEntry[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (!row || row.score <= 0) continue;
    const profile = await readProfile(row.member);
    entries.push({
      rank: entries.length + 1,
      userId: row.member,
      username: profile.username,
      score: row.score,
      you: userId !== null && row.member === userId,
    });
  }
  return entries;
}

async function readScore(key: string, userId: string): Promise<number> {
  const score = await redis.zScore(key, userId);
  if (typeof score !== 'number' || !Number.isFinite(score) || score <= 0) return 0;
  return score;
}

export function blankProfile(): StoredProfile {
  return emptyProfile();
}
