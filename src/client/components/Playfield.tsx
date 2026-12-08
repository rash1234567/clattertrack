import { useEffect, useRef, useState, type RefObject } from 'react';
import { clearsToAdvance, trainGlideSeconds } from '../../shared/difficulty';
import { activeTarget } from '../../shared/game/engine';
import type { GameState, Target } from '../../shared/game/types';
import { boardLayoutStyle } from '../../shared/layout';
import { Locomotive } from './Art';

const TRAIN_WIDTH = 34;
const TRAIN_START = 1.5;
const TRACK_END = 96;
const TRAIN_TRAVEL = TRACK_END - TRAIN_WIDTH - TRAIN_START;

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
  const levelGoal = Math.max(1, clearsToAdvance(game.level));
  const progress = Math.min(1, game.wordsThisLevel / levelGoal);
  const trainLeft = TRAIN_START + progress * TRAIN_TRAVEL;
  const nose = trainLeft + TRAIN_WIDTH;
  const current = activeTarget(game);
  const ordered = [...game.targets].sort((a, b) => a.lane - b.lane || a.id - b.id);
  const [pops, setPops] = useState<Pop[]>([]);
  const [shake, setShake] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const previousTargets = useRef<Target[]>(game.targets);
  const clearedCount = useRef(game.wordsCleared);
  const seenHits = useRef(game.collisions);
  const seenWrong = useRef(game.incorrectChars);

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

  useEffect(() => {
    if (game.collisions <= seenHits.current) return;
    seenHits.current = game.collisions;
    setShake(false);
    const frame = window.requestAnimationFrame(() => setShake(true));
    return () => window.cancelAnimationFrame(frame);
  }, [game.collisions]);

  useEffect(() => {
    if (game.incorrectChars <= seenWrong.current) {
      seenWrong.current = game.incorrectChars;
      return;
    }
    seenWrong.current = game.incorrectChars;
    setRejecting(true);
    const timer = window.setTimeout(() => setRejecting(false), 280);
    return () => window.clearTimeout(timer);
  }, [game.incorrectChars]);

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
          <div className="ct-horizon" />
          <div className="ct-moon" />
          <div className="ct-stars" aria-hidden="true" />
          <div className="ct-hills ct-hills-far" />
          <div className="ct-hills" />
          <div className="ct-lights" aria-hidden="true" />
          <div className="ct-ballast">
            <div className="ct-ties" />
          </div>
          <div className="ct-rail ct-rail-far" />
          <div className="ct-rail ct-rail-near" />
          <div
            key={game.level}
            className={shake ? 'ct-train ct-shake' : 'ct-train'}
            data-home={game.wordsThisLevel === 0 ? 'true' : 'false'}
            style={{
              left: `${trainLeft}%`,
              transitionDuration: `${trainGlideSeconds(game.level)}s`,
            }}
            onAnimationEnd={(event) => {
              if (event.animationName === 'ct-shake') setShake(false);
            }}
          >
            <Locomotive />
            <div className="ct-wrecks">
              {game.fallen.map((item, index) => (
                <span
                  key={item.id}
                  className={`ct-fallen ct-tone-${item.id % 4}`}
                  style={{ right: `${index * 10}px`, zIndex: index + 1 }}
                >
                  <span className="ct-balloon-body">{item.text}</span>
                </span>
              ))}
            </div>
          </div>
          {game.targets.map((target) => (
            <Balloon
              key={target.id}
              target={target}
              nose={nose}
              active={target.id === game.activeTargetId}
              onSelect={onSelect}
            />
          ))}
          {pops.map((pop) => {
            const motion = balloonMotion(pop.x, pop.lane, nose);
            return (
            <div
              key={`pop-${pop.id}`}
              className="ct-pop"
              style={{ left: motion.left, top: motion.top }}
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
            );
          })}
        </div>
      </div>

      <div className="ct-dock">
        <label className={rejecting ? 'ct-typebox ct-typebox-reject' : 'ct-typebox'} htmlFor="ct-input">
          <span className="ct-type-label">Type here</span>
          <span className="ct-progress">
            {current ? <ProgressText target={current} caret /> : <span className="ct-rest">the balloon message</span>}
          </span>
        </label>
        {game.correctChars === 0 && game.status === 'playing' ? (
          <p className="ct-type-hint">Just type the letters. No Enter needed.</p>
        ) : null}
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
            for (const character of Array.from(next)) onType(character);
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
  const letters = Array.from(target.text);
  return (
    <span className="ct-word">
      {letters.map((letter, index) => {
        const shown = letter === ' ' ? '\u00a0' : letter;
        return (
          <span key={`${target.id}-${index}`} className="ct-letter-slot">
            {caret && index === target.progress ? <span className="ct-caret" aria-hidden="true" /> : null}
            <span className="ct-letter">
              <span className="ct-letter-hold" aria-hidden="true">
                {shown}
              </span>
              <span className={index < target.progress ? 'ct-letter-ink ct-letter-typed' : 'ct-letter-ink'}>
                {shown}
              </span>
            </span>
          </span>
        );
      })}
    </span>
  );
}

function Balloon({
  target,
  nose,
  active,
  onSelect,
}: {
  target: Target;
  nose: number;
  active: boolean;
  onSelect: (targetId: number) => void;
}) {
  const tone = target.id % 4;
  const motion = balloonMotion(target.x, target.lane, nose);
  const urgent = target.x < 0.28;
  const className = [
    'ct-balloon',
    `ct-tone-${tone}`,
    active ? 'ct-balloon-active' : '',
    urgent ? 'ct-balloon-urgent' : '',
    motion.sinking ? 'ct-balloon-sinking' : '',
  ]
    .filter((name) => name.length > 0)
    .join(' ');

  return (
    <button
      type="button"
      className={className}
      style={{ left: motion.left, top: motion.top, scale: motion.scale }}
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

function balloonMotion(
  x: number,
  lane: number,
  nose: number
): { left: string; top: string; scale: number; sinking: boolean } {
  const laneTop = 8 + lane * 14;
  const ground = 70;
  const along = Math.min(1, Math.max(0, x));
  const travel = 1 - along;
  const drop = Math.pow(travel, 0.55);
  const left = nose + along * (96 - nose);
  return {
    left: `${left}%`,
    top: `${laneTop + (ground - laneTop) * drop}%`,
    scale: 1 - drop * 0.48,
    sinking: drop > 0.2,
  };
}
