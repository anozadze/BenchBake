import { AVATARS, type AvatarVariant } from '../game/avatar';

import { useGame } from '../game/store';

/**
 * characters.tsx — the Warm Bakery flat-2D human figures (M12).
 *
 * BINDING construction: .vibe/skills/benchbake-characters (owner correction
 * 2026-11-30 — the demo's blob-baker is replaced everywhere by this figure):
 *
 *  - Natural proportions: head ≈ 1/5 of standing height (head r=10 in a
 *    110-unit figure), a neck trunk, torso with apron (straps OVER the
 *    shoulders), two-segment arms (upper arm + forearm with an elbow joint,
 *    sleeves ending mid-forearm), mitten hands that GRIP tools, two-segment
 *    legs, grounded feet + a soft ground shadow. No floating figures.
 *  - Grip rule: the tool is drawn FIRST inside the hand group, then the palm
 *    circle over the handle, then 1–2 finger lines over the handle — so the
 *    hand overlaps the tool in EVERY frame (animated groups carry the tool
 *    with the hand; keyframes never detach the grip).
 *  - Pose library (one construction, reused per scene): stand, mix (spoon in
 *    bowl AND in hand; other hand on the bowl rim), tray (both hands on the
 *    tray edge, one knee bent), peek (head tilt + hand on the oven handle),
 *    judge (tasting spoon near the chin, other hand on the notepad),
 *    explain (palm-up gesture, tool resting in the other hand), write
 *    (lean over the pad, pencil gripped).
 *  - Animation animates JOINTS: each animated group gets an inline
 *    transform-origin at its joint (view-box coords, the proven bb-arm
 *    pattern) and a smooth keyframe loop from motion.css. Under
 *    prefers-reduced-motion the loops freeze at a natural pose — the grip
 *    stays correct because the tool lives inside the hand group.
 *
 * Palette: illustration-layer tokens only (--wb-*) + the avatar's own
 * skin/hair/apron hexes from src/game/avatar.ts. No text renders on these
 * figures, so the §9 floors are unaffected (skin-vs-scene legibility is
 * covered by the M12 self-audit row in DECISIONS.md).
 */

export type Pose = 'stand' | 'mix' | 'tray' | 'peek' | 'judge' | 'explain' | 'write';

/** The player's current avatar variant from the store (illustrations call this). */
export function useAvatar(): AvatarVariant {
  const { state } = useGame();
  return AVATARS[Math.min(AVATARS.length - 1, Math.max(0, state.avatar))] ?? AVATARS[0];
}

const INK = 'var(--wb-ink)';
const TROUSERS = '#4a3524';
const SHOE = '#2f1e10';

/* ------------------------------------------------------------------ */
/* Body parts                                                          */
/* ------------------------------------------------------------------ */

/** Soft ground shadow — every standing figure casts one (no floaters).
 *  Local floor line is y≈102 (shoe soles). */
function GroundShadow() {
  return <ellipse cx={32} cy={101.5} rx={17} ry={3.2} fill="rgba(90, 55, 20, 0.18)" />;
}

/** Two-segment legs + grounded shoes. `bent` = one knee steps out (tray pose). */
function Legs({ bent = false }: { bent?: boolean }) {
  const left = bent ? 'M27,64 L24,82 L24,99' : 'M27,64 L25.5,82 L25.5,99';
  const right = bent ? 'M37,64 L44,80 L41,98' : 'M37,64 L38.5,82 L38.5,99';
  return (
    <g>
      <path d={left} fill="none" stroke={TROUSERS} strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d={right} fill="none" stroke={TROUSERS} strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={bent ? 19.5 : 21} y={96.5} width={10} height={5.5} rx={2.6} fill={SHOE} />
      <rect x={bent ? 36.5 : 34} y={96.5} width={10} height={5.5} rx={2.6} fill={SHOE} />
    </g>
  );
}

/** Torso (shoulders ≈ 1.6 × head width, tapered to the waist) + apron with
 *  straps over the shoulders + neck + head + arms. `lean` rotates the whole
 *  upper body around the hips (mix / write poses). */
