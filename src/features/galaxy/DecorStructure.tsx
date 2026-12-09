import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Object3D, type InstancedMesh } from "three";
import { GALAXY_BIOMES, type GalaxyBiome } from "./catalog";
import { DECOR_SCALE, type DecorItem, type DecorPiece } from "./shop";
import { VoxelBlocks, type Voxel } from "./VoxelStructures";

const materials = {
  azure: { stone: "#526578", paving: "#d2bea2", trunk: "#82563d", foliage: "#246649", tips: "#66af65", blooms: "#ef86a9" },
  ember: { stone: "#73585e", paving: "#e1b184", trunk: "#824b34", foliage: "#a14c39", tips: "#efa052", blooms: "#ffcc83" },
  glacier: { stone: "#537488", paving: "#c1d8dc", trunk: "#496c7b", foliage: "#37788b", tips: "#78bac2", blooms: "#d6e9fa" },
  violet: { stone: "#625579", paving: "#d6bad9", trunk: "#6c4c72", foliage: "#654293", tips: "#ab78d0", blooms: "#f397d5" },
} satisfies Record<GalaxyBiome, Record<string, string>>;

const dark = "#2d3c51";
const copper = "#a96a50";
const brass = "#dda66a";
const amber = "#ffcf83";
const soil = "#674b45";
const sides = [-1, 1];
const fountainSpouts = [[-1, 0], [1, 0], [0, -1], [0, 1]];

type DecorationModel = { blocks: Voxel[]; lit?: Voxel[]; emission?: string };

function steppedSlab(y: number, width: number, height: number, color: string): Voxel[] {
  const center = width * .72;
  return [
    [0, y, 0, width, height, center, color],
    ...sides.map((side): Voxel => [0, y, side * (width + center) / 4, center, height, (width - center) / 2, color]),
  ];
}

