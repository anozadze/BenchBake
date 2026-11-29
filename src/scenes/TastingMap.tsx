import { useGame } from '../game/store';
import { TastingMap } from '../components/TastingMap';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { CommentCard } from '../components/CommentCard';
import type { Tray } from '../game/simulation';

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

/**
 * TastingMap scene — shows the latest tray through the shared TastingMap
 * component; friendly empty state before the first run.
 */
export function TastingMapScene({ onNavigate }: { onNavigate: (scene: string) => void }) {
  const { state } = useGame();
  const tray = state.lastTray;

  if (!tray) {
    return (
      <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 16px 32px' }}>
        <h1 style={{ margin: '0 0 4px', fontSize: 20 }}>Tasting Map</h1>
        <Panel title="Nothing baked yet">
          <p style={{ margin: '0 0 14px', color: 'var(--cocoa)' }}>
            Your tray is empty — no tray has come out of the Test Oven yet. Mix a
            batter and bake one little piece first.
          </p>
          <ChunkyButton onClick={() => onNavigate('Bakery')}>
            ← To the Bakery
          </ChunkyButton>
        </Panel>
      </div>
    );
  }

  const d = tray.diagnostics;
  const comments = revealedComments(tray);

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 16px 32px' }}>
      <h1 style={{ margin: '0 0 4px', fontSize: 20 }}>Tasting Map</h1>
      <p style={{ margin: '0 0 16px', color: 'var(--cocoa)', fontSize: 13 }}>
        Your tray, cut into 5×5 tasting pieces.
      </p>

      {/* key={tray.seed} restarts the pop-in reveal for each new tray */}
      <TastingMap key={tray.seed} tray={tray} />

      <div style={{ height: 16 }} />

      <Panel title="This exact tray">
        <p
          style={{
            margin: '0 0 8px',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 14,
            color: 'var(--choc)',
          }}
        >
          This exact tray: seed {tray.seed}
        </p>
        <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
          Same batter, same tray — every time. That is the promise of this kitchen.
        </p>
      </Panel>

      <div style={{ height: 16 }} />

      <Panel title="Tray report">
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
          <Panel title="Jury notes">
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
        <ChunkyButton onClick={() => onNavigate('Test Oven')}>
          Bake again in the Test Oven
        </ChunkyButton>
        <ChunkyButton ghost onClick={() => onNavigate('Bakery')}>
          Tune the batter
        </ChunkyButton>
      </div>
    </div>
  );
}
