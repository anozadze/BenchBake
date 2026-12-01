import { useState } from 'react';
import { useGame } from '../game/store';
import { TastingMap } from '../components/TastingMap';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { CommentCard } from '../components/CommentCard';
import { PixelIcon } from '../components/pixel';
import { gridSizeOfTray, type OvenKind, type Tray } from '../game/simulation';

/** Unique revealed comments with counts, in tray order. */
function revealedComments(tray: Tray): Array<{ comment: string; count: number }> {
  const seen = new Map<string, number>();
  for (const cell of tray.cells) {
    if (cell.score !== null && cell.commentRevealed && cell.comment) {
      seen.set(cell.comment, (seen.get(cell.comment) ?? 0) + 1);
    }
  }
  return [...seen.entries()].map(([comment, count]) => ({ comment, count }));
}

const OVEN_LABELS: Record<OvenKind, string> = {
  test: 'Test Oven',
  service: 'Service Oven',
  competition: 'Competition Kitchen',
};

/**
 * TastingMap scene — shows trays through the shared TastingMap component.
 * Every oven's latest tray is kept for the whole round; tabs switch between
 * them (newest tray selected by default). The Competition Kitchen tray is
 * marked as the official tray the jury counts.
 */
export function TastingMapScene({ onNavigate }: { onNavigate: (scene: string) => void }) {
  const { state } = useGame();
  const { trays, lastOven } = state;
  // Local view choice; falls back to the newest tray until the player switches.
  const [view, setView] = useState<OvenKind | null>(null);

  const available = (Object.keys(trays) as OvenKind[]).filter((oven) => trays[oven]);
  const shownOven: OvenKind | null =
    view !== null && trays[view] ? view : lastOven !== null && trays[lastOven] ? lastOven : null;
  const shown = shownOven !== null ? trays[shownOven]! : null;

  if (!shown || shownOven === null) {
    return (
      <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 16px 32px' }}>
        <h1 style={{ margin: '0 0 4px', fontSize: 20 }}>
        <PixelIcon name="map" size={20} /> Tasting Map
      </h1>
        {/* data-tour="tasting-map": the guided tour spotlights the map (or,
            on a fresh campaign, this empty-state panel). */}
        <div data-tour="tasting-map">
          <Panel title="Nothing baked yet">
            <p style={{ margin: '0 0 14px', color: 'var(--cocoa)' }}>
              Your trays are empty — nothing has come out of the ovens yet. Mix a
              batter and run an oven first.
            </p>
            <ChunkyButton onClick={() => onNavigate('Bakery')}>
              ← To the Bakery
            </ChunkyButton>
          </Panel>
        </div>
      </div>
    );
  }

  const d = shown.diagnostics;
  const comments = revealedComments(shown);

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 16px 32px' }}>
      <h1 style={{ margin: '0 0 4px', fontSize: 20 }}>
        <PixelIcon name="map" size={20} /> Tasting Map
      </h1>
      <p style={{ margin: '0 0 16px', color: 'var(--cocoa)', fontSize: 13 }}>
        Your tray{available.length > 1 ? 's' : ''}, cut into {gridSizeOfTray(shown)}×{gridSizeOfTray(shown)}{' '}
        tasting pieces.
      </p>

      {available.length > 1 && (
        <div style={{ marginBottom: 14 }}>
          <p
            style={{
              margin: '0 0 6px',
              color: 'var(--cocoa)',
              fontSize: 13,
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
            }}
          >
            One tray per oven — tap to switch:
          </p>
          <div
            aria-label="Choose which oven's tray to show"
            style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}
          >
            {available.map((oven) => {
              const isActive = oven === shownOven;
              return (
                <button
                  key={oven}
                  aria-pressed={isActive}
                  onClick={() => setView(oven)}
                  style={{
                    minHeight: 44,
                    padding: '6px 14px',
                    border: 'none',
                    borderRadius: 999,
                    cursor: 'pointer',
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: 13,
                    background: isActive ? 'var(--choc)' : 'var(--panel-soft)',
                    color: isActive ? 'var(--oven-text)' : 'var(--cocoa)',
                  }}
                >
                  {OVEN_LABELS[oven]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
          margin: '0 0 8px',
        }}
      >
        <h2 style={{ margin: 0, fontSize: 17 }}>{OVEN_LABELS[shownOven]}</h2>
        {shownOven === 'competition' && (
          <span
            style={{
              background: 'var(--choc)',
              color: 'var(--oven-text)',
              borderRadius: 999,
              padding: '3px 12px',
              fontSize: 12,
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
            }}
          >
            Official tray — the jury counts this one
          </span>
        )}
      </div>

      {/* key={shown.seed} restarts the pop-in reveal for each new tray.
          data-tour="tasting-map": the guided tour's spotlight target (M14). */}
      <div data-tour="tasting-map">
        <TastingMap key={shown.seed} tray={shown} />
      </div>

      <div style={{ height: 16 }} />

      <Panel title="Tray report">
        {/* Glossary tooltip (M14): "seed" is the one unavoidable term on
            this screen — renamed to plain words, explained in place. */}
        <p
          style={{
            margin: '0 0 8px',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 14,
            color: 'var(--choc)',
          }}
        >
          {OVEN_LABELS[shownOven]} ·{' '}
          <span
            title="Tray code: the exact recipe of this bake. Same code → the very same tray, every time. That is how bakers compare fairly."
            aria-describedby="tray-code-gloss"
            style={{ textDecoration: 'underline dotted', textUnderlineOffset: 3 }}
          >
            tray code {shown.seed}
          </span>
          <span id="tray-code-gloss" className="visually-hidden">
            Tray code: the exact recipe of this bake. Same code means the very same tray, every time. That is how bakers compare fairly.
          </span>
        </p>
        <p style={{ margin: '0 0 8px', color: 'var(--cocoa)', fontSize: 14 }}>
          Same batter, same settings, same tray — every time. That is the promise
          of this kitchen.
        </p>
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: 'none',
            display: 'grid',
            gap: 4,
            color: 'var(--cocoa)',
            fontSize: 14,
          }}
        >
          <li>
            ⭐ Average score:{' '}
            <strong>{d.meanScore === null ? '—' : Math.round(d.meanScore)}</strong>
          </li>
          <li>
            📏 Spread (how uneven):{' '}
            <strong>
              {d.scoreSpread === null ? '—' : Math.round(d.scoreSpread * 10) / 10}
            </strong>
          </li>
          <li>🧁 Pieces baked: {d.bakedCells}</li>
        </ul>
      </Panel>

      {comments.length > 0 && (
        <>
          <div style={{ height: 16 }} />
          <Panel title="Oven notes">
            <div style={{ display: 'grid', gap: 8 }}>
              {comments.map(({ comment, count }) => (
                <CommentCard
                  key={comment}
                  title={count > 1 ? `${count} pieces` : undefined}
                >
                  {comment}
                </CommentCard>
              ))}
            </div>
          </Panel>
        </>
      )}

      <div style={{ height: 20 }} />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <ChunkyButton onClick={() => onNavigate('Bakery')}>
          Tune the batter
        </ChunkyButton>
        <ChunkyButton ghost onClick={() => onNavigate('Service Oven')}>
          To the Service Oven →
        </ChunkyButton>
      </div>
    </div>
  );
}
