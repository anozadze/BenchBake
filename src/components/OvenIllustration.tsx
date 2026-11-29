import type { OvenKind } from '../game/simulation';

/**
 * The four animation phases (owner storyboard, 2026-11-29): idle → loading
 * (the baker slides the tray in) → baking (door closed; the interior shows
 * through the glass for Test/Service, stays hidden for the Competition
 * Kitchen) → done (door drops open, the tray steams in front).
 */
export type OvenPhase = 'idle' | 'loading' | 'baking' | 'done';

/** Per-oven geometry and character (viewBox 0 0 260 150, counter at y=132). */
const LAYOUT: Record<
  OvenKind,
  {
    bodyX: number;
    bodyW: number;
    bodyH: number;
    bodyFill: string;
    glassDoor: boolean; // false = the solid, blind competition door
    knobs: number;
  }
> = {
  test: { bodyX: 36, bodyW: 86, bodyH: 72, bodyFill: 'var(--panel)', glassDoor: true, knobs: 2 },
  service: { bodyX: 26, bodyW: 106, bodyH: 82, bodyFill: 'var(--panel)', glassDoor: true, knobs: 3 },
  competition: { bodyX: 18, bodyW: 122, bodyH: 94, bodyFill: 'var(--oven-warm)', glassDoor: false, knobs: 0 },
};

const COUNTER_Y = 132;
const DOOR_OPEN = 'bb-door bb-door--open';
const DOOR_CLOSED = 'bb-door';

/**
 * Derive the illustration phase from a scene's countdown state: the first
 * two seconds of a run are the baker sliding the tray in, then the bake,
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

/**
 * OvenIllustration — the animated oven scene (owner feedback: "tailor the
 * animations to the specific oven type"). Warm line style, palette tokens
 * only. The baker avatar loads the tray, the door opens/closes, brownies
 * brown behind the glass as they bake (Test/Service only — the Competition
 * Kitchen keeps its secrets), and the finished tray steams in front.
 * Pure presentation; phases come from the scene's countdown state.
 */
