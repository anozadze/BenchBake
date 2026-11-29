import { useGame } from '../game/store';
import { Slider } from '../components/Slider';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';

/** Playful lean readout, derived render-only from chocolate vs flour. */
function leanReadout(chocolate: number, flour: number): string {
  const lean = chocolate - flour;
  if (lean > 8) return 'Fudgy-leaning';
  if (lean < -8) return 'Cakey-leaning';
  return 'Balanced';
}

const KNOBS: Array<{ key: 'chocolate' | 'flour' | 'binder' | 'evenness'; label: string; hint: string }> = [
  { key: 'chocolate', label: 'Chocolate', hint: 'Richness — the star of the mix' },
  { key: 'flour', label: 'Flour', hint: 'Structure — keeps it together' },
  { key: 'binder', label: 'Butter & eggs', hint: 'Moisture — binds everything' },
  { key: 'evenness', label: 'Spreading evenness', hint: 'How evenly you spread the batter' },
];

/**
 * Bakery — batter tuning scene (M03). Four sliders bound to state.batter via
 * dispatch('setBatter'); a small live recipe card; navigation to the Test Oven.
 */
export function Bakery({ onNavigate }: { onNavigate: (scene: string) => void }) {
  const { state, dispatch } = useGame();
  const { batter } = state;

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 16px 32px' }}>
      <h1 style={{ margin: '0 0 4px', fontSize: 20 }}>Bakery</h1>
      <p style={{ margin: '0 0 16px', color: 'var(--cocoa)', fontSize: 13 }}>
        Mix your brownie batter. Small nudges matter — the ovens are honest.
      </p>

      <Panel title="Today's mix">
        <div style={{ display: 'grid', gap: 10 }}>
          {KNOBS.map((knob) => (
            <Slider
              key={knob.key}
              label={knob.label}
              hint={knob.hint}
              value={batter[knob.key]}
              onChange={(value) =>
                dispatch({ type: 'setBatter', key: knob.key, value })
              }
            />
          ))}
        </div>
      </Panel>

      <div style={{ height: 16 }} />

      <Panel title="Recipe card">
        <p
          style={{
            margin: '0 0 10px',
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 18,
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

      <div style={{ height: 20 }} />

      <ChunkyButton onClick={() => onNavigate('Test Oven')}>
        Go to the Test Oven →
      </ChunkyButton>
    </div>
  );
}
