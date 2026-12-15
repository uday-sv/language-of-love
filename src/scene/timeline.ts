import { LANGUAGE_COUNT, TOTAL_SENTENCES } from '../data/languageData';

export const SEQUENCE_DURATION = 25;

export type PhaseId = 'bud' | 'stem' | 'bloom' | 'quote';

export interface PhaseStates {
  bud: boolean;
  stem: boolean;
  bloom: boolean;
  quote: boolean;
  active: PhaseId;
}

export interface CameraKeyframeState {
  position: [number, number, number];
  target: [number, number, number];
  roll: number;
  fov: number;
}

export interface TimelineSnapshot {
  time: number;
  progress: number; // 0..1
  isComplete: boolean;
  hudOpacity: number; // 0..1 fade in during 0-1s
  sentenceCount: number; // 0..22,186
  languageCount: number; // 0..117
  timerText: string; // "00:00" .. "00:25"
  phases: PhaseStates;
  quoteOpacity: number; // 0..1 fading in from 22s

  // Master shader uniforms
  uBud: number; // 0..1 streaming arrival during 0-3.2s
  uBudGlow: number; // 0..1 bud densification glow 1-5s
  uStem: number; // 0..1 upward stem & leaf growth 1-5s
  uBloom: number; // 0..1 petal unfurl 5-9.5s
  uInterior: number; // 0..1 crimson dark border mood during 10-16s fly-through
  uCloseupAlpha: number; // 0..1 oversized muted-mint serif words during 10-16s
  uMeshDelicacy: number; // 0..1 fine translucent pink-white text mesh during 17-25s
  uFloatAlpha: number; // 0..1 foreground floating words during bud phase 0.3-5.5s
  camera: CameraKeyframeState;
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpVec3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * Eases out from 0 to 22,186, passing ~12,000 at t=2s and reaching 22,186 at t=10s.
 */
export function computeSentenceCount(t: number): number {
  if (t <= 0) return 0;
  if (t >= 10) return TOTAL_SENTENCES;
  const p = clamp01(t / 10);
  // 1 - (1 - 0.2)^3.5 = 0.5421 => 22,186 * 0.5421 = 12,027 at t = 2s
  const eased = 1 - Math.pow(1 - p, 3.5);
  return Math.round(eased * TOTAL_SENTENCES);
}

/**
 * Jumps quickly to 117 within the first second.
 */
export function computeLanguageCount(t: number): number {
  if (t <= 0.05) return 0;
  if (t >= 0.95) return LANGUAGE_COUNT;
  const p = clamp01((t - 0.05) / 0.9);
  const eased = 1 - Math.pow(1 - p, 3);
  return Math.round(eased * LANGUAGE_COUNT);
}

export function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.min(SEQUENCE_DURATION, Math.floor(seconds + 0.0001)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computePhaseStates(t: number): PhaseStates {
  const bud = true;
  const stem = t >= 1;
  const bloom = t >= 5;
  const quote = t >= 17;
  const active: PhaseId = quote ? 'quote' : bloom ? 'bloom' : stem ? 'stem' : 'bud';
  return { bud, stem, bloom, quote, active };
}

/**
 * Evaluates the cinematic camera trajectory across t = 0..25 s.
 * Automatically adapts viewing distance for portrait vs landscape aspect ratios
 * so the rose stays heroically framed on both mobile phones and desktop monitors.
 */
export function evaluateCamera(t: number, aspect: number): CameraKeyframeState {
  const clampedT = Math.max(0, Math.min(SEQUENCE_DURATION, t));
  // Mobile-first portrait (aspect ~0.46) needs slightly more Z distance so the bloom fits ~35-45% width/height cleanly
  const portraitBoost = aspect < 0.85 ? lerp(1.24, 1.0, clamp01((aspect - 0.45) / 0.4)) : 0.94;

  // Segment 1 (0 - 1 s): Static front view framed on the closed pink bud
  const budStartPos: [number, number, number] = [0, 2.75, 6.2 * portraitBoost];
  const budStartTarget: [number, number, number] = [0, 2.62, 0];

  // Segment 2 (1 - 5 s): Slow camera push-in as stem grows upward and bud glows
  const pushEndPos: [number, number, number] = [0.25, 2.38, 5.15 * portraitBoost];
  const pushEndTarget: [number, number, number] = [0, 2.25, 0];

  // Segment 3 (5 - 8 s): BLOOM — drop low and tilt up to look into opening flower with sepals below
  const lowTiltPos: [number, number, number] = [0.65, 0.25, 4.35 * portraitBoost];
  const lowTiltTarget: [number, number, number] = [0, 2.45, 0];

  // Segment 4 (8 - 10 s): Rise and arc over the top, looking down into spiraling petals & glowing green center
  const topArcPos: [number, number, number] = [0.18, 6.1 * portraitBoost, 1.35 * portraitBoost];
  const topArcTarget: [number, number, number] = [0, 2.15, 0];

  // Segment 5 (10 - 16 s): CLOSE-UP FLY-THROUGH inside the bloom, tilted spiral + subtle camera roll
  const flyStartPos: [number, number, number] = [0.15, 3.85, 0.78];
  const flyEndPos: [number, number, number] = [-0.12, 2.72, 0.55];

  // Segment 6 (16 - 17 s): Straight down heart of flower, then fast pull-back
  const heartDownPos: [number, number, number] = [0.02, 4.65 * portraitBoost, 0.22];
  const heartDownTarget: [number, number, number] = [0, 2.02, 0];

  // Segment 7 (17 - 25 s): QUOTE — wide shot of full rose, slow ~30° orbit, then drift down revealing stem & 3 leaves
  const wideOrbitRadius = 9.2 * portraitBoost;

  let position: [number, number, number] = budStartPos;
  let target: [number, number, number] = budStartTarget;
  let roll = 0;
  let fov = 45;

  if (clampedT < 1) {
    position = budStartPos;
    target = budStartTarget;
  } else if (clampedT < 5) {
    const k = smootherstep(1, 5, clampedT);
    position = lerpVec3(budStartPos, pushEndPos, k);
    target = lerpVec3(budStartTarget, pushEndTarget, k);
  } else if (clampedT < 8) {
    const k = smootherstep(5, 8, clampedT);
    // Curved descent rather than straight line
    position = lerpVec3(pushEndPos, lowTiltPos, k);
    position[0] += Math.sin(k * Math.PI) * 0.45;
    target = lerpVec3(pushEndTarget, lowTiltTarget, k);
    fov = lerp(45, 48, k);
  } else if (clampedT < 10) {
    const k = smootherstep(8, 10, clampedT);
    // Sweep out and up around the bloom
    const arcAngle = lerp(-0.35, 1.28, k);
    const arcRadius = lerp(4.4, 4.15, k) * portraitBoost;
    const x = Math.sin(k * Math.PI) * 1.65 + lerp(lowTiltPos[0], topArcPos[0], k) * 0.35;
    const y = 2.1 + Math.sin(arcAngle) * arcRadius;
    const z = Math.cos(arcAngle) * arcRadius;
    position = lerpVec3([x, y, z], topArcPos, Math.pow(k, 2.2));
    target = lerpVec3(lowTiltTarget, topArcTarget, k);
    fov = lerp(48, 46, k);
  } else if (clampedT < 16) {
    const k = clamp01((clampedT - 10) / 6);
    const enterBlend = smootherstep(10, 11.2, clampedT);
    const spiralTheta = k * Math.PI * 1.15;
    const spiralR = lerp(0.55, 0.34, k);
    const interiorPos: [number, number, number] = [
      Math.cos(spiralTheta) * spiralR,
      lerp(flyStartPos[1], flyEndPos[1], k),
      Math.sin(spiralTheta) * spiralR + 0.25,
    ];
    const interiorTarget: [number, number, number] = [
      Math.cos(spiralTheta + 0.5) * 0.16,
      lerp(2.15, 1.85, k),
      Math.sin(spiralTheta + 0.5) * 0.16,
    ];

    position = lerpVec3(topArcPos, interiorPos, enterBlend);
    target = lerpVec3(topArcTarget, interiorTarget, enterBlend);
    // Gentle cinematic roll inside the petals
    roll = Math.sin(k * Math.PI) * 0.17 * Math.cos(k * Math.PI * 0.65);
    fov = lerp(46, 54, Math.sin(k * Math.PI));
  } else if (clampedT < 17) {
    // 16.0 - 16.45: snap smoothly straight down the radial heart; 16.45 - 17.0: fast pull-back
    if (clampedT < 16.45) {
      const k = smootherstep(16, 16.45, clampedT);
      const prevEnd: [number, number, number] = [
        Math.cos(Math.PI * 1.15) * 0.34,
        flyEndPos[1],
        Math.sin(Math.PI * 1.15) * 0.34 + 0.25,
      ];
      position = lerpVec3(prevEnd, heartDownPos, k);
      target = lerpVec3([0, 1.85, 0], heartDownTarget, k);
      roll = lerp(0.05, 0, k);
      fov = lerp(48, 46, k);
    } else {
      const k = smootherstep(16.45, 17.0, clampedT);
      const wideStartPos: [number, number, number] = [
        Math.sin(-0.26) * wideOrbitRadius,
        2.35,
        Math.cos(-0.26) * wideOrbitRadius,
      ];
      const wideStartTarget: [number, number, number] = [0, 1.35, 0];
      position = lerpVec3(heartDownPos, wideStartPos, k);
      target = lerpVec3(heartDownTarget, wideStartTarget, k);
      fov = lerp(46, 44, k);
    }
  } else {
    // 17 - 25 s: Wide shot of full rose (~35% bloom height), slow 30° orbit + drift down revealing stem & 3 leaves
    const kOrbit = smootherstep(17, 23.5, clampedT);
    const kDriftDown = smootherstep(19.5, 24.6, clampedT);
    const orbitAngle = lerp(-0.26, 0.27, kOrbit); // ~30.4 degrees total orbit
    const radius = lerp(wideOrbitRadius, wideOrbitRadius * 1.16, kDriftDown);
    const camY = lerp(2.35, -0.35, kDriftDown);
    const targetY = lerp(1.35, -0.65, kDriftDown);

    position = [
      Math.sin(orbitAngle) * radius,
      camY,
      Math.cos(orbitAngle) * radius,
    ];
    target = [0, targetY, 0];
    fov = 44;
  }

  return { position, target, roll, fov };
}

/**
 * Evaluates the entire master timeline at time t (seconds) and viewport aspect ratio.
 */
export function evaluateTimeline(t: number, aspect = 0.56): TimelineSnapshot {
  const time = Math.max(0, Math.min(SEQUENCE_DURATION, t));
  const progress = time / SEQUENCE_DURATION;
  const isComplete = t >= SEQUENCE_DURATION;

  const hudOpacity = smoothstep(0.12, 0.9, time);
  const sentenceCount = computeSentenceCount(time);
  const languageCount = computeLanguageCount(time);
  const timerText = formatTimer(time);
  const phases = computePhaseStates(time);
  const quoteOpacity = smoothstep(22.0, 24.0, time);

  // Shader progression curves
  // Streaming arrival: fast burst in 0-1s, settles smoothly by 3.6s
  const uBud = clamp01(time / 3.4);
  const uBudGlow = smoothstep(1.0, 4.4, time) * (1 - 0.35 * smoothstep(16.8, 18.0, time));
  const uStem = smootherstep(1.0, 4.9, time);
  const uBloom = smootherstep(5.0, 9.6, time);

  // Interior crimson mood & oversized muted-mint serif spiral during 10-16s
  const uInterior = smoothstep(9.8, 11.0, time) * (1 - smoothstep(15.4, 16.5, time));
  const uCloseupAlpha = smoothstep(10.2, 11.2, time) * (1 - smoothstep(15.2, 16.1, time));

  // Fine translucent pink & white text-mesh refinement for wide quote shot (17-25s)
  const uMeshDelicacy = smoothstep(16.6, 18.2, time);

  // Foreground floating words during bud phase (0.3-5.6s)
  const uFloatAlpha = smoothstep(0.35, 1.2, time) * (1 - smoothstep(4.6, 5.7, time));

  const camera = evaluateCamera(time, aspect);

  return {
    time,
    progress,
    isComplete,
    hudOpacity,
    sentenceCount,
    languageCount,
    timerText,
    phases,
    quoteOpacity,
    uBud,
    uBudGlow,
    uStem,
    uBloom,
    uInterior,
    uCloseupAlpha,
    uMeshDelicacy,
    uFloatAlpha,
    camera,
  };
}
