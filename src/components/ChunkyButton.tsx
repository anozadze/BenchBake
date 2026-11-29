import type { ReactNode } from 'react';
import './ChunkyButton.css';

/** Chunky tactile button per STYLE.md: accent fill with darker same-hue
 *  bottom edge; pressing translates down 3px (mouse and keyboard).
 *  `ghost` = secondary soft tan. */
export function ChunkyButton({
  children,
  onClick,
  ghost = false,
  disabled = false,
  testId,
}: {
  children: ReactNode;
  onClick?: () => void;
  ghost?: boolean;
  disabled?: boolean;
  /** Optional stable test hook for the e2e harness (no visual impact). */
  testId?: string;
}) {
  return (
    <button
      className={`chunky-btn ${ghost ? 'chunky-btn--ghost' : 'chunky-btn--primary'}`}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
    >
      {children}
    </button>
  );
}