function Torso({ v, pose, traySlide }: { v: AvatarVariant; pose: Pose; traySlide?: number }) {
  const lean = pose === 'mix' ? -6 : pose === 'write' ? -5 : 0;
  const idle = pose === 'stand';
  return (
    <g transform={lean ? `rotate(${lean} 32 64)` : undefined}>
      <g className={idle ? 'wb-torso--idle' : undefined}>
        {/* neck trunk — never a floating head */}
        <rect x={29.6} y={23.5} width={4.8} height={9} fill={v.skin} />
        {/* torso */}
        <path
          d="M20,34 Q32,28.5 44,34 L41.5,63 Q32,67.5 22.5,63 Z"
          fill={v.apron}
          stroke={INK}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {/* apron bib */}
        <path d="M26,40 L38,40 L37,61.5 Q32,64 27,61.5 Z" fill="rgba(255,250,240,0.32)" />
        {/* apron straps go OVER the shoulders */}
        <path d="M24.5,33 L27.5,40.5" stroke={v.strap} strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <path d="M39.5,33 L36.5,40.5" stroke={v.strap} strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <Head v={v} peek={pose === 'peek'} />
        <ArmsForPose v={v} pose={pose} traySlide={traySlide} />
      </g>
    </g>
  );
}

/** Head ≈ 1/5 of height, chef hat sitting ON the head circle. */
function Head({ v, peek }: { v: AvatarVariant; peek: boolean }) {
  return (
    <g className={peek ? 'wb-head--peek' : undefined}>
      <circle cx={32} cy={16} r={10} fill={v.skin} stroke={INK} strokeWidth={2} />
      {/* hair peeking under the hat band */}
      <path d="M23.5,13 Q24,19 26,21 L26,14 Z" fill={v.hair} />
      <path d="M40.5,13 Q40,19 38,21 L38,14 Z" fill={v.hair} />
      {/* chef hat ON the head */}
      <rect x={24.5} y={0.5} width={15} height={6.5} rx={3.2} fill="#fffaf0" stroke={INK} strokeWidth={1.6} />
      <rect x={25.5} y={6} width={13} height={4.5} rx={2} fill="#fffaf0" stroke={INK} strokeWidth={1.6} />
      {/* face */}
      <circle cx={28.6} cy={16.5} r={1.35} fill={INK} />
      <circle cx={35.4} cy={16.5} r={1.35} fill={INK} />
      <path d="M29,20.5 Q32,23 35,20.5" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Arms — two segments + mitten hand that grips the tool               */
/* ------------------------------------------------------------------ */

type Pt = [number, number];

interface ArmSpec {
  /** shoulder, elbow, wrist in absolute viewBox coords */
  s: Pt;
  e: Pt;
  w: Pt;
  /** CSS joint-animation class for the forearm group (origin = elbow) */
  cls?: string;
  /** Tool drawn inside the forearm group, BEFORE the palm (grip rule). */
  tool?: (v: AvatarVariant) => React.JSX.Element;
  /** Hand rests on something flat (tray edge / bowl rim / pad). */
  flat?: boolean;
  /**
   * Tray-slide support (owner fix 2026-11-30): the forearm stroke is extended
   * by `reach` and the palm is NOT drawn here — the scene draws the palm inside
   * the sliding tray group, so the hand rides the tray edge in every frame
   * (grip-correct through the whole slide).
   */
  reach?: Pt;
}

function Arm({ spec, v }: { spec: ArmSpec; v: AvatarVariant }) {
  const { s, e, w, cls, tool, flat, reach } = spec;
  const mid: Pt = [(e[0] + w[0]) / 2, (e[1] + w[1]) / 2];
  const wristEnd: Pt = reach ? [w[0] + reach[0], w[1] + reach[1]] : w;
  return (
    <>
      {/* upper arm (sleeve) */}
      <line x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1]} stroke={v.apron} strokeWidth={6.5} strokeLinecap="round" />
      {/* forearm group — animated around the elbow; carries the tool + hand */}
      <g
        className={cls}
        style={cls ? { transformBox: 'view-box', transformOrigin: `${e[0]}px ${e[1]}px` } : undefined}
      >
        {tool?.(v)}
        {/* sleeve ends mid-forearm, then skin (extended by `reach` for the
            tray slide: the palm slides along this stroke) */}
        <line x1={e[0]} y1={e[1]} x2={mid[0]} y2={mid[1]} stroke={v.apron} strokeWidth={6.5} strokeLinecap="round" />
        <line x1={mid[0]} y1={mid[1]} x2={wristEnd[0]} y2={wristEnd[1]} stroke={v.skin} strokeWidth={5} strokeLinecap="round" />
        {!reach && (
          /* mitten hand: palm over the tool handle, thumb notch, finger lines */
          <>
            <circle cx={w[0]} cy={w[1]} r={4.4} fill={v.skin} stroke={INK} strokeWidth={1.5} />
            <circle cx={w[0] + 2.6} cy={w[1] - 1.8} r={1.9} fill={v.skin} stroke={INK} strokeWidth={1.2} />
            {!flat && (
              <>
                <line x1={w[0] - 2.2} y1={w[1] - 1.2} x2={w[0] + 2.4} y2={w[1] - 2.6} stroke={INK} strokeWidth={1} strokeLinecap="round" />
                <line x1={w[0] - 1.8} y1={w[1] + 1.4} x2={w[0] + 2.8} y2={w[1] - 0.2} stroke={INK} strokeWidth={1} strokeLinecap="round" />
              </>
            )}
          </>
        )}
      </g>
    </>
  );
}

