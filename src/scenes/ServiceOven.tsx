import { useGame, isRoundOver, canStartRun, currentRound, OVEN_RUN_SECONDS } from '../game/store';
import { Slider } from '../components/Slider';
import { OvenWindow } from '../components/OvenWindow';
import { OvenIllustration, phaseFromCountdown } from '../components/OvenIllustration';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { TastingMap } from '../components/TastingMap';
import { CommentCard } from '../components/CommentCard';
import { PixelIcon } from '../components/pixel';
import { OVEN_KNOBS, type Tray } from '../game/simulation';

import { playCue } from '../game/audio';

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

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
 * One-line verdict for the oven window after a run. Read straight off the
 * tray diagnostics the sim already produced — no new scoring here.
 */
function traySummaryLine(meanScore: number | null): string {
  if (meanScore === null) return 'The tray came back empty.';
  if (meanScore >= 85) return 'A lovely tray — the whole window glowed.';
  if (meanScore >= 65) return 'A decent tray — a few pieces need love.';
  return 'A rough tray — read the notes and tune again.';
}

/**
 * The Service Oven's dial rows, derived from OVEN_KNOBS.service (heat + fan —
 * no humidity: since the rebalance the steam knob exists only on the big
 * Competition Kitchen). Labels/hints/icons per knob.
 */
const DIAL_COPY: Record<string, { label: string; hint: string; icon: string }> = {
  heat: {
    label: 'Heat',
    hint: 'More heat bakes faster — and burns faster.',
    icon: '🔥',
  },
  humidity: {
    label: 'Humidity',
    hint: 'Moist air slows the bake — sogginess creeps in.',
    icon: '💧',
  },
  fan: {
    label: 'Fan',
    hint: 'The fan pushes hot air around — it evens things out.',
    icon: '🌀',
  },
};

const SERVICE_SLIDERS = OVEN_KNOBS.service.map((key) => ({ key, ...DIAL_COPY[key] }));

/**
 * ServiceOven — the centerpiece oven (M04). Adjustable heat/fan dials on
 * the left (no steam knob since the humidity rebalance — that belongs to the
 * big oven), the shared OvenWindow stage in the middle (this oven HAS a peek
 * window), tray + peek comments on the right. Its tray is the 3×3 Service
 * tray. Countdown ticks from App's GameShell — this scene never sets up intervals.
 */
