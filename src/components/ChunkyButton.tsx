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
}: {
  children: ReactNode;
  onClick?: () => void;
  ghost?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      className={`chunky-btn ${ghost ? 'chunky-btn--ghost' : 'chunky-btn--primary'}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
