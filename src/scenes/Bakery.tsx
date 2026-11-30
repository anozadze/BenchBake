import { useGame, latestRecord } from '../game/store';
import { Slider } from '../components/Slider';
import { QuantityIcons } from '../components/QuantityIcons';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { BakeryIllustration } from '../components/BakeryIllustration';
import { TastingMap } from '../components/TastingMap';
import { CommentCard } from '../components/CommentCard';
import { PixelIcon } from '../components/pixel';

/** Playful lean readout, derived render-only from chocolate vs flour. */
function leanReadout(chocolate: number, flour: number): string {
  const lean = chocolate - flour;
  if (lean > 8) return 'Fudgy-leaning';
  if (lean < -8) return 'Cakey-leaning';
  return 'Balanced';
}

const KNOBS: Array<{
  key: 'chocolate' | 'flour' | 'eggs' | 'butter';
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
    key: 'eggs',
    label: 'Eggs',
    hint: 'The binder — glues the crumb together. Too few: the tray falls apart',
    icon: '🥚',
    qtyIcon: '🥚',
  },
  {
    key: 'butter',
    label: 'Butter',
    hint: 'Moisture & flow — wets the mix. Too much: soggy bottoms',
    icon: '🧈',
    qtyIcon: '🧈',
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
 * Bakery — batter tuning scene. The "How a round flows" primer is the
 * shell's persistent FlowCard (fold-in 2026-11-29); this scene holds the
 * FOUR ingredient sliders (M17 split: eggs and butter are separate knobs,
 * with physical quantity icons each) and a SEPARATE preparation panel for
 * spreading evenness (owner: "not a true ingredient").
 * M05: a 'Notes from the last round' panel below the recipe card carries the
 * previous round's jury feedback into the next batter.
 */
export function Bakery({ onNavigate }: { onNavigate: (scene: string) => void }) {
  const { state, dispatch } = useGame();
  const { batter } = state;

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 16px 32px' }}>
      <h1 style={{ margin: '0 0 4px', fontSize: 20 }}>
        <PixelIcon name="bowl" size={20} /> Bakery
      </h1>
      <p style={{ margin: '0 0 12px', color: 'var(--cocoa)', fontSize: 13 }}>
        Mix your brownie batter. Small nudges matter — the ovens are honest.
      </p>

      <div style={{ height: 16 }} />

      <BakeryIllustration />

      <div style={{ height: 16 }} />

      {/* data-tour targets: the guided tour (M14) spotlights these panels. */}
      <div data-tour="bakery-mix">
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
      </div>

      <div style={{ height: 16 }} />

      {/* Owner: spreading evenness is a technique, not an ingredient — its own
          panel, visually separate from the ingredients. */}
      <div data-tour="bakery-prep">
        <Panel title="Preparation">
          <Slider
            icon="🥄"
            label="Spreading evenness"
            hint="Not an ingredient — how evenly you spread the batter in the tray"
            value={batter.evenness}
            onChange={(value) => dispatch({ type: 'setBatter', key: 'evenness', value })}
          />
        </Panel>
      </div>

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
          <li><PixelIcon name="chocolate" size={14} /> {Math.round(batter.chocolate)} parts chocolate</li>
          <li><PixelIcon name="wheat" size={14} /> {Math.round(batter.flour)} parts flour</li>
          <li><PixelIcon name="egg" size={14} /> {Math.round(batter.eggs)} parts eggs</li>
          <li><PixelIcon name="butter" size={14} /> {Math.round(batter.butter)} parts butter</li>
          <li><PixelIcon name="spoon" size={14} /> spreading evenness {Math.round(batter.evenness)}/100</li>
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
