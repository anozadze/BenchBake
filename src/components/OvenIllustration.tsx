import type { OvenKind } from '../game/simulation';

import { BakerFigure, TrayPalm, TRAY_HANDS, useAvatar } from './characters';

/**
 * OvenIllustration — the three game ovens restyled to the owner-approved
 * oven-demo targets (wiring session; references ovens/small.png|medium.jpg|
 * large.jpg):
 *
 *  - Test Oven 🥮 = black countertop ELECTRIC oven: near-black body, glass
 *    door over the cavity, silver handle across the door top, 3 control
 *    dials on the right panel, feet.
 *  - Service Oven 🍞 = white WOOD-FIRED range cooker: white body with steel
 *    trim + top rail, open firebox with visible flames on the left, separate
 *    bake compartment on the right, drawer handles below.
 *  - Competition Kitchen 🏆 = dark steel wood-fired BAKEHOUSE oven: arched
 *    fire mouth with brick lining + flames at the hearth, brass towel rail,
 *    wooden peel leaning beside.
 *
 * CRITICAL (owner fix): in the wood-fired ovens the bake tray sits on the
 * stone bake ledge ABOVE the flame chamber — never inside the fire. The
 * ledge line is LEDGE_Y (scene y=83); the hearth flames are drawn well below
 * it in both wood-fired ovens.
 *
 * The four animation phases are unchanged (owner storyboard): idle →
 * loading → baking → done. The tray insert animation is the M12 close-out
 * behavior and is NOT regressed: the tray + both palms ride one slide group
 * (bb-tray-in, original 1.9s) that slides the tray FULLY IN and CENTERED on
 * the bake ledge, with the palms on the tray's rear edge in every frame.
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
const FLOOR = 150;
/** The bake ledge line (scene y): the tray's bottom rests here — ABOVE the
 *  wood-fired flame chambers (hearths are drawn at y ≥ 110). */
const LEDGE_Y = 83;
/** The new figure (0 0 72 150, floor local y=148) at scale 1: by = FLOOR-148. */
const BY = 2;

/** Tray geometry in figure-local coords (POSE_ANCHORS.tray): x 26..80, y 70..81. */
const TRAY_X = 26;
const TRAY_Y = 70;
const TRAY_W = 54;
const TRAY_H = 11;

interface OvenLayout {
  /** baker translate-x (feet on the floor line) */
  bx: number;
  /** bake cavity (interior) rect — the tray centers in here */
  cavX: number;
  cavY: number;
  cavW: number;
  cavH: number;
  /** false = the solid, blind competition door */
  glassDoor: boolean;
  /** render the per-oven body (restyled designs below) */
  kind: OvenKind;
}

const LAYOUT: Record<OvenKind, OvenLayout> = {
  test: {
    bx: 30, cavX: 132, cavY: 74, cavW: 152, cavH: 62, glassDoor: true, kind: 'test',
  },
  service: {
    bx: 6, cavX: 228, cavY: 62, cavW: 116, cavH: 64, glassDoor: true, kind: 'service',
  },
  competition: {
    bx: 16, cavX: 140, cavY: 58, cavW: 160, cavH: 74, glassDoor: false, kind: 'competition',
  },
};

/* ------------------------------------------------------------------ */
/* The three restyled oven bodies (owner-approved oven-demo targets)   */
/* ------------------------------------------------------------------ */

/** 🥮 Test Oven — black countertop electric (ovens/small.png). */
function TestOvenBody() {
  return (
    <g>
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
      {/* feet */}
      <rect x={126} y={150} width={16} height={6} rx={3} fill="var(--wb-ink)" />
      <rect x={298} y={150} width={16} height={6} rx={3} fill="var(--wb-ink)" />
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
          LEDGE_Y = 83, the tray sits on it; the flames are at y ≥ 108. */}
      <rect x={228} y={62} width={116} height={64} rx={6} fill="var(--oven-dark)" stroke="#a9825f" strokeWidth={3} />
      <rect x={234} y={68} width={104} height={52} rx={4} fill="url(#wb-cavity)" opacity={baking ? 0.8 : 0.25} className={baking ? 'bb-glow' : undefined} />
      <rect x={234} y={LEDGE_Y} width={104} height={5} rx={2} fill="var(--wb-border)" stroke={INK} strokeWidth={1.4} />
      {/* drawers below with handles */}
      <rect x={100} y={132} width={240} height={14} rx={4} fill="var(--panel-soft)" stroke="#a9825f" strokeWidth={2} />
      <rect x={128} y={136} width={56} height={6} rx={3} fill="var(--wb-cream)" stroke={INK} strokeWidth={1.6} />
      <rect x={256} y={136} width={56} height={6} rx={3} fill="var(--wb-cream)" stroke={INK} strokeWidth={1.6} />
    </g>
  );
}

