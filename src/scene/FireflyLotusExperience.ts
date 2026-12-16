import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSeededRng } from './flowerGeometry';
import { createStarfieldMaterial } from './shaders';
import {
  FIREFLY_DURATION,
  evaluateFireflyTimeline,
  type FireflyTimelineSnapshot,
} from './fireflyTimeline';
import {
  LOTUS_TIER_SPECS,
  createLotusPetalGeometry,
  generateFireflySwarm,
} from './fireflyGeometry';
import {
  createFireflySwarmMaterial,
  createLotusHeartMaterial,
  createLotusPetalMaterial,
  createPondRippleMaterial,
} from './fireflyShaders';

export interface FireflyLotusExperienceOptions {
  container: HTMLElement;
  initialTime?: number;
  paused?: boolean;
  onReady?: () => void;
  onFrame?: (snapshot: FireflyTimelineSnapshot) => void;
  onFirstInteract?: () => void;
  onError?: (message: string) => void;
}

const BASE_BLOOM_STRENGTH = 0.16;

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

export class FireflyLotusExperience {
  private readonly container: HTMLElement;
  private readonly options: FireflyLotusExperienceOptions;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private lotusGroup: THREE.Group | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private starMaterial: THREE.ShaderMaterial | null = null;
  private rippleMaterial: THREE.ShaderMaterial | null = null;
  private petalMaterials: THREE.ShaderMaterial[] = [];
  private heartMaterial: THREE.ShaderMaterial | null = null;
  private fireflyMaterial: THREE.ShaderMaterial | null = null;

  private disposables: Array<{ dispose: () => void }> = [];

  private disposed = false;
  private contextLost = false;
  private frameHandle = 0;
  private lastNowMs = 0;

  private sequenceTime = 0;
  private swayTime = 0;
  private paused = false;
  private orbitActive = false;
  private hasInteracted = false;
  private disperseAmount = 0;
  private bloomScale = 1;

