/**
 * CertifiedStamp — the certification stamp (M09 scope 3). Success surfaces
 * may use --good (STYLE.md §3), but §9's numeric audit found --good as TEXT
 * is only ≈2.5–2.9:1 on light surfaces — below the 3:1 large-text floor —
 * so the label reads --choc and --good appears only as the decorative check
 * badge (meaning is carried by the text, never color alone).
 */
export function CertifiedStamp() {
  return (
    <div
      data-testid="certified-stamp"
      role="status"
      style={{
        border: '3px solid var(--choc)',
        borderRadius: 'var(--radius)',
        padding: '14px 18px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        background: 'var(--panel-soft)',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 32,
          height: 32,
          borderRadius: '50%',
          background: 'var(--good)',
          color: '#fff',
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 18,
          flexShrink: 0,
        }}
      >
        ✓
      </span>
      <span
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 20,
          color: 'var(--choc)',
          letterSpacing: 1,
        }}
      >
        CERTIFIED
      </span>
      <span style={{ fontSize: 13, color: 'var(--cocoa)' }}>
        Every kitchen bakes your brownie — and it is the same brownie.
      </span>
    </div>
  );
}
