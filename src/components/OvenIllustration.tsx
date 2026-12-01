import type { OvenKind } from '../game/simulation';

import { BakerFigure, GloveMitt, useAvatar, type AvatarVariant } from './characters';

import {
  OVEN_BY,
  OVEN_FLOOR_Y,
  OVEN_GEOMETRY,
  POSE_ANCHORS,
  closeupTransform,
  gloveAnchorsFor,
  ledgeYOf,
  trayLandingRect,
  trayOutRect,
  type OvenGeometry,
  type Rect,
} from '../game/inGamePoses';

/**
 * OvenIllustration — the three game ovens restyled to the owner-approved
 * oven-demo targets (wiring session; references ovens/small.png|medium.jpg|
 * large.jpg):
 *
 *  - Test Oven 🥮 = black countertop ELECTRIC oven on a counter BLOCK
 *    (owner fix: it is a countertop appliance, so it stands ELEVATED on a
 *    plinth — body lifted by `lift`=28, feet on the counter slab — and the
 *    baker stands close beside it, so the tray insert is a short natural
 *    push, never a stretched-arm reach): near-black body, glass door over
 *    the cavity, silver handle, 3 control dials on the right panel.
 *  - Service Oven 🍞 = white WOOD-FIRED range cooker: white body with steel
 *    trim + top rail, open firebox with visible flames on the left, separate
 *    bake compartment on the right, drawer handles below.
 *  - Competition Kitchen 🏆 = dark steel wood-fired BAKEHOUSE oven: arched
 *    fire mouth with brick lining + flames at the hearth, brass towel rail,
 *    wooden peel leaning beside.
 *
 * CRITICAL (owner fix): in the wood-fired ovens the bake tray sits on the
 * stone bake ledge ABOVE the flame chamber — never inside the fire. The
 * ledge line is ledgeYOf(g) per oven (base 83, minus the Test Oven's lift);
 * the hearth flames are drawn well below it in both wood-fired ovens.
 *
 * Scene geometry (baker x, lift, cavity, ledge span, tray landing/tray-out
 * rects) lives in src/game/inGamePoses.ts (OVEN_GEOMETRY) — imported here so
 * the drawn art and the tray-contact tests share one source.
 *
 * The four animation phases are unchanged (owner storyboard): idle →
 * loading → baking → done. Timing windows are unchanged: the 2s loading
 * window and the 1.9s bb-tray-in insert are untouched; the tray-out is a
 * cosmetic 0.9s inside the done phase — pacing is not affected.
 *
 * OWNER PICKS WIRED (2026-11-30 late, "My pick is A2 and T4, but always with
 * oven gloves over the hands"):
 *
 *  - Loading = A2 (scene-cut CLOSE-UP at the oven front): the wide scene cuts
 *    to a zoomed oven front; only two arms reach in from off-screen, their
 *    hands OVEN-GLOVED (GloveMitt — mitts in EVERY close-up hand appearance),
 *    gripping the tray's rear edge. The tray + mitts ride one slide group
 *    (bb-tray-in, original 1.9s) that slides the tray FULLY IN and CENTERED in
 *    the cavity length, bottom on the bake ledge (tray-above-fire rule holds);
 *    the door then closes over it at the loading→baking cut.
 *  - Done = T4 (SUPERSEDES the earlier oven-ledge T2): close-up again —
 *    gloved hands pull the tray straight OUT of the mouth and set it on the
 *    flour-dusted WORKTABLE beside the oven (drawn in every phase), resting
 *    EXACTLY on the tabletop (bottom == tableTopY — never the ground, asserted
 *    by the tray-contact tests). The gentle camera zoom to the browning tray
 *    is kept (bb-zoom-done, 1.06) and fits T4's framing.
 */

export type OvenPhase = 'idle' | 'loading' | 'baking' | 'done';

/**
 * Derive the illustration phase from a scene's countdown state: the first
 * two seconds of a run are the baker placing the tray, then the bake,
 * then the reveal. Shared by all three oven scenes.
 */
