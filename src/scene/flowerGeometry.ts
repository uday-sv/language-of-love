import * as THREE from 'three';
import {
  TOTAL_SENTENCES,
  expandSentences,
  CLOSEUP_PHRASES,
} from '../data/languageData';

export const LAYER_PETAL = 0;
export const LAYER_STEM = 1;
export const LAYER_LEAF = 2;
export const LAYER_SEPAL = 3;
export const LAYER_HEART = 4;

export const SPRITE_BUDGET = {
  petals: 16380,
  heart: 260, // total petal + heart = 16,640 (75.00%)
  stem: 2662, // 12.00%
  leaves: 1775, // 8.00%
  sepals: 1109, // 5.00%
} as const;

export const GOLDEN_ANGLE_RAD = (137.50776405 * Math.PI) / 180;
export const ROSE_RECEPTACLE_Y = 1.64;

export interface RoseInstanceBuffers {
  count: number;
  startPos: Float32Array;
  budPos: Float32Array;
  bloomPos: Float32Array;
  budRight: Float32Array;
  budUp: Float32Array;
  bloomRight: Float32Array;
  bloomUp: Float32Array;
  /** x = layerType (0..4), y = petalLayerNorm (0..1) or stemGrowthT, z = edgeHighlight (0..1), w = petalU or radialNorm */
  meta: Float32Array;
  /** x = delay (0..1), y = seed (0..1), z = baseScale, w = langAtlasSlot (0..233) */
  params: Float32Array;
  layerCounts: {
    petal: number;
    heart: number;
    stem: number;
    leaf: number;
    sepal: number;
  };
}

export interface FloatingWordSpec {
  position: [number, number, number];
  velocity: [number, number, number];
  scale: number;
  isMint: boolean;
  fadeIn: number;
  fadeOut: number;
  atlasSlot: number;
  seed: number;
}

export interface CloseupWordSpec {
  phraseIndex: number;
  position: [number, number, number];
  tiltZ: number;
  tiltY: number;
  scale: number;
  driftSpeed: number;
  phaseOffset: number;
  seed: number;
}

/** Deterministic fast PRNG (Mulberry32) so flower layout is 100% reproducible. */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Evaluates a point on a petal in the closed bud state (tall, overlapping egg).
 */
export function evaluatePetalBud(
  layer: number,
  petalAngle: number,
  u: number,
  v: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const uClamped = Math.max(0.001, Math.min(0.999, u));
  const eggSwell = Math.sin(Math.pow(uClamped, 0.72) * Math.PI);
  const baseRadius = 0.08 + layer * 0.045;
  const maxSwell = 0.24 + layer * 0.065;
  const apexTuck = Math.pow(uClamped, 2.1) * (0.05 + layer * 0.018);
  const radius = Math.max(0.035, baseRadius + eggSwell * maxSwell - apexTuck);

  // Overlapping azimuthal wrap around the tall egg bud
  const spanProfile = Math.sin(Math.pow(uClamped, 0.62) * Math.PI * 0.92 + 0.14);
  const halfAngle = (0.62 + layer * 0.04) * spanProfile;
  const spiralTwist = uClamped * (0.45 - layer * 0.04);
  const theta = petalAngle + v * halfAngle + spiralTwist;

  // Subtle radial overlap so petals nest cleanly without colliding
  const radialOffset = (v * 0.022 + Math.abs(v) * 0.014) * (1 + layer * 0.12);
  const r = radius + radialOffset;

  const heightSpan = 2.28 + layer * 0.07;
  const y =
    ROSE_RECEPTACLE_Y +
    uClamped * heightSpan -
    v * v * 0.12 * (1 - uClamped * 0.6);

  return out.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
}

/**
 * Evaluates a point on a petal in the fully opened rose bloom state:
 * 5 concentric golden-angle layers, wide ruffled spoon silhouette with rolled lip.
 */
