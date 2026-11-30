import type { OvenKind } from '../game/simulation';

import { BakerFigure, TrayPalm, TRAY_HANDS, useAvatar } from './characters';

/**
 * The four animation phases (owner storyboard, 2026-11-29): idle → loading
 * (the baker places the tray at the oven mouth with BOTH HANDS on its edge)
 * → baking (door closed; the interior shows through the glass for Test/Service,
 * stays blind for the Competition Kitchen) → done (door open, steaming tray
 * on the counter).
 *
 * M12 Warm Bakery re-skin: smooth flat-2D rendering (replaces the pixel grid).
 * The M12 grip rule wins over the old tray-slide: the loading phase is a scene
 * CUT — the tray is already at the mouth with both hands on its edge — so the
 * palms never detach from the tray in any frame (logged in DECISIONS.md).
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

/** Per-oven geometry (scene coords; viewBox 0 0 440 190, counter top y=150). */
const LAYOUT: Record<
  OvenKind,
  {
    bx: number; // baker translate-x (feet on the floor line y=150)
    bodyX: number;
    bodyW: number;
    bodyTop: number;
    bodyFill: string;
    bodyStroke: string;
    cavX: number;
    cavY: number;
    cavW: number;
    cavH: number;
    glassDoor: boolean; // false = the solid, blind competition door
    knobs: number;
  }
> = {
  test: {
    bx: 204, bodyX: 250, bodyW: 160, bodyTop: 64, bodyFill: 'var(--panel)',
    bodyStroke: INK, cavX: 266, cavY: 96, cavW: 128, cavH: 40, glassDoor: true, knobs: 2,
  },
  service: {
    bx: 182, bodyX: 226, bodyW: 190, bodyTop: 52, bodyFill: 'var(--panel)',
    bodyStroke: INK, cavX: 244, cavY: 86, cavW: 154, cavH: 54, glassDoor: true, knobs: 3,
  },
  competition: {
    bx: 164, bodyX: 206, bodyW: 222, bodyTop: 40, bodyFill: 'var(--oven-warm)',
    bodyStroke: INK, cavX: 226, cavY: 74, cavW: 180, cavH: 68, glassDoor: false, knobs: 0,
  },
};

/** Figure placement: feet (local y=102) on the floor/counter line y=150. */
const BY = 48;

