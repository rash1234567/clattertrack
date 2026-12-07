import { context, reddit } from '@devvit/web/server';
import { Hono } from 'hono';
import type { ErrorResponse, InitResponse, LeaderboardResponse, ScoreResponse } from '../../shared/api';
import { guestInit, toPublicProfile } from '../../shared/api';
import { dailyChallenge } from '../../shared/daily';
import { accuracyOf, wordsPerMinute } from '../../shared/scoring';
import { parseSubmission, validateSubmission } from '../../shared/game/validate';
import {
  allTimeBoardKey,
  blankProfile,
  dailyBoardKey,
  persistRun,
  readLeaderboard,
  readProfile,
  readRank,
} from '../services/storage';

type Identity = {
  userId: string | null;
  username: string | null;
};

export const api = new Hono();

api.get('/init', async (c) => {
  if (!context.postId) {
    return c.json<InitResponse>(guestInit());
  }

  try {
    const today = dailyChallenge(new Date());
    const identity = await readIdentity();
    const stored = identity.userId ? await readProfile(identity.userId) : blankProfile();
    const leaderboard = await readLeaderboard(today.date, identity.userId);
    return c.json<InitResponse>({
      type: 'init',
      postId: context.postId,
      username: identity.username,
      signedIn: identity.userId !== null,
      utcDate: today.date,
      dailySeed: today.seed,
      dailyGoal: today.goal,
      profile: toPublicProfile(stored, today.date),
      leaderboard,
    });
  } catch (error) {
    console.error('ClatterTrack init failed', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Saved scores could not be loaded.' },
      500
    );
  }
});

api.get('/leaderboard', async (c) => {
  try {
    const today = dailyChallenge(new Date());
    const identity = await readIdentity();
    const leaderboard = await readLeaderboard(today.date, identity.userId);
    const response: LeaderboardResponse = {
      type: 'leaderboard',
      utcDate: today.date,
      leaderboard,
    };
    return c.json(response);
  } catch (error) {
    console.error('ClatterTrack leaderboard failed', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The leaderboard could not be loaded.' },
      500
    );
  }
});

api.post('/score', async (c) => {
  const identity = await readIdentity();
  if (!identity.userId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Sign in to Reddit to save this score.' },
      401
    );
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json<ErrorResponse>({ status: 'error', message: 'The score payload was unreadable.' }, 400);
  }

  const submission = parseSubmission(body);
  if (!submission) {
    return c.json<ErrorResponse>({ status: 'error', message: 'The score payload was invalid.' }, 400);
  }

  const today = dailyChallenge(new Date());
  const validated = validateSubmission(submission, today);
  if (!validated.ok) {
    return c.json<ErrorResponse>({ status: 'error', message: validated.reason }, 400);
  }

  try {
    const saved = await persistRun({
      userId: identity.userId,
      username: identity.username,
      utcDate: today.date,
      mode: validated.state.mode,
      score: validated.state.score,
      dailyComplete: validated.state.dailyComplete,
    });
    const [leaderboard, yourDailyRank, yourAllTimeRank] = await Promise.all([
      readLeaderboard(today.date, identity.userId),
      readRank(dailyBoardKey(today.date), identity.userId),
      readRank(allTimeBoardKey(), identity.userId),
    ]);
    const response: ScoreResponse = {
      type: 'score',
      accepted: true,
      score: validated.state.score,
      wordsCleared: validated.state.wordsCleared,
      accuracy: accuracyOf(validated.state.correctChars, validated.state.incorrectChars),
      wordsPerMinute: wordsPerMinute(validated.state.correctChars, validated.state.elapsedMs),
      bestCombo: validated.state.bestCombo,
      dailyComplete: validated.state.dailyComplete,
      streakIncremented: saved.streakIncremented,
      yourDailyRank,
      yourAllTimeRank,
      profile: saved.profile,
      leaderboard,
    };
    return c.json(response);
  } catch (error) {
    console.error('ClatterTrack score save failed', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'The score could not be saved.' },
      500
    );
  }
});

async function readIdentity(): Promise<Identity> {
  const userId = context.userId ?? null;
  const fromContext = context.username ?? null;
  if (fromContext || !userId) {
    return { userId, username: fromContext };
  }
  try {
    const username = await reddit.getCurrentUsername();
    return { userId, username: username ?? null };
  } catch (error) {
    console.error('ClatterTrack username lookup failed', error);
    return { userId, username: null };
  }
}
