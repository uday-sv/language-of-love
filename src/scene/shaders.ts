import * as THREE from 'three';

/**
 * Custom ShaderMaterial for the single 22,186-sprite InstancedMesh rose.
 * Uses NormalBlending with calibrated velvety rose-pink / mint tones so
 * overlapping petal layers build lush floral depth without blowing out to white
 * on GPU bloom passes.
 */
export function createRoseShaderMaterial(atlasTexture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTexture },
      uBud: { value: 0 },
      uBudGlow: { value: 0 },
      uStem: { value: 0 },
      uBloom: { value: 0 },
      uInterior: { value: 0 },
      uMeshDelicacy: { value: 0 },
      uSwayTime: { value: 0 },
      uTouchDir: { value: new THREE.Vector2(0, 0) },
      uTouchEnergy: { value: 0 },
      uDisperse: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uBud;
      uniform float uBudGlow;
      uniform float uStem;
      uniform float uBloom;
      uniform float uInterior;
      uniform float uMeshDelicacy;
      uniform float uSwayTime;
      uniform vec2 uTouchDir;
      uniform float uTouchEnergy;
      uniform float uDisperse;

      attribute vec3 aStartPos;
      attribute vec3 aBudPos;
      attribute vec3 aBloomPos;
      attribute vec4 aBudQuat;
      attribute vec4 aBloomQuat;
      attribute vec4 aUvRect;  // x=u0, y=v0, z=uW, w=vH
      attribute vec4 aMeta;    // x=layerType (0..4), y=layerNorm/growthT, z=edgeHighlight, w=uAlong
      attribute vec4 aParams;  // x=delay, y=seed, z=baseScale, w=aspect

      varying vec2 vAtlasUv;
      varying vec3 vColor;
      varying float vAlpha;

      float smoother(float e0, float e1, float x) {
        float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
        return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
      }

      vec3 rotateByQuat(vec3 v, vec4 q) {
        vec3 t = 2.0 * cross(q.xyz, v);
        return v + q.w * t + cross(q.xyz, t);
      }

      vec4 blendQuat(vec4 qA, vec4 qB, float t) {
        vec4 b = dot(qA, qB) < 0.0 ? -qB : qB;
        return normalize(mix(qA, b, t));
      }

      void main() {
        float layerType = aMeta.x;
        float layerNorm = aMeta.y;
        float edgeGlow = aMeta.z;
        float uAlong = aMeta.w;

        float delay = aParams.x;
        float seed = aParams.y;
        float baseScale = aParams.z;
        float textAspect = aParams.w;

        bool isPetal = layerType < 0.5;
        bool isStem = layerType > 0.5 && layerType < 1.5;
        bool isLeaf = layerType > 1.5 && layerType < 2.5;
        bool isSepal = layerType > 2.5 && layerType < 3.5;
        bool isHeart = layerType > 3.5;

        vec3 worldCenter = aBudPos;
        vec3 rightVec = vec3(1.0, 0.0, 0.0);
        vec3 upVec = vec3(0.0, 1.0, 0.0);
        float stretchX = 1.0;
        float scaleMul = 1.0;
        float visibility = 1.0;

        if (isPetal || isHeart) {
          // 1) Smooth horizontal streaming from left & right edges (0 - 3.4s)
          float dStart = delay * 0.60;
          float arrive = clamp((uBud * 1.18 - dStart) / 0.44, 0.0, 1.0);
          float easedArrive = 1.0 - pow(1.0 - arrive, 3.4);
          float speed = 3.4 * pow(1.0 - arrive, 2.4) * step(0.002, arrive) * step(arrive, 0.998);

          // 2) Outer petals open first (layerNorm=1), inner petals later (layerNorm=0)
          float openDelay = isHeart ? 0.24 : (1.0 - layerNorm) * 0.42;
          float openT = smoother(openDelay, openDelay + 0.58, uBloom);

          // Curved opening trajectory so petals peel outward with sculptural volume
          vec3 flowerPos = mix(aBudPos, aBloomPos, openT);
          float archLift = sin(openT * 3.14159265) * 0.16 * uAlong * (0.35 + layerNorm * 0.65);
          vec2 radDir = normalize(flowerPos.xz + vec2(0.0001));
          flowerPos.xz += radDir * archLift;
          flowerPos.y += archLift * 0.35;

          worldCenter = mix(aStartPos, flowerPos, easedArrive);

          // Smooth quaternion interpolation for surface tangent basis
          vec4 qSurf = blendQuat(aBudQuat, aBloomQuat, openT);
          vec3 targetRight = rotateByQuat(vec3(1.0, 0.0, 0.0), qSurf);
          vec3 targetUp = rotateByQuat(vec3(0.0, 1.0, 0.0), qSurf);

          // During fast horizontal streaming, orient quads horizontally & stretch along X
          float streakFactor = clamp(speed * 0.48, 0.0, 1.0);
          rightVec = normalize(mix(targetRight, vec3(1.0, 0.0, 0.0), streakFactor * 0.88));
          upVec = normalize(mix(targetUp, vec3(0.0, 1.0, 0.0), streakFactor * 0.88));
          stretchX = 1.0 + speed * 5.2;

          visibility = smoothstep(0.0, 0.16, arrive);
          scaleMul = mix(0.86, 1.08, openT);
        } else {
          // Stem, Leaves, and Sepals grow upward smoothly during 1-5s
          float growStart = layerNorm * 0.76;
          float grow = smoother(growStart, growStart + 0.24, uStem * 1.06);

          vec3 targetPos = aBudPos;
          vec4 qTarget = aBudQuat;

          if (isSepal) {
            float sepalOpen = smoother(0.0, 0.64, uBloom);
            targetPos = mix(aBudPos, aBloomPos, sepalOpen);
            qTarget = blendQuat(aBudQuat, aBloomQuat, sepalOpen);
          }

          worldCenter = mix(aStartPos, targetPos, grow);
          rightVec = rotateByQuat(vec3(1.0, 0.0, 0.0), qTarget);
          upVec = rotateByQuat(vec3(0.0, 1.0, 0.0), qTarget);
          scaleMul = 0.28 + 0.72 * grow;
          visibility = smoothstep(0.0, 0.24, grow);
        }

        // Silky organic sway + reactive touch breeze after 25s
        float heightFactor = clamp((worldCenter.y + 4.3) / 7.5, 0.0, 1.0);
        float swayPhase = uSwayTime * 0.78 + seed * 6.2831 + worldCenter.y * 0.5;
        float flutterPhase = uSwayTime * 1.45 + seed * 12.566 + worldCenter.x * 1.25;
        worldCenter.x += sin(swayPhase) * 0.045 * heightFactor + sin(flutterPhase) * 0.008 * edgeGlow;
        worldCenter.z += cos(swayPhase * 0.78 + 1.1) * 0.04 * heightFactor;
        worldCenter.y += sin(flutterPhase * 0.65) * 0.007 * heightFactor;

        // Smooth touch-responsive sway & shimmer wave
        float touchWave = sin(uSwayTime * 3.2 - worldCenter.y * 1.4 + seed * 6.28) * 0.5 + 0.5;
        worldCenter.x += uTouchDir.x * 0.16 * heightFactor * uTouchEnergy;
        worldCenter.z += uTouchDir.y * 0.14 * heightFactor * uTouchEnergy;
        worldCenter.y += touchWave * 0.04 * uTouchEnergy * heightFactor;

        // Transition-only outward drift (reverse of horizontal streaming-in; strictly inactive when uDisperse == 0)
        if (uDisperse > 0.0001) {
          float dispD = clamp((uDisperse * 1.25 - delay * 0.32) / 0.72, 0.0, 1.0);
          float dispEase = dispD * dispD * (3.0 - 2.0 * dispD);
          vec3 driftTarget = vec3(
            aStartPos.x * 1.12,
            worldCenter.y + (seed - 0.5) * 1.4,
            worldCenter.z + (fract(seed * 9.7) - 0.5) * 1.8
          );
          worldCenter = mix(worldCenter, driftTarget, dispEase);
          rightVec = normalize(mix(rightVec, vec3(1.0, 0.0, 0.0), dispEase * 0.85));
          upVec = normalize(mix(upVec, vec3(0.0, 1.0, 0.0), dispEase * 0.85));
          stretchX *= 1.0 + dispEase * 3.6;
          visibility *= 1.0 - smoothstep(0.18, 0.96, dispEase);
        }

        float quadH = baseScale * scaleMul;
        float quadW = quadH * textAspect * stretchX;

        vec3 vertexWorld = worldCenter
          + rightVec * (position.x * quadW)
          + upVec * (position.y * quadH);

        gl_Position = projectionMatrix * modelViewMatrix * vec4(vertexWorld, 1.0);

        vAtlasUv = aUvRect.xy + uv * aUvRect.zw;

        // =====================================================================
        // Calibrated Velvety Rose & Mint Palette (never washes out to white!)
        // =====================================================================
        vec3 color;
        float alpha = visibility;

        if (isPetal) {
          // Deep velvet crimson base -> rose pink mid -> soft pastel blush rim
          vec3 crimsonCore = vec3(0.42, 0.07, 0.22);   // deep rose shadow near inner base
          vec3 roseMid = vec3(0.84, 0.24, 0.51);       // #d63d82 rich rose
          vec3 hotPink = vec3(0.98, 0.42, 0.67);       // #fa6bab vibrant pink
          vec3 blushRim = vec3(1.0, 0.74, 0.86);       // #ffbddb soft pale pink highlight

          // Inner layers slightly deeper crimson for realistic floral depth; outer tips airier pink
          float depthShade = mix(0.35, 1.0, smoothstep(0.04, 0.78, uAlong));
          float layerShade = mix(0.76, 1.05, layerNorm);

          color = mix(crimsonCore, roseMid, depthShade);
          color = mix(color, hotPink, smoothstep(0.32, 0.86, uAlong) * layerShade);
          color = mix(color, blushRim, pow(edgeGlow, 1.4) * (0.55 + uMeshDelicacy * 0.30));

          // Subtle shimmer on touch & bud glow (kept well below white blowout!)
          float shimmer = 1.0 + uBudGlow * 0.12 + uTouchEnergy * touchWave * 0.16 + sin(uSwayTime * 1.6 + seed * 22.0) * 0.04;
          color *= shimmer;

          // Incoming streaks read slightly brighter blush while moving fast
          float streakBoost = clamp((stretchX - 1.0) * 0.14, 0.0, 0.42);
          color = mix(color, blushRim, streakBoost);

          // Restrained translucent text-mesh alpha (never sums to opaque white)
          float petalAlpha = mix(0.54, 0.86, edgeGlow * 0.55 + uAlong * 0.45);
          petalAlpha = mix(petalAlpha, mix(0.42, 0.78, edgeGlow), uMeshDelicacy);

          // 10-16s Close-up fly-through: rich dark crimson petal masses framing borders
          vec3 darkCrimson = mix(vec3(0.34, 0.05, 0.16), vec3(0.62, 0.13, 0.30), edgeGlow);
          color = mix(color, darkCrimson, uInterior * 0.88);
          petalAlpha *= mix(1.0, 0.78, uInterior);

          alpha *= petalAlpha;
        } else if (isHeart) {
          // Delicate glowing mint-green heart center
          vec3 coreMint = vec3(0.24, 0.88, 0.58);
          vec3 coreTip = vec3(0.58, 0.98, 0.78);
          color = mix(coreMint, coreTip, edgeGlow * 0.65);
          color *= 1.0 + uBloom * 0.22;
          alpha *= mix(0.55, 0.92, uBloom) * mix(1.0, 0.55, uInterior);
        } else {
          // Stem, Leaves & Sepals: crisp glowing mint green (#2fd18a to #4dffa6)
          vec3 mintDeep = vec3(0.14, 0.68, 0.44);
          vec3 mintBright = vec3(0.29, 0.96, 0.63);
          vec3 mintEdge = vec3(0.60, 1.0, 0.80);

          color = mix(mintDeep, mintBright, 0.35 + edgeGlow * 0.65);
          color = mix(color, mintEdge, pow(edgeGlow, 1.8) * 0.38);
          color *= 1.0 + uTouchEnergy * 0.12 + sin(uSwayTime * 1.4 + seed * 18.0) * 0.04;

          float greenAlpha = isLeaf
            ? mix(0.72, 0.96, edgeGlow)
            : (isSepal ? mix(0.68, 0.92, edgeGlow) : mix(0.68, 0.90, edgeGlow));

          greenAlpha *= mix(1.0, 0.22, uInterior);
          alpha *= greenAlpha;
        }

        vColor = color;
        vAlpha = alpha;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;

      varying vec2 vAtlasUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 texel = texture2D(uAtlas, vAtlasUv);
        float a = texel.a * vAlpha;
        if (a <= 0.015) discard;

        gl_FragColor = vec4(vColor * texel.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}

/**
 * Custom ShaderMaterial for ~150 faintly twinkling white star dots on #04030a.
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

/**
 * Custom ShaderMaterial for the ~40 larger foreground glowing words (pink & mint)
 * that float gently in front of the bud during 0–5 s, fading in and out.
 */
export function createFloatingBudWordsMaterial(atlasTexture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTexture },
      uTime: { value: 0 },
      uMasterAlpha: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMasterAlpha;

      attribute vec3 aBasePos;
      attribute vec3 aVel;
      attribute vec4 aUvRect;
      attribute vec4 aTiming; // x=fadeIn, y=fadeOut, z=scale, w=aspect
      attribute vec2 aStyle;  // x=isMint (0 or 1), y=seed

      varying vec2 vAtlasUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float fadeInT = aTiming.x;
        float fadeOutT = aTiming.y;
        float wordScale = aTiming.z;
        float aspect = aTiming.w;
        float isMint = aStyle.x;
        float seed = aStyle.y;

        float inA = smoothstep(fadeInT, fadeInT + 0.7, uTime);
        float outA = 1.0 - smoothstep(fadeOutT - 0.8, fadeOutT, uTime);
        float lifeAlpha = inA * outA * uMasterAlpha;

        vec3 center = aBasePos + aVel * uTime;
        center.x += sin(uTime * 0.65 + seed * 6.28) * 0.10;
        center.y += cos(uTime * 0.5 + seed * 9.42) * 0.08;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        vec3 worldPos = center
          + camRight * (position.x * wordScale * aspect)
          + camUp * (position.y * wordScale);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        vAtlasUv = aUvRect.xy + uv * aUvRect.zw;

        vec3 pinkColor = vec3(0.96, 0.54, 0.75);
        vec3 mintColor = vec3(0.36, 0.94, 0.66);
        vColor = mix(pinkColor, mintColor, isMint);
        vAlpha = lifeAlpha * 0.85;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec2 vAtlasUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 texel = texture2D(uAtlas, vAtlasUv);
        float a = texel.a * vAlpha;
        if (a <= 0.015) discard;
        gl_FragColor = vec4(vColor * texel.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.NormalBlending,
  });
}

