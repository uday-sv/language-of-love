import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSeededRng } from './flowerGeometry';
import { createStarfieldMaterial } from './shaders';
import {
  GALAXY_DURATION,
  evaluateGalaxyTimeline,
  type GalaxyTimelineSnapshot,
} from './galaxyTimeline';
import { generateGalaxyNebula, generateGalaxyStars } from './galaxyGeometry';
import {
  createGalaxyCoreMaterial,
  createGalaxyNebulaMaterial,
  createGalaxyStarsMaterial,
} from './galaxyShaders';

export interface SpiralCosmosExperienceOptions {
  container: HTMLElement;
  initialTime?: number;
  paused?: boolean;
  onReady?: () => void;
  onFrame?: (snapshot: GalaxyTimelineSnapshot) => void;
  onFirstInteract?: () => void;
  onError?: (message: string) => void;
}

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

export class SpiralCosmosExperience {
  private readonly container: HTMLElement;
  private readonly options: SpiralCosmosExperienceOptions;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private bgStarMaterial: THREE.ShaderMaterial | null = null;
  private starsMaterial: THREE.ShaderMaterial | null = null;
  private nebulaMaterial: THREE.ShaderMaterial | null = null;
  private coreMaterial: THREE.ShaderMaterial | null = null;

  private disposables: Array<{ dispose: () => void }> = [];

  private disposed = false;
  private contextLost = false;
  private frameHandle = 0;
  private lastNowMs = 0;

  private sequenceTime = 0;
  private spinTime = 0;
  private paused = false;
  private orbitActive = false;
  private hasInteracted = false;
  private disperseAmount = 0;
  private bloomScale = 1;

  private camDampInitialized = false;
  private readonly _smoothCamPos = new THREE.Vector3();
  private readonly _smoothTarget = new THREE.Vector3();
  private _smoothFov = 46;

  constructor(options: SpiralCosmosExperienceOptions) {
    this.container = options.container;
    this.options = options;
    this.sequenceTime = Math.max(0, Math.min(GALAXY_DURATION, options.initialTime ?? 0));
    this.spinTime = this.sequenceTime;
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
    renderer.toneMappingExposure = 0.94;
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
    canvas.setAttribute('data-testid', 'galaxy-canvas');
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.container.appendChild(canvas);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04030a);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    this.camera = camera;

    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        BASE_BLOOM_STRENGTH,
        0.34,
        0.82,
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
    controls.minDistance = 4.2;
    controls.maxDistance = 22.0;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.72;
    controls.addEventListener('start', this.handleControlsStart);
    this.controls = controls;

    this.buildBackgroundStars(scene);

    const galaxyTiltGroup = new THREE.Group();
    galaxyTiltGroup.position.set(0, 0.22, 0);
    galaxyTiltGroup.rotation.set(0.18, 0, -0.14);
    scene.add(galaxyTiltGroup);

    this.buildGalaxyCore(galaxyTiltGroup);
    this.buildNebulaField(galaxyTiltGroup);
    this.buildSpiralStars(galaxyTiltGroup);

    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.applyStateAtTime(this.sequenceTime, 0, true);
    if (this.sequenceTime >= GALAXY_DURATION) {
      this.activateOrbitControls();
    }
    this.renderFrame();
    this.options.onReady?.();

