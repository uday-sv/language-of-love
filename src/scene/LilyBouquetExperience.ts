import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSeededRng } from './flowerGeometry';
import { createStarfieldMaterial } from './shaders';
import {
  LILY_DURATION,
  LILY_FLOATING_GLYPHS,
  LILY_PETALS_PER_BLOOM,
  computeIndividualBloomOpen,
  evaluateLilyTimeline,
  type LilyTimelineSnapshot,
} from './lilyTimeline';
import {
  GLYPH_ATLAS_COUNT,
  createLilyGlyphAtlasTexture,
  ensureLilyGlyphAtlasCanvas,
} from './lilyGlyphAtlas';
import {
  LILY_BLOOM_SPECS,
  LILY_FOLIAGE_STEMS,
  LILY_LEAF_SPECS,
  computeLilyBouquetBounds,
  createAllLilyStemCurves,
  createLilyLeafGeometry,
  createLilyPetalGeometry,
  createTaperedStemGeometry,
} from './lilyGeometry';
import {
  createFloatingCodePollenMaterial,
  createLilyLeafShaderMaterial,
  createLilyPetalShaderMaterial,
  createLilyStamenShaderMaterial,
  createLilyStemShaderMaterial,
} from './lilyShaders';

export interface LilyBouquetExperienceOptions {
  container: HTMLElement;
  initialTime?: number;
  paused?: boolean;
  onReady?: () => void;
  onFrame?: (snapshot: LilyTimelineSnapshot) => void;
  onFirstInteract?: () => void;
  onError?: (message: string) => void;
}

interface BloomRuntimeHandle {
  openDelay: number;
  openMax: number;
  outerPetalMaterial: THREE.ShaderMaterial;
  innerPetalMaterial: THREE.ShaderMaterial;
  filamentMaterial: THREE.ShaderMaterial;
  antherMaterial: THREE.ShaderMaterial;
}

const MAX_TILT_YAW_RAD = (20 * Math.PI) / 180;
const MAX_TILT_PITCH_RAD = (12 * Math.PI) / 180;
const BASE_BLOOM_STRENGTH = 0.19;

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Lightweight idle preloader: warms up the monospace glyph atlas canvas
 * so switching to Lily Bouquet for the first time has zero frame hitch.
 */
export function preloadLilyBouquetAssets(): void {
  try {
    ensureLilyGlyphAtlasCanvas();
  } catch {
    // Non-fatal; will build lazily on init
  }
}

/**
 * Pure-GPU minimalist 3D sculpted Lily Bouquet experience:
 * - 8 parametric six-petal Oriental/Stargazer lilies with silky Fresnel rim lighting,
 *   luminous midribs, throat speckles, golden stamens, and subtle etched code-glyph veins
 * - 11 gracefully curved 3D stems & 20 lanceolate leaves
 * - 260 crisp floating monospace code-pollen glyphs drifting around the blooms
 * - Zero per-frame CPU canvas readbacks -> locked 60 FPS on mobile & GitHub Pages
 */
export class LilyBouquetExperience {
  private readonly container: HTMLElement;
  private readonly options: LilyBouquetExperienceOptions;
  private readonly isSoftwareGl: boolean;
  private readonly bounds = computeLilyBouquetBounds();

  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private bouquetGroup: THREE.Group | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private starMaterial: THREE.ShaderMaterial | null = null;
  private stemMaterial: THREE.ShaderMaterial | null = null;
  private leafMaterials: THREE.ShaderMaterial[] = [];
  private bloomHandles: BloomRuntimeHandle[] = [];
  private pollenMaterial: THREE.ShaderMaterial | null = null;

  private disposables: Array<{ dispose: () => void }> = [];

  private disposed = false;
  private contextLost = false;
  private frameHandle = 0;
  private lastNowMs = 0;

  // Master 8-second timeline clock + continuous organic sway clock
  private sequenceTime = 0;
  private swayTime = 0;
  private paused = false;

  // Transition exit disperse state (0 = normal, 1 = fully dispersed)
  private disperseAmount = 0;
  private bloomScale = 1;

