import { clamp01, smoothstep, smootherstep } from '../shared/math';

export const GALAXY_DURATION = 12;
export const GALAXY_TOTAL_STARS = 18000;
export const GALAXY_SPIRAL_ARMS = 5;

export type GalaxyPhaseId = 'core' | 'arms' | 'nebula' | 'orbit';

export interface GalaxyPhaseStates {
  core: boolean;
  arms: boolean;
  nebula: boolean;
  orbit: boolean;
  active: GalaxyPhaseId;
}

export interface GalaxyCameraState {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface GalaxyTimelineSnapshot {
  time: number;
  progress: number; // 0..1 across 0..12s
  isComplete: boolean;
  hudOpacity: number;
  starCount: number; // 0..18,000
  armCount: number; // 0..5
  timerText: string; // "00:00" .. "00:12"
  phases: GalaxyPhaseStates;
  captionOpacity: number;

  // GPU shader formation uniforms
  coreIgnite: number; // 0..1 during 0.0..2.2s
  armExpansion: number; // 0..1 during 1.2..6.6s
  nebulaBloom: number; // 0..1 during 4.0..8.6s
  orbitPoise: number; // 0..1 during 7.2..11.2s
  camera: GalaxyCameraState;
}

export function formatGalaxyTimer(seconds: number): string {
  const clamped = Math.max(0, Math.min(GALAXY_DURATION, Math.floor(seconds + 0.0001)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeGalaxyPhaseStates(t: number): GalaxyPhaseStates {
  const core = true;
  const arms = t >= 1.5;
  const nebula = t >= 4.4;
  const orbit = t >= 7.6;
  const active: GalaxyPhaseId = orbit
    ? 'orbit'
    : nebula
      ? 'nebula'
      : arms
        ? 'arms'
        : 'core';
  return { core, arms, nebula, orbit, active };
}

export function computeGalaxyStarCount(t: number): number {
  if (t <= 0) return 0;
  if (t >= 7.6) return GALAXY_TOTAL_STARS;
  const p = clamp01(t / 7.6);
  const eased = 1 - Math.pow(1 - p, 2.3);
  return Math.round(eased * GALAXY_TOTAL_STARS);
}

export function computeGalaxyArmCount(t: number): number {
  if (t < 1.3) return 0;
  if (t >= 4.6) return GALAXY_SPIRAL_ARMS;
  const p = clamp01((t - 1.3) / 3.3);
  return Math.min(GALAXY_SPIRAL_ARMS, Math.max(1, Math.ceil(p * GALAXY_SPIRAL_ARMS)));
}

export function evaluateGalaxyCamera(t: number, aspect: number): GalaxyCameraState {
  const isPortrait = aspect < 0.85;
  const zoomScale = isPortrait ? 1.36 : 1.0;

  // Starts close to the igniting singularity, pulls back overhead, then sweeps into a majestic tilted orbit
  const pullBack = smootherstep(0.0, 5.2, t);
  const tiltSweep = smootherstep(4.2, 11.4, t);

  const radius = (4.0 + pullBack * 6.5 + tiltSweep * 2.0) * zoomScale;
  const elev = 0.28 + pullBack * 0.72 - tiltSweep * 0.34; // radians above galactic plane
  const azimuth = -0.35 + pullBack * 0.65 + tiltSweep * 0.92;

  const camX = Math.sin(azimuth) * Math.cos(elev) * radius;
  const camY = Math.sin(elev) * radius + 0.15;
  const camZ = Math.cos(azimuth) * Math.cos(elev) * radius;

  const targetY = -0.58 * tiltSweep;
  const fov = 46 - tiltSweep * 3.5;

  return {
    position: [camX, camY, camZ],
    target: [0, targetY, 0],
    fov,
  };
}

export function evaluateGalaxyTimeline(t: number, aspect = 16 / 9): GalaxyTimelineSnapshot {
  const time = Math.max(0, Math.min(GALAXY_DURATION, t));
  const progress = time / GALAXY_DURATION;
  const isComplete = t >= GALAXY_DURATION;

  const hudOpacity = smoothstep(0.08, 0.75, time);
  const starCount = computeGalaxyStarCount(time);
  const armCount = computeGalaxyArmCount(time);
  const timerText = formatGalaxyTimer(time);
  const phases = computeGalaxyPhaseStates(time);
  const captionOpacity = smoothstep(7.8, 9.6, time);

  const coreIgnite = smootherstep(0.0, 2.2, time);
  const armExpansion = smootherstep(1.2, 6.6, time);
  const nebulaBloom = smootherstep(4.0, 8.6, time);
  const orbitPoise = smootherstep(7.2, 11.2, time);
  const camera = evaluateGalaxyCamera(time, aspect);

  return {
    time,
    progress,
    isComplete,
    hudOpacity,
    starCount,
    armCount,
    timerText,
    phases,
    captionOpacity,
    coreIgnite,
    armExpansion,
    nebulaBloom,
    orbitPoise,
    camera,
  };
}