/** The tray pose's palm positions (the scene's slide group renders the hands here). */
export const TRAY_HANDS: readonly Pt[] = [
  [41, 80],
  [44, 82],
];

/** One mitten palm for the tray-slide group (drawn inside the sliding group). */
export function TrayPalm({ v, at }: { v: AvatarVariant; at: Pt }) {
  const [x, y] = at;
  return (
    <g>
      <circle cx={x} cy={y} r={4.4} fill={v.skin} stroke={INK} strokeWidth={1.5} />
      <circle cx={x + 2.6} cy={y - 1.8} r={1.9} fill={v.skin} stroke={INK} strokeWidth={1.2} />
      <line x1={x - 2.2} y1={y - 1.2} x2={x + 2.4} y2={y - 2.6} stroke={INK} strokeWidth={1} strokeLinecap="round" />
      <line x1={x - 1.8} y1={y + 1.4} x2={x + 2.8} y2={y - 0.2} stroke={INK} strokeWidth={1} strokeLinecap="round" />
    </g>
  );
}

/* ---- tools (drawn inside the forearm group so they ride with the hand) ---- */

/** A spoon: handle from the wrist along the forearm direction, bowl at the end. */
function spoonTool(wrist: Pt, tip: Pt, handleColor = '#8a5a2b') {
  return (
    <g>
      <line x1={wrist[0]} y1={wrist[1]} x2={tip[0]} y2={tip[1]} stroke={handleColor} strokeWidth={3} strokeLinecap="round" />
      <ellipse cx={tip[0]} cy={tip[1]} rx={3.4} ry={2.6} fill="#a89a80" stroke={INK} strokeWidth={1} transform={`rotate(${Math.atan2(tip[1] - wrist[1], tip[0] - wrist[0]) * 57.3} ${tip[0]} ${tip[1]})`} />
    </g>
  );
}