/** 🏆 Competition Kitchen — dark steel wood-fired bakehouse oven
 *  (ovens/large.jpg): arched fire mouth, brick lining, flames at the hearth,
 *  stone bake ledge ABOVE the fire (LEDGE_Y = 83), brass towel rail, wooden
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
          tray NEVER goes in here; it bakes on the ledge above (LEDGE_Y = 83) */}
      <ellipse cx={220} cy={126} rx={60} ry={11} fill="var(--wb-orange)" className={baking ? 'bb-glow' : undefined} opacity="0.9" />
      <path d="M 196 126 c -7 -11 4 -16 2 -27 c 9 7 13 13 11 24 c 7 -5 7 -11 6 -18 c 9 9 9 20 0 29 c -7 7 -16 7 -19 -8 z" fill="var(--wb-orange)" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M 220 128 c -5 -9 3 -12 2 -21 c 7 5 10 10 9 19 c 5 -3 5 -9 5 -14 c 7 7 7 15 0 23 c -6 6 -13 5 -16 -7 z" fill="var(--wb-amber)" />
      <path d="M 240 126 c -4 -7 2 -9 1 -16 c 5 4 7 7 6 13 c 4 -2 4 -7 4 -10 c 5 5 5 11 -1 16 c -4 4 -8 3 -10 -3 z" fill="var(--wb-glow)" />
      {/* stone bake ledge ABOVE the fire — the tray sits here */}
      <rect x={150} y={LEDGE_Y} width={140} height={6} rx={3} fill="var(--wb-border)" stroke={INK} strokeWidth={1.6} />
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