export function evaluatePetalBloom(
  layer: number,
  petalAngle: number,
  u: number,
  v: number,
  petalSeed: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const uClamped = Math.max(0.001, Math.min(0.999, u));
  const layerNorm = layer / 4; // 0 inner .. 1 outer

  // Progressive opening angles: inner layers stay cupped; outer layers flare open widely
  const tiltAngles = [0.34, 0.64, 0.94, 1.24, 1.48];
  const baseTilt = tiltAngles[layer];
  const petalLength = 1.68 + layer * 0.36;

  // Rose petal curved meridian: rises first, then opens outward, then curls back at lip
  const flareCurve = Math.pow(uClamped, 1.04);
  const lipCurl = Math.pow(Math.max(0, (uClamped - 0.54) / 0.46), 2.0) * (0.48 + layerNorm * 0.45);
  const localAngle = baseTilt * (0.52 + 0.48 * flareCurve) + lipCurl;

  const baseOffsetR = 0.12 + layer * 0.15;
  const radialArc = baseOffsetR + petalLength * Math.pow(uClamped, 0.94) * Math.sin(Math.min(Math.PI * 0.85, localAngle));
  const verticalArc =
    ROSE_RECEPTACLE_Y +
    0.08 +
    petalLength * Math.pow(uClamped, 0.9) * Math.cos(localAngle * 0.84) -
    lipCurl * 0.36 * petalLength * 0.32;

  // Spoon/heart width profile widest near u = 0.68
  const widthEnvelope = Math.pow(
    Math.sin(Math.pow(uClamped, 0.66) * Math.PI * 0.93 + 0.07),
    0.72,
  );
  const halfSpan = (0.46 + layer * 0.085) * widthEnvelope;
  const spiralTwist = uClamped * (0.28 - layerNorm * 0.16);
  const theta = petalAngle + v * halfSpan + spiralTwist;

  // Organic cupping + ruffled wavy lip
  const cupDepth = (1 - v * v) * (0.15 + layerNorm * 0.13) * Math.sin(uClamped * Math.PI);
  const edgeRollBack = Math.pow(Math.abs(v), 2.2) * Math.pow(uClamped, 1.5) * (0.13 + layerNorm * 0.11);
  const waveRuffle =
    Math.sin(v * Math.PI * 2.5 + petalSeed * 6.2831) *
    Math.pow(uClamped, 1.75) *
    (0.05 + layerNorm * 0.06);
  const centerDip =
    Math.exp(-v * v * 12) * Math.pow(Math.max(0, (uClamped - 0.72) / 0.28), 2) * (0.04 + layerNorm * 0.07);

  const finalR = Math.max(0.04, radialArc + cupDepth + edgeRollBack * 0.55 + waveRuffle * 0.6);
  const finalY = verticalArc + waveRuffle - edgeRollBack * 0.42 - centerDip;

  return out.set(Math.cos(theta) * finalR, finalY, Math.sin(theta) * finalR);
}

/**
 * Builds the gently curved Catmull-Rom rose stem curve from bottom (t=0) to receptacle (t=1).
 */
export function createStemCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, -4.3, 0.05),
    new THREE.Vector3(0.28, -2.55, -0.1),
    new THREE.Vector3(-0.24, -0.7, 0.14),
    new THREE.Vector3(0.05, 0.85, -0.02),
    new THREE.Vector3(0.0, ROSE_RECEPTACLE_Y + 0.06, 0.0),
  ]);
}

function writeVec3(arr: Float32Array, index: number, v: THREE.Vector3) {
  const o = index * 3;
  arr[o] = v.x;
  arr[o + 1] = v.y;
  arr[o + 2] = v.z;
}

function safeNormalize(v: THREE.Vector3, fallbackX: number, fallbackY: number, fallbackZ: number) {
  const len = v.length();
  if (len < 1e-5 || !Number.isFinite(len)) {
    v.set(fallbackX, fallbackY, fallbackZ);
  } else {
    v.divideScalar(len);
  }
  return v;
}

/**
 * Generates all 22,186 rose text sprite instances with exact distribution:
 * ~75% petals (including glowing green heart), 12% stem, 8% leaves, 5% sepals.
 */
