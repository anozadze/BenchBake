/**
 * CertifiedStamp — the certification stamp (M09 scope 3). A success surface,
 * so it may use `--good` (STYLE.md §3: success may use --good); the label is
 * large display text (20px/800) to hold the 3:1 large-text floor on --panel
 * (§9 — --good is ≈3:1 on the panel, fine for large text only).
 */
export function CertifiedStamp() {
  return (
    <div
      data-testid="certified-stamp"
      role="status"
      style={{
        border: '3px solid var(--good)',
        borderRadius: 'var(--radius)',
        padding: '14px 18px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        background: 'var(--panel-soft)',
      }}
    >
      <span
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 20,
          color: 'var(--good)',
          letterSpacing: 1,
        }}
      >
        ✓ CERTIFIED
      </span>
      <span style={{ fontSize: 13, color: 'var(--cocoa)' }}>
        Every kitchen bakes your brownie — and it is the same brownie.
      </span>
    </div>
  );
}
