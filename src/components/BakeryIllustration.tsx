import { BakerFigure, useAvatar } from './characters';

/**
 * BakeryIllustration — the Bakery scene rebuilt to the owner-approved
 * kitchen-demo target (wiring session; reference
 * references/characters/kitchen-scene-painterly-target.png, kept flat-2D in
 * the --wb-* family): layered depth + atmosphere —
 *
 *   back wall + warm light shafts + night window (sanctioned --oven-dark)
 *   → two stocked wooden shelves (left, incl. the EST. 1923 rolling pin prop)
 *   → brick oven with a glowing arched mouth (right, midground)
 *   → counter line
 *   → foreground flour-dusted work table with the big boule AND the batter
 *     bowl properly CENTERED on its surface (owner fix: bowl centered, baker
 *     reaching accordingly)
 *   → the player's personalized baker stirring (mix pose, spoon IN the bowl
 *     AND in the gripping hand).
 *
 * Illustration-layer --wb-* tokens only; no text. Pure presentation.
 */

const INK = 'var(--wb-ink)';

/** Scene space: viewBox 0 0 396 190, counter/floor line y=150. */
const FLOOR = 150;
/** The new figure (0 0 72 150, floor local y=148): by = FLOOR - 148. */
const BY = 2;
/** Baker placement — reaches the bowl centered on the work table. */
const BX = 232;
/** Work table top (scene y); the batter bowl stands ON it, centered. */
const TABLE_TOP = 104;
/** Batter bowl: centered on the table surface (table spans x 170..292,
 *  center 231; the mix pose's bowl anchor is figure-local (6, 93)). The bowl
 *  sits slightly LOWER than before (owner fix): about the boule's height, a
 *  bit more downwards — its base sinks ~3u into the tabletop like the boule
 *  does, so it reads as resting ON the surface, still fully on the table. */
const BOWL_CX = BX + 8;
const BOWL_CY = BY + 99;