export function generateRoseInstances(): RoseInstanceBuffers {
  const sentences = expandSentences();
  const count = sentences.length;
  if (count !== TOTAL_SENTENCES) {
    throw new Error(`Expected ${TOTAL_SENTENCES} sentences, got ${count}`);
  }

  const rng = createSeededRng(20260514);

  // Shuffle sentence indices deterministically so all 117 languages mix naturally across every organ
  const shuffledOrder = new Int32Array(count);
  for (let i = 0; i < count; i++) shuffledOrder[i] = i;
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = shuffledOrder[i];
    shuffledOrder[i] = shuffledOrder[j];
    shuffledOrder[j] = tmp;
  }

  const startPos = new Float32Array(count * 3);
  const budPos = new Float32Array(count * 3);
  const bloomPos = new Float32Array(count * 3);
  const budRight = new Float32Array(count * 3);
  const budUp = new Float32Array(count * 3);
  const bloomRight = new Float32Array(count * 3);
  const bloomUp = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4);
  const params = new Float32Array(count * 4);

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const startV = new THREE.Vector3();

  let cursor = 0;
  const layerCounts = {
    petal: 0,
    heart: 0,
    stem: 0,
    leaf: 0,
    sepal: 0,
  };

  const assignCommonParams = (
    idx: number,
    delay: number,
    baseScale: number,
  ) => {
    const sentence = sentences[shuffledOrder[idx]];
    const atlasSlot = sentence.langIndex * 2 + sentence.variantIndex;
    const o = idx * 4;
    params[o] = delay;
    params[o + 1] = rng();
    params[o + 2] = baseScale;
    params[o + 3] = atlasSlot;
  };

  // =========================================================================
  // 1. PETALS (5 concentric layers, golden angle 137.5°, 16,380 sprites)
  // =========================================================================
  const petalLayerConfig = [
    { layer: 0, petalCount: 5, spritesPerPetal: 340, rows: 20 },
    { layer: 1, petalCount: 6, spritesPerPetal: 450, rows: 23 },
    { layer: 2, petalCount: 7, spritesPerPetal: 540, rows: 26 },
    { layer: 3, petalCount: 7, spritesPerPetal: 600, rows: 28 },
    { layer: 4, petalCount: 8, spritesPerPetal: 500, rows: 26 },
  ];

  let globalPetalIndex = 0;
  const epsU = 0.008;
  const epsV = 0.015;

  for (const cfg of petalLayerConfig) {
    const layerNorm = cfg.layer / 4;
    for (let p = 0; p < cfg.petalCount; p++) {
      const petalAngle = globalPetalIndex * GOLDEN_ANGLE_RAD;
      const petalSeed = rng();
      globalPetalIndex++;

      // Precompute row weights based on petal width so rows have uniform word spacing
      const rowWeights: number[] = [];
      let totalWeight = 0;
      for (let r = 0; r < cfg.rows; r++) {
        const uRow = 0.06 + (r / (cfg.rows - 1)) * 0.91;
        const w = Math.max(0.28, Math.sin(Math.pow(uRow, 0.68) * Math.PI * 0.94 + 0.06));
        rowWeights.push(w);
        totalWeight += w;
      }

      // Integer sprite counts per row summing strictly to cfg.spritesPerPetal
      const rowCounts: number[] = [];
      let allocated = 0;
      for (let r = 0; r < cfg.rows; r++) {
        const c = Math.max(3, Math.round((rowWeights[r] / totalWeight) * cfg.spritesPerPetal));
        rowCounts.push(c);
        allocated += c;
      }
      // Adjust exact sum
      let diff = cfg.spritesPerPetal - allocated;
      let adjustRow = Math.floor(cfg.rows / 2);
      while (diff !== 0) {
        if (diff > 0) {
          rowCounts[adjustRow]++;
          diff--;
        } else if (rowCounts[adjustRow] > 3) {
          rowCounts[adjustRow]--;
          diff++;
        }
        adjustRow = (adjustRow + 1) % cfg.rows;
      }

      for (let r = 0; r < cfg.rows; r++) {
        const uBase = 0.06 + (r / (cfg.rows - 1)) * 0.91;
        const cols = rowCounts[r];
        for (let c = 0; c < cols; c++) {
          const idx = cursor++;
          layerCounts.petal++;

          const vFrac = cols === 1 ? 0 : (c / (cols - 1)) * 2 - 1;
          const u = Math.min(0.99, Math.max(0.03, uBase + (rng() - 0.5) * 0.014));
          const v = Math.min(0.98, Math.max(-0.98, vFrac * 0.96 + (rng() - 0.5) * (0.45 / cols)));

          // Bud surface position & tangent basis (text runs along petal width v)
          evaluatePetalBud(cfg.layer, petalAngle, u, v, p0);
          evaluatePetalBud(cfg.layer, petalAngle, u, Math.min(0.995, v + epsV), p1);
          evaluatePetalBud(cfg.layer, petalAngle, u, Math.max(-0.995, v - epsV), p2);
          safeNormalize(right.subVectors(p1, p2), 1, 0, 0);

          evaluatePetalBud(cfg.layer, petalAngle, Math.min(0.998, u + epsU), v, p1);
          evaluatePetalBud(cfg.layer, petalAngle, Math.max(0.002, u - epsU), v, p2);
          safeNormalize(up.subVectors(p1, p2), 0, 1, 0);

          writeVec3(budPos, idx, p0);
          writeVec3(budRight, idx, right);
          writeVec3(budUp, idx, up);

          // Scattered horizontal streaming start position from left/right edges
          const streamSide = rng() < 0.5 ? -1 : 1;
          startV.set(
            streamSide * (7.2 + rng() * 8.5),
            p0.y + (rng() - 0.5) * 3.1,
            p0.z + (rng() - 0.5) * 2.8,
          );
          writeVec3(startPos, idx, startV);

          // Bloom surface position & tangent basis
          evaluatePetalBloom(cfg.layer, petalAngle, u, v, petalSeed, p0);
          evaluatePetalBloom(cfg.layer, petalAngle, u, Math.min(0.995, v + epsV), petalSeed, p1);
          evaluatePetalBloom(cfg.layer, petalAngle, u, Math.max(-0.995, v - epsV), petalSeed, p2);
          safeNormalize(right.subVectors(p1, p2), 1, 0, 0);

          evaluatePetalBloom(cfg.layer, petalAngle, Math.min(0.998, u + epsU), v, petalSeed, p1);
          evaluatePetalBloom(cfg.layer, petalAngle, Math.max(0.002, u - epsU), v, petalSeed, p2);
          safeNormalize(up.subVectors(p1, p2), 0, 1, 0);

          writeVec3(bloomPos, idx, p0);
          writeVec3(bloomRight, idx, right);
          writeVec3(bloomUp, idx, up);

          // Edge highlight along petal lip and margins (pale pink/white shimmer)
          const tipEdge = Math.max(0, (u - 0.74) / 0.26);
          const sideEdge = Math.max(0, (Math.abs(v) - 0.72) / 0.28);
          const edgeHighlight = Math.min(1, Math.pow(Math.max(tipEdge, sideEdge * 0.85), 1.4));

          const mo = idx * 4;
          meta[mo] = LAYER_PETAL;
          meta[mo + 1] = layerNorm;
          meta[mo + 2] = edgeHighlight;
          meta[mo + 3] = u;

          // Streaming arrival delay: inner/outer stagger across 0..0.85
          const delay = Math.min(0.92, rng() * 0.78 + (1 - layerNorm) * 0.12);
          const baseScale = 0.044 + layerNorm * 0.014 + rng() * 0.012;
          assignCommonParams(idx, delay, baseScale);
        }
      }
    }
  }

  // =========================================================================
  // 2. GLOWING GREEN HEART CENTER (260 sprites, part of the 75% flower head)
  // =========================================================================
  for (let i = 0; i < SPRITE_BUDGET.heart; i++) {
    const idx = cursor++;
    layerCounts.heart++;

    const frac = i / SPRITE_BUDGET.heart;
    const angle = i * GOLDEN_ANGLE_RAD;
    const radBud = 0.02 + Math.sqrt(frac) * 0.16;
    const radBloom = 0.025 + Math.sqrt(frac) * 0.27;
    const yBud = ROSE_RECEPTACLE_Y + 0.34 + (1 - frac) * 0.32;
    const yBloom = ROSE_RECEPTACLE_Y + 0.38 + (1 - frac) * 0.24;

    p0.set(Math.cos(angle) * radBud, yBud, Math.sin(angle) * radBud);
    writeVec3(budPos, idx, p0);

    const streamSide = rng() < 0.5 ? -1 : 1;
    startV.set(streamSide * (8.0 + rng() * 6.0), yBud + (rng() - 0.5) * 2.0, (rng() - 0.5) * 2.0);
    writeVec3(startPos, idx, startV);

    p1.set(Math.cos(angle) * radBloom, yBloom, Math.sin(angle) * radBloom);
    writeVec3(bloomPos, idx, p1);

    // Tangential spiral orientation facing upward so top-down view reads radiating text
    right.set(-Math.sin(angle), 0.15, Math.cos(angle)).normalize();
    up.set(Math.cos(angle), 0.65, Math.sin(angle)).normalize();
    writeVec3(budRight, idx, right);
    writeVec3(budUp, idx, up);
    writeVec3(bloomRight, idx, right);
    writeVec3(bloomUp, idx, up);

    const mo = idx * 4;
    meta[mo] = LAYER_HEART;
    meta[mo + 1] = frac;
    meta[mo + 2] = 1.0 - frac * 0.5;
    meta[mo + 3] = frac;

    assignCommonParams(idx, 0.25 + rng() * 0.55, 0.036 + rng() * 0.01);
  }

  // =========================================================================
  // 3. CURVED STEM (Catmull-Rom tube, 2,662 sprites, 12%)
  // =========================================================================
  const stemCurve = createStemCurve();
  const stemSamples = 200;
  const stemFrames = stemCurve.computeFrenetFrames(stemSamples, false);

  for (let i = 0; i < SPRITE_BUDGET.stem; i++) {
    const idx = cursor++;
    layerCounts.stem++;

    const stemT = (i + rng() * 0.85) / SPRITE_BUDGET.stem;
    const frameIdx = Math.min(stemSamples, Math.floor(stemT * stemSamples));
    const center = stemCurve.getPointAt(Math.min(1, Math.max(0, stemT)));
    const tangent = stemFrames.tangents[frameIdx];
    const normal = stemFrames.normals[frameIdx];
    const binormal = stemFrames.binormals[frameIdx];

    // Tube radius tapers gently and flares into receptacle at top
    const receptacleFlare = Math.pow(Math.max(0, (stemT - 0.9) / 0.1), 2) * 0.12;
    const tubeRadius = 0.11 - stemT * 0.02 + receptacleFlare;

    const ringAngle = i * 2.399963 + stemT * 18.0;
    const cosA = Math.cos(ringAngle);
    const sinA = Math.sin(ringAngle);

    // Radial offset on tube surface
    p0.copy(center)
      .addScaledVector(normal, cosA * tubeRadius)
      .addScaledVector(binormal, sinA * tubeRadius);

    // Circumferential tangent as text horizontal direction; stem tangent as up
    right
      .set(0, 0, 0)
      .addScaledVector(normal, -sinA)
      .addScaledVector(binormal, cosA)
      .normalize();
    up.copy(tangent).normalize();

    writeVec3(budPos, idx, p0);
    writeVec3(bloomPos, idx, p0);
    writeVec3(budRight, idx, right);
    writeVec3(budUp, idx, up);
    writeVec3(bloomRight, idx, right);
    writeVec3(bloomUp, idx, up);

    // Grow upward from below their final position
    startV.set(
      p0.x + (rng() - 0.5) * 0.65,
      p0.y - 1.15 - rng() * 0.7,
      p0.z + (rng() - 0.5) * 0.65,
    );
    writeVec3(startPos, idx, startV);

    const mo = idx * 4;
    meta[mo] = LAYER_STEM;
    meta[mo + 1] = stemT; // upward growth order (0 at bottom -> 1 at bud)
    meta[mo + 2] = 0.35 + receptacleFlare * 2.5;
    meta[mo + 3] = stemT;

    assignCommonParams(idx, stemT, 0.042 + rng() * 0.012);
  }

  // =========================================================================
  // 4. THREE VEINED LEAVES (1,775 sprites, 8%: outline + midrib + lateral veins)
  // =========================================================================
  const leafConfigs = [
    { stemT: 0.27, azimuth: 0.25, length: 1.58, maxHalfWidth: 0.50, pitch: 0.36, count: 585 },
    { stemT: 0.50, azimuth: 2.92, length: 1.72, maxHalfWidth: 0.54, pitch: 0.32, count: 605 },
    { stemT: 0.71, azimuth: -0.45, length: 1.48, maxHalfWidth: 0.46, pitch: 0.40, count: 585 },
  ];

  const leafForward = new THREE.Vector3();
  const leafSide = new THREE.Vector3();
  const leafNormal = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  const leafHalfWidthProfile = (s: number) => {
    const clamped = Math.max(0, Math.min(1, s));
    const base = Math.pow(Math.sin(Math.pow(clamped, 0.72) * Math.PI), 0.78);
    // Subtle rose-leaf serration along margin
    const serration = 1 + 0.045 * Math.sin(clamped * Math.PI * 12);
    return base * serration;
  };

  for (const leaf of leafConfigs) {
    const attach = stemCurve.getPointAt(leaf.stemT);
    // Local orthonormal leaf frame tilted slightly so leaf blades face outward/viewer cleanly
    leafForward
      .set(
        Math.cos(leaf.azimuth) * Math.cos(leaf.pitch),
        Math.sin(leaf.pitch),
        Math.sin(leaf.azimuth) * Math.cos(leaf.pitch),
      )
      .normalize();
    leafSide.crossVectors(worldUp, leafForward).normalize();
    // Tilt blade slightly forward (towards +Z / upward) so the silhouette reads clearly from front & orbit
    leafNormal.crossVectors(leafForward, leafSide).normalize();
    leafSide.lerp(new THREE.Vector3(0, 0.55, 0.83).normalize(), 0.28).normalize();
    leafNormal.crossVectors(leafForward, leafSide).normalize();

    const outlineCount = Math.floor(leaf.count * 0.46);
    const midribCount = Math.floor(leaf.count * 0.18);
    const veinCount = leaf.count - outlineCount - midribCount;

    const placeLeafPoint = (
      s: number,
      wNorm: number,
      edgeGlow: number,
      tangentS: number,
      tangentW: number,
      scaleMul: number,
    ) => {
      const idx = cursor++;
      layerCounts.leaf++;

      const hw = leafHalfWidthProfile(Math.max(0, s)) * leaf.maxHalfWidth;
      const distAlong = s * leaf.length;
      const distAcross = wNorm * hw;
      // Graceful outward droop + slight V-trough fold along midrib
      const droop = -0.32 * s * s * leaf.length + 0.1 * Math.sin(Math.max(0, s) * Math.PI);
      const vFold = Math.abs(distAcross) * 0.16;

      p0.copy(attach)
        .addScaledVector(leafForward, distAlong)
        .addScaledVector(leafSide, distAcross)
        .addScaledVector(leafNormal, droop + vFold);

      right
        .set(0, 0, 0)
        .addScaledVector(leafForward, tangentS)
        .addScaledVector(leafSide, tangentW)
        .normalize();
      up.crossVectors(leafNormal, right).normalize();

      writeVec3(budPos, idx, p0);
      writeVec3(bloomPos, idx, p0);
      writeVec3(budRight, idx, right);
      writeVec3(budUp, idx, up);
      writeVec3(bloomRight, idx, right);
      writeVec3(bloomUp, idx, up);

      // Unfurl outward from stem attachment point
      startV.copy(attach).add(
        new THREE.Vector3((rng() - 0.5) * 0.25, -0.35 - rng() * 0.25, (rng() - 0.5) * 0.25),
      );
      writeVec3(startPos, idx, startV);

      const growthT = Math.min(0.98, leaf.stemT + Math.max(0, s) * 0.22);
      const mo = idx * 4;
      meta[mo] = LAYER_LEAF;
      meta[mo + 1] = growthT;
      meta[mo + 2] = edgeGlow;
      meta[mo + 3] = Math.max(0, Math.min(1, s));

      assignCommonParams(idx, growthT, (0.046 + rng() * 0.011) * scaleMul);
    };

    // 4a. Crisp leaf margin outline (left + right edges)
    for (let i = 0; i < outlineCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const pairIdx = Math.floor(i / 2);
      const halfPairs = Math.max(1, Math.floor(outlineCount / 2) - 1);
      const s = 0.03 + (pairIdx / halfPairs) * 0.96;
      const jitterW = side * (0.96 + (rng() - 0.5) * 0.05);
      const slope = (leafHalfWidthProfile(Math.min(1, s + 0.02)) - leafHalfWidthProfile(Math.max(0, s - 0.02))) / 0.04;
      placeLeafPoint(s, jitterW, 0.96, 1.0, side * slope * 0.45, 1.08);
    }

    // 4b. Central midrib + short petiole
    for (let i = 0; i < midribCount; i++) {
      const s = -0.06 + (i / Math.max(1, midribCount - 1)) * 1.03;
      const wJitter = (rng() - 0.5) * 0.06;
      placeLeafPoint(s, wJitter, 0.9, 1.0, 0.0, 1.02);
    }

    // 4c. 6 pairs of curving pinnate veins from midrib to edge
    const veinRoots = [0.16, 0.29, 0.42, 0.55, 0.68, 0.81];
    for (let i = 0; i < veinCount; i++) {
      const veinPair = i % veinRoots.length;
      const side = Math.floor(i / veinRoots.length) % 2 === 0 ? 1 : -1;
      const tAlongVein = 0.08 + rng() * 0.88;
      const sRoot = veinRoots[veinPair];
      const s = Math.min(0.96, sRoot + tAlongVein * 0.16 * (1 - sRoot * 0.35));
      const wNorm = side * Math.pow(tAlongVein, 0.88) * 0.94;
      placeLeafPoint(s, wNorm, 0.62 + tAlongVein * 0.26, 0.55, side * 0.85, 0.9);
    }
  }

  // =========================================================================
  // 5. FIVE CALYX SEPALS UNDER THE BLOOM (1,109 sprites, 5%)
  // =========================================================================
  const sepalCount = 5;
  const basePerSepal = Math.floor(SPRITE_BUDGET.sepals / sepalCount);
  const sepalRemainder = SPRITE_BUDGET.sepals - basePerSepal * sepalCount;

  const evalSepal = (
    sepalAngle: number,
    s: number,
    w: number,
    isBloom: boolean,
    out: THREE.Vector3,
  ) => {
    const widthProfile = Math.sin(Math.pow(s, 0.55) * Math.PI) * (1 - s * 0.45);
    const halfSpan = 0.24 * widthProfile;
    const theta = sepalAngle + w * halfSpan;

    if (!isBloom) {
      const r = 0.18 + Math.sin(s * Math.PI * 0.72) * 0.54 + s * 0.14;
      const y = ROSE_RECEPTACLE_Y - 0.06 + s * 1.05;
      return out.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
    } else {
      const sepalLen = 1.28;
      const flare = 0.75 + s * 1.38;
      const r = 0.2 + sepalLen * s * Math.sin(Math.min(Math.PI * 0.78, flare));
      const y = ROSE_RECEPTACLE_Y - 0.04 + sepalLen * s * Math.cos(flare) * 0.58 - s * s * 0.34;
      return out.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
    }
  };

  for (let k = 0; k < sepalCount; k++) {
    const countForThisSepal = basePerSepal + (k < sepalRemainder ? 1 : 0);
    const sepalAngle = (k / sepalCount) * Math.PI * 2 + 0.32;

    for (let i = 0; i < countForThisSepal; i++) {
      const idx = cursor++;
      layerCounts.sepal++;

      const frac = i / Math.max(1, countForThisSepal - 1);
      const s = 0.04 + Math.pow(frac, 0.88) * 0.94;
      const w = (rng() - 0.5) * 1.9;

      evalSepal(sepalAngle, s, w, false, p0);
      evalSepal(sepalAngle, s, Math.min(0.99, w + 0.04), false, p1);
      evalSepal(sepalAngle, s, Math.max(-0.99, w - 0.04), false, p2);
      safeNormalize(right.subVectors(p1, p2), 1, 0, 0);
      evalSepal(sepalAngle, Math.min(0.99, s + 0.02), w, false, p1);
      evalSepal(sepalAngle, Math.max(0.01, s - 0.02), w, false, p2);
      safeNormalize(up.subVectors(p1, p2), 0, 1, 0);

      writeVec3(budPos, idx, p0);
      writeVec3(budRight, idx, right);
      writeVec3(budUp, idx, up);

      evalSepal(sepalAngle, s, w, true, p0);
      evalSepal(sepalAngle, s, Math.min(0.99, w + 0.04), true, p1);
      evalSepal(sepalAngle, s, Math.max(-0.99, w - 0.04), true, p2);
      safeNormalize(right.subVectors(p1, p2), 1, 0, 0);
      evalSepal(sepalAngle, Math.min(0.99, s + 0.02), w, true, p1);
      evalSepal(sepalAngle, Math.max(0.01, s - 0.02), w, true, p2);
      safeNormalize(up.subVectors(p1, p2), 0, 1, 0);

      writeVec3(bloomPos, idx, p0);
      writeVec3(bloomRight, idx, right);
      writeVec3(bloomUp, idx, up);

      startV.set(
        p0.x * 0.4 + (rng() - 0.5) * 0.5,
        ROSE_RECEPTACLE_Y - 0.9 - rng() * 0.5,
        p0.z * 0.4 + (rng() - 0.5) * 0.5,
      );
      writeVec3(startPos, idx, startV);

      const mo = idx * 4;
      meta[mo] = LAYER_SEPAL;
      meta[mo + 1] = 0.82 + s * 0.16;
      meta[mo + 2] = Math.min(1, Math.abs(w) * 0.7 + s * 0.45);
      meta[mo + 3] = s;

      assignCommonParams(idx, 0.78 + s * 0.18, 0.045 + rng() * 0.012);
    }
  }

  return {
    count,
    startPos,
    budPos,
    bloomPos,
    budRight,
    budUp,
    bloomRight,
    bloomUp,
    meta,
    params,
    layerCounts,
  };
}

