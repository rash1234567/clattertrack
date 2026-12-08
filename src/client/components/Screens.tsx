import { showToast } from '@devvit/web/client';
import type { InitResponse } from '../../shared/api';
import { GAME_TITLE } from '../../shared/copy';
import { clearsToAdvance, RULES } from '../../shared/difficulty';
import { accuracyOf, wordsPerMinute } from '../../shared/scoring';
import type { GameState } from '../../shared/game/types';
import { boardLayoutStyle } from '../../shared/layout';
import type { RankedEntry } from '../../shared/records';
import type { SaveState } from '../hooks/useGameSession';
import { formatWpm, percent, playerLabel, redditName } from '../labels';
import { Locomotive } from './Art';

type HomeProps = {
  init: InitResponse | null;
  notice: string | null;
  muted: boolean;
  onFree: () => void;
  onDaily: () => void;
  onBoard: () => void;
  onMute: () => void;
};

export function HomeScreen({ init, notice, muted, onFree, onDaily, onBoard, onMute }: HomeProps) {
  const profile = init?.profile;
  return (
    <section className="ct-screen">
      <PreviewRailway />
      <p className="ct-kicker">Night express</p>
      <h1>{GAME_TITLE}</h1>
      <p className="ct-lede">
        Type each balloon. Just type the letters — no Enter. Today is{' '}
        {init?.utcDate ?? 'the UTC date'}.
      </p>
      {notice ? <p className="ct-notice">{notice}</p> : null}
      <div className="ct-streaks">
        <span>Streak {profile?.streak ?? 0}</span>
        <span>Best {profile?.bestStreak ?? 0}</span>
        <span>{playerLabel(init?.username ?? null, init?.signedIn ?? false)}</span>
      </div>
      <div className="ct-actions">
        <button type="button" className="ct-btn" onClick={onFree}>
          Start run
        </button>
        <button type="button" className="ct-btn ct-btn-alt" onClick={onDaily}>
          Daily challenge
        </button>
        <button type="button" className="ct-btn ct-btn-ghost" onClick={onBoard}>
          Leaderboard
        </button>
        <button
          type="button"
          className="ct-btn ct-btn-ghost"
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          aria-pressed={muted}
          onClick={onMute}
        >
          {muted ? 'Sound off' : 'Sound on'}
        </button>
      </div>
    </section>
  );
}

export function DailyScreen({
  init,
  onStart,
  onBack,
}: {
  init: InitResponse | null;
  onStart: () => void;
  onBack: () => void;
}) {
  return (
    <section className="ct-screen">
      <PreviewRailway />
      <p className="ct-kicker">UTC daily</p>
      <h1>Today’s line</h1>
      <p className="ct-lede">
        Clear {init?.dailyGoal ?? 18} messages on {init?.utcDate ?? 'today'}. Everyone shares this
        line until 00:00 UTC. One finished run each UTC day raises your streak.
      </p>
      <div className="ct-streaks">
        <span>Streak {init?.profile.streak ?? 0}</span>
        <span>Best {init?.profile.bestStreak ?? 0}</span>
        <span>{init?.profile.dailyCompletedToday ? 'Cleared today' : 'Not cleared yet'}</span>
      </div>
      <div className="ct-actions">
        <button type="button" className="ct-btn" onClick={onStart}>
          Ride today’s challenge
        </button>
        <button type="button" className="ct-btn ct-btn-ghost" onClick={onBack}>
          Back
        </button>
      </div>
    </section>
  );
}

