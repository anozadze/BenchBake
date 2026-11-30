import { useState } from 'react';
import { formatCode } from '../game/saveService';
import { useRoomActivity, type RoomActivityRow } from '../game/roomService';
import { Panel } from './Panel';
import { ChunkyButton } from './ChunkyButton';
import { PixelIcon } from './pixel';

/* ============================================================================
 * RoomBoard — the M15 classroom board (greenhouse "Class leaderboard" mirror).
 *
 * A self-contained host: it owns the useRoomActivity hook (fetch + ~10s poll
 * + manual result-code entries + the local clear). Mounted in two places —
 * the standalone /#board teacher screen (App.tsx) and the room toggle inside
 * the Scoreboard scene. Scenes still never call the network themselves: the
 * hook wraps roomService, exactly like the shell owns the M07 board's fetch.
 *
 * All styles reuse the M07 board row language + STYLE.md tokens only.
 * ========================================================================== */

/** Centered single-column stage, mirroring Scoreboard.tsx STAGE_STYLE. */
const STAGE_STYLE: React.CSSProperties = {
  maxWidth: 680,
  margin: '0 auto',
  padding: '24px 16px 40px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 16,
};

/** One activity row: a Panel-language card, flex + wrap (phone-first). */
const ROW_STYLE: React.CSSProperties = {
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

/** Input style mirrors NameSetup/StartScreen (44px, panel-soft, no inline
 *  outline so the :focus-visible ring below stays visible). */
const INPUT_STYLE: React.CSSProperties = {
  flex: '1 1 160px',
  minWidth: 44,
  minHeight: 44,
  padding: '8px 14px',
  borderRadius: 14,
  border: '2px solid var(--panel-soft)',
  background: 'var(--panel-soft)',
  color: 'var(--choc)',
  fontFamily: 'var(--font-display)',
  fontWeight: 700,
  fontSize: 16,
};

/** mm:ss, tabular-nums — duration is oven-budget seconds (design doc §1). */
function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** One activity row (M07 board-row language, no rank — newest-first feed). */
function ActivityRow({ row, index }: { row: RoomActivityRow; index: number }) {
  return (
    <div
      role="listitem"
      data-testid={row.playing ? 'room-row-playing' : 'room-row-finished'}
      style={{
        ...ROW_STYLE,
        animation: 'room-row-in 190ms ease both',
        animationDelay: `${Math.min(index, 10) * 25}ms`, /* map diagonal-wave stagger (§6) */
      }}
    >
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
            color: row.playerName ? 'var(--choc)' : 'var(--cocoa)',
          }}
        >
          {row.playerName ?? 'Anonymous baker'}
        </span>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 12,
            letterSpacing: 1,
            color: 'var(--cocoa)', /* --tan is 3.34:1 on panel — below the 4.5:1 small-text floor (§9) */
          }}
        >
          {formatCode(row.playerCode)}
        </span>
      </span>

      {row.playing ? (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: 'var(--panel-soft)',
            color: 'var(--choc)',
            borderRadius: 999,
            padding: '4px 12px',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 12,
            whiteSpace: 'nowrap',
          }}
        >
          <PixelIcon name="flame" size={14} />
          {row.roundLabel ? `Playing · ${row.roundLabel}` : 'Playing'}
        </span>
      ) : (
        <>
          {row.certification && (
            // Mini certification badge (M09 stamp language): --good appears
            // ONLY as the decorative check; the meaning is the --choc text.
            <span
              data-testid="room-row-certified"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontFamily: 'var(--font-display)',
                fontWeight: 800,
                fontSize: 12,
                color: 'var(--choc)',
                whiteSpace: 'nowrap',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: 'var(--good)',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: 12,
                }}
              >
                ✓
              </span>
              Certified
            </span>
          )}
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
            Finished
          </span>
          <span
            data-testid="room-row-score"
            style={{
              marginLeft: 'auto',
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 22, /* large text (≥18.66px bold) → the 3:1 accent floor (§9) */
              color: 'var(--accent-dark)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {row.finalScore ?? '–'}
          </span>
          {row.durationSeconds !== null && (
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
          )}
        </>
      )}
    </div>
  );
}

/**
 * RoomBoard — the class board for one room. room === null renders the honest
 * "no room on this link" panel; the offline state keeps the result-code form
 * reachable (it IS the fallback path).
 */
