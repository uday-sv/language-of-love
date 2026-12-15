import type { RefObject } from 'react';
import { RotateCcw } from 'lucide-react';
import type { PhaseStates } from '../scene/timeline';

export interface HudDomRefs {
  hudContainer: RefObject<HTMLDivElement | null>;
  sentenceValue: RefObject<HTMLSpanElement | null>;
  languageValue: RefObject<HTMLSpanElement | null>;
  progressFill: RefObject<HTMLDivElement | null>;
  timerValue: RefObject<HTMLSpanElement | null>;
  quoteContainer: RefObject<HTMLDivElement | null>;
}

interface HudOverlayProps {
  refs: HudDomRefs;
  phases: PhaseStates;
  isComplete: boolean;
  showInteractHint: boolean;
  onReplay: () => void;
}

const PHASE_LEGEND: ReadonlyArray<{
  id: 'bud' | 'stem' | 'bloom' | 'quote';
  label: string;
  dotColor: string;
}> = [
  { id: 'bud', label: 'bud', dotColor: '#ff5fa8' },
  { id: 'stem', label: 'stem', dotColor: '#4dffa6' },
  { id: 'bloom', label: 'bloom', dotColor: '#ff7bb8' },
  { id: 'quote', label: 'quote', dotColor: '#ffd4be' },
];

export function HudOverlay({
  refs,
  phases,
  isComplete,
  showInteractHint,
  onReplay,
}: HudOverlayProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
      {/* Top Row: Left Counters HUD + Right Replay Action (after 25s) */}
      <div className="flex items-start justify-between px-4 pt-3.5 sm:px-6 sm:pt-5">
        {/* Top-Left HUD */}
        <div
          ref={refs.hudContainer}
          style={{ opacity: 0 }}
          className="flex flex-col gap-2.5 transition-opacity duration-300 sm:gap-3"
          aria-live="off"
        >
          {/* Sentences counter */}
          <div className="flex flex-col">
            <span className="font-hud text-[10.5px] font-medium tracking-[0.06em] text-white/48">
              sentences
            </span>
            <div className="mt-0.5 flex items-baseline">
              <span
                ref={refs.sentenceValue}
                data-testid="sentences-count"
                className="font-hud text-[30px] font-bold leading-none tracking-tight text-white tabular-nums sm:text-[36px]"
              >
                0
              </span>
              <span className="font-hud ml-1.5 text-[13px] font-normal text-white/38 tabular-nums sm:text-[14px]">
                / 22,186
              </span>
            </div>
          </div>

          {/* Languages counter */}
          <div className="flex flex-col">
            <span className="font-hud text-[10.5px] font-medium tracking-[0.06em] text-white/48">
              languages
            </span>
            <div className="mt-0.5 flex items-baseline">
              <span
                ref={refs.languageValue}
                data-testid="languages-count"
                className="font-hud text-[30px] font-bold leading-none tracking-tight text-white tabular-nums sm:text-[36px]"
              >
                0
              </span>
              <span className="font-hud ml-1.5 text-[13px] font-normal text-white/38 tabular-nums sm:text-[14px]">
                / 117
              </span>
            </div>
          </div>
        </div>

        {/* Unobtrusive Replay button after sequence completes at 25s */}
        <div
          className={`transition-opacity duration-500 ${
            isComplete ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={onReplay}
            disabled={!isComplete}
            aria-label="Replay"
            className="font-hud inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-[#0b0816]/88 px-3.5 py-2 text-[12.5px] font-medium whitespace-nowrap text-white/85 transition-colors hover:border-[#ff5fa8]/55 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5fa8] active:scale-[0.98]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#ff85bf]" aria-hidden="true" />
            <span>Replay</span>
          </button>
        </div>
      </div>

      {/* Bottom Stack inside 3D Viewport: Closing Quote + Subtle Touch Hint + Progress Strip */}
      <div className="flex flex-col">
        {/* Closing two-line italic quote fading in from ~22 s */}
        <div
          ref={refs.quoteContainer}
          data-testid="closing-quote"
          style={{ opacity: 0 }}
          className="mx-auto mb-2.5 w-full max-w-[94vw] px-3 text-center sm:mb-4 sm:max-w-[520px]"
        >
          <p className="font-serif-editorial text-[18px] italic leading-[1.4] tracking-[0.005em] text-[#fff6fb]/92 [text-shadow:0_2px_18px_rgba(4,3,10,0.95)] sm:text-[21px]">
            <span className="block">Love has no language,</span>
            <span className="block whitespace-nowrap">
              yet every language knows how to express it.
            </span>
          </p>
        </div>

        {/* Quiet post-25s touch hint that fades out on first drag/touch */}
        <div
          className={`mb-2 text-center transition-opacity duration-700 ${
            showInteractHint ? 'opacity-65' : 'opacity-0'
          }`}
          aria-hidden={!showInteractHint}
        >
          <span className="font-mono-timer text-[10px] tracking-[0.08em] text-white/55">
            drag or pinch to orbit
          </span>
        </div>

        {/* Bottom 2px progress line + cumulative phase legend & mono timer */}
        <div className="w-full bg-gradient-to-t from-[#04030a]/90 via-[#04030a]/45 to-transparent">
          <div className="h-[2px] w-full overflow-hidden bg-white/12">
            <div
              ref={refs.progressFill}
              data-testid="progress-fill"
              style={{
                transform: 'scaleX(0)',
                background:
                  'linear-gradient(90deg, #e03a7e 0%, #ff5fa8 55%, #ff9cc4 100%)',
              }}
              className="h-full w-full origin-left will-change-transform"
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-2 sm:px-6 sm:py-2.5">
            <div
              className="flex items-center gap-3.5 sm:gap-5"
              aria-label="Sequence phases"
            >
              {PHASE_LEGEND.map((item) => {
                const lit = phases[item.id];
                return (
                  <span
                    key={item.id}
                    data-phase-item={item.id}
                    data-lit={lit ? 'true' : 'false'}
                    className={`font-hud inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.04em] whitespace-nowrap transition-opacity duration-500 sm:text-[12px] ${
                      lit ? 'opacity-100 text-white/90' : 'opacity-30 text-white/75'
                    }`}
                  >
                    <span
                      className="inline-block h-[6px] w-[6px] shrink-0 rounded-full"
                      style={{ backgroundColor: item.dotColor }}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                );
              })}
            </div>

            <span
              ref={refs.timerValue}
              data-testid="timeline-timer"
              className="font-mono-timer text-[11.5px] font-normal tracking-[0.04em] whitespace-nowrap text-white/78 tabular-nums sm:text-[12.5px]"
            >
              00:00
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
