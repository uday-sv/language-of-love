import { useCallback, useEffect, useRef, useState } from 'react';
import { RoseExperience } from './scene/RoseExperience';
import { HudOverlay } from './components/HudOverlay';
import { TerminalPanel } from './components/TerminalPanel';
import type { PhaseStates, TimelineSnapshot } from './scene/timeline';

const INITIAL_PHASES: PhaseStates = {
  bud: true,
  stem: false,
  bloom: false,
  quote: false,
  active: 'bud',
};

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

function readInitialQueryParams(): { initialTime: number; paused: boolean } {
  if (typeof window === 'undefined') return { initialTime: 0, paused: false };
  const params = new URLSearchParams(window.location.search);
  const rawT = params.get('t');
  const parsedT = rawT !== null ? Number(rawT) : 0;
  const initialTime = Number.isFinite(parsedT) && parsedT >= 0 ? parsedT : 0;
  const paused = params.get('pause') === '1';
  return { initialTime, paused };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const experienceRef = useRef<RoseExperience | null>(null);

  // Direct DOM refs updated inside the animation loop (zero 60Hz React re-renders)
  const hudContainerRef = useRef<HTMLDivElement | null>(null);
  const sentenceValueRef = useRef<HTMLSpanElement | null>(null);
  const languageValueRef = useRef<HTMLSpanElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const timerValueRef = useRef<HTMLSpanElement | null>(null);
  const quoteContainerRef = useRef<HTMLDivElement | null>(null);

  // Coarse React state
  const [ready, setReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [phases, setPhases] = useState<PhaseStates>(INITIAL_PHASES);
  const [isComplete, setIsComplete] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [terminalCollapsed, setTerminalCollapsed] = useState(false);
  const [terminalProgress, setTerminalProgress] = useState(0);

  const lastPhaseKeyRef = useRef('bud:false');
  const lastSentenceTextRef = useRef('');
  const lastLanguageTextRef = useRef('');
  const lastTimerTextRef = useRef('');
  const lastTerminalUpdateMsRef = useRef(0);

  const handleFrame = useCallback((snapshot: TimelineSnapshot) => {
    if (hudContainerRef.current) {
      hudContainerRef.current.style.opacity = snapshot.hudOpacity.toFixed(3);
    }

    const sentenceText = NUMBER_FORMATTER.format(snapshot.sentenceCount);
    if (sentenceValueRef.current && sentenceText !== lastSentenceTextRef.current) {
      sentenceValueRef.current.textContent = sentenceText;
      lastSentenceTextRef.current = sentenceText;
    }

    const languageText = String(snapshot.languageCount);
    if (languageValueRef.current && languageText !== lastLanguageTextRef.current) {
      languageValueRef.current.textContent = languageText;
      lastLanguageTextRef.current = languageText;
    }

    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${snapshot.progress.toFixed(4)})`;
    }

    if (timerValueRef.current && snapshot.timerText !== lastTimerTextRef.current) {
      timerValueRef.current.textContent = snapshot.timerText;
      lastTimerTextRef.current = snapshot.timerText;
    }

    if (quoteContainerRef.current) {
      quoteContainerRef.current.style.opacity = snapshot.quoteOpacity.toFixed(3);
    }

    // Throttle terminal auto-typer React updates cleanly to ~8Hz (zero jitter on canvas)
    const nowMs = performance.now();
    if (
      nowMs - lastTerminalUpdateMsRef.current >= 120 ||
      snapshot.isComplete ||
      snapshot.progress === 0
    ) {
      lastTerminalUpdateMsRef.current = nowMs;
      setTerminalProgress((prev) =>
        Math.abs(prev - snapshot.progress) > 0.002 || snapshot.isComplete
          ? snapshot.progress
          : prev,
      );
    }

    const phaseKey = `${snapshot.phases.active}:${snapshot.isComplete}`;
    if (phaseKey !== lastPhaseKeyRef.current) {
      lastPhaseKeyRef.current = phaseKey;
      setPhases(snapshot.phases);
      setIsComplete(snapshot.isComplete);
    }
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const { initialTime, paused } = readInitialQueryParams();
    const experience = new RoseExperience({
      container,
      initialTime,
      paused,
      onReady: () => setReady(true),
      onFrame: handleFrame,
      onFirstInteract: () => setHasInteracted(true),
      onError: (msg) => setErrorMessage(msg),
    });

    experienceRef.current = experience;
    void experience.init();

    return () => {
      experience.dispose();
      experienceRef.current = null;
    };
  }, [handleFrame]);

  const handleReplay = useCallback(() => {
    lastPhaseKeyRef.current = 'bud:false';
    lastSentenceTextRef.current = '';
    lastLanguageTextRef.current = '';
    lastTimerTextRef.current = '';
    lastTerminalUpdateMsRef.current = 0;
    setPhases(INITIAL_PHASES);
    setIsComplete(false);
    setHasInteracted(false);
    setTerminalProgress(0);
    experienceRef.current?.replay();
  }, []);

  const appState = errorMessage ? 'error' : !ready ? 'loading' : isComplete ? 'complete' : 'playing';

  return (
    <main
      className="flex h-dvh w-screen flex-col overflow-hidden bg-[#04030a]"
      data-state={appState}
      data-phase={phases.active}
    >
      {/* Sleek studio window top bar inspired by the reference preview */}
      <header className="relative z-20 flex shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#080712] px-3.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
        </div>
        <span className="font-mono-timer truncate px-2 text-[11px] tracking-[0.02em] text-white/75 sm:text-[12px]">
          Language_of_Love — React · Three.js
        </span>
        <span className="font-mono-timer hidden text-[10.5px] text-white/35 sm:inline">
          117 langs
        </span>
        <span className="w-[42px] sm:hidden" aria-hidden="true" />
      </header>

      {/* Main 3D Stage (fills remaining viewport cleanly, resizes smoothly when terminal toggles) */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#04030a]">
        <div
          ref={canvasMountRef}
          className="absolute inset-0 h-full w-full"
          aria-label="Language of Love interactive 3D rose"
        />

        {errorMessage && (
          <div className="relative z-20 flex h-full w-full flex-col items-center justify-center px-6 text-center">
            <h1 className="font-serif-editorial text-3xl italic text-[#ff9cc4]">
              Language of Love
            </h1>
            <p className="font-hud mt-3 max-w-sm text-sm text-white/70">{errorMessage}</p>
          </div>
        )}

        {!errorMessage && (
          <HudOverlay
            refs={{
              hudContainer: hudContainerRef,
              sentenceValue: sentenceValueRef,
              languageValue: languageValueRef,
              progressFill: progressFillRef,
              timerValue: timerValueRef,
              quoteContainer: quoteContainerRef,
            }}
            phases={phases}
            isComplete={isComplete}
            showInteractHint={isComplete && !hasInteracted}
            onReplay={handleReplay}
          />
        )}
      </div>

      {/* Synchronized collapsible live code terminal panel */}
      {!errorMessage && (
        <TerminalPanel
          progress={terminalProgress}
          isComplete={isComplete}
          collapsed={terminalCollapsed}
          onToggleCollapse={() => setTerminalCollapsed((c) => !c)}
        />
      )}
    </main>
  );
}
