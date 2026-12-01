import { useState, useReducer, useEffect, useRef, useCallback } from 'react';
import {
  GameContext,
  gameReducer,
  createInitialState,
  isRoundOver,
  canRunAnyOven,
  canServeToJury,
  currentRound,
  getTurboFactor,
  useGame,
  coerceGameState,
  buildScoreEntry,
} from './game/store';
import { generateCode, isCloudConfigured, loadGame, normalizeCode } from './game/saveService';
import { readLocalSave, writeLocalSave, isScorePosted, markScorePosted, type LocalSave } from './game/saveFile';
import { requestCloudSave, setConflictHandler } from './game/cloudSync';
import { fetchTop, queueCampaignScore, type ScoreEntry } from './game/scoreService';
import {
  getRoom,
  isRoomConfigured,
  markRoomEventPosted,
  markRoomFinishUnreachable,
  queueRoomEvent,
  wasRoomEventPosted,
  type RoomEventInput,
} from './game/roomService';
import { roundDef } from './game/rounds';
import { TopBar } from './components/TopBar';
import { SceneTabs } from './components/SceneTabs';
import { ChunkyButton } from './components/ChunkyButton';
import { HintBar } from './components/HintBar';
import { FlowCard } from './components/FlowCard';
import { TrayPopup, type PopupData } from './components/TrayPopup';
import { GuidedTour } from './components/GuidedTour';
import { ReadAloudEffect, readableText } from './components/ReadAloud';
import { cancelSpeech, speak } from './game/speech';

import {
  TIMER_WARNING_SECONDS,
  playCue,
  setAmbient,
  setMuted,
  unlock,
  type AmbientMood,
} from './game/audio';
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
import { WarmStory } from './components/WarmStory';
import { hasSeenStory, isStoryAutoSkipped, markStorySeen } from './game/storySeen';
import { Scoreboard, type BoardRowView, type BoardStatus } from './scenes/Scoreboard';
import { RoomBoard } from './components/RoomBoard';
import { FranchiseHandover } from './scenes/FranchiseHandover';
import { FranchiseCardEditor } from './scenes/FranchiseCardEditor';
import { FranchiseBaking } from './scenes/FranchiseBaking';
import { FranchiseComparison } from './scenes/FranchiseComparison';
import { GrandFinal } from './scenes/GrandFinal';
import { DriftEpisode } from './scenes/DriftEpisode';
import { MAX_CARD_ITERATIONS } from './game/franchise';
import { FRANCHISE_TOUR, PHASE1_TOUR, isTourDisabled, type TourStep } from './game/tour';

/**
 * Tour plumbing the App hands its shells (M14): 'phase1' = replay the full
 * tour from the StartScreen's "Show me around"; 'franchise' = the delta tour
 * for a Phase 2 save. The shells consume the request once and call back.
 */
type TourRequest = 'phase1' | 'franchise' | null;
interface ShellTourProps {
  tourRequest: TourRequest;
  onTourRequestHandled: () => void;
}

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

/**
 * M11 audio wiring, always mounted under the Provider (both phases):
 *
 *  - AudioPrefs drives the module's mute from the persisted `soundOn` flag
 *    (STYLE.md §8: sound OFF by default; the flag rides the save).
 *  - AudioCues fires the STATE-DRIVEN named cues: jury reveal/score, win/loss,
 *    the per-failure insight stings, times-up, the once-per-round timer
 *    warning, and the Phase 2 cues (map-arrives, certify, grand-final,
 *    drift-found/miss, rule-unlock). Scene-driven cues (button/slider/oven
 *    clicks) live in the components themselves.
 *
 * All watches compare a prev-snapshot ref against current state, so StrictMode's
 * double effect invocation can never double-fire a cue (M14 lesson: run-once
 * refs get double-invoked; snapshot diffs do not).
 */
function AudioPrefs() {
  const { state } = useGame();
  useEffect(() => {
    setMuted(!state.soundOn);
  }, [state.soundOn]);
  return null;
}

