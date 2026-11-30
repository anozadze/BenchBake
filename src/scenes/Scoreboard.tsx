import { useState } from 'react';
import { formatCode } from '../game/saveService';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { PixelIcon } from '../components/pixel';
import { RoomBoard } from '../components/RoomBoard';

/* ============================================================================
 * Scoreboard — M07 "The Board". Purely presentational: the shell fetches
 * board data and passes status + rows via props. No network calls, no
 * useGame — the board is read-only decoration and never blocks the game.
 * ========================================================================== */

export interface BoardRowView {
  rank: number;
  code: string;
  name: string | null;
  finalScore: number;
  roundsWon: number;
  roundsLost: number;
  durationSeconds: number;
  own: boolean;
}

export type BoardStatus = 'loading' | 'ready' | 'empty' | 'offline' | 'error';

/** Centered single-column stage, mirroring Jury.tsx STAGE_STYLE. */
const STAGE_STYLE: React.CSSProperties = {
  maxWidth: 680,
  margin: '0 auto',
  padding: '24px 16px 40px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 16,
};

/** One board row: a Panel-language card, flex + wrap (phone-first). */
const ROW_STYLE: React.CSSProperties = {
  position: 'relative',
  width: '100%',
  background: 'var(--panel)',
  borderRadius: 'var(--radius)',
  border: '1.5px solid var(--wb-border)',
  boxShadow: 'var(--wb-shadow)',
  padding: '13px 14px',
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 12,
};

/** mm:ss, tabular-nums — duration is oven-budget seconds (design doc §1). */
function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function BoardRow({ row, index }: { row: BoardRowView; index: number }) {
  return (
    <div
      role="listitem"
      data-testid={row.own ? 'board-row-own' : 'board-row'}
      style={{
        ...ROW_STYLE,
        animation: 'board-row-in 190ms ease both',
        animationDelay: `${index * 25}ms`, /* map diagonal-wave stagger (§6) */
      }}
    >
      {row.own && (
        // The own-row highlight as a 3px --choc outline (same language as a
        // selected map cell, §5), faded in with opacity only so the outline
        // can vanish under prefers-reduced-motion without hiding content.
        <span
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'var(--radius)',
            outline: '3px solid var(--choc)',
            pointerEvents: 'none',
            animation: 'board-own-outline 200ms ease both',
          }}
        />
      )}

      <span
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 16,
          color: 'var(--choc)',
          fontVariantNumeric: 'tabular-nums',
          minWidth: 20,
          textAlign: 'center',
        }}
      >
        {row.rank}
      </span>

      {row.own && (
        // Not color-only: the outline plus this label carry "you" (§9).
        // --choc, not --accent-dark: at 14px this is small text (4.5:1 floor;
        // accent-dark measures 4.20:1 on panel — below it, §9).
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 14,
            color: 'var(--choc)',
          }}
        >
          You
        </span>
      )}

      <span
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          minWidth: 140,
          flex: '1 1 auto',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 15,
            color: row.name ? 'var(--choc)' : 'var(--cocoa)',
          }}
        >
          {row.name ?? 'Anonymous baker'}
        </span>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 12,
            letterSpacing: 1,
            color: 'var(--cocoa)', /* deviation from the sketch's --tan: 3.34:1
                                     is below the 4.5:1 small-text floor (§9) */
          }}
        >
          {formatCode(row.code)}
        </span>
      </span>

      <span
        style={{
          marginLeft: 'auto',
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 22, /* large text (≥18.66px bold) → the 3:1 accent floor (§9) */
          color: 'var(--accent-dark)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {row.finalScore}
      </span>

      {row.roundsWon > 0 && (
        <span
          style={{
            background: 'var(--panel-soft)',
            color: 'var(--choc)',
            borderRadius: 999,
            padding: '2px 10px',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 12,
            whiteSpace: 'nowrap',
          }}
        >
          {row.roundsWon} {row.roundsWon === 1 ? 'round' : 'rounds'} won
        </span>
      )}

      <span
        style={{
          color: 'var(--cocoa)',
          fontSize: 13,
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
        }}
      >
        {mmss(row.durationSeconds)}
      </span>
    </div>
  );
}

