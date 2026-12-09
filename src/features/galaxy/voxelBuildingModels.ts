import type { GalaxyItem } from "./catalog";

export type Voxel = [x: number, y: number, z: number, width: number, height: number, depth: number, color: string];

export const buildingMaterials = {
  stone: "#737b8c", dark: "#303b50", slate: "#535d75", copper: "#b46c46",
  wall: "#b1a49a", trim: "#e2cabb", amber: "#ffbe71", blue: "#3f70bd", mint: "#66d6e5",
  purple: "#6e5895", alloy: "#95afc4", ceramic: "#d5dfe3", navy: "#243652", enamel: "#376987", jade: "#538e74",
};

const { stone, dark, slate, copper, wall, trim, amber, blue, mint, purple, alloy, ceramic, navy, enamel, jade } = buildingMaterials;
const sides = [-1, 1];
const door: Voxel[] = [[0, .111, .192, .093, .19, .035, dark], [0, .106, .214, .063, .146, .016, copper]];
const footing: Voxel[] = [[0, .029, 0, .46, .058, .43, stone], [0, .065, 0, .405, .024, .38, dark]];

const models: Record<GalaxyItem, Voxel[]> = {
  beacon: [
    [0, .03, 0, .42, .06, .42, stone], [0, .08, 0, .34, .045, .34, dark],
    [0, .116, 0, .27, .04, .28, copper], [0, .248, 0, .18, .24, .12, dark],
    [-.11, .219, 0, .042, .19, .14, copper], [.11, .219, 0, .042, .19, .14, copper],
    [0, .142, .14, .16, .046, .043, copper], [0, .399, 0, .18, .033, .12, slate],
  ],
  solar: [...footing, [-.12, .145, 0, .04, .14, .064, stone], [.12, .145, 0, .04, .14, .064, stone],
    [0, .103, .141, .115, .072, .092, slate], [0, .141, .148, .095, .013, .079, copper]],
  greenhouse: [...footing, ...door, [0, .081, 0, .393, .031, .365, "#566158"],
    ...[-.188, .188].flatMap(x => [-.178, 0, .178].map((z): Voxel => [x, .191, z, .016, .235, .016, dark])),
    ...[-.188, .188].map((x): Voxel => [x, .303, 0, .02, .02, .375, dark]),
    [0, .375, 0, .019, .022, .376, dark], [0, .212, .207, .105, .025, .032, copper],
    ...[-.10, .10].flatMap(x => [-.12, -.02, .082].flatMap((z): Voxel[] => [
      [x, .101, z, .12, .033, .082, "#74523c"],
      [x - .026, .129, z, .046, .031, .046, "#709d44"],
      [x + .025, .135, z + .012, .042, .046, .039, "#91a747"],
    ]))],
  habitat: [...footing, ...door, [0, .186, -.012, .39, .221, .363, wall], [0, .307, -.016, .418, .045, .379, slate],
    [-.107, .334, -.047, .15, .023, .19, dark], [.112, .332, .088, .158, .04, .183, copper],
    [-.172, .186, .172, .029, .218, .034, trim], [.172, .186, .172, .029, .218, .034, trim],
    [-.111, .193, .176, .115, .099, .024, dark], [.11, .193, .175, .044, .099, .024, dark],
    [-.121, .369, -.107, .016, .083, .016, stone], [-.093, .354, -.107, .016, .053, .016, stone],
    ...sides.flatMap((side): Voxel[] => [
      [side * .195, .191, -.02, .016, .192, .051, slate], [side * .196, .222, .061, .014, .018, .095, enamel],
      [side * .083, .102, .198, .036, .051, .016, trim],
    ]),
    [0, .253, .191, .129, .026, .018, enamel], [0, .077, .195, .115, .012, .05, alloy]],
  telescope: [...footing, ...door, [0, .159, 0, .357, .171, .357, wall], [0, .252, 0, .369, .033, .362, copper],
    [0, .287, 0, .32, .052, .31, purple], [0, .334, 0, .262, .052, .252, purple],
    [0, .374, 0, .189, .037, .181, "#8d75ad"], [0, .396, 0, .116, .026, .11, dark]],
  relay: [...footing, [0, .113, 0, .266, .072, .259, slate], [0, .231, 0, .086, .202, .086, wall],
    [0, .343, 0, .28, .037, .24, copper], [0, .376, 0, .237, .031, .197, slate],
    [0, .41, 0, .166, .032, .137, dark], [0, .457, 0, .052, .086, .052, trim],
    [0, .493, -.012, .184, .023, .178, enamel],
    ...sides.flatMap((side): Voxel[] => [
      [side * .113, .507, -.024, .051, .024, .142, alloy],
      [side * .155, .531, -.042, .043, .027, .108, ceramic],
      [side * .184, .553, -.063, .024, .026, .069, copper],
    ]),
    [0, .519, -.108, .154, .029, .037, alloy], [0, .545, -.129, .091, .029, .034, ceramic],
    [0, .529, 0, .031, .059, .031, dark]],
  shuttle: [...footing, [0, .246, 0, .129, .32, .139, trim], [0, .432, 0, .101, .081, .113, stone],
    [0, .491, 0, .063, .048, .071, trim], [0, .532, 0, .031, .032, .039, trim],
    [-.108, .168, 0, .097, .187, .117, blue], [.108, .168, 0, .097, .187, .117, blue],
    [0, .187, .076, .106, .043, .013, copper], [0, .087, 0, .077, .046, .077, dark],
    [0, .366, .056, .108, .025, .044, navy], [0, .475, .043, .071, .043, .024, copper],
    ...sides.flatMap((side): Voxel[] => [
      [side * .115, .211, 0, .081, .072, .126, ceramic],
      [side * .112, .118, 0, .082, .036, .084, navy],
      [side * .14, .139, -.027, .09, .044, .07, slate],
      [side * .16, .117, -.027, .077, .02, .07, copper],
      [side * .166, .079, .107, .024, .013, .106, trim],
      [side * .166, .079, -.107, .024, .013, .106, trim],
    ])],
};

