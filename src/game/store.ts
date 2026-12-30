import { classroomAfter, CLASSROOM_SLIDES, AFTER_PHASE_1, AFTER_PHASE_2, type ClassroomSession } from './sim/classroom';
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { type Dials, type Ingredient, type Mix, type OvenKind, type Tray, MAX_SCOOPS, RECIPES, START_DIALS, START_MIX, runBake, setRecipe } from "./sim/bake";
import {
  type Insight,
  type JuryResult,
  type RoundState,
  OVEN_COST,
  ROUNDS,
  afterBake,
  bakeSeed,
  canBake,
  freshRound,
  goalMet,
  juryBake,
  minutes,
  slotsLeft,
  pickInsight,
  roundLost,
} from "./sim/campaign";
import {
  type FinaleResult,
  type KitchenId,
  type Level,
  type Protocol,
  type RingResult,
  type StampId,
  type StepId,
  INK_BUDGET,
  INK_COST,
  MAX_ROUNDS,
  PROBES_PER_ROUND,
  STEPS,
  kitchenById,
  probe,
  ringBake,
  stampsFor,
  starterProtocol,
  surpriseBake,
} from "./sim/franchise";
import { isRobust } from "./sim/bake";
import { play } from "./audio";
import type { ThemeId } from "./scene/theme";
import { type ScorePhase, type ScoreRow, getLeaderboard, isCloudConfigured, submitScore } from "./cloud";

/** The player's baker: colours for skin, hair and apron, and whether they wear the hat. */
export type HatKind = "toque" | "cap" | "beret" | "bandana" | "none";
export interface Avatar {
  skin: string;
  hair: string;
  apron: string;
  /** Clothes under the apron. */
  shirt: string;
  hat: HatKind;
  /** 0 short, 1 medium, 2 long. */
  hairLength: 0 | 1 | 2;
  /** 0 thin, 1 regular, 2 thick. */
  build: 0 | 1 | 2;
}
export const HATS: readonly { id: HatKind; name: string }[] = [
  { id: "toque", name: "Baker's hat" },
  { id: "cap", name: "Cap" },
  { id: "beret", name: "Beret" },
  { id: "bandana", name: "Headband" },
  { id: "none", name: "No hat" },
];
export const NAME_MAX = 18;
const NAME_FIRST = ["Maple", "Cocoa", "Sesame", "Pepper", "Hazel", "Ginger", "Clove", "Poppy", "Saffron", "Olive", "Basil", "Honey"] as const;
const NAME_LAST = ["Crumb", "Whisk", "Crust", "Dough", "Sprinkle", "Glaze", "Knead", "Toffee", "Praline", "Biscuit"] as const;
/** A stand-in baker name for one run, e.g. "Hazel Whisk 482": the number tells runs apart. */
export function genericName(): string {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)] as T;
  return `${pick(NAME_FIRST)} ${pick(NAME_LAST)} ${100 + Math.floor(Math.random() * 900)}`;
}
/** The name shown for the baker: the player's own, or this run's stand-in. */
export const bakerName = (s: { playerName: string; runName: string }) => s.playerName.trim() || s.runName;
const DEFAULT_AVATAR: Avatar = { skin: "#f1b98d", hair: "#5a3524", apron: "#8fae98", shirt: "#2f9c8a", hat: "toque", hairLength: 0, build: 1 };
// the swatch palette itself now lives in ./avatarChoices, so the sim can dress the jury from it too
export { AVATAR_CHOICES } from "./avatarChoices";

export type Screen =
  | "title"
  | "intro"
  | "roundIntro"
  | "classroom"
  | "kitchen"
  | "insight"
  | "jury"
  | "phase2Intro"
  | "map"
  | "visit"
  | "compare"
  | "seasonEnd"
  | "finale"
  | "end";
export type Station = "mix" | "spread" | "oven" | "baking" | "result";
export type Sheet = null | "notebook" | "baker" | "protocol" | "stamps" | "lecture" | "audio" | "leaderboard";

/** A result pop-up: congratulations after a success, encouragement after a miss. */
export interface Popup {
  tone: "win" | "retry";
  eyebrow: string;
  title: string;
  body: string;
  stats: { label: string; value: string }[];
  cta: string;
  /** A small animation in place of the icon. */
  art?: "cookbook";
}

