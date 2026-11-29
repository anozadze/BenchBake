import type { ReactNode } from 'react';
import './ChunkyButton.css';

/** Chunky tactile button per STYLE.md: accent fill with darker same-hue
 *  bottom edge; pressing translates down 3px (mouse and keyboard).
 *  `ghost` = secondary soft tan. */
/**
 * Optional color tone (warm trio, owner request 2026-11-29): 'accent' is the
 * default primary orange; 'good' and 'cocoa' derive darker same-family fills
 * via color-mix so --panel text keeps ≥ 4.5:1 (documented in STYLE.md §7).
 */
export function ChunkyButton({
  children,
  onClick,
  ghost = false,
  disabled = false,
  testId,
  pressed,
  tone = 'accent',
}: {
  children: ReactNode;
  onClick?: () => void;
  ghost?: boolean;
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
  const toneClass =
    ghost || tone === 'accent'
      ? ''
      : ` chunky-btn--${tone}`;
  return (
    <button
      className={`chunky-btn ${ghost ? 'chunky-btn--ghost' : 'chunky-btn--primary'}${toneClass}`}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      aria-pressed={pressed}
    >
      {children}
    </button>
  );
}