export function RoomBoard({
  room,
  pollMs,
  enabled,
  onBack,
}: {
  room: string | null;
  pollMs?: number;
  enabled?: boolean;
  onBack?: () => void;
}) {
  const activity = useRoomActivity(room, { pollMs, enabled });
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  if (room === null) {
    return (
      <div style={STAGE_STYLE}>
        <h1
          style={{
            margin: 0,
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 20,
            color: 'var(--choc)',
          }}
        >
          <PixelIcon name="chefhat" size={20} /> Class board
        </h1>
        <Panel>
          <p style={{ margin: '0 0 12px', color: 'var(--cocoa)', fontSize: 14 }}>
            This link has no classroom room on it. Add{' '}
            <strong style={{ color: 'var(--choc)' }}>?room=name</strong> to the
            address (the teacher’s room link already has one).
          </p>
          {onBack && (
            <ChunkyButton ghost testId="room-back" onClick={onBack}>
              Back
            </ChunkyButton>
          )}
        </Panel>
      </div>
    );
  }

  const addCode = () => {
    const error = activity.addResultCode(name, code);
    if (error) {
      setMsg({ text: error, bad: true });
      return;
    }
    setMsg({ text: 'Added to the board.', bad: false });
    setCode('');
  };

  const statusLine =
    activity.status === 'ready' && !activity.stale
      ? `Room “${room}” is live — new results appear about every 10 seconds.`
      : activity.stale
        ? `Room “${room}” is out of reach right now — showing the last results.`
        : `Room “${room}” — loading…`;

  return (
    <div data-testid="room-board" style={STAGE_STYLE}>
      <h1
        style={{
          margin: 0,
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 20,
          color: 'var(--choc)',
        }}
      >
        <PixelIcon name="chefhat" size={20} /> Class board
      </h1>
      <p
        role="status"
        data-testid="room-status"
        style={{ margin: 0, color: 'var(--cocoa)', fontSize: 13 }}
      >
        {statusLine}
      </p>

      {activity.status === 'loading' && (
        <div
          data-testid="room-loading"
          role="status"
          aria-label="Loading the class board"
          style={{ width: '100%', display: 'grid', gap: 10 }}
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              aria-hidden
              style={{
                height: 58,
                background: 'var(--panel-soft)',
                borderRadius: 'var(--radius)',
                animation: 'room-skeleton 300ms ease both',
                animationDelay: `${i * 60}ms`,
              }}
            />
          ))}
        </div>
      )}

      {(activity.status === 'offline' || activity.status === 'error') && (
        <div style={{ width: '100%' }}>
          <Panel>
            <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
              {activity.status === 'offline'
                ? 'The class board is out of reach right now (offline?)'
                : 'The class board hiccuped — try again.'}
            </p>
            <div style={{ marginTop: 12 }}>
              <ChunkyButton testId="room-retry" onClick={activity.retry}>
                Try again
              </ChunkyButton>
            </div>
          </Panel>
        </div>
      )}

      {activity.status === 'ready' && activity.rows.length === 0 && (
          <Panel>
            <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
              {activity.cleared
                ? 'Cleared. New results will appear here as they come in.'
                : 'No one is baking in this room yet. Bakers appear as soon as they start — or type a result code below.'}
            </p>
          </Panel>
        )}

      {activity.rows.length > 0 && (
        <div
          role="list"
          data-testid="room-rows"
          style={{ width: '100%', display: 'grid', gap: 10 }}
        >
          {activity.rows.map((row, i) => (
            <ActivityRow key={`${row.playerCode}:${row.createdAt}`} row={row} index={i} />
          ))}
        </div>
      )}

      {/* The result-code fallback (greenhouse "Add a result code"): works
          offline — the code carries the result, decoding is local. */}
      <Panel title="Add a result code">
        <p style={{ margin: '0 0 10px', color: 'var(--cocoa)', fontSize: 13 }}>
          If a baker’s device couldn’t reach this board, their finish screen
          shows a result code that holds the whole result — type it here.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addCode();
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}
        >
          <input
            data-testid="room-manual-name"
            className="room-manual-focus"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name (optional)"
            aria-label="Baker’s name, optional"
            maxLength={20}
            style={INPUT_STYLE}
          />
          <input
            data-testid="room-manual-code"
            className="room-manual-focus"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="BAKE-XXXXX-XXXXX"
            aria-label="Result code"
            style={INPUT_STYLE}
          />
          {/* Default type=submit inside the form — a single add per submit. */}
          <ChunkyButton testId="room-add-code">Add</ChunkyButton>
        </form>
        {msg && (
          <p
            role={msg.bad ? 'alert' : 'status'}
            data-testid={msg.bad ? 'room-add-error' : 'room-add-ok'}
            style={{
              margin: '10px 0 0',
              color: msg.bad ? 'var(--bad)' : 'var(--cocoa)',
              /* --bad as text only at the large-text tier (§9): 19px/800 */
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: msg.bad ? 19 : 14,
            }}
          >
            {msg.text}
          </p>
        )}
      </Panel>

      {/* Clear this screen — LOCAL ONLY (greenhouse sdl-cleared-at): hides
          rows on this one screen; nothing is deleted, newer events still
          appear. */}
      {activity.rows.length > 0 && !confirmClear && (
        <ChunkyButton ghost testId="room-clear" onClick={() => setConfirmClear(true)}>
          Clear this screen…
        </ChunkyButton>
      )}
      {confirmClear && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <ChunkyButton
            ghost
            testId="room-clear-confirm"
            onClick={() => {
              activity.clearScreen();
              setConfirmClear(false);
              setMsg(null);
            }}
          >
            Yes, hide every row
          </ChunkyButton>
          <ChunkyButton ghost testId="room-clear-cancel" onClick={() => setConfirmClear(false)}>
            Keep them
          </ChunkyButton>
        </div>
      )}
      {activity.rows.length > 0 && (
        <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 12 }}>
          Clearing only hides rows on this screen — nothing is deleted.
        </p>
      )}

      {onBack && (
        <ChunkyButton ghost testId="room-back" onClick={onBack}>
          Back
        </ChunkyButton>
      )}

      <style>{`
        /* Board motion (STYLE.md §6): rows pop in top-down (25ms stagger),
           opacity/transform only — prefers-reduced-motion renders them plain.
           !important is required to override the inline animation styles. */
        @keyframes room-row-in {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: none; }
        }
        @keyframes room-skeleton {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-testid="room-rows"] [role="listitem"],
          [data-testid="room-loading"] > div {
            animation: none !important;
          }
        }
        /* Keyboard focus ring on the manual-entry inputs (M06/M07 pattern). */
        .room-manual-focus:focus-visible {
          outline: 3px solid var(--accent-dark);
          outline-offset: 2px;
        }
        .room-manual-focus:focus:not(:focus-visible) { outline: none; }
      `}</style>
    </div>
  );
}
