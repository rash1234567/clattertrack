let context: AudioContext | null = null;
let muted = false;

export function setSoundMuted(next: boolean): void {
  muted = next;
}

export function unlockAudio(): void {
  const Audio = window.AudioContext;
  if (!context) context = new Audio();
  if (context.state === 'suspended') {
    void context.resume();
  }
}

export function playType(): void {
  tone(540, 0.035, 'square', 0.025);
}

export function playMiss(): void {
  tone(180, 0.08, 'sawtooth', 0.02);
}

export function playClear(): void {
  pop();
  tone(680, 0.06, 'triangle', 0.045);
  tone(980, 0.09, 'sine', 0.03, 0.04);
}

function pop(): void {
  if (!canPlay() || !context) return;
  const length = Math.floor(context.sampleRate * 0.08);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    const fade = 1 - index / length;
    data[index] = (Math.random() * 2 - 1) * fade * fade;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.value = 0.045;
  source.connect(gain);
  gain.connect(context.destination);
  source.start();
}

export function playHit(): void {
  if (!canPlay() || !context) return;
  const length = Math.floor(context.sampleRate * 0.18);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    const fade = 1 - index / length;
    data[index] = (Math.random() * 2 - 1) * fade;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.value = 0.05;
  source.connect(gain);
  gain.connect(context.destination);
  source.start();
}

export function playLevel(): void {
  tone(523, 0.1, 'triangle', 0.04);
  tone(659, 0.1, 'triangle', 0.04, 0.08);
  tone(784, 0.16, 'triangle', 0.045, 0.16);
}

export function playVictory(): void {
  playLevel();
  tone(1046, 0.22, 'triangle', 0.04, 0.24);
}

export function playOver(): void {
  tone(392, 0.14, 'sine', 0.04);
  tone(311, 0.16, 'sine', 0.035, 0.12);
  tone(196, 0.28, 'sine', 0.04, 0.24);
}

function canPlay(): boolean {
  return !muted && context !== null;
}

function tone(
  frequency: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  delay = 0
): void {
  if (!canPlay() || !context) return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}
