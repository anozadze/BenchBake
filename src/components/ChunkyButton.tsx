import type { ReactNode } from 'react';
import { playCue } from '../game/audio';

import './ChunkyButton.css';

/** Chunky tactile button per STYLE.md: accent fill with darker same-hue
 *  bottom edge; pressing translates down 3px (mouse and keyboard).
 *  `ghost` = secondary soft tan.
 *  M11: every press plays the warm `ui-click` cue (docs/audio-design.md §2).
 *  Optional color tone (warm trio, owner request 2026-11-29): 'accent' is the
 *  default; 'good' and 'cocoa' derive darker same-family fills via color-mix
 *  from existing tokens so the label keeps ≥ 4.5:1 (STYLE.md §7). */
export function ChunkyButton({
  children,
  onClick,
  ghost = false,
  dark = false,
  disabled = false,
  testId,
  pressed,
  tone = 'accent',
}: {
  children: ReactNode;
  onClick?: () => void;
  ghost?: boolean;
  /** M10/M14: --choc fill with --panel text (12.1:1). The M12 re-skin resolved
   * the §9 known-open item — the default primary is now --wb-shade with a white
   * label (4.79:1) — so `dark` remains for ceremony screens (tour, drift). */
  dark?: boolean;
  disabled?: boolean;
  /** Optional stable test hook for the e2e harness (no visual impact). */
  testId?: string;
  /**
   * Optional toggle state (renders aria-pressed, no visual impact) for
   * two-button choice pairs — the active choice is otherwise conveyed only
   * by fill styling, which is silent to assistive tech (M08 review finding).
   */
  pressed?: boolean;
  tone?: 'accent' | 'good' | 'cocoa';
}) {
  const variant = dark ? 'chunky-btn--dark' : ghost ? 'chunky-btn--ghost' : 'chunky-btn--primary';
  const toneClass = !ghost && !dark && tone !== 'accent' ? ` chunky-btn--${tone}` : '';
  return (
    <button
      className={`chunky-btn ${variant}${toneClass}`}
      onClick={() => {
        playCue('ui-click'); // M11: press feedback (dropped while muted)
        onClick?.();
      }}
      disabled={disabled}
      data-testid={testId}
      aria-pressed={pressed}
    >
      {children}
    </button>
  );
}