  // Post-8s damped interactive drag-tilt (smooth inertial spring feel)
  private tiltActive = false;
  private hasInteracted = false;
  private pointerDown = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private baseTiltX = 0;
  private baseTiltY = 0;
  private targetTiltX = 0;
  private targetTiltY = 0;
  private smoothTiltX = 0;
  private smoothTiltY = 0;

  constructor(options: LilyBouquetExperienceOptions) {
    this.container = options.container;
    this.options = options;
    this.sequenceTime = Math.max(0, Math.min(LILY_DURATION, options.initialTime ?? 0));
    this.swayTime = this.sequenceTime;
    this.paused = Boolean(options.paused);
    this.isSoftwareGl = detectSoftwareWebGL();
  }

  public async init(): Promise<void> {
    if (this.disposed) return;

    try {
      if (typeof document !== 'undefined' && document.fonts) {
        await Promise.race([
          document.fonts.ready,
          new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
        ]);
      }
    } catch {
      // Proceed cleanly with fallback font
    }
    if (this.disposed) return;

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      this.options.onError?.('WebGL is unavailable in this browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x04030a, 1);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    canvas.setAttribute('data-testid', 'lily-canvas');
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    canvas.addEventListener('pointerdown', this.handlePointerDown, { passive: true });
    canvas.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', this.handlePointerUp, { passive: true });

    this.container.appendChild(canvas);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04030a);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera = camera;
    this.updateCameraFraming(width / height);

    // Restrained half-res bloom catching glowing rims, golden anthers & floating code-pollen
    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));

      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        BASE_BLOOM_STRENGTH,
        0.38,
        0.64,
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());

      this.composer = composer;
      this.bloomPass = bloomPass;
      this.disposables.push(composer);
    }

    this.buildStarfield(scene);

    const bouquetGroup = new THREE.Group();
    // Lifted slightly above stage vertical center so the editorial caption ALWAYS has crisp dark clearance below
    bouquetGroup.position.set(0, 0.42, 0);
    scene.add(bouquetGroup);
    this.bouquetGroup = bouquetGroup;

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const glyphTexture = createLilyGlyphAtlasTexture(maxAniso);
    this.disposables.push(glyphTexture);

    const stemCurves = createAllLilyStemCurves();
    this.buildStems(bouquetGroup, stemCurves);
    this.buildLeaves(bouquetGroup, stemCurves);
    this.buildLilyBlooms(bouquetGroup, glyphTexture);
    this.buildFloatingCodePollen(bouquetGroup, glyphTexture);

    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.applyStateAtTime(this.sequenceTime, 0);
    if (this.sequenceTime >= LILY_DURATION) {
      this.tiltActive = true;
    }
    this.renderFrame();
    this.options.onReady?.();

    this.lastNowMs = performance.now();
    this.scheduleNextFrame();
  }

  /**
   * Frames the 3D sculpted Lily Bouquet cleanly in the upper-middle of the stage
   * with guaranteed breathing room for top HUD/switch pill and bottom closing caption.
   */
  private updateCameraFraming(aspect: number): void {
    const camera = this.camera;
    if (!camera) return;

    const vFovRad = (camera.fov * Math.PI) / 180;
    const tanHalfV = Math.tan(vFovRad * 0.5);
    const tanHalfH = tanHalfV * Math.max(0.35, aspect);

    const isPortrait = aspect < 0.85;
    const targetFracW = isPortrait ? 0.72 : 0.48;
    const targetFracH = isPortrait ? 0.54 : 0.66;

    const distForW = this.bounds.width / (2 * tanHalfH * targetFracW);
    const distForH = this.bounds.height / (2 * tanHalfV * targetFracH);
    const camZ = Math.max(distForW, distForH) + 0.55;

    // Look slightly below bouquet center so the bouquet visually sits higher above the caption
    const lookY = isPortrait ? 0.08 : 0.16;
    camera.position.set(0, lookY + 0.14, camZ);
    camera.lookAt(0, lookY, 0);
  }

  private buildStarfield(scene: THREE.Scene): void {
    const starCount = 150;
    const rng = createSeededRng(42077); // Same starry sky seed as RoseExperience

    const positions = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);
    const speeds = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const radius = 24 + rng() * 34;

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      sizes[i] = 2.2 + rng() * 2.6;
      phases[i] = rng() * Math.PI * 2;
      speeds[i] = 0.6 + rng() * 1.6;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const material = createStarfieldMaterial();
    material.uniforms.uPixelRatio.value = this.renderer?.getPixelRatio() ?? 1;
    this.starMaterial = material;

    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);
    this.disposables.push(geometry, material);
  }

  private buildStems(group: THREE.Group, stemCurves: THREE.CatmullRomCurve3[]): void {
    const stemMaterial = createLilyStemShaderMaterial();
    this.stemMaterial = stemMaterial;
    this.disposables.push(stemMaterial);

    const bloomCount = LILY_BLOOM_SPECS.length;
    stemCurves.forEach((curve, idx) => {
      const isAccent = idx >= bloomCount;
      const accentSpec = isAccent ? LILY_FOLIAGE_STEMS[idx - bloomCount] : null;
      const rBase = accentSpec ? accentSpec.radiusBase : 0.034;
      const rTip = accentSpec ? accentSpec.radiusTip : 0.017;

      const geo = createTaperedStemGeometry(curve, 26, 8, rBase, rTip);
      const mesh = new THREE.Mesh(geo, stemMaterial);
      mesh.frustumCulled = false;
      group.add(mesh);
      this.disposables.push(geo);
    });
  }

  private buildLeaves(group: THREE.Group, stemCurves: THREE.CatmullRomCurve3[]): void {
    const sharedLeafGeo = createLilyLeafGeometry(8, 16);
    this.disposables.push(sharedLeafGeo);

    const up = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const stemPoint = new THREE.Vector3();

    for (const spec of LILY_LEAF_SPECS) {
      const curve = stemCurves[spec.stemIndex];
      if (!curve) continue;

      curve.getPointAt(spec.tAlongStem, stemPoint);
      curve.getTangentAt(spec.tAlongStem, tangent).normalize();

      const leafMat = createLilyLeafShaderMaterial(spec.delay);
      this.leafMaterials.push(leafMat);
      this.disposables.push(leafMat);

      const leafAnchor = new THREE.Group();
      leafAnchor.position.copy(stemPoint);
      leafAnchor.quaternion.setFromUnitVectors(up, tangent);

      const leafMesh = new THREE.Mesh(sharedLeafGeo, leafMat);
      leafMesh.rotation.order = 'YXZ';
      leafMesh.rotation.y = spec.azimuthRad;
      leafMesh.rotation.x = spec.pitchRad;
      leafMesh.scale.set(spec.width, spec.length, spec.length);
      leafMesh.frustumCulled = false;

      leafAnchor.add(leafMesh);
      group.add(leafAnchor);
    }
  }

  private buildLilyBlooms(group: THREE.Group, glyphTexture: THREE.Texture): void {
    const sharedPetalGeo = createLilyPetalGeometry(16, 26);
    const sharedFilamentGeo = new THREE.CylinderGeometry(0.006, 0.009, 0.56, 6, 1);
    sharedFilamentGeo.translate(0, 0.28, 0);
    const sharedAntherGeo = new THREE.CapsuleGeometry(0.022, 0.068, 4, 8);
    const sharedPistilGeo = new THREE.CylinderGeometry(0.0085, 0.0115, 0.62, 6, 1);
    sharedPistilGeo.translate(0, 0.31, 0);

    this.disposables.push(sharedPetalGeo, sharedFilamentGeo, sharedAntherGeo, sharedPistilGeo);

    const up = new THREE.Vector3(0, 1, 0);

    LILY_BLOOM_SPECS.forEach((spec, bloomIdx) => {
      const bloomGroup = new THREE.Group();
      bloomGroup.position.set(...spec.headPos);

      const aim = new THREE.Vector3(...spec.aimDir).normalize();
      const alignQuat = new THREE.Quaternion().setFromUnitVectors(up, aim);
      const rollQuat = new THREE.Quaternion().setFromAxisAngle(up, spec.rollRad);
      bloomGroup.quaternion.copy(alignQuat).multiply(rollQuat);
      bloomGroup.scale.setScalar(spec.scale);

      const palette = spec.palette;
      const outerPetalMat = createLilyPetalShaderMaterial({
        glyphTexture,
        throatColor: new THREE.Color(palette.throatHex),
        midColor: new THREE.Color(palette.midHex),
        tipColor: new THREE.Color(palette.tipHex),
        rimColor: new THREE.Color(palette.rimHex),
        speckleIntensity: palette.speckleIntensity * 0.85,
        seedOffset: bloomIdx * 0.17 + 0.05,
      });
      outerPetalMat.uniforms.uInnerBoost.value = 0.9; // outer sepals flare slightly wider

      const innerPetalMat = createLilyPetalShaderMaterial({
        glyphTexture,
        throatColor: new THREE.Color(palette.throatHex),
        midColor: new THREE.Color(palette.midHex),
        tipColor: new THREE.Color(palette.tipHex),
        rimColor: new THREE.Color(palette.rimHex),
        speckleIntensity: palette.speckleIntensity,
        seedOffset: bloomIdx * 0.17 + 0.43,
      });
      innerPetalMat.uniforms.uInnerBoost.value = 0.0;

      const antherCol = new THREE.Color(palette.antherHex);
      const filamentMat = createLilyStamenShaderMaterial(antherCol, false);
      const antherMat = createLilyStamenShaderMaterial(antherCol, true);

      this.disposables.push(outerPetalMat, innerPetalMat, filamentMat, antherMat);

      // 6 petals alternating outer sepals (0, 2, 4) and inner petals (1, 3, 5)
      for (let p = 0; p < LILY_PETALS_PER_BLOOM; p++) {
        const isInner = p % 2 === 1;
        const angle = (p / LILY_PETALS_PER_BLOOM) * Math.PI * 2;
        const pivot = new THREE.Group();
        pivot.rotation.y = angle;
        // Tiny axial lift on inner tier prevents any z-fighting at the throat receptacle
        pivot.position.y = isInner ? 0.016 : 0.0;

        const petalMesh = new THREE.Mesh(
          sharedPetalGeo,
          isInner ? innerPetalMat : outerPetalMat,
        );
        petalMesh.scale.set(isInner ? 1.06 : 0.94, isInner ? 0.98 : 0.94, 1.0);
        petalMesh.frustumCulled = false;

        pivot.add(petalMesh);
        bloomGroup.add(pivot);
      }

      // 6 graceful stamens radiating softly from the throat + central pistil
      for (let s = 0; s < 6; s++) {
        const sAngle = (s / 6) * Math.PI * 2 + Math.PI / 6;
        const stamenPivot = new THREE.Group();
        stamenPivot.rotation.y = sAngle;
        stamenPivot.rotation.x = 0.36;
        stamenPivot.position.y = 0.025;

        const filament = new THREE.Mesh(sharedFilamentGeo, filamentMat);
        filament.frustumCulled = false;

        const anther = new THREE.Mesh(sharedAntherGeo, antherMat);
        anther.position.set(0, 0.56, 0.018);
        anther.rotation.z = 0.65;
        anther.frustumCulled = false;

        stamenPivot.add(filament, anther);
        bloomGroup.add(stamenPivot);
      }

      const pistil = new THREE.Mesh(sharedPistilGeo, filamentMat);
      pistil.position.y = 0.02;
      pistil.frustumCulled = false;
      bloomGroup.add(pistil);

      group.add(bloomGroup);
      this.bloomHandles.push({
        openDelay: spec.openDelay,
        openMax: spec.openMax,
        outerPetalMaterial: outerPetalMat,
        innerPetalMaterial: innerPetalMat,
        filamentMaterial: filamentMat,
        antherMaterial: antherMat,
      });
    });
  }

  /**
   * Builds 260 crisp, readable floating monospace code-pollen glyphs orbiting softly
   * around the 8 blooms in a single THREE.InstancedMesh draw call.
   */
  private buildFloatingCodePollen(group: THREE.Group, glyphTexture: THREE.Texture): void {
    const count = LILY_FLOATING_GLYPHS;
    const rng = createSeededRng(84119);

    const basePlane = new THREE.PlaneGeometry(1, 1);
    basePlane.deleteAttribute('normal');

    const anchorPos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const meta = new Float32Array(count * 4);

    // Clean, legible monospace glyphs from our atlas: '.', ':', '-', 'i', '=', 'l', '+', 'y', '*'
    const cleanGlyphIndices = [0, 1, 3, 5, 6, 7, 8, 9, 11, 13];
    const palette: ReadonlyArray<[number, number, number]> = [
      [1.0, 0.94, 0.74], // warm cream-gold
      [1.0, 0.68, 0.84], // stargazer rose
      [0.7, 0.98, 0.72], // luminous mint
      [1.0, 0.82, 0.54], // amber pollen
    ];

    for (let i = 0; i < count; i++) {
      // Cluster 75% softly around the 8 blooms and 25% gently rising along the bouquet aura
      if (i < count * 0.75) {
        const bloom = LILY_BLOOM_SPECS[i % LILY_BLOOM_SPECS.length];
        const theta = rng() * Math.PI * 2;
        const r = 0.25 + rng() * 0.88;
        anchorPos[i * 3] = bloom.headPos[0] + Math.cos(theta) * r;
        anchorPos[i * 3 + 1] = bloom.headPos[1] + (rng() - 0.35) * 0.9;
        anchorPos[i * 3 + 2] = bloom.headPos[2] + Math.sin(theta) * r * 0.75;
      } else {
        const theta = rng() * Math.PI * 2;
        const r = 0.4 + rng() * 1.45;
        anchorPos[i * 3] = Math.cos(theta) * r;
        anchorPos[i * 3 + 1] = -1.4 + rng() * 3.1;
        anchorPos[i * 3 + 2] = Math.sin(theta) * r * 0.7;
      }

      const col = palette[i % palette.length];
      colors[i * 3] = col[0];
      colors[i * 3 + 1] = col[1];
      colors[i * 3 + 2] = col[2];

      const glyphIdx =
        cleanGlyphIndices[Math.floor(rng() * cleanGlyphIndices.length)] % GLYPH_ATLAS_COUNT;
      meta[i * 4] = glyphIdx;
      meta[i * 4 + 1] = 0.065 + rng() * 0.065; // crisp readable character size
      meta[i * 4 + 2] = rng();
      meta[i * 4 + 3] = 0.65 + rng() * 0.9;
    }

    basePlane.setAttribute('aAnchorPos', new THREE.InstancedBufferAttribute(anchorPos, 3));
    basePlane.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    basePlane.setAttribute('aParticleMeta', new THREE.InstancedBufferAttribute(meta, 4));

    const material = createFloatingCodePollenMaterial(glyphTexture);
    this.pollenMaterial = material;

    const mesh = new THREE.InstancedMesh(basePlane, material, count);
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, identity);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;

    group.add(mesh);
    this.disposables.push(basePlane, material);
  }

  private applyStateAtTime(t: number, dt: number): void {
    const snapshot = evaluateLilyTimeline(t);

    if (this.stemMaterial) {
      const u = this.stemMaterial.uniforms;
      u.uStemProgress.value = snapshot.stemProgress;
      u.uTime.value = this.swayTime;
      u.uSwayStrength.value = snapshot.swayStrength;
      u.uDisperse.value = this.disperseAmount;
    }

    for (const leafMat of this.leafMaterials) {
      const u = leafMat.uniforms;
      u.uLeafProgress.value = snapshot.leafProgress;
      u.uTime.value = this.swayTime;
      u.uSwayStrength.value = snapshot.swayStrength;
      u.uDisperse.value = this.disperseAmount;
    }

    for (const bloom of this.bloomHandles) {
      const openBase = computeIndividualBloomOpen(snapshot.bloomProgress, bloom.openDelay);
      const outerOpen = Math.min(1, openBase * 1.06) * bloom.openMax;
      const innerOpen = Math.max(0, Math.min(1, (openBase - 0.07) / 0.93)) * bloom.openMax;

      // Buds emerge cleanly from t=1.15..2.15s and reach full sculpted scale
      const budScale = snapshot.budProgress;

      const uOut = bloom.outerPetalMaterial.uniforms;
      uOut.uBudScale.value = budScale;
      uOut.uOpen.value = outerOpen;
      uOut.uTime.value = this.swayTime;
      uOut.uSwayStrength.value = snapshot.swayStrength;
      uOut.uShimmerStrength.value = snapshot.shimmerStrength;
      uOut.uFullness.value = snapshot.fullnessBoost;
      uOut.uDisperse.value = this.disperseAmount;

      const uIn = bloom.innerPetalMaterial.uniforms;
      uIn.uBudScale.value = budScale;
      uIn.uOpen.value = innerOpen;
      uIn.uTime.value = this.swayTime;
      uIn.uSwayStrength.value = snapshot.swayStrength;
      uIn.uShimmerStrength.value = snapshot.shimmerStrength;
      uIn.uFullness.value = snapshot.fullnessBoost;
      uIn.uDisperse.value = this.disperseAmount;

      const uFil = bloom.filamentMaterial.uniforms;
      uFil.uOpen.value = innerOpen;
      uFil.uFullness.value = snapshot.fullnessBoost;
      uFil.uDisperse.value = this.disperseAmount;

      const uAnt = bloom.antherMaterial.uniforms;
      uAnt.uOpen.value = innerOpen;
      uAnt.uFullness.value = snapshot.fullnessBoost;
      uAnt.uDisperse.value = this.disperseAmount;
    }

    if (this.pollenMaterial) {
      const u = this.pollenMaterial.uniforms;
      u.uTime.value = this.swayTime;
      u.uAlpha.value = 0.72 * snapshot.shimmerStrength;
      u.uDisperse.value = this.disperseAmount;
    }

    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = this.swayTime;
    }

    if (this.bloomPass) {
      this.bloomPass.strength = BASE_BLOOM_STRENGTH * this.bloomScale;
    }

    // Smoothly damp post-8s drag-tilt + subtle organic floating breath
    if (this.bouquetGroup) {
      if (!this.pointerDown && dt > 0) {
        this.targetTiltX = THREE.MathUtils.damp(this.targetTiltX, 0, 1.35, dt);
        this.targetTiltY = THREE.MathUtils.damp(this.targetTiltY, 0, 1.35, dt);
      }

      if (dt > 0) {
        this.smoothTiltX = THREE.MathUtils.damp(this.smoothTiltX, this.targetTiltX, 6.4, dt);
        this.smoothTiltY = THREE.MathUtils.damp(this.smoothTiltY, this.targetTiltY, 6.4, dt);
      } else {
        this.smoothTiltX = this.targetTiltX;
        this.smoothTiltY = this.targetTiltY;
      }

      const idleYaw = Math.sin(this.swayTime * 0.42) * 0.065 * snapshot.swayStrength;
      const idlePitch = Math.cos(this.swayTime * 0.34) * 0.022 * snapshot.swayStrength;
      this.bouquetGroup.rotation.set(
        this.smoothTiltX + idlePitch,
        this.smoothTiltY + idleYaw,
        0,
      );
    }

    this.options.onFrame?.(snapshot);
  }

  /**
   * Used by SceneManager during the smooth ~1.6s Bouquet -> Rose exit transition.
   */
  public setDisperse(amount: number, bloomMultiplier = 1): void {
    this.disperseAmount = Math.max(0, Math.min(1, amount));
    this.bloomScale = Math.max(0.2, Math.min(1, bloomMultiplier));
    if (this.stemMaterial) {
      this.stemMaterial.uniforms.uDisperse.value = this.disperseAmount;
    }
    for (const leafMat of this.leafMaterials) {
      leafMat.uniforms.uDisperse.value = this.disperseAmount;
    }
    for (const bloom of this.bloomHandles) {
      bloom.outerPetalMaterial.uniforms.uDisperse.value = this.disperseAmount;
      bloom.innerPetalMaterial.uniforms.uDisperse.value = this.disperseAmount;
      bloom.filamentMaterial.uniforms.uDisperse.value = this.disperseAmount;
      bloom.antherMaterial.uniforms.uDisperse.value = this.disperseAmount;
    }
    if (this.pollenMaterial) {
      this.pollenMaterial.uniforms.uDisperse.value = this.disperseAmount;
    }
    if (this.bloomPass) {
      this.bloomPass.strength = BASE_BLOOM_STRENGTH * this.bloomScale;
    }
  }

  public replay(): void {
    this.sequenceTime = 0;
    this.swayTime = 0;
    this.paused = false;
    this.tiltActive = false;
    this.hasInteracted = false;
    this.disperseAmount = 0;
    this.bloomScale = 1;
    this.targetTiltX = 0;
    this.targetTiltY = 0;
    this.smoothTiltX = 0;
    this.smoothTiltY = 0;
    this.lastNowMs = performance.now();
    this.applyStateAtTime(0, 0);
  }

  private renderFrame(): void {
    if (!this.renderer || !this.scene || !this.camera || this.contextLost) return;
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private readonly tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - this.lastNowMs) / 1000));
    this.lastNowMs = now;

    if (!this.paused) {
      this.swayTime += dt;
      if (this.sequenceTime < LILY_DURATION) {
        this.sequenceTime = Math.min(LILY_DURATION, this.sequenceTime + dt);
        this.applyStateAtTime(this.sequenceTime, dt);
        if (this.sequenceTime >= LILY_DURATION) {
          this.tiltActive = true;
        }
      } else {
        this.applyStateAtTime(LILY_DURATION, dt);
      }
    } else {
      this.applyStateAtTime(this.sequenceTime, 0);
    }

    this.renderFrame();
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl && this.renderer) {
      this.afterDraw(this.tick);
    } else {
      this.frameHandle = window.requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer?.getContext() as WebGL2RenderingContext | null;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameHandle = window.setTimeout(cb, 80);
      return;
    }

    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();

    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameHandle = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameHandle = window.setTimeout(cb, 80);
      }
    };

    this.frameHandle = window.setTimeout(poll, 5);
  }

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (!this.tiltActive) return;
    this.pointerDown = true;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.baseTiltX = this.targetTiltX;
    this.baseTiltY = this.targetTiltY;
    if (!this.hasInteracted) {
      this.hasInteracted = true;
      this.options.onFirstInteract?.();
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (!this.tiltActive || !this.pointerDown) return;
    const dx = e.clientX - this.pointerStartX;
    const dy = e.clientY - this.pointerStartY;

    const sens = 0.0028;
    this.targetTiltY = THREE.MathUtils.clamp(
      this.baseTiltY + dx * sens,
      -MAX_TILT_YAW_RAD,
      MAX_TILT_YAW_RAD,
    );
    this.targetTiltX = THREE.MathUtils.clamp(
      this.baseTiltX + dy * sens,
      -MAX_TILT_PITCH_RAD,
      MAX_TILT_PITCH_RAD,
    );
  };

  private readonly handlePointerUp = (): void => {
    this.pointerDown = false;
  };

  private readonly handleResize = (): void => {
    if (this.disposed || !this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.updateCameraFraming(width / height);

    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    if (this.starMaterial) {
      this.starMaterial.uniforms.uPixelRatio.value = dpr;
    }
    if (this.composer && !this.isSoftwareGl) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(width / 2)),
        Math.max(1, Math.floor(height / 2)),
      );
    }
  };

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
  };

  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastNowMs = performance.now();
  };

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameHandle);
    window.clearTimeout(this.frameHandle);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
    this.leafMaterials = [];
    this.bloomHandles = [];

    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.removeEventListener('webglcontextlost', this.handleContextLost);
      canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
      canvas.removeEventListener('pointerdown', this.handlePointerDown);
      canvas.removeEventListener('pointermove', this.handlePointerMove);
      this.renderer.dispose();
      if (canvas.parentElement === this.container) {
        this.container.removeChild(canvas);
      }
      this.renderer = null;
    }
  }
}
