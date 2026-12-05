import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, DoubleSide, Object3D, type Group, type InstancedMesh } from "three";
import type { GalaxyItem } from "./catalog";
import type { DecorPiece } from "./shop";

export type Voxel = [x: number, y: number, z: number, width: number, height: number, depth: number, color: string];

export function VoxelBlocks({ blocks, preview = false, emission, shadows = true }: {
  blocks: readonly Voxel[];
  preview?: boolean;
  emission?: string;
  shadows?: boolean;
}) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const instance = mesh.current;
    if (!instance) return;
    const transform = new Object3D();
    const color = new Color();
    blocks.forEach(([x, y, z, w, h, d, tint], index) => {
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.updateMatrix();
      instance.setMatrixAt(index, transform.matrix);
      instance.setColorAt(index, color.set(preview ? "#8edfff" : tint));
    });
    instance.instanceMatrix.needsUpdate = true;
    if (instance.instanceColor) instance.instanceColor.needsUpdate = true;
    instance.computeBoundingSphere();
  }, [blocks, preview]);
  if (!blocks.length) return null;
  return <instancedMesh ref={mesh} args={[undefined, undefined, blocks.length]} castShadow={shadows && !preview} receiveShadow={shadows && !preview}>
    <boxGeometry />
    <meshStandardMaterial roughness={.77} transparent={preview} opacity={preview ? .43 : 1}
      depthWrite={!preview} emissive={emission ?? "#000000"} emissiveIntensity={emission ? .84 : 0} />
  </instancedMesh>;
}

const stone = "#737b8c", dark = "#303b50", slate = "#535d75", copper = "#b46c46";
const wall = "#b1a49a", trim = "#e2cabb", amber = "#ffbe71", blue = "#3f70bd", mint = "#66d6e5";
const purple = "#6e5895", green = "#578749";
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
    [-.121, .369, -.107, .016, .083, .016, stone], [-.093, .354, -.107, .016, .053, .016, stone]],
  telescope: [...footing, ...door, [0, .159, 0, .357, .171, .357, wall], [0, .252, 0, .369, .033, .362, copper],
    [0, .287, 0, .32, .052, .31, purple], [0, .334, 0, .262, .052, .252, purple],
    [0, .374, 0, .189, .037, .181, "#8d75ad"], [0, .396, 0, .116, .026, .11, dark]],
  relay: [...footing, [0, .113, 0, .266, .072, .259, slate], [0, .231, 0, .086, .202, .086, wall],
    [0, .343, 0, .28, .037, .24, copper], [0, .376, 0, .237, .031, .197, slate],
    [0, .41, 0, .166, .032, .137, dark], [0, .457, 0, .036, .086, .036, trim]],
  shuttle: [...footing, [0, .246, 0, .129, .32, .139, trim], [0, .432, 0, .101, .081, .113, stone],
    [0, .491, 0, .063, .048, .071, trim], [0, .532, 0, .031, .032, .039, trim],
    [-.108, .168, 0, .097, .187, .117, blue], [.108, .168, 0, .097, .187, .117, blue],
    [0, .187, .076, .106, .043, .013, copper], [0, .087, 0, .077, .046, .077, dark]],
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
  relay: [[0, .493, 0, .063, .043, .063, amber]],
  shuttle: [[0, .319, .077, .079, .068, .02, mint]],
};
const inactive = Object.fromEntries(Object.entries(lights).map(([item, lights]) => [
  item, lights.map(([x, y, z, w, h, d]): Voxel => [x, y, z, w, h, d, "#485057"]),
])) as Record<GalaxyItem, Voxel[]>;

const solarRack: Voxel[] = [
  [0, 0, 0, .201, .025, .306, dark],
  ...Array.from({ length: 16 }, (_, i): Voxel => [
    (i % 4 - 1.5) * .046, .017, (Math.floor(i / 4) - 1.5) * .071, .042, .011, .065,
    ["#22437d", "#315691", "#294879", "#3f5f9c"][i % 4],
  ]),
];

const greenhouseBeams: Voxel[] = [[0, .336, 0, .171, .012, .014, dark]];
const fans: Voxel[] = [
  [0, 0, 0, .023, .023, .017, dark],
  [0, 0, 0, .079, .012, .009, stone],
  [0, 0, 0, .012, .079, .009, stone],
];

