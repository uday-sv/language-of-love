import * as THREE from 'three';
import { createSeededRng } from './flowerGeometry';
import { SAKURA_DRIFT_COUNT, SAKURA_TOTAL_BLOSSOMS } from './sakuraTimeline';

export interface SakuraBranchSpec {
  points: ReadonlyArray<[number, number, number]>;
  radiusBase: number;
  radiusTip: number;
  growthDelay: number;
  blossomWeight: number;
}

export const SAKURA_BRANCH_SPECS: readonly SakuraBranchSpec[] = [
  // Primary sweeping bonsai bough entering gracefully from lower-left and arcing across the moon
  {
    points: [
      [-3.3, -1.65, -0.35],
      [-2.1, -0.95, -0.15],
      [-0.85, -0.12, 0.12],
      [0.45, 0.42, 0.25],
      [1.85, 0.72, 0.08],
      [2.95, 1.18, -0.12],
    ],
    radiusBase: 0.135,
    radiusTip: 0.022,
    growthDelay: 0.0,
    blossomWeight: 22,
  },
  // Upper-left ascending crown branch
  {
    points: [
      [-1.35, -0.45, -0.02],
      [-1.05, 0.35, 0.18],
      [-0.65, 1.12, 0.28],
      [-0.12, 1.68, 0.15],
      [0.52, 1.98, 0.02],
    ],
    radiusBase: 0.068,
    radiusTip: 0.014,
    growthDelay: 0.14,
    blossomWeight: 20,
  },
  // Left moon-framing twig
  {
    points: [
      [-1.12, 0.18, 0.12],
      [-1.72, 0.68, 0.24],
      [-2.35, 1.05, 0.12],
      [-2.78, 1.48, -0.05],
    ],
    radiusBase: 0.044,
    radiusTip: 0.011,
    growthDelay: 0.24,
    blossomWeight: 14,
  },
  // Central arching floral spray
  {
    points: [
      [-0.18, 0.16, 0.18],
      [0.25, 0.85, 0.38],
      [0.88, 1.38, 0.42],
      [1.56, 1.72, 0.22],
    ],
    radiusBase: 0.052,
    radiusTip: 0.012,
    growthDelay: 0.22,
    blossomWeight: 18,
  },
  // Lower-right drooping willow-like sakura spray
  {
    points: [
      [0.72, 0.48, 0.22],
      [1.38, 0.18, 0.36],
      [2.05, -0.22, 0.28],
      [2.68, -0.45, 0.08],
    ],
    radiusBase: 0.046,
    radiusTip: 0.011,
    growthDelay: 0.32,
    blossomWeight: 15,
  },
  // Mid-lower balance twig
  {
    points: [
      [-0.55, 0.02, 0.14],
      [-0.08, -0.42, 0.32],
      [0.55, -0.68, 0.25],
      [1.18, -0.78, 0.12],
    ],
    radiusBase: 0.038,
    radiusTip: 0.01,
    growthDelay: 0.3,
    blossomWeight: 12,
  },
  // High delicate zenith twig
  {
    points: [
      [-0.45, 1.25, 0.24],
      [-0.95, 1.72, 0.18],
      [-1.48, 2.02, 0.04],
    ],
    radiusBase: 0.03,
    radiusTip: 0.009,
    growthDelay: 0.38,
    blossomWeight: 10,
  },
  // Far-right delicate tip fork
  {
    points: [
      [1.92, 0.74, 0.08],
      [2.38, 1.18, 0.22],
      [2.85, 1.62, 0.14],
    ],
    radiusBase: 0.028,
    radiusTip: 0.009,
    growthDelay: 0.42,
    blossomWeight: 9,
  },
];

export function createSakuraBranchCurves(): THREE.CatmullRomCurve3[] {
  return SAKURA_BRANCH_SPECS.map(
    (spec) =>
      new THREE.CatmullRomCurve3(
        spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        false,
        'catmullrom',
        0.5,
      ),
  );
}

/**
 * Builds a single 5-petal cupped sakura blossom geometry with characteristic notched petal tips.
 * Each vertex encodes radial distance in uv.y (0 = golden center, 1 = notched pink rim).
 */