    this.lastNowMs = performance.now();
    this.scheduleNextFrame();
  }

  private buildBackgroundStars(scene: THREE.Scene): void {
    const count = 180;
    const rng = createSeededRng(42077);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const radius = 26 + rng() * 40;
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
      sizes[i] = 2.0 + rng() * 2.5;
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
    this.bgStarMaterial = material;

    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);
    this.disposables.push(geometry, material);
  }

  private buildGalaxyCore(group: THREE.Group): void {
    const geo = new THREE.PlaneGeometry(3.4, 3.4);
    const mat = createGalaxyCoreMaterial();
    this.coreMaterial = mat;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 1;
    group.add(mesh);
    this.disposables.push(geo, mat);
  }

  private buildNebulaField(group: THREE.Group): void {
    const data = generateGalaxyNebula();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(data.colors, 3));
    geo.setAttribute('aMeta', new THREE.BufferAttribute(data.meta, 4));

    const mat = createGalaxyNebulaMaterial();
    mat.uniforms.uPixelRatio.value = this.renderer?.getPixelRatio() ?? 1;
    this.nebulaMaterial = mat;

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 2;
    group.add(points);
    this.disposables.push(geo, mat);
  }

  private buildSpiralStars(group: THREE.Group): void {
    const data = generateGalaxyStars();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(data.colors, 3));
    geo.setAttribute('aMeta', new THREE.BufferAttribute(data.meta, 4));

    const mat = createGalaxyStarsMaterial();
    mat.uniforms.uPixelRatio.value = this.renderer?.getPixelRatio() ?? 1;
    this.starsMaterial = mat;

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 3;
    group.add(points);
    this.disposables.push(geo, mat);
  }

  private applyStateAtTime(t: number, dt: number, snapCamera = false): void {
    const camera = this.camera;
    if (!camera) return;

    const snapshot = evaluateGalaxyTimeline(t, camera.aspect);

    if (this.starsMaterial) {
      const u = this.starsMaterial.uniforms;
      u.uTime.value = this.spinTime;
      u.uCoreIgnite.value = snapshot.coreIgnite;
      u.uArmExpansion.value = snapshot.armExpansion;
      u.uDisperse.value = this.disperseAmount;
    }

    if (this.nebulaMaterial) {
      const u = this.nebulaMaterial.uniforms;
      u.uTime.value = this.spinTime;
      u.uNebulaBloom.value = snapshot.nebulaBloom;
      u.uDisperse.value = this.disperseAmount;
    }

    if (this.coreMaterial) {
      const u = this.coreMaterial.uniforms;
      u.uCoreIgnite.value = snapshot.coreIgnite;
      u.uTime.value = this.spinTime;
      u.uDisperse.value = this.disperseAmount;
    }

    if (this.bgStarMaterial) {
      this.bgStarMaterial.uniforms.uTime.value = this.spinTime;
    }

    if (this.bloomPass) {
      this.bloomPass.strength = BASE_BLOOM_STRENGTH * this.bloomScale;
    }

    if (!this.orbitActive) {
      const { position, target, fov } = snapshot.camera;
      if (snapCamera || !this.camDampInitialized || dt <= 0) {
        this._smoothCamPos.set(position[0], position[1], position[2]);
        this._smoothTarget.set(target[0], target[1], target[2]);
        this._smoothFov = fov;
        this.camDampInitialized = true;
      } else {
        const lambda = 4.6;
        this._smoothCamPos.x = THREE.MathUtils.damp(this._smoothCamPos.x, position[0], lambda, dt);
        this._smoothCamPos.y = THREE.MathUtils.damp(this._smoothCamPos.y, position[1], lambda, dt);
        this._smoothCamPos.z = THREE.MathUtils.damp(this._smoothCamPos.z, position[2], lambda, dt);
        this._smoothTarget.x = THREE.MathUtils.damp(this._smoothTarget.x, target[0], lambda, dt);
        this._smoothTarget.y = THREE.MathUtils.damp(this._smoothTarget.y, target[1], lambda, dt);
        this._smoothTarget.z = THREE.MathUtils.damp(this._smoothTarget.z, target[2], lambda, dt);
        this._smoothFov = THREE.MathUtils.damp(this._smoothFov, fov, 4.5, dt);
      }

      camera.position.copy(this._smoothCamPos);
      if (Math.abs(camera.fov - this._smoothFov) > 0.01) {
        camera.fov = this._smoothFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(this._smoothTarget);
    } else if (this.controls) {
      this.controls.update();
    }

    this.options.onFrame?.(snapshot);
  }

  private activateOrbitControls(): void {
    if (this.orbitActive || !this.controls) return;
    this.controls.target.copy(this._smoothTarget);
    this.controls.enabled = true;
    this.controls.update();
    this.orbitActive = true;
  }

  public setDisperse(amount: number, bloomMultiplier = 1): void {
    this.disperseAmount = Math.max(0, Math.min(1, amount));
    this.bloomScale = Math.max(0.2, Math.min(1, bloomMultiplier));
    if (this.starsMaterial) this.starsMaterial.uniforms.uDisperse.value = this.disperseAmount;
    if (this.nebulaMaterial) this.nebulaMaterial.uniforms.uDisperse.value = this.disperseAmount;
    if (this.coreMaterial) this.coreMaterial.uniforms.uDisperse.value = this.disperseAmount;
    if (this.bloomPass) this.bloomPass.strength = BASE_BLOOM_STRENGTH * this.bloomScale;
  }

  public replay(): void {
    this.sequenceTime = 0;
    this.spinTime = 0;
    this.paused = false;
    this.orbitActive = false;
    this.hasInteracted = false;
    this.disperseAmount = 0;
    this.bloomScale = 1;
    this.camDampInitialized = false;
    if (this.controls) this.controls.enabled = false;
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
      this.spinTime += dt;
      if (this.sequenceTime < GALAXY_DURATION) {
        this.sequenceTime = Math.min(GALAXY_DURATION, this.sequenceTime + dt);
        this.applyStateAtTime(this.sequenceTime, dt, false);
        if (this.sequenceTime >= GALAXY_DURATION) {
          this.activateOrbitControls();
        }
      } else {
        this.applyStateAtTime(GALAXY_DURATION, dt, false);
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

  private readonly handleResize = (): void => {
    if (this.disposed || !this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    if (this.bgStarMaterial) this.bgStarMaterial.uniforms.uPixelRatio.value = dpr;
    if (this.starsMaterial) this.starsMaterial.uniforms.uPixelRatio.value = dpr;
    if (this.nebulaMaterial) this.nebulaMaterial.uniforms.uPixelRatio.value = dpr;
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