function AudioCues() {
  const { state } = useGame();
  const prev = useRef({
    stage: state.campaign.stage,
    secondsLeft: state.clock.secondsLeft,
    outOfOptions: !canRunAnyOven(state),
    certified: state.certified,
    franchiseStage: state.franchise?.stage ?? null,
    results: state.franchise?.results.length ?? 0,
    episodePhase: state.franchise?.episode.active?.phase ?? null,
    lastWrong: state.franchise?.episode.active?.lastWrong ?? null,
    warningRound: -1,
  });

  useEffect(() => {
    const p = prev.current;
    const stage = state.campaign.stage;
    let scoreTimer: ReturnType<typeof setTimeout> | null = null;

    // Round timer enters its last 2 minutes — once per round (docs §2). The
    // threshold scales with the ?turbo=N dev clock like every round constant.
    const warnAt = TIMER_WARNING_SECONDS / getTurboFactor();
    if (
      stage === 'kitchen' &&
      state.clock.secondsLeft <= warnAt &&
      p.warningRound !== state.campaign.roundIndex
    ) {
      playCue('timer-warning');
      p.warningRound = state.campaign.roundIndex;
    }

    // Round ended on its own (clock out / nothing affordable) → "time's up".
    // A player-served early round (Serve button) is not a time-up.
    if (p.stage === 'kitchen' && stage !== 'kitchen' && (p.secondsLeft <= 0 || p.outOfOptions)) {
      playCue('times-up');
    }

    if (stage === 'jury' && p.stage !== 'jury') {
      playCue('jury-reveal'); // the map reveal wave
      scoreTimer = setTimeout(() => playCue('jury-score'), 600); // then the score
    }
    if (stage === 'campaignEnd' && p.stage !== 'campaignEnd') {
      playCue(state.campaign.outcome?.kind === 'won' ? 'win' : 'loss');
    }
    if (stage === 'insight' && p.stage !== 'insight') {
      const reason = state.campaign.outcome?.kind === 'lost' ? state.campaign.outcome.reason : null;
      if (reason === 'testOvenChampion') playCue('insight-champion');
      else if (reason === 'competitionGambler') playCue('insight-gambler');
      else if (reason === 'crowdedTray') playCue('insight-crowded');
    }

    // Phase 2 cues.
    const fStage = state.franchise?.stage ?? null;
    if (fStage === 'comparison' && p.franchiseStage !== 'comparison' && state.franchise && state.franchise.results.length > p.results) {
      playCue('map-arrives'); // the kitchens' maps came back
    }
    if (state.certified && !p.certified) playCue('certify'); // the stamp
    if (fStage === 'grandFinal' && p.franchiseStage !== 'grandFinal') playCue('grand-final');
    const ep = state.franchise?.episode.active ?? null;
    if (ep?.phase === 'resolved' && p.episodePhase !== 'resolved') {
      playCue('drift-found'); // correct accusation
      playCue('rule-unlock'); // the best-practice rule is earned
    }
    if (ep?.lastWrong && JSON.stringify(ep.lastWrong) !== JSON.stringify(p.lastWrong)) {
      playCue('drift-miss'); // wrong accusation — friendly, diagnostic
    }

    prev.current = {
      stage,
      secondsLeft: state.clock.secondsLeft,
      outOfOptions: !canRunAnyOven(state),
      certified: state.certified,
      franchiseStage: fStage,
      results: state.franchise?.results.length ?? 0,
      episodePhase: ep?.phase ?? null,
      lastWrong: ep?.lastWrong ?? null,
      warningRound: p.warningRound,
    };
    return () => {
      if (scoreTimer) clearTimeout(scoreTimer);
    };
  }, [state]);

  return null;
}

