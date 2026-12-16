import * as THREE from 'three';

/**
 * Custom GLSL shader for 18,000 swirling spiral galaxy stars.
 * Animates singularity ignition -> spiral uncoil -> steady differential galactic rotation.
 */
export function createGalaxyStarsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uPixelRatio: { value: 1.0 },
      uCoreIgnite: { value: 0.0 },
      uArmExpansion: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec4 aMeta; // x=rNorm, y=size, z=phase, w=armNorm

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uCoreIgnite;
      uniform float uArmExpansion;
      uniform float uDisperse;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float rNorm = aMeta.x;
        float baseSize = aMeta.y;
        float phase = aMeta.z;

        // Smooth radial birth wave: core stars appear first, outer spiral arms uncoil smoothly
        float spawnStart = rNorm * 0.62;
        float localExpand = clamp((uArmExpansion - spawnStart * 0.75) / max(0.22, 1.0 - spawnStart * 0.75), 0.0, 1.0);
        float easedExpand = 1.0 - pow(1.0 - localExpand, 3.0);

        // Core stars ignite immediately with uCoreIgnite
        float presence = max(uCoreIgnite * (1.0 - smoothstep(0.0, 0.22, rNorm)), easedExpand);

        // Scale radial distance smoothly from compact luminous core -> full spiral disk
        float radialScale = mix(0.08, 1.0, easedExpand);
        vec3 pos = vec3(position.x * radialScale, position.y * (0.25 + 0.75 * easedExpand), position.z * radialScale);

        // Differential orbital angular velocity (inner stars rotate slightly faster than outer rim)
        float rotSpeed = mix(0.24, 0.065, pow(rNorm, 0.65));
        float theta = uTime * rotSpeed + (1.0 - easedExpand) * (1.35 * (1.0 - rNorm * 0.5));
        float c = cos(theta);
        float s = sin(theta);
        pos.xz = mat2(c, -s, s, c) * pos.xz;

        // Subtle vertical cosmic breathing wave
        pos.y += sin(uTime * 0.65 + rNorm * 5.0 + phase) * 0.035 * easedExpand;

        // Radial drift outward on theme switch
        float disp = uDisperse * uDisperse;
        pos += normalize(pos + vec3(0.001, 0.15, 0.001)) * disp * (3.2 + rNorm * 2.5);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float twinkle = 0.72 + 0.28 * sin(uTime * 2.4 + phase * 3.0);

        // Damp dense inner-core additive overlap so 16-bit HDR GPU buffer never washes out to white
        float densityDamp = mix(0.20, 0.85, smoothstep(0.02, 0.44, rNorm));

        vColor = aColor;
        vAlpha = presence * twinkle * densityDamp * (1.0 - uDisperse);

        float atten = 18.0 / max(2.0, -mvPosition.z);
        gl_PointSize = clamp(baseSize * atten * uPixelRatio * (0.55 + 0.45 * presence), 1.2, 16.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.008) discard;
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;

        // Crisp jewel-like star core + delicate colored halo
        float core = exp(-d * d * 12.0) * 0.72;
        float halo = pow(max(0.0, 1.0 - d), 3.2) * 0.24;
        float intensity = core + halo;

        vec3 col = mix(vColor, vec3(1.0, 0.88, 0.74), core * 0.26);
        gl_FragColor = vec4(col, intensity * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Translucent volumetric nebula dust clouds woven into the 5 spiral arms.
 */
export function createGalaxyNebulaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uPixelRatio: { value: 1.0 },
      uNebulaBloom: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec4 aMeta; // x=rNorm, y=size, z=phase, w=opacityWeight

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uNebulaBloom;
      uniform float uDisperse;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float rNorm = aMeta.x;
        float rotSpeed = mix(0.24, 0.065, pow(rNorm, 0.65));
        float theta = uTime * rotSpeed;
        float c = cos(theta);
        float s = sin(theta);

        vec3 pos = position;
        pos.xz = mat2(c, -s, s, c) * pos.xz;

        float disp = uDisperse * uDisperse;
        pos += normalize(pos + vec3(0.001, 0.08, 0.001)) * disp * 3.8;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vColor = aColor;
        vAlpha = aMeta.w * uNebulaBloom * (1.0 - uDisperse);

        float atten = 15.0 / max(2.4, -mvPos.z);
        gl_PointSize = clamp(aMeta.y * atten * uPixelRatio, 4.0, 62.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.004) discard;
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;

        float cloud = pow(1.0 - d, 2.4);
        gl_FragColor = vec4(vColor, cloud * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Warm golden galactic bulge billboard core.
 */
export function createGalaxyCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreIgnite: { value: 0.0 },
      uTime: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        // Billboard cleanly toward camera
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mvCenter.xy += position.xy;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCoreIgnite;
      uniform float uTime;
      uniform float uDisperse;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float heart = exp(-r * r * 20.0);
        float glow = exp(-r * 4.4) * 0.24;
        float pulse = 0.94 + 0.06 * sin(uTime * 1.4);

        vec3 col = mix(vec3(0.88, 0.16, 0.44), vec3(0.98, 0.68, 0.24), clamp(heart * 1.3 + 0.18, 0.0, 1.0));
        float alpha = clamp(heart * 0.52 + glow, 0.0, 0.72) * uCoreIgnite * pulse * (1.0 - uDisperse);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