export function phaseFromCountdown(
  running: boolean,
  done: boolean,
  secondsLeft: number | undefined,
  runSeconds: number,
): OvenPhase {
  if (running) {
    const elapsed = runSeconds - (secondsLeft ?? 0);
    return elapsed < 2 ? 'loading' : 'baking';
  }
  return done ? 'done' : 'idle';
}

const INK = 'var(--wb-ink)';

/** Scene space: viewBox 0 0 440 190, counter/floor line y=150. */
const FLOOR = OVEN_FLOOR_Y;
/** The new figure (0 0 72 150, floor local y=148) at scale 1: by = FLOOR-148. */
const BY = OVEN_BY;

/** Tray size in scene units (POSE_ANCHORS.tray): 54 x 11. */
const TRAY_W = POSE_ANCHORS.tray.tray.w;
const TRAY_H = POSE_ANCHORS.tray.tray.h;

/** false = the solid, blind competition door */
const GLASS_DOOR: Record<OvenKind, boolean> = { test: true, service: true, competition: false };

/* ------------------------------------------------------------------ */
/* The three restyled oven bodies (owner-approved oven-demo targets)   */
/* ------------------------------------------------------------------ */

/** 🥮 Test Oven — black countertop electric (ovens/small.png) standing ON a
 *  counter block (owner fix: countertop appliance, elevated `lift` above
 *  the floor; the feet rest on the counter slab, never on the ground). */
function TestOvenBody({ lift }: { lift: number }) {
  const slabTop = FLOOR - lift;
  return (
    <g>
      {/* the counter block / plinth: wood cabinet + countertop slab */}
      <rect x={100} y={slabTop} width={244} height={9} rx={4.5} fill="#c98a4b" stroke={INK} strokeWidth={2} />
      <rect x={100} y={slabTop} width={244} height={4} rx={2} fill="var(--wb-cream)" opacity="0.55" />
      <rect x={106} y={slabTop + 9} width={232} height={FLOOR - slabTop - 9} fill="#a06a35" stroke={INK} strokeWidth={1.8} />
      <line x1={222} y1={slabTop + 10} x2={222} y2={FLOOR - 1} stroke={INK} strokeWidth={1.4} opacity="0.6" />
      <rect x={196} y={slabTop + 16} width={52} height={6} rx={3} fill="var(--wb-cream)" stroke={INK} strokeWidth={1.5} />
      {/* the oven body, lifted by `lift` — feet land exactly on the slab top */}
      <g transform={`translate(0 ${-lift})`}>
        <rect x={112} y={54} width={216} height={96} rx={12} fill="var(--wb-ink)" />
        <rect x={120} y={60} width={200} height={9} rx={4.5} fill="#fffaf0" opacity="0.14" />
        <rect x={112} y={138} width={216} height={12} rx={6} fill="#000" opacity="0.25" />
        {/* side vents */}
        <g stroke="var(--wb-cream)" strokeWidth={2} strokeLinecap="round" opacity="0.5">
          <line x1={122} y1={76} x2={136} y2={76} />
          <line x1={122} y1={84} x2={136} y2={84} />
          <line x1={122} y1={92} x2={136} y2={92} />
        </g>
        {/* 3 control dials on the right panel */}
        {[80, 104, 128].map((cy, i) => (
          <g key={cy}>
            <circle cx={306} cy={cy} r={8} fill="var(--wb-cream)" stroke={INK} strokeWidth={2} />
            <line
              x1={306}
              y1={cy}
              x2={i === 0 ? 310 : i === 1 ? 306 : 302}
              y2={i === 0 ? cy - 5.5 : i === 1 ? cy - 7 : cy - 5.5}
              stroke={INK}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </g>
        ))}
        {/* feet — bottoms at y=156-28=128... shifted: 150-lift = slab top */}
        <rect x={126} y={150} width={16} height={6} rx={3} fill="var(--wb-ink)" />
        <rect x={298} y={150} width={16} height={6} rx={3} fill="var(--wb-ink)" />
      </g>
    </g>
  );
}

