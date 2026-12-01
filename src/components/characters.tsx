import {
  APRONS,
  HAIR_COLORS,
  HAIRSTYLES,
  PRESETS,
  SKINS,
  mergeAvatarChoice,
  resolveAvatar,
  type AvatarChoice,
  type AvatarVariant,
} from '../game/avatar';
import { POSE_ANCHORS, trayAnchorsAt } from '../game/inGamePoses';
import { useGame } from '../game/store';

/**
 * characters.tsx — the Warm Bakery flat-2D human figures (v2, wiring session).
 *
 * BINDING construction: .vibe/skills/benchbake-characters as amended by the
 * owner-approved character-demo.html (rev2 proposals — see the skill's v2
 * section and DECISIONS.md):
 *
 *  - Natural ~7-head proportions: viewBox 0 0 72 150, head r=10.5 at
 *    (36, 14.5) ≈ 1/7 of standing height; neck trunk; slim torso with a
 *    visible waist→hip silhouette (shoulders 34u → waist 24u → hips 30u);
 *    shirt base with apron bib + waist skirt + shoulder straps (layering).
 *  - Tapered limbs: upper arm 6.6u sleeve → forearm 4.4u skin; thigh 7.4u →
 *    shin 5.6u; elbow/knee joints overlap. Shoes with toe box + heel planted
 *    on the floor line (sole y=146.5, floor y=148) + soft ground shadow.
 *  - Realistic-but-flat hands: palm ellipse + thumb + 3 finger lines; when
 *    gripping, the tool handle is drawn FIRST inside the forearm group, the
 *    palm over it, finger lines over the palm — grip-correct in every frame.
 *  - Pose library: stand, mix (spoon IN the bowl AND in the hand, other hand
 *    on the rim), tray (both palms on the tray rear edge — the scene's slide
 *    group carries them), peel (both hands on the long handle, blade low +
 *    level at the oven mouth carrying the loaf), peek, judge, explain, write.
 *    The stir/tray/peel anchors are imported from src/game/inGamePoses.ts and
 *    verified by src/game/inGamePoseContact.test.ts.
 *  - Animation animates JOINTS (inline transform-origin at the elbow/head),
 *    smooth loops in motion.css, frozen under prefers-reduced-motion.
 *
 * The player picks from the full matrix (4 skins × 6 hairstyles × 4 hair
 * colors × 4 aprons + 6 presets) — src/game/avatar.ts; the resolved variant
 * is passed in as `variant` (see useAvatar()).
 *
 * Palette: illustration-layer --wb-* tokens + the avatar's own hexes. No text
 * renders on these figures, so the §9 floors are unaffected.
 */

export type Pose = 'stand' | 'mix' | 'tray' | 'peel' | 'peek' | 'judge' | 'explain' | 'write';

/** The player's current avatar from the store, resolved for rendering. */
export function useAvatar(): AvatarVariant {
  const { state } = useGame();
  return resolveAvatar(state.avatar);
}

const INK = 'var(--wb-ink)';
const SHIRT = '#fffaf0';
const TROUSERS = '#4a3524';
const SHOE = '#2f1e10';
const PEEL_WOOD = '#c98a4b';

/** Figure-local space: viewBox 0 0 72 150, floor line y=148 (inGamePoses.ts). */
export const FIG_W = 72;
export const FIG_H = 150;

/* ------------------------------------------------------------------ */
/* Body parts                                                          */
/* ------------------------------------------------------------------ */

/** Soft ground shadow — every standing figure casts one (no floaters). */
function GroundShadow() {
  return <ellipse cx={36} cy={147.5} rx={20} ry={3.4} fill="rgba(90, 55, 20, 0.18)" />;
}

/** Tapered two-segment legs + shoes (toe box + heel) on the floor line.
 *  `bent` = one knee steps out (tray / peel poses). */
