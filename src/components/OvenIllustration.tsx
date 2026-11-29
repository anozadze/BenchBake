import type { OvenKind } from '../game/simulation';
import { ChefFigure } from './BakerAvatar';

/**
 * The four animation phases (owner storyboard, 2026-11-29): idle → loading
 * (the baker slides the tray in) → baking (door closed; the interior shows
 * through the glass for Test/Service, stays hidden for the Competition
 * Kitchen) → done (door drops open, the tray steams in front).
 */
export type OvenPhase = 'idle' | 'loading' | 'baking' | 'done';

/**
 * Pixel-art OvenIllustration (owner Minecraft-style direction, 2026-11-29).
 * Drawn on a 5px pixel grid (U) — every rect lands on the grid, crispEdges,
 * 2–3 tone shading (highlight top-left, shadow bottom-right), amber tiled
 * wall + wood counter from the extracted pixel palette. The baker (shared
 * ChefFigure) loads the tray, the door drops open, brownies brown behind the
 * glass (Test/Service only — the Competition Kitchen keeps its secrets), and
 * the finished tray steams in front. Pure presentation.
 */

const U = 5; // px per grid unit
const W = 52; // grid width (52 × 5 = 260)
const COUNTER = 24; // counter top row (grid units)

/** Per-oven geometry and character (grid units). */
const LAYOUT: Record<
  OvenKind,
  {
    x0: number;
    x1: number; // body left/right (exclusive)
    top: number; // body top row
    bodyFill: string;
    glassDoor: boolean; // false = the solid, blind competition door
    knobs: number;
  }
> = {
  test: { x0: 7, x1: 24, top: 9, bodyFill: 'var(--panel)', glassDoor: true, knobs: 2 },
  service: { x0: 5, x1: 27, top: 7, bodyFill: 'var(--panel)', glassDoor: true, knobs: 3 },
  competition: { x0: 3, x1: 29, top: 5, bodyFill: 'var(--oven-warm)', glassDoor: false, knobs: 0 },
};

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

/** One snapped pixel rect (grid units → px). */
function P({
  x,
  y,
  w = 1,
  h = 1,
  f,
  o,
  className,
  style,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  f: string;
  o?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <rect
      x={x * U}
      y={y * U}
      width={w * U}
      height={h * U}
      fill={f}
      opacity={o}
      className={className}
      style={style}
    />
  );
}

/** The tiled amber wall behind the counter (reference-style kitchen tiles). */
function TiledWall({ rows }: { rows: number }) {
  const tiles: React.JSX.Element[] = [];
  const cols = Math.ceil(W / 4);
  for (let ty = 0; ty < Math.ceil(rows / 4); ty++) {
    for (let tx = 0; tx < cols; tx++) {
      tiles.push(<P key={`${tx},${ty}`} x={tx * 4} y={ty * 4} w={3} h={3} f="var(--px-amber)" o={0.5} />);
    }
  }
  return (
    <g>
      {/* grout field under the tiles */}
      <rect x={0} y={0} width={W * U} height={rows * U} fill="var(--px-amber-deep)" opacity={0.3} />
      {tiles}
    </g>
  );
}

