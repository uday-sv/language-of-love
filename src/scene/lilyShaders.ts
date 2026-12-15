import * as THREE from 'three';
import { GLYPH_ATLAS_COLS, GLYPH_ATLAS_ROWS } from './lilyGlyphAtlas';

export interface LilyPetalMaterialOptions {
  glyphTexture: THREE.Texture;
  throatColor: THREE.Color;
  midColor: THREE.Color;
  tipColor: THREE.Color;
  rimColor: THREE.Color;
  speckleIntensity: number;
  seedOffset: number;
}

/**
 * Minimalist translucent-silk 3D lily petal shader:
 * - Vertex shader morphs each petal smoothly from a closed teardrop bud (uOpen = 0)
 *   into a gracefully flared & reflexed Oriental star-lily petal (uOpen = 1).
 * - Fragment shader renders velvety NormalBlending botanical gradients, luminous
 *   Fresnel rim glow, raised glowing midrib vein, soft throat speckles, and a subtle
 *   etched monospace code-glyph lattice along the silk highlights.
 */
export function createLilyPetalShaderMaterial(
  opts: LilyPetalMaterialOptions,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGlyphAtlas: { value: opts.glyphTexture },
      uAtlasGrid: { value: new THREE.Vector2(GLYPH_ATLAS_COLS, GLYPH_ATLAS_ROWS) },
      uThroatColor: { value: opts.throatColor },
      uMidColor: { value: opts.midColor },
      uTipColor: { value: opts.tipColor },
      uRimColor: { value: opts.rimColor },
      uSpeckleIntensity: { value: opts.speckleIntensity },
      uSeed: { value: opts.seedOffset },
      uBudScale: { value: 0.0 },
      uOpen: { value: 0.0 },
      uInnerBoost: { value: 0.0 },
      uTime: { value: 0.0 },
      uSwayStrength: { value: 0.0 },
      uShimmerStrength: { value: 0.0 },
      uFullness: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uBudScale;
      uniform float uOpen;
      uniform float uInnerBoost;
      uniform float uTime;
      uniform float uSwayStrength;
      uniform float uDisperse;
      uniform float uSeed;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vOpen;

      // Deforms canonical petal vertex (pivot at y=0, tip at y=1) according to bud->bloom open amount
      vec3 deformPetal(vec3 p, float v, float openAmt, float scaleAmt) {
        // Closed teardrop bud swells gently in the middle (+Z) and pinches cleanly to a point at v=1;
        // open star-lily flares outward (+Z) and gracefully recurves near the tip.
        float budCup = sin(v * 3.14159265) * 0.09 - pow(v, 2.2) * 0.12;
        float openArch = pow(v, 1.35) * (0.24 + uInnerBoost * 0.06) + pow(v, 2.9) * 0.28;
        float bendZ = mix(budCup, openArch, openAmt);

        // Flare pitch angle around X axis: closed bud sits tight (~9 deg), open lily flares ~53-62 deg
        float basePitch = mix(0.16, 0.90 + uInnerBoost * 0.15, openAmt);
        float cP = cos(basePitch);
        float sP = sin(basePitch);

        // Width subtly narrows in closed bud and blooms wider when open
        float widthScale = mix(0.68, 1.0 + uInnerBoost * 0.06, openAmt);
        float lengthScale = mix(0.76, 1.06, openAmt) * scaleAmt;

        vec3 q = vec3(p.x * widthScale * scaleAmt, p.y * lengthScale, (p.z + bendZ) * scaleAmt);

        // Rotate outward from flower center axis (+Y -> +Z)
        float ry = q.y * cP - q.z * sP;
        float rz = q.y * sP + q.z * cP;
        q.y = ry;
        q.z = rz;

        // Gentle organic living breath along petal tip
        float breath = sin(uTime * 1.15 + uSeed * 6.2831 + v * 2.1) * 0.022 * v * uSwayStrength;
        q.z += breath;
        q.x += cos(uTime * 0.85 + uSeed * 4.5) * 0.012 * v * uSwayStrength;

        // Smooth outward drift during 1.6s scene exit transition
        float disp = uDisperse * uDisperse;
        q += vec3(sin(uSeed * 19.3) * 0.45, 0.35 + v * 0.55, 0.85) * disp * 1.35;

        return q;
      }

      void main() {
        vUv = uv;
        vOpen = uOpen;

        float scaleAmt = max(0.0001, uBudScale);
        vec3 pos = deformPetal(position, uv.y, uOpen, scaleAmt);

        // Finite-difference tangent/bitangent for razor-smooth Fresnel normals across the entire unfold
        float eps = 0.015;
        vec3 posU = deformPetal(position + vec3(eps, 0.0, 0.0), uv.y, uOpen, scaleAmt);
        vec3 posV = deformPetal(position + vec3(0.0, eps, 0.0), min(1.0, uv.y + eps), uOpen, scaleAmt);
        vec3 dU = posU - pos;
        vec3 dV = posV - pos;
        vec3 nLocal = normalize(cross(dU, dV));
        // Blend slightly with analytical normal for safety at tip singularity
        if (length(nLocal) < 0.01) {
          nLocal = normalize(normal);
        }

        vNormalView = normalize(normalMatrix * nLocal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;

        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uGlyphAtlas;
      uniform vec2 uAtlasGrid;
      uniform vec3 uThroatColor;
      uniform vec3 uMidColor;
      uniform vec3 uTipColor;
      uniform vec3 uRimColor;
      uniform float uSpeckleIntensity;
      uniform float uSeed;
      uniform float uTime;
      uniform float uShimmerStrength;
      uniform float uFullness;
      uniform float uDisperse;
      uniform float uBudScale;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vOpen;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        if (uBudScale < 0.015) discard;

        vec3 N = normalize(vNormalView);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(vViewPos);

        // Soft studio key + subsurface back-light so petals look silky and sculptural
        vec3 keyDir = normalize(vec3(0.32, 0.68, 0.66));
        float ndl = max(0.0, dot(N, keyDir));
        float wrapLight = clamp((dot(N, keyDir) + 0.55) / 1.55, 0.0, 1.0);

        // Minimalist Fresnel rim glow along curved petal silhouettes
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.15);

        // Rich 3-stop botanical gradient: deep throat -> satin mid -> luminous tip
        float v = vUv.y;
        float midStop = smoothstep(0.06, 0.54, v);
        float tipStop = smoothstep(0.46, 0.96, v);
        vec3 baseCol = mix(uThroatColor, uMidColor, midStop);
        baseCol = mix(baseCol, uTipColor, tipStop * 0.92);

        // Subtle satin edge highlight along petal margins
        float centerDist = abs(vUv.x - 0.5) * 2.0;
        float marginGlow = smoothstep(0.68, 0.99, centerDist) * smoothstep(0.12, 0.72, v);
        baseCol = mix(baseCol, uRimColor, marginGlow * 0.24);

        // Crisp raised luminous central midrib vein
        float midrib = exp(-pow((vUv.x - 0.5) * 22.0, 2.0)) * smoothstep(0.02, 0.16, v) * (1.0 - smoothstep(0.84, 0.99, v));
        // Subtle fine longitudinal petal veins
        float microVeins = pow(0.5 + 0.5 * sin((vUv.x - 0.5) * 44.0), 6.0) * 0.07 * sin(v * 3.14159);

        // Painterly botanical throat speckles (strongest on the ivory-peach hero lily)
        float throatZone = smoothstep(0.10, 0.22, v) * (1.0 - smoothstep(0.42, 0.64, v)) * (1.0 - smoothstep(0.35, 0.85, centerDist));
        vec2 speckGrid = floor(vec2(vUv.x * 22.0, vUv.y * 34.0));
        vec2 speckLocal = fract(vec2(vUv.x * 22.0, vUv.y * 34.0)) - 0.5;
        float speckRand = hash21(speckGrid + uSeed * 17.0);
        float speckDot = step(0.82, speckRand) * smoothstep(0.32, 0.08, length(speckLocal));
        vec3 speckColor = uThroatColor * 0.55;
        baseCol = mix(baseCol, speckColor, speckDot * throatZone * uSpeckleIntensity * 0.72);

        // Whisper-subtle etched monospace code-glyph lattice woven into silk rim & midrib highlights
        vec2 latticeDims = vec2(10.0, 20.0);
        vec2 cellId = floor(vUv * latticeDims);
        vec2 cellUv = fract(vUv * latticeDims);
        float cellRand = hash21(cellId + floor(uSeed * 29.0));
        float glyphSlot = floor(mod(cellRand * 16.0 + floor(uTime * 0.45 + cellRand * 6.0) * step(0.88, cellRand), 16.0));
        float gCol = mod(glyphSlot, uAtlasGrid.x);
        float gRow = floor(glyphSlot / uAtlasGrid.x);
        vec2 atlasUv = vec2(
          (gCol + cellUv.x) / uAtlasGrid.x,
          1.0 - (gRow + 1.0 - cellUv.y) / uAtlasGrid.y
        );
        float glyphInk = texture2D(uGlyphAtlas, atlasUv).a;
        float glyphPulse = 0.65 + 0.35 * sin(uTime * 2.0 + cellRand * 18.0);
        float glyphMask = glyphInk * (0.03 + 0.14 * fresnel + 0.05 * midrib) * (0.35 + 0.65 * uShimmerStrength) * glyphPulse;

        // Combine velvety diffuse lighting, delicate Fresnel rim, midrib, and whisper-subtle code shimmer
        vec3 lit = baseCol * (0.50 + 0.56 * wrapLight + 0.16 * ndl);
        lit += uRimColor * fresnel * (0.60 + 0.16 * uFullness);
        lit += mix(uMidColor, uRimColor, 0.72) * (midrib * 0.32 + microVeins);
        lit += uRimColor * glyphMask * 0.68;

        // Soft brightness poise boost once fully bloomed
        lit *= 0.90 + 0.14 * uFullness;

        // Crisp opacity for clean 3D depth, smoothly fading during 1.6s exit transition
        float alpha = (0.96 - 0.04 * (1.0 - vOpen)) * (1.0 - uDisperse);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(lit, alpha);
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
    blending: THREE.NormalBlending,
  });
}

