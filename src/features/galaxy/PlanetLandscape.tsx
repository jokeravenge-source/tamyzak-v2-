import { useMemo } from "react";
import type { GalaxyBiome } from "./catalog";
import { BRIDGE_ROW, ISLAND_CELLS, groundHeight, hasLandscapeTree, islandCell, riverCenter, voxelRandom } from "./islandLayout";
import { VoxelBlocks, type Voxel } from "./VoxelStructures";

const vegetation = {
  azure: ["#2d5640", "#426b43", "#6f8746", "#9262a9", "#bf85c5"],
  ember: ["#63382a", "#8f4932", "#a96536", "#a84149", "#d0735e"],
  glacier: ["#3e7181", "#639ba9", "#c4e0dc", "#7398be", "#b8dbe4"],
  violet: ["#4b3967", "#65538b", "#9075ac", "#ae5ca9", "#d191c8"],
};

function landscape(biome: GalaxyBiome, seed: number) {
  const blocks: Voxel[] = [];
  const lamps: Voxel[] = [];
  const [leaves, mid, tips, flowers, petals] = vegetation[biome];
  for (const cell of ISLAND_CELLS) {
    const { x, z, height, road, water, lot } = cell;
    if (water || lot || road) continue;
    const sample = voxelRandom(x, z, seed);
    const nearRoad = islandCell(x - 1, z)?.road || islandCell(x, z - 1)?.road;
    if (nearRoad && sample > .85 && (x + z) % 3 === 0) {
      blocks.push([x, height + .09, z, .48, .18, .48, "#676270"],
        [x, height + .48, z, .19, .68, .19, "#373646"],
        [x, height + .86, z, .34, .12, .34, "#5a4144"]);
      lamps.push([x, height + .73, z, .28, .17, .28, "#ffc483"]);
    } else if (hasLandscapeTree(cell, seed)) {
      const scale = .87 + voxelRandom(x - 11, z + 23, seed) * .57;
      blocks.push([x, height + .69 * scale, z, .24, 1.35 * scale, .24, "#795340"]);
      for (const [y, w, color] of [[1.16, 1.46, leaves], [1.61, 1.16, mid], [2.04, .84, mid], [2.43, .49, tips]] as const) {
        blocks.push([x, height + y * scale, z, w * scale, .47 * scale, w * scale, color]);
      }
      blocks.push([x - .30 * scale, height + 1.32 * scale, z + .52 * scale, .59 * scale, .40 * scale, .37 * scale, leaves]);
      blocks.push([x + .32 * scale, height + 1.92 * scale, z - .31 * scale, .42 * scale, .24 * scale, .43 * scale, tips]);
    } else if (sample > .903) {
      blocks.push([x - .13, height + .15, z, .52, .29, .54, flowers],
        [x + .14, height + .25, z - .15, .37, .47, .33, petals],
        [x - .34, height + .25, z + .18, .19, .26, .26, petals]);
    } else if (sample > .77 && sample < .81) {
      blocks.push([x, height + .14, z, .50, .28, .42, "#68717b"],
        [x + .09, height + .315, z - .08, .29, .09, .28, "#828894"]);
    } else if (sample > .57 && sample < .72) {
      blocks.push([x - .17, height + .07, z + .21, .12, .14, .12, tips],
        [x - .03, height + .12, z + .17, .12, .24, .12, tips]);
    }
    if (sample > .65 && !islandCell(x, z + 1)) {
      blocks.push([x, height - 1.36, z + .54, .66, 1.28, .38, "#596279"],
        [x + .22, height - 2.97, z + .44, .48, 1.61, .43, "#47516b"]);
    }
  }
  const center = riverCenter(BRIDGE_ROW);
  const deck = groundHeight({ x: center, z: BRIDGE_ROW });
  for (let index = -7; index <= 7; index++) {
    const x = center + index * .26;
    blocks.push([x, deck - .11, BRIDGE_ROW, .25, .22, 1.39, index % 3 === 0 ? "#b78557" : "#966143"]);
  }
  for (const side of [-1, 1]) {
    const z = BRIDGE_ROW + side * .66;
    blocks.push([center, deck + .51, z, 3.98, .14, .13, "#956342"],
      [center, deck + .24, z, 3.97, .085, .10, "#684936"]);
    for (const x of [center - 1.88, center, center + 1.88]) {
      blocks.push([x, deck + .29, z, .16, .73, .16, "#77543c"]);
      lamps.push([x, deck + .70, z, .18, .15, .18, "#ffbf7a"]);
    }
  }
  return { blocks, lamps };
}

export function PlanetLandscape({ biome, seed }: { biome: GalaxyBiome; seed: number }) {
  const { blocks, lamps } = useMemo(() => landscape(biome, seed), [biome, seed]);
  return <>
    <VoxelBlocks blocks={blocks} />
    <VoxelBlocks blocks={lamps} emission="#fca858" />
  </>;
}
