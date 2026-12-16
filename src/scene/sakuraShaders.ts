import * as THREE from 'three';

/**
 * Sculpted dark-plum cherry bark shader that grows cleanly from base (uv.y=0) to twig tip (uv.y=1)
 * with soft silver-rose moonlight Fresnel rim lighting.
 */
export function createSakuraBarkMaterial(growthDelay: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBranchProgress: { value: 0.0 },
      uDelay: { value: growthDelay },
      uTime: { value: 0.0 },
      uSwayStrength: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwayStrength;
      uniform float uDisperse;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vec3 pos = position;

        float tipWeight = pow(uv.y, 1.5);
        pos.y += sin(uTime * 0.85 + pos.x * 1.1) * 0.032 * tipWeight * uSwayStrength;
        pos.z += cos(uTime * 0.68 + pos.y * 1.3) * 0.025 * tipWeight * uSwayStrength;

        pos.y -= uDisperse * uDisperse * 0.65;

        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBranchProgress;
      uniform float uDelay;
      uniform float uDisperse;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        float localP = clamp((uBranchProgress - uDelay) / max(0.08, 1.0 - uDelay), 0.0, 1.0);
        if (vUv.y > localP || localP < 0.005) discard;

        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        vec3 moonDir = normalize(vec3(-0.35, 0.72, 0.58));

        float wrap = clamp((dot(N, moonDir) + 0.45) / 1.45, 0.0, 1.0);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.1);

        // Subtle longitudinal bark grain
        float grain = 0.5 + 0.5 * sin(vUv.x * 26.0 + sin(vUv.y * 18.0) * 1.6);

        vec3 darkBark = vec3(0.015, 0.008, 0.022);
        vec3 warmBark = vec3(0.085, 0.032, 0.068);
        vec3 moonRim = vec3(0.54, 0.20, 0.36);

        vec3 col = mix(darkBark, warmBark, 0.28 + 0.55 * wrap + 0.15 * grain);
        col += moonRim * fresnel * 0.36;

        // Luminous growing tip highlight while branch extends
        float tipDist = max(0.0, localP - vUv.y);
        float tipGlow = (1.0 - smoothstep(0.0, 0.08, tipDist)) * (1.0 - smoothstep(0.94, 1.0, localP));
        col += vec3(0.85, 0.28, 0.52) * tipGlow * 0.45;

        float alpha = (1.0 - uDisperse);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

/**
 * Luminous pearl full-moon halo positioned behind the cherry bough for dramatic silhouette contrast.
 */
export function createSakuraMoonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMoonReveal: { value: 0.0 },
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
      uniform float uMoonReveal;
      uniform float uTime;
      uniform float uDisperse;

      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Crisp pearlescent moon disc + subtle rose-lavender corona (calibrated Linear RGB)
        float disc = 1.0 - smoothstep(0.36, 0.395, r);
        float innerHalo = exp(-pow(max(0.0, r - 0.35) * 3.6, 1.8)) * 0.24;
        float outerMist = exp(-r * 2.9) * 0.085;

        // Delicate lunar mare shading inside the disc
        float m1 = noise(p * 4.2 + vec2(1.3, 0.7));
        float m2 = noise(p * 8.5 - vec2(0.4, 2.1));
        float mare = (m1 * 0.65 + m2 * 0.35);

        vec3 pearl = vec3(0.66, 0.58, 0.66);
        vec3 mareShade = vec3(0.36, 0.29, 0.40);
        vec3 blushMist = vec3(0.42, 0.10, 0.26);
        vec3 discCol = mix(mareShade, pearl, 0.46 + 0.54 * mare);

        float pulse = 0.96 + 0.04 * sin(uTime * 0.7);
        vec3 col = mix(blushMist, discCol, disc);
        float alpha = clamp(disc * 0.94 + innerHalo + outerMist, 0.0, 1.0) * uMoonReveal * pulse * (1.0 - uDisperse);
        if (alpha < 0.008) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
}

/**
 * Instanced 5-petal 3D sakura blossom shader (120 clusters rendered in ONE draw call).
 */