export function BakeryIllustration() {
  const variant = useAvatar();

  return (
    <svg
      width="100%"
      viewBox="0 0 396 190"
      role="img"
      aria-label="Your baker stirring brownie batter in a bowl centered on a flour-dusted work table, in a warm layered bakery"
      style={{ display: 'block', maxWidth: 420, margin: '0 auto', borderRadius: 18, overflow: 'hidden' }}
    >
      <defs>
        <linearGradient id="wb-wall3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--wb-glow)" />
          <stop offset="0.55" stopColor="var(--wb-tile-a)" />
          <stop offset="1" stopColor="#ecd9b4" />
        </linearGradient>
        <radialGradient id="wb-vignette3" cx="0.5" cy="0.42" r="0.9">
          <stop offset="0.55" stopColor="#5b3a1e" stopOpacity="0" />
          <stop offset="1" stopColor="#5b3a1e" stopOpacity="0.2" />
        </radialGradient>
        <radialGradient id="wb-hearth3" cx="0.5" cy="0.8" r="0.85">
          <stop offset="0" stopColor="var(--wb-glow)" />
          <stop offset="0.5" stopColor="var(--wb-orange)" />
          <stop offset="1" stopColor="var(--oven-dark)" />
        </radialGradient>
      </defs>

      {/* back wall */}
      <rect width="396" height="190" fill="url(#wb-wall3)" />

      {/* warm light shafts from the top left (atmosphere) */}
      <polygon points="0,0 70,0 190,150 110,150" fill="var(--wb-glow)" opacity="0.2" />
      <polygon points="90,0 130,0 250,150 200,150" fill="var(--wb-glow)" opacity="0.13" />

      {/* night window, center-back (the ONE sanctioned dark context) */}
      <rect x="168" y="16" width="76" height="60" rx="7" fill="var(--oven-dark)" stroke={INK} strokeWidth={2.5} />
      <line x1="206" y1="18" x2="206" y2="74" stroke="var(--wb-cream)" strokeWidth={3} />
      <line x1="170" y1="46" x2="242" y2="46" stroke="var(--wb-cream)" strokeWidth={3} />
      <rect x="162" y="76" width="88" height="6" rx="3" fill="#c98a4b" stroke={INK} strokeWidth={1.6} />

      {/* left stocked wooden shelves (background layer) */}
      <rect x="16" y="42" width="126" height="7" rx="3.5" fill="#c98a4b" stroke={INK} strokeWidth={1.6} />
      <rect x="16" y="86" width="126" height="7" rx="3.5" fill="#c98a4b" stroke={INK} strokeWidth={1.6} />
      {/* shelf 1: pot, bowl, dough, jar, herb */}
      <path d="M24 42 v-14 q0-3 3-3 h12 q3 0 3 3 v14 z" fill="#fffaf0" stroke={INK} strokeWidth={1.7} />
      <rect x="26" y="28" width="14" height="4" rx="2" fill="var(--wb-amber)" stroke={INK} strokeWidth={1.4} />
      <path d="M52 42 a9 7 0 0 0 18 0 z" fill="var(--wb-orange)" stroke={INK} strokeWidth={1.7} />
      <circle cx="82" cy="36" r="6.5" fill="var(--wb-cream)" stroke={INK} strokeWidth={1.7} />
      <rect x="98" y="22" width="16" height="20" rx="4" fill="#fffaf0" stroke={INK} strokeWidth={1.7} />
      <rect x="101" y="28" width="10" height="9" rx="2.5" fill="var(--wb-amber)" />
      <path d="M122 42 c0-8 10-8 10 0" fill="var(--good)" stroke={INK} strokeWidth={1.4} />
      {/* shelf 2: bread loaf, stacked bowls, the EST. 1923 ROLLING PIN prop
          (flour-dusted, handles both ends — the owner's easter egg) */}
      <ellipse cx="34" cy="80" rx="13" ry="6.5" fill="var(--wb-orange)" stroke={INK} strokeWidth={1.7} />
      <path d="M27 77 q4 -3 7 0 M33 79 q4 -3 7 0" stroke="var(--wb-glow)" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <path d="M56 86 a8 6 0 0 0 16 0 z" fill="var(--wb-amber)" stroke={INK} strokeWidth={1.6} />
      <path d="M60 80 a6 4.5 0 0 0 12 0 z" fill="#fffaf0" stroke={INK} strokeWidth={1.5} />
      <g data-testid="shelf-rolling-pin">
        <rect x="86" y="78" width="40" height="7" rx="3.5" fill="#c98a4b" stroke={INK} strokeWidth={1.6} />
        <circle cx="84" cy="81.5" r="4.5" fill="#a06a35" stroke={INK} strokeWidth={1.4} />
        <circle cx="128" cy="81.5" r="4.5" fill="#a06a35" stroke={INK} strokeWidth={1.4} />
        {/* flour dust on the pin */}
        <ellipse cx="100" cy="79" rx="6" ry="1.6" fill="var(--wb-paper)" opacity="0.85" />
        <circle cx="112" cy="80" r="0.8" fill="var(--wb-paper)" opacity="0.9" />
      </g>

      {/* right brick oven with glowing arched mouth (midground) */}
      <rect x="298" y="34" width="90" height="116" rx="9" fill="var(--oven-warm)" stroke={INK} strokeWidth={2.5} />
      <g stroke="var(--wb-shade)" strokeWidth={1.4} opacity="0.55">
        <line x1="302" y1="50" x2="384" y2="50" />
        <line x1="302" y1="66" x2="384" y2="66" />
        <line x1="302" y1="82" x2="384" y2="82" />
        <line x1="302" y1="98" x2="384" y2="98" />
        <line x1="302" y1="114" x2="384" y2="114" />
        <line x1="302" y1="130" x2="384" y2="130" />
        <line x1="322" y1="34" x2="322" y2="50" />
        <line x1="360" y1="34" x2="360" y2="50" />
        <line x1="312" y1="50" x2="312" y2="66" />
        <line x1="344" y1="50" x2="344" y2="66" />
        <line x1="372" y1="50" x2="372" y2="66" />
        <line x1="322" y1="66" x2="322" y2="82" />
        <line x1="360" y1="66" x2="360" y2="82" />
      </g>
      {/* chimney shelf with pots */}
      <rect x="292" y="26" width="102" height="7" rx="3.5" fill="#c98a4b" stroke={INK} strokeWidth={1.6} />
      <path d="M300 26 a6 5 0 0 0 12 0 z" fill="var(--wb-amber)" stroke={INK} strokeWidth={1.4} />
      <ellipse cx="326" cy="22" rx="8" ry="4.5" fill="var(--wb-orange)" stroke={INK} strokeWidth={1.4} />
      <circle cx="352" cy="21" r="5" fill="var(--wb-cream)" stroke={INK} strokeWidth={1.4} />
      <rect x="364" y="12" width="14" height="14" rx="3" fill="#fffaf0" stroke={INK} strokeWidth={1.5} />
      {/* glowing arched mouth */}
      <path d="M 312 140 L 312 96 Q 312 76 343 76 Q 374 76 374 96 L 374 140 Z" fill="var(--oven-dark)" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
      <ellipse cx="343" cy="128" rx="26" ry="9" fill="url(#wb-hearth3)" className="bb-glow" />
      <path d="M 330 128 c -5 -8 3 -11 2 -19 c 6 5 9 9 8 16 c 4 -3 4 -7 4 -11 c 6 6 6 13 0 19 c -5 5 -11 4 -14 -3 z" fill="var(--wb-orange)" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M 348 130 c -3 -6 2 -8 1 -14 c 4 4 6 6 5 11 c 3 -2 3 -5 3 -8 c 4 4 4 9 -1 13 c -3 3 -7 2 -8 -2 z" fill="var(--wb-amber)" />

      {/* counter line (midground) */}
      <rect y={FLOOR} width="396" height="40" fill="var(--wb-amber)" />
      <rect y={FLOOR} width="396" height="5" fill="var(--wb-shade)" opacity="0.55" />
      <rect y={FLOOR + 5} width="396" height="35" fill="var(--wb-shade)" opacity="0.28" />

      {/* foreground flour-dusted work table */}
      <rect x="170" y={TABLE_TOP} width="122" height="9" rx="4.5" fill="#c98a4b" stroke={INK} strokeWidth={1.8} />
      <rect x="170" y={TABLE_TOP} width="122" height="4" rx="2" fill="var(--wb-cream)" opacity="0.55" />
      <rect x="176" y={TABLE_TOP + 9} width="8" height={FLOOR - TABLE_TOP - 9} fill="#a06a35" stroke={INK} strokeWidth={1.6} />
      <rect x="278" y={TABLE_TOP + 9} width="8" height={FLOOR - TABLE_TOP - 9} fill="#a06a35" stroke={INK} strokeWidth={1.6} />
      {/* flour dust on the table top */}
      <ellipse cx="215" cy={TABLE_TOP + 2.5} rx="17" ry="2.6" fill="var(--wb-paper)" opacity="0.85" />
      <g fill="var(--wb-paper)" opacity="0.9">
        <circle cx="200" cy={TABLE_TOP + 2} r="0.9" />
        <circle cx="228" cy={TABLE_TOP + 3} r="0.8" />
        <circle cx="252" cy={TABLE_TOP + 2} r="0.9" />
        <circle cx="270" cy={TABLE_TOP + 3} r="0.8" />
        <circle cx="218" cy={TABLE_TOP + 4} r="0.7" />
      </g>
      {/* the big boule */}
      <circle cx="193" cy={TABLE_TOP - 9} r="10.5" fill="var(--wb-cream)" stroke={INK} strokeWidth={1.8} />
      <path d={`M187 ${TABLE_TOP - 12} q3 -3 6 0 M194 ${TABLE_TOP - 9} q3 -3 6 0`} stroke="#c98a4b" strokeWidth={1.6} fill="none" strokeLinecap="round" />

      {/* the player's baker, mixing — the spoon rides inside the hand group,
          so it stays in the bowl AND in the grip through the stir loop */}
      <g transform={`translate(${BX}, ${BY})`}>
        <BakerFigure variant={variant} pose="mix" />
      </g>

      {/* batter bowl CENTERED on the table — drawn in TWO layers so the bowl
          renders IN FRONT of the spoon (owner fix: "spoon in bowl", not
          "spoon in front of bowl"). The stir pose's spoon tip lands inside
          it (bowl local anchor (6, 93) → scene (BOWL_CX-2, BY+96)).
          Layer 1 (after the baker): the batter surface — the spoon handle
          disappears through it. Layer 2: the bowl's front wall + rim — it
          overlaps the blade and the lower handle, so the blade reads as
          submerged inside the bowl. */}
      <ellipse cx={BOWL_CX} cy={BOWL_CY - 8} rx={14} ry={4.4} fill="#8a5a2b" stroke={INK} strokeWidth={1.8} />
      <ellipse cx={BOWL_CX - 3} cy={BOWL_CY - 9} rx={5} ry={1.7} fill="#a9744a" />
      <path
        d={`M ${BOWL_CX - 14} ${BOWL_CY - 8} Q ${BOWL_CX - 14} ${BOWL_CY + 6} ${BOWL_CX} ${BOWL_CY + 6} Q ${BOWL_CX + 14} ${BOWL_CY + 6} ${BOWL_CX + 14} ${BOWL_CY - 8} Z`}
        fill="#fffaf0"
        stroke={INK}
        strokeWidth={2.2}
      />
      <g fill="none" stroke="#fffaf0" strokeWidth={3} strokeLinecap="round" opacity="0.8">
        <path className="bb-steam" d={`M ${BOWL_CX - 5} ${BOWL_CY - 16} c 3 -4 -3 -7 0 -11`} />
        <path className="bb-steam bb-steam-2" d={`M ${BOWL_CX + 6} ${BOWL_CY - 17} c 3 -4 -3 -7 0 -11`} />
      </g>

      {/* atmosphere vignette */}
      <rect width="396" height="190" fill="url(#wb-vignette3)" />
    </svg>
  );
}
