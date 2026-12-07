import { RULES } from './difficulty';

export function clearScore(input: {
  text: string;
  level: number;
  progressX: number;
  clearMs: number;
  combo: number;
}): number {
  const letters = input.text.replace(/[^a-zA-Z]/g, '').length;
  const base = letters * 12;
  const distanceBonus = Math.max(0, input.progressX) * 80;
  const timeBonus = Math.max(0, 2500 - input.clearMs) / 25;
  const speedBonus = Math.round(distanceBonus + timeBonus);
  const comboBonus = Math.max(0, input.combo - 1) * 15;
  const levelBonus = Math.max(0, input.level - 1) * 4;
  return base + speedBonus + comboBonus + levelBonus;
}

export function levelClearBonus(level: number): number {
  return 100 + level * 40;
}

export function accuracyOf(correct: number, incorrect: number): number {
  const total = correct + incorrect;
  if (total <= 0) return 1;
  return correct / total;
}

export function wordsPerMinute(correctChars: number, elapsedMs: number): number {
  if (elapsedMs <= 0 || correctChars <= 0) return 0;
  const minutes = elapsedMs / 60000;
  return correctChars / 5 / minutes;
}

export function applyCollisionPenalty(score: number, hits: number): number {
  return Math.max(0, score - RULES.collisionPenalty * hits);
}
