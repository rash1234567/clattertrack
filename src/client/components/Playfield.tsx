import { useEffect, useRef, useState, type RefObject } from 'react';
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

type Pop = {
  id: number;
  x: number;
  lane: number;
};

const LANES = 3;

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
  const [pops, setPops] = useState<Pop[]>([]);
  const previousTargets = useRef<Target[]>(game.targets);
  const clearedCount = useRef(game.wordsCleared);

  useEffect(() => {
    const previous = previousTargets.current;
    const popped = game.wordsCleared > clearedCount.current;
    if (popped) {
      const gone = previous.filter((target) => !game.targets.some((item) => item.id === target.id));
      if (gone.length > 0) {
        setPops(gone.map((target) => ({ id: target.id, x: target.x, lane: target.lane })));
      }
    }
    previousTargets.current = game.targets;
    clearedCount.current = game.wordsCleared;
  }, [game]);

  useEffect(() => {
    if (pops.length === 0) return;
    const timer = window.setTimeout(() => setPops([]), 460);
    return () => window.clearTimeout(timer);
  }, [pops]);

  return (
    <div className="ct-field" data-status={game.status}>
      <div className="ct-board-fit">
        <div
          className="ct-board"
          data-orientation="horizontal"
          data-moving={moving ? 'true' : 'false'}
          style={boardLayoutStyle()}
        >
          <div className="ct-sky" />
          <div className="ct-moon" />
          <div className="ct-stars" aria-hidden="true" />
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
            <Balloon
              key={target.id}
              target={target}
              active={target.id === game.activeTargetId}
              onSelect={onSelect}
            />
          ))}
          {pops.map((pop) => (
            <div
              key={`pop-${pop.id}`}
              className="ct-pop"
              style={balloonPosition(pop.x, pop.lane)}
              aria-hidden="true"
            >
              <span className="ct-pop-puff" />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
          ))}
        </div>
      </div>

      <div className="ct-dock">
        <label className="ct-typebox" htmlFor="ct-input">
          <span className="ct-type-label">Type here</span>
          <span className="ct-progress">
            {current ? <ProgressText target={current} caret /> : <span className="ct-rest">the balloon message</span>}
          </span>
        </label>
        <input
          id="ct-input"
          ref={inputRef}
          className="ct-input"
          aria-label={
            current ? `Type the active message: ${current.text}` : 'Type the active message'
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
        <div className="ct-slots" role="group" aria-label="Incoming messages">
          {Array.from({ length: LANES }, (_, index) => {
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
                <ProgressText target={target} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ProgressText({ target, caret = false }: { target: Target; caret?: boolean }) {
  return (
    <>
      <span className="ct-done">{target.text.slice(0, target.progress)}</span>
      {caret ? <span className="ct-caret" aria-hidden="true" /> : null}
      <span className="ct-rest">{target.text.slice(target.progress)}</span>
    </>
  );
}

function Balloon({
  target,
  active,
  onSelect,
}: {
  target: Target;
  active: boolean;
  onSelect: (targetId: number) => void;
}) {
  const tone = target.id % 4;
  const urgent = target.x < 0.28;
  const className = [
    'ct-balloon',
    `ct-tone-${tone}`,
    active ? 'ct-balloon-active' : '',
    urgent ? 'ct-balloon-urgent' : '',
  ]
    .filter((name) => name.length > 0)
    .join(' ');

  return (
    <button
      type="button"
      className={className}
      style={balloonPosition(target.x, target.lane)}
      aria-label={`${active ? 'Active message' : 'Message'}: ${target.text}`}
      aria-pressed={active}
      onClick={() => onSelect(target.id)}
    >
      <span className="ct-balloon-body">
        <ProgressText target={target} />
      </span>
    </button>
  );
}

function balloonPosition(x: number, lane: number): { left: string; top: string } {
  return {
    left: `${48 + x * 48}%`,
    top: `${10 + lane * 16}%`,
  };
}
