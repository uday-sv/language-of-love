import * as THREE from 'three';

export interface LilyPalette {
  name: string;
  throatHex: string;
  midHex: string;
  tipHex: string;
  rimHex: string;
  antherHex: string;
  speckleIntensity: number;
}

export interface LilyBloomSpec {
  id: string;
  /** Bloom head center in bouquet local space */
  headPos: readonly [number, number, number];
  /** Anchor point at gathered lower bouquet stem bundle */
  basePos: readonly [number, number, number];
  /** Natural forward facing target direction (normalized when building orientation) */
  aimDir: readonly [number, number, number];
  /** Overall flower scale */
  scale: number;
  /** Slight twist around stem axis for botanical asymmetry */
  rollRad: number;
  /** Staggered opening delay in [0, 0.36] */
  openDelay: number;
  /** Max flare opening factor (1.0 = full star lily, ~0.72 = poised semi-open bloom) */
  openMax: number;
  palette: LilyPalette;
}

export interface LilyFoliageStemSpec {
  id: string;
  basePos: readonly [number, number, number];
  midPos: readonly [number, number, number];
  tipPos: readonly [number, number, number];
  radiusBase: number;
  radiusTip: number;
}

export interface LilyLeafSpec {
  /** Which stem index (0..7 blooms, 8..10 accent stems) this leaf attaches to */
  stemIndex: number;
  /** Normalized position along the stem curve [0.18..0.72] */
  tAlongStem: number;
  /** Azimuthal angle around the stem (radians) */
  azimuthRad: number;
  /** Outward droop/pitch angle (radians) */
  pitchRad: number;
  /** Leaf length */
  length: number;
  /** Leaf width */
  width: number;
  /** Slight staggered unfurl delay [0..0.35] */
  delay: number;
}

/**
 * Eight sculpted Oriental/Stargazer lilies composed in a balanced, airy 3D bouquet
 * with natural depth parallax, luminous editorial colors, and zero crowding.
 */
