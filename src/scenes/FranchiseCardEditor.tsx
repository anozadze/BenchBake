import { useGame, ROUND_UNIT_SECONDS } from '../game/store';
import {
  KITCHENS,
  MAX_CARD_ITERATIONS,
  exactStepCount,
  kitchenBakeUnits,
  type KitchenProfile,
} from '../game/franchise';
import { OVEN_KNOBS } from '../game/simulation';
import { Slider } from '../components/Slider';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { BestPractices } from '../components/BestPractices';
import { PixelFromEmoji } from '../components/pixel';

import { playCue } from '../game/audio';

/**
 * FreedomChoice — one "exact vs. their habit" card choice, rendered as a
 * two-button pair from the existing ChunkyButton inventory (no new
 * components): the active choice is primary-filled, the other is ghost.
 */
function FreedomChoice({
  label,
  exactLabel,
  freeLabel,
  exact,
  onChoose,
}: {
  label: string;
  exactLabel: string;
  freeLabel: string;
  exact: boolean;
  onChoose: (exact: boolean) => void;
}) {
  return (
    <div>
      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--choc)' }}>{label}</span>
      <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
        <ChunkyButton ghost={!exact} pressed={exact} onClick={() => onChoose(true)}>
          {exactLabel}
        </ChunkyButton>
        <ChunkyButton ghost={exact} pressed={!exact} onClick={() => onChoose(false)}>
          {freeLabel}
        </ChunkyButton>
      </div>
    </div>
  );
}

const CARD_KNOB_COPY: Record<string, { label: string; hint: string }> = {
  heat: { label: 'Oven heat', hint: 'Transferable: works in any oven' },
  fan: { label: 'Fan', hint: '“Fan on high” travels between kitchens' },
};

/**
 * The card's oven knobs, derived from OVEN_KNOBS.service: the franchise
 * kitchens bake mid-size service-era ovens, which have heat + fan only — no
 * steam knob since the humidity rebalance (steam is Competition-only).
 */
const CARD_KNOBS = OVEN_KNOBS.service.map((key) => ({
  key,
  ...CARD_KNOB_COPY[key],
}));

/** One kitchen's card panel: choices + (when pinned) the settings sliders. */
function KitchenCard({
  profile,
  index,
}: {
  profile: KitchenProfile;
  index: number;
}) {
  const { state, dispatch } = useGame();
  const franchise = state.franchise;
  if (!franchise) return null;
  const card = franchise.cards[profile.id];
  const bakeSeconds = Math.round(kitchenBakeUnits(card) * ROUND_UNIT_SECONDS);

  return (
    <Panel>
      <div data-kitchen={profile.id}>
        <h2 style={{ margin: '0 0 2px', fontSize: 17 }}>
          <PixelFromEmoji emoji={profile.emoji} size={20} /> {profile.name}
        </h2>
        <p style={{ margin: '0 0 12px', color: 'var(--cocoa)', fontSize: 13 }}>
          Card {index} · their bake will take about {bakeSeconds}s
          {exactStepCount(card) > 0
            ? ` — every exact step costs them time`
            : ' — all freedoms allowed'}
        </p>

        <div style={{ display: 'grid', gap: 14 }}>
          <FreedomChoice
            label="Their oven"
            exactLabel="My oven settings"
            freeLabel="Their own oven habits"
            exact={card.ovenSettings !== null}
            onChoose={(pinned) =>
              dispatch({ type: 'setCardOvenPinned', kitchen: profile.id, pinned })
            }
          />

          {card.ovenSettings !== null && (
            <div style={{ display: 'grid', gap: 10, paddingLeft: 8 }}>
              {CARD_KNOBS.map((knob) => (
                <Slider
                  key={knob.key}
                  label={knob.label}
                  hint={knob.hint}
                  value={card.ovenSettings![knob.key]}
                  onChange={(value) =>
                    dispatch({
                      type: 'setCardOvenSetting',
                      kitchen: profile.id,
                      key: knob.key,
                      value,
                    })
                  }
                />
              ))}
            </div>
          )}

          <FreedomChoice
            label="Their mixing"
            exactLabel="Follow my recipe card"
            freeLabel="Their own mixing habit"
            exact={card.mixExact}
            onChoose={(exact) =>
              dispatch({ type: 'setCardMixExact', kitchen: profile.id, exact })
            }
          />

          <FreedomChoice
            label="Their spreading"
            exactLabel="Spread like my card"
            freeLabel="Their usual spreading"
            exact={card.spreadExact}
            onChoose={(exact) =>
              dispatch({ type: 'setCardSpreadExact', kitchen: profile.id, exact })
            }
          />
        </div>
      </div>
    </Panel>
  );
}

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * FranchiseCardEditor — the instruction-card mechanic (M08 scope 3): for
 * each of the four kitchens, structured choices (which steps exact, which
 * freedoms allowed) plus transferable oven settings. The core tension is
 * visible on every card: freedoms risk divergence, exact steps cost time.
 * Read-only outside dispatch — the card model lives in src/game/franchise.ts.
 */
export function FranchiseCardEditor() {
  const { state, dispatch } = useGame();
  const franchise = state.franchise;
  if (!franchise) return null;

  return (
    <div data-testid="franchise-editor" style={{ maxWidth: 680, margin: '0 auto', padding: '16px 16px 40px' }}>
      <h1 style={{ margin: '0 0 4px', fontSize: 20 }}>
        Instruction cards — round {franchise.iteration} of {MAX_CARD_ITERATIONS}
      </h1>
      <p style={{ margin: '0 0 8px', color: 'var(--cocoa)', fontSize: 13 }}>
        Every kitchen follows YOUR card. Leave a freedom and they fall back on
        their own habits; pin a step and their bake slows down.
      </p>
      <p style={{ margin: '0 0 16px', color: 'var(--cocoa)', fontSize: 13 }}>
        Franchise time so far: <strong>{mmss(franchise.timeSpentSeconds)}</strong> — the
        season allows {MAX_CARD_ITERATIONS} rounds of cards.
      </p>

      {/* M10: rules earned in the drift episodes stay visible here for the
          rest of the season (renders nothing until a first case is heard). */}
      <BestPractices />

      <div style={{ display: 'grid', gap: 16 }}>
        {KITCHENS.map((profile, i) => (
          <KitchenCard key={profile.id} profile={profile} index={i + 1} />
        ))}
      </div>

      <div style={{ marginTop: 20, display: 'flex', justifyContent: 'center' }}>
        <ChunkyButton
          testId="franchise-send"
          onClick={() => {
            playCue('card-sent'); // M11: the paper "shff" as the cards go out
            dispatch({ type: 'sendCards' });
          }}
        >
          Send all four cards →
        </ChunkyButton>
      </div>
    </div>
  );
}
