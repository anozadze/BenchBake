/**
 * pixel.tsx — the pixel-art foundation for the owner's Minecraft-style
 * direction (2026-11-29, see STYLE.md §10 and the benchbake-pixelart skill).
 *
 * Sprites are hand-authored string grids; every character maps to one palette
 * color (CSS variables only). The renderer merges horizontal runs into single
 * <rect>s and sets shape-rendering="crispEdges" so edges stay sharp at any
 * scale. No raster assets, no pipeline — everything stays inline SVG.
 */

/** Char → color. '.' and ' ' are transparent. */
export const PIXEL_COLORS: Record<string, string> = {
  k: 'var(--px-outline)', // near-black outline
  b: 'var(--cocoa)', // mid brown (brownies, hair, chocolate)
  t: 'var(--tan)', // light brown (sand, tan wood)
  c: 'var(--panel-soft)', // cream (skin, paper)
  w: 'var(--panel)', // white (hat, apron, appliances)
  o: 'var(--accent)', // oven-glow orange
  d: 'var(--accent-dark)', // deep orange (wood, spoon, trophy stem)
  g: 'var(--good)', // green (plants, marks)
  r: 'var(--bad)', // red-brown
  v: 'var(--oven-dark)', // oven cavity
  m: 'var(--oven-warm)', // warm oven brown
  x: 'var(--oven-text)', // pale oven text / flame core
  a: 'var(--px-amber)', // amber (tiles, wood base)
  s: 'var(--px-amber-soft)', // mid amber
  A: 'var(--px-amber-deep)', // deep amber
  p: 'var(--px-shadow)', // deepest shade
  h: 'var(--px-cream)', // highlight cream
  H: 'var(--px-cream-soft)', // soft highlight
};

export type PixelSpriteRows = readonly string[];

/** Build the merged <rect> list for a sprite grid (run-length per row). */
export function pixelRects(
  rows: PixelSpriteRows,
  colors: Record<string, string> = PIXEL_COLORS,
  dx = 0,
  dy = 0,
): Array<{ key: string; x: number; y: number; w: number; fill: string }> {
  const out: Array<{ key: string; x: number; y: number; w: number; fill: string }> = [];
  rows.forEach((row, ry) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      const fill = colors[ch];
      if (!ch || ch === '.' || ch === ' ' || !fill) {
        x++;
        continue;
      }
      let len = 1;
      while (x + len < row.length && row[x + len] === ch) len++;
      out.push({ key: `${dx + x},${dy + ry}`, x: dx + x, y: dy + ry, w: len, fill });
      x += len;
    }
  });
  return out;
}

/**
 * A standalone pixel sprite. Sized by `height` (px); width follows the grid
 * aspect. Decorative by default (aria-hidden); pass `label` for meaningful
 * images.
 */
