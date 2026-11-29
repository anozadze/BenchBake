import { PixelGroup } from './pixel';

/**
 * BakerAvatar — the pixel-art baker (owner Minecraft-style direction
 * 2026-11-29, inspiration docs/style-inspiration-minecraft.png: big square
 * head, chunky chef hat, apron). Palette tokens only; 2–3 tone shading per
 * part; outlines on the shared --px-outline ink. Pure presentation.
 *
 * ChefFigure is the bare <g> version so the oven/bakery illustrations embed
 * the same baker with the same animation hooks (bb-arm / bb-arm--reach).
 */

const BODY = [
  '....wwwwwwwwww......',
  '...wwwwwwwwwwww.....',
  '..wwwwwwwwwwwwww....',
  '..wwwwwwwwwwwwww....',
  '..wwwwwwwwwwwwww....',
  '..kkkkkkkkkkkkkk....',
  '..bbbbbbbbbbbbbb....',
  '..bccccccccccccbb...',
  '..bcckccccckkccbb...',
  '..bccccccccccccbb...',
  '..bcccddddccccbb....',
  '..bccccccccccccbb...',
  '..bbccccccccccbb....',
  '...oooooooooooo.....',
  '..ooowwwwwwwwooo....',
  '..oowwwwwwwwwwwoo...',
  '..oowwwwwwwwwwwoo...',
  '..oowwwwwwwwwwwoo...',
  '..oowwwwwwwwwwwoo...',
  '...wwwwwwwwwwww.....',
  '...kkkkkkkkkkkk.....',
  '....bbbb..bbbb......',
  '....bbbb..bbbb......',
  '...kkkkk..kkkkk.....',
];

/** The arm: a short horizontal limb pointing LEFT (hand = cream). */
const ARM = ['occccc', 'occccc'];

/** Arm pivot in grid units (the shoulder). */
export const ARM_ORIGIN = '5px 16px';

/**
 * The baker as a bare <g> (20×24 grid units). Scale via the parent's
 * transform. `arm: 'reach'` lifts the arm toward the left (oven/bowl).
 */
export function ChefFigure({ arm = 'rest' }: { arm?: 'rest' | 'reach' }) {
  return (
    <g>
      <PixelGroup rows={BODY} />
      <g
        className={arm === 'reach' ? 'bb-arm bb-arm--reach' : 'bb-arm'}
        style={{ transformOrigin: ARM_ORIGIN }}
      >
        <PixelGroup rows={ARM} dx={0} dy={15} />
      </g>
    </g>
  );
}

/** Standalone avatar (64px wide) for panels and headers. */
export function BakerAvatar({ reaching = false }: { reaching?: boolean }) {
  return (
    <svg
      viewBox="0 0 20 24"
      width={64}
      height={(64 * 24) / 20}
      shapeRendering="crispEdges"
      role="img"
      aria-label="Your pixel baker, wearing a chef hat and apron"
      style={{ overflow: 'visible', display: 'block' }}
    >
      <ChefFigure arm={reaching ? 'reach' : 'rest'} />
    </svg>
  );
}
