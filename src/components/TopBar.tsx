import { TimerPill } from './TimerPill';

/** Top bar on every scene: wordmark left, round context center-left,
 *  timer pill right (STYLE.md §2). */
export function TopBar({ context }: { context: string }) {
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
      <TimerPill label="05:00" />
    </header>
  );
}
