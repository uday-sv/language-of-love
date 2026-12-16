import { createSeededRng } from './flowerGeometry';
import { GALAXY_SPIRAL_ARMS, GALAXY_TOTAL_STARS } from './galaxyTimeline';

export const GALAXY_MAX_RADIUS = 5.4;
export const GALAXY_NEBULA_COUNT = 1600;

export interface GalaxyStarData {
  count: number;
  positions: Float32Array;
  colors: Float32Array;
  meta: Float32Array; // x=radialNorm (0..1), y=size, z=twinklePhase, w=armNorm
}

export interface GalaxyNebulaData {
  count: number;
  positions: Float32Array;
  colors: Float32Array;
  meta: Float32Array; // x=radialNorm, y=size, z=phase, w=opacityWeight
}

function lerpColor(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function generateGalaxyStars(): GalaxyStarData {
  const count = GALAXY_TOTAL_STARS;
  const rng = createSeededRng(58231);

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4);

  // Saturated Linear RGB palette so OutputPass renders electric gold, vivid magenta-rose, and cobalt-sapphire
  const coreCol: [number, number, number] = [0.95, 0.52, 0.10]; // warm amber-gold core
  const innerRose: [number, number, number] = [0.92, 0.07, 0.36]; // vivid cosmic magenta-rose
  const outerBlue: [number, number, number] = [0.05, 0.34, 0.96]; // electric sapphire blue
  const haloViolet: [number, number, number] = [0.22, 0.08, 0.84]; // deep royal violet rim

  for (let i = 0; i < count; i++) {
    const isHaloStar = i > count * 0.92;
    const armIndex = i % GALAXY_SPIRAL_ARMS;

    // Concentrated toward galactic core with smooth radial decay
    const rNorm = isHaloStar
      ? 0.25 + Math.pow(rng(), 0.75) * 0.85
      : Math.pow(rng(), 1.55);
    const radius = rNorm * GALAXY_MAX_RADIUS;

    const branchAngle = (armIndex / GALAXY_SPIRAL_ARMS) * Math.PI * 2;
    const spinAngle = radius * 1.18;

    // Power-distributed arm scatter (tight bright spine, soft outer halo)
    const scatterMag = isHaloStar
      ? 1.45
      : (0.14 + rNorm * 0.62) * Math.pow(rng(), 2.2);
    const rx = (rng() < 0.5 ? -1 : 1) * scatterMag * (0.65 + rng() * 0.65);
    const rz = (rng() < 0.5 ? -1 : 1) * scatterMag * (0.65 + rng() * 0.65);
    const diskThickness = isHaloStar
      ? (rng() - 0.5) * 1.4
      : (rng() - 0.5) * (0.48 * Math.exp(-rNorm * 2.2) + 0.08) * (0.4 + rng());

    const angle = branchAngle + spinAngle + (isHaloStar ? rng() * Math.PI * 2 : 0);
    positions[i * 3] = Math.cos(angle) * radius + rx;
    positions[i * 3 + 1] = diskThickness;
    positions[i * 3 + 2] = Math.sin(angle) * radius + rz;

    // Rich 3-stop galactic color spectrum
    let col: [number, number, number];
    if (rNorm < 0.34) {
      col = lerpColor(coreCol, innerRose, rNorm / 0.34);
    } else if (rNorm < 0.76) {
      col = lerpColor(innerRose, outerBlue, (rNorm - 0.34) / 0.42);
    } else {
      col = lerpColor(outerBlue, haloViolet, (rNorm - 0.76) / 0.24);
    }

    // Occasional brilliant star sparkles
    const giant = rng() > 0.97 ? 1 : 0;
    const boost = giant ? 1.15 : 0.68 + rng() * 0.32;
    colors[i * 3] = Math.min(1, col[0] * boost + giant * 0.08);
    colors[i * 3 + 1] = Math.min(1, col[1] * boost + giant * 0.06);
    colors[i * 3 + 2] = Math.min(1, col[2] * boost + giant * 0.08);

    meta[i * 4] = Math.min(1, rNorm);
    meta[i * 4 + 1] = giant ? 5.2 + rng() * 3.4 : 1.5 + Math.pow(rng(), 2.2) * 3.0;
    meta[i * 4 + 2] = rng() * Math.PI * 2;
    meta[i * 4 + 3] = armIndex / GALAXY_SPIRAL_ARMS;
  }

  return { count, positions, colors, meta };
}

export function generateGalaxyNebula(): GalaxyNebulaData {
  const count = GALAXY_NEBULA_COUNT;
  const rng = createSeededRng(33409);

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4);

  const roseMist: [number, number, number] = [0.68, 0.03, 0.26];
  const cyanMist: [number, number, number] = [0.02, 0.22, 0.72];
  const goldMist: [number, number, number] = [0.76, 0.32, 0.04];

  for (let i = 0; i < count; i++) {
    const armIndex = i % GALAXY_SPIRAL_ARMS;
    const rNorm = 0.08 + Math.pow(rng(), 1.25) * 0.86;
    const radius = rNorm * GALAXY_MAX_RADIUS * 0.94;
    const angle = (armIndex / GALAXY_SPIRAL_ARMS) * Math.PI * 2 + radius * 1.18;

    const jitter = (0.16 + rNorm * 0.48) * (rng() - 0.5);
    positions[i * 3] = Math.cos(angle) * radius + jitter;
    positions[i * 3 + 1] = (rng() - 0.5) * 0.28 * (1 - rNorm * 0.45);
    positions[i * 3 + 2] = Math.sin(angle) * radius - jitter;

    const col =
      rNorm < 0.28
        ? lerpColor(goldMist, roseMist, rNorm / 0.28)
        : lerpColor(roseMist, cyanMist, (rNorm - 0.28) / 0.72);
    colors[i * 3] = col[0];
    colors[i * 3 + 1] = col[1];
    colors[i * 3 + 2] = col[2];

    meta[i * 4] = rNorm;
    meta[i * 4 + 1] = 18 + rng() * 24;
    meta[i * 4 + 2] = rng() * Math.PI * 2;
    meta[i * 4 + 3] = 0.014 + rng() * 0.018;
  }

  return { count, positions, colors, meta };
}
