import { describe, expect, it } from "vitest";
import { BAKE_MS, RING_MS } from "@/game/store";
import { BAKE_SECONDS, STEP, doorOpenAt } from "@/game/scene/Oven";

describe("the oven door choreography", () => {
  it("keeps the door open throughout loading and unloading", () => {
    expect(doorOpenAt(STEP.arrive)).toBe(1);
    expect(doorOpenAt(STEP.inside)).toBe(1);
    expect(doorOpenAt(STEP.pull)).toBe(1);
    expect(doorOpenAt(STEP.out)).toBe(1);
  });
  it("closes for baking and after the tray is returned", () => {
    expect(doorOpenAt(STEP.shut)).toBe(0);
    expect(doorOpenAt((STEP.shut + STEP.reopen) / 2)).toBe(0);
    expect(doorOpenAt(1)).toBe(0);
    expect(doorOpenAt(-1)).toBe(0);
  });
  it("uses the same complete action timeline in the solo and franchise kitchens", () => {
    expect(BAKE_MS).toBe(BAKE_SECONDS * 1000);
    expect(RING_MS).toBe(BAKE_MS);
    const steps = Object.values(STEP);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]!);
  });
});