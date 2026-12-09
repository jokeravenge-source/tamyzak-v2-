import { describe, expect, it } from "vitest";
import { GALAXY_PLOTS } from "./catalog";
import { BRIDGE_ROW, DEFAULT_LANDING, islandCell, landingAt, riverCenter, walkOnIsland } from "./islandLayout";
import { DECOR, DECOR_SLOTS } from "./shop";

describe("galaxy island layout", () => {
  it("keeps saved building and decor sites on dry ground", () => {
    for (const site of [...GALAXY_PLOTS, ...DECOR_SLOTS]) {
      expect(islandCell(site.x, site.z), "site " + site.id).toMatchObject({ water: false, lot: true });
    }
  });

  it("connects every landing approach with all building and fountain sites occupied", () => {
    const obstacles = [...GALAXY_PLOTS, ...DECOR_SLOTS.map(site => ({ ...site, radius: DECOR.plaza.radius }))];
    const path = [DEFAULT_LANDING];
    const visited = new Set([DEFAULT_LANDING.x + ":" + DEFAULT_LANDING.z]);
    for (let i = 0; i < path.length; i++) {
      const current = path[i];
      for (const [x, z] of [[.5, 0], [-.5, 0], [0, .5], [0, -.5]]) {
        const next = walkOnIsland(current, { x: current.x + x, z: current.z + z }, obstacles);
        const key = next.x + ":" + next.z;
        if (visited.has(key)) continue;
        visited.add(key);
        path.push(next);
      }
    }
    for (const plot of GALAXY_PLOTS) {
      const landing = landingAt(plot.id);
      expect(visited.has(landing.x + ":" + landing.z), "plot " + plot.id).toBe(true);
    }
  });

  it("walks over the bridge and blocks entry into the stream and off the island", () => {
    const x = riverCenter(BRIDGE_ROW);
    const bridge = { x, z: BRIDGE_ROW };
    expect(walkOnIsland({ x: x - 1, z: BRIDGE_ROW }, bridge, [])).toBe(bridge);
    expect(walkOnIsland(bridge, { x, z: BRIDGE_ROW + 1 }, [])).toBe(bridge);
    const cliff = { x: 0, z: -17 };
    expect(walkOnIsland(cliff, { x: 0, z: -20 }, [])).toBe(cliff);
  });
});
