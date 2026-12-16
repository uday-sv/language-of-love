import * as THREE from 'three';
import { createSeededRng } from './flowerGeometry';
import { FIREFLY_TOTAL_COUNT } from './fireflyTimeline';

export interface LotusTierSpec {
  tier: number;
  count: number;
  scaleX: number;
  scaleY: number;
  openPitchRad: number;
  closedPitchRad: number;
  yOffset: number;
  angleOffset: number;
  delay: number;
}

export const LOTUS_TIER_SPECS: readonly LotusTierSpec[] = [
  {
    tier: 0, // Inner upright chalice tier (8 petals)
    count: 8,
    scaleX: 0.72,
    scaleY: 0.96,
    openPitchRad: 0.56,
    closedPitchRad: 0.14,
    yOffset: 0.08,
    angleOffset: 0,
    delay: 0.24,
  },
  {
    tier: 1, // Middle sculptural bowl tier (8 petals)
    count: 8,
    scaleX: 0.94,
    scaleY: 1.18,
    openPitchRad: 0.92,
    closedPitchRad: 0.22,
    yOffset: 0.03,
    angleOffset: Math.PI / 8,
    delay: 0.12,
  },
  {
    tier: 2, // Outer floating water-cradle tier (8 petals)
    count: 8,
    scaleX: 1.08,
    scaleY: 1.32,
    openPitchRad: 1.24,
    closedPitchRad: 0.3,
    yOffset: -0.02,
    angleOffset: Math.PI / 16,
    delay: 0.0,
  },
];

/**
 * Parametric cupped sacred lotus petal geometry (pivot at y=0, pointed tip at y=1).
 */
export function createLotusPetalGeometry(widthSegs = 14, lenSegs = 22): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, widthSegs, lenSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const cx = (u - 0.5) * 2.0; // -1..1

    // Full lotus teardrop silhouette: broad rounded belly tapering to a crisp graceful point
    const belly = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.78);
    const baseClaw = 0.22 + 0.78 * Math.min(1, v / 0.18);
    const halfWidth = 0.39 * belly * baseClaw;

    const x = cx * halfWidth;
    const y = v;
    // Deep organic cup curving inward toward flower center (-Z) with upturned lotus tip
    const cup = (1.0 - cx * cx) * 0.135 * Math.sin(v * Math.PI);
    const arch = Math.sin(v * Math.PI * 0.88) * 0.14 - Math.pow(v, 2.8) * 0.09;
    const z = cup + arch;

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export interface FireflySwarmData {
  count: number;
  anchors: Float32Array;
  params: Float32Array; // x=phase, y=speed, z=size, w=colorMix (0=warm gold, 1=mint)
}

export function generateFireflySwarm(): FireflySwarmData {
  const count = FIREFLY_TOTAL_COUNT;
  const rng = createSeededRng(64913);

  const anchors = new Float32Array(count * 3);
  const params = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    // 65% orbiting warmly around & above the lotus, 35% drifting wide over the pond
    const nearLotus = i < count * 0.65;
    const theta = rng() * Math.PI * 2;
    const radius = nearLotus
      ? 0.42 + Math.pow(rng(), 0.85) * 2.15
      : 1.6 + rng() * 2.9;

    anchors[i * 3] = Math.cos(theta) * radius;
    anchors[i * 3 + 1] = nearLotus ? 0.1 + rng() * 2.6 : 0.05 + rng() * 3.1;
    anchors[i * 3 + 2] = Math.sin(theta) * radius;

    params[i * 4] = rng();
    params[i * 4 + 1] = 0.45 + rng() * 0.95;
    params[i * 4 + 2] = 6.5 + rng() * 11.5;
    params[i * 4 + 3] = rng() > 0.34 ? 0.0 : 1.0; // mostly warm amber-gold with mint accents
  }

  return { count, anchors, params };
}
