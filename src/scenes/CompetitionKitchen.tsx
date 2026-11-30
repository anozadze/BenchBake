import { useGame, isRoundOver, canStartRun, OVEN_RUN_SECONDS } from '../game/store';
import { ChunkyButton } from '../components/ChunkyButton';
import { OvenIllustration, phaseFromCountdown } from '../components/OvenIllustration';
import { TastingMap } from '../components/TastingMap';
import { Slider } from '../components/Slider';
import { PixelIcon } from '../components/pixel';
import type { OvenSettings } from '../game/simulation';

import { playCue } from '../game/audio';

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Same three dials as the Service Oven — but here they are set BLIND. */
const COMPETITION_SLIDERS: Array<{
  key: keyof OvenSettings;
  label: string;
  hint: string;
  icon: string;
}> = [
  {
    key: 'heat',
    label: 'Heat',
    hint: 'More heat bakes faster — and burns faster.',
    icon: '🔥',
  },
  {
    key: 'humidity',
    label: 'Humidity',
    hint: 'Moist air slows the bake — sogginess creeps in.',
    icon: '💧',
  },
  {
    key: 'fan',
    label: 'Fan',
    hint: 'The fan pushes hot air around — it evens things out.',
    icon: '🌀',
  },
];

/**
 * CompetitionKitchen — the sanctioned DARK scene (STYLE.md §3: --oven-dark /
 * --oven-warm with --oven-text). No gauges, no window, no peek, no diagnosis
 * (DESIGN.md hiding rule): the three dials are INPUTS set blind BEFORE the
 * bake — you set them, you wait, and the tray is only revealed when it is
 * done (commentRevealed is all false; the hiding lives in the data).
 * Countdown ticks from App's GameShell — this scene never sets up intervals.
 */
