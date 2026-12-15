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

export function HudOverlay({ refs, phases, isComplete, onReplay }: HudOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top Row: Left Counters HUD + Right Replay Action (after 25s) */}
      <div className="flex items-start justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-7 sm:pt-7">
        {/* Top-Left HUD */}
        <div
          ref={refs.hudContainer}
          style={{ opacity: 0 }}
          className="flex flex-col gap-3.5 transition-opacity duration-300"
          aria-live="off"
        >
          {/* Sentences counter */}
          <div className="flex flex-col">
            <span className="font-hud text-[11px] font-medium tracking-[0.06em] text-white/45">
              sentences
            </span>
            <div className="mt-0.5 flex items-baseline">
              <span
                ref={refs.sentenceValue}
                data-testid="sentences-count"
                className="font-hud text-[34px] font-bold leading-none tracking-tight text-white tabular-nums sm:text-[38px]"
              >
                0
              </span>
              <span className="font-hud ml-1.5 text-[14px] font-normal text-white/38 tabular-nums sm:text-[15px]">
                / 22,186
              </span>
            </div>
          </div>

          {/* Languages counter */}
          <div className="flex flex-col">
            <span className="font-hud text-[11px] font-medium tracking-[0.06em] text-white/45">
              languages
            </span>
            <div className="mt-0.5 flex items-baseline">
              <span
                ref={refs.languageValue}
                data-testid="languages-count"
                className="font-hud text-[34px] font-bold leading-none tracking-tight text-white tabular-nums sm:text-[38px]"
              >
                0
              </span>
              <span className="font-hud ml-1.5 text-[14px] font-normal text-white/38 tabular-nums sm:text-[15px]">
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
            className="font-hud inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-[#0b0816]/85 px-4 py-2 text-[13px] font-medium whitespace-nowrap text-white/85 transition-colors hover:border-[#ff5fa8]/55 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5fa8] active:scale-[0.98]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#ff85bf]" aria-hidden="true" />
            <span>Replay</span>
          </button>
        </div>
      </div>

      {/* Bottom Stack: Closing Quote + Full-Width Progress Strip */}
      <div className="flex flex-col">
        {/* Closing two-line italic quote fading in from ~22 s */}
        <div
          ref={refs.quoteContainer}
          data-testid="closing-quote"
          style={{ opacity: 0 }}
          className="mx-auto mb-6 w-full max-w-[94vw] px-3 text-center sm:mb-8 sm:max-w-[520px]"
        >
          <p className="font-serif-editorial text-[19px] italic leading-[1.45] tracking-[0.005em] text-[#fff6fb]/92 [text-shadow:0_2px_18px_rgba(4,3,10,0.92)] sm:text-[22px]">
            <span className="block">Love has no language,</span>
            <span className="block whitespace-nowrap">
              yet every language knows how to express it.
            </span>
          </p>
        </div>

        {/* Bottom 2px progress line + cumulative phase legend & mono timer */}
        <footer className="w-full bg-gradient-to-t from-[#04030a]/85 via-[#04030a]/45 to-transparent">
          {/* 2px full-width progress track */}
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

          {/* Legend + Right-aligned mono timer */}
          <div className="flex items-center justify-between gap-3 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3">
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
              className="font-mono-timer text-[12px] font-normal tracking-[0.04em] whitespace-nowrap text-white/78 tabular-nums sm:text-[13px]"
            >
              00:00
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