export interface NoteEntry {
  id: number;
  round: number;
  oven: OvenKind;
  mix: Mix;
  dials: Dials;
  evenness: number;
  mean: number;
  note: string;
}

/** Must match BAKE_SECONDS in scene/Oven.tsx, the baker's errand at the oven. */
export const BAKE_MS = 10400;
export const RING_MS = 10400;
/** Bench: the player's own kitchen during Phase 2, with no slot limit. */
export const BENCH_ROUND = 3;

interface State {
  screen: Screen;
  classroomSession: ClassroomSession | null;
  classroomSlide: number;
  /** Queued classroom sessions (e.g. MEA + phase recap after the jury). */
  classroomQueue: ClassroomSession[];
  /** Where to go after the classroom queue is empty. */
  classroomResumeTo: Screen | null;
  /** Where "Continue" on the landing page leads; null when there is nothing to continue. */
  resumeTo: Screen | null;
  sheet: Sheet;
  popup: Popup | null;
  /** Which house recipe is the ideal mix of this playthrough. */
  recipe: number;
  avatar: Avatar;
  /** The name the player typed; empty when they gave none. */
  playerName: string;
  /** Stand-in name drawn for this run, used while playerName is empty. */
  runName: string;
  theme: ThemeId;
  sound: boolean;
  music: boolean;
  musicVol: number;
  soundVol: number;
  /** Total oven time used in Phase 1 (game-minute units; the Phase 1 tie-break). */
  timeUsed: number;
  phase: 1 | 2;
  attempt: number;
  rs: RoundState;
  station: Station;
  oven: OvenKind;
  mix: Mix;
  dials: Dials;
  evenness: number | null;
  lastTray: Tray | null;
  bakeStart: number;
  selectedPiece: number | null;
  notebook: NoteEntry[];
  jury: JuryResult | null;
  insight: Insight | null;
  bench: boolean;
  // phase 2
  protocol: Protocol;
  season: number;
  results: RingResult[];
  ringStart: number;
  probesLeft: number;
  findings: Partial<Record<KitchenId, string[]>>;
  visiting: KitchenId | null;
  probeNote: string | null;
  stamps: StampId[];
  finale: FinaleResult | null;
  // cloud leaderboard (sheet "leaderboard"; fetches go through src/game/cloud.ts)
  /** Which phase tab the board sheet shows. */
  boardTab: ScorePhase;
  /** Rows of the shown tab; empty until the first fetch lands. */
  boardRows: ScoreRow[];
  boardLoading: boolean;
  /** True when the last fetch failed or the cloud is not configured — warm offline note, never a blocker. */
  boardOffline: boolean;
  /** The newest score this run sent to the cloud board (null when none yet, or offline). */
  lastSubmitted: { phase: ScorePhase; name: string; score: number } | null;
}

interface Actions {
  go: (screen: Screen) => void;
  goTitle: () => void;
  resume: () => void;
  closePopup: () => void;
  outOfTime: () => void;
  setSheet: (sheet: Sheet) => void;
  setAvatar: (part: Partial<Avatar>) => void;
  setPlayerName: (name: string) => void;
  toggleSound: () => void;
  toggleMusic: () => void;
  setMusicVol: (v: number) => void;
  setSoundVol: (v: number) => void;
  newGame: () => void;
  beginRound: () => void;
  skipClassroom: () => void;
  advanceClassroom: () => void;
  setOven: (oven: OvenKind) => void;
  scoop: (ing: Ingredient, delta: number) => void;
  setDial: (dial: keyof Dials, value: number) => void;
  setEvenness: (v: number) => void;
  setStation: (s: Station) => void;
  selectPiece: (i: number | null) => void;
  bake: () => void;
  finishBake: () => void;
  restore: (entry: NoteEntry) => void;
  nextRound: () => void;
  callJury: () => void;
  afterJury: () => void;
  retryRound: () => void;
  startPhase2: () => void;
  setStep: (step: StepId, level: Level) => void;
  setProtocolDial: (dial: keyof Dials, value: number) => void;
  sendProtocol: () => void;
  finishRing: () => void;
  visit: (id: KitchenId | null) => void;
  useProbe: (step: StepId) => void;
  afterCompare: () => void;
  newSeason: () => void;
  toBench: () => void;
  runFinale: () => void;
  openBoard: (phase?: ScorePhase) => void;
  closeBoard: () => void;
  setBoardTab: (tab: ScorePhase) => void;
}