export function createSakuraBlossomGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const petalCount = 5;
  const widthSegs = 6;
  const lenSegs = 7;

  let baseVert = 0;

  for (let p = 0; p < petalCount; p++) {
    const petalAngle = (p / petalCount) * Math.PI * 2;
    const cosA = Math.cos(petalAngle);
    const sinA = Math.sin(petalAngle);

    for (let j = 0; j <= lenSegs; j++) {
      const v = j / lenSegs;
      for (let i = 0; i <= widthSegs; i++) {
        const u = i / widthSegs;
        const cx = (u - 0.5) * 2.0; // -1..1 across petal width

        // Classic sakura heart-notched petal outline
        const silhouette = Math.sin(Math.pow(v, 0.72) * Math.PI * 0.96);
        const notch = Math.pow(v, 3.2) * Math.exp(-Math.pow(cx * 4.2, 2.0)) * 0.18;
        const r = Math.max(0.015, v * 0.24 - notch * 0.24);
        const halfW = 0.115 * Math.pow(silhouette, 0.85) * (0.35 + 0.65 * Math.sin(v * Math.PI * 0.85));

        const localX = cx * halfW;
        const localY = r;
        // Soft bowl cup lifting forward (+Z)
        const cupZ =
          Math.sin(v * Math.PI * 0.72) * 0.055 +
          (1.0 - cx * cx) * 0.018 * Math.sin(v * Math.PI);

        // Rotate petal around flower Z axis
        const rx = localX * cosA - localY * sinA;
        const ry = localX * sinA + localY * cosA;
        const rz = cupZ;

        positions.push(rx, ry, rz);
        normals.push(rx * 0.4, ry * 0.4, 1.0);
        uvs.push(u, v);
      }
    }

    const rowStride = widthSegs + 1;
    for (let j = 0; j < lenSegs; j++) {
      for (let i = 0; i < widthSegs; i++) {
        const a = baseVert + j * rowStride + i;
        const b = a + 1;
        const c = a + rowStride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    baseVert += (lenSegs + 1) * rowStride;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single gently curved notched cherry blossom petal for the 900 drifting petals InstancedMesh.
 */
export function createSingleSakuraPetalGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.11, 0.15, 4, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const cx = (u - 0.5) * 2.0;

    const widthProfile = Math.sin(Math.pow(v, 0.75) * Math.PI);
    const notch = Math.pow(v, 3.0) * Math.exp(-Math.pow(cx * 3.8, 2.0)) * 0.025;
    const x = cx * 0.056 * (0.28 + 0.72 * widthProfile);
    const y = (v - 0.5) * 0.145 - notch;
    const z = Math.sin(v * Math.PI) * 0.016 - cx * cx * 0.01;

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export interface SakuraBlossomInstancesData {
  count: number;
  positions: Float32Array;
  quaternions: Float32Array;
  meta: Float32Array; // x=delay, y=scale, z=colorVariant, w=seed
}

export function generateSakuraBlossomInstances(
  curves: THREE.CatmullRomCurve3[],
): SakuraBlossomInstancesData {
  const count = SAKURA_TOTAL_BLOSSOMS;
  const rng = createSeededRng(73219);

  const positions = new Float32Array(count * 3);
  const quaternions = new Float32Array(count * 4);
  const meta = new Float32Array(count * 4);

  const totalWeight = SAKURA_BRANCH_SPECS.reduce((acc, b) => acc + b.blossomWeight, 0);
  const pt = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();

  let cursor = 0;
  SAKURA_BRANCH_SPECS.forEach((spec, branchIdx) => {
    const curve = curves[branchIdx];
    const targetCount =
      branchIdx === SAKURA_BRANCH_SPECS.length - 1
        ? count - cursor
        : Math.max(4, Math.round((spec.blossomWeight / totalWeight) * count));

    for (let k = 0; k < targetCount && cursor < count; k++) {
      // Cluster mostly on outer 78% of each twig so trunk stays visibly sculpted
      const t = 0.22 + rng() * 0.78;
      curve.getPointAt(t, pt);

      const clusterRadius = 0.09 + rng() * 0.28;
      const theta = rng() * Math.PI * 2;
      const phi = (rng() - 0.5) * Math.PI * 0.85;

      const x = pt.x + Math.cos(theta) * Math.cos(phi) * clusterRadius;
      const y = pt.y + Math.sin(phi) * clusterRadius + 0.04;
      const z = pt.z + Math.sin(theta) * Math.cos(phi) * clusterRadius + 0.06;

      positions[cursor * 3] = x;
      positions[cursor * 3 + 1] = y;
      positions[cursor * 3 + 2] = z;

      // Bias blossom faces toward viewer with natural 3D spread
      euler.set(
        (rng() - 0.5) * 1.15,
        (rng() - 0.5) * 1.35,
        rng() * Math.PI * 2,
      );
      q.setFromEuler(euler);
      quaternions[cursor * 4] = q.x;
      quaternions[cursor * 4 + 1] = q.y;
      quaternions[cursor * 4 + 2] = q.z;
      quaternions[cursor * 4 + 3] = q.w;

      meta[cursor * 4] = Math.min(0.75, spec.growthDelay * 0.75 + t * 0.42);
      meta[cursor * 4 + 1] = 0.72 + rng() * 0.58;
      meta[cursor * 4 + 2] = rng();
      meta[cursor * 4 + 3] = rng();
      cursor++;
    }
  });

  return { count, positions, quaternions, meta };
}

export interface SakuraDriftData {
  count: number;
  origins: Float32Array;
  params: Float32Array; // x=phase, y=speed, z=scale, w=tint
}

export function generateSakuraDriftData(): SakuraDriftData {
  const count = SAKURA_DRIFT_COUNT;
  const rng = createSeededRng(91042);

  const origins = new Float32Array(count * 3);
  const params = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    // Spawn across upper canopy & windward left so petals cascade gracefully across the frame
    origins[i * 3] = -4.2 + rng() * 7.8;
    origins[i * 3 + 1] = -0.8 + rng() * 4.2;
    origins[i * 3 + 2] = -1.6 + rng() * 3.4;

    params[i * 4] = rng();
    params[i * 4 + 1] = 0.55 + rng() * 0.95;
    params[i * 4 + 2] = 0.65 + rng() * 0.95;
    params[i * 4 + 3] = rng();
  }

  return { count, origins, params };
}
