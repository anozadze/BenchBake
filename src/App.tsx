import { useState, useReducer, useEffect, useRef, useCallback } from 'react';
import {
  GameContext,
  gameReducer,
  createInitialState,
  isRoundOver,
  canRunAnyOven,
  canServeToJury,
  currentRound,
  useGame,
  coerceGameState,
  buildScoreEntry,
} from './game/store';
import { generateCode, isCloudConfigured, loadGame, normalizeCode } from './game/saveService';
import { readLocalSave, writeLocalSave, isScorePosted, markScorePosted, type LocalSave } from './game/saveFile';
import { requestCloudSave, setConflictHandler } from './game/cloudSync';
import { fetchTop, queueCampaignScore, type ScoreEntry } from './game/scoreService';
import { TopBar } from './components/TopBar';
import { SceneTabs } from './components/SceneTabs';
import { ChunkyButton } from './components/ChunkyButton';
import { HintBar } from './components/HintBar';
import { FlowCard } from './components/FlowCard';
import { TrayPopup, type PopupData } from './components/TrayPopup';
import { PixelIcon, PixelFromEmoji } from './components/pixel';
import { Bakery } from './scenes/Bakery';
import { TestOven } from './scenes/TestOven';
import { ServiceOven } from './scenes/ServiceOven';
import { CompetitionKitchen } from './scenes/CompetitionKitchen';
import { TastingMapScene } from './scenes/TastingMap';
import { Jury } from './scenes/Jury';
import { InsightScreen } from './scenes/InsightScreen';
import type { OvenKind } from './game/simulation';
import { StartScreen, type CodeEntryResult } from './scenes/StartScreen';
import { Scoreboard, type BoardRowView, type BoardStatus } from './scenes/Scoreboard';
import { FranchiseHandover } from './scenes/FranchiseHandover';
import { FranchiseCardEditor } from './scenes/FranchiseCardEditor';
import { FranchiseBaking } from './scenes/FranchiseBaking';
import { FranchiseComparison } from './scenes/FranchiseComparison';
import { GrandFinal } from './scenes/GrandFinal';
import { MAX_CARD_ITERATIONS } from './game/franchise';

/** Scenes receive navigation only; game data comes from useGame(). */
interface SceneProps {
  onNavigate: (scene: string) => void;
}

/** Kitchen scenes the player tabs between DURING a round. The Scoreboard is
 * a scene too (M07 groundwork: the board is a full scene, not a modal) but it
 * needs data props, so it renders via its own branch below. */
const SCENES: Record<string, (props: SceneProps) => React.JSX.Element> = {
  Bakery,
  'Test Oven': TestOven,
  'Service Oven': ServiceOven,
  'Competition Kitchen': CompetitionKitchen,
  'Tasting Map': TastingMapScene,
};

/** Per-scene pixel icon (owner feedback: recognizable icons for every
 *  procedure; pixel-art direction 2026-11-29). */
const SCENE_ICONS: Record<string, React.ReactNode> = {
  Bakery: <PixelIcon name="bowl" size={16} />,
  'Test Oven': <PixelIcon name="ovensmall" size={16} />,
  'Service Oven': <PixelIcon name="tray" size={16} />,
  'Competition Kitchen': <PixelIcon name="trophy" size={16} />,
  'Tasting Map': <PixelIcon name="map" size={16} />,
  Jury: <PixelIcon name="scales" size={16} />,
  Scoreboard: <PixelIcon name="medal" size={16} />,
};

/** The Ovens tab groups the three ovens under one column (owner feedback
 *  fold-in 2026-11-29); its sub-tab row keeps the per-oven icons. Scoreboard
 *  (M07) stays a top-level tab appended after the map. */
const OVEN_SCENES = ['Test Oven', 'Service Oven', 'Competition Kitchen'];
const MAIN_TABS = ['Bakery', 'Ovens', 'Tasting Map', 'Scoreboard'];
const OVEN_LABELS: Record<OvenKind, string> = {
  test: 'Test Oven',
  service: 'Service Oven',
  competition: 'Competition Kitchen',
};
const OVEN_ICON_NAMES: Record<OvenKind, 'ovensmall' | 'tray' | 'trophy'> = {
  test: 'ovensmall',
  service: 'tray',
  competition: 'trophy',
};
const OVEN_FIRST_LABELS: Record<OvenKind, string> = {
  test: 'First Test Oven piece!',
  service: 'First Service Oven tray!',
  competition: 'First official tray!',
};

