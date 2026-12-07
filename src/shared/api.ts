import { dailyChallenge } from './daily';
import type { RankedEntry, StoredProfile } from './records';
import { emptyProfile } from './records';

export type PublicProfile = {
  streak: number;
  bestStreak: number;
  dailyCompletedToday: boolean;
  bestFreeScore: number;
  bestDailyScore: number;
};

export type LeaderboardSnapshot = {
  daily: RankedEntry[];
  allTime: RankedEntry[];
};

export type InitResponse = {
  type: 'init';
  postId: string;
  username: string | null;
  signedIn: boolean;
  utcDate: string;
  dailySeed: string;
  dailyGoal: number;
  profile: PublicProfile;
  leaderboard: LeaderboardSnapshot;
};

export type ScoreResponse = {
  type: 'score';
  accepted: true;
  score: number;
  wordsCleared: number;
  accuracy: number;
  wordsPerMinute: number;
  bestCombo: number;
  dailyComplete: boolean;
  streakIncremented: boolean;
  yourDailyRank: number | null;
  yourAllTimeRank: number | null;
  profile: PublicProfile;
  leaderboard: LeaderboardSnapshot;
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};

export function guestInit(now = new Date()): InitResponse {
  const daily = dailyChallenge(now);
  return {
    type: 'init',
    postId: 'local',
    username: null,
    signedIn: false,
    utcDate: daily.date,
    dailySeed: daily.seed,
    dailyGoal: daily.goal,
    profile: toPublicProfile(emptyProfile(), daily.date),
    leaderboard: { daily: [], allTime: [] },
  };
}

export function toPublicProfile(profile: StoredProfile, utcDate: string): PublicProfile {
  return {
    streak: profile.streak,
    bestStreak: profile.bestStreak,
    dailyCompletedToday: profile.lastDailyUtc === utcDate,
    bestFreeScore: profile.bestFreeScore,
    bestDailyScore: profile.bestDailyScore,
  };
}

export function isInitResponse(value: unknown): value is InitResponse {
  if (!isRecord(value) || value.type !== 'init') return false;
  if (typeof value.utcDate !== 'string' || typeof value.dailySeed !== 'string') return false;
  if (typeof value.signedIn !== 'boolean' || typeof value.dailyGoal !== 'number') return false;
  const profile = value.profile;
  const leaderboard = value.leaderboard;
  if (!isRecord(profile) || !isRecord(leaderboard)) return false;
  return Array.isArray(leaderboard.daily) && Array.isArray(leaderboard.allTime);
}

export type LeaderboardResponse = {
  type: 'leaderboard';
  utcDate: string;
  leaderboard: LeaderboardSnapshot;
};

export function isLeaderboardResponse(value: unknown): value is LeaderboardResponse {
  if (!isRecord(value) || value.type !== 'leaderboard') return false;
  const leaderboard = value.leaderboard;
  if (!isRecord(leaderboard)) return false;
  return Array.isArray(leaderboard.daily) && Array.isArray(leaderboard.allTime);
}

export function isScoreResponse(value: unknown): value is ScoreResponse {
  if (!isRecord(value) || value.type !== 'score') return false;
  return value.accepted === true && typeof value.score === 'number';
}

export function errorMessage(value: unknown): string | null {
  if (!isRecord(value) || value.status !== 'error') return null;
  return typeof value.message === 'string' ? value.message : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