/**
 * Generates ~40 larger, fully legible glowing pink & mint foreground words
 * that float gently in front of the bud during 0–5 s, fading in and out.
 */
export function generateFloatingBudWords(count = 40): FloatingWordSpec[] {
  const rng = createSeededRng(88421);
  const words: FloatingWordSpec[] = [];

  for (let i = 0; i < count; i++) {
    const isMint = i % 3 === 0;
    const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const radius = 0.75 + rng() * 1.45;
    const x = Math.cos(angle) * radius * 0.92;
    const y = isMint
      ? -1.6 + rng() * 3.8
      : 1.15 + rng() * 3.1;
    const z = 1.05 + rng() * 1.95;

    const fadeIn = isMint ? 1.1 + rng() * 2.2 : 0.45 + rng() * 2.6;
    const life = 1.7 + rng() * 1.9;
    const fadeOut = Math.min(5.8, fadeIn + life);

    const langIdx = (i * 3) % 117;
    words.push({
      position: [x, y, z],
      velocity: [(rng() - 0.5) * 0.14, 0.06 + rng() * 0.1, (rng() - 0.5) * 0.06],
      scale: 0.15 + rng() * 0.09,
      isMint,
      fadeIn,
      fadeOut,
      atlasSlot: langIdx * 2,
      seed: rng(),
    });
  }

  return words;
}