export function OvenIllustration({ oven, phase }: { oven: OvenKind; phase: OvenPhase }) {
  const L = LAYOUT[oven];
  const bodyY = COUNTER_Y - L.bodyH;
  // Cavity inset from the body
  const inX = L.bodyX + 12;
  const inW = L.bodyW - 24;
  const inY = bodyY + 24;
  const inH = COUNTER_Y - 10 - inY;

  const doorOpen = phase === 'done';
  // Loading: the tray slides in from the baker's side into the cavity.
  const trayInCavity = phase === 'loading' || phase === 'baking';
  const showInterior =
    L.glassDoor || doorOpen || phase === 'loading'; // competition hides while baking

  return (
    <svg
      width="260"
      height="150"
      viewBox="0 0 260 150"
      role="img"
      aria-label={
        phase === 'baking'
          ? 'The baker watches the oven bake the brownies'
          : phase === 'done'
            ? 'The finished tray steams in front of the open oven'
            : phase === 'loading'
              ? 'The baker slides the tray into the oven'
              : 'The oven waits for a tray'
      }
    >
      {/* counter */}
      <rect x="0" y={COUNTER_Y} width="260" height="8" rx="4" fill="var(--panel-soft)" stroke="var(--cocoa)" strokeWidth="3" />

      {/* oven body */}
      <rect x={L.bodyX} y={bodyY} width={L.bodyW} height={L.bodyH} rx={12} fill={L.bodyFill} stroke="var(--choc)" strokeWidth="5" />

      {/* control strip: knobs for the friendly ovens, blind vents for the
          Competition Kitchen (no gauges there) */}
      {L.knobs > 0
        ? Array.from({ length: L.knobs }, (_, i) => {
            const cx = L.bodyX + 20 + i * 20;
            return (
              <circle key={i} cx={cx} cy={bodyY + 13} r="5.5" fill="var(--panel-soft)" stroke="var(--cocoa)" strokeWidth="2.5" />
            );
          })
        : Array.from({ length: 5 }, (_, i) => (
            <rect
              key={i}
              x={L.bodyX + 18 + i * 20}
              y={bodyY + 8}
              width="10"
              height="10"
              rx="3"
              fill="var(--oven-dark)"
              stroke="var(--choc)"
              strokeWidth="2"
            />
          ))}

      {/* cavity glow + browning brownies — only when visible */}
      {showInterior && (
        <>
          <rect x={inX} y={inY} width={inW} height={inH} rx={8} fill="var(--oven-dark)" stroke="var(--choc)" strokeWidth="3" />
          <ellipse
            cx={inX + inW / 2}
            cy={inY + inH / 2}
            rx={inW / 2 - 4}
            ry={inH / 2 - 2}
            fill="var(--accent)"
            className={phase === 'baking' ? 'bb-glow' : undefined}
            opacity={phase === 'baking' ? 0.8 : 0.3}
          />
          {trayInCavity && (
            <g className={phase === 'loading' ? 'bb-tray-in' : undefined}>
              <rect x={inX + 8} y={inY + inH - 22} width={inW - 16} height={16} rx={3} fill="var(--oven-warm)" stroke="var(--choc)" strokeWidth="2" />
              {Array.from({ length: 3 }, (_, i) => (
                <rect
                  key={i}
                  x={inX + 14 + i * ((inW - 34) / 3)}
                  y={inY + inH - 20}
                  width={(inW - 34) / 3 - 6}
                  height={12}
                  rx={3}
                  fill={phase === 'baking' ? undefined : 'var(--cocoa)'}
                  className={phase === 'baking' ? 'bb-bake-fill' : undefined}
                  stroke="var(--choc)"
                  strokeWidth="1.5"
                />
              ))}
            </g>
          )}
        </>
      )}

      {/* the door — drops open when the bake is done */}
      <g className={doorOpen ? DOOR_OPEN : DOOR_CLOSED} style={{ transformOrigin: `${inX + inW / 2}px ${inY + inH}px` }}>
        <rect
          x={inX}
          y={inY}
          width={inW}
          height={inH}
          rx={8}
          fill={L.glassDoor ? 'rgba(60,36,19,0.42)' : 'var(--oven-dark)'}
          stroke="var(--choc)"
          strokeWidth="3"
        />
        <rect
          x={inX + inW / 2 - 14}
          y={inY + inH - 10}
          width="28"
          height="6"
          rx="3"
          fill="var(--choc)"
        />
      </g>

      {/* the finished tray, steaming on the open door */}
      {phase === 'done' && (
        <g>
          <rect x={L.bodyX + 14} y={COUNTER_Y - 24} width={L.bodyW - 28} height={18} rx={3} fill="var(--oven-warm)" stroke="var(--choc)" strokeWidth="2.5" />
          {Array.from({ length: 3 }, (_, i) => (
            <rect
              key={i}
              x={L.bodyX + 20 + i * ((L.bodyW - 52) / 3)}
              y={COUNTER_Y - 22}
              width={(L.bodyW - 52) / 3 - 6}
              height={14}
              rx={3}
              fill="var(--cocoa)"
              stroke="var(--choc)"
              strokeWidth="1.5"
            />
          ))}
          <g stroke="var(--cocoa)" strokeWidth="3" fill="none" strokeLinecap="round">
            <path d={`M${L.bodyX + 40} ${COUNTER_Y - 32} c4 -4 -4 -8 0 -12`} className="bb-steam" />
            <path d={`M${L.bodyX + 80} ${COUNTER_Y - 32} c4 -4 -4 -8 0 -12`} className="bb-steam bb-steam-2" />
          </g>
        </g>
      )}

      {/* the baker, to the right — reaches while loading */}
      <g transform="translate(196, 44)">
        <g>
          <rect x="26" y="60" width="8" height="28" rx="3" fill="var(--choc)" />
          <rect x="42" y="60" width="8" height="28" rx="3" fill="var(--choc)" />
          <rect x="20" y="30" width="36" height="32" rx="10" fill="var(--accent)" stroke="var(--choc)" strokeWidth="3" />
          <circle cx="38" cy="18" r="13" fill="var(--panel-soft)" stroke="var(--choc)" strokeWidth="3" />
          <rect x="25" y="0" width="26" height="10" rx="4" fill="var(--panel)" stroke="var(--cocoa)" strokeWidth="2.5" />
          <circle cx="38" cy="-2" r="7" fill="var(--panel)" stroke="var(--cocoa)" strokeWidth="2.5" />
          <g className={phase === 'loading' ? 'bb-arm bb-arm--reach' : 'bb-arm'} style={{ transformOrigin: '22px 36px' }}>
            <rect x="0" y="32" width="24" height="9" rx="4.5" fill="var(--accent-dark)" stroke="var(--choc)" strokeWidth="2" />
          </g>
        </g>
      </g>
    </svg>
  );
}
