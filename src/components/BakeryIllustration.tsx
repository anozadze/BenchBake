import type { ReactNode } from 'react';

/**
 * BakeryIllustration — cozy inline-SVG counter scene for the Bakery
 * (STYLE.md §8: warm line style, brown ink, palette tokens only). A mixing
 * bowl of batter with a gently stirring spoon, rising steam, a chocolate bar
 * and a flour sack — and the baker avatar (owner: "include the avatar in all
 * animations"). Pure presentation — no game logic.
 */
export function BakeryIllustration() {
  return (
    <svg
      width="100%"
      viewBox="0 0 220 130"
      role="img"
      aria-label="Your baker stirring brownie batter at the bakery counter"
      style={{ display: 'block', maxWidth: 320, margin: '0 auto' }}
    >
      {/* counter top + legs */}
      <rect x="0" y="98" width="220" height="10" rx="5" fill="var(--panel-soft)" stroke="var(--cocoa)" strokeWidth="3" />
      <rect x="20" y="108" width="8" height="16" rx="3" fill="var(--cocoa)" />
      <rect x="192" y="108" width="8" height="16" rx="3" fill="var(--cocoa)" />

      {/* chocolate bar */}
      <g>
        <rect x="14" y="76" width="36" height="22" rx="3" fill="var(--cocoa)" stroke="var(--choc)" strokeWidth="3" />
        <line x1="26" y1="76" x2="26" y2="98" stroke="var(--choc)" strokeWidth="2" />
        <line x1="38" y1="76" x2="38" y2="98" stroke="var(--choc)" strokeWidth="2" />
      </g>

      {/* flour sack */}
      <path d="M52 98 q-9 -24 12 -29 q21 5 12 29 z" fill="var(--panel)" stroke="var(--cocoa)" strokeWidth="3" />
      <rect x="58" y="78" width="11" height="5" rx="2" fill="var(--panel-soft)" stroke="var(--cocoa)" strokeWidth="2" />

      {/* bowl (lower half-ellipse) */}
      <path d="M80 62 A40 28 0 0 0 160 62 Z" fill="var(--panel)" stroke="var(--choc)" strokeWidth="4" />
      {/* batter surface */}
      <ellipse cx="120" cy="62" rx="40" ry="8" fill="var(--cocoa)" />

      {/* spoon — gently stirring */}
      <g className="bb-stir" style={{ transformOrigin: '120px 8px' }}>
        <rect x="117" y="4" width="6" height="52" rx="3" fill="var(--accent-dark)" />
        <ellipse cx="120" cy="60" rx="10" ry="7" fill="var(--accent-dark)" stroke="var(--choc)" strokeWidth="2" />
      </g>

      {/* steam wisps */}
      <g stroke="var(--cocoa)" strokeWidth="3" fill="none" strokeLinecap="round">
        <path d="M102 48 c4 -4 -4 -8 0 -12" className="bb-steam" />
        <path d="M138 48 c4 -4 -4 -8 0 -12" className="bb-steam bb-steam-2" />
      </g>

      {/* the baker, to the right, arm resting toward the bowl */}
      <g transform="translate(152, 16)">{bakerFigure(false)}</g>
    </svg>
  );
}

/** Shared baker figure (facing left); `reaching` lifts the arm. */
function bakerFigure(reaching: boolean): ReactNode {
  return (
    <g>
      <rect x="26" y="60" width="8" height="26" rx="3" fill="var(--choc)" />
      <rect x="42" y="60" width="8" height="26" rx="3" fill="var(--choc)" />
      <rect x="20" y="30" width="36" height="32" rx="10" fill="var(--accent)" stroke="var(--choc)" strokeWidth="3" />
      <circle cx="38" cy="18" r="13" fill="var(--panel-soft)" stroke="var(--choc)" strokeWidth="3" />
      <rect x="25" y="0" width="26" height="10" rx="4" fill="var(--panel)" stroke="var(--cocoa)" strokeWidth="2.5" />
      <circle cx="38" cy="-2" r="7" fill="var(--panel)" stroke="var(--cocoa)" strokeWidth="2.5" />
      <g className={reaching ? 'bb-arm bb-arm--reach' : 'bb-arm'} style={{ transformOrigin: '22px 36px' }}>
        <rect x="0" y="32" width="24" height="9" rx="4.5" fill="var(--accent-dark)" stroke="var(--choc)" strokeWidth="2" />
      </g>
    </g>
  );
}