export function CompetitionKitchen({ onNavigate }: { onNavigate: (scene: string) => void }) {
  const { state, dispatch } = useGame();
  const tray = state.trays.competition ?? null;
  const running = state.runs.competition !== undefined;
  const done = !running && tray !== null;

  const roundOver = isRoundOver(state);
  const canRun = canStartRun(state, 'competition');

  // Disabled reason, most specific first (busy → round over → budget).
  let disabledReason: string | null = null;
  if (running) {
    disabledReason = 'The big oven is already working.';
  } else if (roundOver) {
    disabledReason = "Time's up — the kitchen is closed for this round.";
  } else if (!canRun) {
    disabledReason = `Not enough time left for the Competition Kitchen — it needs ${mmss(OVEN_RUN_SECONDS.competition)}.`;
  }

  const d = tray?.diagnostics ?? null;

  return (
    <div
      className="comp-dark"
      style={{
        background: 'var(--oven-dark)',
        color: 'var(--oven-text)',
        minHeight: '100%',
        padding: '16px 16px 32px',
      }}
    >
      <div style={{ maxWidth: 680, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 4px', fontSize: 20, color: 'var(--oven-text)' }}>
          <PixelIcon name="trophy" size={20} /> Competition Kitchen
        </h1>
        <p style={{ margin: '0 0 16px', color: 'var(--oven-text)', fontSize: 13 }}>
          The jury counts only what comes out of this oven. Set heat,
          humidity and fan — blind — then wait. No gauges, no window: you see
          the tray when it is done. It costs the most time, so commit.
        </p>

        {/* Dark stage — the countdown as plain text only, no diagnosis */}
        <div
          style={{
            /* M12: warm ember glow behind the dark stage (illustration tokens;
               text stays on --oven-warm, contrast unchanged) */
            background:
              'radial-gradient(circle at 50% 0%, rgba(224, 112, 0, 0.28), rgba(224, 112, 0, 0) 60%), var(--oven-warm)',
            borderRadius: 'var(--radius)',
            border: '1.5px solid rgba(255, 233, 210, 0.18)',
            padding: '24px 16px',
            minHeight: 140,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            textAlign: 'center',
          }}
        >
          <OvenIllustration
            oven="competition"
            phase={phaseFromCountdown(running, done, state.runs.competition, OVEN_RUN_SECONDS.competition)}
          />
          {running ? (
            <span
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: 18,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              The big oven is working… {mmss(state.runs.competition ?? 0)}
            </span>
          ) : done ? (
            <span style={{ fontSize: 14 }}>
              The big oven is done. Your official tray is below.
            </span>
          ) : (
            <span style={{ fontSize: 14 }}>
              The big oven sits dark and quiet.
            </span>
          )}
        </div>

        <div style={{ height: 16 }} />

        {/* Blind dials (dark card, same pattern as the Tray report): INPUTS
            set before the bake — no readouts, no window, no post-hoc notes.
            data-tour="competition-dials": the guided tour's spotlight
            target (M14). */}
        <div
          data-tour="competition-dials"
          style={{
            background: 'var(--oven-warm)',
            borderRadius: 'var(--radius)',
            border: '1.5px solid rgba(255, 233, 210, 0.18)',
            padding: '16px 18px',
          }}
        >
          <h2 style={{ margin: '0 0 2px', fontSize: 17, color: 'var(--oven-text)' }}>
            Set it blind
          </h2>
          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--oven-text)' }}>
            These are choices, not gauges: pick them before the bake and see
            nothing until the tray is out.
          </p>
          <div style={{ display: 'grid', gap: 10 }}>
            {COMPETITION_SLIDERS.map(({ key, label, hint, icon }) => (
              <Slider
                key={key}
                icon={icon}
                label={label}
                hint={hint}
                value={state.ovenSettings.competition[key]}
                onChange={(value) =>
                  dispatch({ type: 'setOvenSetting', oven: 'competition', key, value })
                }
              />
            ))}
          </div>
        </div>

        <div style={{ height: 16 }} />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <ChunkyButton
            onClick={() => {
              playCue('oven-start'); // M11: the big oven door closes
              dispatch({ type: 'startRun', oven: 'competition' });
            }}
            disabled={disabledReason !== null}
          >
            Bake the official tray
          </ChunkyButton>
          <span style={{ fontSize: 13, color: 'var(--oven-text)' }}>
            Costs {mmss(OVEN_RUN_SECONDS.competition)} of your kitchen time
          </span>
        </div>
        {disabledReason && (
          <p role="status" style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--oven-text)' }}>
            {disabledReason}
          </p>
        )}

        {done && tray && d && (
          <>
            <div style={{ height: 24 }} />
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 10,
                margin: '0 0 8px',
              }}
            >
              <h2 style={{ margin: 0, fontSize: 17, color: 'var(--oven-text)' }}>
                Official tray
              </h2>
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
            </div>

            {/* Scores only: commentRevealed is all false on this tray, so no
                comments appear — that hiding rule lives in the data. */}
            <TastingMap key={tray.seed} tray={tray} />

            <div
              style={{
                background: 'var(--oven-warm)',
                borderRadius: 'var(--radius)',
                border: '1.5px solid rgba(255, 233, 210, 0.18)',
                padding: '16px 18px',
                marginTop: 16,
              }}
            >
              <h2 style={{ margin: '0 0 8px', fontSize: 17, color: 'var(--oven-text)' }}>
                Tray report
              </h2>
              <ul
                style={{
                  margin: 0,
                  padding: 0,
                  listStyle: 'none',
                  display: 'grid',
                  gap: 4,
                  fontSize: 14,
                  color: 'var(--oven-text)',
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
                    {d.scoreSpread === null ? '—' : Math.round(d.scoreSpread * 10) / 10}
                  </strong>
                </li>
                <li>🧁 Pieces baked: {d.bakedCells}</li>
              </ul>
              <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--oven-text)' }}>
                No notes this time — the big oven keeps its secrets. The jury
                will tell you what it thinks.
              </p>
            </div>
          </>
        )}

        <div style={{ height: 20 }} />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <ChunkyButton
            ghost
            onClick={() => {
              playCue('oven-door'); // M11: door opens to retrieve the tray
              onNavigate('Tasting Map');
            }}
          >
            Open the Tasting Map →
          </ChunkyButton>
          <ChunkyButton ghost onClick={() => onNavigate('Bakery')}>
            ← Tune the batter in the Bakery
          </ChunkyButton>
        </div>
      </div>

      {/* Dark-context slider overrides, scoped to this scene (the shared
          Slider was designed on cream): --choc/--cocoa/--accent-dark inks
          fail contrast on --oven-warm, so label/value/hint read --oven-text
          and the keyboard-focus outline follows. Track + accent thumb are
          untouched (light track is visible on dark; accent is a fill). */}
      <style>{`
        .comp-dark .slider__label { color: var(--oven-text); }
        .comp-dark .slider__value { color: var(--oven-text); }
        .comp-dark .slider__hint { color: var(--oven-text); }
        .comp-dark .slider__input:focus-visible { outline-color: var(--oven-text); }
      `}</style>
    </div>
  );
}
