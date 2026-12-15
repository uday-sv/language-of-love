import type { SceneId } from '../scene/SceneManager';

interface SceneSwitchButtonProps {
  activeScene: SceneId;
  disabled: boolean;
  onSwitch: () => void;
}

function LilyLineIcon() {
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
      className="h-3.5 w-3.5 shrink-0 text-[#a9ffd4]"
      aria-hidden="true"
    >
      {/* Delicate 6-petal lily / lotus line art */}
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

function RoseLineIcon() {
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
      className="h-3.5 w-3.5 shrink-0 text-[#ff9cc4]"
      aria-hidden="true"
    >
      {/* Delicate spiral rose line art */}
      <path d="M12 13.8c3.4 0 5.6-2.4 5.6-5.4 0-2.5-1.8-4.4-4.2-4.4-2.1 0-3.6 1.5-3.6 3.3 0 1.4 1 2.4 2.3 2.4 1 0 1.7-.7 1.7-1.6" />
      <path d="M6.4 8.4c0 3 2.2 5.4 5.6 5.4" />
      <path d="M6.6 7.8c.5-2.3 2.7-3.8 5.4-3.8" />
      <path d="M12 13.8v6.7" />
      <path d="M12 17.6c-2.2-.3-3.6-1.4-4.2-2.8 1.8-.3 3.4.5 4.2 1.8" />
      <path d="M12 18.2c2-.3 3.3-1.2 3.9-2.4-1.6-.2-3 .5-3.9 1.6" />
    </svg>
  );
}

/**
 * Compact frosted-glass floating pill button in the top-right of the canvas
 * to smoothly switch between "Language of Love" (rose) and "Lily Bouquet".
 */
export function SceneSwitchButton({
  activeScene,
  disabled,
  onSwitch,
}: SceneSwitchButtonProps) {
  const isRose = activeScene === 'rose';
  const label = isRose ? 'Lily Bouquet' : 'Language of Love';
  const ariaLabel = isRose
    ? 'Switch to Lily Bouquet animation'
    : 'Switch back to Language of Love rose animation';

  return (
    <button
      type="button"
      onClick={onSwitch}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-busy={disabled}
      data-testid="scene-switch-button"
      className="scene-switch-pill font-hud pointer-events-auto inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium tracking-[0.03em] whitespace-nowrap text-white/95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff9cc4] disabled:cursor-wait disabled:opacity-55 sm:min-h-[38px] sm:gap-2 sm:px-3.5 sm:text-[12px]"
    >
      <span className="scene-switch-pulse-ring" aria-hidden="true" />
      <span className="scene-switch-shimmer" aria-hidden="true" />
      {isRose ? <LilyLineIcon /> : <RoseLineIcon />}
      <span className="relative z-10 leading-none">{label}</span>
    </button>
  );
}
