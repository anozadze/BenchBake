import { useState, useReducer, useEffect } from 'react';
import { GameContext, gameReducer, initialState, useGame } from './game/store';
import { TopBar } from './components/TopBar';
import { SceneTabs } from './components/SceneTabs';
import { Bakery } from './scenes/Bakery';
import { TestOven } from './scenes/TestOven';
import { ServiceOven } from './scenes/ServiceOven';
import { CompetitionKitchen } from './scenes/CompetitionKitchen';
import { TastingMapScene } from './scenes/TastingMap';
import { Jury } from './scenes/Jury';

/** Scenes receive navigation only; game data comes from useGame(). */
interface SceneProps {
  onNavigate: (scene: string) => void;
}

const SCENES: Record<string, (props: SceneProps) => React.JSX.Element> = {
  Bakery,
  'Test Oven': TestOven,
  'Service Oven': ServiceOven,
  'Competition Kitchen': CompetitionKitchen,
  'Tasting Map': TastingMapScene,
  Jury,
};

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Everything under the Provider — reads the live clock for the TopBar. */
function GameShell() {
  const { state, dispatch } = useGame();
  const [active, setActive] = useState<keyof typeof SCENES>('Bakery');
  const Scene = SCENES[active];

  // The kitchen clock ticks globally (M03 scope item 5): the countdown keeps
  // running wherever the player navigates during a run. One tick per second,
  // only while the clock runs; cleaned up on stop/unmount.
  const running = state.clock.running;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(id);
  }, [running, dispatch]);

  return (
    <>
      <TopBar
        context="Practice bench · Test Oven unlocked"
        timerLabel={state.clock.running ? mmss(state.clock.secondsLeft) : '--:--'}
      />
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
        <Scene onNavigate={(scene) => setActive(scene as keyof typeof SCENES)} />
      </main>
      <style>{`@keyframes scene-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }`}</style>
    </>
  );
}

/** The Provider element lives here: useReducer must be called in a component. */
export function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState);
  return (
    <GameContext.Provider value={{ state, dispatch }}>
      <GameShell />
    </GameContext.Provider>
  );
}