function makeDecorations(biome: GalaxyBiome): Record<DecorItem, DecorationModel> {
  const { stone, paving, trunk, foliage, tips, blooms } = materials[biome];
  const { glow, peak } = GALAXY_BIOMES[biome];
  return {
    garden: {
      blocks: [
        ...steppedSlab(.024, .49, .048, stone),
        ...steppedSlab(.057, .473, .018, paving),
        ...sides.flatMap(side => [.098, -.105].flatMap((z, row): Voxel[] => {
          const x = side * .133;
          const terrace = row * .076;
          return [
            [x, .092 + terrace / 2, z, .184, .06 + terrace, .17, stone],
            [x, .125 + terrace, z, .194, .024, .18, copper],
            [x, .142 + terrace, z, .161, .018, .144, soil],
            [x - .039 * side, .164 + terrace, z + .03, .068, .048, .066, foliage],
            [x - .041 * side, .194 + terrace, z + .035, .049, .025, .051, tips],
            [x + .036 * side, .185 + terrace, z - .034, .065, .078, .063, foliage],
            [x + .036 * side, .232 + terrace, z - .034, .061, .026, .061, blooms],
            [x + .036 * side, .25 + terrace, z - .034, .025, .018, .027, amber],
            [x - .033 * side, .196 + terrace, z - .044, .037, .075, .033, tips],
            [x - .033 * side, .24 + terrace, z - .044, .042, .025, .043, peak],
            [x, .099 + terrace, z + .087, .08, .02, .012, paving],
          ];
        })),
        ...[-.175, -.09, -.005, .08, .165].map((z, i): Voxel => [0, .074, z, .068, .016, .074, i % 2 ? stone : paving]),
        ...sides.flatMap((side): Voxel[] => {
          const x = side * .181;
          return [[x, .069, .181, .067, .024, .078, stone], [x, .097, .181, .047, .039, .048, foliage], [x, .122, .182, .033, .022, .037, blooms]];
        }),
      ],
    },
    road: {
      blocks: [
        [0, .012, 0, .474, .024, .50, dark],
        ...[-.186, -.062, .062, .186].flatMap((z, row) => [-.126, 0, .126].map((x, col): Voxel => [
          x, .029, z, .119, .023, .116, (row + col) % 3 === 0 ? stone : paving,
        ])),
        ...sides.flatMap(side => [-.186, -.062, .062, .186].map((z, row): Voxel => [
          side * .213, .035, z, .046, .025, .117, row % 2 ? stone : copper,
        ])),
      ],
      lit: sides.flatMap(side => [-.188, .188].map((z): Voxel => [side * .213, .047, z, .024, .012, .044, amber])),
      emission: "#a96c38",
    },
    lamp: {
      blocks: [
        ...steppedSlab(.022, .247, .044, stone),
        [0, .062, 0, .176, .036, .176, dark], [0, .09, 0, .124, .021, .124, brass],
        [0, .226, 0, .052, .254, .052, copper], [0, .129, 0, .083, .057, .083, dark],
        [0, .163, 0, .069, .021, .069, brass], [0, .333, 0, .08, .035, .08, brass],
        [0, .357, 0, .171, .032, .171, dark], [0, .375, 0, .151, .023, .151, copper],
        ...sides.flatMap(side => sides.map((z): Voxel => [side * .071, .426, z * .071, .021, .108, .021, copper])),
        [0, .488, 0, .184, .026, .184, dark], [0, .508, 0, .157, .019, .157, brass],
        [0, .524, 0, .106, .025, .106, copper], [0, .54, 0, .053, .034, .053, brass],
      ],
      lit: [[0, .424, 0, .117, .094, .117, amber], [0, .426, 0, .124, .024, .124, "#ffedbc"]],
      emission: "#f4a458",
    },
    tree: {
      blocks: [
        ...steppedSlab(.022, .375, .044, stone),
        [0, .051, 0, .29, .019, .29, soil],
        [0, .225, 0, .088, .342, .092, trunk],
        [-.052, .088, .045, .126, .054, .05, trunk], [.063, .092, -.036, .104, .064, .047, trunk],
        [-.071, .266, .035, .142, .059, .045, trunk],
        [.079, .317, -.021, .158, .047, .048, trunk],
        [-.104, .316, .047, .051, .104, .054, trunk],
        [0, .386, -.003, .291, .137, .284, foliage],
        [-.132, .38, .073, .173, .131, .172, foliage],
        [.13, .426, -.044, .166, .127, .196, foliage],
        [-.138, .454, .068, .148, .057, .145, tips],
        [.133, .502, -.05, .153, .059, .147, tips],
        [-.018, .495, -.064, .21, .115, .23, foliage],
        [-.029, .572, -.075, .176, .069, .178, tips],
        [-.036, .63, -.067, .108, .068, .112, tips],
        [.045, .462, .105, .163, .068, .121, tips],
        ...[[-.148, .438, .143], [.149, .421, .059], [.07, .492, .137], [-.075, .587, -.156]].map(([x, y, z]): Voxel => [
          x, y, z, .047, .043, .043, blooms,
        ]),
        ...sides.map((side): Voxel => [side * .126, .071, side * .102, .066, .027, .057, foliage]),
      ],
    },
    tower: {
      blocks: [
        ...steppedSlab(.031, .41, .062, stone),
        [0, .074, 0, .315, .026, .315, copper], [0, .108, 0, .269, .044, .269, dark],
        [0, .297, 0, .184, .365, .185, stone], [0, .156, .099, .103, .072, .024, dark],
        ...sides.flatMap(side => sides.flatMap((z): Voxel[] => [
          [side * .092, .275, z * .091, .044, .322, .043, paving],
          [side * .092, .327, z * .098, .053, .031, .05, copper],
        ])),
        [0, .442, 0, .256, .035, .256, copper], [0, .486, 0, .28, .053, .275, dark],
        [0, .536, 0, .239, .055, .229, stone], [0, .577, 0, .263, .028, .252, brass],
        [0, .63, 0, .057, .098, .058, dark],
        [0, .681, 0, .212, .031, .044, copper], [0, .699, 0, .152, .021, .032, brass],
        ...sides.map((side): Voxel => [side * .095, .688, 0, .047, .053, .079, stone]),
      ],
      lit: [
        [0, .534, .121, .194, .034, .019, glow], [0, .534, -.121, .194, .034, .019, glow],
        [.126, .534, 0, .02, .034, .181, glow], [-.126, .534, 0, .02, .034, .181, glow],
        [0, .742, 0, .066, .048, .066, peak],
        ...[.233, .28, .37].map((y): Voxel => [0, y, .099, .089, .017, .016, glow]),
      ],
      emission: "#4e738f",
    },
    plaza: {
      blocks: [
        ...steppedSlab(.027, .50, .054, stone),
        ...steppedSlab(.064, .468, .02, paving),
        ...steppedSlab(.089, .438, .032, dark),
        ...fountainSpouts.flatMap(([x, z]): Voxel[] => [
          [.195 * x, .123, .195 * z, x ? .042 : .298, .082, z ? .042 : .298, stone],
          [.198 * x, .169, .198 * z, x ? .053 : .309, .023, z ? .053 : .309, paving],
          [.211 * x, .137, .211 * z, x ? .021 : .081, .023, z ? .021 : .081, copper],
        ]),
        ...sides.flatMap(side => sides.flatMap((z): Voxel[] => [
          [side * .162, .129, z * .162, .065, .075, .065, stone],
          [side * .163, .172, z * .163, .069, .021, .069, brass],
        ])),
        [0, .14, 0, .135, .041, .135, stone],
        [0, .178, 0, .103, .051, .103, copper],
        [0, .243, 0, .078, .111, .078, stone],
        [0, .276, 0, .112, .022, .112, brass],
        ...steppedSlab(.305, .178, .039, copper),
        ...steppedSlab(.338, .254, .03, paving),
        ...fountainSpouts.map(([x, z]): Voxel => [
          .107 * x, .36, .107 * z, x ? .043 : .155, .024, z ? .043 : .155, stone,
        ]),
        [0, .382, 0, .072, .045, .072, brass],
        [0, .41, 0, .048, .021, .048, dark],
      ],
      lit: [
        ...steppedSlab(.116, .372, .022, "#2e9eb7"),
        ...steppedSlab(.356, .183, .014, "#6bdfe1"),
        [0, .454, 0, .037, .07, .037, "#75ebff"],
        [0, .496, 0, .025, .02, .026, "#b5fdff"], [0, .519, 0, .016, .014, .016, "#b5fdff"],
        ...fountainSpouts.flatMap(([x, z]): Voxel[] => [
          [.104 * x, .37, .104 * z, x ? .057 : .038, .012, z ? .057 : .038, "#8cf6ff"],
          [.137 * x, .346, .137 * z, x ? .021 : .032, .047, z ? .021 : .032, "#64d6ed"],
          [.149 * x, .239, .149 * z, .021, .172, .021, "#4bb7d4"],
          [.144 * x, .135, .144 * z, x ? .046 : .082, .011, z ? .046 : .082, "#9af3f2"],
          [.149 * x + .024 * z, .128, .149 * z + .024 * x, x ? .065 : .017, .009, z ? .065 : .017, "#62d9e1"],
        ]),
      ],
      emission: "#1b596d",
    },
  };
}