function Legs({ bent = false }: { bent?: boolean }) {
  const L = bent ? { h: [30, 90] as Pt, k: [24, 116] as Pt, a: [26, 140] as Pt, shoeX: 19.5 } : { h: [30, 90] as Pt, k: [28.5, 118] as Pt, a: [29, 141] as Pt, shoeX: 22.5 };
  const R = bent ? { h: [42, 90] as Pt, k: [48, 114] as Pt, a: [45, 140] as Pt, shoeX: 38.5 } : { h: [42, 90] as Pt, k: [43.5, 118] as Pt, a: [43, 141] as Pt, shoeX: 36 };
  const leg = (g: { h: Pt; k: Pt; a: Pt; shoeX: number }) => (
    <g key={`${g.shoeX}`}>
      <line x1={g.h[0]} y1={g.h[1]} x2={g.k[0]} y2={g.k[1]} stroke={TROUSERS} strokeWidth={7.4} strokeLinecap="round" />
      <line x1={g.k[0]} y1={g.k[1]} x2={g.a[0]} y2={g.a[1]} stroke={TROUSERS} strokeWidth={5.6} strokeLinecap="round" />
      {/* shoe: toe box + heel, sole planted on the floor line (y=146.5) */}
      <rect x={g.shoeX} y={139.5} width={13.5} height={7} rx={3.4} fill={SHOE} />
      <rect x={g.shoeX} y={144.6} width={4.6} height={2.4} rx={1.1} fill={SHOE} />
    </g>
  );
  return (
    <g>
      {leg(L)}
      {leg(R)}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Hair — the 6 owner-confirmed styles (character-demo.html)           */
/* ------------------------------------------------------------------ */

function Hair({ style, color }: { style: string; color: string }) {
  const cap = (
    <path
      d="M25.8,12.5 Q26.5,4 36,4 Q45.5,4 46.2,12.5 Q41,8.4 36,8.4 Q31,8.4 25.8,12.5 Z"
      fill={color}
      stroke={INK}
      strokeWidth={1.6}
      strokeLinejoin="round"
    />
  );
  switch (style) {
    case 'short':
      return (
        <>
          {cap}
          <path d="M25.8,12.5 Q27,16.5 29,17.5 L29,11.5 Z M46.2,12.5 Q45,16.5 43,17.5 L43,11.5 Z" fill={color} />
        </>
      );
    case 'long':
      return (
        <>
          {cap}
          <path d="M25.8,11.5 C24,20 24,32 26.5,44 L32.5,44 C30,33 30,20 31,11.5 Z" fill={color} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M46.2,11.5 C48,20 48,32 45.5,44 L39.5,44 C42,33 42,20 41,11.5 Z" fill={color} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
        </>
      );
    case 'bun':
      return (
        <>
          <circle cx={36} cy={2.8} r={4.8} fill={color} stroke={INK} strokeWidth={1.6} />
          {cap}
        </>
      );
    case 'curly':
      return (
        <>
          {[
            [28, 8],
            [32, 5.2],
            [36, 4.4],
            [40, 5.2],
            [44, 8],
          ].map(([x, y]) => (
            <circle key={`${x},${y}`} cx={x} cy={y} r={3.8} fill={color} stroke={INK} strokeWidth={1.3} />
          ))}
          <circle cx={26.2} cy={13} r={3.1} fill={color} stroke={INK} strokeWidth={1.3} />
          <circle cx={45.8} cy={13} r={3.1} fill={color} stroke={INK} strokeWidth={1.3} />
        </>
      );
    case 'ponytail':
      return (
        <>
          {cap}
          <path d="M44.5,8.5 Q51,13 50,24 Q49.5,31 45.5,32.5 Q43.5,28 44.5,22.5 Q45.5,14.5 42.5,10.5 Z" fill={color} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
          <rect x={43} y={9} width={4.6} height={3.2} rx={1.6} fill={INK} />
        </>
      );
    case 'bob':
    default:
      return (
        <>
          {cap}
          <path d="M25.8,10.5 C24.8,19 25.4,27 28,29 L32.5,27.5 C30.6,22 30.6,15.5 31,10.5 Z" fill={color} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M46.2,10.5 C47.2,19 46.6,27 44,29 L39.5,27.5 C41.4,22 41.4,15.5 41,10.5 Z" fill={color} stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
        </>
      );
  }
}

/** Head ≈ 1/7 of height (r=10.5 in a 150-unit figure) + face + hairstyle. */
function Head({ v, tilt }: { v: AvatarVariant; tilt?: boolean }) {
  return (
    <g className={tilt ? 'wb-head--peek' : undefined}>
      <circle cx={36} cy={14.5} r={10.5} fill={v.skin} stroke={INK} strokeWidth={2} />
      <circle cx={26.2} cy={15.5} r={2.1} fill={v.skin} stroke={INK} strokeWidth={1.2} />
      <Hair style={v.hairId} color={v.hairColor} />
      <circle cx={32.4} cy={14.8} r={1.35} fill={INK} />
      <circle cx={39.6} cy={14.8} r={1.35} fill={INK} />
      <path d="M30.6,11.6 q1.8,-1.2 3.4,-0.4" fill="none" stroke={INK} strokeWidth={1.1} strokeLinecap="round" />
      <path d="M40,11.2 q1.6,-0.8 3.4,0.4" fill="none" stroke={INK} strokeWidth={1.1} strokeLinecap="round" />
      <path d="M32.8,19 Q36,21.6 39.2,19" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Hands + arms — tapered segments, tool inside the forearm group      */
/* ------------------------------------------------------------------ */

type Pt = [number, number];

/** Realistic-but-flat hand: palm + thumb + 3 finger separation lines.
 *  The tool handle was drawn BEFORE this, so the palm sits over the handle
 *  and the finger lines over the palm — grip-correct. */
function Hand({ x, y, angDeg, skin }: { x: number; y: number; angDeg: number; skin: string }) {
  const a = (angDeg * Math.PI) / 180;
  const fx = Math.cos(a);
  const fy = Math.sin(a);
  const px = -fy;
  const py = fx;
  const fingers = [0, 1, 2].map((i) => {
    const t = -2.2 + i * 2.2;
    return (
      <line
        key={i}
        x1={x + px * t - fx * 1.2}
        y1={y + py * t - fy * 1.2}
        x2={x + px * t + fx * 3.4}
        y2={y + py * t + fy * 3.4}
        stroke={INK}
        strokeWidth={1}
        strokeLinecap="round"
      />
    );
  });
  return (
    <g transform={`rotate(${angDeg} ${x} ${y})`}>
      <ellipse cx={x} cy={y} rx={4.9} ry={4} fill={skin} stroke={INK} strokeWidth={1.4} />
      <circle cx={x + 4.2} cy={y - 2.4} r={1.8} fill={skin} stroke={INK} strokeWidth={1.1} />
      {fingers}
    </g>
  );
}

/** Flat resting hand (on a rim / pad): palm + thumb, no finger wrap. */
function FlatHand({ x, y, skin }: { x: number; y: number; skin: string }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={4.9} ry={4} fill={skin} stroke={INK} strokeWidth={1.4} />
      <circle cx={x + 4.2} cy={y - 2.4} r={1.8} fill={skin} stroke={INK} strokeWidth={1.1} />
    </g>
  );
}

interface ArmSpec {
  /** shoulder, elbow, wrist in absolute figure coords */
  s: Pt;
  e: Pt;
  w: Pt;
  /** CSS joint-animation class for the forearm group (origin = elbow) */
  cls?: string;
  /** Tool drawn inside the forearm group, BEFORE the palm (grip rule). */
  tool?: React.JSX.Element;
  /** Hand rests flat on something (bowl rim / notepad) — no finger wrap. */
  flat?: boolean;
  /**
   * Tray-slide support (M12 close-out, kept): the forearm stroke is extended
   * by `reach` and the palm is NOT drawn here — the scene draws the palms
   * inside the sliding tray group (TRAY_HANDS), so the hands ride the tray's
   * rear edge in every frame of the slide.
   */
  reach?: Pt;
}

function Arm({ v, spec }: { v: AvatarVariant; spec: ArmSpec }) {
  const { s, e, w, cls, tool, flat, reach } = spec;
  const mid: Pt = [(e[0] + w[0]) / 2, (e[1] + w[1]) / 2];
  const wristEnd: Pt = reach ? [w[0] + reach[0], w[1] + reach[1]] : w;
  const ang = (Math.atan2(w[1] - e[1], w[0] - e[0]) * 180) / Math.PI;
  return (
    <>
      {/* upper arm (shirt sleeve) */}
      <line x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1]} stroke={SHIRT} strokeWidth={6.6} strokeLinecap="round" />
      {/* forearm group — animated around the elbow; carries tool + hand */}
      <g
        className={cls}
        style={cls ? { transformBox: 'view-box', transformOrigin: `${e[0]}px ${e[1]}px` } : undefined}
      >
        {tool}
        {/* sleeve ends mid-forearm, then skin (extended by `reach` for the tray slide) */}
        <line x1={e[0]} y1={e[1]} x2={mid[0]} y2={mid[1]} stroke={SHIRT} strokeWidth={6} strokeLinecap="round" />
        <line x1={mid[0]} y1={mid[1]} x2={wristEnd[0]} y2={wristEnd[1]} stroke={v.skin} strokeWidth={4.4} strokeLinecap="round" />
        {!reach && (flat ? <FlatHand x={w[0]} y={w[1]} skin={v.skin} /> : <Hand x={w[0]} y={w[1]} angDeg={ang} skin={v.skin} />)}
      </g>
    </>
  );
}

/** The tray pose's palm anchors at lift 0 (scene slide group renders the
 *  hands here; elevated ovens use trayAnchorsAt(lift).hands instead). */
export const TRAY_HANDS: readonly Pt[] = POSE_ANCHORS.tray.hands;

/** One hand for the tray-slide group (drawn inside the sliding group so the
 *  palms ride the tray's rear edge through the whole slide). */
export function TrayPalm({ v, at }: { v: AvatarVariant; at: Pt }) {
  return <Hand x={at[0]} y={at[1]} angDeg={-8} skin={v.skin} />;
}

/* ---- tools (drawn inside the forearm group so they ride with the hand) ---- */

function SpoonTool({ wrist, tip, handleColor = '#8a5a2b' }: { wrist: Pt; tip: Pt; handleColor?: string }) {
  const tang = (Math.atan2(tip[1] - wrist[1], tip[0] - wrist[0]) * 180) / Math.PI;
  return (
    <g>
      <line x1={wrist[0]} y1={wrist[1]} x2={tip[0]} y2={tip[1]} stroke={handleColor} strokeWidth={3} strokeLinecap="round" />
      <ellipse cx={tip[0]} cy={tip[1]} rx={3.6} ry={2.8} fill="#a89a80" stroke={INK} strokeWidth={1} transform={`rotate(${tang} ${tip[0]} ${tip[1]})`} />
    </g>
  );
}

function PencilTool({ wrist, tip }: { wrist: Pt; tip: Pt }) {
  return (
    <g>
      <line x1={wrist[0]} y1={wrist[1]} x2={tip[0]} y2={tip[1]} stroke="#e8a13c" strokeWidth={3} strokeLinecap="round" />
      <circle cx={tip[0]} cy={tip[1]} r={1.4} fill={INK} />
    </g>
  );
}

/** The peel (handle + blade + loaf) — drawn BEFORE the arms so both hands
 *  grip over the handle (peel-load pose, per the owner's reference photo). */
function PeelTool() {
  const a = POSE_ANCHORS.peel;
  const ang = (Math.atan2(a.handleTo[1] - a.handleFrom[1], a.handleTo[0] - a.handleFrom[0]) * 180) / Math.PI;
  return (
    <g>
      <line x1={a.handleFrom[0]} y1={a.handleFrom[1]} x2={a.handleTo[0]} y2={a.handleTo[1]} stroke={PEEL_WOOD} strokeWidth={4} strokeLinecap="round" />
      <ellipse cx={a.blade.cx} cy={a.blade.cy} rx={a.blade.rx} ry={a.blade.ry} fill={PEEL_WOOD} stroke={INK} strokeWidth={1.6} transform={`rotate(${ang} ${a.blade.cx} ${a.blade.cy})`} />
      <circle cx={a.loaf.cx} cy={a.loaf.cy} r={a.loaf.r} fill="var(--wb-cream)" stroke={INK} strokeWidth={1.5} />
      <path d={`M ${a.loaf.cx - 3} ${a.loaf.cy - 3} q 3 -2.5 6 0`} stroke="#c98a4b" strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Torso — shirt base + apron (bib, waist skirt, shoulder straps)      */
/* ------------------------------------------------------------------ */

function Torso({ v, pose, traySlide, trayLift }: { v: AvatarVariant; pose: Pose; traySlide?: number; trayLift?: number }) {
  const lean = pose === 'mix' ? -6 : pose === 'peel' ? -8 : pose === 'write' ? -5 : pose === 'tray' ? -3 : 0;
  const idle = pose === 'stand';
  return (
    <g transform={lean ? `rotate(${lean} 36 88)` : undefined}>
      <g className={idle ? 'wb-torso--idle' : undefined}>
        {/* neck trunk — never a floating head */}
        <rect x={33.2} y={23} width={5.6} height={9} fill={v.skin} />
        {/* shirt: slim shoulders (≈1.7× head width) with waist→hip silhouette */}
        <path
          d="M19,36 Q36,28 53,36 L48,62 Q47,68 50,76 L51.5,84 Q36,90 20.5,84 L22,76 Q25,68 24,62 Z"
          fill={SHIRT}
          stroke={INK}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {/* apron waist skirt */}
        <path d="M24,62 L48,62 L51,84 Q36,90 21,84 Z" fill={v.apron} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        {/* apron bib */}
        <path d="M28,38 L44,38 L43,63 L29,63 Z" fill={v.apron} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        {/* apron straps go OVER the shoulders */}
        <path d="M24.5,34.5 L28.5,40" stroke={v.strap} strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <path d="M47.5,34.5 L43.5,40" stroke={v.strap} strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <Head v={v} tilt={pose === 'peek' || pose === 'peel'} />
        {pose === 'peel' && <PeelTool />}
        <ArmsForPose v={v} pose={pose} traySlide={traySlide} trayLift={trayLift} />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Pose library — one construction, absolute coords in 0 0 72 150      */
/* ------------------------------------------------------------------ */

function reachFor(traySlide: number | undefined): Pt {
  return traySlide ? [traySlide, 0] : [0, 0];
}

function ArmsForPose({ v, pose, traySlide, trayLift }: { v: AvatarVariant; pose: Pose; traySlide?: number; trayLift?: number }) {
  const L: ArmSpec = { s: [17.5, 38], e: [14, 58], w: [16, 78] };
  const R: ArmSpec = { s: [54.5, 38], e: [58, 58], w: [56, 78] };
  const stir = POSE_ANCHORS.stir;
  const peel = POSE_ANCHORS.peel;
  switch (pose) {
    case 'mix':
      // Stirring AT the work table (owner fix): the bowl stands on the table,
      // the spoon blade is submerged in the batter, the gripping hand is ON
      // the handle, the other hand steadies the bowl rim OUTSIDE the bowl.
      return (
        <>
          <Arm v={v} spec={{ s: L.s, e: [8, 58], w: stir.steadyHand, flat: true }} />
          <Arm
            v={v}
            spec={{
              s: R.s,
              e: [64, 56],
              w: stir.handleFrom,
              cls: 'wb-spoon-arm',
              tool: <SpoonTool wrist={stir.handleFrom} tip={stir.spoonTip} />,
            }}
          />
        </>
      );
    case 'tray': {
      // Both palms on the tray's rear edge; the scene draws the tray + palms
      // in one slide group that slides fully in, centered. `trayLift` raises
      // the whole pose (elevated countertop oven): wrists ride the lifted
      // hand anchors, elbows rise with them — a natural chest-height hold,
      // never a stretched arm.
      const lift = trayLift ?? 0;
      const hands = trayAnchorsAt(lift).hands;
      return (
        <>
          <Arm v={v} spec={{ s: L.s, e: [24, 56 - lift * 0.75], w: hands[0], reach: reachFor(traySlide) }} />
          <Arm v={v} spec={{ s: R.s, e: [64, 54 - lift * 0.75], w: hands[1], reach: reachFor(traySlide) }} />
        </>
      );
    }
    case 'peel':
      // Peel load (owner reference photo): both hands on the long handle,
      // blade low + level carrying the loaf toward the oven mouth, lean in.
      return (
        <>
          <Arm v={v} spec={{ s: L.s, e: [10, 54], w: peel.hands[0] }} />
          <Arm v={v} spec={{ s: R.s, e: [48, 44], w: peel.hands[1] }} />
        </>
      );
    case 'peek':
      // Head tilted toward the window; right hand shielding the eyes.
      return (
        <>
          <Arm v={v} spec={L} />
          <Arm v={v} spec={{ s: R.s, e: [58, 30], w: [48, 22], flat: true }} />
        </>
      );
    case 'judge':
      // Tasting spoon near the chin (gently bobbing); left hand on the notepad.
      return (
        <>
          <Arm v={v} spec={{ s: L.s, e: [10, 52], w: [13, 66], flat: true }} />
          <Arm
            v={v}
            spec={{
              s: R.s,
              e: [60, 36],
              w: [48, 26],
              cls: 'wb-forearm--judge',
              tool: <SpoonTool wrist={[48, 26]} tip={[44, 22]} handleColor="#a89a80" />,
            }}
          />
        </>
      );
    case 'explain':
      // Free hand palm-up gesturing; the other holds a resting spoon.
      return (
        <>
          <Arm v={v} spec={{ s: L.s, e: [10, 50], w: [16, 66], tool: <SpoonTool wrist={[16, 66]} tip={[13, 76]} /> }} />
          <Arm v={v} spec={{ s: R.s, e: [62, 44], w: [64, 36], cls: 'wb-forearm--gesture' }} />
        </>
      );
    case 'write':
      // Pencil gripped, leaning over the notepad.
      return (
        <>
          <Arm v={v} spec={L} />
          <Arm
            v={v}
            spec={{
              s: R.s,
              e: [56, 58],
              w: [44, 80],
              cls: 'wb-forearm--write',
              tool: <PencilTool wrist={[44, 80]} tip={[40, 86]} />,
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
  trayLift,
}: {
  variant: AvatarVariant;
  pose?: Pose;
  /** Tray-slide distance (local units): the tray pose's palms ride the slide. */
  traySlide?: number;
  /** Tray-pose lift (local units): raised hold for an elevated oven. */
  trayLift?: number;
}) {
  const bent = pose === 'tray' || pose === 'peel';
  return (
    <g>
      <GroundShadow />
      <Legs bent={bent} />
      <Torso v={variant} pose={pose} traySlide={traySlide} trayLift={trayLift} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* AvatarPicker — the full option matrix (wiring session)              */
/* ------------------------------------------------------------------ */

/** A small head swatch: skin + hairstyle + hair color. */
function HeadSwatch({ skin, hairId, hairColor }: { skin: string; hairId: string; hairColor: string }) {
  return (
    <svg width={26} height={26} viewBox="0 0 72 72" aria-hidden>
      <circle cx={36} cy={36} r={16} fill={skin} stroke={INK} strokeWidth={2.4} />
      <g transform="translate(36 36) scale(1.52) translate(-36 -14.5)">
        <Hair style={hairId} color={hairColor} />
      </g>
      <circle cx={31} cy={37} r={1.8} fill={INK} />
      <circle cx={41} cy={37} r={1.8} fill={INK} />
      <path d="M32,43 Q36,46 40,43" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

function CircleSwatch({ hex }: { hex: string }) {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
      <circle cx={12} cy={12} r={9} fill={hex} stroke={INK} strokeWidth={2} />
    </svg>
  );
}

function ApronSwatch({ apron, strap }: { apron: string; strap: string }) {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
      <path d="M5,7 Q12,3 19,7 L18,19 Q12,21 6,19 Z" fill={apron} stroke={INK} strokeWidth={2} />
      <path d="M8,6 L10,10 M16,6 L14,10" stroke={strap} strokeWidth={2.4} strokeLinecap="round" />
    </svg>
  );
}

interface PickerButtonProps {
  testId: string;
  label: string;
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function PickerButton({ testId, label, pressed, onClick, children }: PickerButtonProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onClick}
      style={{
        minWidth: 44,
        minHeight: 44,
        padding: '5px 8px',
        borderRadius: 14,
        cursor: 'pointer',
        border: pressed ? '3px solid var(--wb-shade)' : '2px solid var(--wb-border)',
        background: pressed ? 'var(--wb-tab)' : 'var(--panel-soft)',
        color: 'var(--choc)',
        fontFamily: 'var(--font-body)',
        fontWeight: 600,
        fontSize: 12,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
      }}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

function PickerGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {children}
    </div>
  );
}

/**
 * AvatarPicker — the full matrix: 6 one-click presets + 4 skins × 6
 * hairstyles × 4 hair colors × 4 aprons, all 44px, aria-pressed carries the
 * selection. Controlled by the shell (StartScreen renders outside the
 * Provider, so App passes value + onPick down).
 */
export function AvatarPicker({
  value,
  onPick,
}: {
  value: AvatarChoice;
  onPick: (patch: Partial<AvatarChoice>) => void;
}) {
  const resolved = resolveAvatar(value);
  return (
    <div data-testid="avatar-picker" style={{ display: 'grid', gap: 10 }}>
      <div>
        <p style={{ margin: '0 0 6px', fontSize: 12, color: 'var(--cocoa)', fontWeight: 700 }}>Complete bakers</p>
        <PickerGroup label="Complete baker presets">
          {PRESETS.map((p) => (
            <PickerButton
              key={p.id}
              testId={`avatar-preset-${p.id}`}
              label={p.label}
              pressed={resolved.presetId === p.id}
              onClick={() => onPick({ ...p.choice })}
            >
              <span style={{ display: 'inline-flex' }} aria-hidden>
                <HeadSwatch
                  skin={SKINS[p.choice.skin].hex}
                  hairId={HAIRSTYLES[p.choice.hair].id}
                  hairColor={HAIR_COLORS[p.choice.hairColor].hex}
                />
              </span>
            </PickerButton>
          ))}
        </PickerGroup>
      </div>
      <div>
        <p style={{ margin: '0 0 6px', fontSize: 12, color: 'var(--cocoa)', fontWeight: 700 }}>Skin tone</p>
        <PickerGroup label="Skin tone">
          {SKINS.map((s, i) => (
            <PickerButton
              key={s.id}
              testId={`avatar-skin-${s.id}`}
              label={s.label}
              pressed={value.skin === i}
              onClick={() => onPick({ skin: i })}
            >
              <span style={{ display: 'inline-flex' }} aria-hidden>
                <CircleSwatch hex={s.hex} />
              </span>
            </PickerButton>
          ))}
        </PickerGroup>
      </div>
      <div>
        <p style={{ margin: '0 0 6px', fontSize: 12, color: 'var(--cocoa)', fontWeight: 700 }}>Hairstyle</p>
        <PickerGroup label="Hairstyle">
          {HAIRSTYLES.map((h, i) => (
            <PickerButton
              key={h.id}
              testId={`avatar-hair-${h.id}`}
              label={h.label}
              pressed={value.hair === i}
              onClick={() => onPick({ hair: i })}
            >
              <span style={{ display: 'inline-flex' }} aria-hidden>
                <HeadSwatch skin={SKINS[value.skin].hex} hairId={h.id} hairColor={HAIR_COLORS[value.hairColor].hex} />
              </span>
            </PickerButton>
          ))}
        </PickerGroup>
      </div>
      <div>
        <p style={{ margin: '0 0 6px', fontSize: 12, color: 'var(--cocoa)', fontWeight: 700 }}>Hair colour</p>
        <PickerGroup label="Hair colour">
          {HAIR_COLORS.map((h, i) => (
            <PickerButton
              key={h.id}
              testId={`avatar-haircolor-${h.id}`}
              label={h.label}
              pressed={value.hairColor === i}
              onClick={() => onPick({ hairColor: i })}
            >
              <span style={{ display: 'inline-flex' }} aria-hidden>
                <CircleSwatch hex={h.hex} />
              </span>
            </PickerButton>
          ))}
        </PickerGroup>
      </div>
      <div>
        <p style={{ margin: '0 0 6px', fontSize: 12, color: 'var(--cocoa)', fontWeight: 700 }}>Apron</p>
        <PickerGroup label="Apron">
          {APRONS.map((a, i) => (
            <PickerButton
              key={a.id}
              testId={`avatar-apron-${a.id}`}
              label={a.label.replace(' apron', '')}
              pressed={value.apron === i}
              onClick={() => onPick({ apron: i })}
            >
              <span style={{ display: 'inline-flex' }} aria-hidden>
                <ApronSwatch apron={a.apron} strap={a.strap} />
              </span>
            </PickerButton>
          ))}
        </PickerGroup>
      </div>
    </div>
  );
}

/** Merge helper re-exported for the shell's dispatch wiring. */
export { mergeAvatarChoice };