/**
 * Minimalist curved 3D stem shader:
 * Smoothly grows upward along UV.y (0 -> 1) with emerald velvet shading and mint Fresnel rim.
 */
export function createLilyStemShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uStemProgress: { value: 0.0 },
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

        // Gentle organic sway anchored at stem base (uv.y = 0)
        float h = pow(uv.y, 1.45);
        pos.x += sin(uTime * 0.95 + pos.z * 2.0 + uv.y * 1.4) * 0.055 * h * uSwayStrength;
        pos.z += cos(uTime * 0.75 + pos.x * 1.8) * 0.032 * h * uSwayStrength;

        // Subtle outward drift on exit transition
        pos.y -= uDisperse * uDisperse * 0.55;

        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStemProgress;
      uniform float uDisperse;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        if (vUv.y > uStemProgress || uStemProgress < 0.005) discard;

        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(vec3(0.3, 0.7, 0.65));

        float wrap = clamp((dot(N, L) + 0.5) / 1.5, 0.0, 1.0);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.1);

        vec3 deepEmerald = vec3(0.08, 0.28, 0.14);
        vec3 brightLime = vec3(0.36, 0.78, 0.34);
        vec3 mintRim = vec3(0.68, 0.98, 0.64);

        vec3 col = mix(deepEmerald, brightLime, 0.25 + 0.65 * vUv.y) * (0.55 + 0.55 * wrap);
        col += mintRim * fresnel * 0.45;

        // Luminous emerald growing tip while stem sweeps upward
        float tipDist = max(0.0, uStemProgress - vUv.y);
        float tipGlow = (1.0 - smoothstep(0.0, 0.08, tipDist)) * (1.0 - smoothstep(0.95, 1.0, uStemProgress));
        col += mintRim * tipGlow * 0.65;

        // Subtle dark fade at very bottom base so stems emerge seamlessly from the void
        float baseFade = smoothstep(0.0, 0.12, vUv.y);
        float alpha = baseFade * (1.0 - uDisperse);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
    blending: THREE.NormalBlending,
  });
}

