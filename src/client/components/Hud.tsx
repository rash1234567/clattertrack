import { RULES } from '../../shared/difficulty';
import { accuracyOf, wordsPerMinute } from '../../shared/scoring';
import type { GameState } from '../../shared/game/types';
import { formatWpm, percent } from '../labels';

type HudProps = {
  game: GameState;
  muted: boolean;
  onPause: () => void;
  onResume: () => void;
  onMute: () => void;
};

export function Hud({ game, muted, onPause, onResume, onMute }: HudProps) {
  const finished = game.status === 'gameover' || game.status === 'victory';
  return (
    <header className="ct-hud">
      <Stat label="Score" value={String(game.score)} />
      <Stat label="Level" value={String(game.level)} />
      <div className="ct-stat">
        <span>Lives</span>
        <strong aria-label={`${game.lives} lives remaining`}>
          {Array.from({ length: RULES.startingLives }, (_, index) => (
            <span key={index} className={index < game.lives ? 'ct-heart' : 'ct-heart ct-heart-off'} aria-hidden="true">
              ♥
            </span>
          ))}
        </strong>
      </div>
      <Stat label="Combo" value={`${game.combo}x`} hot={game.combo >= 2} />
      <Stat label="Accuracy" value={percent(accuracyOf(game.correctChars, game.incorrectChars))} />
      <Stat label="WPM" value={formatWpm(wordsPerMinute(game.correctChars, game.elapsedMs))} />
      <div className="ct-hud-actions">
        <button
          type="button"
          className="ct-icon-btn"
          aria-label={game.paused ? 'Resume game' : 'Pause game'}
          onClick={game.paused ? onResume : onPause}
          disabled={finished}
        >
          {game.paused ? 'Resume' : 'Pause'}
        </button>
        <button
          type="button"
          className="ct-icon-btn"
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          aria-pressed={muted}
          onClick={onMute}
        >
          {muted ? 'Sound off' : 'Sound on'}
        </button>
      </div>
    </header>
  );
}

function Stat({ label, value, hot = false }: { label: string; value: string; hot?: boolean }) {
  return (
    <div className={hot ? 'ct-stat ct-stat-hot' : 'ct-stat'}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
