import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSeededRng } from './flowerGeometry';
import { createStarfieldMaterial } from './shaders';
import { createTaperedStemGeometry } from './lilyGeometry';
import {
  SAKURA_DURATION,
  evaluateSakuraTimeline,
  type SakuraTimelineSnapshot,
} from './sakuraTimeline';
import {
  SAKURA_BRANCH_SPECS,
  createSakuraBlossomGeometry,
  createSakuraBranchCurves,
  createSingleSakuraPetalGeometry,
  generateSakuraBlossomInstances,
  generateSakuraDriftData,
} from './sakuraGeometry';
import {
  createSakuraBarkMaterial,
  createSakuraBlossomMaterial,
  createSakuraDriftMaterial,
  createSakuraMoonMaterial,
} from './sakuraShaders';

export interface SakuraMoonExperienceOptions {
  container: HTMLElement;
  initialTime?: number;
  paused?: boolean;
  onReady?: () => void;
  onFrame?: (snapshot: SakuraTimelineSnapshot) => void;
  onFirstInteract?: () => void;
  onError?: (message: string) => void;
}

const MAX_TILT_YAW = (18 * Math.PI) / 180;
const MAX_TILT_PITCH = (10 * Math.PI) / 180;
const BASE_BLOOM_STRENGTH = 0.15;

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

export class SakuraMoonExperience {
  private readonly container: HTMLElement;
  private readonly options: SakuraMoonExperienceOptions;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private dioramaGroup: THREE.Group | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private starMaterial: THREE.ShaderMaterial | null = null;
  private moonMaterial: THREE.ShaderMaterial | null = null;
  private barkMaterials: THREE.ShaderMaterial[] = [];
  private blossomMaterial: THREE.ShaderMaterial | null = null;
  private driftMaterial: THREE.ShaderMaterial | null = null;

  private disposables: Array<{ dispose: () => void }> = [];

  private disposed = false;
  private contextLost = false;
  private frameHandle = 0;
  private lastNowMs = 0;

  private sequenceTime = 0;
  private swayTime = 0;
  private paused = false;
  private disperseAmount = 0;
  private bloomScale = 1;

  // Interactive post-sequence breeze & parallax tilt
  private interactiveActive = false;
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
  private readonly windTarget = new THREE.Vector2(0, 0);
  private readonly windSmooth = new THREE.Vector2(0, 0);

  constructor(options: SakuraMoonExperienceOptions) {
    this.container = options.container;
    this.options = options;
    this.sequenceTime = Math.max(0, Math.min(SAKURA_DURATION, options.initialTime ?? 0));
    this.swayTime = this.sequenceTime;
    this.paused = Boolean(options.paused);
    this.isSoftwareGl = detectSoftwareWebGL();
  }

  public async init(): Promise<void> {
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
    canvas.setAttribute('data-testid', 'sakura-canvas');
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

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera = camera;
    this.updateCameraFraming(width / height);

    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        BASE_BLOOM_STRENGTH,
        0.32,
        0.76,
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloomPass;
      this.disposables.push(composer);
    }

    this.buildStarfield(scene);

    const dioramaGroup = new THREE.Group();
    dioramaGroup.position.set(0, 0.42, 0);
    scene.add(dioramaGroup);
    this.dioramaGroup = dioramaGroup;

    this.buildMoon(dioramaGroup);
    const curves = createSakuraBranchCurves();
    this.buildBranches(dioramaGroup, curves);
    this.buildBlossoms(dioramaGroup, curves);
    this.buildDriftingPetals(dioramaGroup);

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
    if (this.sequenceTime >= SAKURA_DURATION) {
      this.interactiveActive = true;
    }
    this.renderFrame();
    this.options.onReady?.();

