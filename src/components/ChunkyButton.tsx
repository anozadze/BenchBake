import type { ReactNode } from 'react';

/** Chunky tactile button per STYLE.md: accent fill with darker same-hue
 *  bottom edge; pressing translates down 3px. `ghost` = secondary soft tan. */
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
  const base: React.CSSProperties = {
    minHeight: 44,
    padding: '10px 20px',
    border: 'none',
    borderRadius: 14,
    cursor: disabled ? 'default' : 'pointer',
    fontFamily: 'var(--font-display)',
    fontSize: 16,
    color: ghost ? 'var(--cocoa)' : '#fffaf0',
    transition: 'transform 150ms ease, box-shadow 150ms ease',
  };
  const fill = ghost
    ? {
        background: 'var(--panel-soft)',
        boxShadow: '0 4px 0 var(--tan)',
      }
    : {
        background: 'var(--accent)',
        boxShadow: '0 4px 0 var(--accent-dark)',
      };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        ...base,
        ...fill,
        opacity: disabled ? 0.55 : 1,
        transform: disabled ? 'none' : undefined,
      }}
      onMouseDown={(e) => {
        if (!disabled) {
          e.currentTarget.style.transform = 'translateY(3px)';
          e.currentTarget.style.boxShadow = ghost
            ? '0 1px 0 var(--tan)'
            : '0 1px 0 var(--accent-dark)';
        }
      }}
      onMouseUp={(e) => {
        e.currentTarget.style.transform = 'none';
        e.currentTarget.style.boxShadow = ghost
          ? '0 4px 0 var(--tan)'
          : '0 4px 0 var(--accent-dark)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'none';
        e.currentTarget.style.boxShadow = ghost
          ? '0 4px 0 var(--tan)'
          : '0 4px 0 var(--accent-dark)';
      }}
    >
      {children}
    </button>
  );
}
