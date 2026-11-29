import { ChefFigure } from './BakerAvatar';

/**
 * BakeryIllustration — the pixel-art bakery counter (owner Minecraft-style
 * direction 2026-11-29; STYLE.md §8 palette tokens + the documented pixel
 * tokens). Amber tiled wall, a shelf with a potted plant and a jar, a mixing
 * bowl of batter with a gently stirring spoon (bb-stir), rising steam
 * (bb-steam), a chocolate bar and a flour sack — and the baker avatar as the
 * scene's hero figure (owner: "include the avatar in all animations").
 * Drawn on a 5px pixel grid (U), every rect on-grid, crispEdges, 2–3 tone
 * shading. Pure presentation.
 */

const U = 5; // px per grid unit
const W = 44; // grid width (44 × 5 = 220)
const COUNTER = 18; // counter top row

/** One snapped pixel rect (grid units → px). */
function P({
  x,
  y,
  w = 1,
  h = 1,
  f,
  o,
  className,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  f: string;
  o?: number;
  className?: string;
}) {
  return (
    <rect x={x * U} y={y * U} width={w * U} height={h * U} fill={f} opacity={o} className={className} />
  );
}

export function BakeryIllustration() {
  const tiles: React.JSX.Element[] = [];
  for (let ty = 0; ty < Math.ceil(COUNTER / 4); ty++) {
    for (let tx = 0; tx < Math.ceil(W / 4); tx++) {
      tiles.push(<P key={`${tx},${ty}`} x={tx * 4} y={ty * 4} w={3} h={3} f="var(--px-amber)" o={0.5} />);
    }
  }

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${W * U} ${26 * U}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="Your pixel baker stirring brownie batter at the bakery counter"
      style={{ display: 'block', maxWidth: 340, margin: '0 auto' }}
    >
      {/* tiled amber wall */}
      <rect x={0} y={0} width={W * U} height={COUNTER * U} fill="var(--px-amber-deep)" opacity={0.3} />
      {tiles}

      {/* shelf with a potted plant and a jar */}
      <P x={2} y={4} w={12} h={1} f="var(--px-shadow)" />
      <P x={3} y={5} f="var(--px-shadow)" />
      <P x={12} y={5} f="var(--px-shadow)" />
      {/* potted plant (top-left light: highlight leaf left) */}
      <P x={4} y={1} w={3} h={2} f="var(--good)" />
      <P x={3} y={2} w={2} h={1} f="var(--good)" />
      <P x={6} y={2} w={2} h={1} f="var(--good)" />
      <P x={4} y={0} f="var(--good)" />
      <P x={3} y={3} w={3} h={1} f="var(--accent-dark)" />
      <P x={3} y={4} w={3} h={1} f="var(--accent)" />
      {/* jar of flour */}
      <P x={9} y={2} w={3} h={1} f="var(--tan)" />
      <P x={9} y={3} w={3} h={2} f="var(--panel-soft)" />

      {/* counter: wood top + shaded front + legs */}
      <P x={0} y={COUNTER} w={W} f="var(--px-amber)" />
      <P x={0} y={COUNTER + 1} w={W} h={3} f="var(--px-amber-deep)" />
      <P x={2} y={COUNTER + 4} w={2} h={3} f="var(--px-shadow)" />
      <P x={W - 4} y={COUNTER + 4} w={2} h={3} f="var(--px-shadow)" />

      {/* chocolate bar (k outline, k seams) */}
      <P x={0} y={COUNTER - 3} w={6} h={3} f="var(--px-outline)" />
      <P x={1} y={COUNTER - 2} w={4} h={1} f="var(--cocoa)" />
      <P x={3} y={COUNTER - 2} f="var(--px-outline)" />

      {/* flour sack (pinched top, highlight left) */}
      <P x={6} y={COUNTER - 7} w={6} h={7} f="var(--px-outline)" />
      <P x={7} y={COUNTER - 6} w={4} h={5} f="var(--panel)" />
      <P x={7} y={COUNTER - 6} h={4} f="var(--px-cream)" o={0.7} />
      <P x={9} y={COUNTER - 4} w={2} h={2} f="var(--panel-soft)" />

      {/* mixing bowl (sits on the counter) */}
      <P x={13} y={COUNTER - 6} w={12} f="var(--px-outline)" />
      <P x={12} y={COUNTER - 5} w={14} h={5} f="var(--px-outline)" />
      <P x={13} y={COUNTER - 5} w={12} h={4} f="var(--panel)" />
      {/* batter surface + bowl inner shadow */}
      <P x={14} y={COUNTER - 5} w={10} f="var(--cocoa)" />
      <P x={13} y={COUNTER - 2} w={12} f="var(--tan)" o={0.5} />
      <P x={13} y={COUNTER - 5} w={2} f="var(--px-cream)" o={0.6} />

      {/* steam wisps (pixel puffs) */}
      <P x={15} y={COUNTER - 10} w={2} h={2} f="var(--px-cream-soft)" o={0.9} className="bb-steam" />
      <P x={21} y={COUNTER - 11} w={2} h={2} f="var(--px-cream-soft)" o={0.9} className="bb-steam bb-steam-2" />

      {/* spoon — gently stirring (pivot at the handle top) */}
      <g className="bb-stir" style={{ transformOrigin: `${18.5 * U}px ${3 * U}px` }}>
        <P x={18} y={3} w={1} h={9} f="var(--accent-dark)" />
        <P x={17} y={COUNTER - 6} w={3} h={2} f="var(--accent-dark)" />
        <P x={17} y={COUNTER - 6} w={3} f="var(--px-outline)" o={0.35} />
      </g>

      {/* the baker, right of the bowl, arm toward the batter. Sprite units
          scaled ×3.75 so the chef aligns with the scene's pixel grid, feet
          on the counter top — the chef is the hero figure (inspiration
          image). */}
      <g transform={`translate(145, 0) scale(3.75)`}>
        <ChefFigure arm="rest" />
      </g>
    </svg>
  );
}