export function PixelSprite({
  rows,
  height = 16,
  label,
  style,
  className,
}: {
  rows: PixelSpriteRows;
  /** Rendered height in px. */
  height?: number;
  label?: string;
  style?: React.CSSProperties;
  className?: string;
}) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const rects = pixelRects(rows);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={(height * w) / h}
      height={height}
      shapeRendering="crispEdges"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{ display: 'inline-block', verticalAlign: '-0.2em', ...style }}
    >
      {rects.map((r) => (
        <rect key={r.key} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}

/**
 * A sprite as a bare <g> of rects, for composing larger inline-SVG scenes.
 * `dx`/`dy` offset in grid units; wrap in your own transform to scale.
 */
export function PixelGroup({
  rows,
  colors = PIXEL_COLORS,
  dx = 0,
  dy = 0,
}: {
  rows: PixelSpriteRows;
  colors?: Record<string, string>;
  dx?: number;
  dy?: number;
}) {
  return (
    <>
      {pixelRects(rows, colors, dx, dy).map((r) => (
        <rect key={r.key} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Icon sprites (12ish grid; read at 14–20px display height)           */
/* ------------------------------------------------------------------ */

export const SPRITES = {
  bowl: [
    '..kkkkkkkkkk..',
    '.kwwwwwwwwwwk.',
    'kwwwwwwwwwwwwk',
    '.kcccccccccck.',
    '..kccccccccbk.',
    '...kbbbbbbbk..',
    '....kkkkkkk...',
  ],
  ovensmall: [
    '.kkkkkkkkkkkk.',
    '.kwwwwwwwwwwk.',
    '.kwkwwkwwkwwk.',
    '.kkkkkkkkkkkk.',
    '.kvvvvvvvvvvk.',
    '.kvovvvvvvovk.',
    '.kvvvvvvvvvvk.',
    '.kvvvvvvvvvvk.',
    '.kkkkkkkkkkkk.',
    '..kk......kk..',
  ],
  tray: [
    'kkkk.kkkk.kkkk',
    'ktbk.ktbk.ktbk',
    'kbbk.kbbk.kbbk',
    '.kkkkkkkkkkkk.',
    'kttttttttttttk',
    'kttttttttttttk',
    '.kkkkkkkkkkkk.',
  ],
  trophy: [
    '.kkkkkkkkkk.',
    'kooooooooook',
    'kooooooooook',
    'kooooooooook',
    '.kooooooook.',
    '..kooooook..',
    '...kooook...',
    '....kkkk....',
    '....kddk....',
    '..kkkkkkkk..',
    '.kddddddddk.',
    '.kkkkkkkkkk.',
  ],
  map: [
    'kkkkkkkkkkkkkkk',
    'kcccccckcccccck',
    'kcccccckcccccck',
    'kcccgcckccccgck',
    'kooooookcccccck',
    'kcccccckoooccck',
    'kcccccckcccccck',
    'kkkkkkkkkkkkkkk',
  ],
  scales: [
    'kkkkkkkkkkkk',
    'k...kddk...k',
    'ooo.kddk.ooo',
    '.o..kddk..o.',
    '....kddk....',
    '....kddk....',
    '..kkkkkkkk..',
    '.kddddddddk.',
    '..kkkkkkkk..',
  ],
  hourglass: [
    'dddddddddd',
    'kttttttttk',
    '.kttttttk.',
    '..kttttk..',
    '...kttk...',
    '....kk....',
    '..k....k..',
    '.k.tttt.k.',
    'k..tttt..k',
    'dddddddddd',
  ],
  flame: [
    '....kk....',
    '...kook...',
    '...kook...',
    '..kooook..',
    '.kooooook.',
    '.koxxxxok.',
    'kooxxxxook',
    'kooxxxxook',
    '.kooooook.',
    '..kkkkkk..',
  ],
  drop: [
    '...kk...',
    '..kwwk..',
    '..kwwk..',
    '.kcwwwk.',
    '.kwwwwk.',
    'kwwwwwwk',
    'kwwwwwwk',
    '.kwwwwk.',
    '..kkkk..',
  ],
  fan: [
    '..........',
    '.kkkkkkkk.',
    '.......kk.',
    '..........',
    'kkkkkkkkkk',
    '..........',
    'kk........',
    '.kkkkkkkk.',
    '..........',
    '..........',
  ],
  chocolate: [
    'kkkkkkkkkkkkk',
    'kbbbkbbbkbbbk',
    'kbbbkbbbkbbbk',
    'kkkkkkkkkkkkk',
    'kbbbkbbbkbbbk',
    'kbbbkbbbkbbbk',
    'kkkkkkkkkkkkk',
  ],
  wheat: [
    '...tt...',
    '..tttt..',
    't.tttt.t',
    't.tttt.t',
    '..tttt..',
    't.tttt.t',
    't.tttt.t',
    '..tttt..',
    '....k...',
    '....k...',
    '....k...',
  ],
  egg: [
    '...kk...',
    '..kwwk..',
    '.kcwwwk.',
    '.kwwwwk.',
    'kwwwwwwk',
    'kwwwwwwk',
    'kwwwwwwk',
    '.kwwwwk.',
    '..kkkk..',
  ],
  butter: [
    '..kkkkkk..',
    '.khhhhhhk.',
    'khhhhhhhhk',
    'kssssssssk',
    'kssssssssk',
    '.kAAAAAAk.',
    '..kkkkkk..',
  ],
  spoon: [
    '..kkkk..',
    '.kddddk.',
    '.kddddk.',
    '..kddk..',
    '...dd...',
    '...dd...',
    '...dd...',
    '...dd...',
    '...dd...',
    '..kkkk..',
  ],
  cookie: [
    '..kkkkkk..',
    '.kbbbbbbk.',
    'kbbkbbbbbk',
    'kbbkbbkbbk',
    'kbbbbbbbbk',
    'kbbkbbbbbk',
    'kbbbbbkbkk',
    '.kbbbbbbk.',
    '..kkkkkk..',
  ],
  sun: [
    '....kk....',
    '.k..oo..k.',
    '..kooook..',
    '.kooooook.',
    '.kooooook.',
    '.kooooook.',
    '..kooook..',
    '.k..oo..k.',
    '....kk....',
  ],
  chefhat: [
    '....wwwwwwww....',
    '..wwwwwwwwwwww..',
    '.wwwwwwwwwwwwww.',
    'wwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwww',
    '.kkkkkkkkkkkkkk.',
    '.kccccccccccccck',
    '.kccccccccccccck',
    '..kkkkkkkkkkkk..',
  ],
  cupcake: [
    '...oooo...',
    '..oooooo..',
    '.ooohoooo.',
    '.oooooooo.',
    'kkkkkkkkkk',
    '.kddddddk.',
    '.kdtdtdtk.',
    '.kddddddk.',
    '..kkkkkk..',
  ],
  bell: [
    '....kk....',
    '...kddk...',
    '..kddddk..',
    '..kddddk..',
    '.kddddddk.',
    '.kddddddk.',
    'kddddddddk',
    '..kkkkkk..',
    '....oo....',
  ],
  die: [
    'kkkkkkkkkk',
    'kwwwwwwwwk',
    'kwkwwwwkwk',
    'kwwwwwwwwk',
    'kwwwkkwwwk',
    'kwwwwwwwwk',
    'kwkwwwwkwk',
    'kwwwwwwwwk',
    'kkkkkkkkkk',
  ],
  soap: [
    '..kkkkkk..',
    '.kwwwwwwk.',
    'kwhhwwwwwk',
    'kwwwwwwwwk',
    'kwwwwwwwwk',
    '.kwwwwwwk.',
    '..kkkkkk..',
  ],
  medal: [
    '.kk....kk.',
    'kddk..kddk',
    'kddd..dddk',
    '.kddddddk.',
    '..kddddk..',
    '..koooook.',
    '.koooooook',
    '.koohhoook.',
    '.koooooook',
    '..koooook.',
    '...kkkk...',
  ],
} as const;

export type PixelIconName = keyof typeof SPRITES;

/** Icon names → sprite, rendered via PixelSprite. */
export function PixelIcon({
  name,
  size = 16,
  label,
  style,
}: {
  name: PixelIconName;
  /** Rendered height in px. */
  size?: number;
  label?: string;
  style?: React.CSSProperties;
}) {
  return <PixelSprite rows={SPRITES[name]} height={size} label={label} style={style} />;
}

/**
 * The game-data emoji aliases (franchise kitchen profiles, failure cards) map
 * onto the pixel icon set so game-data strings stay untouched while the look
 * stays consistent; anything unknown falls back to the emoji itself.
 */
const EMOJI_ALIAS: Record<string, PixelIconName> = {
  '🥣': 'bowl',
  '🥮': 'ovensmall',
  '🍞': 'tray',
  '🏆': 'trophy',
  '🗺️': 'map',
  '🗺': 'map',
  '⚖️': 'scales',
  '⏳': 'hourglass',
  '🔥': 'flame',
  '💧': 'drop',
  '🌀': 'fan',
  '🍫': 'chocolate',
  '🌾': 'wheat',
  '🥚': 'egg',
  '🧈': 'butter', // M17: butter is its own knob now
  '🥄': 'spoon',
  '🍪': 'cookie',
  '🌤️': 'sun',
  '🧑‍🍳': 'chefhat',
  '🧁': 'cupcake',
  '🧼': 'soap',
  '🔔': 'bell',
  '🌅': 'sun',
  '🎲': 'die',
  '🏅': 'medal',
};

/** Render a game-data emoji as its pixel icon (emoji fallback if unmapped). */
export function PixelFromEmoji({ emoji, size = 16 }: { emoji: string; size?: number }) {
  const name = EMOJI_ALIAS[emoji];
  if (name) return <PixelIcon name={name} size={size} />;
  return <span aria-hidden style={{ fontSize: size * 0.85, lineHeight: 1 }}>{emoji}</span>;
}
