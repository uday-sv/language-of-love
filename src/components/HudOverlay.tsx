import type { RefObject } from 'react';
import { RotateCcw } from 'lucide-react';
import type { SceneId } from '../scene/SceneManager';
import { SceneSwitchButton } from './SceneSwitchButton';

export interface HudDomRefs {
  hudContainer: RefObject<HTMLDivElement | null>;
  primaryValue: RefObject<HTMLSpanElement | null>;
  secondaryValue: RefObject<HTMLSpanElement | null>;
  progressFill: RefObject<HTMLDivElement | null>;
  timerValue: RefObject<HTMLSpanElement | null>;
  captionContainer: RefObject<HTMLDivElement | null>;
}

interface HudOverlayProps {
  sceneId: SceneId;
  refs: HudDomRefs;
  phaseFlags: [boolean, boolean, boolean, boolean];
  isComplete: boolean;
  isTransitioning: boolean;
  showInteractHint: boolean;
  onReplay: () => void;
  onSelectScene: (sceneId: SceneId) => void;
}

interface PhaseLegendItem {
  id: string;
  label: string;
  dotColor: string;
}

interface SceneHudConfig {
  primaryLabel: string;
  primaryTotal: string;
  secondaryLabel: string;
  secondaryTotal: string;
  progressGradient: string;
  interactHint: string;
  phases: readonly [PhaseLegendItem, PhaseLegendItem, PhaseLegendItem, PhaseLegendItem];
}

const SCENE_HUD_CONFIG: Record<SceneId, SceneHudConfig> = {
  rose: {
    primaryLabel: 'sentences',
    primaryTotal: '/ 22,186',
    secondaryLabel: 'languages',
    secondaryTotal: '/ 117',
    progressGradient: 'linear-gradient(90deg, #e03a7e 0%, #ff5fa8 55%, #ff9cc4 100%)',
    interactHint: 'drag or pinch to orbit',
    phases: [
      { id: 'bud', label: 'bud', dotColor: '#ff5fa8' },
      { id: 'stem', label: 'stem', dotColor: '#4dffa6' },
      { id: 'bloom', label: 'bloom', dotColor: '#ff7bb8' },
      { id: 'quote', label: 'quote', dotColor: '#ffd4be' },
    ],
  },
  lily: {
    primaryLabel: 'glyphs',
    primaryTotal: '/ 4,800',
    secondaryLabel: 'blooms',
    secondaryTotal: '/ 8',
    progressGradient: 'linear-gradient(90deg, #7ddc4a 0%, #ff6b9d 52%, #ffd76a 100%)',
    interactHint: 'drag to gently tilt',
    phases: [
      { id: 'stems', label: 'stems', dotColor: '#7ddc4a' },
      { id: 'leaves', label: 'leaves', dotColor: '#4dffa6' },
      { id: 'buds', label: 'buds', dotColor: '#e06b88' },
      { id: 'bloom', label: 'bloom', dotColor: '#ffd76a' },
    ],
  },
  sakura: {
    primaryLabel: 'petals',
    primaryTotal: '/ 1,500',
    secondaryLabel: 'blossoms',
    secondaryTotal: '/ 120',
    progressGradient: 'linear-gradient(90deg, #d85a98 0%, #ff8ec2 52%, #ffe3ef 100%)',
    interactHint: 'drag to drift the breeze',
    phases: [
      { id: 'bough', label: 'bough', dotColor: '#c284b0' },
      { id: 'moon', label: 'moon', dotColor: '#f6e4ef' },
      { id: 'blossom', label: 'blossom', dotColor: '#ff8ec2' },
      { id: 'drift', label: 'drift', dotColor: '#ffd4e6' },
    ],
  },
  galaxy: {
    primaryLabel: 'stars',
    primaryTotal: '/ 18,000',
    secondaryLabel: 'spiral arms',
    secondaryTotal: '/ 5',
    progressGradient: 'linear-gradient(90deg, #ffd28a 0%, #ff74b0 48%, #72c8ff 100%)',
    interactHint: 'drag or pinch to explore',
    phases: [
      { id: 'core', label: 'core', dotColor: '#ffd28a' },
      { id: 'arms', label: 'arms', dotColor: '#ff74b0' },
      { id: 'nebula', label: 'nebula', dotColor: '#a87dff' },
      { id: 'orbit', label: 'orbit', dotColor: '#72c8ff' },
    ],
  },
  fireflies: {
    primaryLabel: 'fireflies',
    primaryTotal: '/ 420',
    secondaryLabel: 'petals',
    secondaryTotal: '/ 24',
    progressGradient: 'linear-gradient(90deg, #4df5c8 0%, #ffd966 55%, #ff8ec6 100%)',
    interactHint: 'drag or pinch to orbit',
    phases: [
      { id: 'ripples', label: 'ripples', dotColor: '#4df5c8' },
      { id: 'lotus', label: 'lotus', dotColor: '#ff90c6' },
      { id: 'glow', label: 'glow', dotColor: '#ffd966' },
      { id: 'fireflies', label: 'fireflies', dotColor: '#7dffd0' },
    ],
  },
};

