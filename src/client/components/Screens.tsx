import type { InitResponse } from '../../shared/api';
import { GAME_DESCRIPTION, GAME_TITLE } from '../../shared/copy';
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
      <p className="ct-lede">{GAME_DESCRIPTION}</p>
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
      <p className="ct-help">
        Type the glowing balloon. Tab, the arrow keys, 1–3, or a tap switches targets.
        Escape pauses. The railway stays horizontal.
      </p>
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
        Clear {init?.dailyGoal ?? 18} messages on {init?.utcDate ?? 'today'}. Every player shares this
        challenge until 00:00 UTC. Finishing it once raises your streak. Playing it again the same
        UTC day does not.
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
        Names come from signed-in Reddit accounts. Empty boards stay empty until someone finishes a
        run.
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
  const tally = game.chapters.reduce(
    (sum, chapter) => ({
      typed: sum.typed + chapter.typed.length,
      missed: sum.missed + chapter.missed.length,
    }),
    { typed: 0, missed: 0 }
  );
  return (
    <div className="ct-overlay" role="dialog" aria-label={won ? 'Daily challenge complete' : 'Game over'}>
      <div className="ct-card">
        <p className="ct-kicker">{won ? 'Line clear' : 'Wreck'}</p>
        <h2>{won ? 'You made the daily' : 'Game over'}</h2>
        {won ? null : (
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
          <span>Messages {game.wordsCleared}</span>
        </div>
        <p className="ct-notice">{saveMessage(save, won)}</p>
        <div className="ct-actions">
          <button type="button" className="ct-btn" onClick={onRestart}>
            Play again
          </button>
          <button type="button" className="ct-btn ct-btn-alt" onClick={onDaily}>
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
    const streak = save.result.streakIncremented
      ? ` Streak is now ${save.result.profile.streak}.`
      : won
        ? ' This UTC day was already counted.'
        : '';
    return `Saved score ${save.result.score}.${streak}`;
  }
  return 'Finish the run to record a score.';
}
