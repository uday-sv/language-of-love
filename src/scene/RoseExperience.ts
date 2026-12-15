import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  generateRoseInstances,
  generateFloatingBudWords,
  generateCloseupSpiralWords,
  createSeededRng,
} from './flowerGeometry';
import {
  waitForScriptFonts,
  buildMainPhraseAtlas,
  buildCloseupSerifAtlas,
} from './textAtlas';
import {
  createRoseShaderMaterial,
  createStarfieldMaterial,
  createFloatingBudWordsMaterial,
  createCloseupSerifMaterial,
} from './shaders';
import {
  SEQUENCE_DURATION,
  evaluateTimeline,
  type TimelineSnapshot,
} from './timeline';

export interface RoseExperienceOptions {
  container: HTMLElement;
  initialTime?: number;
  paused?: boolean;
  onReady?: () => void;
  onFrame?: (snapshot: TimelineSnapshot) => void;
  onFirstInteract?: () => void;
  onError?: (message: string) => void;
}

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

export class RoseExperience {
  private readonly container: HTMLElement;
  private readonly options: RoseExperienceOptions;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private roseMaterial: THREE.ShaderMaterial | null = null;
  private starMaterial: THREE.ShaderMaterial | null = null;
  private floatMaterial: THREE.ShaderMaterial | null = null;
  private closeupMaterial: THREE.ShaderMaterial | null = null;

  private disposables: Array<{ dispose: () => void }> = [];

  private disposed = false;
  private contextLost = false;
  private frameHandle = 0;
  private lastNowMs = 0;

  // Single master timeline clock (0..25 s) + continuous sway clock
  private sequenceTime = 0;
  private swayTime = 0;
  private orbitActive = false;
  private hasInteracted = false;
  private paused = false;
  private disperseAmount = 0;
  private bloomScale = 1;

  // Aftersmooth damped camera state (eliminates sudden jumps across phase transitions)
  private camDampInitialized = false;
  private readonly _smoothCamPos = new THREE.Vector3();
  private readonly _smoothTarget = new THREE.Vector3();
  private _smoothRoll = 0;
  private _smoothFov = 45;

  // Reactive touch/pointer impulse state (gives silky inertia when dragging/touching after 25s)
  private readonly _touchDirTarget = new THREE.Vector2(0, 0);
  private readonly _touchDirSmooth = new THREE.Vector2(0, 0);
  private _touchEnergyTarget = 0;
  private _touchEnergySmooth = 0;
  private _pointerDown = false;
  private _lastPointerX = 0;
  private _lastPointerY = 0;

  // Reusable scratch math objects (zero GC allocations in render loop)
  private readonly _lookTarget = new THREE.Vector3();
  private readonly _forward = new THREE.Vector3();
  private readonly _upDefault = new THREE.Vector3(0, 1, 0);
  private readonly _rollQuat = new THREE.Quaternion();
  private readonly _camUp = new THREE.Vector3();

  constructor(options: RoseExperienceOptions) {
    this.container = options.container;
    this.options = options;
    this.sequenceTime = Math.max(0, Math.min(SEQUENCE_DURATION, options.initialTime ?? 0));
    this.swayTime = this.sequenceTime;
    this.paused = Boolean(options.paused);
    this.isSoftwareGl = detectSoftwareWebGL();
  }

  public async init(): Promise<void> {
    if (this.disposed) return;

    await waitForScriptFonts();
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
    renderer.toneMappingExposure = 0.96;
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
    canvas.setAttribute('data-testid', 'rose-canvas');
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

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    this.camera = camera;

    // Calibrated subtle half-resolution bloom on GPU (never washes out to white!)
    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        0.16, // subtle poetic glow, no white blowout
        0.34, // tight refined halo
        0.68, // high threshold so only luminous highlights bloom softly
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());