/** 🍞 Service Oven — white wood-fired range (ovens/medium.jpg). The firebox
 *  (left, open flames) and the bake compartment (right, glass door) are
 *  separate; the tray bakes on the stone ledge ABOVE the fire, never in it. */
function ServiceOvenBody({ baking }: { baking: boolean }) {
  return (
    <g>
      <rect x={84} y={44} width={272} height={106} rx={10} fill="#fffaf0" stroke={INK} strokeWidth={2.5} />
      <rect x={78} y={36} width={284} height={10} rx={5} fill="var(--wb-cream)" stroke={INK} strokeWidth={2} />
      {/* top rail handle */}
      <rect x={92} y={26} width={256} height={8} rx={4} fill="var(--wb-cream)" stroke={INK} strokeWidth={2} />
      {/* FIREBOX (left) — open mouth with visible flames at the hearth */}
      <rect x={100} y={62} width={112} height={64} rx={6} fill="var(--oven-dark)" stroke="#a9825f" strokeWidth={3} />
      <rect x={106} y={68} width={100} height={52} rx={4} fill="var(--wb-orange)" className={baking ? 'bb-glow' : undefined} opacity="0.85" />
      <path d="M 122 112 c -6 -10 4 -14 2 -24 c 8 6 12 12 10 22 c 6 -4 6 -10 5 -16 c 8 8 8 18 0 26 c -6 6 -14 6 -17 -4 z" fill="var(--wb-orange)" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M 140 114 c -4 -8 3 -11 2 -19 c 6 5 9 9 8 17 c 4 -3 4 -8 4 -12 c 6 6 6 13 0 20 c -5 5 -11 4 -14 -3 z" fill="var(--wb-amber)" />
      <path d="M 158 112 c -3 -6 2 -8 1 -14 c 4 4 6 6 5 12 c 3 -2 3 -6 3 -9 c 4 5 4 10 -1 15 c -3 3 -7 3 -8 -4 z" fill="var(--wb-glow)" />
      <rect x={94} y={58} width={8} height={72} rx={4} fill="var(--wb-border)" stroke={INK} strokeWidth={1.8} />
      {/* steel divider */}
      <line x1={220} y1={52} x2={220} y2={126} stroke="#a9825f" strokeWidth={3} />
      {/* BAKE COMPARTMENT (right) — stone bake ledge ABOVE the fire chamber:
          the shelf is drawn from the shared geometry (ledgeY 83, span
          234..338) so the tray lands EXACTLY on it, pixel-true (the
          tray-contact tests read the same table). Flames are at y ≥ 108. */}
      <rect x={228} y={62} width={116} height={64} rx={6} fill="var(--oven-dark)" stroke="#a9825f" strokeWidth={3} />
      <rect x={234} y={68} width={104} height={52} rx={4} fill="url(#wb-cavity)" opacity={baking ? 0.8 : 0.25} className={baking ? 'bb-glow' : undefined} />
      <rect x={OVEN_GEOMETRY.service.ledgeX0} y={ledgeYOf(OVEN_GEOMETRY.service)} width={OVEN_GEOMETRY.service.ledgeX1 - OVEN_GEOMETRY.service.ledgeX0} height={5} rx={2} fill="var(--wb-border)" stroke={INK} strokeWidth={1.4} />
      {/* drawers below with handles */}
      <rect x={100} y={132} width={240} height={14} rx={4} fill="var(--panel-soft)" stroke="#a9825f" strokeWidth={2} />
      <rect x={128} y={136} width={56} height={6} rx={3} fill="var(--wb-cream)" stroke={INK} strokeWidth={1.6} />
      <rect x={256} y={136} width={56} height={6} rx={3} fill="var(--wb-cream)" stroke={INK} strokeWidth={1.6} />
    </g>
  );
}

/** 🏆 Competition Kitchen — dark steel wood-fired bakehouse oven
 *  (ovens/large.jpg): arched fire mouth, brick lining, flames at the hearth,
 *  stone bake ledge ABOVE the fire (ledgeY = 83), brass towel rail, wooden
 *  peel leaning beside. */