  constructor(options: FireflyLotusExperienceOptions) {
    this.container = options.container;
    this.options = options;
    this.sequenceTime = Math.max(0, Math.min(FIREFLY_DURATION, options.initialTime ?? 0));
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
    canvas.setAttribute('data-testid', 'fireflies-canvas');
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.container.appendChild(canvas);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04030a);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    this.camera = camera;
    this.updateCameraFraming(width / height);

    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        BASE_BLOOM_STRENGTH,
        0.34,
        0.76,
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloomPass;
      this.disposables.push(composer);
    }

    const controls = new OrbitControls(camera, canvas);
    controls.enabled = false;
    controls.enableDamping = !this.isSoftwareGl;
    controls.dampingFactor = 0.045;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 14.0;
    controls.minPolarAngle = 0.24;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.72;
    controls.target.set(0, 0.45, 0);
    controls.addEventListener('start', this.handleControlsStart);
    this.controls = controls;

    this.buildStarfield(scene);

    const pondGroup = new THREE.Group();
    pondGroup.position.set(0, -0.35, 0);
    scene.add(pondGroup);

    this.buildWaterRipples(pondGroup);
    this.buildLotus(pondGroup);
    this.buildFireflySwarm(pondGroup);

    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.applyStateAtTime(this.sequenceTime);
    if (this.sequenceTime >= FIREFLY_DURATION) {
      this.activateOrbitControls();
    }
    this.renderFrame();
    this.options.onReady?.();

    this.lastNowMs = performance.now();
    this.scheduleNextFrame();
  }

  private updateCameraFraming(aspect: number): void {
    const camera = this.camera;
    if (!camera || this.orbitActive) return;
    const isPortrait = aspect < 0.85;
    const dist = isPortrait ? 7.6 : 5.4;
    camera.position.set(0, isPortrait ? 3.2 : 2.35, dist);
    camera.lookAt(0, 0.45, 0);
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

  private buildWaterRipples(group: THREE.Group): void {
    const geo = new THREE.PlaneGeometry(8.8, 8.8);
    geo.rotateX(-Math.PI / 2);
    const mat = createPondRippleMaterial();
    this.rippleMaterial = mat;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = -0.02;
    mesh.renderOrder = 0;
    group.add(mesh);
    this.disposables.push(geo, mat);
  }

  private buildLotus(group: THREE.Group): void {
    const lotusGroup = new THREE.Group();
    lotusGroup.position.set(0, 0.04, 0);
    group.add(lotusGroup);
    this.lotusGroup = lotusGroup;

    const sharedPetalGeo = createLotusPetalGeometry(14, 22);
    this.disposables.push(sharedPetalGeo);

    LOTUS_TIER_SPECS.forEach((tierSpec) => {
      const mat = createLotusPetalMaterial({
        openPitchRad: tierSpec.openPitchRad,
        closedPitchRad: tierSpec.closedPitchRad,
        delay: tierSpec.delay,
        tierNorm: tierSpec.tier / 2,
      });
      this.petalMaterials.push(mat);
      this.disposables.push(mat);

      for (let i = 0; i < tierSpec.count; i++) {
        const angle = (i / tierSpec.count) * Math.PI * 2 + tierSpec.angleOffset;
        const pivot = new THREE.Group();
        pivot.rotation.y = angle;
        pivot.position.y = tierSpec.yOffset;

        const petal = new THREE.Mesh(sharedPetalGeo, mat);
        petal.scale.set(tierSpec.scaleX, tierSpec.scaleY, 1.0);
        petal.frustumCulled = false;
        petal.renderOrder = 2;

        pivot.add(petal);
        lotusGroup.add(pivot);
      }
    });

    // Sculpted glowing golden lotus receptacle + stamen crown
    const heartMat = createLotusHeartMaterial();
    this.heartMaterial = heartMat;
    this.disposables.push(heartMat);

    const podGeo = new THREE.SphereGeometry(0.26, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const podMesh = new THREE.Mesh(podGeo, heartMat);
    podMesh.position.y = 0.08;
    podMesh.scale.set(1.0, 0.72, 1.0);
    lotusGroup.add(podMesh);
    this.disposables.push(podGeo);

    const stamenGeo = new THREE.CapsuleGeometry(0.018, 0.09, 4, 6);
    this.disposables.push(stamenGeo);
    for (let s = 0; s < 16; s++) {
      const ang = (s / 16) * Math.PI * 2;
      const r = 0.28 + (s % 2) * 0.05;
      const st = new THREE.Mesh(stamenGeo, heartMat);
      st.position.set(Math.cos(ang) * r, 0.24 + (s % 2) * 0.03, Math.sin(ang) * r);
      st.rotation.z = -Math.cos(ang) * 0.25;
      st.rotation.x = Math.sin(ang) * 0.25;
      lotusGroup.add(st);
    }
  }

  private buildFireflySwarm(group: THREE.Group): void {
    const data = generateFireflySwarm();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.anchors, 3));
    geo.setAttribute('aParams', new THREE.BufferAttribute(data.params, 4));

    const mat = createFireflySwarmMaterial();
    mat.uniforms.uPixelRatio.value = this.renderer?.getPixelRatio() ?? 1;
    this.fireflyMaterial = mat;

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 3;
    group.add(points);
    this.disposables.push(geo, mat);
  }

  private applyStateAtTime(t: number): void {
    const snapshot = evaluateFireflyTimeline(t);

    if (this.rippleMaterial) {
      const u = this.rippleMaterial.uniforms;
      u.uRippleProgress.value = snapshot.rippleProgress;
      u.uHeartGlow.value = snapshot.heartGlow;
      u.uTime.value = this.swayTime;
      u.uDisperse.value = this.disperseAmount;
    }

    for (const mat of this.petalMaterials) {
      const u = mat.uniforms;
      u.uLotusOpen.value = snapshot.lotusOpen;
      u.uHeartGlow.value = snapshot.heartGlow;
      u.uTime.value = this.swayTime;
      u.uSwayStrength.value = snapshot.swayStrength;
      u.uDisperse.value = this.disperseAmount;
    }

    if (this.heartMaterial) {
      const u = this.heartMaterial.uniforms;
      u.uHeartGlow.value = snapshot.heartGlow;
      u.uTime.value = this.swayTime;
      u.uDisperse.value = this.disperseAmount;
    }

    if (this.fireflyMaterial) {
      const u = this.fireflyMaterial.uniforms;
      u.uTime.value = this.swayTime;
      u.uFireflyRise.value = snapshot.fireflyRise;
      u.uDisperse.value = this.disperseAmount;
    }

    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = this.swayTime;
    }

    if (this.bloomPass) {
      this.bloomPass.strength = BASE_BLOOM_STRENGTH * this.bloomScale;
    }

    if (this.lotusGroup) {
      this.lotusGroup.rotation.y = this.swayTime * 0.08;
      this.lotusGroup.position.y = 0.04 + Math.sin(this.swayTime * 0.9) * 0.03 * snapshot.swayStrength;
    }

    if (!this.orbitActive && this.camera) {
      const aspect = this.camera.aspect;
      const isPortrait = aspect < 0.85;
      const baseDist = isPortrait ? 7.6 : 5.4;
      const orbitAngle = Math.sin(snapshot.progress * Math.PI * 0.6) * 0.45;
      const elevY = (isPortrait ? 3.2 : 2.35) - snapshot.progress * 0.35;
      this.camera.position.set(
        Math.sin(orbitAngle) * baseDist,
        elevY,
        Math.cos(orbitAngle) * baseDist,
      );
      this.camera.lookAt(0, 0.45, 0);
    } else if (this.controls) {
      this.controls.update();
    }

    this.options.onFrame?.(snapshot);
  }

  private activateOrbitControls(): void {
    if (this.orbitActive || !this.controls) return;
    this.controls.target.set(0, 0.45, 0);
    this.controls.enabled = true;
    this.controls.update();
    this.orbitActive = true;
  }

  public setDisperse(amount: number, bloomMultiplier = 1): void {
    this.disperseAmount = Math.max(0, Math.min(1, amount));
    this.bloomScale = Math.max(0.2, Math.min(1, bloomMultiplier));
    if (this.rippleMaterial) this.rippleMaterial.uniforms.uDisperse.value = this.disperseAmount;
    for (const mat of this.petalMaterials) mat.uniforms.uDisperse.value = this.disperseAmount;
    if (this.heartMaterial) this.heartMaterial.uniforms.uDisperse.value = this.disperseAmount;
    if (this.fireflyMaterial) this.fireflyMaterial.uniforms.uDisperse.value = this.disperseAmount;
    if (this.bloomPass) this.bloomPass.strength = BASE_BLOOM_STRENGTH * this.bloomScale;
  }

  public replay(): void {
    this.sequenceTime = 0;
    this.swayTime = 0;
    this.paused = false;
    this.orbitActive = false;
    this.hasInteracted = false;
    this.disperseAmount = 0;
    this.bloomScale = 1;
    if (this.controls) this.controls.enabled = false;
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
      if (this.sequenceTime < FIREFLY_DURATION) {
        this.sequenceTime = Math.min(FIREFLY_DURATION, this.sequenceTime + dt);
        this.applyStateAtTime(this.sequenceTime);
        if (this.sequenceTime >= FIREFLY_DURATION) {
          this.activateOrbitControls();
        }
      } else {
        this.applyStateAtTime(FIREFLY_DURATION);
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
    if (this.fireflyMaterial) this.fireflyMaterial.uniforms.uPixelRatio.value = dpr;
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

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.controls) {
      this.controls.removeEventListener('start', this.handleControlsStart);
      this.controls.dispose();
      this.controls = null;
    }

    for (const item of this.disposables) item.dispose();
    this.disposables = [];
    this.petalMaterials = [];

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