    this.lastNowMs = performance.now();
    this.scheduleNextFrame();
  }

  private updateCameraFraming(aspect: number): void {
    const camera = this.camera;
    if (!camera) return;
    const isPortrait = aspect < 0.85;
    const camZ = isPortrait ? 10.6 : 7.6;
    const lookY = isPortrait ? -0.05 : 0.12;
    camera.position.set(0, lookY + 0.1, camZ);
    camera.lookAt(0, lookY, 0);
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
      sizes[i] = 2.2 + rng() * 2.5;
      phases[i] = rng() * Math.PI * 2;
      speeds[i] = 0.6 + rng() * 1.5;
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

  private buildMoon(group: THREE.Group): void {
    const geo = new THREE.PlaneGeometry(5.6, 5.6);
    const mat = createSakuraMoonMaterial();
    this.moonMaterial = mat;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-0.35, 0.72, -1.65);
    mesh.renderOrder = 0;
    group.add(mesh);
    this.disposables.push(geo, mat);
  }

  private buildBranches(group: THREE.Group, curves: THREE.CatmullRomCurve3[]): void {
    curves.forEach((curve, idx) => {
      const spec = SAKURA_BRANCH_SPECS[idx];
      const geo = createTaperedStemGeometry(curve, 28, 9, spec.radiusBase, spec.radiusTip);
      const mat = createSakuraBarkMaterial(spec.growthDelay);
      this.barkMaterials.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      group.add(mesh);
      this.disposables.push(geo, mat);
    });
  }

  private buildBlossoms(group: THREE.Group, curves: THREE.CatmullRomCurve3[]): void {
    const data = generateSakuraBlossomInstances(curves);
    const geo = createSakuraBlossomGeometry();
    geo.setAttribute('aAnchor', new THREE.InstancedBufferAttribute(data.positions, 3));
    geo.setAttribute('aQuat', new THREE.InstancedBufferAttribute(data.quaternions, 4));
    geo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(data.meta, 4));

    const mat = createSakuraBlossomMaterial();
    this.blossomMaterial = mat;

    const mesh = new THREE.InstancedMesh(geo, mat, data.count);
    const identity = new THREE.Matrix4();
    for (let i = 0; i < data.count; i++) mesh.setMatrixAt(i, identity);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;

    group.add(mesh);
    this.disposables.push(geo, mat);
  }

  private buildDriftingPetals(group: THREE.Group): void {
    const data = generateSakuraDriftData();
    const geo = createSingleSakuraPetalGeometry();
    geo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(data.origins, 3));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(data.params, 4));

    const mat = createSakuraDriftMaterial();
    this.driftMaterial = mat;

    const mesh = new THREE.InstancedMesh(geo, mat, data.count);
    const identity = new THREE.Matrix4();
    for (let i = 0; i < data.count; i++) mesh.setMatrixAt(i, identity);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;

    group.add(mesh);
    this.disposables.push(geo, mat);
  }

  private applyStateAtTime(t: number, dt: number): void {
    const snapshot = evaluateSakuraTimeline(t);

    if (this.moonMaterial) {
      this.moonMaterial.uniforms.uMoonReveal.value = snapshot.moonReveal;
      this.moonMaterial.uniforms.uTime.value = this.swayTime;
      this.moonMaterial.uniforms.uDisperse.value = this.disperseAmount;
    }

    for (const mat of this.barkMaterials) {
      mat.uniforms.uBranchProgress.value = snapshot.branchProgress;
      mat.uniforms.uTime.value = this.swayTime;
      mat.uniforms.uSwayStrength.value = snapshot.swayStrength;
      mat.uniforms.uDisperse.value = this.disperseAmount;
    }

    if (this.blossomMaterial) {
      const u = this.blossomMaterial.uniforms;
      u.uBlossomOpen.value = snapshot.blossomOpen;
      u.uTime.value = this.swayTime;
      u.uSwayStrength.value = snapshot.swayStrength;
      u.uDisperse.value = this.disperseAmount;
    }

    if (dt > 0) {
      if (!this.pointerDown) {
        this.targetTiltX = THREE.MathUtils.damp(this.targetTiltX, 0, 1.4, dt);
        this.targetTiltY = THREE.MathUtils.damp(this.targetTiltY, 0, 1.4, dt);
        this.windTarget.multiplyScalar(Math.exp(-1.6 * dt));
      }
      this.smoothTiltX = THREE.MathUtils.damp(this.smoothTiltX, this.targetTiltX, 6.0, dt);
      this.smoothTiltY = THREE.MathUtils.damp(this.smoothTiltY, this.targetTiltY, 6.0, dt);
      this.windSmooth.x = THREE.MathUtils.damp(this.windSmooth.x, this.windTarget.x, 4.5, dt);
      this.windSmooth.y = THREE.MathUtils.damp(this.windSmooth.y, this.windTarget.y, 4.5, dt);
    }

    if (this.driftMaterial) {
      const u = this.driftMaterial.uniforms;
      u.uTime.value = this.swayTime;
      u.uDriftStrength.value = snapshot.driftStrength;
      u.uWindBias.value.copy(this.windSmooth);
      u.uDisperse.value = this.disperseAmount;
    }

    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = this.swayTime;
    }

    if (this.bloomPass) {
      this.bloomPass.strength = BASE_BLOOM_STRENGTH * this.bloomScale;
    }

    if (this.dioramaGroup) {
      const idleYaw = Math.sin(this.swayTime * 0.36) * 0.045 * snapshot.swayStrength;
      const idlePitch = Math.cos(this.swayTime * 0.28) * 0.018 * snapshot.swayStrength;
      this.dioramaGroup.rotation.set(
        this.smoothTiltX + idlePitch,
        this.smoothTiltY + idleYaw,
        0,
      );
    }

    this.options.onFrame?.(snapshot);
  }

  public setDisperse(amount: number, bloomMultiplier = 1): void {
    this.disperseAmount = Math.max(0, Math.min(1, amount));
    this.bloomScale = Math.max(0.2, Math.min(1, bloomMultiplier));
    if (this.moonMaterial) this.moonMaterial.uniforms.uDisperse.value = this.disperseAmount;
    for (const mat of this.barkMaterials) mat.uniforms.uDisperse.value = this.disperseAmount;
    if (this.blossomMaterial) this.blossomMaterial.uniforms.uDisperse.value = this.disperseAmount;
    if (this.driftMaterial) this.driftMaterial.uniforms.uDisperse.value = this.disperseAmount;
    if (this.bloomPass) this.bloomPass.strength = BASE_BLOOM_STRENGTH * this.bloomScale;
  }

  public replay(): void {
    this.sequenceTime = 0;
    this.swayTime = 0;
    this.paused = false;
    this.interactiveActive = false;
    this.hasInteracted = false;
    this.disperseAmount = 0;
    this.bloomScale = 1;
    this.targetTiltX = 0;
    this.targetTiltY = 0;
    this.smoothTiltX = 0;
    this.smoothTiltY = 0;
    this.windTarget.set(0, 0);
    this.windSmooth.set(0, 0);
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
      if (this.sequenceTime < SAKURA_DURATION) {
        this.sequenceTime = Math.min(SAKURA_DURATION, this.sequenceTime + dt);
        this.applyStateAtTime(this.sequenceTime, dt);
        if (this.sequenceTime >= SAKURA_DURATION) {
          this.interactiveActive = true;
        }
      } else {
        this.applyStateAtTime(SAKURA_DURATION, dt);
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
    if (!this.interactiveActive) return;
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
    if (!this.interactiveActive || !this.pointerDown) return;
    const dx = e.clientX - this.pointerStartX;
    const dy = e.clientY - this.pointerStartY;
    const sens = 0.0026;
    this.targetTiltY = THREE.MathUtils.clamp(this.baseTiltY + dx * sens, -MAX_TILT_YAW, MAX_TILT_YAW);
    this.targetTiltX = THREE.MathUtils.clamp(this.baseTiltX + dy * sens, -MAX_TILT_PITCH, MAX_TILT_PITCH);
    this.windTarget.set(
      THREE.MathUtils.clamp(dx / 120, -1.2, 1.2),
      THREE.MathUtils.clamp(-dy / 120, -1.0, 1.0),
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
    if (this.starMaterial) this.starMaterial.uniforms.uPixelRatio.value = dpr;
    if (this.composer && !this.isSoftwareGl) this.composer.setSize(width, height);
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(width / 2)),
        Math.max(1, Math.floor(height / 2)),
      );
    }
  };

  private readonly handleContextLost = (e: Event): void => {
    e.preventDefault();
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

    for (const item of this.disposables) item.dispose();
    this.disposables = [];
    this.barkMaterials = [];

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
