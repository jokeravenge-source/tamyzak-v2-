import type { GalaxyItem } from "./catalog";

export const DISTRICT_COLORS = {
  solar: "#467fbb",
  greenhouse: "#4bba78",
  habitat: "#929fc1",
} as const satisfies Partial<Record<GalaxyItem, string>>;

export function hasDistrict(item: GalaxyItem): item is keyof typeof DISTRICT_COLORS {
  return Object.prototype.hasOwnProperty.call(DISTRICT_COLORS, item);
}

const OFFSETS = [[-.28, -.14], [.27, .16], [-.18, .25], [.18, -.25]] as const;

export function ColonyDistrict({ item }: { item: keyof typeof DISTRICT_COLORS }) {
  return <>
    {item === "habitat" && <mesh position={[0, -.018, 0]}>
      <cylinderGeometry args={[.33, .35, .026, 12]} />
      <meshStandardMaterial color="#7488b0" metalness={.15} />
    </mesh>}
    {OFFSETS.map(([x, z], index) => <group key={x} position={[x, -.027, z]}>
      {item === "greenhouse" ? <>
        <mesh position={[0, .055, 0]}><cylinderGeometry args={[.016, .022, .14, 6]} /><meshStandardMaterial color="#765248" /></mesh>
        <mesh position={[0, .15 + (index % 2) * .036, 0]}><coneGeometry args={[.088, .19, 7]} /><meshStandardMaterial color={index % 2 ? "#91e083" : "#37a884"} /></mesh>
      </> : <>
        <mesh position={[0, .025, 0]}><boxGeometry args={[.055, .08, .055]} /><meshStandardMaterial color="#436084" /></mesh>
        <mesh position={[0, .076, 0]}><boxGeometry args={[.061, .025, .061]} />
          <meshStandardMaterial color={item === "solar" ? "#9cfffe" : "#ffe9bb"} emissive={item === "solar" ? "#4dbfff" : "#fbba63"} emissiveIntensity={.56} />
        </mesh>
      </>}
    </group>)}
  </>;
}
