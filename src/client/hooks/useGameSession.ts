import { useEffect, useRef, useState } from 'react';
import type { InitResponse, ScoreResponse } from '../../shared/api';
import {
  errorMessage,
  guestInit,
  isInitResponse,
  isLeaderboardResponse,
  isScoreResponse,
} from '../../shared/api';
import { dailyChallenge } from '../../shared/daily';
import { RULES } from '../../shared/difficulty';
import {
  applyChar,
  continueLevel,
  createGame,
  cycleTarget,
  isPlayableChar,
  selectTarget,
  setPaused,
  shouldKeepTypingFocus,
  step,
  targetBySlot,
} from '../../shared/game/engine';
import type { GameInput, GameMode, GameState } from '../../shared/game/types';
import type { Submission } from '../../shared/game/validate';
import {
  playClear,
  playHit,
  playLevel,
  playMiss,
  playOver,
  playType,
  playVictory,
  setSoundMuted,
  unlockAudio,
} from '../audio';

const MUTE_KEY = 'clattertrack-muted';

export type Screen = 'loading' | 'home' | 'daily' | 'play' | 'leaderboard';

export type SaveState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved'; result: ScoreResponse }
  | { status: 'error'; message: string };

export function useGameSession() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [init, setInit] = useState<InitResponse | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [save, setSave] = useState<SaveState>({ status: 'idle' });
  const [muted, setMuted] = useState(readMuted);
  const [runToken, setRunToken] = useState(0);
  const gameRef = useRef<GameState | null>(null);
  const inputsRef = useRef<GameInput[]>([]);
  const stepsRef = useRef(0);
  const submittedRun = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSoundMuted(muted);
  }, [muted]);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch('/api/init');
        const body: unknown = await response.json();
        if (!response.ok || !isInitResponse(body)) {
          setInit(guestInit());
          setNotice('Playing as a guest. Scores save when you play this post on Reddit.');
        } else {
          setInit(body);
          if (!body.signedIn) {
            setNotice('Sign in on Reddit to save scores and your streak. You can still play.');
          }
        }
      } catch {
        setInit(guestInit());
        setNotice('Playing as a guest. Scores save when you play this post on Reddit.');
      }
      setScreen('home');
    };
    void load();
  }, []);

  useEffect(() => {
    if (screen !== 'play') return;
    let frame = 0;
    let last = performance.now();
    let accumulator = 0;
    const loop = (now: number) => {
      const current = gameRef.current;
      if (!current) return;
      const delta = Math.min(250, now - last);
      last = now;
      if (!current.paused && current.status === 'playing') {
        accumulator += delta;
        let stepped = current;
        let hit = false;
        while (accumulator >= RULES.tickMs) {
          accumulator -= RULES.tickMs;
          const before = stepped;
          stepped = step(stepped);
          stepsRef.current += 1;
          if (stepped.lives < before.lives) hit = true;
          if (stepped.status === 'gameover' || stepped.status === 'victory') {
            accumulator = 0;
            break;
          }
        }
        if (stepped !== current) {
          gameRef.current = stepped;
          setGame(stepped);
          if (stepped.status === 'gameover') playOver();
          else if (hit) playHit();
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [screen, runToken]);

  useEffect(() => {
    const current = gameRef.current;
    if (!current) return;
    if (current.status !== 'gameover' && current.status !== 'victory') return;
    if (submittedRun.current === runToken) return;
    submittedRun.current = runToken;
    const payload: Submission = {
      mode: current.mode,
      seed: current.seed,
      inputs: inputsRef.current,
      totalTicks: stepsRef.current,
    };
    const send = async () => {
      setSave({ status: 'saving' });
      try {
        const response = await fetch('/api/score', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body: unknown = await response.json();
        if (!response.ok || !isScoreResponse(body)) {
          setSave({
            status: 'error',
            message: errorMessage(body) ?? 'This score was not saved.',
          });
          return;
        }
        setSave({ status: 'saved', result: body });
        setInit((previous) =>
          previous
            ? { ...previous, profile: body.profile, leaderboard: body.leaderboard }
            : previous
        );
      } catch {
        setSave({ status: 'error', message: 'The score service could not be reached.' });
      }
    };
    void send();
  }, [game, runToken]);

  const paused = game?.paused ?? false;
  const status = game?.status;
  const cleared = game?.wordsCleared ?? 0;
  const level = game?.level ?? 1;
  useEffect(() => {
    if (screen !== 'play' || status === undefined) return;
    if (!shouldKeepTypingFocus(status, paused)) return;
    inputRef.current?.focus();
  }, [screen, paused, status, runToken, cleared, level]);

  const begin = (mode: GameMode, seed: string) => {
    const next = createGame(seed, mode);
    inputsRef.current = [];
    stepsRef.current = 0;
    submittedRun.current = null;
    gameRef.current = next;
    setGame(next);
    setSave({ status: 'idle' });
    setRunToken((value) => value + 1);
    setScreen('play');
    unlockAudio();
  };

  const startFree = () => begin('free', createFreeSeed());

  const startDaily = () => {
    const seed = init?.dailySeed ?? dailyChallenge(new Date()).seed;
    begin('daily', seed);
  };

  const restart = () => {
    const mode = gameRef.current?.mode ?? 'free';
    if (mode === 'daily') startDaily();
    else startFree();
  };

  const toggleMute = () => {
    unlockAudio();
    setMuted((current) => {
      const next = !current;
      setSoundMuted(next);
      try {
        window.localStorage.setItem(MUTE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage failures. Mute still applies to this session.
      }
      return next;
    });
  };

  const pause = () => {
    const current = gameRef.current;
    if (!current) return;
    const next = setPaused(current, true);
    gameRef.current = next;
    setGame(next);
  };

  const resume = () => {
    const current = gameRef.current;
    if (!current) return;
    const next = setPaused(current, false);
    gameRef.current = next;
    setGame(next);
    inputRef.current?.focus();
  };

  const beginNextLevel = () => {
    const current = gameRef.current;
    if (!current || current.status !== 'levelup') return;
    inputsRef.current.push({ tick: current.tick, type: 'continue' });
    const next = continueLevel(current);
    gameRef.current = next;
    setGame(next);
    playLevel();
    inputRef.current?.focus();
  };

  const select = (targetId: number) => {
    const current = gameRef.current;
    if (!current || !shouldKeepTypingFocus(current.status, current.paused)) return;
    inputsRef.current.push({ tick: current.tick, type: 'select', targetId });
    const next = selectTarget(current, targetId);
    gameRef.current = next;
    setGame(next);
    inputRef.current?.focus();
  };

  const cycle = (direction: 1 | -1) => {
    const current = gameRef.current;
    if (!current) return;
    const next = cycleTarget(current, direction);
    if (next.activeTargetId === null || next.activeTargetId === current.activeTargetId) return;
    select(next.activeTargetId);
  };

  const selectSlot = (slot: number) => {
    const current = gameRef.current;
    if (!current) return;
    const target = targetBySlot(current, slot);
    if (!target) return;
    select(target.id);
  };

  const typeChar = (value: string) => {
    const current = gameRef.current;
    if (!current || !shouldKeepTypingFocus(current.status, current.paused)) return;
    if (!isPlayableChar(value)) return;
    inputsRef.current.push({ tick: current.tick, type: 'char', value });
    const next = applyChar(current, value);
    gameRef.current = next;
    setGame(next);
    if (next.incorrectChars > current.incorrectChars) playMiss();
    else if (next.wordsCleared > current.wordsCleared) playClear();
    else playType();
    if (next.level > current.level) playLevel();
    if (next.status === 'victory') playVictory();
  };

  const refreshLeaderboard = async () => {
    try {
      const response = await fetch('/api/leaderboard');
      const body: unknown = await response.json();
      if (!response.ok || !isLeaderboardResponse(body)) return;
      setInit((previous) =>
        previous ? { ...previous, leaderboard: body.leaderboard, utcDate: body.utcDate } : previous
      );
    } catch {
      setNotice('The leaderboard could not be refreshed.');
    }
  };

  return {
    screen,
    setScreen,
    init,
    notice,
    game,
    save,
    muted,
    inputRef,
    startFree,
    startDaily,
    restart,
    toggleMute,
    pause,
    resume,
    select,
    cycle,
    selectSlot,
    typeChar,
    beginNextLevel,
    refreshLeaderboard,
  };
}

function createFreeSeed(): string {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  return `free-${(bytes[0] ?? 0).toString(16)}-${(bytes[1] ?? 0).toString(16)}`;
}

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}