export function OvenIllustration({ oven, phase }: { oven: OvenKind; phase: OvenPhase }) {
  const variant = useAvatar();
  const L = LAYOUT[oven];

  const doorOpen = phase === 'loading' || phase === 'done';
  const trayInCavity = phase === 'loading' || phase === 'baking';
  const showInterior = L.glassDoor || doorOpen; // competition hides while baking

  const pose = phase === 'loading' ? 'tray' : phase === 'baking' && L.glassDoor ? 'peek' : 'stand';

  // Tray geometry (owner fix 2026-11-30: the tray slides FULLY IN and sits
  // CENTERED in the cavity). The tray pose holds the tray at figure-local
  // x 38..86, y 76..86; the start position is half-in at the cavity mouth, and
  // the loading phase slides it by `trayDx` to the cavity center.
  const trayW = 48;
  const trayH = 10;
  const trayStartX = L.bx + 38; // = cavX - trayW/2: half-in at the mouth
  const trayCenterX = L.cavX + (L.cavW - trayW) / 2; // centered in the cavity
  const trayDx = trayCenterX - trayStartX;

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
              ? 'The baker places the tray into the oven with both hands'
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
      <rect y="150" width="440" height="40" fill="var(--wb-amber)" />
      <rect y="150" width="440" height="5" fill="var(--wb-shade)" opacity="0.55" />
      <rect y="155" width="440" height="35" fill="var(--wb-shade)" opacity="0.28" />

      {/* oven body: rounded shell, top-left highlight, bottom shade */}
      <rect
        x={L.bodyX}
        y={L.bodyTop}
        width={L.bodyW}
        height={150 - L.bodyTop}
        rx={14}
        fill={L.bodyFill}
        stroke={L.bodyStroke}
        strokeWidth={2.5}
      />
      <rect x={L.bodyX + 8} y={L.bodyTop + 6} width={L.bodyW - 16} height={10} rx={5} fill="#fffaf0" opacity="0.5" />

      {/* control strip: knobs for the friendly ovens, blind vents for the Competition Kitchen */}
      {L.knobs > 0 ? (
        Array.from({ length: L.knobs }, (_, i) => {
          const kx = L.bodyX + 18 + i * 26;
          const ky = L.bodyTop + 16;
          return (
            <g key={i}>
              <circle cx={kx} cy={ky} r={7} fill="var(--panel-soft)" stroke={INK} strokeWidth={1.8} />
              <line x1={kx} y1={ky} x2={kx + 3.5} y2={ky - 4.5} stroke={INK} strokeWidth={2} strokeLinecap="round" />
            </g>
          );
        })
      ) : (
        Array.from({ length: 5 }, (_, i) => (
          <rect key={i} x={L.bodyX + 22 + i * 30} y={L.bodyTop + 12} width={18} height={7} rx={3.5} fill="var(--oven-dark)" stroke={INK} strokeWidth={1.4} />
        ))
      )}

      {/* cavity + glow + browning tray — only when visible */}
      {showInterior && (
        <>
          <rect x={L.cavX} y={L.cavY} width={L.cavW} height={L.cavH} rx={10} fill="var(--oven-dark)" stroke={INK} strokeWidth={2.5} />
          <rect
            x={L.cavX + 4}
            y={L.cavY + 4}
            width={L.cavW - 8}
            height={L.cavH - 8}
            rx={8}
            fill="url(#wb-cavity)"
            opacity={phase === 'baking' ? 0.85 : 0.25}
            className={phase === 'baking' ? 'bb-glow' : undefined}
          />
          {trayInCavity && (
            <g>
              <rect x={trayCenterX} y={L.cavY + L.cavH - 18} width={trayW} height={trayH} rx={3} fill="var(--oven-warm)" stroke={INK} strokeWidth={1.6} />
              {Array.from({ length: 3 }, (_, i) => (
                <rect
                  key={i}
                  x={trayCenterX + 5 + i * 15}
                  y={L.cavY + L.cavH - 25}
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

      {/* the door — swings down open on loading/done. Glass ovens get a
          translucent pane (the interior glows through); the Competition
          Kitchen a solid blind pane. */}
      <g
        className={doorOpen ? 'bb-door bb-door--open' : 'bb-door'}
        style={{ transformOrigin: '50% 100%' }}
      >
        <rect
          x={L.cavX - 3}
          y={L.cavY - 3}
          width={L.cavW + 6}
          height={L.cavH + 6}
          rx={10}
          fill={L.glassDoor ? 'rgba(32, 24, 16, 0.42)' : 'var(--oven-dark)'}
          stroke={INK}
          strokeWidth={2.5}
        />
        {L.glassDoor && (
          <>
            <path d={`M ${L.cavX + 8} ${L.cavY + 10} l 14 22`} stroke="#fffaf0" strokeWidth={4} strokeLinecap="round" opacity="0.35" />
            <path d={`M ${L.cavX + 22} ${L.cavY + 8} l 12 19`} stroke="#fffaf0" strokeWidth={3} strokeLinecap="round" opacity="0.22" />
          </>
        )}
        {/* handle bar across the door top */}
        <rect x={L.cavX - 8} y={L.cavY - 12} width={L.cavW + 16} height={8} rx={4} fill={L.glassDoor ? 'var(--wb-amber)' : 'var(--oven-dark)'} stroke={INK} strokeWidth={1.8} />
      </g>

      {/* the finished tray, steaming on the counter in front of the oven */}
      {phase === 'done' && (
        <g>
          <rect x={L.bodyX + 24} y={138} width={64} height={10} rx={3} fill="var(--oven-warm)" stroke={INK} strokeWidth={1.8} />
          {Array.from({ length: 3 }, (_, i) => (
            <rect key={i} x={L.bodyX + 30 + i * 19} y={129} width={15} height={10} rx={3} fill="var(--cocoa)" stroke={INK} strokeWidth={1.4} />
          ))}
          <g fill="none" stroke="#fffaf0" strokeWidth={3} strokeLinecap="round" opacity="0.8">
            <path className="bb-steam" d={`M ${L.bodyX + 38} 124 c 3 -4 -3 -7 0 -11`} />
            <path className="bb-steam bb-steam-2" d={`M ${L.bodyX + 62} 123 c 3 -4 -3 -7 0 -11`} />
          </g>
        </g>
      )}

      {/* the player's baker (personalized variant). During loading the tray +
          both palms ride one slide group (bb-tray-in, 1.9s — the original
          timing kept): the palms sit on the tray's rear edge in EVERY frame,
          so the grip never detaches while the tray slides fully in and centers. */}
      <g transform={`translate(${L.bx}, ${BY})`}>
        <BakerFigure variant={variant} pose={pose} traySlide={pose === 'tray' ? trayDx : undefined} />
        {phase === 'loading' && (
          <g
            className="bb-tray-in"
            style={{ ['--tray-dx' as string]: `${trayDx}px` } as React.CSSProperties}
          >
            <rect x={38} y={76} width={trayW} height={trayH} rx={3} fill="var(--oven-warm)" stroke={INK} strokeWidth={1.8} />
            {Array.from({ length: 3 }, (_, i) => (
              <rect key={i} x={38 + 5 + i * 15} y={76 - 8} width={12} height={9} rx={2.5} fill="var(--cocoa)" stroke={INK} strokeWidth={1.2} />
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
