import { GALAXY_BIOMES, type GalaxyBiome } from "./catalog";
import { DECOR_SCALE, type DecorItem, type DecorPiece } from "./shop";
import { VoxelBlocks, type Voxel } from "./VoxelStructures";

const materials = {
  azure: { stone: "#777a82", paving: "#b5a087", trunk: "#775141", foliage: "#34644b", tips: "#768e55", blooms: "#bd86c6" },
  ember: { stone: "#795b59", paving: "#c19c7e", trunk: "#6f4636", foliage: "#8c5338", tips: "#cc9152", blooms: "#df8569" },
  glacier: { stone: "#68879d", paving: "#adc7d2", trunk: "#496577", foliage: "#4d818a", tips: "#9cc6c7", blooms: "#d7e8ed" },
  violet: { stone: "#6d658b", paving: "#b5a3bf", trunk: "#645079", foliage: "#645080", tips: "#a78eb5", blooms: "#cf88c8" },
} satisfies Record<GalaxyBiome, Record<string, string>>;

const dark = "#303b50";
const copper = "#b8835a";
const amber = "#ffd18d";

type DecorationModel = { blocks: Voxel[]; lit?: Voxel[]; emission?: string };

function makeDecorations(biome: GalaxyBiome): Record<DecorItem, DecorationModel> {
  const { stone, paving, trunk, foliage, tips, blooms } = materials[biome];
  const { glow, peak } = GALAXY_BIOMES[biome];
  return {
    garden: {
      blocks: [
        [0, .028, 0, .43, .056, .41, stone],
        [0, .061, 0, .4, .018, .38, paving],
        ...[-.112, .112].flatMap((x): Voxel[] => [
          [x, .079, -.017, .14, .026, .29, "#766253"],
          [x, .109, -.047, .119, .044, .222, foliage],
          [x + .034, .15, -.1, .044, .065, .057, tips],
          [x - .023, .157, -.039, .046, .079, .049, foliage],
          [x - .015, .197, -.044, .042, .032, .043, blooms],
          [x + .043, .168, .023, .049, .061, .048, blooms],
          [x, .105, .114, .153, .056, .041, stone],
        ]),
        [0, .084, .15, .081, .016, .04, paving],
      ],
    },
    road: {
      blocks: [
        [0, .02, 0, .365, .04, .454, stone],
        ...[-.164, -.055, .055, .164].flatMap((z, row) => [-.079, .079].map((x, col): Voxel => [
          x, .046, z, .15, .015, .103, (row + col) % 3 === 0 ? paving : stone,
        ])),
        ...[-.171, .171].map((x): Voxel => [x, .054, 0, .029, .035, .45, paving]),
      ],
      lit: [[-.164, .073, -.16, .028, .01, .046, amber], [.164, .073, .16, .028, .01, .046, amber]],
      emission: "#d69c62",
    },
    lamp: {
      blocks: [
        [0, .026, 0, .159, .052, .164, stone], [0, .063, 0, .118, .03, .123, dark],
        [0, .19, 0, .044, .24, .044, copper], [0, .109, 0, .066, .041, .069, stone],
        [0, .304, 0, .123, .032, .123, dark], [0, .401, 0, .127, .04, .127, copper],
        [0, .427, 0, .074, .016, .076, stone],
        ...[-.052, .052].flatMap(x => [-.052, .052].map((z): Voxel => [x, .352, z, .017, .091, .017, copper])),
      ],
      lit: [[0, .352, 0, .092, .073, .092, amber]],
      emission: "#ffb764",
    },
    tree: {
      blocks: [
        [0, .028, 0, .28, .056, .243, stone],
        [0, .17, 0, .074, .275, .078, trunk],
        [0, .285, 0, .277, .123, .255, foliage],
        [.034, .373, -.022, .222, .119, .208, foliage],
        [-.021, .455, .003, .15, .107, .14, tips],
        [-.017, .516, -.024, .08, .05, .079, tips],
        [-.127, .306, .074, .098, .097, .115, foliage],
        [.112, .364, .077, .103, .08, .107, tips],
        [-.061, .374, .117, .058, .057, .05, blooms],
        [.121, .281, -.095, .061, .045, .057, tips],
      ],
    },
    tower: {
      blocks: [
        [0, .03, 0, .29, .06, .29, stone], [0, .079, 0, .243, .038, .243, dark],
        [0, .255, 0, .169, .32, .167, stone], [0, .135, .084, .094, .092, .024, dark],
        ...[-.099, .099].flatMap((x): Voxel[] => [
          [x, .238, .008, .035, .289, .152, paving],
          [x, .356, .11, .025, .072, .024, copper],
        ]),
        [0, .401, 0, .23, .051, .22, dark],
        [0, .46, 0, .166, .061, .166, copper],
        [0, .531, 0, .074, .082, .076, dark],
        [0, .583, 0, .045, .06, .048, stone],
      ],
      lit: [
        [0, .447, .11, .136, .027, .016, glow],
        [0, .447, -.11, .136, .027, .016, glow],
        [0, .602, 0, .065, .032, .064, peak],
        ...[.19, .25, .31].map((y): Voxel => [0, y, .087, .103, .019, .015, glow]),
      ],
      emission: glow,
    },
    plaza: {
      blocks: [
        [0, .029, 0, .447, .058, .447, stone],
        [0, .069, 0, .407, .028, .407, paving],
        [0, .092, 0, .235, .018, .235, dark],
        ...[-.128, .128].flatMap((f): Voxel[] => [
          [f, .107, 0, .034, .059, .263, stone], [0, .107, f, .263, .059, .034, stone],
        ]),
        [0, .133, 0, .102, .078, .102, stone], [0, .204, 0, .064, .07, .064, copper],
      ],
      lit: [
        [0, .109, 0, .225, .012, .225, glow],
        [0, .247, 0, .102, .036, .075, glow],
        [0, .276, 0, .072, .045, .076, peak],
        [0, .31, 0, .037, .028, .042, peak],
      ],
      emission: glow,
    },
  };
}

const decor = {
  azure: makeDecorations("azure"),
  ember: makeDecorations("ember"),
  glacier: makeDecorations("glacier"),
  violet: makeDecorations("violet"),
};

export function VoxelDecoration({ piece, biome, preview = false }: { piece: DecorPiece; biome: GalaxyBiome; preview?: boolean }) {
  const model = decor[biome][piece.item];
  return <group scale={DECOR_SCALE} rotation={[0, piece.rotation * Math.PI / 2, 0]}>
    <VoxelBlocks blocks={model.blocks} shadows={!preview} />
    {model.lit && <VoxelBlocks blocks={model.lit} emission={model.emission} shadows={false} />}
  </group>;
}
