import { describe, expect, it } from "vitest";
import { colonyPriority, colonyResources } from "./survival";

describe("study galaxy survival", () => {
  it("credits only completed 15-minute blocks", () => {
    expect(colonyResources(899, {}).supply).toBe(0);
    expect(colonyResources(900, {}).supply).toBe(1);
  });
  it("requires built structures and sufficient power", () => {
    expect(colonyResources(0, {greenhouse: 1}).active.greenhouse).toBe(false);
    expect(colonyResources(0, {solar: 2, greenhouse: 1}).active.greenhouse).toBe(true);
    expect(colonyResources(0, {solar: 2, greenhouse: 1}).levels.food).toBeGreaterThan(colonyResources(0, {}).levels.food);
  });
  it("allocates power without overdrawing and prioritizes survival", () => {
    const s = colonyResources(0, {beacon: 1, solar: 2, habitat: 3, greenhouse: 4, relay: 5, telescope: 6, shuttle: 7});
    expect(s.remaining).toBeGreaterThanOrEqual(0);
    expect(s.demand + s.remaining).toBe(s.generation);
    expect(s.active.habitat).toBe(true);
    expect(s.active.greenhouse).toBe(true);
  });
  it("caps readiness and research; deterministic with no offline decay", () => {
    const placements = {solar: 2, habitat: 3, greenhouse: 4} as const;
    const s = colonyResources(10000000, placements);
    expect(s.research).toBe(5);
    expect(Object.values(s.levels).every(x => x >= 0 && x <= 100)).toBe(true);
    expect(colonyResources(10000000, placements)).toEqual(s);
  });

  it("points players to power first, then to a building that helps their lowest system", () => {
    const placements = { beacon: 7, habitat: 4 } as const;
    const unlocked = ["solar", "greenhouse"] as const;
    expect(colonyPriority(colonyResources(0, placements), placements, unlocked))
      .toEqual({ need: "energy", item: "solar", action: "build" });
    const powered = { ...placements, solar: 6 } as const;
    expect(colonyPriority(colonyResources(0, powered), powered, unlocked))
      .toEqual({ need: "food", item: "greenhouse", action: "build" });
    const supported = { ...powered, greenhouse: 5 } as const;
    expect(colonyPriority(colonyResources(27000, supported), supported, unlocked)).toBeNull();
  });
});