/**
 * Scoreboard — the global board scene (M07). One centered column of row
 * cards; loading skeletons, warm empty/offline/error panels. All data and
 * state arrive via props from the shell.
 *
 * M15 room toggle: when the link carries a room (?room=), the scene offers
 * the classroom board (a room-scoped view) as the DEFAULT view, with the
 * global board one tap away. Without a room the scene renders byte-identical
 * to M14 (the whole room feature is invisible — infra around the game).
 */
export function Scoreboard({
  status,
  rows,
  onRetry,
  onBack,
  room,
}: {
  status: BoardStatus;
  rows: BoardRowView[];
  onRetry: () => void;
  onBack?: () => void;
  /** Active classroom room from the URL (?room=), or null. */
  room?: string | null;
}) {
  // Room view by default in a classroom; the global board stays reachable.
  const [view, setView] = useState<'room' | 'global'>(room ? 'room' : 'global');

  return (
    <div data-testid="board-scene" style={STAGE_STYLE}>
      {room && (
        <div
          role="group"
          aria-label="Which board to show"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}
        >
          <ChunkyButton
            ghost
            testId="board-view-room"
            pressed={view === 'room'}
            onClick={() => setView('room')}
          >
            Class board “{room}”
          </ChunkyButton>
          <ChunkyButton
            ghost
            testId="board-view-global"
            pressed={view === 'global'}
            onClick={() => setView('global')}
          >
            The Board
          </ChunkyButton>
        </div>
      )}

      {room && view === 'room' ? (
        <RoomBoard room={room} onBack={onBack} />
      ) : (
        <>
          <h1
            style={{
              margin: 0,
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 20,
              color: 'var(--choc)',
            }}
          >
            <PixelIcon name="medal" size={20} /> The Board
          </h1>
      <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 13 }}>
        Finishing a campaign puts your best tray here — your continue code is
        your name tag.
      </p>

      {status === 'loading' && (
        <div
          data-testid="board-loading"
          role="status"
          aria-label="Loading the board"
          style={{ width: '100%', display: 'grid', gap: 10 }}
        >
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              aria-hidden
              style={{
                height: 58,
                background: 'var(--panel-soft)',
                borderRadius: 'var(--radius)',
                animation: 'board-skeleton 300ms ease both',
                animationDelay: `${i * 60}ms`,
              }}
            />
          ))}
        </div>
      )}

      {status === 'empty' && (
        <Panel>
          <p style={{ margin: '0 0 12px', color: 'var(--cocoa)', fontSize: 14 }}>
            No brownies on the board yet. Finish a bake and claim the top!
          </p>
          {onBack && (
            <ChunkyButton ghost testId="board-back" onClick={onBack}>
              Back
            </ChunkyButton>
          )}
        </Panel>
      )}

      {(status === 'offline' || status === 'error') && (
        <div
          data-testid={status === 'offline' ? 'board-offline' : 'board-error'}
          style={{ width: '100%' }}
        >
          <Panel>
            <p style={{ margin: '0 0 12px', color: 'var(--cocoa)', fontSize: 14 }}>
              {status === 'offline'
                ? 'The board is out of reach right now (offline?)'
                : 'The board hiccuped — try again.'}
            </p>
            <ChunkyButton testId="board-retry" onClick={onRetry}>
              Try again
            </ChunkyButton>
          </Panel>
        </div>
      )}

      {status === 'ready' && (
        <div
          role="list"
          data-testid="board-rows"
          style={{ width: '100%', display: 'grid', gap: 10 }}
        >
          {rows.map((row, i) => (
            <BoardRow key={row.code} row={row} index={i} />
          ))}
        </div>
      )}

      {onBack && status === 'ready' && (
        <ChunkyButton ghost testId="board-back" onClick={onBack}>
          Back
        </ChunkyButton>
      )}

      <style>{`
        /* Board motion (STYLE.md §6): rows pop in top-down (25ms stagger),
           opacity/transform only — under prefers-reduced-motion the rows
           simply appear. */
        @keyframes board-row-in {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: none; }
        }
        @keyframes board-own-outline {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes board-skeleton {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        /* M15 reviewer fix: the animations above are inline styles, so the
           reduced-motion guard needs !important to reach them. */
        @media (prefers-reduced-motion: reduce) {
          [role="listitem"] {
            animation: none !important;
          }
        }
      `}</style>
        </>
      )}
    </div>
  );
}