export function HudOverlay({
  sceneId,
  refs,
  phaseFlags,
  isComplete,
  isTransitioning,
  showInteractHint,
  onReplay,
  onSelectScene,
}: HudOverlayProps) {
  const cfg = SCENE_HUD_CONFIG[sceneId];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
      {/* Top Row: Left Counters HUD + Right Theme Switch Pill & Replay Action */}
      <div className="flex items-start justify-between gap-3 px-4 pt-3.5 sm:px-6 sm:pt-5">
        {/* Top-Left HUD */}
        <div
          ref={refs.hudContainer}
          style={{ opacity: 0 }}
          className="flex flex-col gap-2.5 transition-opacity duration-300 sm:gap-3"
          aria-live="off"
        >
          {/* Primary counter */}
          <div className="flex flex-col">
            <span
              data-testid="primary-counter-label"
              className="font-hud text-[10.5px] font-medium tracking-[0.06em] text-white/48"
            >
              {cfg.primaryLabel}
            </span>
            <div className="mt-0.5 flex items-baseline whitespace-nowrap">
              <span
                ref={refs.primaryValue}
                data-testid="sentences-count"
                className={`font-hud font-bold leading-none tracking-tight text-white tabular-nums ${
                  sceneId === 'rose'
                    ? 'text-[30px] sm:text-[36px]'
                    : 'text-[26px] sm:text-[34px]'
                }`}
              >
                0
              </span>
              <span className="font-hud ml-1.5 text-[12.5px] font-normal text-white/38 tabular-nums sm:text-[14px]">
                {cfg.primaryTotal}
              </span>
            </div>
          </div>

          {/* Secondary counter */}
          <div className="flex flex-col">
            <span
              data-testid="secondary-counter-label"
              className="font-hud text-[10.5px] font-medium tracking-[0.06em] text-white/48"
            >
              {cfg.secondaryLabel}
            </span>
            <div className="mt-0.5 flex items-baseline whitespace-nowrap">
              <span
                ref={refs.secondaryValue}
                data-testid="languages-count"
                className={`font-hud font-bold leading-none tracking-tight text-white tabular-nums ${
                  sceneId === 'rose'
                    ? 'text-[30px] sm:text-[36px]'
                    : 'text-[26px] sm:text-[34px]'
                }`}
              >
                0
              </span>
              <span className="font-hud ml-1.5 text-[12.5px] font-normal text-white/38 tabular-nums sm:text-[14px]">
                {cfg.secondaryTotal}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right Actions: Theme Pill always anchored top-right, Replay fades in cleanly beside/below */}
        <div className="flex flex-col items-end gap-2 sm:flex-row-reverse sm:items-center sm:gap-2.5">
          <SceneSwitchButton
            activeScene={sceneId}
            disabled={isTransitioning}
            onSelectScene={onSelectScene}
          />

          <div
            className={`transition-opacity duration-500 ${
              isComplete && !isTransitioning
                ? 'pointer-events-auto opacity-100'
                : 'pointer-events-none opacity-0'
            }`}
          >
            <button
              type="button"
              onClick={onReplay}
              disabled={!isComplete || isTransitioning}
              aria-label="Replay"
              className="font-hud inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b0816]/88 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-white/85 transition-colors hover:border-[#ff5fa8]/55 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5fa8] active:scale-[0.98] sm:min-h-[36px] sm:gap-2 sm:px-3 sm:py-1.5 sm:text-[12px]"
            >
              <RotateCcw className="h-3 w-3 text-[#ff85bf] sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Replay</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Stack inside 3D Viewport: Closing Caption + Subtle Touch Hint + Progress Strip */}
      <div className="flex flex-col">
        {/* Closing editorial caption */}
        <div
          ref={refs.captionContainer}
          data-testid="closing-quote"
          style={{ opacity: 0 }}
          className="mx-auto mb-2.5 w-full max-w-[94vw] px-3 text-center transition-opacity duration-300 sm:mb-4 sm:max-w-[540px]"
        >
          {sceneId === 'rose' && (
            <p className="font-serif-editorial text-[18px] italic leading-[1.4] tracking-[0.005em] text-[#fff6fb]/92 [text-shadow:0_2px_18px_rgba(4,3,10,0.95)] sm:text-[21px]">
              <span className="block">Love has no language,</span>
              <span className="block whitespace-nowrap">
                yet every language knows how to express it.
              </span>
            </p>
          )}
          {sceneId === 'lily' && (
            <p className="font-serif-editorial text-balance text-[18px] leading-[1.38] tracking-[0.01em] text-[#fff3c4] [text-shadow:0_2px_18px_rgba(4,3,10,0.95)] sm:text-[22px]">
              <span>Who needs flowers</span>{' '}
              <span className="whitespace-nowrap">
                when <em className="italic">you</em> can code them?
              </span>
            </p>
          )}
          {sceneId === 'sakura' && (
            <p className="font-serif-editorial text-balance text-[18px] italic leading-[1.4] tracking-[0.008em] text-[#ffedf6]/95 [text-shadow:0_2px_18px_rgba(4,3,10,0.98),0_0_8px_rgba(4,3,10,0.9)] sm:text-[22px]">
              Even the briefest bloom leaves spring in the air.
            </p>
          )}
          {sceneId === 'galaxy' && (
            <p className="font-serif-editorial text-balance text-[18px] italic leading-[1.4] tracking-[0.008em] text-[#eaf5ff]/95 [text-shadow:0_2px_18px_rgba(4,3,10,0.98),0_0_8px_rgba(4,3,10,0.9)] sm:text-[22px]">
              Every atom in you was forged inside a star.
            </p>
          )}
          {sceneId === 'fireflies' && (
            <p className="font-serif-editorial text-balance text-[18px] italic leading-[1.4] tracking-[0.008em] text-[#e8fff5]/95 [text-shadow:0_2px_18px_rgba(4,3,10,0.98),0_0_8px_rgba(4,3,10,0.9)] sm:text-[22px]">
              Still water holds the quietest light.
            </p>
          )}
        </div>

        {/* Quiet post-sequence touch hint that fades out on first drag/touch */}
        <div
          className={`mb-2 text-center transition-opacity duration-700 ${
            showInteractHint && !isTransitioning ? 'opacity-65' : 'opacity-0'
          }`}
          aria-hidden={!showInteractHint || isTransitioning}
        >
          <span className="font-mono-timer text-[10px] tracking-[0.08em] text-white/55">
            {cfg.interactHint}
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
                background: cfg.progressGradient,
              }}
              className="h-full w-full origin-left will-change-transform"
            />
          </div>

          <div
            className={`flex items-center justify-between gap-3 px-4 py-2 transition-opacity duration-300 sm:px-6 sm:py-2.5 ${
              isTransitioning ? 'opacity-40' : 'opacity-100'
            }`}
          >
            <div
              className="flex items-center gap-3.5 sm:gap-5"
              aria-label="Sequence phases"
            >
              {cfg.phases.map((item, idx) => {
                const lit = phaseFlags[idx];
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
