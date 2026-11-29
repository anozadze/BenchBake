import { useState, useReducer, useEffect, useRef } from 'react';
import {
  GameContext,
  gameReducer,
  initialState,
  isRoundOver,
  canRunAnyOven,
  useGame,
} from './game/store';
import { TopBar } from './components/TopBar';
import { SceneTabs } from './components/SceneTabs';
import { ChunkyButton } from './components/ChunkyButton';
import { HintBar } from './components/HintBar';
import { Bakery } from './scenes/Bakery';
import { TestOven } from './scenes/TestOven';
import { ServiceOven } from './scenes/ServiceOven';
import { CompetitionKitchen } from './scenes/CompetitionKitchen';
import { TastingMapScene } from './scenes/TastingMap';
import { Jury } from './scenes/Jury';
import type { OvenKind } from './game/simulation';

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

/** Per-scene symbol (owner feedback: recognizable icons for every procedure). */
const SCENE_ICONS: Record<string, string> = {
  Bakery: '🥣',
  'Test Oven': '🥮',
  'Service Oven': '🍞',
  'Competition Kitchen': '🏆',
  'Tasting Map': '🗺️',
  Jury: '⚖️',
};

const OVEN_LABELS: Record<OvenKind, string> = {
  test: 'Test Oven',
  service: 'Service Oven',
  competition: 'Competition Kitchen',
};

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** The little popup when a tray lands (the owner's "juice" slice). */
interface TrayToast {
  oven: OvenKind;
  meanScore: number | null;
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

  // Toast when a tray lands (owner feedback: no clear moment of "my bake is
  // done"). Watches tray seeds: each newly landed tray pops one toast.
  const [toast, setToast] = useState<TrayToast | null>(null);
  const seenSeeds = useRef<Set<number>>(new Set());
  useEffect(() => {
    // A fresh round empties the trays — forget the old seeds so re-baking the
    // same batter still gets its moment.
    if (Object.keys(state.trays).length === 0) {
      seenSeeds.current.clear();
      return;
    }
    for (const oven of ['test', 'service', 'competition'] as OvenKind[]) {
      const tray = state.trays[oven];
      if (tray && !seenSeeds.current.has(tray.seed)) {
        seenSeeds.current.add(tray.seed);
        setToast({ oven, meanScore: tray.diagnostics.meanScore });
        break; // one toast at a time; the next tray re-triggers this effect
      }
    }
  }, [state.trays]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(id);
  }, [toast]);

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
        icons={SCENE_ICONS}
      />
      {!showTimeUp && (
        <HintBar
          active={active}
          onNavigate={(scene) => setActive(scene as keyof typeof SCENES)}
        />
      )}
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
      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            right: 16,
            bottom: 16,
            zIndex: 20,
            maxWidth: 320,
            padding: '12px 14px',
            background: 'var(--panel)',
            borderRadius: 'var(--radius)',
            border: '2px solid var(--choc)',
            boxShadow: 'var(--shadow-panel)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            animation: 'scene-in 200ms ease',
          }}
        >
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: 15 }}>
            🧁 Fresh tray out of the {OVEN_LABELS[toast.oven]}!
          </strong>
          <span style={{ color: 'var(--cocoa)', fontSize: 13 }}>
            Average score:{' '}
            <strong style={{ color: 'var(--choc)' }}>
              {toast.meanScore === null ? '—' : Math.round(toast.meanScore)}
            </strong>{' '}
            — cut it up and see where it went right.
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <ChunkyButton
              onClick={() => {
                setToast(null);
                setActive('Tasting Map');
              }}
            >
              Open the Tasting Map →
            </ChunkyButton>
            <ChunkyButton ghost onClick={() => setToast(null)}>
              Later
            </ChunkyButton>
          </div>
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
  const [state, dispatch] = useReducer(gameReducer, initialState);
  return (
    <GameContext.Provider value={{ state, dispatch }}>
      <GameShell />
    </GameContext.Provider>
  );
}
