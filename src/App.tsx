import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SceneManager,
  type SceneId,
  type UnifiedFrameSnapshot,
} from './scene/SceneManager';
import { HudOverlay } from './components/HudOverlay';
import { TerminalPanel } from './components/TerminalPanel';

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

function readInitialQueryParams(): {
  initialScene: SceneId;
  initialTime: number;
  paused: boolean;
} {
  if (typeof window === 'undefined') {
    return { initialScene: 'rose', initialTime: 0, paused: false };
  }
  const params = new URLSearchParams(window.location.search);
  const rawScene = params.get('scene');
  const initialScene: SceneId = rawScene === 'lily' ? 'lily' : 'rose';
  const rawT = params.get('t');
  const parsedT = rawT !== null ? Number(rawT) : 0;
  const initialTime = Number.isFinite(parsedT) && parsedT >= 0 ? parsedT : 0;
  const paused = params.get('pause') === '1';
  return { initialScene, initialTime, paused };
}

export default function App() {
  const initialParams = useRef(readInitialQueryParams());

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<SceneManager | null>(null);

  // Direct DOM refs updated inside the animation loop (zero 60Hz React re-renders)
  const hudContainerRef = useRef<HTMLDivElement | null>(null);
  const primaryValueRef = useRef<HTMLSpanElement | null>(null);
  const secondaryValueRef = useRef<HTMLSpanElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const timerValueRef = useRef<HTMLSpanElement | null>(null);
  const captionContainerRef = useRef<HTMLDivElement | null>(null);
  const transitionVeilRef = useRef<HTMLDivElement | null>(null);

  // Transition HUD crossfade multiplier (1 = full, 0 = hidden at midpoint)
  const hudFadeMulRef = useRef(1);

  // Coarse React state
  const [ready, setReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeScene, setActiveScene] = useState<SceneId>(initialParams.current.initialScene);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [activePhase, setActivePhase] = useState<string>(
    initialParams.current.initialScene === 'rose' ? 'bud' : 'stems',
  );
  const [phaseFlags, setPhaseFlags] = useState<[boolean, boolean, boolean, boolean]>([
    true,
    false,
    false,
    false,
  ]);
  const [isComplete, setIsComplete] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [terminalCollapsed, setTerminalCollapsed] = useState(false);
  const [terminalProgress, setTerminalProgress] = useState(0);

  const lastPhaseKeyRef = useRef('');
  const lastPrimaryTextRef = useRef('');
  const lastSecondaryTextRef = useRef('');
  const lastTimerTextRef = useRef('');
  const lastTerminalUpdateMsRef = useRef(0);

  const resetDomCaches = useCallback(() => {
    lastPhaseKeyRef.current = '';
    lastPrimaryTextRef.current = '';
    lastSecondaryTextRef.current = '';
    lastTimerTextRef.current = '';
    lastTerminalUpdateMsRef.current = 0;
  }, []);

  const handleFrame = useCallback((snapshot: UnifiedFrameSnapshot) => {
    const fadeMul = hudFadeMulRef.current;

    if (hudContainerRef.current) {
      hudContainerRef.current.style.opacity = (snapshot.hudOpacity * fadeMul).toFixed(3);
    }

    const primaryText = NUMBER_FORMATTER.format(snapshot.primaryCount);
    if (primaryValueRef.current && primaryText !== lastPrimaryTextRef.current) {
      primaryValueRef.current.textContent = primaryText;
      lastPrimaryTextRef.current = primaryText;
    }

    const secondaryText = String(snapshot.secondaryCount);
    if (secondaryValueRef.current && secondaryText !== lastSecondaryTextRef.current) {
      secondaryValueRef.current.textContent = secondaryText;
      lastSecondaryTextRef.current = secondaryText;
    }

    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${snapshot.progress.toFixed(4)})`;
    }

    if (timerValueRef.current && snapshot.timerText !== lastTimerTextRef.current) {
      timerValueRef.current.textContent = snapshot.timerText;
      lastTimerTextRef.current = snapshot.timerText;
    }

    if (captionContainerRef.current) {
      captionContainerRef.current.style.opacity = (snapshot.captionOpacity * fadeMul).toFixed(3);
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

    const phaseKey = `${snapshot.sceneId}:${snapshot.activePhase}:${snapshot.phaseFlags.join(',')}:${snapshot.isComplete}`;
    if (phaseKey !== lastPhaseKeyRef.current) {
      lastPhaseKeyRef.current = phaseKey;
      setActivePhase(snapshot.activePhase);
      setPhaseFlags(snapshot.phaseFlags);
      setIsComplete(snapshot.isComplete);
    }
  }, []);

  const handleTransitionVeil = useCallback((veilOpacity: number, hudFadeMultiplier: number) => {
    hudFadeMulRef.current = hudFadeMultiplier;
    if (transitionVeilRef.current) {
      transitionVeilRef.current.style.opacity = veilOpacity.toFixed(3);
    }
    if (hudContainerRef.current && veilOpacity > 0.01) {
      hudContainerRef.current.style.opacity = hudFadeMultiplier.toFixed(3);
    }
    if (captionContainerRef.current && veilOpacity > 0.01) {
      captionContainerRef.current.style.opacity = (
        Number(captionContainerRef.current.style.opacity || 0) * hudFadeMultiplier
      ).toFixed(3);
    }
  }, []);

  const handleSceneCommitted = useCallback(
    (nextScene: SceneId) => {
      resetDomCaches();
      setActiveScene(nextScene);
      setActivePhase(nextScene === 'rose' ? 'bud' : 'stems');
      setPhaseFlags([true, false, false, false]);
      setIsComplete(false);
      setHasInteracted(false);
      setTerminalProgress(0);

      if (primaryValueRef.current) primaryValueRef.current.textContent = '0';
      if (secondaryValueRef.current) secondaryValueRef.current.textContent = '0';
      if (timerValueRef.current) timerValueRef.current.textContent = '00:00';
      if (progressFillRef.current) progressFillRef.current.style.transform = 'scaleX(0)';
      if (captionContainerRef.current) captionContainerRef.current.style.opacity = '0';
    },
    [resetDomCaches],
  );

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const { initialScene, initialTime, paused } = initialParams.current;
    const manager = new SceneManager({
      container,
      initialScene,
      initialTime,
      paused,
      onReady: () => setReady(true),
      onFrame: handleFrame,
      onFirstInteract: () => setHasInteracted(true),
      onError: (msg) => setErrorMessage(msg),
      onSceneCommitted: handleSceneCommitted,
      onTransitionStateChange: (t) => setIsTransitioning(t),
      onTransitionVeil: handleTransitionVeil,
    });

    managerRef.current = manager;
    void manager.mountInitial();

    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, [handleFrame, handleSceneCommitted, handleTransitionVeil]);

  const handleReplay = useCallback(() => {
    resetDomCaches();
    setActivePhase(activeScene === 'rose' ? 'bud' : 'stems');
    setPhaseFlags([true, false, false, false]);
    setIsComplete(false);
    setHasInteracted(false);
    setTerminalProgress(0);
    managerRef.current?.replay();
  }, [activeScene, resetDomCaches]);

  const handleSwitchScene = useCallback(() => {
    const target: SceneId = activeScene === 'rose' ? 'lily' : 'rose';
    managerRef.current?.switchTo(target);
  }, [activeScene]);

  const appState = errorMessage
    ? 'error'
    : !ready
      ? 'loading'
      : isTransitioning
        ? 'transitioning'
        : isComplete
          ? 'complete'
          : 'playing';

  const headerTitle =
    activeScene === 'rose'
      ? 'Language_of_Love — React · Three.js'
      : 'Lily_Bouquet — 3D Silk & Glyphs · Three.js';

  const headerMeta = activeScene === 'rose' ? '117 langs' : '4.8k glyphs';

  return (
    <main
      className="flex h-dvh w-screen flex-col overflow-hidden bg-[#04030a]"
      data-state={appState}
      data-scene={activeScene}
      data-phase={activePhase}
    >
      {/* Sleek studio window top bar */}
      <header className="relative z-20 flex shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#080712] px-3.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 sm:px-5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
        </div>
        <span className="font-mono-timer truncate px-2 text-[11px] tracking-[0.02em] text-white/75 sm:text-[12px]">
          {headerTitle}
        </span>
        <span className="font-mono-timer hidden text-[10.5px] text-white/35 sm:inline">
          {headerMeta}
        </span>
        <span className="w-[42px] sm:hidden" aria-hidden="true" />
      </header>

      {/* Main 3D Stage (fills remaining viewport cleanly, resizes smoothly when terminal toggles) */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#04030a]">
        <div
          ref={canvasMountRef}
          className="absolute inset-0 h-full w-full"
          aria-label={
            activeScene === 'rose'
              ? 'Language of Love interactive 3D rose'
              : 'Lily Bouquet interactive 3D glyph mosaic'
          }
        />

        {/* Soft radial transition veil crossfade (opacity driven smoothly via ref) */}
        <div
          ref={transitionVeilRef}
          style={{ opacity: 0 }}
          aria-hidden="true"
          className="scene-transition-veil pointer-events-none absolute inset-0 z-[15] will-change-[opacity]"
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
            sceneId={activeScene}
            refs={{
              hudContainer: hudContainerRef,
              primaryValue: primaryValueRef,
              secondaryValue: secondaryValueRef,
              progressFill: progressFillRef,
              timerValue: timerValueRef,
              captionContainer: captionContainerRef,
            }}
            phaseFlags={phaseFlags}
            isComplete={isComplete}
            isTransitioning={isTransitioning}
            showInteractHint={isComplete && !hasInteracted}
            onReplay={handleReplay}
            onSwitchScene={handleSwitchScene}
          />
        )}
      </div>

      {/* Synchronized collapsible live code terminal panel */}
      {!errorMessage && (
        <TerminalPanel
          sceneId={activeScene}
          progress={terminalProgress}
          isComplete={isComplete}
          collapsed={terminalCollapsed}
          onToggleCollapse={() => setTerminalCollapsed((c) => !c)}
        />
      )}
    </main>
  );
}
