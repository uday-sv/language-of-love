import { clamp01, smoothstep, smootherstep } from './timeline';

export const LILY_DURATION = 8;
export const LILY_TOTAL_BLOOMS = 8;
export const LILY_PETALS_PER_BLOOM = 6;
export const LILY_FLOATING_GLYPHS = 260;
/**
 * 48 sculpted 3D petals x 95 woven micro-glyph nodes (4,560) + 240 core code-pollen particles = 4,800.
 * Concise, authentic count that also prevents narrow-phone HUD counter wrapping.
 */
export const LILY_TOTAL_GLYPHS = 4800;

export type LilyPhaseId = 'stems' | 'leaves' | 'buds' | 'bloom';

export interface LilyPhaseStates {
  stems: boolean;
  leaves: boolean;
  buds: boolean;
  bloom: boolean;
  active: LilyPhaseId;
}

export interface LilyTimelineSnapshot {
  time: number;
  progress: number; // 0..1 across 0..8s
  isComplete: boolean;
  hudOpacity: number; // 0..1 fade in during 0-0.7s
  glyphCount: number; // 0..4,800
  bloomCount: number; // 0..8
  timerText: string; // "00:00" .. "00:08"
  phases: LilyPhaseStates;
  captionOpacity: number; // 0..1 fading in from ~4.9s

  // Pure-GPU 3D botanical growth uniforms (zero per-frame CPU canvas readbacks)
  stemProgress: number; // 0..1 during 0.0-1.35s
  leafProgress: number; // 0..1 during 0.90-2.30s
  budProgress: number; // 0..1 during 1.15-2.15s
  bloomProgress: number; // 0..1 during 2.00-4.35s
  fullnessBoost: number; // 0..1 final luminosity & poise 3.8-4.8s
  shimmerStrength: number; // 0..1 subtle glyph lattice shimmer & floating code-pollen 4.0-5.3s+
  swayStrength: number; // 0..1 gentle organic breeze sway ramping in smoothly
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBackSoft(t: number): number {
  const x = clamp01(t);
  const c1 = 0.85;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/**
 * Computes an individual lily's smooth opening progress (0 = closed teardrop bud, 1 = full recurved bloom)
 * using its staggered openDelay in [0, 0.36].
 */
export function computeIndividualBloomOpen(bloomProgress: number, openDelay: number): number {
  const start = clamp01(openDelay * 0.78);
  const end = Math.min(1, start + 0.68);
  const local = smootherstep(start, end, bloomProgress);
  return clamp01(local);
}

export function formatLilyTimer(seconds: number): string {
  const clamped = Math.max(0, Math.min(LILY_DURATION, Math.floor(seconds + 0.0001)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeLilyPhaseStates(t: number): LilyPhaseStates {
  const stems = true;
  const leaves = t >= 0.95;
  const buds = t >= 1.4;
  const bloom = t >= 2.0;
  const active: LilyPhaseId = bloom ? 'bloom' : buds ? 'buds' : leaves ? 'leaves' : 'stems';
  return { stems, leaves, buds, bloom, active };
}

/**
 * Eases from 0 to LILY_TOTAL_GLYPHS smoothly across the growth sequence (0..4.6s).
 */
export function computeLilyGlyphCount(t: number): number {
  if (t <= 0) return 0;
  if (t >= 4.6) return LILY_TOTAL_GLYPHS;
  const p = clamp01(t / 4.6);
  const eased = 1 - Math.pow(1 - p, 2.2);
  return Math.round(eased * LILY_TOTAL_GLYPHS);
}

/**
 * Counts 0 -> 8 blooms opening across t = 2.0..4.2s.
 */
export function computeLilyBloomCount(t: number): number {
  if (t < 2.0) return 0;
  if (t >= 4.2) return LILY_TOTAL_BLOOMS;
  const p = clamp01((t - 2.0) / 2.2);
  return Math.min(LILY_TOTAL_BLOOMS, Math.max(1, Math.ceil(p * LILY_TOTAL_BLOOMS)));
}

/**
 * Pure master timeline evaluator for the 8-second minimalist 3D Lily Bouquet sequence.
 */
export function evaluateLilyTimeline(t: number): LilyTimelineSnapshot {
  const time = Math.max(0, Math.min(LILY_DURATION, t));
  const progress = time / LILY_DURATION;
  const isComplete = t >= LILY_DURATION;

  const hudOpacity = smoothstep(0.08, 0.72, time);
  const glyphCount = computeLilyGlyphCount(time);
  const bloomCount = computeLilyBloomCount(time);
  const timerText = formatLilyTimer(time);
  const phases = computeLilyPhaseStates(time);

  // Caption fades in gently from ~4.9s
  const captionOpacity = smoothstep(4.9, 6.15, time);

  // Pure-GPU botanical choreography:
  // 0.0-1.35s: graceful curved emerald stems rise from base
  const stemProgress = smootherstep(0.0, 1.35, time);
  // 0.90-2.30s: sleek lanceolate lily leaves unfurl cleanly along stems
  const leafProgress = smootherstep(0.9, 2.3, time);
  // 1.15-2.15s: closed 3D teardrop buds appear & swell at stem tips
  const budProgress = smootherstep(1.15, 2.15, time);
  // 2.00-4.35s: staggered 6-petal Oriental lilies open and recurve outward
  const bloomProgress = smootherstep(2.0, 4.35, time);
  // 3.80-4.80s: full luminous poise
  const fullnessBoost = smootherstep(3.8, 4.8, time);
  // 4.00-5.30s+: calm code-pollen drift & subtle petal glyph shimmer
  const shimmerStrength = smoothstep(3.4, 5.1, time);
  const swayStrength = smoothstep(0.5, 4.4, time);

  return {
    time,
    progress,
    isComplete,
    hudOpacity,
    glyphCount,
    bloomCount,
    timerText,
    phases,
    captionOpacity,
    stemProgress,
    leafProgress,
    budProgress,
    bloomProgress,
    fullnessBoost,
    shimmerStrength,
    swayStrength,
  };
}