/** What the shell hands the Scoreboard scene: fetched rows + their status. */
interface BoardState {
  status: BoardStatus;
  rows: BoardRowView[];
}

/** How many board rows one fetch shows (read-only decoration; no polling). */
const BOARD_TOP_N = 20;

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
          : franchise.stage === 'grandFinal'
            ? GrandFinal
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


/**
 * Board posting (M07/M09) — ALWAYS mounted, outside GameShell: Phase 2
 * (franchise) unmounts GameShell, and both the anonymous flush on entering
 * the franchise and the grand-final certification repost must fire there.
 *
 * ONE board row per finished campaign (won or lost), posted at campaignEnd —
 * plus, for a certified player, a second certification row appended when the
 * grand final is reached (append-only board, M09).
 * The entry is HELD until the player makes the name decision (docs/
 * scoreboard-design.md §2: the name step lives on the campaign-end screen);
 * leaving the stage without deciding (restart / franchise) posts it
 * anonymous instead of losing it. Fire-and-forget with the offline retry
 * queue in scoreService; a persisted marker (saveFile) keeps a reload at
 * the campaign-end screen from posting a second copy.
 */
function ScorePoster() {
  const { state } = useGame();
  const heldScore = useRef<ScoreEntry | null>(null);
  const postedKey = useRef<string | null>(null);
  useEffect(() => {
    const campaignStage = state.campaign.stage;
    const entry = buildScoreEntry(state);

    const post = (e: ScoreEntry, suffix = '') => {
      const context = `${e.finalScore}:${e.roundsWon}:${e.roundsLost}:${e.durationSeconds}${suffix}`;
      const key = `${e.code}:${context}`;
      if (postedKey.current === key) return;
      if (isScorePosted(e.code, context)) {
        postedKey.current = key; // already posted in an earlier session
        return;
      }
      postedKey.current = key;
      markScorePosted(e.code, context);
      queueCampaignScore(e);
    };

    // The certification repost (M09) FIRST: the campaign stage stays
    // 'campaignEnd' for the whole of Phase 2, so this must be tested before
    // the campaignEnd branch below.
    if (entry && state.certified && state.phase === 'franchise' && state.franchise?.stage === 'grandFinal') {
      // The board is append-only, so the earned stamp is a SECOND row per
      // code, appended when the grand final is reached. The scoreboard view
      // prefers a certified row on an otherwise-equal score
      // (20261129_scores_certification.sql).
      post({ ...entry, certification: true }, ':certified');
      heldScore.current = null;
    } else if (campaignStage === 'campaignEnd') {
      if (!entry) return; // no code (crypto-less env): no identity, no row
      if (state.phase === 'campaign') {
        heldScore.current = entry;
        if (state.nameDecided) {
          post(entry);
          heldScore.current = null;
        }
      } else {
        // Left the campaign-end decision (franchise entered, name undecided):
        // post anonymous rather than losing the row. (The campaign stage
        // never moves on from 'campaignEnd' inside Phase 2.)
        post({ ...entry, name: state.nameDecided ? state.playerName : null });
        heldScore.current = null;
      }
    } else if (heldScore.current) {
      post({ ...heldScore.current, name: state.nameDecided ? state.playerName : null });
      heldScore.current = null;
    }
  }, [state]);
  return null;
}