const bolt = ["....##.", "...##..", "..##...", ".#####.", "...##..", "..##...", ".##...."];
const lights: Record<GalaxyItem, Voxel[]> = {
  beacon: [
    ...bolt.flatMap((row, y) => Array.from(row).flatMap((cell, x): Voxel[] => cell === "#" ?
      [[(x - 3) * .027, .373 - y * .029, .067, .029, .031, .024, mint]] : [])),
    [0, .147, .167, .102, .019, .011, amber],
  ],
  solar: [[0, .123, .191, .048, .019, .012, mint]],
  greenhouse: [[0, .223, .226, .068, .012, .011, amber], ...[-.105, .105].map((x): Voxel => [x, .275, 0, .013, .012, .28, amber])],
  habitat: [[-.139, .189, .19, .043, .077, .017, amber], [-.086, .189, .19, .043, .077, .017, amber],
    [.11, .189, .189, .03, .077, .015, amber], [0, .255, .189, .077, .02, .024, amber]],
  telescope: [[-.119, .173, .184, .054, .067, .017, amber], [.119, .173, .184, .054, .067, .017, amber]],
  relay: [[0, .564, 0, .05, .026, .05, amber]],
  shuttle: [[0, .319, .077, .079, .068, .02, mint], [0, .367, .081, .057, .01, .012, mint]],
};

type BuildingParts = { blocks: Voxel[]; lamps: Voxel[] };