function Greenhouse({ preview, running }: { preview: boolean; running: boolean }) {
  const rotors = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!running || !rotors.current) return;
    rotors.current.children.forEach(fan => { fan.rotation.z += Math.min(delta, .04) * 5.5; });
  });
  return <>
    <VoxelBlocks blocks={greenhouseBeams} preview={preview} />
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * .184, .191, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[.352, .217]} />
        <meshStandardMaterial color="#9bd6e3" transparent opacity={preview ? .20 : .29} side={DoubleSide} depthWrite={false} roughness={.26} />
      </mesh>
      <mesh position={[side * .092, .338, 0]} rotation={[-Math.PI / 2, 0, -side * .36]}>
        <planeGeometry args={[.20, .365]} />
        <meshStandardMaterial color="#a4d9ec" transparent opacity={preview ? .20 : .34} side={DoubleSide} depthWrite={false} roughness={.25} />
      </mesh>
      <mesh position={[0, .191, side * .179]}>
        <planeGeometry args={[.358, .217]} />
        <meshStandardMaterial color="#8bd0d9" transparent opacity={preview ? .20 : .25} side={DoubleSide} depthWrite={false} roughness={.3} />
      </mesh>
      {[-.18, -.06, .06, .18].map(z => <mesh key={z} position={[side * .091, .339, z]} rotation={[0, 0, -side * .36]} castShadow={!preview}>
        <boxGeometry args={[.20, .014, .014]} />
        <meshStandardMaterial color={preview ? "#8edfff" : dark} transparent={preview} opacity={preview ? .43 : 1} />
      </mesh>)}
    </group>)}
    <group ref={rotors}>
      {[-.086, .086].map(x => <group key={x} position={[x, .243, -.166]}><VoxelBlocks blocks={fans} preview={preview} /></group>)}
    </group>
  </>;
}

export function VoxelBuilding({ item, powered, preview = false, animate = false }: {
  item: GalaxyItem;
  powered: boolean;
  preview?: boolean;
  animate?: boolean;
}) {
  return <>
    <VoxelBlocks blocks={models[item]} preview={preview} />
    <VoxelBlocks blocks={powered || preview ? lights[item] : inactive[item]} preview={preview}
      emission={powered && !preview ? item === "beacon" || item === "solar" ? "#5bdafb" : "#ffad5d" : undefined} />
    {item === "solar" && [-.111, .111].map(x => <group key={x} position={[x, .223, -.022]} rotation={[.34, 0, 0]}>
      <VoxelBlocks blocks={solarRack} preview={preview} />
    </group>)}
    {item === "greenhouse" && <Greenhouse preview={preview} running={powered && animate} />}
    {item === "telescope" && <group position={[0, .398, -.032]} rotation={[.87, 0, -.22]}>
      <mesh position={[0, .122, 0]} castShadow={!preview}>
        <cylinderGeometry args={[.064, .051, .255, 8]} />
        <meshStandardMaterial color={preview ? "#accdff" : slate} transparent={preview} opacity={preview ? .43 : 1} />
      </mesh>
      <mesh position={[0, .253, 0]} castShadow={!preview}>
        <cylinderGeometry args={[.072, .072, .049, 8]} />
        <meshStandardMaterial color={preview ? "#accdff" : copper} transparent={preview} opacity={preview ? .43 : 1} />
      </mesh>
      <mesh position={[0, .280, 0]}>
        <cylinderGeometry args={[.048, .05, .01, 8]} />
        <meshStandardMaterial color={powered ? "#ffd699" : slate} emissive={powered && !preview ? "#ff9749" : "#000000"} emissiveIntensity={.8}
          transparent={preview} opacity={preview ? .43 : 1} />
      </mesh>
    </group>}
  </>;
}

const decor: Record<DecorPiece["item"], Voxel[]> = {
  tree: [[0, .10, 0, .046, .19, .046, "#795538"], [0, .23, 0, .19, .14, .19, green], [0, .32, 0, .13, .09, .13, "#88bf58"]],
  garden: [[0, .04, 0, .42, .06, .42, "#6b9e51"], ...[-.12, .12].flatMap(x => [-.12, .12].map((z): Voxel => [x, .09, z, .09, .05, .09, "#e7a4b9"]))],
  road: [[0, .035, 0, .23, .05, .44, "#6b707e"], ...[-.13, 0, .13].map((z): Voxel => [0, .064, z, .025, .008, .07, "#e6d9a0"])],
  lamp: [[0, .06, 0, .08, .08, .08, dark], [0, .18, 0, .035, .18, .035, wall], [0, .29, 0, .075, .065, .075, amber]],
  tower: [[0, .19, 0, .20, .32, .20, wall], [0, .38, 0, .24, .065, .24, blue], [0, .44, 0, .14, .06, .14, mint]],
  plaza: [[0, .035, 0, .43, .05, .43, stone], [0, .09, 0, .19, .07, .19, dark], [0, .16, 0, .1, .1, .1, mint]],
};

export function VoxelDecoration({ piece }: { piece: DecorPiece }) {
  return <group rotation={[0, piece.rotation * Math.PI / 2, 0]}><VoxelBlocks blocks={decor[piece.item]} /></group>;
}