export const LILY_BLOOM_SPECS: readonly LilyBloomSpec[] = [
  // Front tier (z = +0.82): Hero ivory-peach lily completely unobstructed in foreground
  {
    id: 'hero-front',
    headPos: [0.0, 0.24, 0.82],
    basePos: [0.0, -2.02, 0.12],
    aimDir: [0.0, 0.18, 0.98],
    scale: 1.0,
    rollRad: 0.16,
    openDelay: 0.0,
    openMax: 1.0,
    palette: {
      name: 'ivory-peach',
      throatHex: '#5a2818',
      midHex: '#f5be98',
      tipHex: '#fff4e3',
      rimHex: '#ffe5bd',
      antherHex: '#ff9c36',
      speckleIntensity: 1.0,
    },
  },
  // Back crown tier (z = -0.38): Tall crimson-rose crown cleanly behind hero
  {
    id: 'crown-top',
    headPos: [0.04, 1.62, -0.38],
    basePos: [0.02, -2.05, -0.06],
    aimDir: [0.02, 0.36, 0.93],
    scale: 0.92,
    rollRad: 0.46,
    openDelay: 0.06,
    openMax: 0.98,
    palette: {
      name: 'velvet-crimson',
      throatHex: '#2c0512',
      midHex: '#c61f47',
      tipHex: '#ff5c80',
      rimHex: '#ffa3ba',
      antherHex: '#ffba49',
      speckleIntensity: 0.38,
    },
  },
  // Mid-left tier (z = +0.10): Luminous Stargazer magenta with clean lateral clearance
  {
    id: 'left-mid',
    headPos: [-1.22, 0.56, 0.1],
    basePos: [-0.1, -2.0, 0.02],
    aimDir: [-0.46, 0.24, 0.85],
    scale: 0.88,
    rollRad: -0.3,
    openDelay: 0.1,
    openMax: 0.98,
    palette: {
      name: 'stargazer-magenta',
      throatHex: '#300728',
      midHex: '#d42c86',
      tipHex: '#ff80c4',
      rimHex: '#ffc6e6',
      antherHex: '#ffb94c',
      speckleIntensity: 0.62,
    },
  },
  // Upper-left back tier (z = -0.54): Champagne-gold accent
  {
    id: 'upper-left',
    headPos: [-1.04, 1.48, -0.54],
    basePos: [-0.08, -2.04, -0.08],
    aimDir: [-0.36, 0.4, 0.84],
    scale: 0.84,
    rollRad: 0.24,
    openDelay: 0.14,
    openMax: 0.96,
    palette: {
      name: 'champagne-gold',
      throatHex: '#462608',
      midHex: '#e3a21e',
      tipHex: '#ffe285',
      rimHex: '#fff3c4',
      antherHex: '#ff7d26',
      speckleIntensity: 0.34,
    },
  },
  // Upper-right back tier (z = -0.48): Deep Bordeaux-Ruby
  {
    id: 'upper-right',
    headPos: [1.06, 1.44, -0.48],
    basePos: [0.09, -2.04, -0.07],
    aimDir: [0.38, 0.38, 0.84],
    scale: 0.85,
    rollRad: -0.26,
    openDelay: 0.18,
    openMax: 0.95,
    palette: {
      name: 'deep-bordeaux',
      throatHex: '#200411',
      midHex: '#8d153d',
      tipHex: '#de3e72',
      rimHex: '#ff96ba',
      antherHex: '#ffb045',
      speckleIntensity: 0.34,
    },
  },
  // Lower-left mid tier (z = +0.24): Warm honey-amber
  {
    id: 'lower-left',
    headPos: [-1.14, -0.46, 0.24],
    basePos: [-0.12, -1.98, 0.05],
    aimDir: [-0.5, 0.04, 0.86],
    scale: 0.78,
    rollRad: 0.6,
    openDelay: 0.22,
    openMax: 0.94,
    palette: {
      name: 'warm-amber',
      throatHex: '#422008',
      midHex: '#d68918',
      tipHex: '#ffce69',
      rimHex: '#ffeaad',
      antherHex: '#ff7a22',
      speckleIntensity: 0.28,
    },
  },
  // Lower-right mid tier (z = +0.26): Dusky coral-crimson
  {
    id: 'lower-right',
    headPos: [1.14, -0.38, 0.26],
    basePos: [0.12, -1.98, 0.05],
    aimDir: [0.48, 0.08, 0.87],
    scale: 0.8,
    rollRad: -0.5,
    openDelay: 0.26,
    openMax: 0.95,
    palette: {
      name: 'coral-crimson',
      throatHex: '#2b0614',
      midHex: '#b8203e',
      tipHex: '#f66078',
      rimHex: '#ffadb9',
      antherHex: '#ffad40',
      speckleIntensity: 0.3,
    },
  },
  // Mid-right tier (z = +0.12): Translucent blush-pearl lily cleanly right of hero
  {
    id: 'poised-accent',
    headPos: [1.18, 0.54, 0.12],
    basePos: [0.08, -2.0, 0.03],
    aimDir: [0.44, 0.24, 0.86],
    scale: 0.84,
    rollRad: 0.32,
    openDelay: 0.3,
    openMax: 0.92,
    palette: {
      name: 'blush-pearl',
      throatHex: '#3c1028',
      midHex: '#df6c9e',
      tipHex: '#ffd7ea',
      rimHex: '#fff2f8',
      antherHex: '#ffc059',
      speckleIntensity: 0.26,
    },
  },
] as const;

/**
 * Three slender botanical grass/foliage accent stems framing the outer silhouette cleanly.
 */
export const LILY_FOLIAGE_STEMS: readonly LilyFoliageStemSpec[] = [
  {
    id: 'accent-left',
    basePos: [-0.14, -1.98, -0.02],
    midPos: [-0.82, -0.95, -0.12],
    tipPos: [-1.42, 0.18, -0.24],
    radiusBase: 0.026,
    radiusTip: 0.008,
  },
  {
    id: 'accent-right',
    basePos: [0.14, -1.98, -0.02],
    midPos: [0.86, -0.92, -0.12],
    tipPos: [1.46, 0.24, -0.22],
    radiusBase: 0.026,
    radiusTip: 0.008,
  },
  {
    id: 'accent-back',
    basePos: [0.0, -2.04, -0.1],
    midPos: [-0.26, -0.45, -0.34],
    tipPos: [-0.42, 1.24, -0.52],
    radiusBase: 0.028,
    radiusTip: 0.009,
  },
] as const;

