import * as THREE from 'three';

export interface LotusPetalShaderOptions {
  openPitchRad: number;
  closedPitchRad: number;
  delay: number;
  tierNorm: number;
}

/**
 * Translucent bioluminescent 3D lotus petal shader:
 * Smoothly unfurls from a tight chalice bud to open lotus posture with silky
 * pearl-cyan throat, orchid-rose body, and luminous Fresnel edges.
 */
export function createLotusPetalMaterial(opts: LotusPetalShaderOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLotusOpen: { value: 0.0 },
      uHeartGlow: { value: 0.0 },
      uTime: { value: 0.0 },
      uSwayStrength: { value: 0.0 },
      uDisperse: { value: 0.0 },
      uOpenPitch: { value: opts.openPitchRad },
      uClosedPitch: { value: opts.closedPitchRad },
      uDelay: { value: opts.delay },
      uTierNorm: { value: opts.tierNorm },
    },
    vertexShader: /* glsl */ `
      uniform float uLotusOpen;
      uniform float uTime;
      uniform float uSwayStrength;
      uniform float uDisperse;
      uniform float uOpenPitch;
      uniform float uClosedPitch;
      uniform float uDelay;
      uniform float uTierNorm;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vOpen;

      vec3 deformLotusPetal(vec3 p, float v, float openAmt) {
        float pitch = mix(uClosedPitch, uOpenPitch, openAmt);
        float cP = cos(pitch);
        float sP = sin(pitch);

        float scaleAmt = 0.001 + smoothstep(0.0, 0.25, openAmt) * (0.62 + 0.38 * openAmt);
        vec3 q = p * scaleAmt;

        // Subtle outward unfurl curl as petal opens
        q.z += pow(v, 2.0) * 0.11 * openAmt * scaleAmt;

        // Rotate outward from vertical axis (+Y -> +Z)
        float ry = q.y * cP - q.z * sP;
        float rz = q.y * sP + q.z * cP;
        q.y = ry;
        q.z = rz;

        // Calm breathing float on water
        q.z += sin(uTime * 1.1 + uTierNorm * 4.2 + v * 2.0) * 0.024 * v * uSwayStrength;

        // Smooth lift & outward disperse on theme switch
        float disp = uDisperse * uDisperse;
        q += vec3(0.0, 0.75 * v + 0.35, 1.15) * disp;
        return q;
      }

      void main() {
        vUv = uv;
        float localOpen = clamp((uLotusOpen - uDelay) / max(0.15, 1.0 - uDelay), 0.0, 1.0);
        float easedOpen = localOpen * localOpen * (3.0 - 2.0 * localOpen);
        vOpen = easedOpen;

        vec3 pos = deformLotusPetal(position, uv.y, easedOpen);

        float eps = 0.015;
        vec3 posU = deformLotusPetal(position + vec3(eps, 0.0, 0.0), uv.y, easedOpen);
        vec3 posV = deformLotusPetal(position + vec3(0.0, eps, 0.0), min(1.0, uv.y + eps), easedOpen);
        vec3 nLocal = normalize(cross(posU - pos, posV - pos));
        if (length(nLocal) < 0.01) nLocal = normalize(normal);

        vNormalView = normalize(normalMatrix * nLocal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uHeartGlow;
      uniform float uTierNorm;
      uniform float uDisperse;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vOpen;

      void main() {
        if (vOpen < 0.01) discard;

        vec3 N = normalize(vNormalView);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(vec3(0.25, 0.82, 0.52));

        float wrap = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.0);

        float v = vUv.y;
        float centerX = abs(vUv.x - 0.5) * 2.0;

        // Calibrated Linear RGB sacred lotus palette: jade-aqua throat -> velvety orchid -> rose-blush tip
        vec3 throatAqua = mix(vec3(0.025, 0.42, 0.32), vec3(0.72, 0.36, 0.04), uHeartGlow * 0.55);
        vec3 orchidBody = mix(vec3(0.46, 0.09, 0.36), vec3(0.24, 0.04, 0.24), uTierNorm * 0.58);
        vec3 blushTip = vec3(0.88, 0.16, 0.46);
        vec3 rimMint = mix(vec3(0.08, 0.66, 0.48), vec3(0.92, 0.34, 0.62), smoothstep(0.35, 0.95, v));

        vec3 baseCol = mix(throatAqua, orchidBody, smoothstep(0.06, 0.46, v));
        baseCol = mix(baseCol, blushTip, smoothstep(0.52, 0.98, v) * 0.88);

        // Delicate longitudinal translucent veins & luminous midrib
        float veins = pow(0.5 + 0.5 * sin((vUv.x - 0.5) * 34.0), 6.0) * 0.11 * sin(v * 3.14159);
        float midrib = exp(-pow(centerX * 14.0, 2.0)) * 0.18 * sin(v * 3.14159);

        // Warm core bounce illuminating inner base of petals
        float innerBounce = (1.0 - smoothstep(0.0, 0.52, v)) * uHeartGlow * (1.0 - uTierNorm * 0.42);

        vec3 col = baseCol * (0.34 + 0.54 * wrap);
        col += rimMint * (fresnel * 0.44 + veins + midrib);
        col += vec3(0.95, 0.48, 0.06) * innerBounce * 0.36;

        float alpha = 0.96 * smoothstep(0.01, 0.16, vOpen) * (1.0 - uDisperse);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
  });
}

/**
 * Glowing concentric water ripple disc beneath the lotus.
 */
export function createPondRippleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRippleProgress: { value: 0.0 },
      uHeartGlow: { value: 0.0 },
      uTime: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRippleProgress;
      uniform float uHeartGlow;
      uniform float uTime;
      uniform float uDisperse;

      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Expand active ripple radius smoothly during t=0..2.2s
        float edgeMask = 1.0 - smoothstep(max(0.02, uRippleProgress - 0.15), max(0.06, uRippleProgress), r);
        float outerFade = pow(1.0 - r, 1.65);

        // Delicate concentric moonlit water rings
        float wave1 = sin(r * 34.0 - uTime * 2.1);
        float wave2 = sin(r * 21.0 - uTime * 1.45 + 1.2);
        float rings = pow(max(0.0, wave1), 7.0) * 0.65 + pow(max(0.0, wave2), 9.0) * 0.35;

        // Soft lotus reflection pool near center (calibrated Linear RGB emerald & amber)
        float centerPool = exp(-r * r * 10.5) * (0.24 + 0.28 * uHeartGlow);

        vec3 aquaRipple = vec3(0.03, 0.46, 0.36);
        vec3 warmReflect = vec3(0.74, 0.28, 0.06);
        vec3 col = mix(aquaRipple, warmReflect, centerPool * 0.65);

        float alpha = (rings * 0.34 * outerFade * edgeMask + centerPool * 0.32) * uRippleProgress * (1.0 - uDisperse);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Bioluminescent FireFlyMaterial GLSL shader (420 softly pulsing rising fireflies).
 */
export function createFireflySwarmMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uPixelRatio: { value: 1.0 },
      uFireflyRise: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aParams; // x=phase, y=speed, z=size, w=colorMix

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uFireflyRise;
      uniform float uDisperse;

      varying float vPulse;
      varying float vColorMix;
      varying float vAlpha;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float size = aParams.z;
        vColorMix = aParams.w;

        // Staggered emergence rising smoothly from the lotus pond
        float localRise = clamp((uFireflyRise - phase * 0.45) / max(0.25, 1.0 - phase * 0.45), 0.0, 1.0);
        float easedRise = 1.0 - pow(1.0 - localRise, 2.6);

        float cycle = fract(phase + uTime * speed * 0.045);
        vec3 pos = position;
        pos.y = mix(0.05, position.y + (cycle - 0.35) * 1.15, easedRise);

        // Organic firefly wandering figure-eight sway
        float ang = uTime * (0.45 + speed * 0.35) + phase * 6.2831;
        pos.x += sin(ang) * 0.28 + cos(ang * 0.6) * 0.14;
        pos.z += cos(ang * 0.85) * 0.28 - sin(ang * 0.5) * 0.14;

        // Gentle upward scatter on theme switch
        float disp = uDisperse * uDisperse;
        pos += vec3(sin(phase * 25.0) * 1.4, 2.6 + phase * 1.5, cos(phase * 19.0) * 1.4) * disp;

        // Authentic firefly asynchronous bioluminescent heartbeat pulse
        float rawPulse = 0.5 + 0.5 * sin(uTime * (1.8 + speed * 1.6) + phase * 42.0);
        vPulse = 0.32 + 0.68 * pow(rawPulse, 2.2);

        float lifeFade = sin(cycle * 3.14159265);
        vAlpha = easedRise * (0.28 + 0.72 * lifeFade) * vPulse * (1.0 - uDisperse);

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        float atten = 9.5 / max(1.8, -mvPos.z);
        gl_PointSize = clamp(size * atten * uPixelRatio * (0.65 + 0.40 * vPulse), 2.0, 22.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vPulse;
      varying float vColorMix;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.01) discard;
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;

        float core = exp(-d * d * 13.0) * 0.80;
        float halo = pow(max(0.0, 1.0 - d), 3.0) * 0.34;

        // Saturated Linear RGB amber & emerald-mint bioluminescence
        vec3 warmAmber = vec3(0.95, 0.46, 0.04);
        vec3 mintGlow = vec3(0.05, 0.78, 0.42);
        vec3 baseCol = mix(warmAmber, mintGlow, vColorMix);
        vec3 col = mix(baseCol, vec3(1.0, 0.90, 0.68), core * 0.42);

        gl_FragColor = vec4(col, (core + halo) * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Glowing golden lotus heart receptacle shader.
 */
export function createLotusHeartMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uHeartGlow: { value: 0.0 },
      uTime: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uHeartGlow;
      uniform float uDisperse;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        float s = 0.001 + smoothstep(0.0, 0.45, uHeartGlow);
        vec3 pos = position * s;
        pos.y += uDisperse * uDisperse * 0.9;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uHeartGlow;
      uniform float uTime;
      uniform float uDisperse;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        if (uHeartGlow < 0.01) discard;
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.6);
        float breath = 0.92 + 0.08 * sin(uTime * 2.2);

        vec3 amberCore = vec3(0.84, 0.34, 0.02);
        vec3 creamRim = vec3(1.0, 0.72, 0.18);
        vec3 col = mix(amberCore, creamRim, 0.30 + fresnel * 0.65) * (0.55 + 0.38 * uHeartGlow) * breath;

        float alpha = smoothstep(0.01, 0.25, uHeartGlow) * (1.0 - uDisperse);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}