export function ServiceOven({ onNavigate }: { onNavigate: (scene: string) => void }) {
  const { state, dispatch } = useGame();
  const settings = state.ovenSettings.service;
  const tray = state.trays.service ?? null;
  const running = state.runs.service !== undefined;
  const done = !running && tray !== null;

  // The round's environmental rush (M05): perceptible as a badge + changed
  // copy, not just a number. Calm rounds render exactly as before.
  const round = currentRound(state);
  const rushed = round.serviceStress > 0;

  const roundOver = isRoundOver(state);
  const canRun = canStartRun(state, 'service');

  // Disabled reason, most specific first (busy → round over → budget).
  let disabledReason: string | null = null;
  if (running) {
    disabledReason = 'The Service Oven is already baking.';
  } else if (roundOver) {
    disabledReason = "Time's up — the kitchen is closed for this round.";
  } else if (!canRun) {
    disabledReason = `Not enough time left for the Service Oven — it needs ${OVEN_RUN_SECONDS.service}s.`;
  }

  const d = tray?.diagnostics ?? null;
  const comments = tray ? revealedComments(tray) : [];

  const column: React.CSSProperties = {
    flex: '1 1 280px',
    minWidth: 260,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  };

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '16px 16px 32px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, margin: '0 0 4px' }}>
        <h1 style={{ margin: 0, fontSize: 20 }}>
          <PixelIcon name="tray" size={20} /> Service Oven
        </h1>
        {rushed && (
          <span
            role="status"
            aria-label={`Service stress: ${round.stressWord}`}
            style={{
              background: 'var(--panel-soft)',
              color: 'var(--choc)', /* accent-dark is 3.9:1 on panel-soft — below the 4.5:1 small-text floor (§9) */
              borderRadius: 999,
              padding: '3px 12px',
              fontSize: 12,
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {round.stressWord}
          </span>
        )}
      </div>
      <p style={{ margin: '0 0 16px', color: 'var(--cocoa)', fontSize: 13 }}>
        {rushed
          ? 'The kitchen is packed — the oven runs hotter and patchier than you set it. Peek through the window before you commit the round.'
          : 'The kitchen\'s workhorse: a real tray, dials you control, and a window to peek through. It costs more time than the Test Oven. Bake, then read what went wrong.'}
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        {/* Left: oven controls (~300px, collapses on narrow screens) */}
        <div style={{ ...column, maxWidth: 340 }}>
          <Panel title="Oven dials">
            <div style={{ display: 'grid', gap: 10 }}>
              {SERVICE_SLIDERS.map(({ key, label, hint, icon }) => (
                <Slider
                  key={key}
                  icon={icon}
                  label={label}
                  hint={hint}
                  value={settings[key]}
                  onChange={(value) =>
                    dispatch({ type: 'setOvenSetting', oven: 'service', key, value })
                  }
                />
              ))}
            </div>
          </Panel>
          <Panel title="Your mix right now">
            <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
              🍫 {Math.round(state.batter.chocolate)} chocolate · 🌾{' '}
              {Math.round(state.batter.flour)} flour · 🥚{' '}
              {Math.round(state.batter.eggs)} eggs · 🧈{' '}
              {Math.round(state.batter.butter)} butter · 🥄 evenness{' '}
              {Math.round(state.batter.evenness)}
            </p>
          </Panel>
        </div>

        {/* Center: the oven stage (flex). data-tour="service-window": the
            guided tour's spotlight target (M14). */}
        <div style={{ ...column, flex: '2 1 320px' }}>
          <div data-tour="service-window">
            <OvenWindow>
            <OvenIllustration
              oven="service"
              phase={phaseFromCountdown(running, done, state.runs.service, OVEN_RUN_SECONDS.service)}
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
                  {mmss(state.runs.service ?? 0)}
                </span>
                <span style={{ fontSize: 14 }}>Baking a full tray…</span>
              </>
            ) : done && d ? (
              <span style={{ fontSize: 14 }}>
                {traySummaryLine(d.meanScore)}
              </span>
            ) : (
              <span style={{ fontSize: 14 }}>
                The oven is warm and waiting for a tray.
              </span>
            )}
          </OvenWindow>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <ChunkyButton
              onClick={() => {
                playCue('oven-start'); // M11: the door closes / preheat
                dispatch({ type: 'startRun', oven: 'service' });
              }}
              disabled={disabledReason !== null}
            >
              Bake a tray
            </ChunkyButton>
            <span style={{ fontSize: 13, color: 'var(--cocoa)' }}>
              Costs {OVEN_RUN_SECONDS.service}s of your kitchen time
            </span>
          </div>
          {disabledReason && (
            <p role="status" style={{ margin: 0, fontSize: 13, color: 'var(--cocoa)' }}>
              {disabledReason}
            </p>
          )}

          <ChunkyButton ghost onClick={() => onNavigate('Bakery')}>
            ← Tune the batter in the Bakery
          </ChunkyButton>
        </div>

        {/* Right: peek feedback (~320px, collapses on narrow screens) */}
        {done && tray && d && (
          <div style={{ ...column, maxWidth: 360 }}>
            <Panel title="Through the window">
              <TastingMap key={tray.seed} tray={tray} />
            </Panel>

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
                  <strong>
                    {d.meanScore === null ? '—' : Math.round(d.meanScore)}
                  </strong>
                </li>
                <li>
                  📏 Spread (how uneven):{' '}
                  <strong>
                    {d.scoreSpread === null
                      ? '—'
                      : Math.round(d.scoreSpread * 10) / 10}
                  </strong>
                </li>
                <li>🧁 Pieces baked: {d.bakedCells}</li>
              </ul>
            </Panel>

            {comments.length > 0 && (
              <Panel title="Peek notes">
                <p style={{ margin: '0 0 8px', color: 'var(--cocoa)', fontSize: 13 }}>
                  You caught these through the window — the rest stays a mystery
                  until the jury tastes it.
                </p>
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
            )}

            <ChunkyButton
              onClick={() => {
                playCue('oven-door'); // M11: door opens to retrieve the tray
                onNavigate('Tasting Map');
              }}
            >
              Open the Tasting Map →
            </ChunkyButton>
          </div>
        )}
      </div>
    </div>
  );
}
