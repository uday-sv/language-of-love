import { clamp01, smoothstep, smootherstep } from '../shared/math';

export const FIREFLY_DURATION = 10;
export const FIREFLY_TOTAL_COUNT = 420;
export const LOTUS_TOTAL_PETALS = 24;

export type FireflyPhaseId = 'ripples' | 'lotus' | 'glow' | 'fireflies';

export interface FireflyPhaseStates {
  ripples: boolean;
  lotus: boolean;
  glow: boolean;
  fireflies: boolean;
  active: FireflyPhaseId;
}

export interface FireflyTimelineSnapshot {
  time: number;
  progress: number; // 0..1 across 0..10s
  isComplete: boolean;
  hudOpacity: number;
  fireflyCount: number; // 0..420
  petalCount: number; // 0..24
  timerText: string; // "00:00" .. "00:10"
  phases: FireflyPhaseStates;
  captionOpacity: number;

  // GPU uniforms
  rippleProgress: number; // 0..1 during 0.0..2.2s
  lotusOpen: number; // 0..1 during 1.2..5.0s
  heartGlow: number; // 0..1 during 3.4..6.4s
  fireflyRise: number; // 0..1 during 4.2..8.2s
  swayStrength: number; // 0..1 gentle organic float
}

export function formatFireflyTimer(seconds: number): string {
  const clamped = Math.max(0, Math.min(FIREFLY_DURATION, Math.floor(seconds + 0.0001)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeFireflyPhaseStates(t: number): FireflyPhaseStates {
  const ripples = true;
  const lotus = t >= 1.3;
  const glow = t >= 3.5;
  const fireflies = t >= 4.6;
  const active: FireflyPhaseId = fireflies
    ? 'fireflies'
    : glow
      ? 'glow'
      : lotus
        ? 'lotus'
        : 'ripples';
  return { ripples, lotus, glow, fireflies, active };
}

export function computeFireflyCount(t: number): number {
  if (t < 3.6) return 0;
  if (t >= 8.2) return FIREFLY_TOTAL_COUNT;
  const p = clamp01((t - 3.6) / 4.6);
  const eased = 1 - Math.pow(1 - p, 2.0);
  return Math.min(FIREFLY_TOTAL_COUNT, Math.max(1, Math.round(eased * FIREFLY_TOTAL_COUNT)));
}

export function computeLotusPetalCount(t: number): number {
  if (t < 1.1) return 0;
  if (t >= 4.8) return LOTUS_TOTAL_PETALS;
  const p = clamp01((t - 1.1) / 3.7);
  return Math.min(LOTUS_TOTAL_PETALS, Math.max(1, Math.ceil(p * LOTUS_TOTAL_PETALS)));
}

export function evaluateFireflyTimeline(t: number): FireflyTimelineSnapshot {
  const time = Math.max(0, Math.min(FIREFLY_DURATION, t));
  const progress = time / FIREFLY_DURATION;
  const isComplete = t >= FIREFLY_DURATION;

  const hudOpacity = smoothstep(0.08, 0.72, time);
  const fireflyCount = computeFireflyCount(time);
  const petalCount = computeLotusPetalCount(time);
  const timerText = formatFireflyTimer(time);
  const phases = computeFireflyPhaseStates(time);
  const captionOpacity = smoothstep(6.2, 7.8, time);

  const rippleProgress = smootherstep(0.0, 2.2, time);
  const lotusOpen = smootherstep(1.2, 5.0, time);
  const heartGlow = smootherstep(3.4, 6.4, time);
  const fireflyRise = smootherstep(4.2, 8.2, time);
  const swayStrength = smoothstep(1.0, 5.5, time);

  return {
    time,
    progress,
    isComplete,
    hudOpacity,
    fireflyCount,
    petalCount,
    timerText,
    phases,
    captionOpacity,
    rippleProgress,
    lotusOpen,
    heartGlow,
    fireflyRise,
    swayStrength,
  };
}
