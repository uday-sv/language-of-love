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
  private paused = false;

  // Reusable scratch math objects (zero allocations in render loop)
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

    // Await multi-script Google Fonts before building canvas texture atlases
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
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x04030a, 1);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('data-testid', 'rose-canvas');
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.container.appendChild(canvas);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04030a);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    this.camera = camera;

    // Post-processing: soft half-resolution UnrealBloomPass on GPU
    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        0.38, // soft low strength
        0.52, // delicate spread
        0.22, // threshold so pink/mint words gently glow
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());

      this.composer = composer;
      this.bloomPass = bloomPass;
      this.disposables.push(composer);
    }

    // OrbitControls (inactive until t >= 25s)
    const controls = new OrbitControls(camera, canvas);
    controls.enabled = false;
    controls.enableDamping = !this.isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 18.0;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI - 0.18;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.8;
    this.controls = controls;

    // Build procedural texture atlases
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mainAtlas = buildMainPhraseAtlas(maxAniso, this.isSoftwareGl);
    const serifAtlas = buildCloseupSerifAtlas(maxAniso, this.isSoftwareGl);
    this.disposables.push(mainAtlas.texture, serifAtlas.texture);

    // 1. Background starfield (~150 tiny faintly twinkling white dots)
    this.buildStarfield(scene);

    // 2. Single InstancedMesh for all 22,186 rose text sprites
    this.buildRoseInstancedMesh(scene, mainAtlas.texture, mainAtlas.cells);

    // 3. ~40 larger foreground glowing words during bud phase (0–5 s)
    this.buildFloatingBudWords(scene, mainAtlas.texture, mainAtlas.cells);

    // 4. Oversized Cormorant Garamond muted-mint words during close-up fly-through (10–16 s)
    this.buildCloseupSerifWords(scene, serifAtlas.texture, serifAtlas.cells);

    // Pre-compile shaders on GPU to eliminate first-frame hitch
    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);

    // Render initial frame immediately
    this.applyStateAtTime(this.sequenceTime);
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
      // Distribute stars on a distant celestial shell surrounding the rose
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const radius = 24 + rng() * 34;

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      sizes[i] = 2.4 + rng() * 3.0;
      phases[i] = rng() * Math.PI * 2;
      speeds[i] = 0.6 + rng() * 1.8;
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

    // Base quad shared by all 22,186 instances; drop unused normal to stay well under 16 vertex attributes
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

      shaderParams[pOff] = roseData.params[pOff]; // delay
      shaderParams[pOff + 1] = roseData.params[pOff + 1]; // seed
      shaderParams[pOff + 2] = roseData.params[pOff + 2]; // baseScale
      shaderParams[pOff + 3] = cell.aspect; // text aspect ratio

      encodeBasisQuat(roseData.budRight, roseData.budUp, i, budQuats);
      encodeBasisQuat(roseData.bloomRight, roseData.bloomUp, i, bloomQuats);
    }

    // 8 custom attributes + position + uv + instanceMatrix(4) = 14 <= 16 WebGL limit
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

    // Single InstancedMesh draw call for all 22,186 text sprites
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

  private applyStateAtTime(t: number): void {
    const camera = this.camera;
    if (!camera) return;

    const snapshot = evaluateTimeline(t, camera.aspect);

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
    }

    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = this.swayTime;
    }

    if (this.floatMaterial) {
      this.floatMaterial.uniforms.uTime.value = snapshot.time;
      this.floatMaterial.uniforms.uMasterAlpha.value = snapshot.uFloatAlpha;
    }

    if (this.closeupMaterial) {
      this.closeupMaterial.uniforms.uTime.value = snapshot.time;
      this.closeupMaterial.uniforms.uCloseupAlpha.value = snapshot.uCloseupAlpha;
    }

    // Drive camera during the 0..25 s sequence; yield to OrbitControls after 25 s
    if (!this.orbitActive) {
      const { position, target, roll, fov } = snapshot.camera;
      camera.position.set(position[0], position[1], position[2]);
      this._lookTarget.set(target[0], target[1], target[2]);

      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }

      if (Math.abs(roll) > 0.0001) {
        this._forward.subVectors(this._lookTarget, camera.position).normalize();
        this._rollQuat.setFromAxisAngle(this._forward, roll);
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
    const endSnap = evaluateTimeline(SEQUENCE_DURATION, this.camera.aspect);
    const [tx, ty, tz] = endSnap.camera.target;
    this.camera.up.copy(this._upDefault);
    this.controls.target.set(tx, ty, tz);
    this.controls.enabled = true;
    this.controls.update();
    this.orbitActive = true;
  }

  public replay(): void {
    this.sequenceTime = 0;
    this.swayTime = 0;
    this.paused = false;
    this.orbitActive = false;
    if (this.controls) {
      this.controls.enabled = false;
    }
    this.lastNowMs = performance.now();
    this.applyStateAtTime(0);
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
        if (this.sequenceTime >= SEQUENCE_DURATION) {
          this.applyStateAtTime(SEQUENCE_DURATION);
          this.activateOrbitControls();
        } else {
          this.applyStateAtTime(this.sequenceTime);
        }
      } else {
        this.applyStateAtTime(SEQUENCE_DURATION);
      }
    } else {
      this.applyStateAtTime(this.sequenceTime);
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

  /**
   * Software-WebGL pacing guard: waits for CPU WebGL draw commands to retire,
   * then yields 80 ms so the browser main thread stays responsive.
   */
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

    if (this.controls) {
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
      this.renderer.dispose();
      if (canvas.parentElement === this.container) {
        this.container.removeChild(canvas);
      }
      this.renderer = null;
    }
  }
}
