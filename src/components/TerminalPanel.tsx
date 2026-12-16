import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { LANGUAGES } from '../data/languageData';
import { THEME_REGISTRY, type SceneId } from '../scene/themeRegistry';
import { computeLineDecodeProgress, scrambleCodeLine } from './terminalTransition';

type RoseTab = 'languageData.json' | 'petalCoordinates.js' | 'wordShaders.js';
type LilyTab = 'lilyBouquet.ts' | 'lilyGeometry.ts' | 'lilyShaders.ts';
type SakuraTab = 'sakuraTree.ts' | 'petalDrift.ts' | 'sakuraShaders.ts';
type GalaxyTab = 'spiralGalaxy.ts' | 'nebulaField.ts' | 'cosmosShaders.ts';
type FireflyTab = 'fireflySwarm.ts' | 'lotusGeometry.ts' | 'biolumShaders.ts';

interface TerminalPanelProps {
  sceneId: SceneId;
  /** Target scene while transitioning (used for luminous exit scan accent) */
  transitionTarget?: SceneId | null;
  /** True during the 1.6s scene crossfade */
  isTransitioning?: boolean;
  /** Current timeline progress 0..1 */
  progress: number;
  isComplete: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const PETAL_CODE_LINES = [
  'const GOLDEN_ANGLE = 137.507764 * (Math.PI / 180);',
  'const PETAL_LAYERS = [5, 6, 7, 7, 8]; // 33 golden-angle petals',
  '',
  'export function samplePetalBloom(layer, angle, u, v) {',
  '  const tilt = [0.34, 0.64, 0.94, 1.24, 1.48][layer];',
  '  const lipCurl = Math.pow(Math.max(0, (u - 0.54) / 0.46), 2.0);',
  '  const r = 0.12 + layer * 0.15 + (1.68 + layer * 0.36) * u * Math.sin(tilt);',
  '  const theta = angle + v * (0.46 + layer * 0.085) * Math.sin(u * Math.PI);',
  '  return [Math.cos(theta) * r, 1.64 + u * 2.1 - lipCurl * 0.4, Math.sin(theta) * r];',
  '}',
  '// 16,640 petal + heart · 2,662 stem · 1,775 leaf · 1,109 sepal sprites',
];

const SHADER_CODE_LINES = [
  'uniform float uBud, uStem, uBloom, uSwayTime, uTouchEnergy;',
  'attribute vec3 aStartPos, aBudPos, aBloomPos;',
  'attribute vec4 aBudQuat, aBloomQuat, aUvRect, aMeta;',
  '',
  'void main() {',
  '  float openT = smoother((1.0 - layerNorm) * 0.42, 1.0, uBloom);',
  '  vec3 center = mix(aStartPos, mix(aBudPos, aBloomPos, openT), arrive);',
  '  vec4 qSurf = blendQuat(aBudQuat, aBloomQuat, openT);',
  '  center.x += sin(uSwayTime * 0.78 + seed * 6.28) * 0.045 * heightFactor;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(vertexWorld, 1.0);',
  '}',
];

const LILY_BOUQUET_LINES = [
  'const BLOOMS = [ // 8 sculpted Oriental lilies · 48 parametric 3D petals',
  '  { id: "hero-front",  palette: "ivory-peach",  speckles: 1.0, scale: 1.06 },',
  '  { id: "crown-top",   palette: "crimson-rose", speckles: 0.38, scale: 0.96 },',
  '  { id: "left-mid",    palette: "stargazer",    speckles: 0.62, scale: 0.94 },',
  '  { id: "upper-left",  palette: "champagne",    speckles: 0.34, scale: 0.86 },',
  '  { id: "upper-right", palette: "bordeaux",     speckles: 0.34, scale: 0.88 },',
  '  { id: "lower-left",  palette: "warm-amber",   speckles: 0.28, scale: 0.80 },',
  '  { id: "lower-right", palette: "coral-ruby",   speckles: 0.30, scale: 0.84 },',
  '  { id: "poised-bud",  palette: "blush-pearl",  speckles: 0.26, scale: 0.78 },',
  '];',
  '// 11 curved stems · 20 lanceolate leaves · 4,800 silk & pollen glyphs',
];

const LILY_GEOMETRY_LINES = [
  'export function createLilyPetalGeometry(widthSegs = 16, lengthSegs = 26) {',
  '  const belly = Math.pow(Math.sin(Math.pow(v, 0.78) * Math.PI), 0.86);',
  '  const halfWidth = 0.255 * belly * tipSharpness * baseClaw;',
  '  const cup = (1.0 - edgeAbs * edgeAbs) * 0.055 * Math.sin(v * Math.PI);',
  '  const midrib = Math.exp(-Math.pow(cx * 6.5, 2.0)) * 0.018;',
  '  pos.setXYZ(i, cx * halfWidth, v, cup + midrib + subtleRuffle);',
  '}',
  '// Pure-GPU 3D geometry · zero per-frame CPU readbacks · 60fps mobile',
];

const LILY_SHADER_LINES = [
  'uniform float uBudScale, uOpen, uTime, uSwayStrength, uShimmerStrength;',
  'vec3 deformPetal(vec3 p, float v, float openAmt, float scaleAmt) {',
  '  float bendZ = mix(budCup, openArch, openAmt); // teardrop bud -> recurved lily',
  '  float basePitch = mix(0.16, 0.90 + uInnerBoost * 0.15, openAmt);',
  '  float fresnel = pow(1.0 - abs(dot(N, V)), 2.15); // luminous silk rim',
  '  float glyphMask = glyphInk * (0.07 + 0.19 * fresnel) * glyphPulse;',
  '  gl_FragColor = vec4(lit + uRimColor * (fresnel + glyphMask), alpha);',
  '}',
];

const SAKURA_TREE_LINES = [
  'const SAKURA_BOUGHS = [ // 8 tapered bonsai branches across the moon',
  '  { id: "primary-arc",   radius: [0.135, 0.022], blossoms: 22, delay: 0.00 },',
  '  { id: "crown-spray",   radius: [0.068, 0.014], blossoms: 20, delay: 0.14 },',
  '  { id: "moon-frame",    radius: [0.044, 0.011], blossoms: 14, delay: 0.24 },',
  '  { id: "center-arch",   radius: [0.052, 0.012], blossoms: 18, delay: 0.22 },',
  '  { id: "willow-drift",  radius: [0.046, 0.011], blossoms: 15, delay: 0.32 },',
  '  { id: "lower-balance", radius: [0.038, 0.010], blossoms: 12, delay: 0.30 },',
  '  { id: "zenith-fork",   radius: [0.030, 0.009], blossoms: 19, delay: 0.38 },',
  '];',
  '// 120 notched 5-petal sakura clusters · 900 wind-tumbled drifting petals',
];

const SAKURA_DRIFT_LINES = [
  'export function createSakuraBlossomGeometry(petals = 5) {',
  '  const silhouette = Math.sin(Math.pow(v, 0.72) * Math.PI * 0.96);',
  '  const notch = Math.pow(v, 3.2) * Math.exp(-Math.pow(cx * 4.2, 2.0)) * 0.18;',
  '  const cupZ = Math.sin(v * Math.PI * 0.72) * 0.055 + (1 - cx * cx) * 0.018;',
  '  return buildInstancedCanopy(120, { driftPetals: 900, windBias: true });',
  '}',
  '// Single InstancedMesh for blossoms + single InstancedMesh for wind petals',
];

const SAKURA_SHADER_LINES = [
  'uniform float uTime, uDriftStrength, uBlossomOpen;',
  'uniform vec2 uWindBias;',
  'void main() {',
  '  float cycle = fract(phase + uTime * speed * 0.072);',
  '  center.x += (cycle - 0.35) * (3.6 + uWindBias.x * 2.2) + sin(uTime * 1.4) * 0.32;',
  '  vec3 localPos = rotEuler(spin) * (position * scale);',
  '  gl_FragColor = vec4(mix(blushPetal, palePetal, 0.35 + 0.5 * vUv.y), vAlpha);',
  '}',
];

const GALAXY_SPIRAL_LINES = [
  'const GALAXY_CONFIG = { // 18,000 procedural stars · 5 logarithmic arms',
  '  stars: 18000, nebulaWisps: 1600, spiralArms: 5, maxRadius: 5.4,',
  '  spinFactor: 1.18, diskThickness: 0.48, haloRatio: 0.08,',
  '  palette: { core: "#ffe8b8", arms: "#ff7ab8", outer: "#61c2ff" },',
  '};',
  'for (let i = 0; i < GALAXY_CONFIG.stars; i++) {',
  '  const r = Math.pow(rng(), 1.55) * GALAXY_CONFIG.maxRadius;',
  '  const theta = (i % 5) * (TAU / 5) + r * GALAXY_CONFIG.spinFactor;',
  '  emitStar(Math.cos(theta) * r, gaussianDiskY(r), Math.sin(theta) * r);',
  '}',
  '// Differential Kepler-style angular velocity · 18,000 stars in one draw call',
];

const GALAXY_NEBULA_LINES = [
  'export function generateGalaxyNebula(count = 1600) {',
  '  const rNorm = 0.08 + Math.pow(rng(), 1.25) * 0.86;',
  '  const angle = (armIndex / 5) * Math.PI * 2 + radius * 1.18;',
  '  const mist = rNorm < 0.28 ? lerp(goldMist, roseMist) : lerp(roseMist, cyanMist);',
  '  return { positions, colors, meta }; // soft volumetric arm clouds',
  '}',
  '// Additive soft-core diffraction star points + golden galactic bulge',
];

const GALAXY_SHADER_LINES = [
  'uniform float uTime, uCoreIgnite, uArmExpansion, uDisperse;',
  'void main() {',
  '  float rotSpeed = mix(0.24, 0.065, pow(rNorm, 0.65));',
  '  pos.xz = mat2(cos(theta), -sin(theta), sin(theta), cos(theta)) * pos.xz;',
  '  float core = exp(-d * d * 9.5);',
  '  float halo = pow(max(0.0, 1.0 - d), 2.8) * 0.65;',
  '  gl_FragColor = vec4(mix(vColor, vec3(1.0, 0.98, 0.95), core * 0.62), vAlpha);',
  '}',
];

const FIREFLY_SWARM_LINES = [
  'const POND_SCENE = { // 24 cupped lotus petals · 420 bioluminescent fireflies',
  '  lotusTiers: [',
  '    { tier: "inner-chalice", petals: 8, openPitch: 0.56, delay: 0.24 },',
  '    { tier: "middle-bowl",   petals: 8, openPitch: 0.92, delay: 0.12 },',
  '    { tier: "outer-cradle",  petals: 8, openPitch: 1.24, delay: 0.00 },',
  '  ],',
  '  fireflies: { count: 420, amberShare: 0.66, mintShare: 0.34 },',
  '  ripples: { harmonicRings: 2, reflectionPool: true },',
  '};',
  '// Asynchronous heartbeat firefly pulse · translucent Fresnel lotus petals',
];

const LOTUS_GEOMETRY_LINES = [
  'export function createLotusPetalGeometry(widthSegs = 14, lenSegs = 22) {',
  '  const belly = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.78);',
  '  const cup = (1.0 - cx * cx) * 0.135 * Math.sin(v * Math.PI);',
  '  const arch = Math.sin(v * Math.PI * 0.88) * 0.14 - Math.pow(v, 2.8) * 0.09;',
  '  pos.setXYZ(i, cx * 0.39 * belly * baseClaw, v, cup + arch);',
  '}',
  '// Concentric pond ripple interference + golden domed lotus heart',
];

const BIOLUM_SHADER_LINES = [
  'uniform float uTime, uFireflyRise, uLotusOpen, uHeartGlow;',
  'void main() {',
  '  float rawPulse = 0.5 + 0.5 * sin(uTime * (1.8 + speed * 1.6) + phase * 42.0);',
  '  float vPulse = 0.32 + 0.68 * pow(rawPulse, 2.2);',
  '  pos.x += sin(ang) * 0.28 + cos(ang * 0.6) * 0.14;',
  '  vec3 baseCol = mix(warmAmber, mintGlow, vColorMix);',
  '  gl_FragColor = vec4(mix(baseCol, vec3(1.0, 0.99, 0.92), core * 0.75), vAlpha);',
  '}',
];

const SCENE_TABS: Record<SceneId, readonly string[]> = {
  rose: ['languageData.json', 'petalCoordinates.js', 'wordShaders.js'],
  lily: ['lilyBouquet.ts', 'lilyGeometry.ts', 'lilyShaders.ts'],
  sakura: ['sakuraTree.ts', 'petalDrift.ts', 'sakuraShaders.ts'],
  galaxy: ['spiralGalaxy.ts', 'nebulaField.ts', 'cosmosShaders.ts'],
  fireflies: ['fireflySwarm.ts', 'lotusGeometry.ts', 'biolumShaders.ts'],
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function TerminalPanel({
  sceneId,
  transitionTarget = null,
  isTransitioning = false,
  progress,
  isComplete,
  collapsed,
  onToggleCollapse,
}: TerminalPanelProps) {
  const [roseTab, setRoseTab] = useState<RoseTab>('languageData.json');
  const [lilyTab, setLilyTab] = useState<LilyTab>('lilyBouquet.ts');
  const [sakuraTab, setSakuraTab] = useState<SakuraTab>('sakuraTree.ts');
  const [galaxyTab, setGalaxyTab] = useState<GalaxyTab>('spiralGalaxy.ts');
  const [fireflyTab, setFireflyTab] = useState<FireflyTab>('fireflySwarm.ts');

  // Smooth decode transition state triggered whenever sceneId swaps
  const [decodeProgress, setDecodeProgress] = useState(1);
  const [swapGeneration, setSwapGeneration] = useState(0);
  const [tabGeneration, setTabGeneration] = useState(0);
  const prevSceneRef = useRef<SceneId>(sceneId);

  useEffect(() => {
    if (prevSceneRef.current === sceneId) return;
    prevSceneRef.current = sceneId;
    setSwapGeneration((g) => g + 1);

    if (prefersReducedMotion()) {
      setDecodeProgress(1);
      return;
    }

    setDecodeProgress(0);
    let rafId = 0;
    const durationMs = 460;
    const startMs = performance.now();

    const step = () => {
      const elapsed = performance.now() - startMs;
      const raw = Math.min(1, elapsed / durationMs);
      // Smooth ease-out cubic so lines rapidly glide into focus and lock sharply
      const eased = 1 - Math.pow(1 - raw, 3);
      setDecodeProgress(eased);
      if (raw < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [sceneId]);

  const isExiting = Boolean(isTransitioning && transitionTarget && transitionTarget !== sceneId);
  const isDecoding = decodeProgress < 0.995;

  // Precompute all 121 formatted JSON lines once for Rose
  const jsonLines = useMemo(() => {
    const lines: Array<{
      lineNo: number;
      kind: 'bracket' | 'entry' | 'blank' | 'comment';
      lang?: string;
      text?: string;
      trailingComma?: boolean;
      raw?: string;
    }> = [{ lineNo: 1, kind: 'bracket', raw: '[' }];

    LANGUAGES.forEach((entry, idx) => {
      lines.push({
        lineNo: idx + 2,
        kind: 'entry',
        lang: entry.lang,
        text: entry.text,
        trailingComma: idx < LANGUAGES.length - 1,
      });
    });

    lines.push({ lineNo: LANGUAGES.length + 2, kind: 'bracket', raw: ']' });
    lines.push({ lineNo: LANGUAGES.length + 3, kind: 'blank', raw: '' });
    lines.push({
      lineNo: LANGUAGES.length + 4,
      kind: 'comment',
      raw: '// 117 languages · 22,186 sentences -> one flower',
    });
    return lines;
  }, []);

  const clampedP = Math.max(0, Math.min(1, progress));
  const windowSize = 8;

  // Rose JSON auto-typer window
  const totalLines = jsonLines.length;
  const continuousLine = isComplete ? totalLines : 1 + clampedP * (totalLines - 1);
  const currentLineCount = Math.max(2, Math.min(totalLines, Math.floor(continuousLine)));
  const partialFrac = isComplete ? 1 : continuousLine - Math.floor(continuousLine);
  const startIdx = Math.max(0, currentLineCount - windowSize);
  const visibleJsonLines = jsonLines.slice(startIdx, currentLineCount);

  // Generic live auto-typer window helper for code-array primary tabs
  const sliceAutoTyped = (lines: readonly string[]) => {
    const total = lines.length;
    const cont = isComplete ? total : 1 + clampedP * (total - 1);
    const count = Math.max(2, Math.min(total, Math.floor(cont)));
    const start = Math.max(0, count - windowSize);
    return {
      startIdx: start,
      lineCount: count,
      visible: lines.slice(start, count),
    };
  };

  const lilyTyped = sliceAutoTyped(LILY_BOUQUET_LINES);
  const sakuraTyped = sliceAutoTyped(SAKURA_TREE_LINES);
  const galaxyTyped = sliceAutoTyped(GALAXY_SPIRAL_LINES);
  const fireflyTyped = sliceAutoTyped(FIREFLY_SWARM_LINES);

  const tabList = SCENE_TABS[sceneId];
  const activeTab =
    sceneId === 'rose'
      ? roseTab
      : sceneId === 'lily'
        ? lilyTab
        : sceneId === 'sakura'
          ? sakuraTab
          : sceneId === 'galaxy'
            ? galaxyTab
            : fireflyTab;

  const activeLineNo =
    sceneId === 'rose'
      ? roseTab === 'languageData.json'
        ? currentLineCount
        : roseTab === 'petalCoordinates.js'
          ? PETAL_CODE_LINES.length
          : SHADER_CODE_LINES.length
      : sceneId === 'lily'
        ? lilyTab === 'lilyBouquet.ts'
          ? lilyTyped.lineCount
          : lilyTab === 'lilyGeometry.ts'
            ? LILY_GEOMETRY_LINES.length
            : LILY_SHADER_LINES.length
        : sceneId === 'sakura'
          ? sakuraTab === 'sakuraTree.ts'
            ? sakuraTyped.lineCount
            : sakuraTab === 'petalDrift.ts'
              ? SAKURA_DRIFT_LINES.length
              : SAKURA_SHADER_LINES.length
          : sceneId === 'galaxy'
            ? galaxyTab === 'spiralGalaxy.ts'
              ? galaxyTyped.lineCount
              : galaxyTab === 'nebulaField.ts'
                ? GALAXY_NEBULA_LINES.length
                : GALAXY_SHADER_LINES.length
            : fireflyTab === 'fireflySwarm.ts'
              ? fireflyTyped.lineCount
              : fireflyTab === 'lotusGeometry.ts'
                ? LOTUS_GEOMETRY_LINES.length
                : BIOLUM_SHADER_LINES.length;

  const activeColNo =
    activeTab === 'languageData.json' ? Math.max(1, Math.round(partialFrac * 44) + 2) : 28;

  const fileLanguageLabel =
    activeTab === 'languageData.json'
      ? 'JSON'
      : activeTab.endsWith('.ts')
        ? 'TypeScript'
        : 'JavaScript';

  const themeMeta = THEME_REGISTRY[sceneId];
  const scanGradient =
    transitionTarget ? THEME_REGISTRY[transitionTarget].scanGradient : themeMeta.scanGradient;

  const renderStyledCodeLines = (
    lines: readonly string[],
    startOffset: number,
    options: {
      isLivePrimary?: boolean;
      accentCaret?: string;
      commentClass?: string;
      keywordClass?: string;
      shaderMode?: boolean;
    } = {},
  ) => {
    const {
      isLivePrimary = false,
      accentCaret = themeMeta.accentHex,
      commentClass = 'text-[#7ddc4a]/85',
      keywordClass = 'text-[#ff9cc4]/90',
      shaderMode = false,
    } = options;

    return (
      <div className="flex flex-col">
        {lines.map((line, idx) => {
          const lineNo = startOffset + idx + 1;
          const isLast = isLivePrimary && idx === lines.length - 1 && !isComplete;
          const lineProg = isDecoding
            ? computeLineDecodeProgress(decodeProgress, idx, lines.length)
            : 1;
          const displayLine =
            lineProg < 0.995 ? scrambleCodeLine(line, lineProg, lineNo) : line;

          let colorClass = 'text-[#e8e3f5]/82';
          if (shaderMode) {
            colorClass =
              line.includes('uniform') || line.includes('attribute')
                ? 'text-[#80c8ff]/90'
                : line.includes('gl_Position') ||
                    line.includes('gl_FragColor') ||
                    line.includes('void main')
                  ? 'text-[#ff9cc4]/90'
                  : 'text-[#6ef0b4]/85';
          } else if (line.trim().startsWith('//')) {
            colorClass = commentClass;
          } else if (
            line.includes('const ') ||
            line.includes('export ') ||
            line.includes('function ') ||
            line.includes('return ') ||
            line.includes('for (')
          ) {
            colorClass = keywordClass;
          }

          return (
            <div
              key={`${swapGeneration}-${lineNo}`}
              className="terminal-line-cascade flex items-baseline gap-3 whitespace-nowrap"
              style={{ animationDelay: `${idx * 34}ms` }}
            >
              <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                {lineNo}
              </span>
              <span
                className={`truncate ${
                  lineProg < 0.995 ? 'text-white/75' : colorClass
                }`}
              >
                {displayLine || '\u00A0'}
                {isLast && !isDecoding && (
                  <span
                    className="ml-0.5 inline-block h-[11px] w-[5px] translate-y-[1px]"
                    style={{ backgroundColor: accentCaret }}
                  />
                )}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <section
      aria-label="Live code terminal"
      data-transitioning={isTransitioning || isDecoding ? 'true' : 'false'}
      className="relative z-20 shrink-0 border-t border-white/10 bg-[#080712] text-[#d6d4e6]"
    >
      {/* Subtle luminous scanline that sweeps smoothly across the terminal during theme swaps */}
      {(isTransitioning || isDecoding) && (
        <div
          aria-hidden="true"
          className="terminal-scan-bar pointer-events-none absolute inset-x-0 top-0 z-30 h-[1.5px]"
          style={{ background: scanGradient }}
        />
      )}

      {/* Tab bar + collapse toggle */}
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#0b0a17] px-2 sm:px-4">
        <div
          key={`tabs-${sceneId}`}
          className="terminal-tabs-enter flex items-center overflow-x-auto"
          role="tablist"
          aria-label="Source files"
        >
          {tabList.map((tab) => {
            const selected = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  if (sceneId === 'rose') setRoseTab(tab as RoseTab);
                  else if (sceneId === 'lily') setLilyTab(tab as LilyTab);
                  else if (sceneId === 'sakura') setSakuraTab(tab as SakuraTab);
                  else if (sceneId === 'galaxy') setGalaxyTab(tab as GalaxyTab);
                  else setFireflyTab(tab as FireflyTab);
                  setTabGeneration((n) => n + 1);
                  if (collapsed) onToggleCollapse();
                }}
                className={`font-mono-timer relative px-3 py-2 text-[11px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ff5fa8] sm:text-[12px] ${
                  selected
                    ? 'bg-[#080712] text-white/95'
                    : 'text-white/45 hover:text-white/75'
                }`}
              >
                {tab}
                {selected && (
                  <span
                    className="absolute inset-x-0 top-0 h-[1.5px] transition-colors duration-300"
                    style={{ backgroundColor: themeMeta.accentHex }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand code terminal' : 'Collapse code terminal'}
          className="font-mono-timer inline-flex min-h-[34px] items-center gap-1 px-2.5 text-[11px] whitespace-nowrap text-white/50 transition-colors hover:text-white/90 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ff5fa8]"
        >
          <span className="hidden sm:inline">{collapsed ? 'Show code' : 'Hide'}</span>
          {collapsed ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Collapsible code viewport with smooth exit-lift & decode-cascade theme transition */}
      {!collapsed && (
        <div
          key={`code-${sceneId}-${tabGeneration}`}
          data-testid="terminal-code-viewport"
          className={`terminal-code-viewport font-mono-timer h-[142px] overflow-hidden px-3 py-2 text-[10.5px] leading-[1.55] sm:h-[156px] sm:px-5 sm:text-[11.5px] ${
            isExiting ? 'terminal-code-exiting' : 'terminal-code-active'
          }`}
        >
          {/* ROSE TABS */}
          {sceneId === 'rose' && roseTab === 'languageData.json' && (
            <div className="flex flex-col">
              {visibleJsonLines.map((line, i) => {
                const isLastVisible = i === visibleJsonLines.length - 1;
                const showCaret = isLastVisible && !isComplete && !isDecoding;
                const lineProg = isDecoding
                  ? computeLineDecodeProgress(decodeProgress, i, visibleJsonLines.length)
                  : 1;

                if (line.kind === 'bracket') {
                  const txt =
                    lineProg < 0.995
                      ? scrambleCodeLine(line.raw ?? '', lineProg, line.lineNo)
                      : (line.raw ?? '');
                  return (
                    <div
                      key={`${swapGeneration}-${line.lineNo}`}
                      className="terminal-line-cascade flex items-baseline gap-3 whitespace-nowrap"
                      style={{ animationDelay: `${i * 34}ms` }}
                    >
                      <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                        {line.lineNo}
                      </span>
                      <span className="text-white/70">{txt}</span>
                    </div>
                  );
                }

                if (line.kind === 'blank') {
                  return (
                    <div
                      key={`${swapGeneration}-${line.lineNo}`}
                      className="flex items-baseline gap-3 whitespace-nowrap"
                    >
                      <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                        {line.lineNo}
                      </span>
                      <span>&nbsp;</span>
                    </div>
                  );
                }

                if (line.kind === 'comment') {
                  const full = line.raw ?? '';
                  const sliceLen = isComplete
                    ? full.length
                    : Math.max(4, Math.floor(full.length * partialFrac));
                  const sliced = full.slice(0, sliceLen);
                  const display =
                    lineProg < 0.995 ? scrambleCodeLine(sliced, lineProg, line.lineNo) : sliced;
                  return (
                    <div
                      key={`${swapGeneration}-${line.lineNo}`}
                      className="terminal-line-cascade flex items-baseline gap-3 whitespace-nowrap"
                      style={{ animationDelay: `${i * 34}ms` }}
                    >
                      <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                        {line.lineNo}
                      </span>
                      <span className="truncate text-[#69d6a0]/85">
                        {display}
                        {showCaret && (
                          <span className="ml-0.5 inline-block h-[11px] w-[5px] translate-y-[1px] bg-[#ff5fa8]" />
                        )}
                      </span>
                    </div>
                  );
                }

                const langVal = line.lang ?? '';
                const textVal = line.text ?? '';
                const rawEntry = `  { "lang": "${langVal}", "text": "${textVal}" }${line.trailingComma ? ',' : ''}`;

                if (lineProg < 0.995) {
                  return (
                    <div
                      key={`${swapGeneration}-${line.lineNo}`}
                      className="terminal-line-cascade flex items-baseline gap-3 whitespace-nowrap"
                      style={{ animationDelay: `${i * 34}ms` }}
                    >
                      <span className="w-7 shrink-0 text-right text-white/30 tabular-nums">
                        {line.lineNo}
                      </span>
                      <span className="truncate text-[#e6d7e6]/80">
                        {scrambleCodeLine(rawEntry, lineProg, line.lineNo)}
                      </span>
                    </div>
                  );
                }

                if (isLastVisible && !isComplete) {
                  const visibleChars = Math.max(
                    6,
                    Math.floor(rawEntry.length * Math.max(0.25, partialFrac)),
                  );
                  return (
                    <div
                      key={`${swapGeneration}-${line.lineNo}`}
                      className="terminal-line-cascade flex items-baseline gap-3 whitespace-nowrap"
                      style={{ animationDelay: `${i * 34}ms` }}
                    >
                      <span className="w-7 shrink-0 text-right text-white/35 tabular-nums">
                        {line.lineNo}
                      </span>
                      <span className="truncate text-[#e6d7e6]">
                        {rawEntry.slice(0, visibleChars)}
                        <span className="ml-0.5 inline-block h-[11px] w-[5px] translate-y-[1px] bg-[#ff5fa8]" />
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={`${swapGeneration}-${line.lineNo}`}
                    className="terminal-line-cascade flex items-baseline gap-3 whitespace-nowrap"
                    style={{ animationDelay: `${i * 34}ms` }}
                  >
                    <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                      {line.lineNo}
                    </span>
                    <span className="truncate">
                      <span className="text-white/45">{'  { '}</span>
                      <span className="text-[#80c8ff]">&quot;lang&quot;</span>
                      <span className="text-white/45">{': '}</span>
                      <span className="text-[#ff9cc4]">&quot;{langVal}&quot;</span>
                      <span className="text-white/45">{', '}</span>
                      <span className="text-[#80c8ff]">&quot;text&quot;</span>
                      <span className="text-white/45">{': '}</span>
                      <span className="text-[#6ef0b4]">&quot;{textVal}&quot;</span>
                      <span className="text-white/45">
                        {line.trailingComma ? ' },' : ' }'}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {sceneId === 'rose' &&
            roseTab === 'petalCoordinates.js' &&
            renderStyledCodeLines(PETAL_CODE_LINES.slice(0, 8), 0, {
              commentClass: 'text-[#69d6a0]/75',
            })}
          {sceneId === 'rose' &&
            roseTab === 'wordShaders.js' &&
            renderStyledCodeLines(SHADER_CODE_LINES.slice(0, 8), 0, { shaderMode: true })}

          {/* LILY TABS */}
          {sceneId === 'lily' &&
            lilyTab === 'lilyBouquet.ts' &&
            renderStyledCodeLines(lilyTyped.visible, lilyTyped.startIdx, {
              isLivePrimary: true,
              accentCaret: '#7ddc4a',
            })}
          {sceneId === 'lily' &&
            lilyTab === 'lilyGeometry.ts' &&
            renderStyledCodeLines(LILY_GEOMETRY_LINES.slice(0, 8), 0)}
          {sceneId === 'lily' &&
            lilyTab === 'lilyShaders.ts' &&
            renderStyledCodeLines(LILY_SHADER_LINES.slice(0, 8), 0, { shaderMode: true })}

          {/* SAKURA TABS */}
          {sceneId === 'sakura' &&
            sakuraTab === 'sakuraTree.ts' &&
            renderStyledCodeLines(sakuraTyped.visible, sakuraTyped.startIdx, {
              isLivePrimary: true,
              accentCaret: '#ff8ec2',
              commentClass: 'text-[#ffb8d9]/80',
            })}
          {sceneId === 'sakura' &&
            sakuraTab === 'petalDrift.ts' &&
            renderStyledCodeLines(SAKURA_DRIFT_LINES.slice(0, 8), 0, {
              commentClass: 'text-[#ffb8d9]/80',
            })}
          {sceneId === 'sakura' &&
            sakuraTab === 'sakuraShaders.ts' &&
            renderStyledCodeLines(SAKURA_SHADER_LINES.slice(0, 8), 0, { shaderMode: true })}

          {/* GALAXY TABS */}
          {sceneId === 'galaxy' &&
            galaxyTab === 'spiralGalaxy.ts' &&
            renderStyledCodeLines(galaxyTyped.visible, galaxyTyped.startIdx, {
              isLivePrimary: true,
              accentCaret: '#72c8ff',
              commentClass: 'text-[#72c8ff]/80',
              keywordClass: 'text-[#ffd28a]/92',
            })}
          {sceneId === 'galaxy' &&
            galaxyTab === 'nebulaField.ts' &&
            renderStyledCodeLines(GALAXY_NEBULA_LINES.slice(0, 8), 0, {
              commentClass: 'text-[#72c8ff]/80',
              keywordClass: 'text-[#ffd28a]/92',
            })}
          {sceneId === 'galaxy' &&
            galaxyTab === 'cosmosShaders.ts' &&
            renderStyledCodeLines(GALAXY_SHADER_LINES.slice(0, 8), 0, { shaderMode: true })}

          {/* FIREFLIES TABS */}
          {sceneId === 'fireflies' &&
            fireflyTab === 'fireflySwarm.ts' &&
            renderStyledCodeLines(fireflyTyped.visible, fireflyTyped.startIdx, {
              isLivePrimary: true,
              accentCaret: '#5effb8',
              commentClass: 'text-[#5effb8]/80',
              keywordClass: 'text-[#ffd966]/92',
            })}
          {sceneId === 'fireflies' &&
            fireflyTab === 'lotusGeometry.ts' &&
            renderStyledCodeLines(LOTUS_GEOMETRY_LINES.slice(0, 8), 0, {
              commentClass: 'text-[#5effb8]/80',
              keywordClass: 'text-[#ffd966]/92',
            })}
          {sceneId === 'fireflies' &&
            fireflyTab === 'biolumShaders.ts' &&
            renderStyledCodeLines(BIOLUM_SHADER_LINES.slice(0, 8), 0, { shaderMode: true })}
        </div>
      )}

      {/* Compact static status bar matching reference terminal aesthetic */}
      <div className="font-mono-timer flex items-center justify-between border-t border-white/[0.06] bg-[#06050e] px-3 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] text-[10px] text-white/40 sm:px-5">
        <div className="flex items-center gap-3 whitespace-nowrap">
          <span className="inline-flex items-center gap-1.5 text-white/60">
            <span
              className="inline-block h-[5px] w-[5px] rounded-full transition-colors duration-300"
              style={{ backgroundColor: isTransitioning ? themeMeta.accentHex : '#4dffa6' }}
              aria-hidden="true"
            />
            <span>{isTransitioning ? 'switching' : isComplete ? 'interactive' : 'live'}</span>
          </span>
          <span>{fileLanguageLabel}</span>
          <span className="hidden sm:inline">UTF-8</span>
        </div>
        <span className="tabular-nums whitespace-nowrap">
          Ln {activeLineNo}, Col {activeColNo}
        </span>
      </div>
    </section>
  );
}
