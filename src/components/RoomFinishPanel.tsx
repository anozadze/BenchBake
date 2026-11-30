import { useSyncExternalStore } from 'react';
import { buildScoreEntry, useGame } from '../game/store';
import { encodeResultCode, formatResultCode } from '../game/resultCode';
import {
  getRoom,
  getRoomFinishStatus,
  subscribeRoomFinishStatus,
} from '../game/roomService';
import { Panel } from './Panel';

/* ============================================================================
 * RoomFinishPanel — the M15 result-code fallback on the finish flow
 * (greenhouse: the end screen always shows the team's result code; when the
 * relay could not be reached it says "Give this code to your teacher. It
 * holds your results.").
 *
 * Rendered by the campaign-end screen (Jury.tsx). Reads game state via
 * useGame() and the finish-post status via the roomService store — the panel
 * itself never calls the network (RoomPoster does the posting, App-level).
 * Hidden entirely when no room is on the link (infra around the unchanged
 * game) or when there is no continue code (crypto-less environment).
 * ========================================================================== */

export function RoomFinishPanel() {
  const { state } = useGame();
  const room = getRoom();
  const status = useSyncExternalStore(subscribeRoomFinishStatus, getRoomFinishStatus);
  const entry = buildScoreEntry(state);
  if (!room || !entry) return null;

  const code = formatResultCode(encodeResultCode(entry));
  const line =
    status === 'sent'
      ? `Posted to the class board “${room}”.`
      : status === 'trying'
        ? `Sending to the class board “${room}”…`
        : status === 'unreachable'
          ? 'The class board is out of reach — give this code to your teacher. It holds your results.'
          : `Class board “${room}” — the teacher can also type this code by hand.`;

  return (
    <Panel title={`Class board “${room}”`}>
      <p style={{ margin: '0 0 10px', color: 'var(--cocoa)', fontSize: 13 }}>
        Your result as a code — your teacher can type it on the class board if
        this device couldn’t reach it.
      </p>
      <div
        data-testid="room-result-code"
        style={{
          userSelect: 'all', /* one tap/click selects the whole code */
          wordBreak: 'break-all',
          background: 'var(--panel-soft)',
          border: '2px dashed var(--cocoa)',
          borderRadius: 10,
          padding: '10px 14px',
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 20,
          letterSpacing: 2,
          color: 'var(--choc)', /* 11.13:1 on panel-soft (§9) */
          textAlign: 'center',
        }}
      >
        {code}
      </div>
      <p
        role="status"
        data-testid="room-result-status"
        style={{ margin: '10px 0 0', color: 'var(--cocoa)', fontSize: 13 }}
      >
        {line}
      </p>
    </Panel>
  );
}