/**
 * Generates oversized Cormorant Garamond serif words laid out in clean,
 * non-overlapping tilted editorial rows that drift gracefully across the
 * dark crimson bloom interior during 10–16 s (matching the reference film).
 */
export function generateCloseupSpiralWords(count = 16): CloseupWordSpec[] {
  const words: CloseupWordSpec[] = [];
  const rows = 8;
  const colsPerRow = Math.max(1, Math.ceil(count / rows));

  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / colsPerRow);
    const col = i % colsPerRow;
    const rowNorm = row / Math.max(1, rows - 1); // 0..1

    // Even vertical spacing so adjacent rows never overlap
    const y = (rowNorm - 0.5) * 2.65;
    const staggerX = (row % 2 === 0 ? -0.35 : 0.32) + (col - (colsPerRow - 1) * 0.5) * 1.65;
    const depth = 2.65 + (row % 3) * 0.16;

    words.push({
      phraseIndex: i % CLOSEUP_PHRASES.length,
      position: [staggerX, y, depth],
      tiltZ: -0.07 + (row % 2 === 0 ? 0.02 : -0.02),
      tiltY: 0,
      scale: 0.28 + (row % 2 === 0 ? 0.03 : 0),
      driftSpeed: row % 2 === 0 ? 0.09 : -0.08,
      phaseOffset: rowNorm,
      seed: (i * 0.6180339) % 1,
    });
  }

  return words;
}
