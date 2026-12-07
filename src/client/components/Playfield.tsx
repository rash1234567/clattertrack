import type { RefObject } from 'react';
import { activeTarget } from '../../shared/game/engine';
import type { GameState, Target } from '../../shared/game/types';
import { boardLayoutStyle } from '../../shared/layout';
import { Locomotive } from './Art';

type PlayfieldProps = {
  game: GameState;
  inputRef: RefObject<HTMLInputElement | null>;
  onType: (value: string) => void;
  onSelect: (targetId: number) => void;
  onCycle: (direction: 1 | -1) => void;
  onSlot: (slot: number) => void;
  onPause: () => void;
  onResume: () => void;
};

export function Playfield({
  game,
  inputRef,
  onType,
  onSelect,
  onCycle,
  onSlot,
  onPause,
  onResume,
}: PlayfieldProps) {
  const moving = game.status === 'playing' && !game.paused;
  const current = activeTarget(game);
  const ordered = [...game.targets].sort((a, b) => a.lane - b.lane || a.id - b.id);

  return (
    <div className="ct-field">
      <div
        className="ct-board"
        data-orientation="horizontal"
        data-moving={moving ? 'true' : 'false'}
        style={boardLayoutStyle()}
      >
        <div className="ct-sky" />
        <div className="ct-moon" />
        <div className="ct-hills" />
        <div className="ct-ballast">
          <div className="ct-ties" />
          <div className="ct-rail ct-rail-a" />
          <div className="ct-rail ct-rail-b" />
        </div>
        <div className={game.collisions > 0 ? 'ct-train ct-shake' : 'ct-train'} key={game.collisions}>
          <Locomotive />
        </div>
        {game.targets.map((target) => (
          <Bubble
            key={target.id}
            target={target}
            active={target.id === game.activeTargetId}
            onSelect={onSelect}
          />
        ))}
        {game.status === 'levelup' ? (
          <div className="ct-banner" role="status">
            Level {game.level}
          </div>
        ) : null}
        <div key={game.wordsCleared} className="ct-flash" />
      </div>

      <div className="ct-typing">
        <label className="ct-preview" htmlFor="ct-input">
          {current ? (
            <>
              <span className="ct-done">{current.text.slice(0, current.progress)}</span>
              <span className="ct-caret" aria-hidden="true" />
              <span className="ct-rest">{current.text.slice(current.progress)}</span>
            </>
          ) : (
            <span className="ct-rest">Waiting for the next message…</span>
          )}
        </label>
        <input
          id="ct-input"
          ref={inputRef}
          className="ct-input"
          aria-label={
            current
              ? `Type the active message: ${current.text}`
              : 'Type the active message'
          }
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          onChange={(event) => {
            const next = event.currentTarget.value;
            event.currentTarget.value = '';
            const character = Array.from(next)[0];
            if (character) onType(character);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              if (game.paused) onResume();
              else onPause();
            } else if (event.key === 'Tab' || event.key === 'ArrowDown' || event.key === 'ArrowRight') {
              event.preventDefault();
              onCycle(1);
            } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
              event.preventDefault();
              onCycle(-1);
            } else if (event.key === '1' || event.key === '2' || event.key === '3') {
              event.preventDefault();
              onSlot(Number(event.key) - 1);
            }
          }}
        />
        <p className="ct-live" aria-live="polite">
          {game.status === 'victory'
            ? 'Daily challenge complete.'
            : game.status === 'gameover'
              ? 'Game over.'
              : game.status === 'levelup'
                ? `Level ${game.level}`
                : ''}
        </p>
      </div>

      <div className="ct-slots" role="group" aria-label="Incoming messages">
        {Array.from({ length: 3 }, (_, index) => {
          const target = ordered[index];
          if (!target) {
            return <div key={`empty-${index}`} className="ct-slot ct-slot-empty" aria-hidden="true" />;
          }
          const active = target.id === game.activeTargetId;
          return (
            <button
              key={target.id}
              type="button"
              className={active ? 'ct-slot ct-slot-active' : 'ct-slot'}
              aria-pressed={active}
              aria-label={`Select message ${index + 1}: ${target.text}`}
              onClick={() => onSelect(target.id)}
            >
              <span className="ct-kicker">{index + 1}</span>
              <span className="ct-done">{target.text.slice(0, target.progress)}</span>
              <span className="ct-rest">{target.text.slice(target.progress)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Bubble({
  target,
  active,
  onSelect,
}: {
  target: Target;
  active: boolean;
  onSelect: (targetId: number) => void;
}) {
  return (
    <button
      type="button"
      className={active ? 'ct-bubble ct-bubble-active' : 'ct-bubble'}
      style={{
        left: `${20 + target.x * 72}%`,
        top: `${8 + target.lane * 22}%`,
      }}
      aria-label={`${active ? 'Active message' : 'Message'}: ${target.text}`}
      aria-pressed={active}
      onClick={() => onSelect(target.id)}
    >
      <span className="ct-done">{target.text.slice(0, target.progress)}</span>
      <span className="ct-rest">{target.text.slice(target.progress)}</span>
    </button>
  );
}
