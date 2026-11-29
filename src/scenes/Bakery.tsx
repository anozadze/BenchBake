import { ScenePlaceholder } from '../components/ScenePlaceholder';
import { ChunkyButton } from '../components/ChunkyButton';

export function Bakery() {
  return (
    <ScenePlaceholder
      title="Bakery"
      note="Batter tuning lives here: sliders for chocolate, flour, binder and spreading evenness — built in M03."
    >
      <div style={{ marginTop: 12 }}>
        <ChunkyButton ghost>Slider demo (disabled)</ChunkyButton>
      </div>
    </ScenePlaceholder>
  );
}
