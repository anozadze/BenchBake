import { useState, useReducer, useEffect } from 'react';
import {
  GameContext,
  gameReducer,
  createInitialState,
  isRoundOver,
  canRunAnyOven,
  useGame,
} from './game/store';
import { TopBar } from './components/TopBar';
import { SceneTabs } from './components/SceneTabs';
import { ChunkyButton } from './components/ChunkyButton';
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

  // Run countdowns tick globally: an oven keeps baking wherever the player
  // navigates (all ovens usable in parallel within the round). One tick per
  // second while any run is in flight; cleaned up on stop/unmount.
  const baking = Object.keys(state.runs).length > 0;
  useEffect(() => {
    if (!baking) return;
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(id);
  }, [baking, dispatch]);

  const roundOver = isRoundOver(state);
  const outOfOptions = !roundOver && !canRunAnyOven(state);
  // The panel waits for in-flight runs: an oven already paid for finishes and
  // lands its tray, so the player reviews complete maps, not a missing one.
  const showTimeUp = (roundOver || outOfOptions) && !baking;

  return (
    <>
      <TopBar
        context="Kitchen session · all three ovens unlocked"
        timerLabel={mmss(state.clock.secondsLeft)}
      />
      <SceneTabs
        scenes={Object.keys(SCENES)}
        active={active}
        onSelect={(s) => setActive(s as keyof typeof SCENES)}
      />
      {showTimeUp && (
        <div
          role="status"
          style={{
            margin: '12px 16px 0',
            padding: '12px 16px',
            background: 'var(--panel)',
            borderRadius: 'var(--radius)',
            boxShadow: 'var(--shadow-panel)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: 16 }}>
            {roundOver ? "Time's up! The kitchen closes." : 'Not enough time for another run.'}
          </strong>
          <span style={{ flex: 1, minWidth: 180, color: 'var(--cocoa)', fontSize: 13 }}>
            {roundOver
              ? 'The round budget is spent. Review your tasting maps — or start a new round.'
              : 'The remaining time is smaller than the quickest oven. Review your maps, or start fresh.'}
          </span>
          <ChunkyButton onClick={() => dispatch({ type: 'newRound' })}>
            Start a new round
          </ChunkyButton>
        </div>
      )}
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
  const [state, dispatch] = useReducer(gameReducer, undefined, createInitialState);
  return (
    <GameContext.Provider value={{ state, dispatch }}>
      <GameShell />
    </GameContext.Provider>
  );
}
