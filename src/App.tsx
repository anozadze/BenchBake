import { useState, useReducer, useEffect, useRef } from 'react';
import {
  GameContext,
  gameReducer,
  createInitialState,
  isRoundOver,
  canRunAnyOven,
  canServeToJury,
  currentRound,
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
import { InsightScreen } from './scenes/InsightScreen';
import { FranchiseHandover } from './scenes/FranchiseHandover';
import { FranchiseCardEditor } from './scenes/FranchiseCardEditor';
import { FranchiseBaking } from './scenes/FranchiseBaking';
import { FranchiseComparison } from './scenes/FranchiseComparison';
import { MAX_CARD_ITERATIONS } from './game/franchise';

/** Scenes receive navigation only; game data comes from useGame(). */
interface SceneProps {
  onNavigate: (scene: string) => void;
}

/** Kitchen scenes the player tabs between DURING a round. */
const SCENES: Record<string, (props: SceneProps) => React.JSX.Element> = {
  Bakery,
  'Test Oven': TestOven,
  'Service Oven': ServiceOven,
  'Competition Kitchen': CompetitionKitchen,
  'Tasting Map': TastingMapScene,
};

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Phase 2 shell: the franchise stages, same chrome (TopBar), no scene tabs. */
function FranchiseShell() {
  const { state, dispatch } = useGame();
  const franchise = state.franchise;
  if (!franchise) return null;

  // The kitchens' parallel bake countdowns tick globally (same pattern as
  // the Phase 1 kitchen clock): one tick per second while anything bakes.
  const baking =
    franchise.stage === 'baking' &&
    Object.values(franchise.runs).some((run) => run && !run.tray);
  useEffect(() => {
    if (!baking) return;
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(id);
  }, [baking, dispatch]);

  const Scene =
    franchise.stage === 'handover'
      ? FranchiseHandover
      : franchise.stage === 'cardEditor'
        ? FranchiseCardEditor
        : franchise.stage === 'baking'
          ? FranchiseBaking
          : FranchiseComparison;

  return (
    <>
      <TopBar
        context={`The Franchise · cards ${franchise.iteration}/${MAX_CARD_ITERATIONS}`}
        timerLabel={mmss(franchise.timeSpentSeconds)}
      />
      <main
        key={`${franchise.stage}-${franchise.iteration}`}
        style={{ flex: 1, animation: 'scene-in 200ms ease' }}
      >
        <Scene />
      </main>
      <style>{`@keyframes scene-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }`}</style>
    </>
  );
}

/** Everything under the Provider — routes the campaign's stages. */
function GameShell() {
  const { state, dispatch } = useGame();
  const [active, setActive] = useState<keyof typeof SCENES>('Bakery');
  const Scene = SCENES[active];
  const stage = state.campaign.stage;
  const round = currentRound(state);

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
  // Round end is automatic: once the clock is spent (or nothing is affordable
  // any more) and every paid run has landed, the jury takes over — or a
  // failure state fires its insight screen. The shell only dispatches.
  useEffect(() => {
    if (stage === 'kitchen' && !baking && (roundOver || outOfOptions)) {
      dispatch({ type: 'endRound' });
    }
  }, [stage, baking, roundOver, outOfOptions, dispatch]);

  // A new round opens on the Bakery: the jury's notes panel (the round-end →
  // next-round feedback loop) lives there, so the next mix starts informed
  // (playtest-reviewer M05 finding 4).
  const seenRound = useRef<number>(state.campaign.roundIndex);
  useEffect(() => {
    if (state.campaign.roundIndex !== seenRound.current) {
      seenRound.current = state.campaign.roundIndex;
      setActive('Bakery');
    }
  }, [state.campaign.roundIndex]);

  // Non-kitchen stages are full screens of their own: jury tasting, the
  // failure insight, and the campaign conclusion. Same chrome, no tabs.
  if (stage === 'insight') {
    return (
      <>
        <TopBar context={round.label} timerLabel={mmss(state.clock.secondsLeft)} />
        <InsightScreen />
      </>
    );
  }
  if (stage === 'jury' || stage === 'campaignEnd') {
    return (
      <>
        <TopBar context={round.label} timerLabel={mmss(state.clock.secondsLeft)} />
        <Jury />
      </>
    );
  }

  return (
    <>
      <TopBar context={round.label} timerLabel={mmss(state.clock.secondsLeft)} />
      <SceneTabs
        scenes={Object.keys(SCENES)}
        active={active}
        onSelect={(s) => setActive(s as keyof typeof SCENES)}
      />

      {/* Round event line: the round's story + stress badge, and — once the
          player is ready to stop — serving the tray to the jury early. */}
      <div
        role="status"
        style={{
          margin: '12px 16px 0',
          padding: '10px 16px',
          background: 'var(--panel)',
          borderRadius: 'var(--radius)',
          boxShadow: 'var(--shadow-panel)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <strong style={{ fontFamily: 'var(--font-display)', fontSize: 15 }}>
          {round.stressWord === 'Calm' ? '🌤️' : '🧑‍🍳'} {round.event}
        </strong>
        <span
          style={{
            background: 'var(--panel-soft)',
            color: 'var(--choc)', /* accent-dark is 3.9:1 on panel-soft — below the 4.5:1 small-text floor (§9) */
            borderRadius: 999,
            padding: '2px 12px',
            fontSize: 12,
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          {round.stressWord}
        </span>
        <span style={{ flex: 1 }} />
        {canServeToJury(state) && (
          <ChunkyButton ghost onClick={() => dispatch({ type: 'endRound' })}>
            Serve to the jury →
          </ChunkyButton>
        )}
      </div>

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
      {state.phase === 'franchise' ? <FranchiseShell /> : <GameShell />}
    </GameContext.Provider>
  );
}