const initial: State = {
  screen: "title",
  classroomSession: null,
  classroomSlide: 0,
  classroomQueue: [],
  classroomResumeTo: null,
  resumeTo: null,
  sheet: null,
  popup: null,
  recipe: 0,
  avatar: DEFAULT_AVATAR,
  playerName: "",
  runName: genericName(),
  theme: "clay",
  sound: false,
  music: false,
  musicVol: 0.5,
  soundVol: 1,
  timeUsed: 0,
  phase: 1,
  attempt: 1,
  rs: freshRound(0),
  station: "mix",
  oven: "test",
  mix: { ...START_MIX },
  dials: { ...START_DIALS },
  evenness: null,
  lastTray: null,
  bakeStart: 0,
  selectedPiece: null,
  notebook: [],
  jury: null,
  insight: null,
  bench: false,
  protocol: starterProtocol(START_DIALS),
  season: 1,
  results: [],
  ringStart: 0,
  probesLeft: PROBES_PER_ROUND,
  findings: {},
  visiting: null,
  probeNote: null,
  stamps: [],
  finale: null,
  boardTab: "phase1",
  boardRows: [],
  boardLoading: false,
  boardOffline: false,
  lastSubmitted: null,
};

const clampDial = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
const firstStation = (oven: OvenKind): Station => (oven === "test" ? "mix" : "mix");
const defaultOven = (_round: number): OvenKind => "test";

/**
 * Fire-and-forget: post a finished phase's score to the cloud board, under the
 * run's baker name (the owner's name lock: one name for both phases). Never
 * awaited in the game path — a slow or absent cloud must never block play.
 */
const submitToBoard = (
  s: State,
  phase: ScorePhase,
  score: number,
  certified = false,
  extra: { timeUsed?: number; repro?: number } = {},
) => {
  const name = bakerName(s);
  void submitScore({ phase, name, score, attempts: s.attempt, certified, ...extra }).then((ok) => {
    if (ok) useGame.setState({ lastSubmitted: { phase, name, score: Math.round(score) } });
  });
};

