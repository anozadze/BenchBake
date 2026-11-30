import { useGame, testRunInsights, isRoundOver, canStartRun, OVEN_RUN_SECONDS } from '../game/store';
import { OvenWindow } from '../components/OvenWindow';
import { OvenIllustration, phaseFromCountdown } from '../components/OvenIllustration';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { CommentCard } from '../components/CommentCard';
import { PixelIcon } from '../components/pixel';
import { useCountUp } from '../components/useCountUp';

import { playCue } from '../game/audio';

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * TestOven — the quick idealized run (M03). Bakes ONE ramekin piece (the
 * tray's center cell — that is correct, the Test Oven has a single slot).
 * The countdown ticks from App's GameShell (dispatch('tick') every second
 * while clock.running), so the clock runs on every scene.
 */
export function TestOven({ onNavigate }: { onNavigate: (scene: string) => void }) {
  const { state, dispatch } = useGame();
  const { batter } = state;
  const tray = state.trays.test ?? null;
  const running = state.runs.test !== undefined;
  const done = !running && tray !== null;

  // The one baked piece (Test Oven bakes only the center cell (2,2)).
  const piece = tray?.cells.find((c) => c.score !== null) ?? null;
  // Pixel juice: the big score counts up in discrete steps (reduced-motion
  // snaps straight to the value).
  const shownScore = useCountUp(piece ? Math.round(piece.score!) : 0);

  const roundOver = isRoundOver(state);
  const canRun = canStartRun(state, 'test');

  // Disabled reason, most specific first (busy → round over → budget).
  let disabledReason: string | null = null;
  if (running) {
    disabledReason = 'The little oven is already baking.';
  } else if (roundOver) {
    disabledReason = "Time's up — the kitchen is closed for this round.";
  } else if (!canRun) {
    disabledReason = `Not enough time left for the Test Oven — it needs ${OVEN_RUN_SECONDS.test}s.`;
  }

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 16px 32px' }}>
      <h1 style={{ margin: '0 0 4px', fontSize: 20 }}>
        <PixelIcon name="ovensmall" size={20} /> Test Oven
      </h1>
      <p style={{ margin: '0 0 16px', color: 'var(--cocoa)', fontSize: 13 }}>
        Bakes one small piece in seconds — and tells you everything about it.
        It costs only {OVEN_RUN_SECONDS.test}s. Learn your mix here before you
        spend big-oven time.
      </p>

      <Panel title="Your mix right now">
        <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
          <PixelIcon name="chocolate" size={14} /> {Math.round(batter.chocolate)} chocolate ·{' '}
          <PixelIcon name="wheat" size={14} /> {Math.round(batter.flour)} flour ·{' '}
          <PixelIcon name="egg" size={14} /> {Math.round(batter.eggs)} eggs ·{' '}
          <PixelIcon name="butter" size={14} /> {Math.round(batter.butter)} butter ·{' '}
          <PixelIcon name="spoon" size={14} /> evenness {Math.round(batter.evenness)}
        </p>
      </Panel>

      <div style={{ height: 16 }} />

      {/* data-tour="test-window": guided-tour spotlight target (M14). */}
      <div data-tour="test-window">
        <OvenWindow>
          <OvenIllustration
            oven="test"
            phase={phaseFromCountdown(running, done, state.runs.test, OVEN_RUN_SECONDS.test)}
          />
          {running ? (
            <>
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: 34,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {mmss(state.runs.test ?? 0)}
              </span>
              <span style={{ fontSize: 14 }}>Baking your piece…</span>
            </>
          ) : done && piece ? (
            <>
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: 34,
                }}
              >
                {shownScore}
              </span>
              <span style={{ fontSize: 14 }}>Fresh from the little oven</span>
            </>
          ) : (
            <span style={{ fontSize: 14 }}>
              The little oven is warm and ready.
            </span>
          )}
        </OvenWindow>
      </div>

      <div style={{ height: 16 }} />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <ChunkyButton
          onClick={() => {
            playCue('oven-start'); // M11: the door closes / preheat
            dispatch({ type: 'startRun', oven: 'test' });
          }}
          disabled={disabledReason !== null}
        >
          Bake!
        </ChunkyButton>
        <ChunkyButton ghost onClick={() => onNavigate('Bakery')}>
          Tune the batter again
        </ChunkyButton>
      </div>
      {disabledReason && (
        <p role="status" style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--cocoa)' }}>
          {disabledReason}
        </p>
      )}

      {done && tray && piece && (
        <>
          <div style={{ height: 20 }} />
          <Panel title="Why it turned out this way">
            {piece.comment && (
              <div style={{ marginBottom: 10 }}>
                <CommentCard title={`Score ${Math.round(piece.score!)}`}>
                  {piece.comment}
                </CommentCard>
              </div>
            )}
            <ul
              style={{
                margin: 0,
                paddingLeft: 18,
                display: 'grid',
                gap: 6,
                color: 'var(--cocoa)',
                fontSize: 14,
              }}
            >
              {testRunInsights(batter, tray).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Panel>
          <div style={{ height: 16 }} />
          <ChunkyButton
            onClick={() => {
              playCue('oven-door'); // M11: door opens to retrieve the piece
              onNavigate('Tasting Map');
            }}
          >
            See the tasting map →
          </ChunkyButton>
        </>
      )}
    </div>
  );
}
