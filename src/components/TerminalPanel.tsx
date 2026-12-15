import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { LANGUAGES } from '../data/languageData';
import type { SceneId } from '../scene/SceneManager';

type RoseTab = 'languageData.json' | 'petalCoordinates.js' | 'wordShaders.js';
type LilyTab = 'lilyBouquet.ts' | 'lilyGeometry.ts' | 'lilyShaders.ts';

interface TerminalPanelProps {
  sceneId: SceneId;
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

export function TerminalPanel({
  sceneId,
  progress,
  isComplete,
  collapsed,
  onToggleCollapse,
}: TerminalPanelProps) {
  const [roseTab, setRoseTab] = useState<RoseTab>('languageData.json');
  const [lilyTab, setLilyTab] = useState<LilyTab>('lilyBouquet.ts');

  // Precompute all 121 formatted JSON lines once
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

  // Compute how far the live auto-typer has progressed along the 121 lines (rose) or 12 lines (lily)
  const clampedP = Math.max(0, Math.min(1, progress));
  const totalLines = jsonLines.length;
  const continuousLine = isComplete ? totalLines : 1 + clampedP * (totalLines - 1);
  const currentLineCount = Math.max(2, Math.min(totalLines, Math.floor(continuousLine)));
  const partialFrac = isComplete ? 1 : continuousLine - Math.floor(continuousLine);

  const windowSize = 8;
  const startIdx = Math.max(0, currentLineCount - windowSize);
  const visibleJsonLines = jsonLines.slice(startIdx, currentLineCount);

  // Lily Bouquet auto-typer window
  const lilyTotal = LILY_BOUQUET_LINES.length;
  const lilyCont = isComplete ? lilyTotal : 1 + clampedP * (lilyTotal - 1);
  const lilyLineCount = Math.max(2, Math.min(lilyTotal, Math.floor(lilyCont)));
  const lilyStartIdx = Math.max(0, lilyLineCount - windowSize);
  const visibleLilyLines = LILY_BOUQUET_LINES.slice(lilyStartIdx, lilyLineCount);

  const activeTab = sceneId === 'rose' ? roseTab : lilyTab;
  const tabList: readonly string[] =
    sceneId === 'rose'
      ? (['languageData.json', 'petalCoordinates.js', 'wordShaders.js'] as const)
      : (['lilyBouquet.ts', 'lilyGeometry.ts', 'lilyShaders.ts'] as const);

  const activeLineNo =
    sceneId === 'rose'
      ? roseTab === 'languageData.json'
        ? currentLineCount
        : roseTab === 'petalCoordinates.js'
          ? PETAL_CODE_LINES.length
          : SHADER_CODE_LINES.length
      : lilyTab === 'lilyBouquet.ts'
        ? lilyLineCount
        : lilyTab === 'lilyGeometry.ts'
          ? LILY_GEOMETRY_LINES.length
          : LILY_SHADER_LINES.length;

  const activeColNo =
    activeTab === 'languageData.json'
      ? Math.max(1, Math.round(partialFrac * 44) + 2)
      : 28;

  const fileLanguageLabel =
    activeTab === 'languageData.json'
      ? 'JSON'
      : activeTab.endsWith('.ts')
        ? 'TypeScript'
        : 'JavaScript';

  return (
    <section
      aria-label="Live code terminal"
      className="relative z-20 shrink-0 border-t border-white/10 bg-[#080712] text-[#d6d4e6]"
    >
      {/* Tab bar + collapse toggle */}
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#0b0a17] px-2 sm:px-4">
        <div className="flex items-center overflow-x-auto" role="tablist" aria-label="Source files">
          {tabList.map((tab) => {
            const selected = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  if (sceneId === 'rose') {
                    setRoseTab(tab as RoseTab);
                  } else {
                    setLilyTab(tab as LilyTab);
                  }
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
                    className={`absolute inset-x-0 top-0 h-[1.5px] ${
                      sceneId === 'rose' ? 'bg-[#ff5fa8]' : 'bg-[#7ddc4a]'
                    }`}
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

      {/* Collapsible code viewport */}
      {!collapsed && (
        <div className="font-mono-timer h-[142px] overflow-hidden px-3 py-2 text-[10.5px] leading-[1.55] sm:h-[156px] sm:px-5 sm:text-[11.5px]">
          {sceneId === 'lily' && lilyTab === 'lilyBouquet.ts' && (
            <div className="flex flex-col">
              {visibleLilyLines.map((line, idx) => {
                const lineNo = lilyStartIdx + idx + 1;
                const isLast = idx === visibleLilyLines.length - 1 && !isComplete;
                return (
                  <div key={lineNo} className="flex items-baseline gap-3 whitespace-nowrap">
                    <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                      {lineNo}
                    </span>
                    <span
                      className={`truncate ${
                        line.trim().startsWith('//')
                          ? 'text-[#7ddc4a]/85'
                          : line.includes('const ')
                            ? 'text-[#ff9cc4]/90'
                            : 'text-[#e8e3f5]/85'
                      }`}
                    >
                      {line}
                      {isLast && (
                        <span className="ml-0.5 inline-block h-[11px] w-[5px] translate-y-[1px] bg-[#7ddc4a]" />
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {sceneId === 'lily' && lilyTab === 'lilyGeometry.ts' && (
            <div className="flex flex-col">
              {LILY_GEOMETRY_LINES.slice(0, 8).map((line, idx) => (
                <div key={idx} className="flex items-baseline gap-3 whitespace-nowrap">
                  <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                    {idx + 1}
                  </span>
                  <span
                    className={`truncate ${
                      line.trim().startsWith('//')
                        ? 'text-[#7ddc4a]/80'
                        : line.includes('const ') || line.includes('export ')
                          ? 'text-[#ff9cc4]/90'
                          : 'text-white/78'
                    }`}
                  >
                    {line}
                  </span>
                </div>
              ))}
            </div>
          )}

          {sceneId === 'lily' && lilyTab === 'lilyShaders.ts' && (
            <div className="flex flex-col">
              {LILY_SHADER_LINES.slice(0, 8).map((line, idx) => (
                <div key={idx} className="flex items-baseline gap-3 whitespace-nowrap">
                  <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                    {idx + 1}
                  </span>
                  <span
                    className={`truncate ${
                      line.includes('uniform') || line.includes('attribute')
                        ? 'text-[#80c8ff]/90'
                        : line.includes('gl_Position') || line.includes('void main')
                          ? 'text-[#ff9cc4]/90'
                          : 'text-[#6ef0b4]/85'
                    }`}
                  >
                    {line}
                  </span>
                </div>
              ))}
            </div>
          )}

          {sceneId === 'rose' && roseTab === 'languageData.json' && (
            <div className="flex flex-col">
              {visibleJsonLines.map((line, i) => {
                const isLastVisible = i === visibleJsonLines.length - 1;
                const showCaret = isLastVisible && !isComplete;

                if (line.kind === 'bracket') {
                  return (
                    <div key={line.lineNo} className="flex items-baseline gap-3 whitespace-nowrap">
                      <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                        {line.lineNo}
                      </span>
                      <span className="text-white/70">{line.raw}</span>
                    </div>
                  );
                }

                if (line.kind === 'blank') {
                  return (
                    <div key={line.lineNo} className="flex items-baseline gap-3 whitespace-nowrap">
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
                  return (
                    <div key={line.lineNo} className="flex items-baseline gap-3 whitespace-nowrap">
                      <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                        {line.lineNo}
                      </span>
                      <span className="truncate text-[#69d6a0]/85">
                        {full.slice(0, sliceLen)}
                        {showCaret && (
                          <span className="ml-0.5 inline-block h-[11px] w-[5px] translate-y-[1px] bg-[#ff5fa8]" />
                        )}
                      </span>
                    </div>
                  );
                }

                // Regular JSON language entry with live character typing on the active line
                const langVal = line.lang ?? '';
                const textVal = line.text ?? '';
                const rawEntry = `  { "lang": "${langVal}", "text": "${textVal}" }${line.trailingComma ? ',' : ''}`;

                if (isLastVisible && !isComplete) {
                  const visibleChars = Math.max(6, Math.floor(rawEntry.length * Math.max(0.25, partialFrac)));
                  return (
                    <div key={line.lineNo} className="flex items-baseline gap-3 whitespace-nowrap">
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
                  <div key={line.lineNo} className="flex items-baseline gap-3 whitespace-nowrap">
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

          {activeTab === 'petalCoordinates.js' && (
            <div className="flex flex-col">
              {PETAL_CODE_LINES.slice(0, 8).map((line, idx) => (
                <div key={idx} className="flex items-baseline gap-3 whitespace-nowrap">
                  <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                    {idx + 1}
                  </span>
                  <span
                    className={`truncate ${
                      line.trim().startsWith('//')
                        ? 'text-[#69d6a0]/75'
                        : line.includes('function') || line.includes('const') || line.includes('return')
                          ? 'text-[#ff9cc4]/90'
                          : 'text-white/75'
                    }`}
                  >
                    {line || '\u00A0'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'wordShaders.js' && (
            <div className="flex flex-col">
              {SHADER_CODE_LINES.slice(0, 8).map((line, idx) => (
                <div key={idx} className="flex items-baseline gap-3 whitespace-nowrap">
                  <span className="w-7 shrink-0 text-right text-white/25 tabular-nums">
                    {idx + 1}
                  </span>
                  <span
                    className={`truncate ${
                      line.includes('uniform') || line.includes('attribute')
                        ? 'text-[#80c8ff]/90'
                        : line.includes('gl_Position') || line.includes('void main')
                          ? 'text-[#ff9cc4]/90'
                          : 'text-[#6ef0b4]/85'
                    }`}
                  >
                    {line || '\u00A0'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Compact static status bar matching reference terminal aesthetic */}
      <div className="font-mono-timer flex items-center justify-between border-t border-white/[0.06] bg-[#06050e] px-3 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] text-[10px] text-white/40 sm:px-5">
        <div className="flex items-center gap-3 whitespace-nowrap">
          <span className="inline-flex items-center gap-1.5 text-white/60">
            <span
              className="inline-block h-[5px] w-[5px] rounded-full bg-[#4dffa6]"
              aria-hidden="true"
            />
            <span>{isComplete ? 'interactive' : 'live'}</span>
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
