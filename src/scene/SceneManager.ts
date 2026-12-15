import { RoseExperience } from './RoseExperience';
import {
  LilyBouquetExperience,
  preloadLilyBouquetAssets,
} from './LilyBouquetExperience';
import type { TimelineSnapshot } from './timeline';
import { easeInOutCubic, type LilyTimelineSnapshot } from './lilyTimeline';

export type SceneId = 'rose' | 'lily';

export interface UnifiedFrameSnapshot {
  sceneId: SceneId;
  time: number;
  progress: number; // 0..1
  isComplete: boolean;
  hudOpacity: number;
  primaryCount: number; // sentences (rose) or glyphs (lily)
  secondaryCount: number; // languages (rose) or blooms (lily)
  timerText: string;
  captionOpacity: number;
  activePhase: string;
  phaseFlags: [boolean, boolean, boolean, boolean];
}

export interface SceneManagerOptions {
  container: HTMLElement;
  initialScene?: SceneId;
  initialTime?: number;
  paused?: boolean;
  onReady?: () => void;
  onFrame?: (snapshot: UnifiedFrameSnapshot) => void;
  onFirstInteract?: () => void;
  onError?: (message: string) => void;
  onSceneCommitted?: (sceneId: SceneId) => void;
  onTransitionStateChange?: (transitioning: boolean) => void;
  onTransitionVeil?: (veilOpacity: number, hudFadeMultiplier: number) => void;
}

const TRANSITION_DURATION_MS = 1600;
const REDUCED_TRANSITION_MS = 220;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function adaptRoseSnapshot(s: TimelineSnapshot): UnifiedFrameSnapshot {
  return {
    sceneId: 'rose',
    time: s.time,
    progress: s.progress,
    isComplete: s.isComplete,
    hudOpacity: s.hudOpacity,
    primaryCount: s.sentenceCount,
    secondaryCount: s.languageCount,
    timerText: s.timerText,
    captionOpacity: s.quoteOpacity,
    activePhase: s.phases.active,
    phaseFlags: [s.phases.bud, s.phases.stem, s.phases.bloom, s.phases.quote],
  };
}

function adaptLilySnapshot(s: LilyTimelineSnapshot): UnifiedFrameSnapshot {
  return {
    sceneId: 'lily',
    time: s.time,
    progress: s.progress,
    isComplete: s.isComplete,
    hudOpacity: s.hudOpacity,
    primaryCount: s.glyphCount,
    secondaryCount: s.bloomCount,
    timerText: s.timerText,
    captionOpacity: s.captionOpacity,
    activePhase: s.phases.active,
    phaseFlags: [s.phases.stems, s.phases.leaves, s.phases.buds, s.phases.bloom],
  };
}

/**
 * Mounts exactly one Three.js scene at a time inside the shared canvas container.
 * Pauses & disposes the inactive scene completely on switch, preloads the Lily
 * Bouquet glyph atlas during idle time after the rose completes, and orchestrates
 * the smooth 1.6s disperse + radial-veil transition between scenes.
 */
export class SceneManager {
  private readonly options: SceneManagerOptions;
  private activeSceneId: SceneId;
  private activeInstance: RoseExperience | LilyBouquetExperience | null = null;

  private disposed = false;
  private transitioning = false;
  private lilyPreloaded = false;
  private idlePreloadHandle: number | null = null;
  private transitionRaf = 0;

  constructor(options: SceneManagerOptions) {
    this.options = options;
    this.activeSceneId = options.initialScene ?? 'rose';
  }

  public getActiveSceneId(): SceneId {
    return this.activeSceneId;
  }

  public isTransitioning(): boolean {
    return this.transitioning;
  }

  public async mountInitial(): Promise<void> {
    if (this.disposed) return;
    await this.mountScene(
      this.activeSceneId,
      this.options.initialTime ?? 0,
      Boolean(this.options.paused),
    );
  }

  private async mountScene(sceneId: SceneId, initialTime: number, paused: boolean): Promise<void> {
    if (this.disposed) return;

    // Ensure previous scene is completely disposed before creating the next one
    if (this.activeInstance) {
      this.activeInstance.dispose();
      this.activeInstance = null;
    }

    this.activeSceneId = sceneId;

    if (sceneId === 'rose') {
      const rose = new RoseExperience({
        container: this.options.container,
        initialTime,
        paused,
        onReady: () => this.options.onReady?.(),
        onFrame: (snapshot) => {
          if (this.disposed || this.activeInstance !== rose) return;
          if (snapshot.isComplete && !this.lilyPreloaded) {
            this.scheduleIdleLilyPreload();
          }
          this.options.onFrame?.(adaptRoseSnapshot(snapshot));
        },
        onFirstInteract: () => this.options.onFirstInteract?.(),
        onError: (msg) => this.options.onError?.(msg),
      });
      this.activeInstance = rose;
      await rose.init();
    } else {
      const lily = new LilyBouquetExperience({
        container: this.options.container,
        initialTime,
        paused,
        onReady: () => this.options.onReady?.(),
        onFrame: (snapshot) => {
          if (this.disposed || this.activeInstance !== lily) return;
          this.options.onFrame?.(adaptLilySnapshot(snapshot));
        },
        onFirstInteract: () => this.options.onFirstInteract?.(),
        onError: (msg) => this.options.onError?.(msg),
      });
      this.activeInstance = lily;
      await lily.init();
    }
  }