export function LeaderboardScreen({
  init,
  onBack,
  onRefresh,
}: {
  init: InitResponse | null;
  onBack: () => void;
  onRefresh: () => void;
}) {
  return (
    <section className="ct-screen">
      <p className="ct-kicker">Reddit Redis · {init?.utcDate}</p>
      <h1>Leaderboard</h1>
      <p className="ct-lede">
        Only signed-in players who finish a run with a score above 0 appear. Guests can play, but
        they are not listed. Today is daily-mode scores for this UTC date. All time is any mode.
      </p>
      <div className="ct-boards">
        <Board title="Today" rows={init?.leaderboard.daily ?? []} />
        <Board title="All time" rows={init?.leaderboard.allTime ?? []} />
      </div>
      <div className="ct-actions">
        <button type="button" className="ct-btn ct-btn-alt" onClick={onRefresh}>
          Refresh
        </button>
        <button type="button" className="ct-btn ct-btn-ghost" onClick={onBack}>
          Back
        </button>
      </div>
    </section>
  );
}

export function LevelContinueOverlay({
  game,
  onContinue,
}: {
  game: GameState;
  onContinue: () => void;
}) {
  const nextLevel = game.level + 1;
  const current = game.chapters[game.chapters.length - 1];
  const typed = current?.typed.length ?? 0;
  const missed = current?.missed.length ?? 0;
  const faced = typed + missed;
  const goal = clearsToAdvance(game.level);
  return (
    <div className="ct-overlay" role="dialog" aria-label={`Level ${game.level} complete`}>
      <Confetti />
      <div className="ct-card">
        <p className="ct-kicker">Level {game.level} clear</p>
        <h2>
          You typed {typed} out of {faced}
        </h2>
        <p className="ct-lede">
          A level ends after you type {goal} messages. It is not a timer. You missed {missed}.
          Level {nextLevel} adds to this list.
        </p>
        <div
          className="ct-chapters"
          ref={(node) => {
            if (node) node.scrollTop = node.scrollHeight;
          }}
        >
          {game.chapters.map((chapter) => (
            <section key={chapter.level}>
              <p className="ct-kicker">Level {chapter.level}</p>
              <ul className="ct-word-list">
                {chapter.typed.map((word, index) => (
                  <li key={`${chapter.level}-typed-${word}-${index}`}>{word}</li>
                ))}
                {chapter.missed.map((word, index) => (
                  <li key={`${chapter.level}-missed-${word}-${index}`} className="ct-missed">
                    {word}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <button type="button" className="ct-btn" onClick={onContinue} autoFocus>
          Continue to Level {nextLevel}
        </button>
      </div>
    </div>
  );
}

const CONFETTI = ['#ffd36a', '#ff8fab', '#7eecc8', '#b9a0ff', '#fff4e4', '#ff7a32'];

function Confetti() {
  return (
    <div className="ct-confetti" aria-hidden="true">
      {CONFETTI.concat(CONFETTI, CONFETTI).map((color, index) => (
        <i
          key={`${color}-${index}`}
          style={{
            left: `${(index * 17) % 100}%`,
            animationDelay: `${(index % 6) * 0.14}s`,
            background: color,
          }}
        />
      ))}
    </div>
  );
}

export function PauseOverlay({
  onResume,
  onRestart,
  onHome,
}: {
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}) {
  return (
    <div className="ct-overlay" role="dialog" aria-label="Paused">
      <div className="ct-card">
        <p className="ct-kicker">Hold the line</p>
        <h2>Paused</h2>
        <div className="ct-actions">
          <button type="button" className="ct-btn" onClick={onResume}>
            Resume
          </button>
          <button type="button" className="ct-btn ct-btn-alt" onClick={onRestart}>
            Restart
          </button>
          <button type="button" className="ct-btn ct-btn-ghost" onClick={onHome}>
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

export function GameOverOverlay({
  game,
  save,
  onRestart,
  onDaily,
  onBoard,
  onHome,
}: {
  game: GameState;
  save: SaveState;
  onRestart: () => void;
  onDaily: () => void;
  onBoard: () => void;
  onHome: () => void;
}) {
  const won = game.status === 'victory';
  const dailyGoal = game.dailyGoal > 0 ? game.dailyGoal : RULES.dailyWordGoal;
  const tally = game.chapters.reduce(
    (sum, chapter) => ({
      typed: sum.typed + chapter.typed.length,
      missed: sum.missed + chapter.missed.length,
    }),
    { typed: 0, missed: 0 }
  );
  const shareText = won
    ? `ClatterTrack daily clear · score ${game.score}`
    : game.mode === 'daily'
      ? `ClatterTrack daily · ${game.wordsCleared} of ${dailyGoal} · score ${game.score}`
      : `ClatterTrack · score ${game.score} · level ${game.level}`;

  const copyScore = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('Score copied. Paste it in a comment.');
    } catch {
      showToast('Could not copy. Write your score in a comment.');
    }
  };

  return (
    <div className="ct-overlay" role="dialog" aria-label={won ? 'Daily challenge complete' : 'Game over'}>
      <div className="ct-card">
        <p className="ct-kicker">{won ? 'Line clear' : 'Wreck'}</p>
        <h2>{won ? 'You made the daily' : 'Game over'}</h2>
        {game.mode === 'daily' && !won ? (
          <p className="ct-lede">
            {game.wordsCleared} of {dailyGoal} messages. Try again today, or come back tomorrow for a
            new line.
          </p>
        ) : null}
        {won ? null : game.mode === 'daily' ? null : (
          <p className="ct-lede">
            You typed {tally.typed} and missed {tally.missed} out of {tally.typed + tally.missed}. The
            train stops after {RULES.startingLives} missed balloons.
          </p>
        )}
        <div className="ct-stats">
          <span>Score {game.score}</span>
          <span>Level {game.level}</span>
          <span>Best combo {game.bestCombo}x</span>
          <span>Accuracy {percent(accuracyOf(game.correctChars, game.incorrectChars))}</span>
          <span>WPM {formatWpm(wordsPerMinute(game.correctChars, game.elapsedMs))}</span>
          <span>
            {game.mode === 'daily'
              ? `${game.wordsCleared} of ${dailyGoal}`
              : `Messages ${game.wordsCleared}`}
          </span>
        </div>
        <p className="ct-lede">
          The score rides on the combo. A wrong key or a missed balloon resets it, and a wrong key
          also costs {RULES.typoPenalty} points.
        </p>
        <p className="ct-notice">{saveMessage(save, won)}</p>
        <div className="ct-actions">
          <button type="button" className="ct-btn" onClick={onRestart}>
            Play again
          </button>
          <button type="button" className="ct-btn ct-btn-alt" onClick={() => void copyScore()}>
            Copy score
          </button>
          <button type="button" className="ct-btn ct-btn-ghost" onClick={onDaily}>
            Daily
          </button>
          <button type="button" className="ct-btn ct-btn-ghost" onClick={onBoard}>
            Leaderboard
          </button>
          <button type="button" className="ct-btn ct-btn-ghost" onClick={onHome}>
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

function Board({ title, rows }: { title: string; rows: RankedEntry[] }) {
  return (
    <div className="ct-board-list">
      <h2>{title}</h2>
      {rows.length === 0 ? <p>No scores yet.</p> : null}
      <ol>
        {rows.map((row) => (
          <li key={`${title}-${row.userId}`} className={row.you ? 'ct-you' : undefined}>
            <span>{row.rank}</span>
            <span>{redditName(row.username)}</span>
            <strong>{row.score}</strong>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PreviewRailway() {
  return (
    <div className="ct-preview-rail" data-orientation="horizontal" style={boardLayoutStyle()}>
      <div className="ct-ties" />
      <Locomotive />
    </div>
  );
}

function saveMessage(save: SaveState, won: boolean): string {
  if (save.status === 'saving') return 'Saving your score…';
  if (save.status === 'error') return save.message ?? 'This score was not saved.';
  if (save.status === 'saved' && save.result) {
    if (save.result.score <= 0) return 'A score of 0 is not listed.';
    const streak = save.result.streakIncremented
      ? ` Streak is now ${save.result.profile.streak}.`
      : won
        ? ' This UTC day was already counted.'
        : '';
    return `Saved score ${save.result.score}.${streak}`;
  }
  return 'Finish the run to record a score.';
}