/**
 * Custom ShaderMaterial for the oversized Cormorant Garamond italic serif words
 * in muted mint (#7fd6a4, ~72% opacity) drifting as clean, crisp tilted rows
 * inside the bloom during 10–16 s (matching the editorial reference look).
 */
export function createCloseupSerifMaterial(serifAtlas: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: serifAtlas },
      uTime: { value: 0 },
      uCloseupAlpha: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uCloseupAlpha;

      attribute vec3 aBasePos; // x=rowOffsetX, y=rowY, z=depthLayer
      attribute vec4 aUvRect;
      attribute vec4 aSpiral;  // x=tiltZ, y=rowIdx, z=scale, w=aspect
      attribute vec2 aDrift;   // x=driftSpeed, y=phaseOffset

      varying vec2 vAtlasUv;
      varying float vAlpha;

      void main() {
        float tiltZ = aSpiral.x;
        float scale = aSpiral.z;
        float aspect = aSpiral.w;
        float driftSpeed = aDrift.x;
        float phase = aDrift.y;

        // Place structured editorial rows cleanly in camera-aligned 3D space
        // so rows glide smoothly in a tilted spiral without overlapping into mush
        float localT = max(0.0, uTime - 10.0);
        float slideX = sin(localT * 0.35 + phase * 3.14159) * 0.35 + (localT - 3.0) * driftSpeed;
        float slideY = (localT - 2.6) * 0.14;

        float angle = tiltZ + sin(localT * 0.25) * 0.06;
        float ca = cos(angle);
        float sa = sin(angle);

        vec2 localPlane = vec2(aBasePos.x + slideX, aBasePos.y + slideY);
        vec2 rotatedPlane = vec2(
          localPlane.x * ca - localPlane.y * sa,
          localPlane.x * sa + localPlane.y * ca
        );

        vec2 quadOffset = vec2(position.x * scale * aspect, position.y * scale);
        vec2 rotatedQuad = vec2(
          quadOffset.x * ca - quadOffset.y * sa,
          quadOffset.x * sa + quadOffset.y * ca
        );

        // Position in view space right in front of the dark crimson interior petals
        vec3 viewPos = vec3(
          rotatedPlane.x + rotatedQuad.x,
          rotatedPlane.y + rotatedQuad.y,
          -aBasePos.z
        );

        gl_Position = projectionMatrix * vec4(viewPos, 1.0);
        vAtlasUv = aUvRect.xy + uv * aUvRect.zw;

        float shimmer = 0.85 + 0.15 * sin(localT * 0.9 + phase * 6.2831);
        vAlpha = uCloseupAlpha * shimmer * 0.74;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec2 vAtlasUv;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 texel = texture2D(uAtlas, vAtlasUv);
        float a = texel.a * vAlpha;
        if (a <= 0.015) discard;
        // Muted mint #7fd6a4 at ~72% opacity
        vec3 mutedMint = vec3(0.498, 0.839, 0.643);
        gl_FragColor = vec4(mutedMint * texel.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}
