import * as THREE from 'three';
import { createSeededRng } from './math';

/**
 * Detects CPU/software WebGL renderers (such as headless SwiftShader) so scenes
 * skip expensive post-processing and pace frames cleanly without stalling.
 */
export function detectSoftwareWebGL(): boolean {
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
 * Schedules the next animation tick after WebGL GPU commands finish on software
 * renderers, avoiding back-to-back frame queuing.
 */
export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  isDisposed: () => boolean,
  onHandle: (id: number) => void,
  callback: () => void,
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext | null;
  if (!gl || typeof gl.fenceSync !== 'function') {
    onHandle(window.setTimeout(callback, 80));
    return;
  }

  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();

  const poll = () => {
    if (isDisposed()) {
      if (sync) gl.deleteSync(sync);
      return;
    }
    const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
    if (status === gl.UNSIGNALED) {
      onHandle(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      onHandle(window.setTimeout(callback, 80));
    }
  };

  onHandle(window.setTimeout(poll, 5));
}

/**
 * Custom ShaderMaterial for faintly twinkling background stars on #04030a.
 */
export function createStarfieldMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;

      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;

      varying float vTwinkle;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float twinkle = 0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * aSpeed + aPhase));
        vTwinkle = twinkle;
        gl_PointSize = clamp(aSize * uPixelRatio * (30.0 / max(8.0, -mvPosition.z)), 1.4, 4.4);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.04, d);
        gl_FragColor = vec4(vec3(0.95, 0.96, 1.0), soft * vTwinkle * 0.72);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export interface StarfieldOptions {
  count?: number;
  minRadius?: number;
  radiusSpread?: number;
  minSize?: number;
  sizeSpread?: number;
  seed?: number;
}

/**
 * Creates and adds the subtle twinkling starfield backdrop shared by all 5 scenes.
 */
export function addStarfieldToScene(
  scene: THREE.Scene,
  pixelRatio: number,
  disposables: Array<{ dispose: () => void }>,
  options: StarfieldOptions = {},
): THREE.ShaderMaterial {
  const starCount = options.count ?? 150;
  const minRadius = options.minRadius ?? 24;
  const radiusSpread = options.radiusSpread ?? 34;
  const minSize = options.minSize ?? 2.2;
  const sizeSpread = options.sizeSpread ?? 2.6;
  const rng = createSeededRng(options.seed ?? 42077);

  const positions = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const phases = new Float32Array(starCount);
  const speeds = new Float32Array(starCount);

  for (let i = 0; i < starCount; i++) {
    const u = rng();
    const v = rng();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const radius = minRadius + rng() * radiusSpread;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    sizes[i] = minSize + rng() * sizeSpread;
    phases[i] = rng() * Math.PI * 2;
    speeds[i] = 0.6 + rng() * 1.6;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

  const material = createStarfieldMaterial();
  material.uniforms.uPixelRatio.value = pixelRatio;

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  disposables.push(geometry, material);

  return material;
}