/**
 * Curated lanceolate 3D lily leaves fanning gracefully from stems — airy & architectural.
 */
export const LILY_LEAF_SPECS: readonly LilyLeafSpec[] = [
  // Lower fan leaves framing the bouquet waist cleanly
  { stemIndex: 0, tAlongStem: 0.26, azimuthRad: -2.35, pitchRad: 1.08, length: 1.15, width: 0.21, delay: 0.0 },
  { stemIndex: 0, tAlongStem: 0.34, azimuthRad: 2.32, pitchRad: 1.06, length: 1.12, width: 0.2, delay: 0.04 },
  { stemIndex: 0, tAlongStem: 0.44, azimuthRad: 0.08, pitchRad: 1.12, length: 0.94, width: 0.18, delay: 0.08 },
  { stemIndex: 1, tAlongStem: 0.28, azimuthRad: -0.42, pitchRad: 1.14, length: 1.02, width: 0.19, delay: 0.06 },
  { stemIndex: 1, tAlongStem: 0.42, azimuthRad: 2.65, pitchRad: 1.05, length: 0.98, width: 0.18, delay: 0.12 },
  // Mid-left & lower-left graceful leaves
  { stemIndex: 2, tAlongStem: 0.3, azimuthRad: -1.95, pitchRad: 0.96, length: 1.18, width: 0.21, delay: 0.08 },
  { stemIndex: 2, tAlongStem: 0.56, azimuthRad: -2.6, pitchRad: 1.02, length: 0.88, width: 0.17, delay: 0.16 },
  { stemIndex: 5, tAlongStem: 0.28, azimuthRad: -1.55, pitchRad: 1.05, length: 1.06, width: 0.19, delay: 0.1 },
  { stemIndex: 5, tAlongStem: 0.54, azimuthRad: -1.15, pitchRad: 0.98, length: 0.84, width: 0.16, delay: 0.2 },
  // Mid-right & lower-right graceful leaves
  { stemIndex: 4, tAlongStem: 0.32, azimuthRad: 1.9, pitchRad: 0.98, length: 1.16, width: 0.21, delay: 0.1 },
  { stemIndex: 4, tAlongStem: 0.58, azimuthRad: 2.45, pitchRad: 1.04, length: 0.88, width: 0.17, delay: 0.18 },
  { stemIndex: 6, tAlongStem: 0.3, azimuthRad: 1.48, pitchRad: 1.06, length: 1.08, width: 0.19, delay: 0.12 },
  { stemIndex: 6, tAlongStem: 0.54, azimuthRad: 0.98, pitchRad: 0.96, length: 0.84, width: 0.16, delay: 0.22 },
  // Upper-stem slender leaves for airy height balance
  { stemIndex: 3, tAlongStem: 0.48, azimuthRad: -2.2, pitchRad: 0.94, length: 0.92, width: 0.17, delay: 0.18 },
  { stemIndex: 3, tAlongStem: 0.66, azimuthRad: -0.95, pitchRad: 1.02, length: 0.74, width: 0.14, delay: 0.24 },
  { stemIndex: 7, tAlongStem: 0.44, azimuthRad: 1.25, pitchRad: 1.0, length: 0.86, width: 0.16, delay: 0.2 },
  // Outer framing blades on foliage accent stems
  { stemIndex: 8, tAlongStem: 0.36, azimuthRad: -1.8, pitchRad: 0.9, length: 1.1, width: 0.18, delay: 0.14 },
  { stemIndex: 8, tAlongStem: 0.68, azimuthRad: -2.25, pitchRad: 0.88, length: 0.86, width: 0.15, delay: 0.24 },
  { stemIndex: 9, tAlongStem: 0.38, azimuthRad: 1.85, pitchRad: 0.9, length: 1.1, width: 0.18, delay: 0.16 },
  { stemIndex: 9, tAlongStem: 0.68, azimuthRad: 2.25, pitchRad: 0.88, length: 0.86, width: 0.15, delay: 0.26 },
] as const;

