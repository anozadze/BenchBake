import { create } from "zustand";
import { persist } from "zustand/middleware";
import { type Dials, type Ingredient, type Mix, type OvenKind, type Tray, MAX_SCOOPS, START_DIALS, START_MIX, runBake } from "./sim/bake";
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

export type Screen =
  | "title"
  | "intro"
  | "roundIntro"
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
export type Sheet = null | "notebook" | "looks" | "protocol" | "stamps";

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

export const BAKE_MS = 6000;
export const RING_MS = 6000;
/** Bench: the player's own kitchen during Phase 2, with no slot limit. */
export const BENCH_ROUND = 3;

interface State {
  screen: Screen;
  /** Where "Continue" on the landing page leads; null when there is nothing to continue. */
  resumeTo: Screen | null;
  sheet: Sheet;
  theme: ThemeId;
  sound: boolean;
  music: boolean;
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
}

interface Actions {
  go: (screen: Screen) => void;
  goTitle: () => void;
  resume: () => void;
  setSheet: (sheet: Sheet) => void;
  setTheme: (theme: ThemeId) => void;
  toggleSound: () => void;
  toggleMusic: () => void;
  newGame: () => void;
  beginRound: () => void;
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
}

const initial: State = {
  screen: "title",
  resumeTo: null,
  sheet: null,
  theme: "clay",
  sound: false,
  music: false,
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
};

const clampDial = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
const firstStation = (oven: OvenKind): Station => (oven === "test" ? "mix" : "mix");
const defaultOven = (_round: number): OvenKind => "test";

export const useGame = create<State & Actions>()(
  persist(
    (set, get) => ({
      ...initial,
      go: (screen) => set({ screen, sheet: null }),
      goTitle: () => {
        const s = get();
        if (s.screen === "title" || s.station === "baking" || s.ringStart > 0) return;
        set({ resumeTo: s.screen === "intro" ? null : s.screen, screen: "title", sheet: null });
      },
      resume: () => {
        const to = get().resumeTo;
        if (to) set({ screen: to, resumeTo: null });
      },
      setSheet: (sheet) => {
        play("ui-click");
        set({ sheet });
      },
      setTheme: (theme) => set({ theme }),
      toggleSound: () => set({ sound: !get().sound }),
      toggleMusic: () => set({ music: !get().music }),
      newGame: () => set({ ...initial, theme: get().theme, sound: get().sound, music: get().music, screen: "intro" }),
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
        set({ lastTray: tray, station: "baking", bakeStart: Date.now(), selectedPiece: null });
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
        if (!goalMet(s.rs)) return;
        play("win");
        set({ rs: freshRound(s.rs.round + 1), screen: "roundIntro", lastTray: null, station: "mix", evenness: s.evenness });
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
            });
          } else set({ screen: "phase2Intro" });
        } else if (s.bench) set({ screen: "kitchen", station: "mix", jury: null, lastTray: null });
        else {
          const insight = pickInsight(s.rs, s.jury);
          play(insight.kind === "champion" || insight.kind === "gambler" || insight.kind === "crowded" ? `insight-${insight.kind}` : "loss");
          set({ insight, screen: "insight" });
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
        set({ ringStart: 0, screen: "compare", probesLeft: PROBES_PER_ROUND });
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
        set({ finale });
      },
    }),
    {
      name: "benchbake-3d-v1",
      partialize: (s) => {
        const keys = Object.keys(initial) as (keyof State)[];
        const saved = Object.fromEntries(keys.map(key=>[key,s[key]]));
        saved['sheet']=null; saved['bakeStart']=0; saved['ringStart']=0; saved['selectedPiece']=null;
        return saved;
      },
      merge: (saved, current) => {
        const s = { ...current, ...(saved as Partial<State>) };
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
