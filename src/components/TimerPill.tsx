/** Dark chocolate timer pill, right side of the TopBar (STYLE.md §2). */
export function TimerPill({ label }: { label: string }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 72,
        minHeight: 36,
        padding: '4px 14px',
        borderRadius: 999,
        background: 'var(--choc)',
        color: 'var(--oven-text)',
        fontFamily: 'var(--font-display)',
        fontSize: 18,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {label}
    </span>
  );
}