/**
 * Minimalist lanceolate 3D lily leaf shader:
 * Smoothly unfurls outward from stem attachment with deep jade core and mint Fresnel rim.
 */
export function createLilyLeafShaderMaterial(delay: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLeafProgress: { value: 0.0 },
      uDelay: { value: delay },
      uTime: { value: 0.0 },
      uSwayStrength: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uLeafProgress;
      uniform float uDelay;
      uniform float uTime;
      uniform float uSwayStrength;
      uniform float uDisperse;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vLocalGrow;

      void main() {
        vUv = uv;
        float grow = clamp((uLeafProgress - uDelay) / max(0.05, 1.0 - uDelay), 0.0, 1.0);
        // Smooth cubic ease-out unfurl
        grow = 1.0 - pow(1.0 - grow, 3.0);
        vLocalGrow = grow;

        vec3 pos = position * grow;

        // Slight inward curl while unfurling, opening cleanly as grow -> 1
        float unfurlCurl = (1.0 - grow) * 0.35 * uv.y;
        pos.z -= unfurlCurl;

        // Gentle tip breeze
        pos.x += sin(uTime * 1.1 + uDelay * 9.0 + uv.y * 2.0) * 0.025 * uv.y * uSwayStrength;

        // Subtle outward disperse during scene transition
        pos.z += uDisperse * uDisperse * 0.7;

        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uDisperse;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vLocalGrow;

      void main() {
        if (vLocalGrow < 0.02) discard;

        vec3 N = normalize(vNormalView);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(vec3(0.25, 0.72, 0.64));

        float wrap = clamp((dot(N, L) + 0.52) / 1.52, 0.0, 1.0);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.1);

        vec3 deepJade = vec3(0.06, 0.24, 0.14);
        vec3 freshLeaf = vec3(0.26, 0.66, 0.32);
        vec3 mintRim = vec3(0.64, 0.96, 0.66);

        float centerVein = exp(-pow((vUv.x - 0.5) * 20.0, 2.0)) * smoothstep(0.04, 0.25, vUv.y);

        vec3 col = mix(deepJade, freshLeaf, 0.25 + 0.68 * vUv.y) * (0.50 + 0.56 * wrap);
        col += mintRim * fresnel * 0.42;
        col += mintRim * centerVein * 0.22;

        float alpha = 0.94 * smoothstep(0.02, 0.18, vLocalGrow) * (1.0 - uDisperse);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
    blending: THREE.NormalBlending,
  });
}