      this.composer = composer;
      this.bloomPass = bloomPass;
      this.disposables.push(composer);
    }

    // Smooth touch-first OrbitControls (activates seamlessly at t >= 25s)
    const controls = new OrbitControls(camera, canvas);
    controls.enabled = false;
    controls.enableDamping = !this.isSoftwareGl;
    controls.dampingFactor = 0.045; // buttery inertial coast after touch release
    controls.enablePan = false;
    controls.minDistance = 4.4;
    controls.maxDistance = 20.0;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI - 0.22;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.72;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.addEventListener('start', this.handleControlsStart);
    this.controls = controls;

    // Build procedural texture atlases
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mainAtlas = buildMainPhraseAtlas(maxAniso, this.isSoftwareGl);
    const serifAtlas = buildCloseupSerifAtlas(maxAniso, this.isSoftwareGl);
    this.disposables.push(mainAtlas.texture, serifAtlas.texture);

    this.buildStarfield(scene);
    this.buildRoseInstancedMesh(scene, mainAtlas.texture, mainAtlas.cells);
    this.buildFloatingBudWords(scene, mainAtlas.texture, mainAtlas.cells);
    this.buildCloseupSerifWords(scene, serifAtlas.texture, serifAtlas.cells);

    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    // Snap initial camera cleanly on load, then damp smoothly during playback
    this.applyStateAtTime(this.sequenceTime, 0, true);
    if (this.sequenceTime >= SEQUENCE_DURATION) {
      this.activateOrbitControls();
    }
    this.renderFrame();
    this.options.onReady?.();

    this.lastNowMs = performance.now();
    this.scheduleNextFrame();
  }

  private buildStarfield(scene: THREE.Scene): void {
    const starCount = 150;
    const rng = createSeededRng(42077);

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

  private buildRoseInstancedMesh(
    scene: THREE.Scene,
    atlasTexture: THREE.CanvasTexture,
    cells: Array<{ u0: number; v0: number; uW: number; vH: number; aspect: number }>,
  ): void {
    const roseData = generateRoseInstances();
    const count = roseData.count;

    const basePlane = new THREE.PlaneGeometry(1, 1);
    basePlane.deleteAttribute('normal');

    const uvRects = new Float32Array(count * 4);
    const shaderParams = new Float32Array(count * 4);
    const budQuats = new Float32Array(count * 4);
    const bloomQuats = new Float32Array(count * 4);

    const vRight = new THREE.Vector3();
    const vUp = new THREE.Vector3();
    const vNormal = new THREE.Vector3();
    const basisMat = new THREE.Matrix4();
    const qTmp = new THREE.Quaternion();

    const encodeBasisQuat = (
      rightArr: Float32Array,
      upArr: Float32Array,
      idx: number,
      outArr: Float32Array,
    ) => {
      const o3 = idx * 3;
      vRight.set(rightArr[o3], rightArr[o3 + 1], rightArr[o3 + 2]).normalize();
      vUp.set(upArr[o3], upArr[o3 + 1], upArr[o3 + 2]).normalize();
      vNormal.crossVectors(vRight, vUp);
      if (vNormal.lengthSq() < 1e-6) {
        vNormal.set(0, 0, 1);
      } else {
        vNormal.normalize();
      }
      vUp.crossVectors(vNormal, vRight).normalize();
      basisMat.makeBasis(vRight, vUp, vNormal);
      qTmp.setFromRotationMatrix(basisMat);

      const o4 = idx * 4;
      outArr[o4] = qTmp.x;
      outArr[o4 + 1] = qTmp.y;
      outArr[o4 + 2] = qTmp.z;
      outArr[o4 + 3] = qTmp.w;
    };

    for (let i = 0; i < count; i++) {
      const pOff = i * 4;
      const slot = Math.min(cells.length - 1, Math.max(0, Math.round(roseData.params[pOff + 3])));
      const cell = cells[slot];

      uvRects[pOff] = cell.u0;
      uvRects[pOff + 1] = cell.v0;
      uvRects[pOff + 2] = cell.uW;
      uvRects[pOff + 3] = cell.vH;

      shaderParams[pOff] = roseData.params[pOff];
      shaderParams[pOff + 1] = roseData.params[pOff + 1];
      shaderParams[pOff + 2] = roseData.params[pOff + 2];
      shaderParams[pOff + 3] = cell.aspect;

      encodeBasisQuat(roseData.budRight, roseData.budUp, i, budQuats);
      encodeBasisQuat(roseData.bloomRight, roseData.bloomUp, i, bloomQuats);
    }

    basePlane.setAttribute('aStartPos', new THREE.InstancedBufferAttribute(roseData.startPos, 3));
    basePlane.setAttribute('aBudPos', new THREE.InstancedBufferAttribute(roseData.budPos, 3));
    basePlane.setAttribute('aBloomPos', new THREE.InstancedBufferAttribute(roseData.bloomPos, 3));
    basePlane.setAttribute('aBudQuat', new THREE.InstancedBufferAttribute(budQuats, 4));
    basePlane.setAttribute('aBloomQuat', new THREE.InstancedBufferAttribute(bloomQuats, 4));
    basePlane.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(uvRects, 4));
    basePlane.setAttribute('aMeta', new THREE.InstancedBufferAttribute(roseData.meta, 4));
    basePlane.setAttribute('aParams', new THREE.InstancedBufferAttribute(shaderParams, 4));

    const material = createRoseShaderMaterial(atlasTexture);
    this.roseMaterial = material;

    const instancedMesh = new THREE.InstancedMesh(basePlane, material, count);
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      instancedMesh.setMatrixAt(i, identity);
    }
    instancedMesh.instanceMatrix.needsUpdate = true;
    instancedMesh.frustumCulled = false;

    scene.add(instancedMesh);
    this.disposables.push(basePlane, material);
  }

  private buildFloatingBudWords(
    scene: THREE.Scene,
    atlasTexture: THREE.CanvasTexture,
    cells: Array<{ u0: number; v0: number; uW: number; vH: number; aspect: number }>,
  ): void {
    const specs = generateFloatingBudWords(40);
    const count = specs.length;
    const geom = new THREE.PlaneGeometry(1, 1);
    geom.deleteAttribute('normal');

    const basePos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const uvRect = new Float32Array(count * 4);
    const timing = new Float32Array(count * 4);
    const style = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const s = specs[i];
      const cell = cells[Math.min(cells.length - 1, s.atlasSlot)];
      basePos[i * 3] = s.position[0];
      basePos[i * 3 + 1] = s.position[1];
      basePos[i * 3 + 2] = s.position[2];

      vel[i * 3] = s.velocity[0];
      vel[i * 3 + 1] = s.velocity[1];
      vel[i * 3 + 2] = s.velocity[2];

      uvRect[i * 4] = cell.u0;
      uvRect[i * 4 + 1] = cell.v0;
      uvRect[i * 4 + 2] = cell.uW;
      uvRect[i * 4 + 3] = cell.vH;

      timing[i * 4] = s.fadeIn;
      timing[i * 4 + 1] = s.fadeOut;
      timing[i * 4 + 2] = s.scale;
      timing[i * 4 + 3] = cell.aspect;

      style[i * 2] = s.isMint ? 1 : 0;
      style[i * 2 + 1] = s.seed;
    }

    geom.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePos, 3));
    geom.setAttribute('aVel', new THREE.InstancedBufferAttribute(vel, 3));
    geom.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(uvRect, 4));
    geom.setAttribute('aTiming', new THREE.InstancedBufferAttribute(timing, 4));
    geom.setAttribute('aStyle', new THREE.InstancedBufferAttribute(style, 2));

    const material = createFloatingBudWordsMaterial(atlasTexture);
    this.floatMaterial = material;

    const mesh = new THREE.InstancedMesh(geom, material, count);
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, identity);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;

    scene.add(mesh);
    this.disposables.push(geom, material);
  }

  private buildCloseupSerifWords(
    scene: THREE.Scene,
    serifTexture: THREE.CanvasTexture,
    cells: Array<{ u0: number; v0: number; uW: number; vH: number; aspect: number }>,
  ): void {
    const specs = generateCloseupSpiralWords(16);
    const count = specs.length;
    const geom = new THREE.PlaneGeometry(1, 1);
    geom.deleteAttribute('normal');

    const basePos = new Float32Array(count * 3);
    const uvRect = new Float32Array(count * 4);
    const spiral = new Float32Array(count * 4);
    const drift = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const s = specs[i];
      const cell = cells[s.phraseIndex % cells.length];

      basePos[i * 3] = s.position[0];
      basePos[i * 3 + 1] = s.position[1];
      basePos[i * 3 + 2] = s.position[2];

      uvRect[i * 4] = cell.u0;
      uvRect[i * 4 + 1] = cell.v0;
      uvRect[i * 4 + 2] = cell.uW;
      uvRect[i * 4 + 3] = cell.vH;

      spiral[i * 4] = s.tiltZ;
      spiral[i * 4 + 1] = s.tiltY;
      spiral[i * 4 + 2] = s.scale;
      spiral[i * 4 + 3] = cell.aspect;

      drift[i * 2] = s.driftSpeed;
      drift[i * 2 + 1] = s.phaseOffset;
    }

    geom.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePos, 3));
    geom.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(uvRect, 4));
    geom.setAttribute('aSpiral', new THREE.InstancedBufferAttribute(spiral, 4));
    geom.setAttribute('aDrift', new THREE.InstancedBufferAttribute(drift, 2));

    const material = createCloseupSerifMaterial(serifTexture);
    this.closeupMaterial = material;

    const mesh = new THREE.InstancedMesh(geom, material, count);
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, identity);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;

    scene.add(mesh);
    this.disposables.push(geom, material);
  }

  private applyStateAtTime(t: number, dt: number, snapCamera = false): void {
    const camera = this.camera;
    if (!camera) return;

    const snapshot = evaluateTimeline(t, camera.aspect);

    // Smoothly decay reactive touch breeze inertia
    const decayRate = this._pointerDown ? 5.0 : 2.6;
    this._touchEnergySmooth = THREE.MathUtils.damp(
      this._touchEnergySmooth,
      this._touchEnergyTarget,
      decayRate,
      dt,
    );
    this._touchDirSmooth.x = THREE.MathUtils.damp(
      this._touchDirSmooth.x,
      this._touchDirTarget.x,
      4.5,
      dt,
    );
    this._touchDirSmooth.y = THREE.MathUtils.damp(
      this._touchDirSmooth.y,
      this._touchDirTarget.y,
      4.5,
      dt,
    );
    if (!this._pointerDown) {
      this._touchEnergyTarget = THREE.MathUtils.damp(this._touchEnergyTarget, 0, 2.2, dt);
      this._touchDirTarget.multiplyScalar(Math.exp(-2.0 * dt));
    }

    // Update shader uniforms
    if (this.roseMaterial) {
      const u = this.roseMaterial.uniforms;
      u.uBud.value = snapshot.uBud;
      u.uBudGlow.value = snapshot.uBudGlow;
      u.uStem.value = snapshot.uStem;
      u.uBloom.value = snapshot.uBloom;
      u.uInterior.value = snapshot.uInterior;
      u.uMeshDelicacy.value = snapshot.uMeshDelicacy;
      u.uSwayTime.value = this.swayTime;
      u.uTouchDir.value.copy(this._touchDirSmooth);
      u.uTouchEnergy.value = this._touchEnergySmooth;
      u.uDisperse.value = this.disperseAmount;
    }

    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = this.swayTime;
    }

    const exitFade = 1 - Math.min(1, this.disperseAmount * 1.4);
    if (this.floatMaterial) {
      this.floatMaterial.uniforms.uTime.value = snapshot.time;
      this.floatMaterial.uniforms.uMasterAlpha.value = snapshot.uFloatAlpha * exitFade;
    }

    if (this.closeupMaterial) {
      this.closeupMaterial.uniforms.uTime.value = snapshot.time;
      this.closeupMaterial.uniforms.uCloseupAlpha.value = snapshot.uCloseupAlpha * exitFade;
    }

    if (this.bloomPass) {
      this.bloomPass.strength = 0.16 * this.bloomScale;
    }

    // Drive camera with exponential aftersmooth damping during the 0..25 s sequence
    if (!this.orbitActive) {
      const { position, target, roll, fov } = snapshot.camera;
      if (snapCamera || !this.camDampInitialized || dt <= 0) {
        this._smoothCamPos.set(position[0], position[1], position[2]);
        this._smoothTarget.set(target[0], target[1], target[2]);
        this._smoothRoll = roll;
        this._smoothFov = fov;
        this.camDampInitialized = true;
      } else {
        // Silky exponential lag ("aftersmooth") makes every camera curve feel weighted & cinematic
        const lambda = 5.4;
        this._smoothCamPos.x = THREE.MathUtils.damp(this._smoothCamPos.x, position[0], lambda, dt);
        this._smoothCamPos.y = THREE.MathUtils.damp(this._smoothCamPos.y, position[1], lambda, dt);
        this._smoothCamPos.z = THREE.MathUtils.damp(this._smoothCamPos.z, position[2], lambda, dt);
        this._smoothTarget.x = THREE.MathUtils.damp(this._smoothTarget.x, target[0], lambda, dt);
        this._smoothTarget.y = THREE.MathUtils.damp(this._smoothTarget.y, target[1], lambda, dt);
        this._smoothTarget.z = THREE.MathUtils.damp(this._smoothTarget.z, target[2], lambda, dt);
        this._smoothRoll = THREE.MathUtils.damp(this._smoothRoll, roll, 4.6, dt);
        this._smoothFov = THREE.MathUtils.damp(this._smoothFov, fov, 4.8, dt);
      }

      camera.position.copy(this._smoothCamPos);
      this._lookTarget.copy(this._smoothTarget);

      if (Math.abs(camera.fov - this._smoothFov) > 0.01) {
        camera.fov = this._smoothFov;
        camera.updateProjectionMatrix();
      }

      if (Math.abs(this._smoothRoll) > 0.0001) {
        this._forward.subVectors(this._lookTarget, camera.position).normalize();
        this._rollQuat.setFromAxisAngle(this._forward, this._smoothRoll);
        this._camUp.copy(this._upDefault).applyQuaternion(this._rollQuat);
        camera.up.copy(this._camUp);
      } else {
        camera.up.copy(this._upDefault);
      }
      camera.lookAt(this._lookTarget);
    } else if (this.controls) {
      this.controls.update();
    }

    this.options.onFrame?.(snapshot);
  }

  private activateOrbitControls(): void {
    if (this.orbitActive || !this.controls || !this.camera) return;
    // Hand over seamlessly from the damped camera position/target so there is ZERO snap
    this.camera.up.copy(this._upDefault);
    this.controls.target.copy(this._smoothTarget);
    this.controls.enabled = true;
    this.controls.update();
    this.orbitActive = true;
  }

  public setDisperse(amount: number, bloomMultiplier = 1): void {
    this.disperseAmount = Math.max(0, Math.min(1, amount));
    this.bloomScale = Math.max(0.2, Math.min(1, bloomMultiplier));
    if (this.roseMaterial) {
      this.roseMaterial.uniforms.uDisperse.value = this.disperseAmount;
    }
    if (this.bloomPass) {
      this.bloomPass.strength = 0.16 * this.bloomScale;
    }
  }

  public replay(): void {
    this.sequenceTime = 0;
    this.swayTime = 0;
    this.paused = false;
    this.orbitActive = false;
    this.hasInteracted = false;
    this.disperseAmount = 0;
    this.bloomScale = 1;
    this.camDampInitialized = false;
    this._touchEnergyTarget = 0;
    this._touchEnergySmooth = 0;
    this._touchDirTarget.set(0, 0);
    this._touchDirSmooth.set(0, 0);
    if (this.controls) {
      this.controls.enabled = false;
    }
    this.lastNowMs = performance.now();
    this.applyStateAtTime(0, 0, true);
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
      if (this.sequenceTime < SEQUENCE_DURATION) {
        this.sequenceTime = Math.min(SEQUENCE_DURATION, this.sequenceTime + dt);
        this.applyStateAtTime(this.sequenceTime, dt, false);
        if (this.sequenceTime >= SEQUENCE_DURATION) {
          this.activateOrbitControls();
        }
      } else {
        this.applyStateAtTime(SEQUENCE_DURATION, dt, false);
      }
    } else {
      this.applyStateAtTime(this.sequenceTime, 0, true);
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

  private readonly handleControlsStart = (): void => {
    if (!this.hasInteracted && this.orbitActive) {
      this.hasInteracted = true;
      this.options.onFirstInteract?.();
    }
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (!this.orbitActive) return;
    this._pointerDown = true;
    this._lastPointerX = e.clientX;
    this._lastPointerY = e.clientY;
    this._touchEnergyTarget = Math.min(1, this._touchEnergyTarget + 0.55);
    if (!this.hasInteracted) {
      this.hasInteracted = true;
      this.options.onFirstInteract?.();
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (!this.orbitActive || !this._pointerDown) return;
    const dx = e.clientX - this._lastPointerX;
    const dy = e.clientY - this._lastPointerY;
    this._lastPointerX = e.clientX;
    this._lastPointerY = e.clientY;

    const normX = THREE.MathUtils.clamp(dx / 28, -1.2, 1.2);
    const normY = THREE.MathUtils.clamp(dy / 28, -1.2, 1.2);
    this._touchDirTarget.set(
      THREE.MathUtils.clamp(this._touchDirTarget.x * 0.65 + normX * 0.55, -1, 1),
      THREE.MathUtils.clamp(this._touchDirTarget.y * 0.65 + normY * 0.55, -1, 1),
    );
    this._touchEnergyTarget = Math.min(1, 0.35 + Math.hypot(normX, normY) * 0.65);
  };

  private readonly handlePointerUp = (): void => {
    this._pointerDown = false;
  };

  private readonly handleResize = (): void => {
    if (this.disposed || !this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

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

    if (this.controls) {
      this.controls.removeEventListener('start', this.handleControlsStart);
      this.controls.dispose();
      this.controls = null;
    }

    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];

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