export const useGame = create<State & Actions>()(
  persist(
    (set, get) => {
      /** Fetch the cloud board for one tab: loading → rows, or a warm offline flag. Never throws. */
      const fetchBoard = (tab: ScorePhase) => {
        set({ sheet: "leaderboard", boardTab: tab, boardLoading: true, boardOffline: false, boardRows: [] });
        if (!isCloudConfigured()) {
          set({ boardLoading: false, boardOffline: true });
          return;
        }
        void getLeaderboard(tab).then((rows) => {
          if (get().boardTab !== tab) return; // a newer tab already won the race; drop the stale answer
          set({ boardRows: rows ?? [], boardLoading: false, boardOffline: rows === null });
        });
      };
      return {
      ...initial,
      go: (screen) => {
        const s = get();
        // the only route into "end" is the passed grand final: submit the Phase 2 score once
        if (screen === "end" && s.finale?.passed) {
          // Owner ranking: Phase 2 rows carry the mean reproducibility of the
          // franchise comparisons as the tie-break behind the final fidelity.
          const certs = s.results.map((r) => r.cert?.reproducibility).filter((v): v is number => typeof v === "number");
          const repro = certs.length > 0 ? Math.round(certs.reduce((a, v) => a + v, 0) / certs.length) : undefined;
          submitToBoard(s, "phase2", s.finale.fidelity, true, repro === undefined ? {} : { repro });
          // queue the Phase-2 classroom recap before the certified ending
          if (!s.classroomQueue.includes("p2")) set({ classroomQueue: [...s.classroomQueue, ...AFTER_PHASE_2], classroomResumeTo: "end" });
        }
        const st = get();
        if (st.classroomQueue.length && (screen === "roundIntro" || screen === "phase2Intro" || screen === "end")) {
          set({ screen: "classroom", classroomSession: st.classroomQueue[0]!, classroomQueue: st.classroomQueue.slice(1), classroomSlide: 0 });
          return;
        }
        set({ screen, sheet: null });
      },
      goTitle: () => {
        const s = get();
        if (s.screen === "title" || s.station === "baking" || s.ringStart > 0) return;
        set({ resumeTo: s.screen === "intro" ? null : s.screen, screen: "title", sheet: null });
      },
      resume: () => {
        const to = get().resumeTo;
        const st = get();
        if (to && st.classroomQueue.length && to === "roundIntro") set({ screen: "classroom", classroomSession: st.classroomQueue[0]!, classroomQueue: st.classroomQueue.slice(1), classroomSlide: 0, resumeTo: null });
        else if (to) set({ screen: to, resumeTo: null });
      },
      setSheet: (sheet) => {
        play("ui-click");
        set({ sheet });
      },
      setAvatar: (part) => {
        play("ui-tick");
        set({ avatar: { ...get().avatar, ...part } });
      },
      toggleSound: () => set({ sound: !get().sound }),
      toggleMusic: () => set({ music: !get().music }),
      setMusicVol: (v) => set({ musicVol: v }),
      setSoundVol: (v) => set({ soundVol: v }),
      setPlayerName: (name) => set({ playerName: name.slice(0, NAME_MAX) }),
      closePopup: () => {
        play("ui-click");
        const s = get();
        if (s.classroomQueue.length) set({ popup: null, screen: "classroom" as const, classroomSession: s.classroomQueue[0]!, classroomQueue: s.classroomQueue.slice(1), classroomSlide: 0 });
        else set({ popup: null });
      },
      outOfTime: () => {
        const s = get();
        play("loss");
        set({
          insight: pickInsight(s.rs, null),
          screen: "insight",
          popup: {
            tone: "retry",
            eyebrow: `ROUND ${s.rs.round + 1} · OUT OF OVEN TIME`,
            title: "Not this time. You are closer than you think.",
            body: "The oven time ran out before the goal was met. Nothing is lost: your notebook kept every bake, and the round starts again with full oven time.",
            stats: [
              { label: "Bakes", value: String(s.rs.bakeCount) },
              { label: "Best small bake", value: String(Math.round(s.rs.testBest)) },
              { label: "Best tray", value: String(Math.round(s.rs.serviceBest)) },
            ],
            cta: "See what to change",
          },
        });
      },
      newGame: () => {
        // a new playthrough draws a different house recipe than the one before
        const before = get().recipe;
        const recipe = (before + 1 + Math.floor(Math.random() * (RECIPES.length - 1))) % RECIPES.length;
        setRecipe(recipe);
        set({ ...initial, recipe, avatar: get().avatar, playerName: get().playerName, runName: genericName(), sheet: "baker", sound: get().sound, music: get().music, musicVol: get().musicVol, soundVol: get().soundVol, screen: "intro" });
      },
      skipClassroom: () => {
        const s = get();
        if (s.screen !== "classroom") return;
        play("ui-click");
        if (s.classroomQueue.length) set({ classroomSession: s.classroomQueue[0]!, classroomQueue: s.classroomQueue.slice(1), classroomSlide: 0 });
        else set({ screen: s.classroomResumeTo ?? "roundIntro", classroomSession: null, classroomSlide: 0, classroomQueue: [], classroomResumeTo: null, sheet: null });
      },
      advanceClassroom: () => {
        const s = get();
        if (s.screen !== "classroom" || !s.classroomSession) return;
        if (s.classroomSlide + 1 >= CLASSROOM_SLIDES[s.classroomSession].length) s.skipClassroom();
        else set({ classroomSlide: s.classroomSlide + 1 });
      },
      beginRound: () => {
        const { rs } = get();
        set({ screen: "kitchen", station: "mix", oven: defaultOven(rs.round), lastTray: null, selectedPiece: null });
      },
      setOven: (oven) => {
        const s = get();
        if (s.station === "baking") return;
        if (!s.bench && !ROUNDS[s.rs.round]?.ovens.includes(oven)) return;
        play("ui-click");
        set({ oven, station: firstStation(oven), lastTray: null, selectedPiece: null });
      },
      scoop: (ing, delta) => {
        const mix = { ...get().mix };
        const next = Math.min(MAX_SCOOPS, Math.max(0, mix[ing] + delta));
        if (next === mix[ing]) return;
        mix[ing] = next;
        play("ui-tick");
        set({ mix });
      },
      setDial: (dial, value) => set({ dials: { ...get().dials, [dial]: clampDial(value) } }),
      setEvenness: (v) => {
        play("tray-land");
        set({ evenness: Math.round(v) });
      },
      setStation: (station) => {
        play("ui-click");
        set({ station, selectedPiece: null });
      },
      selectPiece: (selectedPiece) => set({ selectedPiece }),
      bake: () => {
        const s = get();
        if (s.station === "baking") return;
        if (!s.bench && !canBake(s.rs, s.oven)) return;
        const evenness = s.oven === "test" ? 100 : (s.evenness ?? 50);
        const tray = runBake({ oven: s.oven, mix: s.mix, evenness, dials: s.dials, seed: bakeSeed(s.attempt, s.rs) });
        play("oven-start");
        // Phase-1 leaderboard tie-break: every bake spends oven time (bench tinkering is free, like the round itself).
        const spent = s.bench ? s.timeUsed : s.timeUsed + OVEN_COST[s.oven];
        set({ lastTray: tray, station: "baking", bakeStart: Date.now(), selectedPiece: null, timeUsed: spent });
      },
      finishBake: () => {
        const s = get();
        if (s.station !== "baking" || !s.lastTray) return;
        const tray = s.lastTray;
        const evenness = tray.oven === "test" ? 100 : (s.evenness ?? 50);
        const rs = afterBake(s.rs, tray, evenness);
        if (s.bench) rs.slotsUsed = 0;
        const blind = tray.oven === "competition";
        const entry: NoteEntry = {
          id: s.notebook.length + 1,
          round: s.rs.round,
          oven: tray.oven,
          mix: { ...s.mix },
          dials: { ...s.dials },
          evenness,
          mean: Math.round(tray.mean),
          note: blind ? "No window, no notes." : tray.advice.text,
        };
        play("oven-ding");
        set({ rs, station: "result", notebook: [...s.notebook, entry] });
      },
      restore: (entry) => {
        play("ui-click");
        set({ mix: { ...entry.mix }, dials: { ...entry.dials }, sheet: null, station: "mix", lastTray: null });
      },
      nextRound: () => {
        const s = get();
        if (!goalMet(s.rs) || s.rs.round >= 2) return;
        play("win");
        set({
          rs: freshRound(s.rs.round + 1),
          classroomSession: null,
          classroomSlide: 0,
          classroomQueue: classroomAfter(s.rs.round) ? [classroomAfter(s.rs.round)!] : [],
          classroomResumeTo: classroomAfter(s.rs.round) ? "roundIntro" : null,
          screen: "roundIntro",
          lastTray: null,
          station: "mix",
          evenness: s.evenness,
          popup: {
            tone: "win",
            eyebrow: "LEVEL UP",
            title: `Round ${s.rs.round + 1} complete!`,
            body: `Well baked. Round ${s.rs.round + 2} is open, with fresh oven time and everything you wrote in your notebook.`,
            stats: [
              { label: "Best score", value: String(Math.round(s.rs.round === 0 ? s.rs.testBest : s.rs.serviceBest)) },
              { label: "Bakes", value: String(s.rs.bakeCount) },
              { label: "Oven time left", value: `${minutes(slotsLeft(s.rs))} min` },
            ],
            cta: `On to round ${s.rs.round + 2}`,
          },
        });
      },
      callJury: () => {
        const s = get();
        const jury = juryBake(s.mix, s.evenness ?? 50, s.dials, s.attempt + s.season * 100);
        play("jury-score");
        set({ jury, screen: "jury" });
      },
      afterJury: () => {
        const s = get();
        if (!s.jury) return;
        if (s.jury.passed) {
          play("win");
          if (s.bench) {
            set({
              bench: false,
              screen: "map",
              season: s.season + 1,
              results: [],
              probesLeft: PROBES_PER_ROUND,
              protocol: { ...s.protocol, dials: { ...s.dials } },
              jury: null,
              popup: {
                tone: "win",
                eyebrow: "BACK FROM THE BENCH",
                title: "The recipe is sturdier now.",
                body: "The jury's three re-bakes held up. A new season starts on the map: send the kitchens a fresh card.",
                stats: [{ label: "Jury average", value: String(Math.round(s.jury.mean)) }],
                cta: "Back to the map",
              },
            });
          } else {
            // Phase 1 complete: the run's jury score goes to the cloud board (fire-and-forget)
            submitToBoard(s, "phase1", Math.round(s.jury.mean), false, { timeUsed: s.timeUsed });
            set({
              screen: "phase2Intro",
              classroomSession: null,
              classroomSlide: 0,
              classroomQueue: [...AFTER_PHASE_1],
              classroomResumeTo: "phase2Intro",
              popup: {
                tone: "win",
                eyebrow: "PHASE 1 COMPLETE",
                title: "Congratulations! A recipe, not a fluke.",
                body: "The jury baked your written recipe three times and it held up every time. You have levelled up: the franchise map is now open.",
                stats: [
                  { label: "Jury average", value: String(Math.round(s.jury.mean)) },
                  { label: "Needed", value: String(70) },
                  { label: "Attempts", value: String(s.attempt) },
                ],
                cta: "What comes next?",
                art: "cookbook",
              },
            });
          }
        } else if (s.bench) set({ screen: "kitchen", station: "mix", jury: null, lastTray: null });
        else {
          const insight = pickInsight(s.rs, s.jury);
          play(insight.kind === "champion" || insight.kind === "gambler" || insight.kind === "crowded" ? `insight-${insight.kind}` : "loss");
          set({
            insight,
            screen: "insight",
            popup: {
              tone: "retry",
              eyebrow: "THE JURY · NOT YET",
              title: "So close. One more round at the ovens.",
              body: "The three re-bakes did not average 70 yet. That is how good recipes are made: your notebook kept every bake, and the round starts again with full oven time.",
              stats: [
                { label: "Jury average", value: String(Math.round(s.jury.mean)) },
                { label: "Needed", value: String(70) },
              ],
              cta: "See what to change",
            },
          });
        }
      },
      retryRound: () => {
        const s = get();
        set({
          attempt: s.attempt + 1,
          rs: freshRound(s.rs.round),
          screen: "kitchen",
          station: "mix",
          lastTray: null,
          jury: null,
          insight: null,
          oven: defaultOven(s.rs.round),
        });
      },
      startPhase2: () => {
        const s = get();
        set({
          phase: 2,
          screen: "map",
          protocol: starterProtocol(s.dials),
          season: 1,
          results: [],
          probesLeft: PROBES_PER_ROUND,
          findings: {},
          visiting: null,
          finale: null,
          bench: false,
        });
      },
      setStep: (step, level) => {
        const p = get().protocol;
        const steps = { ...p.steps, [step]: level };
        const ink = STEPS.reduce((sum, id) => sum + INK_COST[steps[id]], 0);
        if (ink > INK_BUDGET) return;
        play("ui-click");
        set({ protocol: { ...p, steps } });
      },
      setProtocolDial: (dial, value) => {
        const p = get().protocol;
        set({ protocol: { ...p, dials: { ...p.dials, [dial]: clampDial(value) } } });
      },
      sendProtocol: () => {
        const s = get();
        if (s.results.length >= MAX_ROUNDS || s.ringStart > 0) return;
        const result = ringBake(s.mix, s.protocol, s.season);
        const stamps = Array.from(new Set([...s.stamps, ...stampsFor(s.protocol, result.cert)]));
        play("card-sent");
        set({ results: [...s.results, result], stamps, ringStart: Date.now(), sheet: null, screen: "map", visiting: null });
      },
      finishRing: () => {
        if (get().ringStart === 0) return;
        play(get().results.at(-1)?.cert.certified ? "certify" : "map-arrives");
        const s = get();
        const last = s.results.at(-1);
        const stats = last
          ? [
              { label: "Reproducibility", value: String(last.cert.reproducibility) },
              { label: "Fidelity", value: String(last.cert.fidelity) },
              { label: "Needed", value: "70 each" },
            ]
          : [];
        const left = MAX_ROUNDS - s.results.length;
        set({
          ringStart: 0,
          screen: "compare",
          probesLeft: PROBES_PER_ROUND,
          popup: last?.cert.certified
            ? {
                tone: "win",
                eyebrow: `COMPARISON ${s.results.length} · CERTIFIED`,
                title: "Congratulations! Your recipe travels.",
                body: "All four kitchens baked the same tray from your card. One last test is waiting: a kitchen you have never seen.",
                stats,
                cta: "Look at the trays",
              }
            : {
                tone: "retry",
                eyebrow: `COMPARISON ${s.results.length} OF ${MAX_ROUNDS}`,
                title: left > 0 ? "Not certified yet. Keep going!" : "Not certified this season.",
                body:
                  left > 0
                    ? `The trays still differ between kitchens. Compare them, visit the kitchen that is furthest off and sharpen the card. ${left} comparison${left > 1 ? "s" : ""} left this season.`
                    : "The trays still differ between kitchens. Everything you found out stays with you for the next season.",
                stats,
                cta: "Look at the trays",
              },
        });
      },
      visit: (id) => {
        play("ui-click");
        set({ visiting: id, screen: id ? "visit" : "map", probeNote: null });
      },
      useProbe: (step) => {
        const s = get();
        if (!s.visiting || s.probesLeft <= 0) return;
        const k = kitchenById(s.visiting);
        const r = probe(k, step);
        const findings = { ...s.findings };
        if (r.hit) findings[k.id] = Array.from(new Set([...(findings[k.id] ?? []), r.text]));
        play(r.hit ? "drift-found" : "drift-miss");
        set({ probesLeft: s.probesLeft - 1, findings, probeNote: r.text });
      },
      afterCompare: () => {
        const s = get();
        const last = s.results[s.results.length - 1];
        if (!last) return;
        if (last.cert.certified) set({ screen: "finale", finale: null });
        else if (s.results.length >= MAX_ROUNDS) set({ screen: "seasonEnd" });
        else set({ screen: "map" });
      },
      newSeason: () => set({ season: get().season + 1, results: [], probesLeft: PROBES_PER_ROUND, screen: "map" }),
      toBench: () => {
        const s = get();
        set({
          bench: true,
          rs: freshRound(BENCH_ROUND),
          screen: "kitchen",
          station: "mix",
          oven: "test",
          lastTray: null,
          dials: { ...s.protocol.dials },
          jury: null,
        });
      },
      runFinale: () => {
        const s = get();
        const finale = surpriseBake(s.mix, s.protocol, s.season);
        play(finale.passed ? "grand-final" : "loss");
        set({
          finale,
          popup: finale.passed
            ? {
                tone: "win",
                eyebrow: "THE GRAND FINAL",
                title: "It worked in a kitchen you never saw!",
                body: "Mei baked from your card alone and her tray matches yours. That is a certified recipe.",
                stats: [
                  { label: "Fidelity", value: String(finale.fidelity) },
                  { label: "Needed", value: "70" },
                ],
                cta: "See the result",
              }
            : {
                tone: "retry",
                eyebrow: "THE GRAND FINAL",
                title: "Almost. The new kitchen tripped it up.",
                body: "Your card worked for four kitchens but not yet for a fifth. Make the steps less tied to one kitchen's equipment and send it again.",
                stats: [
                  { label: "Fidelity", value: String(finale.fidelity) },
                  { label: "Needed", value: "70" },
                ],
                cta: "See the result",
              },
        });
      },
      openBoard: (phase) => {
        play("ui-click");
        fetchBoard(phase ?? get().boardTab);
      },
      closeBoard: () => set({ sheet: null }),
      setBoardTab: (tab) => {
        if (tab === get().boardTab) return;
        fetchBoard(tab);
      },
      };
    },
    {
      name: "benchbake-3d-v2",
      partialize: (s) => {
        const keys = Object.keys(initial) as (keyof State)[];
        const saved = Object.fromEntries(keys.map(key=>[key,s[key]]));
        saved['sheet']=null; saved['popup']=null; saved['bakeStart']=0; saved['ringStart']=0; saved['selectedPiece']=null;
        saved['boardRows']=[]; saved['boardLoading']=false; saved['boardOffline']=false; saved['lastSubmitted']=null;
        return saved;
      },
      merge: (saved, current) => {
        const s = { ...current, ...(saved as Partial<State>) };
        setRecipe(s.recipe);
        s.theme = "clay"; // Clay Kitchen is the only look
        // saves from before the wider baker choices lack the new parts
        s.avatar = { ...DEFAULT_AVATAR, ...s.avatar, hat: typeof s.avatar?.hat === "string" ? s.avatar.hat : s.avatar?.hat === false ? "none" : "toque" };
        if (s.station === "baking") {
          s.station = s.lastTray ? "result" : "mix";
          if(s.lastTray) s.rs=afterBake(s.rs,s.lastTray,s.evenness??50);
        }
        // every visit opens on the landing page; "Continue" leads back to where the player was
        if (s.screen !== "title") {
          s.resumeTo = s.screen === "intro" ? null : s.screen;
          s.screen = "title";
        }
        return s;
      },
    },
  ),
);

export const slotCost = (oven: OvenKind) => OVEN_COST[oven];
export const recipeIsRobust = () => isRobust(useGame.getState().mix);
export { goalMet, roundLost, canBake };