const equipment: Record<GalaxyItem, [BuildingParts, BuildingParts]> = {
  beacon: [{
    blocks: sides.flatMap((side): Voxel[] => [
      [side * .151, .156, .045, .064, .145, .093, navy], [side * .151, .227, .045, .069, .022, .098, alloy],
      [side * .151, .27, .041, .041, .07, .065, copper], [side * .151, .318, .041, .056, .028, .078, slate],
    ]),
    lamps: sides.map((side): Voxel => [side * .151, .191, .096, .04, .037, .015, mint]),
  }, {
    blocks: [
      [0, .423, 0, .243, .025, .146, alloy], [0, .453, 0, .151, .04, .119, enamel],
      [0, .513, 0, .059, .098, .061, ceramic], [0, .565, 0, .174, .03, .046, copper],
      [0, .59, 0, .097, .022, .059, dark],
    ],
    lamps: [[0, .618, 0, .078, .037, .058, mint], ...sides.map((side): Voxel => [side * .086, .578, 0, .027, .033, .04, amber])],
  }],
  solar: [{
    blocks: sides.flatMap((side): Voxel[] => [
      [side * .139, .108, .144, .102, .075, .086, navy], [side * .139, .151, .144, .097, .016, .083, alloy],
      [side * .139, .131, .188, .072, .022, .018, copper],
    ]),
    lamps: sides.flatMap(side => [-.021, 0, .021].map((shift): Voxel => [side * .139 + shift, .132, .199, .012, .011, .01, mint])),
  }, {
    blocks: [
      ...sides.flatMap((side): Voxel[] => [
        [side * .147, .227, -.147, .032, .306, .039, alloy],
        [side * .147, .384, -.065, .046, .024, .222, copper],
      ]),
      ...[0, 1, 2].flatMap((row): Voxel[] => {
        const z = -.132 + row * .056;
        const y = .431 - row * .027;
        return [
          [0, y, z, .367, .021, .058, navy],
          ...[-.144, -.072, 0, .072, .144].map((x, col): Voxel => [x, y + .014, z, .066, .011, .053, col % 2 ? blue : enamel]),
        ];
      }),
    ],
    lamps: sides.map((side): Voxel => [side * .179, .382, -.018, .013, .031, .151, mint]),
  }],
  greenhouse: [{
    blocks: [
      ...sides.flatMap((side): Voxel[] => [
        [side * .181, .189, .18, .036, .22, .037, ceramic], [side * .188, .303, 0, .034, .026, .373, jade],
        [side * .143, .218, -.18, .053, .053, .041, alloy], [side * .16, .137, -.163, .061, .113, .073, enamel],
      ]),
      [0, .227, .203, .126, .022, .034, jade],
    ],
    lamps: sides.map((side): Voxel => [side * .151, .226, .199, .027, .021, .011, mint]),
  }, {
    blocks: [
      [0, .357, -.073, .158, .061, .133, jade], [0, .405, -.088, .191, .047, .115, ceramic],
      [0, .445, -.099, .143, .035, .091, enamel], [0, .467, -.101, .162, .016, .099, alloy],
      ...sides.map((side): Voxel => [side * .06, .477, -.107, .025, .021, .04, jade]),
    ],
    lamps: [-.056, 0, .056].map((x): Voxel => [x, .446, -.049, .037, .016, .012, mint]),
  }],
  telescope: [{
    blocks: [
      [0, .266, 0, .353, .032, .343, alloy], [0, .32, 0, .22, .047, .273, purple],
      ...sides.map((side): Voxel => [side * .16, .109, .103, .083, .069, .093, slate]),
    ],
    lamps: sides.map((side): Voxel => [side * .169, .126, .152, .038, .02, .014, amber]),
  }, {
    blocks: [
      ...sides.flatMap((side): Voxel[] => [
        [side * .155, .178, -.133, .077, .205, .076, navy],
        [side * .155, .277, -.133, .086, .031, .084, alloy],
        [side * .155, .322, -.133, .032, .065, .04, copper],
      ]),
      [-.155, .413, -.133, .023, .131, .022, trim],
      [-.155, .448, -.133, .112, .018, .023, alloy],
    ],
    lamps: [[-.155, .485, -.133, .036, .026, .036, mint], [.155, .365, -.133, .055, .027, .048, mint]],
  }],
  relay: [{
    blocks: [
      ...sides.flatMap((side): Voxel[] => [
        [side * .131, .17, .022, .053, .169, .069, enamel], [side * .13, .263, .022, .051, .025, .065, alloy],
        [side * .087, .294, .023, .126, .037, .05, slate],
      ]),
      [0, .132, .135, .13, .046, .033, copper],
    ],
    lamps: [-.039, 0, .039].map((x): Voxel => [x, .132, .157, .024, .019, .014, mint]),
  }, {
    blocks: [
      [0, .577, -.097, .049, .115, .04, enamel], [0, .643, -.097, .172, .031, .033, alloy],
      ...sides.flatMap((side): Voxel[] => [
        [side * .086, .668, -.097, .037, .059, .037, copper],
        [side * .129, .646, -.097, .067, .023, .028, ceramic],
      ]),
    ],
    lamps: [[-.086, .707, -.097, .04, .024, .038, amber], [.086, .707, -.097, .04, .024, .038, mint]],
  }],
  habitat: [{
    blocks: [
      [-.073, .388, -.053, .241, .134, .221, ceramic], [-.073, .46, -.053, .262, .022, .238, enamel],
      [-.073, .481, -.053, .215, .021, .19, alloy], [-.076, .392, .061, .204, .073, .017, navy],
      [.087, .36, .133, .172, .032, .094, slate],
    ],
    lamps: [-.137, -.072, -.007].map((x): Voxel => [x, .394, .071, .051, .049, .012, mint]),
  }, {
    blocks: [
      [.109, .444, -.081, .153, .21, .16, alloy], [.109, .54, -.081, .174, .039, .182, enamel],
      [.109, .574, -.081, .143, .032, .149, ceramic], [.109, .479, .005, .111, .081, .018, navy],
      [.137, .631, -.093, .026, .093, .027, copper], [.074, .617, -.093, .019, .069, .02, slate],
    ],
    lamps: [[.109, .481, .017, .078, .059, .014, mint], [.137, .683, -.093, .043, .028, .044, amber]],
  }],
  shuttle: [{
    blocks: sides.flatMap((side): Voxel[] => [
      [side * .101, .239, -.051, .068, .197, .075, enamel],
      [side * .101, .339, -.052, .051, .033, .059, alloy],
      [side * .174, .19, -.046, .079, .06, .11, ceramic],
      [side * .186, .225, -.046, .052, .029, .094, copper],
    ]),
    lamps: sides.map((side): Voxel => [side * .192, .224, .004, .034, .015, .015, amber]),
  }, {
    blocks: [
      [0, .494, 0, .085, .057, .085, enamel], [0, .546, 0, .062, .055, .066, ceramic],
      [0, .586, 0, .04, .027, .044, copper], [0, .607, 0, .023, .023, .026, alloy],
      ...sides.flatMap((side): Voxel[] => [
        [side * .164, .279, -.068, .056, .171, .07, navy],
        [side * .164, .371, -.068, .049, .032, .059, ceramic],
        [side * .164, .212, -.068, .064, .044, .08, copper],
      ]),
    ],
    lamps: sides.map((side): Voxel => [side * .164, .296, -.029, .033, .054, .013, mint]),
  }],
};

const otherMeshHeight: Partial<Record<GalaxyItem, number>> = { solar: .295, greenhouse: .389, telescope: .662 };
const appearances = Object.fromEntries((Object.keys(models) as GalaxyItem[]).map(item => {
  const tiers = [0, 1, 2].map(count => {
    const parts = equipment[item].slice(0, count);
    const blocks = [...models[item], ...parts.flatMap(part => part.blocks)];
    const lamps = [...lights[item], ...parts.flatMap(part => part.lamps)];
    const unlit = lamps.map(([x, y, z, w, h, d]): Voxel => [x, y, z, w, h, d, "#485057"]);
    const height = Math.max(otherMeshHeight[item] ?? 0, ...[...blocks, ...lamps].map(([, y, , , h]) => y + h / 2));
    return { blocks, lamps, unlit, height };
  });
  return [item, tiers];
}));

export function buildingAppearance(item: GalaxyItem, level: number) {
  return appearances[item][level >= 4 ? 2 : level >= 2 ? 1 : 0];
}
