import { GALAXY_BIOMES, type GalaxyBiome } from "./catalog";
import { DECOR_SCALE, type DecorItem, type DecorPiece } from "./shop";
import { VoxelBlocks, type Voxel } from "./VoxelStructures";

const materials = {
  azure: { stone: "#777a82", paving: "#c2a98c", trunk: "#775141", foliage: "#286c50", tips: "#88ad58", blooms: "#ce75aa" },
  ember: { stone: "#795b59", paving: "#c19c7e", trunk: "#6f4636", foliage: "#9c5338", tips: "#dea052", blooms: "#f08472" },
  glacier: { stone: "#68879d", paving: "#adc7d2", trunk: "#496577", foliage: "#48838e", tips: "#9cc6c7", blooms: "#c9e1ef" },
  violet: { stone: "#6d658b", paving: "#b5a3bf", trunk: "#645079", foliage: "#69508d", tips: "#ad89d0", blooms: "#da83c2" },
} satisfies Record<GalaxyBiome, Record<string, string>>;

const dark = "#303b50";
const copper = "#b8835a";
const brass = "#dda96e";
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
        ...[-.117, .117].flatMap(x => [.08, -.087].flatMap((z, terrace): Voxel[] => {
          const y = terrace * .047;
          return [
            [x, .085 + y / 2, z, .145, .052 + y, .142, stone],
            [x, .111 + y, z, .153, .013, .15, paving],
            [x, .12 + y, z, .122, .017, .116, "#746452"],
            [x - .028, .139 + y, z + .023, .045, .039, .045, foliage],
            [x + .028, .153 + y, z - .028, .043, .066, .048, tips],
            [x + .028, .194 + y, z - .031, .049, .021, .046, blooms],
            [x - .022, .167 + y, z + .019, .036, .022, .037, terrace ? blooms : peak],
          ];
        })),
        ...[-.124, -.04, .044, .128].map((z): Voxel => [0, .073, z, .067, .014, .073, stone]),
        ...[-.145, .145].map((x): Voxel => [x, .102, .171, .074, .065, .032, trunk]),
      ],
    },
    road: {
      blocks: [
        [0, .02, 0, .36, .04, .454, stone],
        ...[-.16, 0, .16].flatMap((z, row) => [-.098, 0, .098].map((x, col): Voxel => [
          x, .046, z, .09, .019, .148, (row + col) % 2 ? paving : stone,
        ])),
        ...[-.163, .163].flatMap(x => [-.15, 0, .15].map((z): Voxel => [x, .054, z, .029, .032, .139, paving])),
      ],
      lit: [[-.163, .073, -.171, .026, .011, .046, amber], [.163, .073, .171, .026, .011, .046, amber]],
      emission: "#d69c62",
    },
    lamp: {
      blocks: [
        [0, .026, 0, .171, .052, .174, stone], [0, .062, 0, .13, .029, .134, dark],
        [0, .191, 0, .039, .243, .039, copper], [0, .105, 0, .066, .06, .069, brass],
        [0, .28, 0, .059, .022, .059, brass], [0, .312, 0, .136, .033, .136, dark],
        [0, .421, 0, .153, .031, .153, copper], [0, .45, 0, .111, .027, .111, brass],
        [0, .471, 0, .068, .017, .068, copper],
        ...[-.058, .058].flatMap(x => [-.058, .058].map((z): Voxel => [x, .368, z, .015, .095, .015, copper])),
      ],
      lit: [[0, .366, 0, .098, .09, .099, amber]],
      emission: "#ffb764",
    },
    tree: {
      blocks: [
        [0, .024, 0, .28, .048, .25, stone],
        [0, .194, 0, .071, .31, .075, trunk],
        [-.054, .075, .017, .069, .057, .04, trunk],
        [.054, .097, -.031, .057, .095, .035, trunk],
        [0, .297, -.005, .245, .129, .245, foliage],
        [-.113, .347, .063, .116, .123, .123, foliage],
        [.117, .374, .062, .117, .096, .122, tips],
        [.04, .403, -.078, .215, .137, .239, foliage],
        [-.044, .474, .033, .19, .111, .171, tips],
        [-.025, .541, -.024, .096, .06, .094, tips],
        [-.119, .407, .097, .052, .043, .063, tips],
        ...[[-.099, .371, .125], [.11, .33, .117], [.091, .474, -.102]].map(([x, y, z]): Voxel => [
          x, y, z, .039, .045, .04, blooms,
        ]),
      ],
    },
    tower: {
      blocks: [
        [0, .03, 0, .31, .06, .31, stone], [0, .075, 0, .258, .033, .258, copper],
        [0, .1, 0, .221, .033, .221, dark],
        [0, .255, 0, .169, .32, .167, stone], [0, .142, .085, .091, .075, .025, dark],
        ...[-.099, .099].flatMap((x): Voxel[] => [
          [x, .238, .008, .035, .289, .152, paving],
          [x, .356, .11, .025, .072, .024, copper],
        ]),
        [0, .405, 0, .237, .052, .229, dark],
        [0, .467, 0, .175, .065, .175, copper],
        [0, .515, 0, .137, .029, .137, brass],
        [0, .568, 0, .043, .095, .043, dark],
        [0, .587, 0, .151, .024, .029, brass],
      ],
      lit: [
        [0, .464, .092, .132, .031, .018, glow],
        [0, .464, -.092, .132, .031, .018, glow],
        [0, .624, 0, .059, .032, .059, peak],
        ...[.19, .25, .31].map((y): Voxel => [0, y, .087, .103, .019, .015, glow]),
      ],
      emission: glow,
    },
    plaza: {
      blocks: [
        [0, .026, 0, .453, .052, .453, stone],
        [0, .063, 0, .415, .026, .415, paving],
        [0, .085, 0, .294, .032, .294, dark],
        ...[-.139, .139].flatMap((f): Voxel[] => [
          [f, .115, 0, .039, .06, .314, stone], [0, .115, f, .314, .06, .039, stone],
          [f, .149, 0, .047, .015, .326, paving], [0, .149, f, .326, .015, .047, paving],
        ]),
        ...[-.181, .181].flatMap(x => [-.181, .181].map((z): Voxel => [x, .08, z, .037, .015, .037, stone])),
        [0, .138, 0, .105, .061, .105, stone],
        [0, .192, 0, .072, .079, .072, copper],
        [0, .23, 0, .151, .029, .151, stone],
      ],
      lit: [
        [0, .119, 0, .246, .01, .246, glow],
        [0, .248, 0, .133, .012, .133, glow],
        [-.058, .187, .048, .019, .113, .024, glow],
        [.058, .187, -.048, .019, .113, .024, glow],
        [0, .281, 0, .056, .063, .059, glow],
        [0, .324, 0, .031, .027, .032, peak],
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
