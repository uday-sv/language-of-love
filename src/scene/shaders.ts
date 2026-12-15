import * as THREE from 'three';

/**
 * Custom ShaderMaterial for the single 22,186-sprite InstancedMesh rose.
 * Uses packed quaternion orientation attributes (aBudQuat, aBloomQuat) so total
 * vertex attributes stay strictly within WebGL's 16-attribute hardware limit (14 used).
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
    },
    vertexShader: /* glsl */ `
      uniform float uBud;
      uniform float uBudGlow;
      uniform float uStem;
      uniform float uBloom;
      uniform float uInterior;
      uniform float uMeshDelicacy;
      uniform float uSwayTime;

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
          // 1) Streaming arrival from left & right edges (0 - 3.4s)
          float dStart = delay * 0.62;
          float arrive = clamp((uBud * 1.18 - dStart) / 0.42, 0.0, 1.0);
          float easedArrive = 1.0 - pow(1.0 - arrive, 3.0);
          float speed = 3.0 * pow(1.0 - arrive, 2.0) * step(0.002, arrive) * step(arrive, 0.998);

          // 2) Outer petals open first (layerNorm=1), inner petals later (layerNorm=0)
          float openDelay = isHeart ? 0.25 : (1.0 - layerNorm) * 0.44;
          float openT = smoother(openDelay, openDelay + 0.56, uBloom);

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
          float streakFactor = clamp(speed * 0.52, 0.0, 1.0);
          rightVec = normalize(mix(targetRight, vec3(1.0, 0.0, 0.0), streakFactor * 0.88));
          upVec = normalize(mix(targetUp, vec3(0.0, 1.0, 0.0), streakFactor * 0.88));
          stretchX = 1.0 + speed * 5.8;

          // Fade in cleanly right as streak enters
          visibility = smoothstep(0.0, 0.14, arrive);
          scaleMul = mix(0.88, 1.12, openT);
        } else {
          // Stem, Leaves, and Sepals grow upward during 1-5s
          float growStart = layerNorm * 0.78;
          float grow = smoother(growStart, growStart + 0.22, uStem * 1.05);

          vec3 targetPos = aBudPos;
          vec4 qTarget = aBudQuat;

          if (isSepal) {
            float sepalOpen = smoother(0.0, 0.62, uBloom);
            targetPos = mix(aBudPos, aBloomPos, sepalOpen);
            qTarget = blendQuat(aBudQuat, aBloomQuat, sepalOpen);
          }

          worldCenter = mix(aStartPos, targetPos, grow);
          rightVec = rotateByQuat(vec3(1.0, 0.0, 0.0), qTarget);
          upVec = rotateByQuat(vec3(0.0, 1.0, 0.0), qTarget);
          scaleMul = 0.25 + 0.75 * grow;
          visibility = smoothstep(0.0, 0.22, grow);
        }

        // Gentle organic noise sway (persists gently after 25s)
        float heightFactor = clamp((worldCenter.y + 4.3) / 7.5, 0.0, 1.0);
        float swayPhase = uSwayTime * 0.85 + seed * 6.2831 + worldCenter.y * 0.55;
        float flutterPhase = uSwayTime * 1.65 + seed * 12.566 + worldCenter.x * 1.4;
        worldCenter.x += sin(swayPhase) * 0.048 * heightFactor + sin(flutterPhase) * 0.008 * edgeGlow;
        worldCenter.z += cos(swayPhase * 0.82 + 1.1) * 0.042 * heightFactor;
        worldCenter.y += sin(flutterPhase * 0.7) * 0.007 * heightFactor;

        // Quad dimensions respecting true phrase aspect ratio and streak stretch
        float quadH = baseScale * scaleMul;
        float quadW = quadH * textAspect * stretchX;

        vec3 vertexWorld = worldCenter
          + rightVec * (position.x * quadW)
          + upVec * (position.y * quadH);

        gl_Position = projectionMatrix * modelViewMatrix * vec4(vertexWorld, 1.0);

        // Map unit plane UV (0..1) into the phrase's tight cell rectangle in the atlas
        vAtlasUv = aUvRect.xy + uv * aUvRect.zw;

        // =====================================================================
        // Palette & Cinematic Lighting Mood
        // =====================================================================
        vec3 color;
        float alpha = visibility;

        if (isPetal) {
          vec3 deepRose = vec3(0.88, 0.22, 0.49);      // #e03a7e
          vec3 hotPink = vec3(1.0, 0.37, 0.66);        // #ff5fa8
          vec3 blushEdge = vec3(1.0, 0.61, 0.77);      // #ff9cc4
          vec3 pearlWhite = vec3(1.0, 0.94, 0.98);     // pale pink/white edge rim

          // Base-to-tip rose gradient + subtle per-sprite organic shimmer
          color = mix(deepRose, hotPink, smoothstep(0.05, 0.72, uAlong));
          color = mix(color, blushEdge, edgeGlow * 0.78);
          color = mix(color, pearlWhite, pow(edgeGlow, 1.7) * (0.62 + uMeshDelicacy * 0.32));

          // Extra luminance during bud densification & glow (1-5s)
          color *= 1.0 + uBudGlow * 0.26 + sin(uSwayTime * 1.8 + seed * 25.0) * 0.06;

          // Subtle luminous streak boost while flying in
          float streakBoost = clamp((stretchX - 1.0) * 0.16, 0.0, 0.5);
          color = mix(color, blushEdge * 1.25, streakBoost);

          // Base alpha tuned for rich additive glow without white-out saturation
          float petalAlpha = mix(0.46, 0.78, edgeGlow * 0.6 + uAlong * 0.4);
          // Fine translucent pink & white text-mesh look in the wide quote shot (17-25s)
          petalAlpha = mix(petalAlpha, mix(0.32, 0.68, edgeGlow), uMeshDelicacy);

          // 10-16s Close-up fly-through: darken surrounding petals into moody crimson borders
          vec3 darkCrimson = mix(vec3(0.38, 0.05, 0.16), vec3(0.66, 0.12, 0.28), edgeGlow);
          color = mix(color, darkCrimson, uInterior * 0.88);
          petalAlpha *= mix(1.0, 0.64, uInterior);

          alpha *= petalAlpha;
        } else if (isHeart) {
          // Glowing mint-green heart center visible when looking down into the bloom
          vec3 coreMint = vec3(0.30, 1.0, 0.65);       // #4dffa6
          vec3 coreGlow = vec3(0.75, 1.0, 0.88);
          color = mix(coreMint, coreGlow, edgeGlow * 0.7);
          color *= 1.2 + uBloom * 0.4;
          alpha *= mix(0.48, 0.92, uBloom) * mix(1.0, 0.58, uInterior);
        } else {
          // Stem, Leaves & Sepals: glowing mint green (#2fd18a to #4dffa6)
          vec3 mintDeep = vec3(0.18, 0.82, 0.54);      // #2fd18a
          vec3 mintBright = vec3(0.30, 1.0, 0.65);     // #4dffa6
          vec3 mintHighlight = vec3(0.68, 1.0, 0.84);

          color = mix(mintDeep, mintBright, 0.35 + edgeGlow * 0.65);
          color = mix(color, mintHighlight, pow(edgeGlow, 2.0) * 0.45);
          color *= 1.0 + sin(uSwayTime * 1.5 + seed * 18.0) * 0.06;

          float greenAlpha = isLeaf
            ? mix(0.58, 0.90, edgeGlow)
            : (isSepal ? mix(0.56, 0.86, edgeGlow) : mix(0.52, 0.78, edgeGlow));

          // Dim foliage softly during the interior close-up fly-through
          greenAlpha *= mix(1.0, 0.24, uInterior);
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
        if (vAlpha <= 0.004) discard;
        vec4 texel = texture2D(uAtlas, vAtlasUv);
        float a = texel.a * vAlpha;
        if (a <= 0.008) discard;

        gl_FragColor = vec4(vColor * texel.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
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

        float twinkle = 0.48 + 0.52 * (0.5 + 0.5 * sin(uTime * aSpeed + aPhase));
        vTwinkle = twinkle;
        gl_PointSize = clamp(aSize * uPixelRatio * (34.0 / max(8.0, -mvPosition.z)), 1.5, 5.5);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.02, d);
        gl_FragColor = vec4(vec3(0.96, 0.97, 1.0), soft * vTwinkle * 0.85);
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

        float inA = smoothstep(fadeInT, fadeInT + 0.65, uTime);
        float outA = 1.0 - smoothstep(fadeOutT - 0.75, fadeOutT, uTime);
        float lifeAlpha = inA * outA * uMasterAlpha;

        vec3 center = aBasePos + aVel * uTime;
        center.x += sin(uTime * 0.7 + seed * 6.28) * 0.12;
        center.y += cos(uTime * 0.55 + seed * 9.42) * 0.09;

        // Camera-aligned billboard quad so foreground words stay 100% legible
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        vec3 worldPos = center
          + camRight * (position.x * wordScale * aspect)
          + camUp * (position.y * wordScale);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        vAtlasUv = aUvRect.xy + uv * aUvRect.zw;

        vec3 pinkColor = vec3(1.0, 0.60, 0.80);
        vec3 mintColor = vec3(0.35, 1.0, 0.69);
        vColor = mix(pinkColor, mintColor, isMint);
        vAlpha = lifeAlpha * 0.86;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec2 vAtlasUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.004) discard;
        vec4 texel = texture2D(uAtlas, vAtlasUv);
        float a = texel.a * vAlpha;
        if (a <= 0.01) discard;
        gl_FragColor = vec4(vColor * texel.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Custom ShaderMaterial for the oversized Cormorant Garamond italic serif words
 * in muted mint (#7fd6a4, ~70% opacity) drifting in a slow tilted spiral during 10–16 s.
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

      attribute vec3 aBasePos;
      attribute vec4 aUvRect;
      attribute vec4 aSpiral; // x=tiltZ, y=tiltY, z=scale, w=aspect
      attribute vec2 aDrift;  // x=driftSpeed, y=phaseOffset

      varying vec2 vAtlasUv;
      varying float vAlpha;

      void main() {
        float tiltZ = aSpiral.x;
        float scale = aSpiral.z;
        float aspect = aSpiral.w;
        float driftSpeed = aDrift.x;
        float phase = aDrift.y;

        // Slow tilted spiral rotation & gentle drift during 10-16s
        float localT = max(0.0, uTime - 10.0);
        float spin = localT * (0.22 + driftSpeed * 0.28);
        float cSpin = cos(spin);
        float sSpin = sin(spin);

        vec3 p = aBasePos;
        vec2 rotatedXZ = vec2(
          p.x * cSpin - p.z * sSpin,
          p.x * sSpin + p.z * cSpin
        );
        p.x = rotatedXZ.x;
        p.z = rotatedXZ.y;
        p.y += sin(localT * 0.42 + phase * 6.2831) * 0.22 - localT * 0.07;

        // Camera-facing with deliberate editorial Z-tilt so lines drift obliquely across frame edges
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        float cz = cos(tiltZ + sin(localT * 0.28 + phase * 4.0) * 0.06);
        float sz = sin(tiltZ + sin(localT * 0.28 + phase * 4.0) * 0.06);
        vec3 tiltedRight = camRight * cz + camUp * sz;
        vec3 tiltedUp = -camRight * sz + camUp * cz;

        vec3 worldPos = p
          + tiltedRight * (position.x * scale * aspect)
          + tiltedUp * (position.y * scale);

        vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
        gl_Position = projectionMatrix * mvPos;
        vAtlasUv = aUvRect.xy + uv * aUvRect.zw;

        // Crisp depth window so only 3-5 graceful phrases sit in clear focus at once
        float dist = -mvPos.z;
        float nearFade = smoothstep(0.55, 1.15, dist);
        float farFade = 1.0 - smoothstep(2.15, 3.25, dist);
        float wave = 0.8 + 0.2 * sin(localT * 0.8 + phase * 6.2831);
        vAlpha = uCloseupAlpha * nearFade * farFade * wave * 0.72;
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
        // Muted mint #7fd6a4 at ~70% opacity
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
