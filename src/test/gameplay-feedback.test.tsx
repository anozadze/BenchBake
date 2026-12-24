import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BakeResultActions } from "@/game/ui/BakeResultActions";
import { GameplayTutorial } from "@/game/ui/GameplayTutorial";
import { useGame } from "@/game/store";
import { freshRound, roundDef } from "@/game/sim/campaign";

afterEach(cleanup);

describe("refining a bake", () => {
  it("keeps a successful round open and preserves recipe, notes and oven time", () => {
    useGame.getState().newGame();
    const rs = { ...freshRound(0), testBest: 100, slotsUsed: 1 };
    useGame.setState({ screen: "kitchen", station: "result", sheet: null, rs });
    const before = useGame.getState();
    render(<BakeResultActions/>);
    const refine = screen.getByRole("button", { name: "Refine this bake" });
    const finish = screen.getByRole("button", { name: "Finish round" });
    expect(refine.compareDocumentPosition(finish) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(refine);
    const after = useGame.getState();
    expect(after.station).toBe("mix");
    expect(after.screen).toBe("kitchen");
    expect(after.rs).toEqual(rs);
    expect(after.mix).toEqual(before.mix);
    expect(after.dials).toEqual(before.dials);
    expect(after.notebook).toEqual(before.notebook);
    expect(after.popup).toBeNull();
  });

  it("requires the separate finish action to advance a successful round", () => {
    useGame.getState().newGame();
    useGame.setState({ rs: { ...freshRound(0), testBest: 100 }, sheet: null });
    render(<BakeResultActions/>);
    fireEvent.click(screen.getByRole("button", { name: "Finish round" }));
    expect(useGame.getState().rs.round).toBe(1);
    expect(useGame.getState().screen).toBe("roundIntro");
  });

  it("does not offer another bake when no oven can be afforded", () => {
    useGame.getState().newGame();
    useGame.setState({ rs: { ...freshRound(0), slotsUsed: roundDef(0).budget }, sheet: null });
    render(<BakeResultActions/>);
    expect(screen.getByRole("button", { name: "Refine this bake" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Out of oven time — what now?" }));
    expect(useGame.getState().screen).toBe("insight");
  });
});

describe("new-game tutorial", () => {
  it("every restart opens onboarding after customization, and skipping goes to the round introduction", () => {
    for (let i = 0; i < 2; i++) {
      useGame.getState().newGame();
      expect(useGame.getState().sheet).toBe("baker");
      expect(useGame.getState().screen).toBe("intro");
      useGame.getState().setSheet(null);
      const view = render(<GameplayTutorial onFinish={() => useGame.getState().go("roundIntro")}/>);
      fireEvent.click(screen.getByRole("button", { name: "Skip tutorial" }));
      expect(useGame.getState().screen).toBe("roundIntro");
      view.unmount();
    }
  });

  it("allows moving back and completing all steps without changing the game or spending oven time", () => {
    useGame.getState().newGame();
    useGame.getState().setSheet(null);
    const before = useGame.getState();
    render(<GameplayTutorial onFinish={() => useGame.getState().go("roundIntro")}/>);
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("button", { name: "Back" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    for (let i = 0; i < 10; i++) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Let’s bake" }));
    const after = useGame.getState();
    expect(after.screen).toBe("roundIntro");
    expect(after.rs).toEqual(before.rs);
    expect(after.mix).toEqual(before.mix);
    expect(after.notebook).toEqual(before.notebook);
  });
});