export function OvenIllustration({ oven, phase }: { oven: OvenKind; phase: OvenPhase }) {
  const L = LAYOUT[oven];
  const bodyW = L.x1 - L.x0;
  // Cavity inset from the body (grid units)
  const inX = L.x0 + 2;
  const inW = bodyW - 4;
  const inY = L.top + 4;
  const inH = COUNTER - 2 - inY;

  const doorOpen = phase === 'done';
  // Loading: the tray slides in from the baker's side into the cavity.
  const trayInCavity = phase === 'loading' || phase === 'baking';
  const showInterior =
    L.glassDoor || doorOpen || phase === 'loading'; // competition hides while baking

  const doorCenterX = (inX + inW / 2) * U;
  const doorBottomY = (inY + inH) * U;

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${W * U} ${30 * U}`}
      shapeRendering="crispEdges"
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
      style={{ display: 'block', maxWidth: 340, margin: '0 auto' }}
    >
      <TiledWall rows={COUNTER} />

      {/* counter: wood top + shaded front + legs */}
      <P x={0} y={COUNTER} w={W} f="var(--px-amber)" />
      <P x={0} y={COUNTER + 1} w={W} h={2} f="var(--px-amber-deep)" />
      <P x={2} y={COUNTER + 3} w={2} h={2} f="var(--px-shadow)" />
      <P x={W - 4} y={COUNTER + 3} w={2} h={2} f="var(--px-shadow)" />

      {/* oven body: outline ring, fill, top-left highlight, bottom-right shade */}
      <P x={L.x0} y={L.top} w={bodyW} h={COUNTER - L.top} f="var(--px-outline)" />
      <P x={L.x0 + 1} y={L.top + 1} w={bodyW - 2} h={COUNTER - L.top - 2} f={L.bodyFill} />
      <P x={L.x0 + 1} y={L.top + 1} w={bodyW - 2} f="var(--px-cream)" o={0.5} />
      <P x={L.x1 - 2} y={L.top + 1} f="var(--tan)" o={0.5} h={COUNTER - L.top - 2} />
      <P x={L.x0 + 2} y={COUNTER - 2} w={bodyW - 4} f="var(--tan)" o={0.4} />

      {/* control strip: knobs for the friendly ovens, blind vents for the
          Competition Kitchen (no gauges there) */}
      {L.knobs > 0
        ? Array.from({ length: L.knobs }, (_, i) => {
            const kx = L.x0 + 2 + i * 3;
            return (
              <g key={i}>
                <P x={kx} y={L.top + 1} w={2} h={2} f="var(--panel-soft)" />
                <P x={kx + 1} y={L.top + 1} f="var(--px-outline)" />
              </g>
            );
          })
        : Array.from({ length: 5 }, (_, i) => (
            <P key={i} x={L.x0 + 3 + i * 3} y={L.top + 1} f="var(--oven-dark)" h={2} />
          ))}

      {/* cavity glow + browning brownies — only when visible */}
      {showInterior && (
        <>
          <P x={inX} y={inY} w={inW} h={inH} f="var(--oven-dark)" />
          <P
            x={inX + 1}
            y={inY + 1}
            w={inW - 2}
            h={inH - 2}
            f="var(--accent)"
            o={phase === 'baking' ? 0.8 : 0.3}
            className={phase === 'baking' ? 'bb-glow' : undefined}
          />
          {trayInCavity && (
            <g className={phase === 'loading' ? 'bb-tray-in' : undefined}>
              <P x={inX + 1} y={inY + inH - 3} w={inW - 2} h={2} f="var(--oven-warm)" />
              {Array.from({ length: 3 }, (_, i) => (
                <P
                  key={i}
                  x={inX + Math.floor((inW - 8) / 2) + i * 3}
                  y={inY + inH - 5}
                  w={2}
                  h={2}
                  f={phase === 'baking' ? 'var(--tan)' : 'var(--cocoa)'}
                  className={phase === 'baking' ? 'bb-bake-fill' : undefined}
                />
              ))}
            </g>
          )}
        </>
      )}

      {/* the door — drops open when the bake is done. Frame = a 1-unit ring;
          glass ovens get a translucent pane (the interior glows through),
          the Competition Kitchen a solid blind pane. */}
      <g
        className={doorOpen ? 'bb-door bb-door--open' : 'bb-door'}
        style={{ transformOrigin: `${doorCenterX}px ${doorBottomY}px` }}
      >
        <P
          x={inX + 1}
          y={inY + 1}
          w={inW - 2}
          h={inH - 2}
          f={L.glassDoor ? 'var(--oven-dark)' : 'var(--oven-dark)'}
          o={L.glassDoor ? 0.45 : 1}
        />
        {L.glassDoor && (
          <>
            {/* stepped glass sheen (top-left light) */}
            <P x={inX + 2} y={inY + 2} w={2} f="var(--oven-text)" o={0.35} />
            <P x={inX + 3} y={inY + 3} w={2} f="var(--oven-text)" o={0.25} />
            <P x={inX + 2} y={inY + 4} f="var(--oven-text)" o={0.2} />
          </>
        )}
        {/* frame ring */}
        <P x={inX} y={inY} w={inW} f="var(--px-outline)" />
        <P x={inX} y={inY + inH - 1} w={inW} f="var(--px-outline)" />
        <P x={inX} y={inY} h={inH} f="var(--px-outline)" />
        <P x={inX + inW - 1} y={inY} h={inH} f="var(--px-outline)" />
        <P x={inX + Math.floor(inW / 2) - 2} y={inY + inH - 2} w={4} f="var(--accent-dark)" />
      </g>

      {/* the finished tray, steaming on the counter */}
      {phase === 'done' && (
        <g>
          <P x={L.x0 + 3} y={COUNTER - 2} w={Math.min(12, bodyW - 6)} h={2} f="var(--oven-warm)" />
          {Array.from({ length: 3 }, (_, i) => (
            <P
              key={i}
              x={L.x0 + 4 + i * 4}
              y={COUNTER - 4}
              w={3}
              h={2}
              f="var(--cocoa)"
            />
          ))}
          <P x={L.x0 + 5} y={COUNTER - 7} w={2} h={2} f="var(--cocoa)" o={0.85} className="bb-steam" />
          <P x={L.x0 + 11} y={COUNTER - 8} w={2} h={2} f="var(--cocoa)" o={0.85} className="bb-steam bb-steam-2" />
        </g>
      )}

      {/* the baker, to the right — reaches while loading. Sprite units are
          scaled ×4.5 so the chef aligns with the scene's pixel grid (feet on
          the counter top): the chef is the scene's hero figure, like the
          inspiration image. */}
      <g transform={`translate(165, 12) scale(4.5)`}>
        <ChefFigure arm={phase === 'loading' ? 'reach' : 'rest'} />
      </g>
    </svg>
  );
}
