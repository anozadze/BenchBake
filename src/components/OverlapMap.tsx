import type { ReactElement } from 'react';

import { gridSizeOfTray, trayScoresOnGrid, type Tray } from '../game/simulation';

import { EMPTY_CELL_COLOR, scoreToColor } from './mapColors';

/**
 * OverlapMap — the five maps overlaid (M09 scope 1): the player's tray and
 * the four franchise trays reduced to ONE shared grid in the tasting-map
 * language (STYLE.md §5 — same geometry, same color function, white scores).
 * Since the Service-oven rebalance the kitchens bake 3×3 trays while the
 * player's official tray is 5×5, so all maps are first aligned on the
 * SMALLEST grid present (block average, simulation.trayScoresOnGrid) — the
 * overlay always shows one grid, exactly like the certification scores.
 *
 *   fill      = scoreToColor(average score of the piece across all maps)
 *   number    = that average, white display-face (the map's own numeral rule; Lexend 800 since M12)
 *   dark ring = the piece DISAGREES across the maps (spread over the ring
 *               threshold) — the selected-cell outline language, reused as
 *               a "look here" marker, so divergence is never color-alone.
 *
 * Display-only (no comment wells to tap — the per-kitchen maps beside it
 * carry the comments). Readable on a phone: same viewBox rule as the
 * TastingMap, scaled by the same width rule.
 */

/** Per-piece score spread (max − min across the maps) that earns the ring. */
const RING_SPREAD_OVER = 10;

export function OverlapMap({ trays, label }: { trays: Tray[]; label?: string }) {
  const CELL = 60;
  const GAP = 5;
  // Shared comparison grid: the smallest tray in the set (3×3 in Phase 2).
  const GRID = trays.length > 0 ? Math.min(...trays.map((t) => gridSizeOfTray(t))) : 5;
  const SIZE = GRID * CELL + (GRID - 1) * GAP;
  const grids = trays.map((t) => trayScoresOnGrid(t, GRID));

  const rows: ReactElement[] = [];
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const i = r * GRID + c;
      const scores = grids
        .map((g) => g[i])
        .filter((s): s is number => s !== null && s !== undefined);
      const x = c * (CELL + GAP);
      const y = r * (CELL + GAP);
      if (scores.length === 0) {
        rows.push(
          <rect key={`${r}-${c}`} x={x} y={y} width={CELL} height={CELL} rx={8} fill={EMPTY_CELL_COLOR} />,
        );
        continue;
      }
      const avg = scores.reduce((s, v) => s + v, 0) / scores.length;
      const spread = Math.max(...scores) - Math.min(...scores);
      const ringed = spread > RING_SPREAD_OVER;
      rows.push(
        <g key={`${r}-${c}`}>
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
  }

  const maxSpread = grids.reduce((max, g) => {
    for (let i = 0; i < g.length; i++) {
      const scores = grids
        .map((gg) => gg[i])
        .filter((s): s is number => s !== null && s !== undefined);
      if (scores.length === 0) continue;
      return Math.max(max, Math.max(...scores) - Math.min(...scores));
    }
    return max;
  }, 0);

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