function CompetitionOvenBody({ baking }: { baking: boolean }) {
  return (
    <g>
      <rect x={96} y={30} width={248} height={120} rx={10} fill="var(--oven-warm)" stroke={INK} strokeWidth={2.5} />
      <rect x={96} y={30} width={248} height={18} rx={9} fill="var(--oven-dark)" />
      <rect x={96} y={40} width={248} height={8} fill="var(--oven-dark)" />
      {/* steel plate with rivets above the mouth */}
      <rect x={196} y={52} width={48} height={14} rx={2} fill="var(--wb-border)" stroke={INK} strokeWidth={1.6} />
      <circle cx={202} cy={59} r={1.6} fill={INK} />
      <circle cx={238} cy={59} r={1.6} fill={INK} />
      {/* large ARCHED fire mouth */}
      <path d="M 140 132 L 140 92 Q 140 58 220 58 Q 300 58 300 92 L 300 132 Z" fill="var(--oven-dark)" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      {/* brick-lined interior */}
      <g stroke="var(--wb-shade)" strokeWidth={1.5} opacity="0.75">
        <line x1={146} y1={76} x2={294} y2={76} />
        <line x1={146} y1={92} x2={294} y2={92} />
        <line x1={146} y1={108} x2={294} y2={108} />
        <line x1={146} y1={124} x2={294} y2={124} />
        <line x1={176} y1={58} x2={176} y2={76} />
        <line x1={264} y1={58} x2={264} y2={76} />
        <line x1={158} y1={76} x2={158} y2={92} />
        <line x1={220} y1={76} x2={220} y2={92} />
        <line x1={282} y1={76} x2={282} y2={92} />
        <line x1={176} y1={92} x2={176} y2={108} />
        <line x1={264} y1={92} x2={264} y2={108} />
        <line x1={158} y1={108} x2={158} y2={124} />
        <line x1={220} y1={108} x2={220} y2={124} />
        <line x1={282} y1={108} x2={282} y2={124} />
      </g>
      {/* flame chamber at the hearth (bottom of the mouth, y ≥ 118) — the
          tray NEVER goes in here; it bakes on the ledge above (shared
          geometry: ledgeY 83, span 150..290) */}
      <ellipse cx={220} cy={126} rx={60} ry={11} fill="var(--wb-orange)" className={baking ? 'bb-glow' : undefined} opacity="0.9" />
      <path d="M 196 126 c -7 -11 4 -16 2 -27 c 9 7 13 13 11 24 c 7 -5 7 -11 6 -18 c 9 9 9 20 0 29 c -7 7 -16 7 -19 -8 z" fill="var(--wb-orange)" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M 220 128 c -5 -9 3 -12 2 -21 c 7 5 10 10 9 19 c 5 -3 5 -9 5 -14 c 7 7 7 15 0 23 c -6 6 -13 5 -16 -7 z" fill="var(--wb-amber)" />
      <path d="M 240 126 c -4 -7 2 -9 1 -16 c 5 4 7 7 6 13 c 4 -2 4 -7 4 -10 c 5 5 5 11 -1 16 c -4 4 -8 3 -10 -3 z" fill="var(--wb-glow)" />
      {/* stone bake ledge ABOVE the fire — the tray sits here (shared
          geometry so the tray lands pixel-true on it) */}
      <rect x={OVEN_GEOMETRY.competition.ledgeX0} y={ledgeYOf(OVEN_GEOMETRY.competition)} width={OVEN_GEOMETRY.competition.ledgeX1 - OVEN_GEOMETRY.competition.ledgeX0} height={6} rx={3} fill="var(--wb-border)" stroke={INK} strokeWidth={1.6} />
      {/* brass towel rail + towel */}
      <rect x={150} y={138} width={140} height={6} rx={3} fill="var(--wb-amber)" stroke={INK} strokeWidth={1.8} />
      <path d="M 206 138 h 24 v 14 q -12 4 -24 0 z" fill="var(--wb-cream)" stroke={INK} strokeWidth={1.6} />
      {/* wooden peel leaning beside the oven */}
      <g transform="rotate(12 366 150)">
        <line x1={366} y1={66} x2={366} y2={150} stroke="#c98a4b" strokeWidth={5} strokeLinecap="round" />
        <rect x={353} y={30} width={26} height={40} rx={11} fill="#c98a4b" stroke={INK} strokeWidth={2} />
        <line x1={359} y1={40} x2={373} y2={40} stroke="#a06a35" strokeWidth={1.6} />
        <line x1={359} y1={50} x2={373} y2={50} stroke="#a06a35" strokeWidth={1.6} />
        <line x1={359} y1={60} x2={373} y2={60} stroke="#a06a35" strokeWidth={1.6} />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The scene                                                           */
/* ------------------------------------------------------------------ */

const SHIRT = '#fffaf0';

/** The flour-dusted WORKTABLE beside the oven (T4 landing prop — drawn in
 *  every phase: "the table must exist next to the oven in every scene").
 *  Geometry from OVEN_GEOMETRY so the art and the tray-contact tests share
 *  one source. */
function Worktable({ g }: { g: OvenGeometry }) {
  const w = g.tableX1 - g.tableX0;
  return (
    <g>
      <rect x={g.tableX0} y={g.tableTopY} width={w} height={9} rx={4.5} fill="#c98a4b" stroke={INK} strokeWidth={2} />
      <rect x={g.tableX0} y={g.tableTopY} width={w} height={4} rx={2} fill="var(--wb-cream)" opacity="0.55" />
      <rect x={g.tableX0 + 6} y={g.tableTopY + 9} width={8} height={FLOOR - g.tableTopY - 9} fill="#a06a35" stroke={INK} strokeWidth={1.6} />
      <rect x={g.tableX1 - 14} y={g.tableTopY + 9} width={8} height={FLOOR - g.tableTopY - 9} fill="#a06a35" stroke={INK} strokeWidth={1.6} />
      {/* flour dust on the tabletop */}
      <ellipse cx={g.tableX0 + w * 0.38} cy={g.tableTopY + 2.5} rx={15} ry={2.3} fill="var(--wb-paper)" opacity="0.9" />
      <ellipse cx={g.tableX0 + w * 0.68} cy={g.tableTopY + 3.5} rx={9} ry={1.7} fill="var(--wb-paper)" opacity="0.75" />
    </g>
  );
}

/**
 * The A2/T4 close-up slide group: the tray + BOTH OVEN-GLOVE mitts on its
 * rear edge + arm stubs reaching in from off-screen left, all in ONE group,
 * so the gloved grip holds in every frame. `className` is the CSS animation
 * (bb-tray-in for the A2 insert, bb-tray-out for the T4 pull-out); the slide
 * distance comes in via CSS vars (--tray-dx / --tray-out-dx + --tray-out-dy).
 */
function CloseUpTray({
  v,
  className,
  trayRect,
  dx,
  outDx,
  outDy,
  steam = false,
}: {
  v: AvatarVariant;
  className: string;
  trayRect: Rect;
  /** A2 insert slide distance (bb-tray-in --tray-dx) */
  dx?: string;
  /** T4 tray-out translate (bb-tray-out vars) */
  outDx?: string;
  outDy?: string;
  steam?: boolean;
}) {
  const mitts = gloveAnchorsFor(trayRect);
  const y = trayRect.y;
  const style = {
    ...(dx !== undefined ? { ['--tray-dx' as string]: dx } : {}),
    ...(outDx !== undefined ? { ['--tray-out-dx' as string]: outDx } : {}),
    ...(outDy !== undefined ? { ['--tray-out-dy' as string]: outDy } : {}),
  } as React.CSSProperties;
  return (
    <g className={className} style={style}>
      {/* arm stubs from off-screen left — they ride the group, so the read is
          the forearms extending with the push/pull, never a rigid body slide */}
      <line x1={trayRect.x - 170} y1={y + 44} x2={mitts[0][0]} y2={mitts[0][1]} stroke={SHIRT} strokeWidth={9} strokeLinecap="round" />
      <line x1={trayRect.x - 170} y1={y + 58} x2={mitts[1][0]} y2={mitts[1][1]} stroke={SHIRT} strokeWidth={9} strokeLinecap="round" />
      <line x1={mitts[0][0] - 18} y1={mitts[0][1] + 6} x2={mitts[0][0]} y2={mitts[0][1]} stroke={v.skin} strokeWidth={6} strokeLinecap="round" />
      <line x1={mitts[1][0] - 18} y1={mitts[1][1] + 6} x2={mitts[1][0]} y2={mitts[1][1]} stroke={v.skin} strokeWidth={6} strokeLinecap="round" />
      {/* the tray + brownies */}
      <rect x={trayRect.x} y={y} width={trayRect.w} height={trayRect.h} rx={3} fill="var(--oven-warm)" stroke={INK} strokeWidth={1.8} />
      {Array.from({ length: 3 }, (_, i) => (
        <rect
          key={i}
          x={trayRect.x + 5 + i * 16}
          y={y - 8}
          width={12}
          height={9}
          rx={2.5}
          fill="var(--cocoa)"
          stroke={INK}
          strokeWidth={1.2}
        />
      ))}
      {/* the oven-gloved hands on the tray rear edge — ALWAYS mitts in a close-up */}
      <GloveMitt at={mitts[0]} angDeg={-8} />
      <GloveMitt at={mitts[1]} angDeg={-4} />
      {steam && (
        <g fill="none" stroke="#fffaf0" strokeWidth={3} strokeLinecap="round" opacity="0.8">
          <path className="bb-steam" d={`M ${trayRect.x + 8} ${y - 13} c 3 -4 -3 -7 0 -11`} />
          <path className="bb-steam bb-steam-2" d={`M ${trayRect.x + 32} ${y - 14} c 3 -4 -3 -7 0 -11`} />
        </g>
      )}
    </g>
  );
}

export function OvenIllustration({ oven, phase }: { oven: OvenKind; phase: OvenPhase }) {
  const variant = useAvatar();
  const L = OVEN_GEOMETRY[oven];
  const ledgeY = ledgeYOf(L);
  const glassDoor = GLASS_DOOR[oven];

  const doorOpen = phase === 'loading' || phase === 'done';
  const showInterior = glassDoor || doorOpen; // competition hides while baking
  // A2/T4 scene cut: loading + done render the CLOSE-UP at the oven front
  // (gloved hands only — the full figure is hidden); idle/baking stay wide.
  const closeUp = phase === 'loading' || phase === 'done';
  const pose = phase === 'baking' && glassDoor ? 'peek' : 'stand';

  // Insert landing (A2): centered in the cavity LENGTH, bottom exactly on the
  // bake ledge (tray-above-fire rule) — shared geometry, pixel-true.
  const landRect = trayLandingRect(L);
  const bakingTrayY = landRect.y;
  const trayCenterX = landRect.x;
  // A2 loading: the tray starts just outside the mouth at ledge height and
  // slides FULLY IN, centered (bb-tray-in, original 1.9s timing kept).
  const inStartX = L.cavX - TRAY_W - 12;
  const trayDx = landRect.x - inStartX;
  // T4 done (supersedes the oven-ledge T2): from the centered landing straight
  // onto the flour-dusted worktable beside the oven — never the ground.
  const outRect = trayOutRect(L);
  const trayOutDx = outRect.x - landRect.x;
  const trayOutDy = outRect.y - landRect.y;

  // A2/T4 close-up transform: maps the per-oven close-up window onto the full
  // viewBox (uniform scale, centered); the done phase adds the gentle 1.06
  // zoom around the same center (kept from the ledge pick — fits T4).
  const cu = closeupTransform(L, phase === 'done');
  const closeupTransformCss = closeUp
    ? `translate(${cu.tx}px, ${cu.ty}px) scale(${cu.s})`
    : 'translate(0px, 0px) scale(1)';

  return (
    <svg
      width="100%"
      viewBox="0 0 440 190"
      role="img"
      aria-label={
        phase === 'baking'
          ? 'The baker watches the oven bake the brownies'
          : phase === 'done'
            ? 'Close-up: gloved hands set the finished tray on the flour-dusted worktable beside the oven — never on the ground'
            : phase === 'loading'
              ? 'Close-up: oven-gloved hands slide the tray into the oven, centered, then the door closes'
              : 'The oven waits for a tray'
      }
      style={{ display: 'block', maxWidth: 420, margin: '0 auto', borderRadius: 18, overflow: 'hidden' }}
    >
      <defs>
        <linearGradient id="wb-wall2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--wb-hint)" />
          <stop offset="1" stopColor="var(--wb-tile-a)" />
        </linearGradient>
        <linearGradient id="wb-cavity" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd98a" />
          <stop offset="1" stopColor="var(--wb-orange)" />
        </linearGradient>
        <radialGradient id="wb-vignette2" cx="0.5" cy="0.42" r="0.9">
          <stop offset="0.6" stopColor="#5b3a1e" stopOpacity="0" />
          <stop offset="1" stopColor="#5b3a1e" stopOpacity="0.14" />
        </radialGradient>
      </defs>

      {/* wall + floor/counter */}
      <rect width="440" height="190" fill="url(#wb-wall2)" />
      <rect y={FLOOR} width="440" height="40" fill="var(--wb-amber)" />
      <rect y={FLOOR} width="440" height="5" fill="var(--wb-shade)" opacity="0.55" />
      <rect y={FLOOR + 5} width="440" height="35" fill="var(--wb-shade)" opacity="0.28" />

      {/* the scene. The A2/T4 close-up group cuts the loading and done phases
          to the oven front (gloved hands only); idle/baking stay wide. The
          done phase folds the gentle 1.06 camera zoom into the close-up scale
          (kept from the ledge pick — it fits T4's framing). */}
      <g className="bb-closeup" style={{ transform: closeupTransformCss } as React.CSSProperties}>
          {oven === 'test' && <TestOvenBody lift={L.lift} />}
          {oven === 'service' && <ServiceOvenBody baking={phase === 'baking'} />}
          {oven === 'competition' && <CompetitionOvenBody baking={phase === 'baking'} />}

          {/* the flour-dusted worktable beside the oven (every phase; the T4
              tray-out lands on it) */}
          <Worktable g={L} />

          {/* cavity glow + racks + the baking tray (centered on the bake ledge,
              above the fire in the wood-fired ovens) — baking phase only, so
              the loading close-up never double-draws the tray */}
          {showInterior && oven === 'test' && (
            <>
              <rect x={L.cavX} y={L.cavY} width={L.cavW} height={L.cavH} rx={8} fill="var(--oven-dark)" stroke="#000" strokeWidth={2} />
              <rect
                x={L.cavX + 4}
                y={L.cavY + 4}
                width={L.cavW - 8}
                height={L.cavH - 8}
                rx={6}
                fill="url(#wb-cavity)"
                opacity={phase === 'baking' ? 0.85 : 0.25}
                className={phase === 'baking' ? 'bb-glow' : undefined}
              />
              <g stroke="#fffaf0" strokeWidth={2} opacity="0.55">
                <line x1={L.ledgeX0} y1={ledgeY} x2={L.ledgeX1} y2={ledgeY} />
              </g>
              {phase === 'baking' && (
                <g>
                  <rect x={trayCenterX} y={bakingTrayY} width={TRAY_W} height={TRAY_H} rx={3} fill="var(--oven-warm)" stroke={INK} strokeWidth={1.6} />
                  {Array.from({ length: 3 }, (_, i) => (
                    <rect
                      key={i}
                      x={trayCenterX + 5 + i * 16}
                      y={bakingTrayY - 8}
                      width={12}
                      height={9}
                      rx={2.5}
                      className="bb-bake-fill"
                      stroke={INK}
                      strokeWidth={1.2}
                    />
                  ))}
                </g>
              )}
            </>
          )}

          {/* the baking tray inside the Service Oven's bake compartment (visible
              through the glass; centered on the ledge ABOVE the firebox flames) */}
          {showInterior && oven === 'service' && phase === 'baking' && (
            <g>
              <rect x={trayCenterX} y={bakingTrayY} width={TRAY_W} height={TRAY_H} rx={3} fill="var(--oven-warm)" stroke={INK} strokeWidth={1.6} />
              {Array.from({ length: 3 }, (_, i) => (
                <rect
                  key={i}
                  x={trayCenterX + 5 + i * 16}
                  y={bakingTrayY - 8}
                  width={12}
                  height={9}
                  rx={2.5}
                  className="bb-bake-fill"
                  stroke={INK}
                  strokeWidth={1.2}
                />
              ))}
            </g>
          )}

          {/* the door — swings down open on loading/done; at the loading→baking
              cut it closes over the centered tray (the A2 "then the door
              closes" beat). Glass ovens get a translucent pane; the
              Competition Kitchen a solid blind arched pane. */}
          <g
            className={doorOpen ? 'bb-door bb-door--open' : 'bb-door'}
            style={{ transformOrigin: '50% 100%' }}
          >
            {oven === 'competition' ? (
              <path
                d="M 136 136 L 136 92 Q 136 54 220 54 Q 304 54 304 92 L 304 136 Z"
                fill="var(--oven-dark)"
                stroke={INK}
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
            ) : (
              <rect
                x={L.cavX - 4}
                y={L.cavY - 4}
                width={L.cavW + 8}
                height={L.cavH + 8}
                rx={9}
                fill={glassDoor ? 'rgba(32, 24, 16, 0.30)' : 'var(--oven-dark)'}
                stroke={INK}
                strokeWidth={2.5}
              />
            )}
            {glassDoor && (
              <>
                <path d={`M ${L.cavX + 8} ${L.cavY + 10} l 16 26`} stroke="#fffaf0" strokeWidth={4.5} strokeLinecap="round" opacity="0.35" />
                <path d={`M ${L.cavX + 26} ${L.cavY + 8} l 13 21`} stroke="#fffaf0" strokeWidth={3} strokeLinecap="round" opacity="0.22" />
              </>
            )}
            {/* handle bar across the door top (silver on the Test, steel on Service) */}
            <rect
              x={oven === 'competition' ? 176 : L.cavX - 10}
              y={oven === 'competition' ? 48 : L.cavY - 14}
              width={oven === 'competition' ? 88 : L.cavW + 20}
              height={8}
              rx={4}
              fill={oven === 'competition' ? 'var(--oven-dark)' : 'var(--wb-cream)'}
              stroke={INK}
              strokeWidth={1.8}
            />
          </g>

          {/* A2 INSERT (loading close-up): gloved hands slide the tray fully IN,
              centered — bb-tray-in keeps the original 1.9s timing */}
          {phase === 'loading' && (
            <CloseUpTray
              v={variant}
              className="bb-tray-in"
              dx={`${trayDx}px`}
              trayRect={{ x: inStartX, y: bakingTrayY, w: TRAY_W, h: TRAY_H }}
            />
          )}

          {/* T4 TRAY-OUT (done close-up, SUPERSEDES the oven-ledge T2): gloved
              hands pull the tray straight out of the mouth onto the flour-dusted
              worktable — cosmetic 0.9s (bb-tray-out), resting exactly on the
              tabletop, never on the ground; steam on the fresh tray */}
          {phase === 'done' && (
            <CloseUpTray
              v={variant}
              className="bb-tray-out"
              outDx={`${trayOutDx}px`}
              outDy={`${trayOutDy}px`}
              trayRect={landRect}
              steam
            />
          )}

          {/* the player's baker (wide scenes only — the close-up is hands-only) */}
          {!closeUp && (
            <g transform={`translate(${L.bx}, ${BY})`}>
              <BakerFigure variant={variant} pose={pose} />
            </g>
          )}
      </g>

      {/* vignette depth cue */}
      <rect width="440" height="190" fill="url(#wb-vignette2)" />
    </svg>
  );
}
