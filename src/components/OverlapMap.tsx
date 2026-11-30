import type { ReactElement } from 'react';
import type { Tray } from '../game/simulation';
import { EMPTY_CELL_COLOR, scoreToColor } from './mapColors';

/**
 * OverlapMap — the five maps overlaid (M09 scope 1): the player's tray and
 * the four franchise trays reduced to ONE 5×5 grid in the shared tasting-map
 * language (STYLE.md §5 — same geometry, same color function, white scores).
 *
 *   fill      = scoreToColor(average score of the piece across all maps)
 *   number    = that average, white display-face (the map's own numeral rule; Lexend 800 since M12)
 *   dark ring = the piece DISAGREES across the maps (spread over the ring
 *               threshold) — the selected-cell outline language, reused as
 *               a "look here" marker, so divergence is never color-alone.
 *
 * Display-only (no comment wells to tap — the per-kitchen maps beside it
 * carry the comments). Readable on a phone: identical 320×320 viewBox as
 * the TastingMap, scaled by the same width rule.
 */

/** Per-piece score spread (max − min across the maps) that earns the ring. */
const RING_SPREAD_OVER = 10;

export function OverlapMap({ trays, label }: { trays: Tray[]; label?: string }) {
  const CELL = 60;
  const GAP = 5;
  const SIZE = 5 * CELL + 4 * GAP; // 320 — identical to TastingMap

  const rows: ReactElement[] = [];
  for (const cell of trays[0]?.cells ?? []) {
    const scores = trays
      .map((t) => t.cells[cell.row * 5 + cell.col]?.score)
      .filter((s): s is number => s !== null && s !== undefined);
    const x = cell.col * (CELL + GAP);
    const y = cell.row * (CELL + GAP);
    if (scores.length === 0) {
      rows.push(
        <rect key={`${cell.row}-${cell.col}`} x={x} y={y} width={CELL} height={CELL} rx={8} fill={EMPTY_CELL_COLOR} />,
      );
      continue;
    }
    const avg = scores.reduce((s, v) => s + v, 0) / scores.length;
    const spread = Math.max(...scores) - Math.min(...scores);
    const ringed = spread > RING_SPREAD_OVER;
    rows.push(
      <g key={`${cell.row}-${cell.col}`}>
        <rect x={x} y={y} width={CELL} height={CELL} rx={8} fill={scoreToColor(avg)} />
        {ringed && (
          <rect
            x={x + 1.5}
            y={y + 1.5}
            width={CELL - 3}
            height={CELL - 3}
            rx={8}
            fill="none"
            stroke="var(--choc)"
            strokeWidth={3}
          />
        )}
        <text
          x={x + CELL / 2}
          y={y + CELL / 2}
          textAnchor="middle"
          dominantBaseline="central"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 18,
            fill: '#fff', // white per STYLE.md §5 — the only white in the UI
            pointerEvents: 'none',
          }}
        >
          {Math.round(avg)}
        </text>
      </g>,
    );
  }

  const maxSpread = trays[0]?.cells.reduce((max, cell) => {
    const scores = trays
      .map((t) => t.cells[cell.row * 5 + cell.col]?.score)
      .filter((s): s is number => s !== null && s !== undefined);
    if (scores.length === 0) return max;
    return Math.max(max, Math.max(...scores) - Math.min(...scores));
  }, 0) ?? 0;

  return (
    <figure style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width="100%"
        role="img"
        aria-label={
          label ??
          `The five maps overlaid: average score per piece, darkest-ringed pieces differ by up to ${Math.round(maxSpread)} points`
        }
        style={{ display: 'block', maxWidth: 360 }}
      >
        {rows}
      </svg>
      <figcaption
        style={{
          fontSize: 12,
          color: 'var(--cocoa)',
          maxWidth: 360,
        }}
      >
        All five maps on top of each other — each piece shows its average.
        {maxSpread > RING_SPREAD_OVER
          ? ' Dark-ringed pieces came out differently in different kitchens.'
          : ' No rings: every kitchen agrees on every piece.'}
      </figcaption>
    </figure>
  );
}
