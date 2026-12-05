import { GALAXY_PLOTS, type GalaxyPlot, type GalaxyPosition } from "./catalog";
import { DECOR_SLOTS } from "./shop";

export const BRIDGE_ROW = 6;
export const ISLAND_BOUNDS = { minX: -24, maxX: 24, minZ: -19, maxZ: 19 };

export function voxelRandom(x: number, z: number, seed: number) {
  let hash = Math.imul(x + seed, 0x45d9f3b) ^ Math.imul(z + 503, 0x119de1f3);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

export function riverCenter(z: number) {
  return Math.round(4.1 + Math.sin(z * .39) * 1.5 - z * .27);
}

const terrace = (z: number) => z <= -7 ? 4 : z <= 6 ? 2 : 0;
const stairHeight = (z: number) => z >= -7 && z <= -3 ? 4 - (z + 7) * .5
  : z >= 6 && z <= 10 ? 2 - (z - 6) * .5 : terrace(z);
const contains = (point: GalaxyPosition, x: number, z: number, radius: number) =>
  Math.abs(x - point.x) <= radius && Math.abs(z - point.z) <= radius;

function roadAt(x: number, z: number) {
  const eastSpine = z > BRIDGE_ROW ? 8 : 10;
  if (z >= -14 && z <= 13 && (Math.abs(x + 6) <= 1 || Math.abs(x - eastSpine) <= 1)) return true;
  if (z === BRIDGE_ROW && x >= -7 && x <= 11) return true;
  return GALAXY_PLOTS.some(plot => {
    const spine = plot.x > 5 ? eastSpine : -6;
    return Math.abs(z - plot.z - 3) <= 1 && x >= Math.min(plot.x, spine) && x <= Math.max(plot.x, spine);
  });
}

export type IslandCell = GalaxyPosition & {
  height: number;
  bottom: number;
  road: boolean;
  water: boolean;
  bridge: boolean;
  lot: boolean;
};

function buildIsland() {
  const cells = new Map<string, IslandCell>();
  for (let z = ISLAND_BOUNDS.minZ; z <= ISLAND_BOUNDS.maxZ; z++) {
    for (let x = ISLAND_BOUNDS.minX; x <= ISLAND_BOUNDS.maxX; x++) {
      const angle = Math.atan2(z / 18, x / 23);
      const edge = Math.hypot(x / 23, z / 18) - Math.sin(angle * 5 + .4) * .035 - Math.sin(angle * 9) * .022;
      if (edge > 1) continue;
      const plot = GALAXY_PLOTS.find(site => contains(site, x, z, 2));
      const lot = !!plot || DECOR_SLOTS.some(site => contains(site, x, z, 1));
      const road = !plot && roadAt(x, z);
      const water = !plot && z >= -14 && Math.abs(x - riverCenter(z)) <= 1;
      const bridge = water && z === BRIDGE_ROW;
      const rock = voxelRandom(x, z, 513);
      let height = plot ? terrace(plot.z) : road || water ? stairHeight(z) : terrace(z);
      if (water) height -= 1.15;
      else if (!plot && !road && !lot) height += edge > .83 ? -.5 : rock > .72 ? .5 : 0;
      const bottom = -Math.round(3.5 + (1 - edge) * 8 + rock * 1.6);
      cells.set(`${x},${z}`, { x, z, height, bottom, road, water, bridge, lot });
    }
  }
  return cells;
}

const cells = buildIsland();
export const ISLAND_CELLS = Array.from(cells.values());
export const DEFAULT_LANDING: GalaxyPosition = { x: -4, z: BRIDGE_ROW };

export function islandCell(x: number, z: number) {
  return cells.get(`${Math.round(x)},${Math.round(z)}`);
}

export function groundHeight({ x, z }: GalaxyPosition) {
  const cell = islandCell(x, z);
  return cell?.bridge ? stairHeight(cell.z) + .15 : cell?.height ?? 0;
}

export function hasLandscapeTree(cell: IslandCell, seed: number) {
  const { x, z, road, water, lot } = cell;
  return !road && !water && !lot && !islandCell(x - 1, z)?.road && !islandCell(x, z - 1)?.road &&
    voxelRandom(x, z, seed) > .937 && (x + z) % 2 === 0;
}

export function landingAt(plot?: GalaxyPlot): GalaxyPosition {
  const site = GALAXY_PLOTS.find(item => item.id === plot);
  return site ? { x: site.x, z: site.z + 3 } : DEFAULT_LANDING;
}

export function walkOnIsland(from: GalaxyPosition, to: GalaxyPosition, obstacles: readonly (GalaxyPosition & { radius?: number })[], seed?: number) {
  const cell = islandCell(to.x, to.z);
  if (!cell || (cell.water && !cell.bridge) || Math.abs(groundHeight(to) - groundHeight(from)) > .8) return from;
  if (seed !== undefined && hasLandscapeTree(cell, seed) && Math.hypot(to.x - cell.x, to.z - cell.z) < .41) return from;
  return obstacles.some(site => contains(site, to.x, to.z, site.radius ?? 2.35)) ? from : to;
}

// Both the 3D terrain and the overhead map use the same cells and plot positions.
export const ISLAND_MAP = {
  land: ISLAND_CELLS.map(cell => `M${cell.x - .5} ${cell.z - .5}h1v1h-1Z`).join(""),
  terraces: ISLAND_CELLS.filter(cell => cell.height >= 3).map(cell => `M${cell.x - .5} ${cell.z - .5}h1v1h-1Z`).join(""),
  river: ISLAND_CELLS.filter(cell => cell.water).map(cell => `M${cell.x - .5} ${cell.z - .5}h1v1h-1Z`).join(""),
  roads: ISLAND_CELLS.filter(cell => cell.road && (!cell.water || cell.bridge)).map(cell => `M${cell.x - .5} ${cell.z - .5}h1v1h-1Z`).join(""),
};