/** Phase 2 shell: the franchise stages, same chrome (TopBar), no scene tabs. */
function FranchiseShell({ tourRequest, onTourRequestHandled }: ShellTourProps) {
  const { state, dispatch } = useGame();
  const franchise = state.franchise;
  if (!franchise) return null;

  // M11 ambient mood for the franchise stages (all moods now play the single
  // licensed music track — the mood only steers the crossfade target; with one
  // shared file, setAmbient's file-level idempotence makes mood changes no-ops).
  const ambientMood: AmbientMood =
    franchise.stage === 'baking' || franchise.stage === 'episode'
      ? 'tense'
      : franchise.stage === 'grandFinal'
        ? 'final'
        : 'bakery';
  useEffect(() => {
    setAmbient(ambientMood);
  }, [ambientMood]);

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

  // M14 delta tour (greenhouse "only the new features" pattern): opens once
  // when the franchise unlocks (handover stage), or on a "Show me around"
  // replay request — 3 steps over the handover scene, no navigation.
  const [deltaTour, setDeltaTour] = useState<TourStep[] | null>(null);
  const deltaAutoRef = useRef(false);
  useEffect(() => {
    if (deltaAutoRef.current || isTourDisabled()) return;
    if (!state.franchiseTourSeen && franchise.stage === 'handover') {
      deltaAutoRef.current = true;
      setDeltaTour(FRANCHISE_TOUR);
    }
  }, [state.franchiseTourSeen, franchise.stage]);
  useEffect(() => {
    if (tourRequest === 'franchise') {
      deltaAutoRef.current = true;
      setDeltaTour(FRANCHISE_TOUR);
      onTourRequestHandled();
    }
  }, [tourRequest, onTourRequestHandled]);

  const Scene =
    franchise.stage === 'handover'
      ? FranchiseHandover
      : franchise.stage === 'cardEditor'
        ? FranchiseCardEditor
        : franchise.stage === 'baking'
          ? FranchiseBaking
          : franchise.stage === 'episode'
            ? DriftEpisode
            : franchise.stage === 'grandFinal'
              ? GrandFinal
              : FranchiseComparison;

  return (
    <>
      <TopBar
        context={`The Franchise · cards ${franchise.iteration}/${MAX_CARD_ITERATIONS}`}
        timerLabel={mmss(franchise.timeSpentSeconds)}
        readAloud={state.readAloud}
        onToggleReadAloud={() => dispatch({ type: 'setReadAloud', on: !state.readAloud })}
        soundOn={state.soundOn}
        onToggleSound={() => dispatch({ type: 'setSoundOn', on: !state.soundOn })}
      />
      <ReadAloudEffect scopeKey={`franchise-${franchise.stage}-${franchise.iteration}`} paused={deltaTour !== null} />
      <main
        key={`${franchise.stage}-${franchise.iteration}`}
        style={{ flex: 1, animation: 'scene-in 200ms ease' }}
      >
        <Scene />
      </main>
      {deltaTour && (
        <GuidedTour
          steps={deltaTour}
          onStepChange={() => { /* delta steps stay on the current stage */ }}
          onFinish={() => {
            dispatch({ type: 'setFranchiseTourSeen' });
            setDeltaTour(null);
          }}
        />
      )}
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
/**
 * Always-mounted save sync (M06 + M14 routing fix): the local autosave and the
 * debounced cloud queue must run in EVERY phase — GameShell unmounts during
 * Phase 2 (FranchiseShell replaces it), which silently stopped all saving
 * mid-franchise. Same pattern as ScorePoster: mount once under the Provider.
 * The PRIMARY save path: local autosave on EVERY state change, synchronous
 * inside the effect. The secondary path is the debounced cloud queue, which
 * keeps only the newest payload and retries with backoff (cloudSync.ts).
 * Both are fire-and-forget — they never block gameplay or navigation.
 */
function SaveSync() {
  const { state, dispatch } = useGame();
  useEffect(() => {
    if (state.saveCode) return;
    try {
      dispatch({ type: 'assignSaveCode', code: generateCode() });
    } catch {
      // No Web Crypto: continue-code/cloud save disabled by design (never
      // downgraded to guessable codes); local autosave still works.
    }
  }, [state.saveCode, dispatch]);
  useEffect(() => {
    writeLocalSave(state);
    requestCloudSave(state.saveCode, state);
  }, [state]);
  return null;
}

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

/**
 * Always-mounted classroom poster (M15): posts RARE progress events to the
 * room from the URL (?room=) — greenhouse rate discipline, "a classroom
 * shares one internet address": one event at each round's kitchen start
 * ("playing · Qualifier N"), one per finished campaign (won or lost), plus
 * the certification finish a certified player's grand final appends (the
 * M09 repost, mirrored). Re-posts are suppressed across reloads via
 * localStorage markers (ScorePoster's isScorePosted pattern). No room on
 * the link ⇒ nothing here ever runs (infra around the unchanged game).
 *
 * The finish event does NOT wait for the name decision (unlike ScorePoster's
 * held board row): room events are ephemeral classroom plumbing and the
 * teacher's board must see results land live; the continue code is the row's
 * identity either way. Without Supabase env, the finish marks 'unreachable'
 * so the result-code panel shows the teacher line (the fallback path).
 */
function RoomPoster() {
  const { state } = useGame();
  // The finish event waits for the name decision (ScorePoster's hold pattern):
  // a held row appears on the teacher board as "Anonymous baker" otherwise,
  // because the name step sits on the same finish screen.
  const heldFinish = useRef<RoomEventInput | null>(null);

  const postFinish = useCallback(
    (entry: RoomEventInput) => {
      const room = getRoom();
      const code = state.saveCode;
      if (!room || !code) return;
      if (!isRoomConfigured()) {
        markRoomFinishUnreachable();
        return;
      }
      if (!wasRoomEventPosted(code, 'finished')) {
        markRoomEventPosted(code, 'finished');
        queueRoomEvent(room, code, state.nameDecided ? state.playerName : null, entry);
      }
    },
    [state.saveCode, state.nameDecided, state.playerName],
  );

  useEffect(() => {
    const room = getRoom();
    const code = state.saveCode;
    if (!room || !code) return;
    const name = state.nameDecided ? state.playerName : null;

    // "Playing · round N": at the start of each round's kitchen. With no
    // Supabase env, don't even attempt (the queue would burn its retry
    // ladder on an unreachable client) and don't spend the event marker.
    if (state.campaign.stage === 'kitchen' && isRoomConfigured()) {
      const key = `progress:${state.campaign.roundIndex}`;
      if (!wasRoomEventPosted(code, key)) {
        markRoomEventPosted(code, key);
        queueRoomEvent(room, code, name, {
          kind: 'progress',
          roundIndex: state.campaign.roundIndex,
          roundLabel: roundDef(state.campaign.roundIndex).label,
        });
      }
    }

    // Finished: one event per finished campaign, the same moment ScorePoster
    // files its board row (buildScoreEntry covers failure-ended campaigns).
    if (state.campaign.stage === 'campaignEnd') {
      const entry = buildScoreEntry(state);
      if (entry) {
        const finish: RoomEventInput = {
          kind: 'finished',
          finalScore: entry.finalScore,
          roundsWon: entry.roundsWon,
          roundsLost: entry.roundsLost,
          durationSeconds: entry.durationSeconds,
          certification: false,
        };
        if (state.phase === 'campaign' && !state.nameDecided) {
          heldFinish.current = finish;
        } else {
          heldFinish.current = null;
          postFinish(finish);
        }
      }
    } else if (heldFinish.current) {
      // Left the name undecided (back to menu): post as anonymous.
      const finish = heldFinish.current;
      heldFinish.current = null;
      postFinish(finish);
    }

    // Certification finish (M09 mirror): a certified player's grand final
    // appends a SECOND finish event carrying the stamp (append-only).
    if (
      state.phase === 'franchise' &&
      state.franchise?.stage === 'grandFinal' &&
      state.certified &&
      isRoomConfigured() &&
      !wasRoomEventPosted(code, 'finished:certified')
    ) {
      const entry = buildScoreEntry(state);
      if (entry) {
        markRoomEventPosted(code, 'finished:certified');
        queueRoomEvent(room, code, name, {
          kind: 'finished',
          finalScore: entry.finalScore,
          roundsWon: entry.roundsWon,
          roundsLost: entry.roundsLost,
          durationSeconds: entry.durationSeconds,
          certification: true,
        });
      }
    }
  }, [state, postFinish]);
  return null;
}

/**
 * Teacher board boot (M15): /#board renders the class board INSTEAD of the
 * game — the greenhouse boots its board the same way. No game state, no
 * tour, no save writes; the board reads the same ?room= from the link.
 */
function BoardScreen({
  onExit,
  soundOn,
  onToggleSound,
}: {
  onExit: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
}) {
  const room = getRoom();
  return (
    <>
      <TopBar
        context={room ? `Class board · room “${room}”` : 'Class board'}
        soundOn={soundOn}
        onToggleSound={onToggleSound}
      />
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <RoomBoard
          room={room}
          pollMs={10000}
          onBack={onExit}
        />
      </main>
    </>
  );
}

/** Everything under the Provider — routes the campaign's stages. */
function GameShell({ tourRequest, onTourRequestHandled }: ShellTourProps) {
  const { state, dispatch } = useGame();
  const [active, setActive] = useState<keyof typeof SCENES>('Bakery');
  // The persistent flow card (deferred feedback item): open by default —
  // it starts on the Bakery, its natural home — collapsible everywhere.
  const [flowOpen, setFlowOpen] = useState(true);
  const Scene = SCENES[active];
  const stage = state.campaign.stage;
  const round = currentRound(state);

  // M11 ambient mood per scene/stage (docs/audio-design.md §2): the final
  // round and the jury/ceremony screens get 'final'; Service and Competition
  // ovens during a stressful qualifier (and insight screens) get 'tense';
  // everything else gets 'bakery'. Since the M11 music swap all moods resolve
  // to the same licensed track (public/audio/music.wav), so mood changes do
  // not restart it; before the first interaction the module only records the
  // mood (nothing sounds — autoplay policy).
  const ambientMood: AmbientMood =
    stage === 'kitchen'
      ? round.kind === 'final'
        ? 'final'
        : (active === 'Service Oven' || active === 'Competition Kitchen') && round.serviceStress > 0
          ? 'tense'
          : 'bakery'
      : stage === 'insight'
        ? 'tense'
        : 'final'; // jury + campaignEnd: ceremony, not climax
  useEffect(() => {
    setAmbient(ambientMood);
  }, [ambientMood]);

  // Save/resume (M06): a campaign without a continue code gets one as soon as
  // it exists (also covers restartCampaign, which resets to saveCode null).
  // Web Crypto unavailable → the code stays null and the game runs from the
  // local autosave only (cloud save is a no-op without a code). Lives in the
  // always-mounted SaveSync (below) — GameShell unmounts during Phase 2.
  // Run countdowns tick globally: an oven keeps baking wherever the player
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
        // M11: the bake finished and the tray landed on the rack — the two
        // tray-ready cues from docs/audio-design.md §2, played as one moment.
        playCue('oven-ding');
        playCue('tray-land');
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

  /* ---------------- Guided tour (M14, "the greenhouse standard") --------
   * Full tour on a fresh visit (no save flag, kitchen stage, ?tour=off
   * absent), replayable via the StartScreen's "Show me around". The tour
   * walks the REAL scenes: each step's onStepChange navigates the tabs.
   * Completion OR skip sets the same read-only flag — never re-shows. */
  const [tourSteps, setTourSteps] = useState<TourStep[] | null>(null);
  const tourAutoRef = useRef(false);
  useEffect(() => {
    if (tourAutoRef.current || isTourDisabled()) return;
    if (state.tourSeen) return;
    // Resumed mid-jury/campaign-end: never interrupt a finished round with
    // a tour; the next fresh kitchen visit (or "Show me around") catches it.
    if (state.campaign.stage !== 'kitchen') return;
    tourAutoRef.current = true;
    setTourSteps(PHASE1_TOUR);
  }, [state.tourSeen, state.campaign.stage]);
  useEffect(() => {
    if (tourRequest === 'phase1') {
      tourAutoRef.current = true;
      setTourSteps(PHASE1_TOUR);
      onTourRequestHandled();
    }
  }, [tourRequest, onTourRequestHandled]);

  // The tour navigates the real tabs; the scene switch is shell-owned.
  const handleTourStep = useCallback(
    (step: TourStep) => {
      if (step.scene && step.scene !== active) {
        setActive(step.scene as keyof typeof SCENES);
      }
    },
    [active],
  );
  const finishTour = useCallback(() => {
    // Skip and Done land in the same place: remembered, never re-shown.
    dispatch({ type: 'setTourSeen' });
    setTourSteps(null);
  }, [dispatch]);

  /* ---------------- Scoreboard (M07) ----------------
   * Board data + the one-per-campaign score submission. The shell owns the
   * network (scenes never touch scoreService directly). */
  const [board, setBoard] = useState<BoardState>({ status: 'loading', rows: [] });
  const [boardOpen, setBoardOpen] = useState(false); // campaign-end "See the scoreboard"

  /* ---------------- Read-aloud (M14): one effect per shell --------------
   * scopeKey names "what is on screen" for the speech engine (scene tab in
   * the kitchen; the stage name on full screens). The tour pauses it — the
   * tour speaks its own steps. */
  const readAloudScope =
    stage === 'kitchen'
      ? `kitchen-${active}`
      : stage === 'insight'
        ? 'insight'
        : stage === 'campaignEnd' && boardOpen
          ? 'board'
          : 'jury';
  const toggleReadAloud = useCallback(() => {
    const on = !state.readAloud;
    dispatch({ type: 'setReadAloud', on });
    // The click itself is the user action: ON reads the scene now, OFF
    // stops — the effect only handles scope changes, never the toggle.
    if (!on) cancelSpeech();
    else {
      const text = readableText();
      if (text) speak(text);
    }
  }, [dispatch, state.readAloud]);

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
  // M14: each wraps its content in <main> — the semantic scene region the
  // read-aloud engine reads (kitchen scenes already render one below).
  if (stage === 'insight') {
    return (
      <>
        <TopBar
          context={round.label}
          timerLabel={mmss(state.clock.secondsLeft)}
          readAloud={state.readAloud}
          onToggleReadAloud={toggleReadAloud}
          soundOn={state.soundOn}
          onToggleSound={() => dispatch({ type: 'setSoundOn', on: !state.soundOn })}
        />
        <ReadAloudEffect scopeKey={readAloudScope} paused={tourSteps !== null} />
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <InsightScreen />
        </main>
        {tourSteps && (
          <GuidedTour
            steps={tourSteps}
            onStepChange={handleTourStep}
            onFinish={finishTour}
          />
        )}
      </>
    );
  }
  // The campaign end can open the Scoreboard scene (the "See the scoreboard"
  // button) — a full screen with a Back path to the verdict.
  if (stage === 'campaignEnd' && boardOpen) {
    return (
      <>
        <TopBar
          context={round.label}
          timerLabel={mmss(state.clock.secondsLeft)}
          readAloud={state.readAloud}
          onToggleReadAloud={toggleReadAloud}
          soundOn={state.soundOn}
          onToggleSound={() => dispatch({ type: 'setSoundOn', on: !state.soundOn })}
        />
        <ReadAloudEffect scopeKey={readAloudScope} paused={tourSteps !== null} />
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <Scoreboard
            status={board.status}
            rows={board.rows}
            onRetry={() => void loadBoard()}
            onBack={() => setBoardOpen(false)}
            room={getRoom()}
          />
        </main>
      </>
    );
  }
  if (stage === 'jury' || stage === 'campaignEnd') {
    return (
      <>
        <TopBar
          context={round.label}
          timerLabel={mmss(state.clock.secondsLeft)}
          readAloud={state.readAloud}
          onToggleReadAloud={toggleReadAloud}
          soundOn={state.soundOn}
          onToggleSound={() => dispatch({ type: 'setSoundOn', on: !state.soundOn })}
        />
        <ReadAloudEffect scopeKey={readAloudScope} paused={tourSteps !== null} />
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <Jury
            onSeeScoreboard={stage === 'campaignEnd' ? () => setBoardOpen(true) : undefined}
          />
        </main>
        {tourSteps && (
          <GuidedTour
            steps={tourSteps}
            onStepChange={handleTourStep}
            onFinish={finishTour}
          />
        )}
      </>
    );
  }

  return (
    <>
      <TopBar
        context={round.label}
        timerLabel={mmss(state.clock.secondsLeft)}
        readAloud={state.readAloud}
        onToggleReadAloud={toggleReadAloud}
        soundOn={state.soundOn}
        onToggleSound={() => dispatch({ type: 'setSoundOn', on: !state.soundOn })}
      />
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
      <ReadAloudEffect scopeKey={readAloudScope} paused={tourSteps !== null} />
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
          border: '1.5px solid var(--wb-border)',
          boxShadow: 'var(--wb-shadow)',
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
            room={getRoom()}
          />
        ) : (
          <Scene onNavigate={(scene) => setActive(scene as keyof typeof SCENES)} />
        )}
      </main>
      {popup && (
        <TrayPopup
          popup={popup}
          onOpenMap={() => {
            playCue('oven-door'); // M11: door opens to retrieve the tray
            setPopup(null);
            setActive('Tasting Map');
          }}
          onLater={() => setPopup(null)}
        />
      )}
      {tourSteps && (
        <GuidedTour
          steps={tourSteps}
          onStepChange={handleTourStep}
          onFinish={finishTour}
        />
      )}
      <style>{`@keyframes scene-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }`}</style>
    </>
  );
}

