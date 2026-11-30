import { BakerFigure, useAvatar } from './characters';

/**
 * BakeryIllustration — the Warm Bakery flat-2D bakery counter (M12; replaces
 * the pixel-art version; public/warm-bakery-demo.html is the reference).
 *
 * Layered flat-2D scene: warm wall gradient, shelf with jars + a potted plant,
 * hanging spoons, wood counter with ingredients, a mixing bowl of batter with
 * the spoon IN the bowl AND in the baker's hand (grip rule), rising steam, and
 * the player's personalized baker (pose "mix") as the hero figure standing on
 * the floor line with a soft ground shadow. Soft vignette as the depth cue.
 * Illustration-layer --wb-* tokens only; no text. Pure presentation.
 */

const INK = 'var(--wb-ink)';

/** Figure placement: feet (local y=102) on the floor line y=150. */
const BX = 312;
const BY = 48;
/** The work table: top surface at world y = BY + 78 = 126 (the mix pose's bowl
 *  stands ON it — owner fix 2026-11-30). */
const TABLE_TOP = 126;

export function BakeryIllustration() {
  const variant = useAvatar();
  // Pose anchors in figure-local coords → scene coords: the mix pose's bowl
  // anchor is local (16, 70) — the bowl stands ON the work table (top y=126),
  // and the spoon (drawn inside the figure's hand group — grip-correct in every
  // frame) lands in the batter. Table surface = local y 78.
  const bowlCx = BX + 16;
  const bowlCy = BY + 70;

  return (
    <svg
      width="100%"
      viewBox="0 0 396 190"
      role="img"
      aria-label="Your baker stirring brownie batter in a bowl at the bakery counter"
      style={{ display: 'block', maxWidth: 420, margin: '0 auto', borderRadius: 18, overflow: 'hidden' }}
    >
      <defs>
        <linearGradient id="wb-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--wb-hint)" />
          <stop offset="1" stopColor="var(--wb-tile-a)" />
        </linearGradient>
        <radialGradient id="wb-vignette" cx="0.5" cy="0.42" r="0.85">
          <stop offset="0.62" stopColor="#5b3a1e" stopOpacity="0" />
          <stop offset="1" stopColor="#5b3a1e" stopOpacity="0.14" />
        </radialGradient>
      </defs>

      {/* wall */}
      <rect width="396" height="190" fill="url(#wb-wall)" />

      {/* shelf with jars + a potted plant */}
      <rect x="24" y="40" width="128" height="8" rx="4" fill="#c98a4b" stroke={INK} strokeWidth={1.6} />
      <rect x="32" y="16" width="18" height="24" rx="5" fill="#fffaf0" stroke={INK} strokeWidth={1.8} />
      <rect x="36" y="22" width="10" height="12" rx="3" fill="var(--wb-cream)" />
      <rect x="56" y="20" width="16" height="20" rx="5" fill="var(--wb-amber)" stroke={INK} strokeWidth={1.8} />
      <rect x="78" y="14" width="20" height="26" rx="6" fill="#fffaf0" stroke={INK} strokeWidth={1.8} />
      <circle cx="88" cy="26" r="6" fill="var(--wb-orange)" opacity="0.85" />
      {/* potted plant */}
      <path d="M112 40 c0-10 12-10 12 0" fill="var(--good)" stroke={INK} strokeWidth={1.4} />
      <rect x="110" y="38" width="16" height="6" rx="2" fill="var(--wb-shade)" stroke={INK} strokeWidth={1.4} />

      {/* hanging spoons */}
      <g stroke="#8a7a63" strokeWidth={2.5} strokeLinecap="round">
        <line x1="168" y1="8" x2="168" y2="34" />
        <ellipse cx="168" cy="41" rx="5.5" ry="7.5" fill="#a89a80" stroke={INK} strokeWidth={1.4} />
        <line x1="184" y1="8" x2="184" y2="30" />
        <ellipse cx="184" cy="37" rx="5.5" ry="7.5" fill="#a89a80" stroke={INK} strokeWidth={1.4} />
      </g>

      {/* counter: wood top + shaded front */}
      <rect y="150" width="396" height="40" fill="var(--wb-amber)" />
      <rect y="150" width="396" height="5" fill="var(--wb-shade)" opacity="0.55" />
      <rect y="155" width="396" height="35" fill="var(--wb-shade)" opacity="0.28" />

      {/* ingredients on the counter, left side */}
      <rect x="24" y="132" width="34" height="18" rx="4" fill="#5b3a1e" stroke={INK} strokeWidth={1.8} />
      <line x1="35" y1="132" x2="35" y2="150" stroke={INK} strokeWidth={1.4} />
      <line x1="46" y1="132" x2="46" y2="150" stroke={INK} strokeWidth={1.4} />
      <path d="M70 150 v-16 q0-4 5-4 h6 q5 0 5 4 v16 z" fill="#fffaf0" stroke={INK} strokeWidth={1.8} />
      <rect x="72" y="136" width="12" height="6" rx="2" fill="var(--wb-cream)" />
      <ellipse cx="104" cy="144" rx="13" ry="7" fill="#f3b13c" stroke={INK} strokeWidth={1.8} />
      <ellipse cx="132" cy="145" rx="9" ry="6" fill="#fffaf0" stroke={INK} strokeWidth={1.8} />

      {/* work table — the baker works AT it: top at y=126, legs to the floor */}
      <rect x={268} y={TABLE_TOP} width={74} height={8} rx={4} fill="#c98a4b" stroke={INK} strokeWidth={1.8} />
      <rect x={272} y={TABLE_TOP + 8} width={7} height={150 - TABLE_TOP - 8} fill="#a06a35" stroke={INK} strokeWidth={1.6} />
      <rect x={330} y={TABLE_TOP + 8} width={7} height={150 - TABLE_TOP - 8} fill="#a06a35" stroke={INK} strokeWidth={1.6} />

      {/* mixing bowl standing ON the table surface — the spoon tip lands inside it */}
      <path
        d={`M ${bowlCx - 13} ${bowlCy - 6} Q ${bowlCx - 13} ${bowlCy + 8} ${bowlCx} ${bowlCy + 8} Q ${bowlCx + 13} ${bowlCy + 8} ${bowlCx + 13} ${bowlCy - 6} Z`}
        fill="var(--panel)"
        stroke={INK}
        strokeWidth={2.2}
      />
      <ellipse cx={bowlCx} cy={bowlCy - 6} rx={13} ry={4} fill="#8a5a2b" stroke={INK} strokeWidth={1.8} />
      <ellipse cx={bowlCx - 3} cy={bowlCy - 7} rx={5} ry={1.6} fill="#a9744a" />

      {/* steam wisps over the bowl */}
      <g fill="none" stroke="#fffaf0" strokeWidth="3" strokeLinecap="round" opacity="0.8">
        <path className="bb-steam" d={`M ${bowlCx - 5} ${bowlCy - 14} c 3 -4 -3 -7 0 -11`} />
        <path className="bb-steam bb-steam-2" d={`M ${bowlCx + 6} ${bowlCy - 15} c 3 -4 -3 -7 0 -11`} />
      </g>

      {/* the player's baker, mixing — the spoon rides inside the hand group, so
          it stays in the bowl AND in the grip through the whole stir loop */}
      <g transform={`translate(${BX}, ${BY})`}>
        <BakerFigure variant={variant} pose="mix" />
      </g>

      {/* vignette depth cue */}
      <rect width="396" height="190" fill="url(#wb-vignette)" />
    </svg>
  );
}
