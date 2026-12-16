import { clamp01, smoothstep, smootherstep } from '../shared/math';

export const SAKURA_DURATION = 10;
export const SAKURA_TOTAL_PETALS = 1500;
export const SAKURA_TOTAL_BLOSSOMS = 120;
export const SAKURA_DRIFT_COUNT = 900;

export type SakuraPhaseId = 'bough' | 'moon' | 'blossom' | 'drift';

export interface SakuraPhaseStates {
  bough: boolean;
  moon: boolean;
  blossom: boolean;
  drift: boolean;
  active: SakuraPhaseId;
}

export interface SakuraTimelineSnapshot {
  time: number;
  progress: number; // 0..1 across 0..10s
  isComplete: boolean;
  hudOpacity: number;
  petalCount: number; // 0..1,500
  blossomCount: number; // 0..120
  timerText: string; // "00:00" .. "00:10"
  phases: SakuraPhaseStates;
  captionOpacity: number;

  // GPU animation uniforms
  branchProgress: number; // 0..1 during 0.0..2.5s
  moonReveal: number; // 0..1 during 1.1..3.2s
  blossomOpen: number; // 0..1 during 2.2..5.8s
  driftStrength: number; // 0..1 during 4.2..7.5s
  swayStrength: number; // 0..1 gentle spring breeze
}

export function formatSakuraTimer(seconds: number): string {
  const clamped = Math.max(0, Math.min(SAKURA_DURATION, Math.floor(seconds + 0.0001)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeSakuraPhaseStates(t: number): SakuraPhaseStates {
  const bough = true;
  const moon = t >= 1.3;
  const blossom = t >= 2.4;
  const drift = t >= 4.6;
  const active: SakuraPhaseId = drift
    ? 'drift'
    : blossom
      ? 'blossom'
      : moon
        ? 'moon'
        : 'bough';
  return { bough, moon, blossom, drift, active };
}

export function computeSakuraPetalCount(t: number): number {
  if (t <= 0) return 0;
  if (t >= 6.8) return SAKURA_TOTAL_PETALS;
  const p = clamp01(t / 6.8);
  const eased = 1 - Math.pow(1 - p, 2.1);
  return Math.round(eased * SAKURA_TOTAL_PETALS);
}

export function computeSakuraBlossomCount(t: number): number {
  if (t < 2.2) return 0;
  if (t >= 5.8) return SAKURA_TOTAL_BLOSSOMS;
  const p = clamp01((t - 2.2) / 3.6);
  const eased = 1 - Math.pow(1 - p, 1.85);
  return Math.min(SAKURA_TOTAL_BLOSSOMS, Math.max(1, Math.round(eased * SAKURA_TOTAL_BLOSSOMS)));
}

export function evaluateSakuraTimeline(t: number): SakuraTimelineSnapshot {
  const time = Math.max(0, Math.min(SAKURA_DURATION, t));
  const progress = time / SAKURA_DURATION;
  const isComplete = t >= SAKURA_DURATION;

  const hudOpacity = smoothstep(0.08, 0.75, time);
  const petalCount = computeSakuraPetalCount(time);
  const blossomCount = computeSakuraBlossomCount(time);
  const timerText = formatSakuraTimer(time);
  const phases = computeSakuraPhaseStates(time);
  const captionOpacity = smoothstep(6.2, 7.8, time);

  const branchProgress = smootherstep(0.0, 2.5, time);
  const moonReveal = smootherstep(1.1, 3.2, time);
  const blossomOpen = smootherstep(2.2, 5.8, time);
  const driftStrength = smootherstep(4.2, 7.5, time);
  const swayStrength = smoothstep(0.8, 5.2, time);

  return {
    time,
    progress,
    isComplete,
    hudOpacity,
    petalCount,
    blossomCount,
    timerText,
    phases,
    captionOpacity,
    branchProgress,
    moonReveal,
    blossomOpen,
    driftStrength,
    swayStrength,
  };
}
