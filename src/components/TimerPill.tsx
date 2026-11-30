/** Dark chocolate timer pill, right side of the TopBar (STYLE.md §2; M12:
 *  the demo's pill — warm-white label, inset bottom edge). */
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
        color: 'var(--wb-pill-text)', /* #fff7e8 on --choc = 11.85:1 (§9, M12 audit) */
        boxShadow: 'inset 0 -2px 0 rgba(0, 0, 0, 0.25)',
        fontFamily: 'var(--font-display)',
        fontWeight: 700,
        fontSize: 17,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {label}
    </span>
  );
}
