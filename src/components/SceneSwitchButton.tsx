import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SCENE_ORDER, THEME_REGISTRY, type SceneId } from '../scene/themeRegistry';

interface SceneSwitchButtonProps {
  activeScene: SceneId;
  disabled: boolean;
  onSelectScene: (sceneId: SceneId) => void;
}

function ThemeLineIcon({ sceneId, className = 'h-3.5 w-3.5 shrink-0' }: { sceneId: SceneId; className?: string }) {
  if (sceneId === 'rose') {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`${className} text-[#ff9cc4]`}
        aria-hidden="true"
      >
        <path d="M12 13.8c3.4 0 5.6-2.4 5.6-5.4 0-2.5-1.8-4.4-4.2-4.4-2.1 0-3.6 1.5-3.6 3.3 0 1.4 1 2.4 2.3 2.4 1 0 1.7-.7 1.7-1.6" />
        <path d="M6.4 8.4c0 3 2.2 5.4 5.6 5.4" />
        <path d="M6.6 7.8c.5-2.3 2.7-3.8 5.4-3.8" />
        <path d="M12 13.8v6.7" />
        <path d="M12 17.6c-2.2-.3-3.6-1.4-4.2-2.8 1.8-.3 3.4.5 4.2 1.8" />
        <path d="M12 18.2c2-.3 3.3-1.2 3.9-2.4-1.6-.2-3 .5-3.9 1.6" />
      </svg>
    );
  }

  if (sceneId === 'lily') {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`${className} text-[#a9ffd4]`}
        aria-hidden="true"
      >
        <path d="M12 3.5c1.8 2.8 2.4 5.7 0 9.2-2.4-3.5-1.8-6.4 0-9.2Z" />
        <path d="M12 12.7c-3.1-1.9-5.8-1.5-8 1.1 2.7 1.7 5.7 1.3 8-1.1Z" />
        <path d="M12 12.7c3.1-1.9 5.8-1.5 8 1.1-2.7 1.7-5.7 1.3-8-1.1Z" />
        <path d="M12 12.7c-1.8-3.6-4.4-5.4-7.4-5.2.8 3.2 3.4 5.2 7.4 5.2Z" />
        <path d="M12 12.7c1.8-3.6 4.4-5.4 7.4-5.2-.8 3.2-3.4 5.2-7.4 5.2Z" />
        <path d="M12 12.7v7.3" />
        <path d="M9.5 19.2c1.4-.6 3.6-.6 5 0" />
      </svg>
    );
  }

  if (sceneId === 'sakura') {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`${className} text-[#ffb8d9]`}
        aria-hidden="true"
      >
        {/* Delicate 5-petal sakura flower */}
        <path d="M12 12c-1.6-2.8-1.6-6.2 0-8.2 1.6 2 1.6 5.4 0 8.2Z" />
        <path d="M12 12c2.8-1.6 6.2-1.2 7.8.6-2.4 1.6-5.2 1.4-7.8-.6Z" />
        <path d="M12 12c-2.8-1.6-6.2-1.2-7.8.6 2.4 1.6 5.2 1.4 7.8-.6Z" />
        <path d="M12 12c1.8 2.6 3.8 5.2 2.4 7.6-2.2-1.2-3.2-4-2.4-7.6Z" />
        <path d="M12 12c-1.8 2.6-3.8 5.2-2.4 7.6 2.2-1.2 3.2-4 2.4-7.6Z" />
      </svg>
    );
  }

  if (sceneId === 'galaxy') {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`${className} text-[#8fd4ff]`}
        aria-hidden="true"
      >
        {/* Minimalist spiral galaxy orbit */}
        <circle cx="12" cy="12" r="2.1" />
        <path d="M12 9.9c2.8-3.8 7.5-3.2 8.2.5.6 3.3-2.9 6.6-8.2 6.8" />
        <path d="M12 14.1c-2.8 3.8-7.5 3.2-8.2-.5-.6-3.3 2.9-6.6 8.2-6.8" />
      </svg>
    );
  }

  // Firefly Lotus
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${className} text-[#7dffd0]`}
      aria-hidden="true"
    >
      <path d="M12 6c2 2.8 2.2 6.2 0 9.4-2.2-3.2-2-6.6 0-9.4Z" />
      <path d="M12 15.4c-3.4-1.2-6.2-3.4-7.2-6.6 3.2.4 5.8 2.6 7.2 6.6Z" />
      <path d="M12 15.4c3.4-1.2 6.2-3.4 7.2-6.6-3.2.4-5.8 2.6-7.2 6.6Z" />
      <path d="M5 18.4c2.4.9 11.6.9 14 0" />
      <circle cx="7.5" cy="5.2" r="0.8" fill="currentColor" />
      <circle cx="17.2" cy="4.8" r="0.7" fill="currentColor" />
    </svg>
  );
}

/**
 * Compact frosted-glass floating pill button in the top-right of the canvas.
 * Preserves the exact resting silhouette while opening a sleek 5-theme selector popover.
 */
export function SceneSwitchButton({
  activeScene,
  disabled,
  onSelectScene,
}: SceneSwitchButtonProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // Close menu whenever a transition begins
  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  const currentMeta = THEME_REGISTRY[activeScene];

  return (
    <div ref={wrapperRef} className="pointer-events-auto relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Choose animation theme (current: ${currentMeta.name})`}
        aria-busy={disabled}
        data-testid="scene-switch-button"
        className="scene-switch-pill font-hud inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium tracking-[0.03em] whitespace-nowrap text-white/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff9cc4] disabled:cursor-wait disabled:opacity-55 sm:min-h-[38px] sm:gap-2 sm:px-3.5 sm:text-[12px]"
      >
        <span className="scene-switch-pulse-ring" aria-hidden="true" />
        <span className="scene-switch-shimmer" aria-hidden="true" />
        <ThemeLineIcon sceneId={activeScene} />
        <span className="relative z-10 leading-none">{currentMeta.name}</span>
        <ChevronDown
          className={`relative z-10 h-3 w-3 text-white/60 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Animation themes"
          data-testid="theme-menu"
          className="theme-menu-enter absolute right-0 mt-2 w-[258px] max-w-[calc(100vw-24px)] origin-top-right overflow-hidden rounded-xl border border-white/12 bg-[#0a0814]/95 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.72)]"
        >
          {SCENE_ORDER.map((sceneId) => {
            const meta = THEME_REGISTRY[sceneId];
            const isCurrent = sceneId === activeScene;
            return (
              <button
                key={sceneId}
                type="button"
                role="menuitemradio"
                aria-checked={isCurrent}
                data-testid={`theme-option-${sceneId}`}
                onClick={() => {
                  setOpen(false);
                  if (!isCurrent) {
                    onSelectScene(sceneId);
                  }
                }}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ff9cc4] ${
                  isCurrent
                    ? 'bg-white/[0.09] text-white'
                    : 'text-white/75 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/[0.04]">
                  <ThemeLineIcon sceneId={sceneId} className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-hud block truncate text-[12px] font-medium leading-tight">
                    {meta.name}
                  </span>
                  <span className="font-mono-timer mt-0.5 block truncate text-[9.5px] leading-tight text-white/42">
                    {meta.subtitle}
                  </span>
                </span>
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full transition-opacity ${
                    isCurrent ? 'opacity-100' : 'opacity-0'
                  }`}
                  style={{ backgroundColor: meta.accentHex }}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
