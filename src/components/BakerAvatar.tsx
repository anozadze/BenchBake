/**
 * BakerAvatar — the dummy placeholder baker (owner feedback 2026-11-29:
 * "include the avatar in all animations"; personalization stays Phase 2).
 * Cozy inline-SVG figure facing LEFT (arm reaches toward whatever is to the
 * left — the oven, the bowl). Palette tokens only. Pure presentation.
 */
export function BakerAvatar({ reaching = false }: { reaching?: boolean }) {
  return (
    <svg width="64" height="92" viewBox="0 0 64 84" role="img" aria-label="Your baker">
      {/* legs */}
      <rect x="26" y="60" width="8" height="22" rx="3" fill="var(--choc)" />
      <rect x="42" y="60" width="8" height="22" rx="3" fill="var(--choc)" />
      {/* body — the accent apron */}
      <rect x="20" y="30" width="36" height="32" rx="10" fill="var(--accent)" stroke="var(--choc)" strokeWidth="3" />
      {/* head */}
      <circle cx="38" cy="18" r="13" fill="var(--panel-soft)" stroke="var(--choc)" strokeWidth="3" />
      {/* chef hat */}
      <rect x="25" y="0" width="26" height="10" rx="4" fill="var(--panel)" stroke="var(--cocoa)" strokeWidth="2.5" />
      <circle cx="38" cy="-2" r="7" fill="var(--panel)" stroke="var(--cocoa)" strokeWidth="2.5" />
      {/* arm — reaches toward the left while loading a tray */}
      <g className={reaching ? 'bb-arm bb-arm--reach' : 'bb-arm'} style={{ transformOrigin: '22px 36px' }}>
        <rect x="0" y="32" width="24" height="9" rx="4.5" fill="var(--accent-dark)" stroke="var(--choc)" strokeWidth="2" />
      </g>
    </svg>
  );
}
