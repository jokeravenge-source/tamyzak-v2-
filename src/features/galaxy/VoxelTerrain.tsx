import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, Color, Float32BufferAttribute, type Group } from "three";
import { GALAXY_BIOMES, type GalaxyBiome } from "./catalog";
import { ISLAND_CELLS, islandCell, voxelRandom } from "./islandLayout";

const groundColors = {
  azure: { grass: "#37765c", soil: "#566064", cliff: "#3c4662", road: "#a08c76", water: "#27b2bb" },
  ember: { grass: "#a25832", soil: "#795045", cliff: "#504057", road: "#c59a74", water: "#f3813e" },
  glacier: { grass: "#9ac6ce", soil: "#7397ab", cliff: "#3e5a75", road: "#c0d4db", water: "#28afe3" },
  violet: { grass: "#7759a2", soil: "#615775", cliff: "#45395f", road: "#ad92b3", water: "#7f72ec" },
} satisfies Record<GalaxyBiome, Record<string, string>>;

type Vertex = [number, number, number];
function geometryWriter() {
  const positions: number[] = [];
  const colors: number[] = [];
  return {
    quad(a: Vertex, b: Vertex, c: Vertex, d: Vertex, tint: Color) {
      for (const vertex of [a, b, c, a, c, d]) {
        positions.push(...vertex);
        colors.push(tint.r, tint.g, tint.b);
      }
    },
    finish() {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
      geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

function makeTerrain(biome: GalaxyBiome, seed: number) {
  const palette = groundColors[biome];
  const grass = new Color(palette.grass), road = new Color(palette.road);
  const cliff = new Color(palette.cliff), soil = new Color(palette.soil);
  const waterColor = new Color(palette.water);
  const terrain = geometryWriter();
  const water = geometryWriter();
  const falls: { x: number; y: number; z: number; length: number }[] = [];
  const tint = new Color();
  for (const cell of ISLAND_CELLS) {
    const { x, z, height, bottom } = cell;
    const x0 = x - .5, x1 = x + .5, z0 = z - .5, z1 = z + .5;
    const shade = .80 + voxelRandom(x, z, seed) * .35;
    tint.copy(cell.water ? cliff : cell.road ? road : grass).multiplyScalar(cell.road ? shade * .68 : shade);
    terrain.quad([x0, height, z0], [x0, height, z1], [x1, height, z1], [x1, height, z0], tint);
    terrain.quad([x0, bottom, z1], [x0, bottom, z0], [x1, bottom, z0], [x1, bottom, z1], cliff);
    if (cell.road && !cell.water) {
      for (const [i, j] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
        const ax = x0 + .016 + i * .5, az = z0 + .016 + j * .5, y = height + .009;
        tint.copy(road).multiplyScalar(.87 + voxelRandom(x * 3 + i, z * 3 + j, seed) * .30);
        terrain.quad([ax, y, az], [ax, y, az + .468], [ax + .468, y, az + .468], [ax + .468, y, az], tint);
      }
    } else if (!cell.water && !cell.lot) {
      const ax = x0 + voxelRandom(x, z, seed + 9) * .68;
      const az = z0 + voxelRandom(x, z, seed + 12) * .65;
      const y = height + .006;
      tint.copy(grass).multiplyScalar(shade * 1.14);
      terrain.quad([ax, y, az], [ax, y, az + .22], [ax + .24, y, az + .22], [ax + .24, y, az], tint);
    }

    const edges = [
      { neighbour: islandCell(x - 1, z), start: [x0, z0], end: [x0, z1] },
      { neighbour: islandCell(x + 1, z), start: [x1, z1], end: [x1, z0] },
      { neighbour: islandCell(x, z - 1), start: [x1, z0], end: [x0, z0] },
      { neighbour: islandCell(x, z + 1), start: [x0, z1], end: [x1, z1] },
    ];
    for (const { neighbour, start: [ax, az], end: [bx, bz] } of edges) {
      const faces: [number, number][] = neighbour ? [
        [Math.max(bottom, neighbour.height), height],
        [bottom, Math.min(height, neighbour.bottom)],
      ] : [[bottom, height]];
      for (const [low, high] of faces) {
        for (let top = high; top > low + .001;) {
          const next = Math.max(low, Math.ceil(top - .001) - 1);
          const band = voxelRandom(x * 9 + Math.floor(top), z * 13 - Math.floor(top), seed);
          tint.copy(cliff).lerp(soil, top > height - 1.1 ? .67 : .16 + band * .27);
          tint.multiplyScalar((.7 + band * .48) * (top > -3 ? 1 : .74));
          terrain.quad([ax, next, az], [bx, next, bz], [bx, top, bz], [ax, top, az], tint);
          top = next;
        }
      }
    }
    if (cell.water) {
      const y = height + .39;
      tint.copy(waterColor).multiplyScalar(.65 + shade * .40);
      water.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], tint);
      if (shade > .97) {
        tint.copy(waterColor).lerp(new Color("#d0f4ef"), .36);
        water.quad([x - .18, y + .006, z0 + .2], [x - .18, y + .006, z0 + .55],
          [x - .08, y + .006, z0 + .55], [x - .08, y + .006, z0 + .2], tint);
      }
      const downstream = islandCell(x, z + 1);
      const drop = downstream?.water ? downstream.height + .38 : y;
      if (drop < y - .02) {
        water.quad([x0, drop, z1], [x1, drop, z1], [x1, y, z1], [x0, y, z1], tint);
      }
      if (!downstream) {
        const length = 7.5 + shade;
        water.quad([x0, y - length, z1 + .018], [x1, y - length, z1 + .018], [x1, y, z1], [x0, y, z1], tint);
        falls.push({ x, y, z: z1 + .025, length });
      }
    }
  }
  return { island: terrain.finish(), stream: water.finish(), falls };
}

export function VoxelTerrain({ biome, seed, animate }: { biome: GalaxyBiome; seed: number; animate: boolean }) {
  const geometry = useMemo(() => makeTerrain(biome, seed), [biome, seed]);
  const streaks = useRef<Group>(null);
  useEffect(() => () => { geometry.island.dispose(); geometry.stream.dispose(); }, [geometry]);
  useFrame(({ clock, invalidate }) => {
    if (!animate || !streaks.current) return;
    const time = clock.getElapsedTime();
    streaks.current.children.forEach((line, index) => {
      const fall = geometry.falls[Math.floor(index / 3)];
      line.position.y = fall.y - ((time * .47 + index * .243) % 1) * (fall.length - .85) - .4;
    });
    invalidate();
  });
  return <>
    <mesh geometry={geometry.island} receiveShadow castShadow>
      <meshStandardMaterial vertexColors flatShading roughness={.97} />
    </mesh>
    <mesh geometry={geometry.stream}>
      <meshStandardMaterial vertexColors roughness={.24} metalness={.16} emissive={GALAXY_BIOMES[biome].glow} emissiveIntensity={.17} />
    </mesh>
    <group ref={streaks}>
      {geometry.falls.flatMap((fall, index) => [0, 1, 2].map(line => (
        <mesh key={index * 3 + line} position={[fall.x + (line - 1) * .27, fall.y - 1.2 - line * 1.8, fall.z]}>
          <boxGeometry args={[.12, .7 + line * .18, .016]} />
          <meshBasicMaterial color="#b7f5ff" transparent opacity={.65} />
        </mesh>
      )))}
    </group>
  </>;
}