/** Everything under the Provider — routes the campaign's stages. */
function GameShell() {
  const { state, dispatch } = useGame();
  const [active, setActive] = useState<keyof typeof SCENES>('Bakery');
  // The persistent flow card (deferred feedback item): open by default —
  // it starts on the Bakery, its natural home — collapsible everywhere.
  const [flowOpen, setFlowOpen] = useState(true);
  const Scene = SCENES[active];
  const stage = state.campaign.stage;
  const round = currentRound(state);

  // Save/resume (M06): a campaign without a continue code gets one as soon as
  // it exists (also covers restartCampaign, which resets to saveCode null).
  // Web Crypto unavailable → the code stays null and the game runs from the
  // local autosave only (cloud save is a no-op without a code).
  useEffect(() => {
    if (state.saveCode) return;
    try {
      dispatch({ type: 'assignSaveCode', code: generateCode() });
    } catch {
      // No Web Crypto: continue-code/cloud save disabled by design (never
      // downgraded to guessable codes); local autosave still works.
    }
  }, [state.saveCode, dispatch]);

  // The PRIMARY save path: local autosave on EVERY state change, synchronous
  // inside the effect. The secondary path is the debounced cloud queue, which
  // keeps only the newest payload and retries with backoff (cloudSync.ts).
  // Both are fire-and-forget — they never block gameplay or navigation.
  useEffect(() => {
    writeLocalSave(state);
    requestCloudSave(state.saveCode, state);
  }, [state]);

  // Run countdowns tick globally: an oven keeps baking wherever the player
  // navigates (all ovens usable in parallel within the round). One tick per
  // second while any run is in flight; cleaned up on stop/unmount.
  const baking = Object.keys(state.runs).length > 0;
  useEffect(() => {
    if (!baking) return;
    const id = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(id);
  }, [baking, dispatch]);

  // Popup when a tray lands (owner feedback: no clear moment of "my bake is
  // done") — doubled as the milestone/improvement celebratory popup (pixel
  // juice fold-in 2026-11-29): first trays and new-best trays get a special
  // headline. Watches tray seeds: each newly landed tray pops one popup.
  // All "already shown" bookkeeping lives in refs — never in the sim.
  const [popup, setPopup] = useState<PopupData | null>(null);
  const seenSeeds = useRef<Set<number>>(new Set());
  const bestMeanRef = useRef<number | null>(null);
  const seenOvens = useRef<Set<OvenKind>>(new Set());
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
        const mean = tray.diagnostics.meanScore;
        let milestone: string | null = null;
        if (bestMeanRef.current === null) {
          milestone = 'First tray in!';
        } else if (mean !== null && mean > bestMeanRef.current + 0.5) {
          milestone = 'New best tray!';
        } else if (!seenOvens.current.has(oven)) {
          milestone = OVEN_FIRST_LABELS[oven];
        }
        if (mean !== null && (bestMeanRef.current === null || mean > bestMeanRef.current)) {
          bestMeanRef.current = mean;
        }
        seenOvens.current.add(oven);
        setPopup({
          milestoneTitle: milestone,
          icon: <PixelIcon name={OVEN_ICON_NAMES[oven]} size={20} />,
          ovenLabel: OVEN_LABELS[oven],
          meanScore: mean,
        });
        break; // one popup at a time; the next tray re-triggers this effect
      }
    }
  }, [state.trays]);
  useEffect(() => {
    if (!popup) return;
    const id = setTimeout(() => setPopup(null), 6000);
    return () => clearTimeout(id);
  }, [popup]);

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

  /* ---------------- Scoreboard (M07) ----------------
   * Board data + the one-per-campaign score submission. The shell owns the
   * network (scenes never touch scoreService directly). */
  const [board, setBoard] = useState<BoardState>({ status: 'loading', rows: [] });
  const [boardOpen, setBoardOpen] = useState(false); // campaign-end "See the scoreboard"

  const loadBoard = useCallback(async () => {
    setBoard({ status: 'loading', rows: [] });
    const res = await fetchTop(BOARD_TOP_N);
    if (!res.ok) {
      setBoard({ status: 'offline' in res ? 'offline' : 'error', rows: [] });
      return;
    }
    setBoard({
      status: res.data.length === 0 ? 'empty' : 'ready',
      rows: res.data.map((row, i) => ({
        rank: i + 1,
        code: row.code,
        name: row.name,
        finalScore: row.finalScore,
        roundsWon: row.roundsWon,
        roundsLost: row.roundsLost,
        durationSeconds: row.durationSeconds,
        own: row.code === state.saveCode,
      })),
    });
  }, [state.saveCode]);

  // The board fetches on OPEN (tab activated / campaign-end button), never on
  // a timer — a classroom doesn't need live scores (scoreboard-design §3).
  useEffect(() => {
    if (active === 'Scoreboard' || boardOpen) void loadBoard();
  }, [active, boardOpen, loadBoard]);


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
  // The campaign end can open the Scoreboard scene (the "See the scoreboard"
  // button) — a full screen with a Back path to the verdict.
  if (stage === 'campaignEnd' && boardOpen) {
    return (
      <>
        <TopBar context={round.label} timerLabel={mmss(state.clock.secondsLeft)} />
        <Scoreboard
          status={board.status}
          rows={board.rows}
          onRetry={() => void loadBoard()}
          onBack={() => setBoardOpen(false)}
        />
      </>
    );
  }
  if (stage === 'jury' || stage === 'campaignEnd') {
    return (
      <>
        <TopBar context={round.label} timerLabel={mmss(state.clock.secondsLeft)} />
        <Jury
          onSeeScoreboard={stage === 'campaignEnd' ? () => setBoardOpen(true) : undefined}
        />
      </>
    );
  }

  return (
    <>
      <TopBar context={round.label} timerLabel={mmss(state.clock.secondsLeft)} />
      <SceneTabs
        scenes={MAIN_TABS}
        active={OVEN_SCENES.includes(active) ? 'Ovens' : active}
        onSelect={(s) => {
          if (s === 'Ovens') {
            // The Ovens tab opens on the last oven visited (Test by default).
            setActive((prev) =>
              OVEN_SCENES.includes(prev) ? prev : ('Test Oven' as keyof typeof SCENES),
            );
          } else {
            setActive(s as keyof typeof SCENES);
          }
        }}
        icons={{
          Bakery: SCENE_ICONS.Bakery,
          Ovens: <PixelIcon name="flame" size={16} />,
          'Tasting Map': SCENE_ICONS['Tasting Map'],
          Scoreboard: SCENE_ICONS.Scoreboard,
        }}
      />
      {OVEN_SCENES.includes(active) && (
        <SceneTabs
          scenes={OVEN_SCENES}
          active={active}
          onSelect={(s) => setActive(s as keyof typeof SCENES)}
          icons={SCENE_ICONS}
        />
      )}
      <HintBar
        active={active}
        onNavigate={(scene) => setActive(scene as keyof typeof SCENES)}
      />
      <FlowCard open={flowOpen} onToggle={() => setFlowOpen((o) => !o)} />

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
        <strong style={{ fontFamily: 'var(--font-display)', fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <PixelFromEmoji emoji={round.stressWord === 'Calm' ? '🌤️' : '🧑‍🍳'} size={16} /> {round.event}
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
        {active === 'Scoreboard' ? (
          <Scoreboard
            status={board.status}
            rows={board.rows}
            onRetry={() => void loadBoard()}
            onBack={() => setActive('Bakery')} /* empty state: a path back (sketch §2) */
          />
        ) : (
          <Scene onNavigate={(scene) => setActive(scene as keyof typeof SCENES)} />
        )}
      </main>
      {popup && (
        <TrayPopup
          popup={popup}
          onOpenMap={() => {
            setPopup(null);
            setActive('Tasting Map');
          }}
          onLater={() => setPopup(null)}
        />
      )}
      <style>{`@keyframes scene-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }`}</style>
    </>
  );
}

/** The Provider element lives here: useReducer must be called in a component. */
export function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, createInitialState);
  // Read the local autosave ONCE per page load (M06 resume flow): it decides
  // whether the start screen can offer "continue where you left off".
  const [saved] = useState<LocalSave | null>(() => readLocalSave());
  const [phase, setPhase] = useState<'start' | 'play'>('start');

  // Cloud save is optional (env absent ⇒ offline mode); the start screen says
  // so honestly instead of offering a code box that can never load.
  const cloudConfigured = isCloudConfigured();

  useEffect(() => {
    // Code collision (a freak 1-in-2²⁰ duplicate): the shell generates a
    // fresh code, the store adopts it, and the sync queue retries (§5).
    setConflictHandler(() => {
      try {
        const code = generateCode();
        dispatch({ type: 'assignSaveCode', code });
        return code;
      } catch {
        return state.saveCode ?? '';
      }
    });
    return () => setConflictHandler(null);
  }, [dispatch, state.saveCode]);

  async function enterCode(input: string): Promise<CodeEntryResult> {
    const code = normalizeCode(input);
    if (!code) {
      return {
        ok: false,
        error: 'That code doesn’t look right — 4 letters or numbers after BAKE-.',
      };
    }
    const res = await loadGame(code);
    if (!res.ok) {
      return {
        ok: false,
        error: 'offline' in res
          ? 'The cloud kitchen is unreachable right now — check the connection and try again.'
          : res.error,
      };
    }
    const loaded = coerceGameState(res.data.state);
    if (!loaded) {
      return { ok: false, error: 'That kitchen’s save couldn’t be read.' };
    }
    dispatch({ type: 'hydrateSave', state: { ...loaded, saveCode: code } });
    setPhase('play');
    return { ok: true };
  }

  if (phase === 'start') {
    return (
      <>
        <TopBar context="Welcome to the bakery" />
        <StartScreen
          saved={saved}
          cloudConfigured={cloudConfigured}
          onContinue={() => {
            if (!saved) return;
            dispatch({ type: 'hydrateSave', state: saved.state });
            setPhase('play');
          }}
          onStartNew={() => setPhase('play')}
          onEnterCode={enterCode}
        />
      </>
    );
  }

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      <ScorePoster />
      {state.phase === 'franchise' ? <FranchiseShell /> : <GameShell />}
    </GameContext.Provider>
  );
}