export function OvenIllustration({ oven, phase }: { oven: OvenKind; phase: OvenPhase }) {
  const variant = useAvatar();
  const L = LAYOUT[oven];

  const doorOpen = phase === 'loading' || phase === 'done';
  const trayInCavity = phase === 'loading' || phase === 'baking';
  const showInterior = L.glassDoor || doorOpen; // competition hides while baking

  const pose = phase === 'loading' ? 'tray' : phase === 'baking' && L.glassDoor ? 'peek' : 'stand';

  // Tray slide (M12 close-out, kept): the tray starts at the baker's hands
  // (figure-local TRAY_X) and slides FULLY IN, CENTERED on the bake ledge in
  // the cavity. Scene target: cavity center minus half the tray width.
  const trayCenterX = L.cavX + L.cavW / 2 - TRAY_W / 2;
  const trayStartX = L.bx + TRAY_X;
  const trayDx = trayCenterX - trayStartX;
  // The tray rides at figure-local y 70..81 → scene LEDGE_Y-11..LEDGE_Y+... :
  // with BY=2 the tray's bottom (local 81) lands at 83 = LEDGE_Y exactly.
  const bakingTrayY = LEDGE_Y - TRAY_H;

  return (
    <svg
      width="100%"
      viewBox="0 0 440 190"
      role="img"
      aria-label={
        phase === 'baking'
          ? 'The baker watches the oven bake the brownies'
          : phase === 'done'
            ? 'The finished tray steams in front of the open oven'
            : phase === 'loading'
              ? 'The baker slides the tray into the oven with both hands on its edge'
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

      {/* the restyled oven body (per-oven design) */}
      {L.kind === 'test' && <TestOvenBody />}
      {L.kind === 'service' && <ServiceOvenBody baking={phase === 'baking'} />}
      {L.kind === 'competition' && <CompetitionOvenBody baking={phase === 'baking'} />}

      {/* cavity glow + racks + the baking tray (centered on the bake ledge,
          above the fire in the wood-fired ovens) — only when visible */}
      {showInterior && L.kind === 'test' && (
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
            <line x1={L.cavX + 4} y1={LEDGE_Y} x2={L.cavX + L.cavW - 4} y2={LEDGE_Y} />
          </g>
          {trayInCavity && (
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
                  className={phase === 'baking' ? 'bb-bake-fill' : undefined}
                  fill={phase === 'baking' ? undefined : 'var(--cocoa)'}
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
      {showInterior && L.kind === 'service' && trayInCavity && (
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
              className={phase === 'baking' ? 'bb-bake-fill' : undefined}
              fill={phase === 'baking' ? undefined : 'var(--cocoa)'}
              stroke={INK}
              strokeWidth={1.2}
            />
          ))}
        </g>
      )}

      {/* the door — swings down open on loading/done. Glass ovens get a
          translucent pane (the interior glows through); the Competition
          Kitchen a solid blind arched pane. */}
      <g
        className={doorOpen ? 'bb-door bb-door--open' : 'bb-door'}
        style={{ transformOrigin: '50% 100%' }}
      >
        {L.kind === 'competition' ? (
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
            fill={L.glassDoor ? 'rgba(32, 24, 16, 0.30)' : 'var(--oven-dark)'}
            stroke={INK}
            strokeWidth={2.5}
          />
        )}
        {L.glassDoor && (
          <>
            <path d={`M ${L.cavX + 8} ${L.cavY + 10} l 16 26`} stroke="#fffaf0" strokeWidth={4.5} strokeLinecap="round" opacity="0.35" />
            <path d={`M ${L.cavX + 26} ${L.cavY + 8} l 13 21`} stroke="#fffaf0" strokeWidth={3} strokeLinecap="round" opacity="0.22" />
          </>
        )}
        {/* handle bar across the door top (silver on the Test, steel on Service) */}
        <rect
          x={L.kind === 'competition' ? 176 : L.cavX - 10}
          y={L.kind === 'competition' ? 48 : L.cavY - 14}
          width={L.kind === 'competition' ? 88 : L.cavW + 20}
          height={8}
          rx={4}
          fill={L.kind === 'test' ? 'var(--wb-cream)' : L.kind === 'service' ? 'var(--wb-cream)' : 'var(--oven-dark)'}
          stroke={INK}
          strokeWidth={1.8}
        />
      </g>

      {/* the finished tray, steaming on the counter in front of the oven */}
      {phase === 'done' && (
        <g>
          <rect x={L.cavX + 20} y={138} width={64} height={10} rx={3} fill="var(--oven-warm)" stroke={INK} strokeWidth={1.8} />
          {Array.from({ length: 3 }, (_, i) => (
            <rect key={i} x={L.cavX + 26 + i * 19} y={129} width={15} height={10} rx={3} fill="var(--cocoa)" stroke={INK} strokeWidth={1.4} />
          ))}
          <g fill="none" stroke="#fffaf0" strokeWidth={3} strokeLinecap="round" opacity="0.8">
            <path className="bb-steam" d={`M ${L.cavX + 34} 124 c 3 -4 -3 -7 0 -11`} />
            <path className="bb-steam bb-steam-2" d={`M ${L.cavX + 58} 123 c 3 -4 -3 -7 0 -11`} />
          </g>
        </g>
      )}

      {/* the player's baker (full-matrix personalized). During loading the
          tray + both palms ride one slide group (bb-tray-in, 1.9s): the palms
          sit on the tray's rear edge in EVERY frame while it slides fully in
          and centers on the bake ledge. */}
      <g transform={`translate(${L.bx}, ${BY})`}>
        <BakerFigure variant={variant} pose={pose} traySlide={pose === 'tray' ? trayDx : undefined} />
        {phase === 'loading' && (
          <g
            className="bb-tray-in"
            style={{ ['--tray-dx' as string]: `${trayDx}px` } as React.CSSProperties}
          >
            <rect x={TRAY_X} y={TRAY_Y} width={TRAY_W} height={TRAY_H} rx={3} fill="var(--oven-warm)" stroke={INK} strokeWidth={1.8} />
            {Array.from({ length: 3 }, (_, i) => (
              <rect key={i} x={TRAY_X + 5 + i * 16} y={TRAY_Y - 8} width={12} height={9} rx={2.5} fill="var(--cocoa)" stroke={INK} strokeWidth={1.2} />
            ))}
            <TrayPalm v={variant} at={TRAY_HANDS[0]} />
            <TrayPalm v={variant} at={TRAY_HANDS[1]} />
          </g>
        )}
      </g>

      {/* vignette depth cue */}
      <rect width="440" height="190" fill="url(#wb-vignette2)" />
    </svg>
  );
}
