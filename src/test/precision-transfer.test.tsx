import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { type Tray, idealMix, runBake, setRecipe } from "@/game/sim/bake";
import { certify, KITCHENS } from "@/game/sim/franchise";
import { useGame } from "@/game/store";
import { Investigation } from "@/game/ui/Investigation";
import { LectureNotes } from "@/game/ui/LectureNotes";
import { GameplayTutorial } from "@/game/ui/GameplayTutorial";

afterEach(() => { cleanup(); setRecipe(0); });
const bake = (heat = 60, fan = 80, steam = 64) => runBake({ oven: "competition", mix: idealMix(), evenness: 100, dials: { heat, fan, steam }, seed: 1 });
const tray = (scores: number[], robust = true): Tray => ({ ...bake(), robust, mean: scores.reduce((a,b) => a+b,0) / scores.length, pieces: scores.map((score,i) => ({ row: 0, col: i, score, fault: "none", note: "", edge: false })) });

describe("precision and transferable averages", () => {
  it("small heat errors cost points even inside the fault-free window", () => {
    setRecipe(0);
    const close = bake();
    const off = bake(62);
    expect(off.pieces.every(p => p.fault === "none")).toBe(true);
    expect(off.mean).toBeLessThan(close.mean);
    expect(off.mean).toBeLessThan(100);
  });
  it("small fan differences affect the score", () => {
    expect(bake(60,75).mean).toBeLessThan(bake().mean);
  });
  it("small steam errors cost points before any crust fault appears", () => {
    const off = bake(60,80,60);
    expect(off.pieces.every(p => p.fault === "none")).toBe(true);
    expect(off.mean).toBeLessThan(bake().mean);
  });
  it("compares tray averages, not matching individual piece positions", () => {
    const c = certify(tray([80,100]), [tray([100,80]),tray([80,100])]);
    expect(c.reproducibility).toBe(100);
    expect(c.fidelity).toBe(100);
    expect(c.certified).toBe(true);
  });
  it("does not certify a fragile reference even when all averages match", () => {
    expect(certify(tray([90],false),[tray([90]),tray([90])]).certified).toBe(false);
  });
  it("does not certify matching bad trays or hide one low kitchen in a good group average", () => {
    expect(certify(tray([69]),[tray([69]),tray([69])]).certified).toBe(false);
    expect(certify(tray([72]),[tray([69]),tray([75])]).certified).toBe(false);
  });
});

describe("evidence-led investigations", () => {
  it("a successful probe reveals the cause and exact protocol step without changing settings", () => {
    useGame.getState().newGame();
    useGame.getState().visit("corner");
    const before = useGame.getState().protocol;
    render(<Investigation kitchen={KITCHENS[0]!}/>);
    fireEvent.click(screen.getByRole("button", {name: /Oven thermometer/}));
    expect(screen.getByText("What to change next")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", {name: "Edit Heat → Transferable"}));
    expect(useGame.getState().sheet).toBe("protocol");
    expect(useGame.getState().protocol).toEqual(before);
    expect(useGame.getState().probesLeft).toBe(2);
  });
  it("a miss explains what was ruled out and reveals no unfounded fix", () => {
    useGame.getState().newGame();
    useGame.getState().visit("corner");
    render(<Investigation kitchen={KITCHENS[0]!}/>);
    fireEvent.click(screen.getByRole("button", {name: /Stopwatch/}));
    expect(screen.queryByText("What to change next")).toBeNull();
    expect(screen.getByText(/The cause lies elsewhere/)).toBeTruthy();
  });
  it("opening lecture notes does not alter play or the recipe", () => {
    useGame.getState().newGame();
    const before = useGame.getState();
    useGame.getState().setSheet("lecture");
    render(<LectureNotes/>);
    expect(screen.getByRole("heading", {name:"Why am I playing this?"})).toBeTruthy();
    expect(useGame.getState().mix).toEqual(before.mix);
    expect(useGame.getState().rs).toEqual(before.rs);
    expect(useGame.getState().screen).toBe(before.screen);
  });
});


describe("guided interface preview", () => {
  it("shows the different stations and restores the round, recipe and oven after completing the tour", () => {
    useGame.getState().newGame();
    useGame.getState().setSheet(null);
    const before=useGame.getState();
    const view=render(<GameplayTutorial guided onFinish={() => useGame.getState().go("roundIntro")}/>);
    for(let i=0;i<10;i++)fireEvent.click(screen.getByRole("button",{name:"Next"}));
    fireEvent.click(screen.getByRole("button",{name:"Let’s bake"}));
    view.unmount();
    const after=useGame.getState();
    expect(after.screen).toBe("roundIntro");
    expect(after.rs).toEqual(before.rs);
    expect(after.mix).toEqual(before.mix);
    expect(after.dials).toEqual(before.dials);
    expect(after.oven).toEqual(before.oven);
    expect(after.station).toBe("mix");
    expect(after.lastTray).toBeNull();
  });
  it("skipping from the tray-preview step spends no time and restores the chosen oven", () => {
    useGame.getState().newGame();
    const before=useGame.getState();
    const view=render(<GameplayTutorial guided onFinish={() => useGame.getState().go("roundIntro")}/>);
    for(let i=0;i<6;i++)fireEvent.click(screen.getByRole("button",{name:"Next"}));
    expect(useGame.getState().lastTray).not.toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Skip tutorial"}));
    view.unmount();
    expect(useGame.getState().rs).toEqual(before.rs);
    expect(useGame.getState().oven).toBe(before.oven);
    expect(useGame.getState().lastTray).toBeNull();
  });
});