/**
 * Luminous golden stamen filament & glowing amber anther shader.
 */
export function createLilyStamenShaderMaterial(
  antherColor: THREE.Color,
  isAnther: boolean,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: antherColor },
      uOpen: { value: 0.0 },
      uFullness: { value: 0.0 },
      uDisperse: { value: 0.0 },
      uIsAnther: { value: isAnther ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uOpen;
      uniform float uDisperse;

      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        float appear = smoothstep(0.18, 0.85, uOpen);
        vec3 pos = position * max(0.0001, appear);
        pos.z += uDisperse * uDisperse * 0.8;

        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpen;
      uniform float uFullness;
      uniform float uDisperse;
      uniform float uIsAnther;

      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        float appear = smoothstep(0.18, 0.85, uOpen);
        if (appear < 0.02) discard;

        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.8);

        vec3 filamentCol = vec3(0.86, 0.88, 0.62);
        vec3 col = mix(filamentCol * 0.72, uColor * (1.08 + 0.25 * uFullness), uIsAnther);
        col += uColor * fresnel * (0.28 + 0.42 * uIsAnther);

        float alpha = appear * (1.0 - uDisperse);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
    blending: THREE.NormalBlending,
  });
}

/**
 * Crisp, readable floating monospace code-pollen glyphs drifting gracefully around the 3D blooms.
 * Rendered in ONE THREE.InstancedMesh with billboarded quads facing the camera.
 */
export function createFloatingCodePollenMaterial(
  glyphTexture: THREE.Texture,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGlyphAtlas: { value: glyphTexture },
      uAtlasGrid: { value: new THREE.Vector2(GLYPH_ATLAS_COLS, GLYPH_ATLAS_ROWS) },
      uTime: { value: 0.0 },
      uAlpha: { value: 0.0 },
      uDisperse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aAnchorPos;
      attribute vec3 aColor;
      attribute vec4 aParticleMeta; // x=glyphIdx, y=size, z=phase, w=speed

      uniform vec2 uAtlasGrid;
      uniform float uTime;
      uniform float uAlpha;
      uniform float uDisperse;

      varying vec2 vAtlasUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float glyphIdx = aParticleMeta.x;
        float size = aParticleMeta.y;
        float phase = aParticleMeta.z;
        float speed = aParticleMeta.w;

        // Gentle upward spiral drift looping seamlessly around the bouquet
        float driftT = fract(phase + uTime * speed * 0.042);
        vec3 center = aAnchorPos;
        center.y += (driftT - 0.5) * 1.45;
        center.x += sin(uTime * (0.55 + speed * 0.3) + phase * 6.2831) * 0.18;
        center.z += cos(uTime * (0.48 + speed * 0.25) + phase * 6.2831) * 0.16;

        // Smooth outward drift on scene switch
        float disp = uDisperse * uDisperse;
        vec3 outDir = normalize(center + vec3(0.001, 0.2, 0.05));
        center += outDir * disp * 3.8;

        // Smooth fade in & out at drift cycle boundaries + calm twinkle
        float lifeFade = sin(driftT * 3.14159265);
        float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + speed * 1.6) + phase * 37.0);
        float finalAlpha = uAlpha * lifeFade * twinkle * (1.0 - uDisperse);

        // Billboard quad in view space so each monospace character stays crisp from every tilt angle
        vec4 mvCenter = modelViewMatrix * vec4(center, 1.0);
        float s = size * (0.75 + 0.25 * lifeFade);
        mvCenter.xy += position.xy * s;

        float col = mod(glyphIdx, uAtlasGrid.x);
        float row = floor(glyphIdx / uAtlasGrid.x);
        vAtlasUv = vec2(
          (col + uv.x) / uAtlasGrid.x,
          1.0 - (row + 1.0 - uv.y) / uAtlasGrid.y
        );
        vColor = aColor;
        vAlpha = finalAlpha;

        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uGlyphAtlas;

      varying vec2 vAtlasUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.015) discard;
        vec4 texel = texture2D(uGlyphAtlas, vAtlasUv);
        float a = texel.a * vAlpha;
        if (a < 0.02) discard;

        gl_FragColor = vec4(vColor * (0.95 + 0.25 * texel.rgb), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