/** A pencil gripped for writing. */
function pencilTool(wrist: Pt, tip: Pt) {
  return (
    <g>
      <line x1={wrist[0]} y1={wrist[1]} x2={tip[0]} y2={tip[1]} stroke="#e8a13c" strokeWidth={3} strokeLinecap="round" />
      <circle cx={tip[0]} cy={tip[1]} r={1.4} fill={INK} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Pose library — one construction, absolute coords in 0 0 64 110      */
/* ------------------------------------------------------------------ */

function reachFor(_pose: Pose, traySlide: number | undefined): Pt {
  return traySlide ? [traySlide, 0] : [0, 0];
}

function ArmsForPose({ v, pose, traySlide }: { v: AvatarVariant; pose?: Pose; traySlide?: number }) {
  // Default (stand): arms hang at the sides.
  const L: ArmSpec = { s: [20.5, 35], e: [17.5, 46], w: [19, 57] };
  const R: ArmSpec = { s: [43.5, 35], e: [46.5, 46], w: [45, 57] };
  switch (pose) {
    case 'mix':
      // Working AT the work table (owner fix 2026-11-30): the bowl stands ON
      // the table surface, the mixing hand holds the spoon IN the batter, the
      // other hand steadies the bowl rim, torso leaning over the bowl. Bowl
      // anchor (scene-drawn table-top) ≈ local (16, 70); rim at y≈64.
      return (
        <>
          <Arm v={v} spec={{ ...L, e: [12, 50], w: [14, 64], flat: true }} />
          <Arm
            v={v}
            spec={{
              s: R.s,
              e: [48, 52],
              w: [30, 62],
              cls: 'wb-spoon-arm',
              tool: () => spoonTool([30, 62], [19, 69]),
            }}
          />
        </>
      );
    case 'tray':
      // Both hands on the tray's near edge; the scene draws the tray at local
      // x 38..86, y 76..86 and slides tray + palms (rendered via TRAY_HANDS in
      // the scene's slide group) fully into the cavity. `reach` extends the
      // forearm strokes so the palms stay on the strokes through the slide.
      return (
        <>
          <Arm v={v} spec={{ ...L, e: [30, 60], w: TRAY_HANDS[0], flat: true, reach: reachFor(pose, traySlide) }} />
          <Arm v={v} spec={{ s: R.s, e: [47, 57], w: TRAY_HANDS[1], flat: true, reach: reachFor(pose, traySlide) }} />
        </>
      );
    case 'peek':
      // Head tilted toward the window (animated on the Head); right hand
      // shielding the eyes at the brow.
      return (
        <>
          <Arm v={v} spec={L} />
          <Arm v={v} spec={{ s: R.s, e: [47, 25], w: [38.5, 19], flat: true }} />
        </>
      );
    case 'judge':
      // Tasting spoon near the chin (gently bobbing), left hand on the notepad.
      return (
        <>
          <Arm v={v} spec={{ ...L, e: [13.5, 46], w: [17.5, 56], flat: true }} />
          <Arm
            v={v}
            spec={{
              s: R.s,
              e: [51, 43],
              w: [42.5, 30],
              cls: 'wb-forearm--judge',
              tool: () => spoonTool([42.5, 30], [38.5, 25.5], '#a89a80'),
            }}
          />
        </>
      );
    case 'explain':
      // Free hand palm-up gesturing; the other holds a resting spoon.
      return (
        <>
          <Arm
            v={v}
            spec={{
              ...L,
              e: [13, 46],
              w: [19, 57],
              tool: () => spoonTool([19, 57], [16.5, 67]),
            }}
          />
          <Arm v={v} spec={{ s: R.s, e: [52, 41], w: [54.5, 33], cls: 'wb-forearm--gesture' }} />
        </>
      );
    case 'write':
      // Pencil gripped, leaning over the notepad anchor ≈ local (36, 88).
      return (
        <>
          <Arm v={v} spec={L} />
          <Arm
            v={v}
            spec={{
              s: R.s,
              e: [49, 60],
              w: [39, 84],
              cls: 'wb-forearm--write',
              tool: () => pencilTool([39, 84], [35, 89]),
            }}
          />
        </>
      );
    default:
      return (
        <>
          <Arm v={v} spec={L} />
          <Arm v={v} spec={R} />
        </>
      );
  }
}

/* ------------------------------------------------------------------ */
/* The figure                                                          */
/* ------------------------------------------------------------------ */

export function BakerFigure({
  variant,
  pose = 'stand',
  traySlide,
}: {
  variant: AvatarVariant;
  pose?: Pose;
  /** Tray-slide distance (local units): the tray pose's palms ride the slide. */
  traySlide?: number;
}) {
  const bent = pose === 'tray';
  return (
    <g>
      <GroundShadow />
      <Legs bent={bent} />
      <Torso v={variant} pose={pose} traySlide={traySlide} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* AvatarPicker — the M12 personalization control (StartScreen)        */
/* ------------------------------------------------------------------ */

/** A small head-and-shoulders swatch for the picker grid. */
function AvatarSwatch({ v }: { v: AvatarVariant }) {
  return (
    <svg viewBox="0 0 64 64" width={40} height={40} aria-hidden>
      <circle cx={32} cy={30} r={13} fill={v.skin} stroke={INK} strokeWidth={2.4} />
      <rect x={29.4} y={41} width={5.2} height={6} fill={v.skin} />
      <path d="M14,58 Q32,46 50,58 L50,64 L14,64 Z" fill={v.apron} stroke={INK} strokeWidth={2.4} />
      <rect x={22.5} y={8} width={19} height={9} rx={4.5} fill="#fffaf0" stroke={INK} strokeWidth={2} />
      <rect x={24} y={15} width={16} height={6} rx={3} fill="#fffaf0" stroke={INK} strokeWidth={2} />
      <circle cx={27.5} cy={31} r={1.8} fill={INK} />
      <circle cx={36.5} cy={31} r={1.8} fill={INK} />
      <path d="M28.5,36 Q32,38.8 35.5,36" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

/**
 * AvatarPicker — 6 baker variants (skin tone + apron color), 44px round
 * buttons, aria-pressed carries the selection. Controlled by the shell
 * (StartScreen is rendered outside the Provider, so App passes value+onPick).
 */
export function AvatarPicker({
  value,
  onPick,
}: {
  value: number;
  onPick: (index: number) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Pick your baker"
      data-testid="avatar-picker"
      style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}
    >
      {AVATARS.map((v, i) => {
        const selected = i === value;
        return (
          <button
            key={v.id}
            type="button"
            data-testid={`avatar-option-${i}`}
            aria-pressed={selected}
            aria-label={`Baker ${i + 1}: ${v.id}`}
            title={`Baker ${i + 1}`}
            onClick={() => onPick(i)}
            style={{
              minWidth: 44,
              minHeight: 44,
              padding: 4,
              borderRadius: 999,
              cursor: 'pointer',
              border: selected ? '3px solid var(--wb-shade)' : '2px solid var(--wb-border)',
              background: selected ? 'var(--wb-tab)' : 'var(--panel-soft)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AvatarSwatch v={v} />
          </button>
        );
      })}
    </div>
  );
}