export function createSakuraBlossomMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBlossomOpen: { value: 0.0 },
      uTime: { value: 0.0 },
      uSwayStrength: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aAnchor;
      attribute vec4 aQuat;
      attribute vec4 aMeta; // x=delay, y=scale, z=variant, w=seed

      uniform float uBlossomOpen;
      uniform float uTime;
      uniform float uSwayStrength;
      uniform float uDisperse;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vVariant;
      varying float vOpen;

      vec3 rotateQuat(vec3 v, vec4 q) {
        vec3 t = 2.0 * cross(q.xyz, v);
        return v + q.w * t + cross(q.xyz, t);
      }

      void main() {
        vUv = uv;
        vVariant = aMeta.z;

        float delay = aMeta.x;
        float openT = clamp((uBlossomOpen - delay) / max(0.12, 1.0 - delay), 0.0, 1.0);
        // Elastic botanical bloom pop
        float eased = 1.0 - pow(1.0 - openT, 3.0);
        vOpen = eased;

        float scale = aMeta.y * max(0.0001, eased);
        vec3 localPos = position * scale;
        // Closed bud pulls petals slightly forward into a tight cup
        localPos.z += (1.0 - eased) * uv.y * 0.14 * scale;

        vec3 worldPos = aAnchor + rotateQuat(localPos, aQuat);

        // Gentle spring breeze flutter
        float seed = aMeta.w * 6.2831;
        worldPos.x += sin(uTime * 1.2 + seed) * 0.028 * uSwayStrength;
        worldPos.y += cos(uTime * 0.95 + seed * 1.3) * 0.022 * uSwayStrength;

        // Disperse gently on wind during theme switch
        float disp = uDisperse * uDisperse;
        worldPos += vec3(1.8 + sin(seed) * 0.8, 0.55 + cos(seed) * 0.6, 0.9) * disp * 1.4;

        vec3 nWorld = rotateQuat(normal, aQuat);
        vNormalView = normalize(normalMatrix * nWorld);
        vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uDisperse;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vVariant;
      varying float vOpen;

      void main() {
        if (vOpen < 0.02) discard;

        vec3 N = normalize(vNormalView);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(vec3(-0.3, 0.72, 0.62));

        float wrap = clamp((dot(N, L) + 0.62) / 1.62, 0.0, 1.0);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.9);

        float v = vUv.y;
        float edgeDist = abs(vUv.x - 0.5) * 2.0;

        // Calibrated Linear RGB sakura palette (rich crimson heart -> lush cherry pink -> pastel blush tip)
        vec3 stamenGold = vec3(0.95, 0.54, 0.06);
        vec3 deepCenter = vec3(0.46, 0.025, 0.14);
        vec3 sakuraPink = mix(vec3(0.76, 0.12, 0.38), vec3(0.88, 0.24, 0.50), vVariant);
        vec3 blushTip = vec3(0.94, 0.48, 0.66);

        vec3 baseCol = mix(deepCenter, sakuraPink, smoothstep(0.08, 0.48, v));
        baseCol = mix(baseCol, blushTip, smoothstep(0.58, 0.98, v) * 0.82);

        // Subtle petal crease shadow along centerline for crisp 5-petal definition
        float crease = exp(-pow(edgeDist * 8.0, 2.0)) * 0.14 * smoothstep(0.18, 0.7, v);
        baseCol *= (1.0 - crease);

        // Warm golden pollen center right at v < 0.17
        float coreMask = 1.0 - smoothstep(0.05, 0.18, v);
        baseCol = mix(baseCol, stamenGold, coreMask * 0.88);

        vec3 col = baseCol * (0.36 + 0.54 * wrap);
        col += vec3(0.86, 0.34, 0.58) * fresnel * 0.26;

        float alpha = 0.97 * smoothstep(0.02, 0.18, vOpen) * (1.0 - uDisperse);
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
 * Instanced wind-drifting 3D sakura petals (900 tumbling petals in ONE draw call).
 */
export function createSakuraDriftMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uDriftStrength: { value: 0.0 },
      uWindBias: { value: new THREE.Vector2(0, 0) },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOrigin;
      attribute vec4 aParams; // x=phase, y=speed, z=scale, w=tint

      uniform float uTime;
      uniform float uDriftStrength;
      uniform vec2 uWindBias;
      uniform float uDisperse;

      varying vec2 vUv;
      varying float vTint;
      varying float vAlpha;

      mat3 rotEuler(vec3 a) {
        vec3 c = cos(a);
        vec3 s = sin(a);
        return mat3(
          c.y * c.z, -c.y * s.z, s.y,
          c.x * s.z + s.x * s.y * c.z, c.x * c.z - s.x * s.y * s.z, -s.x * c.y,
          s.x * s.z - c.x * s.y * c.z, s.x * c.z + c.x * s.y * s.z, c.x * c.y
        );
      }

      void main() {
        vUv = uv;
        vTint = aParams.w;

        float phase = aParams.x;
        float speed = aParams.y;
        float scale = aParams.z;

        float cycle = fract(phase + uTime * speed * 0.072);
        vec3 center = aOrigin;

        // Graceful diagonal breeze cascade with harmonic leaf-flutter
        center.x += (cycle - 0.35) * (3.6 + uWindBias.x * 2.2) + sin(uTime * 1.4 + phase * 18.0) * 0.32;
        center.y -= cycle * 3.8 + sin(uTime * 2.1 + phase * 24.0) * 0.14 - uWindBias.y * 0.65;
        center.z += cos(uTime * 1.1 + phase * 14.0) * 0.42;

        // Disperse gracefully on theme switch
        float disp = uDisperse * uDisperse;
        center += vec3(2.8, 0.8, 1.2) * disp;

        // Soft 3D flutter spin
        vec3 spin = vec3(
          uTime * (1.2 + speed * 0.7) + phase * 12.0,
          uTime * (0.9 + speed * 0.5) + phase * 9.0,
          uTime * (1.4 + speed * 0.6) + phase * 15.0
        );
        vec3 localPos = rotEuler(spin) * (position * scale);

        float lifeFade = sin(cycle * 3.14159265);
        float captionBandSoften = mix(0.24, 1.0, smoothstep(-2.4, -1.2, center.y));
        vAlpha = uDriftStrength * lifeFade * captionBandSoften * (1.0 - uDisperse);

        gl_Position = projectionMatrix * modelViewMatrix * vec4(center + localPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vTint;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.015) discard;

        vec3 palePetal = vec3(0.88, 0.36, 0.58);
        vec3 blushPetal = vec3(0.64, 0.08, 0.30);
        vec3 col = mix(blushPetal, palePetal, 0.30 + 0.52 * vUv.y + 0.18 * vTint);

        // Soft warm rim highlight
        float edge = abs(vUv.x - 0.5) * 2.0;
        col += vec3(0.85, 0.36, 0.58) * smoothstep(0.68, 1.0, edge) * 0.16;

        gl_FragColor = vec4(col, vAlpha * 0.84);
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
}