/**
 * Builds the smooth curved 3D spline for a lily bloom stem from the gathered base
 * up to the flower receptacle with a subtle organic botanical bow.
 */
export function createLilyStemCurve(spec: LilyBloomSpec): THREE.CatmullRomCurve3 {
  const base = new THREE.Vector3(...spec.basePos);
  const head = new THREE.Vector3(...spec.headPos);

  // Subtle botanical bow outward in the middle and graceful neck bend near the bloom
  const p1 = new THREE.Vector3().lerpVectors(base, head, 0.34);
  p1.x *= 0.62;
  p1.z += (head.z - base.z) * 0.12 - 0.06;

  const p2 = new THREE.Vector3().lerpVectors(base, head, 0.72);
  p2.x += Math.sign(head.x || 1) * 0.08;
  p2.z -= 0.05;

  // Offset stem end slightly behind the flower receptacle along reverse aimDir
  const aim = new THREE.Vector3(...spec.aimDir).normalize();
  const neck = head.clone().addScaledVector(aim, -0.11 * spec.scale);

  return new THREE.CatmullRomCurve3([base, p1, p2, neck], false, 'catmullrom', 0.5);
}

/**
 * Returns all 11 stem curves (8 bloom stems + 3 foliage accent stems).
 */
export function createAllLilyStemCurves(): THREE.CatmullRomCurve3[] {
  const curves: THREE.CatmullRomCurve3[] = LILY_BLOOM_SPECS.map((spec) =>
    createLilyStemCurve(spec),
  );
  for (const accent of LILY_FOLIAGE_STEMS) {
    curves.push(
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(...accent.basePos),
          new THREE.Vector3(...accent.midPos),
          new THREE.Vector3(...accent.tipPos),
        ],
        false,
        'catmullrom',
        0.5,
      ),
    );
  }
  return curves;
}

/**
 * Generates a smooth, organically tapered tubular 3D stem along a CatmullRomCurve3.
 * UV.y runs 0 (base) -> 1 (tip) so shaders can cleanly sweep growth along the stem.
 */
export function createTaperedStemGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments = 28,
  radialSegments = 8,
  radiusBase = 0.036,
  radiusTip = 0.017,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertexCount = (tubularSegments + 1) * (radialSegments + 1);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const normal = new THREE.Vector3();

  let vIdx = 0;
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = THREE.MathUtils.lerp(radiusBase, radiusTip, Math.pow(t, 0.85));

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      normal
        .set(
          cos * N.x + sin * B.x,
          cos * N.y + sin * B.y,
          cos * N.z + sin * B.z,
        )
        .normalize();

      positions[vIdx * 3] = pt.x + radius * normal.x;
      positions[vIdx * 3 + 1] = pt.y + radius * normal.y;
      positions[vIdx * 3 + 2] = pt.z + radius * normal.z;

      normals[vIdx * 3] = normal.x;
      normals[vIdx * 3 + 1] = normal.y;
      normals[vIdx * 3 + 2] = normal.z;

      uvs[vIdx * 2] = u;
      uvs[vIdx * 2 + 1] = t;
      vIdx++;
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * Generates a single parametric Oriental lily petal mesh in canonical local space:
 * - Pivot at base (0, 0, 0)
 * - Length along +Y in [0, 1]
 * - Width along X centered at 0, graceful tapered outline with pointed apex
 * - Sculpted raised midrib crease + gentle cup profile along Z
 *
 * The vertex shader smoothly bends this canonical petal from a closed teardrop bud (uOpen = 0)
 * into a gracefully flared & reflexed star-lily petal (uOpen = 1).
 */
