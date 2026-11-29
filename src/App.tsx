import { useState } from 'react';
import { TopBar } from './components/TopBar';
import { SceneTabs } from './components/SceneTabs';
import { Bakery } from './scenes/Bakery';
import { TestOven } from './scenes/TestOven';
import { ServiceOven } from './scenes/ServiceOven';
import { CompetitionKitchen } from './scenes/CompetitionKitchen';
import { TastingMap } from './scenes/TastingMap';
import { Jury } from './scenes/Jury';

const SCENES: Record<string, () => React.JSX.Element> = {
  Bakery,
  'Test Oven': TestOven,
  'Service Oven': ServiceOven,
  'Competition Kitchen': CompetitionKitchen,
  'Tasting Map': TastingMap,
  Jury,
};

export function App() {
  const [active, setActive] = useState<keyof typeof SCENES>('Bakery');
  const Scene = SCENES[active];

  return (
    <>
      <TopBar context="Round 1 · Qualifier" />
      <SceneTabs
        scenes={Object.keys(SCENES)}
        active={active}
        onSelect={(s) => setActive(s as keyof typeof SCENES)}
      />
      <main
        key={active}
        style={{
          flex: 1,
          animation: 'scene-in 200ms ease',
          borderTop: '2px solid var(--panel-soft)',
        }}
      >
        <Scene />
      </main>
      <style>{`@keyframes scene-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }`}</style>
    </>
  );
}