  private scheduleIdleLilyPreload(): void {
    if (this.lilyPreloaded || this.disposed) return;
    this.lilyPreloaded = true;

    const runPreload = () => {
      this.idlePreloadHandle = null;
      if (this.disposed) return;
      preloadLilyBouquetAssets();
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      this.idlePreloadHandle = win.requestIdleCallback(runPreload, { timeout: 1500 });
    } else {
      this.idlePreloadHandle = window.setTimeout(runPreload, 350);
    }
  }

  public replay(): void {
    if (this.transitioning || this.disposed) return;
    this.activeInstance?.replay();
  }

  /**
   * Smoothly transitions between 'rose' and 'lily' over ~1.6s (or ~0.22s if reduced motion):
   *  - Exit half: outgoing scene's words/glyphs drift outward & fade, bloom dips softly,
   *    soft radial veil rises, and HUD fades gently.
   *  - Midpoint: outgoing scene is disposed, new scene mounts from t=0, HUD swaps labels.
   *  - Enter half: radial veil fades away smoothly as the incoming scene blooms from t=0.
   */
  public switchTo(targetScene: SceneId): void {
    if (this.disposed || this.transitioning || targetScene === this.activeSceneId) {
      return;
    }

    this.transitioning = true;
    this.options.onTransitionStateChange?.(true);

    // Warm up glyph atlas right away if switching to Lily before rose finished
    if (targetScene === 'lily' && !this.lilyPreloaded) {
      this.lilyPreloaded = true;
      preloadLilyBouquetAssets();
    }

    const reduced = prefersReducedMotion();
    const totalMs = reduced ? REDUCED_TRANSITION_MS : TRANSITION_DURATION_MS;
    const exitMs = totalMs * 0.48;
    const enterMs = totalMs - exitMs;
    const startMs = performance.now();

    const stepExit = () => {
      if (this.disposed) return;
      const elapsed = performance.now() - startMs;
      const rawP = Math.min(1, elapsed / exitMs);
      const eased = easeInOutCubic(rawP);

      // Drift words/glyphs outward & dip bloom softly (skipped in reduced-motion)
      if (!reduced && this.activeInstance) {
        this.activeInstance.setDisperse(eased, 1 - 0.42 * eased);
      }

      // Soft radial veil rises smoothly; HUD crossfades out gently
      this.options.onTransitionVeil?.(eased, 1 - eased);

      if (rawP < 1) {
        this.transitionRaf = window.requestAnimationFrame(stepExit);
      } else {
        void this.commitSwitchAndFadeIn(targetScene, enterMs);
      }
    };

    this.transitionRaf = window.requestAnimationFrame(stepExit);
  }

  private async commitSwitchAndFadeIn(targetScene: SceneId, enterMs: number): Promise<void> {
    if (this.disposed) return;

    // Notify UI to switch HUD labels/counters/caption behind the peak veil (zero layout shift)
    this.options.onSceneCommitted?.(targetScene);

    // Dispose old scene and mount target scene cleanly starting at t = 0
    await this.mountScene(targetScene, 0, false);
    if (this.disposed) return;

    const enterStartMs = performance.now();
    const stepEnter = () => {
      if (this.disposed) return;
      const elapsed = performance.now() - enterStartMs;
      const rawP = Math.min(1, elapsed / enterMs);
      const eased = easeInOutCubic(rawP);

      this.options.onTransitionVeil?.(1 - eased, eased);

      if (rawP < 1) {
        this.transitionRaf = window.requestAnimationFrame(stepEnter);
      } else {
        this.options.onTransitionVeil?.(0, 1);
        this.transitioning = false;
        this.options.onTransitionStateChange?.(false);
      }
    };

    this.transitionRaf = window.requestAnimationFrame(stepEnter);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.transitionRaf);
    if (this.idlePreloadHandle !== null) {
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(this.idlePreloadHandle);
      } else {
        window.clearTimeout(this.idlePreloadHandle);
      }
      this.idlePreloadHandle = null;
    }
    if (this.activeInstance) {
      this.activeInstance.dispose();
      this.activeInstance = null;
    }
  }
}