/** The Provider element lives here: useReducer must be called in a component. */
export function App() {
  // M15: /#board boots the teacher's class board instead of the game (the
  // greenhouse boots its board the same way). The hash never changes in-app,
  // so the route is read once per page load; "Back" returns to the game.
  const [route, setRoute] = useState<'board' | 'game'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#board' ? 'board' : 'game',
  );
  // Read the local autosave ONCE per page load (M06 resume flow): it decides
  // whether the start screen can offer "continue where you left off".
  const [saved] = useState<LocalSave | null>(() => readLocalSave());
  const [state, dispatch] = useReducer(gameReducer, undefined, () => {
    // Seed ONLY the persisted sound preference from the local autosave, so
    // the start screen (menu) already knows it on page load: with sound ON
    // the background music starts at the menu (owner pick 2026-11-30 late)
    // and the top-bar toggle shows the real state. Everything else starts
    // fresh — the M06 resume flow (Continue hydrates the full save) is
    // unchanged, and sound stays OFF by default (STYLE.md §8).
    const initial = createInitialState();
    if (saved?.state.soundOn === true) initial.soundOn = true;
    return initial;
  });
  const [phase, setPhase] = useState<'start' | 'play'>('start');
  // M14: "Show me around" (StartScreen) → replay the tour over the live
  // scenes. Flavor follows the save: a Phase 2 save gets the delta tour.
  const [tourRequest, setTourRequest] = useState<TourRequest>(null);
  // Landing pass (vibe/landing-pixel-intro, restyled to Warm Bakery): the
  // kickoff story plays BY DEFAULT before every NEW campaign (owner pick
  // 2026-11-30 late: "Remember to play the bakery story (3 scenes) by
  // default when starting a new game") — the session flag only suppresses a
  // re-show mid-session. Skippable, replayable from the start screen.
  // Harness runs (any ?turbo=… URL) skip it deterministically. `target`
  // remembers where to go after the story: into the fresh kitchen ('play')
  // or back to the cards.
  const [story, setStory] = useState<null | { target: 'start' | 'play' }>(null);

  // M11: audio unlocks on the FIRST user interaction (pointerdown/keydown) —
  // browser autoplay policy. Before it, every playCue/setAmbient call is
  // silently dropped by the module (src/game/audio.ts). unlock() is
  // idempotent, so the listeners can stay attached.
  useEffect(() => {
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Owner pick (2026-11-30 late, music on the main menu): when sound is ON,
  // the start screen plays the background music (the single licensed track,
  // public/audio/music.wav) — not only mid-game. The autoplay policy is
  // exactly the audio module's: nothing sounds before the first
  // pointerdown/keydown; unlock() starts the recorded mood WITH the unlock
  // when sound was already ON; toggling sound ON at the menu starts the
  // music immediately (setMuted(false) starts the recorded mood); toggling
  // OFF ramps the master gain to 0 everywhere, as today. Sound-OFF default
  // unchanged (STYLE.md §8). The /#board projector view stays music-free.
  const inMenu = route === 'game' && phase === 'start';
  useEffect(() => {
    setMuted(!state.soundOn);
  }, [state.soundOn]);
  useEffect(() => {
    if (inMenu) setAmbient('bakery');
  }, [inMenu]);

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

  // The board route returns AFTER every hook above — an early return above a
  // hook changes App's hook count when "Back" flips the route (React crash).
  if (route === 'board') {
    return (
      <BoardScreen
        soundOn={state.soundOn}
        onToggleSound={() => dispatch({ type: 'setSoundOn', on: !state.soundOn })}
        onExit={() => {
          // Drop the #board hash so a reload lands in the game again.
          try {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          } catch {
            // History unavailable (sandboxed iframe): the route still flips.
          }
          setRoute('game');
        }}
      />
    );
  }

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
        <TopBar
          context="Welcome to the bakery"
          soundOn={state.soundOn}
          onToggleSound={() => dispatch({ type: 'setSoundOn', on: !state.soundOn })}
        />
        <StartScreen
          saved={saved}
          cloudConfigured={cloudConfigured}
          avatar={state.avatar}
          onPickAvatar={(patch) => dispatch({ type: 'setAvatar', patch })}
          playerName={state.playerName}
          onSetStartName={(name) => dispatch({ type: 'setStartName', name })}
          onContinue={() => {
            if (!saved) return;
            dispatch({ type: 'hydrateSave', state: saved.state });
            setPhase('play');
          }}
          onStartNew={() => {
            // Kickoff story BY DEFAULT on every new campaign (owner pick); the
            // session flag only skips a re-show mid-session, and harness runs
            // (?turbo) always go straight in.
            if (!hasSeenStory() && !isStoryAutoSkipped(window.location.search)) {
              setStory({ target: 'play' });
            } else {
              setPhase('play');
            }
          }}
          onEnterCode={enterCode}
          onShowTour={() => {
            // Replay the tour over the live scenes (M14: replayable from the
            // StartScreen). A saved Phase 2 kitchen replays the delta tour;
            // anything else walks the Phase 1 kitchen scenes.
            if (saved) dispatch({ type: 'hydrateSave', state: saved.state });
            setTourRequest(saved?.state.phase === 'franchise' ? 'franchise' : 'phase1');
            setPhase('play');
          }}
          onShowStory={() => setStory({ target: 'start' })}
        />
        {story && (
          <WarmStory
            onDone={() => {
              markStorySeen();
              const target = story.target;
              setStory(null);
              if (target === 'play') setPhase('play');
            }}
          />
        )}
      </>
    );
  }

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      <SaveSync />
      <AudioPrefs />
      <AudioCues />
      <ScorePoster />
      <RoomPoster />
      {state.phase === 'franchise' ? (
        <FranchiseShell
          tourRequest={tourRequest}
          onTourRequestHandled={() => setTourRequest(null)}
        />
      ) : (
        <GameShell
          tourRequest={tourRequest}
          onTourRequestHandled={() => setTourRequest(null)}
        />
      )}
    </GameContext.Provider>
  );
}