const decor = {
  azure: makeDecorations("azure"),
  ember: makeDecorations("ember"),
  glacier: makeDecorations("glacier"),
  violet: makeDecorations("violet"),
};

function FountainDroplets() {
  const mesh = useRef<InstancedMesh>(null);
  const time = useRef(0);
  const transform = useMemo(() => new Object3D(), []);
  useFrame((_, delta) => {
    const drops = mesh.current;
    if (!drops) return;
    time.current = (time.current + Math.min(delta, .04) * 1.25) % 1;
    fountainSpouts.forEach(([x, z], side) => {
      for (let i = 0; i < 3; i++) {
        const progress = (time.current + i / 3 + side * .11) % 1;
        const reach = .131 + progress * .033;
        const width = .02 + progress * .006;
        transform.position.set(reach * x + z * .018, .349 - progress * progress * .209, reach * z + x * .018);
        transform.scale.set(width, .021 + progress * .037, width);
        transform.updateMatrix();
        drops.setMatrixAt(side * 3 + i, transform.matrix);
      }
    });
    drops.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, 12]} frustumCulled={false} raycast={() => {}}>
    <boxGeometry />
    <meshStandardMaterial color="#b1f7ff" emissive="#348ba3" emissiveIntensity={.75} roughness={.32} />
  </instancedMesh>;
}

export function VoxelDecoration({ piece, biome, widthScale, preview = false, animate = false }: {
  piece: DecorPiece;
  biome: GalaxyBiome;
  widthScale: number;
  preview?: boolean;
  animate?: boolean;
}) {
  const model = decor[biome][piece.item];
  return <group scale={[widthScale, DECOR_SCALE, widthScale]} rotation={[0, piece.rotation * Math.PI / 2, 0]}>
    <VoxelBlocks blocks={model.blocks} shadows={!preview} />
    {model.lit && <VoxelBlocks blocks={model.lit} emission={model.emission} shadows={false} />}
    {piece.item === "plaza" && animate && <FountainDroplets />}
  </group>;
}