export function createLilyPetalGeometry(
  widthSegments = 16,
  lengthSegments = 26,
): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, widthSegments, lengthSegments);
  // Shift so v=0 sits at y=0 (pivot) and v=1 sits at y=1 (petal tip)
  geometry.translate(0, 0.5, 0);

  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i); // 0..1 across width
    const v = uv.getY(i); // 0..1 base to tip
    const centeredX = (u - 0.5) * 2.0; // -1..1

    // Organic Oriental lily profile: slim claw, lush rounded-elliptical belly, silky tapered apex
    const belly = Math.pow(Math.sin(Math.pow(v, 0.82) * Math.PI), 0.76);
    const tipSharpness = 1.0 - Math.pow(v, 3.6) * 0.16;
    const baseClaw = THREE.MathUtils.lerp(0.14, 1.0, Math.min(1, v / 0.15));
    const halfWidth = 0.268 * belly * tipSharpness * baseClaw;

    const x = centeredX * halfWidth;
    const y = v;

    // Gentle cupped cross-section + crisp subtle midrib ridge down center + slight ruffled edge
    const edgeAbs = Math.abs(centeredX);
    const cup = (1.0 - edgeAbs * edgeAbs) * 0.055 * Math.sin(v * Math.PI);
    const midrib = Math.exp(-Math.pow(centeredX * 6.5, 2.0)) * 0.018 * Math.sin(v * Math.PI);
    const subtleRuffle =
      Math.sin(v * Math.PI * 3.0) * 0.011 * Math.pow(edgeAbs, 2.2) * Math.sin(v * Math.PI);
    const z = cup + midrib + subtleRuffle;

    pos.setXYZ(i, x, y, z);
  }

  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Generates a sleek, pointed lanceolate 3D lily leaf with natural longitudinal arch
 * and subtle central V-fold crease. Pivot sits cleanly at base (0, 0, 0), length along +Y.
 */
export function createLilyLeafGeometry(
  widthSegments = 8,
  lengthSegments = 18,
): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1, widthSegments, lengthSegments);
  geometry.translate(0, 0.5, 0);

  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const cx = (u - 0.5) * 2.0;

    // Slender lanceolate profile: gently widens from stem, tapers to a clean pointed blade tip
    const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI);
    const x = cx * 0.5 * widthProfile;

    // Graceful outward drooping arch along length + crisp V-crease down center vein
    const archAngle = v * 0.82;
    const y = Math.sin(archAngle) / 0.82 * 0.96;
    const archZ = (1.0 - Math.cos(archAngle)) * 0.52;
    const vFold = (1.0 - Math.abs(cx)) * 0.042 * Math.sin(v * Math.PI);
    const z = archZ - vFold;

    pos.setXYZ(i, x, y, z);
  }

  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Computes deterministic world-space bounding extents of the 3D Lily Bouquet
 * for accurate responsive framing and automated unit verification.
 */
export function computeLilyBouquetBounds(): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  width: number;
  height: number;
  centerY: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const bloom of LILY_BLOOM_SPECS) {
    const pad = bloom.scale * 0.62;
    minX = Math.min(minX, bloom.headPos[0] - pad, bloom.basePos[0]);
    maxX = Math.max(maxX, bloom.headPos[0] + pad, bloom.basePos[0]);
    minY = Math.min(minY, bloom.headPos[1] - pad, bloom.basePos[1]);
    maxY = Math.max(maxY, bloom.headPos[1] + pad, bloom.basePos[1]);
    minZ = Math.min(minZ, bloom.headPos[2] - pad, bloom.basePos[2]);
    maxZ = Math.max(maxZ, bloom.headPos[2] + pad, bloom.basePos[2]);
  }

  for (const stem of LILY_FOLIAGE_STEMS) {
    for (const p of [stem.basePos, stem.midPos, stem.tipPos]) {
      minX = Math.min(minX, p[0]);
      maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
      minZ = Math.min(minZ, p[2]);
      maxZ = Math.max(maxZ, p[2]);
    }
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    width: maxX - minX,
    height: maxY - minY,
    centerY: (minY + maxY) * 0.5,
  };
}
