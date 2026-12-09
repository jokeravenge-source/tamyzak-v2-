import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, DoubleSide, Object3D, type Group, type InstancedMesh } from "three";
import type { GalaxyItem } from "./catalog";
import { buildingAppearance, buildingMaterials, type Voxel } from "./voxelBuildingModels";

export type { Voxel } from "./voxelBuildingModels";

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

const { stone, dark, slate, copper, alloy, enamel } = buildingMaterials;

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
const finder: Voxel[] = [
  [.042, .16, 0, .103, .025, .032, copper], [.085, .191, 0, .047, .101, .045, enamel],
  [.085, .246, 0, .041, .018, .04, alloy],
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

export function VoxelBuilding({ item, powered, level = 1, preview = false, animate = false }: {
  item: GalaxyItem;
  powered: boolean;
  level?: number;
  preview?: boolean;
  animate?: boolean;
}) {
  const { blocks, lamps, unlit } = buildingAppearance(item, level);
  const rim = level >= 4 ? .089 : .072;
  return <>
    <VoxelBlocks blocks={blocks} preview={preview} />
    <VoxelBlocks blocks={powered || preview ? lamps : unlit} preview={preview}
      emission={powered && !preview ? item === "beacon" || item === "solar" ? "#399eba" : "#ad7047" : undefined} />
    {item === "solar" && [-.111, .111].map(x => <group key={x} position={[x, .223, -.022]} rotation={[.34, 0, 0]}>
      <VoxelBlocks blocks={solarRack} preview={preview} />
    </group>)}
    {item === "greenhouse" && <Greenhouse preview={preview} running={powered && animate} />}
    {item === "telescope" && <group position={[0, .398, -.032]} rotation={[.87, 0, -.22]}>
      {level >= 2 && <VoxelBlocks blocks={finder} preview={preview} />}
      <mesh position={[0, .122, 0]} castShadow={!preview}>
        <cylinderGeometry args={[rim - .008, .051, .255, 8]} />
        <meshStandardMaterial color={preview ? "#accdff" : slate} transparent={preview} opacity={preview ? .43 : 1} />
      </mesh>
      <mesh position={[0, .253, 0]} castShadow={!preview}>
        <cylinderGeometry args={[rim, rim, .049, 8]} />
        <meshStandardMaterial color={preview ? "#accdff" : level >= 4 ? alloy : copper} transparent={preview} opacity={preview ? .43 : 1} />
      </mesh>
      <mesh position={[0, .280, 0]}>
        <cylinderGeometry args={[rim - .022, rim - .02, .01, 8]} />
        <meshStandardMaterial color={powered ? "#ffd699" : slate} emissive={powered && !preview ? "#ff9749" : "#000000"} emissiveIntensity={.8}
          transparent={preview} opacity={preview ? .43 : 1} />
      </mesh>
    </group>}
  </>;
}
