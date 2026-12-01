import { useState } from 'react';
import { gridSizeOfTray, type Tray, type TrayCell } from '../game/simulation';
import { scoreToColor } from './mapColors';
import { CommentCard } from './CommentCard';
import './TastingMap.css';

/**
 * TastingMap — THE shared tasting-map rendering (STYLE.md §5), used
 * identically on every screen forever. SVG, cell 60 + gap 5, viewBox sized to
 * the tray's own grid (5×5 Competition/Test, 3×3 Service since the rebalance)
 * so it scales down to a 375px phone; continuous heat-map colors via
 * mapColors.scoreToColor only. Scored cells show a big white score number;
 * comment-revealed cells are keyboard-focusable and reveal their comment on
 * hover/tap/focus, also in a CommentCard below the grid.
 */
export function TastingMap({ tray }: { tray: Tray }) {
  const [selected, setSelected] = useState<TrayCell | null>(null);

  const CELL = 60;
  const GAP = 5;
  const GRID = gridSizeOfTray(tray); // per-oven tray size (3×3 Service / 5×5 others)
  const SIZE = GRID * CELL + (GRID - 1) * GAP;

  const selectedComment =
    selected && selected.comment && selected.commentRevealed ? selected.comment : null;

  // Hint text is shared rendering, not per-screen styling: a tray with no
  // comment-revealed cells (e.g. the Competition Kitchen tray, where
  // commentRevealed is all false) gets its own honest line.
  const anyInteractive = tray.cells.some(
    (cell) => cell.score !== null && cell.commentRevealed && cell.comment !== null,
  );

  return (
    <div className="tasting-map">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width="100%"
        role="group"
        aria-label={`Tasting map, ${GRID} by ${GRID} tray`}
        style={{ display: 'block', maxWidth: 360 }}
      >
        {tray.cells.map((cell) => {
          const x = cell.col * (CELL + GAP);
          const y = cell.row * (CELL + GAP);
          const baked = cell.score !== null;
          const interactive = baked && cell.commentRevealed && cell.comment !== null;
          const isSelected = selected === cell;
          return (
            <g
              key={`${cell.row}-${cell.col}`}
              className={baked ? 'tasting-map__cell pop-in' : 'tasting-map__cell'}
              style={{ animationDelay: `${(cell.row + cell.col) * 25}ms` }}
              tabIndex={interactive ? 0 : undefined}
              role={interactive ? 'button' : undefined}
              aria-label={
                interactive
                  ? `Row ${cell.row + 1}, column ${cell.col + 1}, score ${Math.round(cell.score!)}, ${cell.comment}`
                  : undefined
              }
              onMouseEnter={interactive ? () => setSelected(cell) : undefined}
              onClick={interactive ? () => setSelected(cell) : undefined}
              onFocus={interactive ? () => setSelected(cell) : undefined}
              onBlur={interactive ? () => setSelected(null) : undefined}
            >
              <rect
                x={x}
                y={y}
                width={CELL}
                height={CELL}
                rx={8}
                fill={scoreToColor(cell.score)}
                className={interactive ? 'tasting-map__hit' : undefined}
              />
              {isSelected && (
                <rect
                  x={x + 1.5}
                  y={y + 1.5}
                  width={CELL - 3}
                  height={CELL - 3}
                  rx={8}
                  fill="none"
                  stroke="var(--choc)"
                  strokeWidth={3}
                  pointerEvents="none"
                />
              )}
              {baked && (
                <text
                  x={x + CELL / 2}
                  y={y + CELL / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="tasting-map__score"
                  pointerEvents="none"
                >
                  {Math.round(cell.score!)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {selectedComment ? (
        <CommentCard
          title={
            selected
              ? `Row ${selected.row + 1}, column ${selected.col + 1} · score ${Math.round(selected.score!)}`
              : undefined
          }
        >
          {selectedComment}
        </CommentCard>
      ) : (
        <p className="tasting-map__hint">
          {anyInteractive
            ? 'Tap a piece to read the comment on it.'
            : 'This tray keeps its notes to itself — scores only.'}
        </p>
      )}
    </div>
  );
}
