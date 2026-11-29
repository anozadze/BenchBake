import { TimerPill } from './TimerPill';

/** Top bar on every scene: wordmark left, round context center-left,
 *  kitchen timer pill right (STYLE.md §2). `timerLabel` is the LIVE clock
 *  readout ("00:07" while a run counts down, "--:--" when idle).
 *  M14: optional read-aloud toggle right of the context line — rendered
 *  whenever `onToggleReadAloud` is passed (the shells wire it to the
 *  persisted `readAloud` preference; the start screen keeps its clean
 *  welcome chrome). 44px target; state carried by aria-pressed + label. */
export function TopBar({
  context,
  timerLabel = '--:--',
  readAloud,
  onToggleReadAloud,
}: {
  context: string;
  timerLabel?: string;
  readAloud?: boolean;
  onToggleReadAloud?: () => void;
}) {
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '10px 16px',
        flexWrap: 'wrap',
      }}
    >
      <span
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 20,
          color: 'var(--accent-dark)', /* --accent fails contrast as text on cream (2.25:1); dark variant ≥3:1 */
          letterSpacing: '0.5px',
        }}
      >
        🍫 BenchBake
      </span>
      <span
        style={{
          flex: 1,
          color: 'var(--cocoa)',
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        {context}
      </span>
      {onToggleReadAloud && (
        <button
          type="button"
          className="read-aloud-toggle"
          data-testid="read-aloud-toggle"
          aria-pressed={readAloud ?? false}
          aria-label="Read the screen aloud"
          title="Read the screen aloud"
          onClick={onToggleReadAloud}
          style={{
            minWidth: 44,
            minHeight: 44,
            borderRadius: 999,
            border: 'none',
            cursor: 'pointer',
            fontSize: 20,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: readAloud ? 'var(--choc)' : 'var(--panel-soft)',
            color: readAloud ? 'var(--oven-text)' : 'var(--cocoa)',
            fontFamily: 'var(--font-display)',
            /* NO inline outline: keyboard focus keeps the :focus-visible ring
               (M06 reviewer precedent — inline 'none' killed it before). */
          }}
        >
          <span aria-hidden>{readAloud ? '🔊' : '🔈'}</span>
        </button>
      )}
      <TimerPill label={timerLabel} />
    </header>
  );
}
