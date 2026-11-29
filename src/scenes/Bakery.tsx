import { useGame, OVEN_RUN_SECONDS, latestRecord } from '../game/store';
import { Slider } from '../components/Slider';
import { QuantityIcons } from '../components/QuantityIcons';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { BakeryIllustration } from '../components/BakeryIllustration';
import { TastingMap } from '../components/TastingMap';
import { CommentCard } from '../components/CommentCard';

/** Playful lean readout, derived render-only from chocolate vs flour. */
function leanReadout(chocolate: number, flour: number): string {
  const lean = chocolate - flour;
  if (lean > 8) return 'Fudgy-leaning';
  if (lean < -8) return 'Cakey-leaning';
  return 'Balanced';
}

const KNOBS: Array<{
  key: 'chocolate' | 'flour' | 'binder';
  label: string;
  hint: string;
  icon: string;
  qtyIcon: string;
}> = [
  {
    key: 'chocolate',
    label: 'Chocolate',
    hint: 'Richness — the star of the mix',
    icon: '🍫',
    qtyIcon: '🍫',
  },
  {
    key: 'flour',
    label: 'Flour',
    hint: 'Structure — keeps it together',
    icon: '🌾',
    qtyIcon: '🌾',
  },
  {
    key: 'binder',
    label: 'Butter & eggs',
    hint: 'Moisture & binding — wets, holds everything together',
    icon: '🥚',
    qtyIcon: '🥚',
  },
];

/**
 * Notes from the last round — the M05 feedback loop (map informs the next
 * batter). Only shown mid-kitchen; the previous round's OFFICIAL tray through
 * the shared TastingMap (identical rendering rules, just smaller), the verdict
 * headline and up to 3 comment texts. Read-only: no dispatch here.
 */
function LastRoundNotes() {
  const { state } = useGame();
  const record = latestRecord(state);
  if (!record || state.campaign.stage !== 'kitchen') return null;

  // Defensive: a round can end with nothing baked — say so instead of
  // asking the shared map to render a missing tray.
  const comments = record.verdict.comments.slice(0, 3);

  return (
    <Panel title="Notes from the last round">
      <p style={{ margin: '0 0 10px', color: 'var(--cocoa)', fontSize: 13 }}>
        The jury tasted your {record.roundLabel} tray:
      </p>
      {record.tray?.cells ? (
        <div style={{ maxWidth: 280, marginBottom: 12 }}>
          <TastingMap tray={record.tray} />
        </div>
      ) : (
        <p style={{ margin: '0 0 12px', color: 'var(--cocoa)', fontSize: 14 }}>
          No tray made it to the table — the jury tasted warm air.
        </p>
      )}
      <p
        style={{
          margin: '0 0 10px',
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: 15,
          color: 'var(--choc)',
        }}
      >
        {record.verdict.headline}
      </p>
      {comments.length > 0 && (
        <div style={{ display: 'grid', gap: 8 }}>
          {comments.map(({ text, count }) => (
            <CommentCard key={text} title={count > 1 ? `×${count} pieces` : undefined}>
              {text}
            </CommentCard>
          ))}
        </div>
      )}
    </Panel>
  );
}

/**
 * Bakery — batter tuning scene. The "How a round flows" primer sits at the
 * TOP (owner feedback: it was at the end and got overlooked), followed by the
 * three ingredient sliders (with physical quantity icons) and a SEPARATE
 * preparation panel for spreading evenness (owner: "not a true ingredient").
 * M05: a 'Notes from the last round' panel below the recipe card carries the
 * previous round's jury feedback into the next batter.
 */
export function Bakery({ onNavigate }: { onNavigate: (scene: string) => void }) {
  const { state, dispatch } = useGame();
  const { batter } = state;

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 16px 32px' }}>
      <h1 style={{ margin: '0 0 4px', fontSize: 20 }}>🥣 Bakery</h1>
      <p style={{ margin: '0 0 12px', color: 'var(--cocoa)', fontSize: 13 }}>
        Mix your brownie batter. Small nudges matter — the ovens are honest.
      </p>

      {/* Owner feedback: the flow and the three ovens were not obvious —
          spell the round loop and each oven's purpose out, with costs. */}
      <Panel title="How a round flows">
        <p
          style={{
            margin: '0 0 10px',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 15,
            color: 'var(--choc)',
          }}
        >
          🥣 Mix → 🔥 Bake → 🗺️ Taste → tweak and repeat
        </p>
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: 'none',
            display: 'grid',
            gap: 6,
            color: 'var(--cocoa)',
            fontSize: 14,
          }}
        >
          <li>
            🥮 <strong>Test Oven</strong> — {OVEN_RUN_SECONDS.test}s · one perfect piece that
            tells you everything about your mix. Cheap learning.
          </li>
          <li>
            🍞 <strong>Service Oven</strong> — {OVEN_RUN_SECONDS.service}s · a real tray you can
            peek at through the window. The workhorse.
          </li>
          <li>
            🏆 <strong>Competition Kitchen</strong> — {OVEN_RUN_SECONDS.competition}s · the
            official tray the jury counts — and it never lets you peek.
          </li>
        </ul>
        <p style={{ margin: '10px 0 0', color: 'var(--cocoa)', fontSize: 13 }}>
          All three run at once — each bake costs its seconds from the shared
          round timer, so spend them where you learn the most.
        </p>
      </Panel>

      <div style={{ height: 16 }} />

      <BakeryIllustration />

      <div style={{ height: 16 }} />

      <Panel title="Today's mix">
        <div style={{ display: 'grid', gap: 10 }}>
          {KNOBS.map((knob) => (
            <Slider
              key={knob.key}
              icon={knob.icon}
              label={knob.label}
              hint={knob.hint}
              value={batter[knob.key]}
              onChange={(value) =>
                dispatch({ type: 'setBatter', key: knob.key, value })
              }
              footer={<QuantityIcons icon={knob.qtyIcon} value={batter[knob.key]} />}
            />
          ))}
        </div>
      </Panel>

      <div style={{ height: 16 }} />

      {/* Owner: spreading evenness is a technique, not an ingredient — its own
          panel, visually separate from the ingredients. */}
      <Panel title="Preparation">
        <Slider
          icon="🥄"
          label="Spreading evenness"
          hint="Not an ingredient — how evenly you spread the batter in the tray"
          value={batter.evenness}
          onChange={(value) => dispatch({ type: 'setBatter', key: 'evenness', value })}
        />
      </Panel>

      <div style={{ height: 16 }} />

      <Panel title="Recipe card">
        <p
          style={{
            margin: '0 0 10px',
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 19, /* large text (≥18.66px bold) → 3:1 accent floor applies (§9) */
            color: 'var(--accent-dark)',
          }}
        >
          {leanReadout(batter.chocolate, batter.flour)}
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
          <li>🍫 {Math.round(batter.chocolate)} parts chocolate</li>
          <li>🌾 {Math.round(batter.flour)} parts flour</li>
          <li>🥚 {Math.round(batter.binder)} parts butter &amp; eggs</li>
          <li>🥄 spreading evenness {Math.round(batter.evenness)}/100</li>
        </ul>
      </Panel>

      <div style={{ height: 16 }} />

      <LastRoundNotes />

      <div style={{ height: 20 }} />

      <ChunkyButton onClick={() => onNavigate('Test Oven')}>
        Go to the Test Oven →
      </ChunkyButton>
    </div>
  );
}
