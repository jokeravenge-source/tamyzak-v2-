import { GALAXY_ITEMS, type GalaxyItem } from "./catalog";

const WHITE = "#ecf4ff";
const METAL = "#6480a6";
const BASE = "#28344f";

export function GalaxyStructure({ item }: { item: GalaxyItem }) {
  const light = GALAXY_ITEMS[item].color;
  switch (item) {
    case "beacon":
      return <>
        <mesh position={[0, .16, 0]}>
          <cylinderGeometry args={[.075, .12, .28, 8]} />
          <meshStandardMaterial color={WHITE} metalness={.35} />
        </mesh>
        <mesh position={[0, .31, 0]}>
          <cylinderGeometry args={[.13, .145, .09, 10]} />
          <meshStandardMaterial color={METAL} />
        </mesh>
        <mesh position={[0, .4, 0]}>
          <octahedronGeometry args={[.10]} />
          <meshStandardMaterial color={light} emissive={light} emissiveIntensity={.75} />
        </mesh>
      </>;
    case "solar":
      return <>
        <mesh position={[0, .12, 0]}>
          <cylinderGeometry args={[.04, .09, .25, 8]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
        <group position={[0, .27, 0]} rotation={[.55, -.08, 0]}>
          <mesh><boxGeometry args={[.4, .08, .26]} /><meshStandardMaterial color={METAL} /></mesh>
          <mesh position={[0, .047, 0]}><boxGeometry args={[.36, .02, .22]} /><meshStandardMaterial color={light} emissive={light} emissiveIntensity={.16} metalness={.4} /></mesh>
          {[-.096, 0, .096].map(x => <mesh key={x} position={[x, .06, 0]}><boxGeometry args={[.009, .007, .22]} /><meshStandardMaterial color={BASE} /></mesh>)}
        </group>
      </>;
    case "greenhouse":
      return <>
        <mesh position={[0, .07, 0]}>
          <cylinderGeometry args={[.21, .21, .08, 14]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
        {[-.09, 0, .09].map((x, index) => (
          <mesh key={x} position={[x, .18, index === 1 ? -.035 : .055]}>
            <icosahedronGeometry args={[index === 1 ? .09 : .068, 1]} />
            <meshStandardMaterial color={light} />
          </mesh>
        ))}
        <mesh position={[0, .1, 0]}>
          <sphereGeometry args={[.207, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#b2ffda" metalness={.1} transparent opacity={.33} depthWrite={false} roughness={.22} />
        </mesh>
      </>;
    case "telescope":
      return <>
        <mesh position={[0, .135, 0]}><cylinderGeometry args={[.055, .105, .25, 8]} /><meshStandardMaterial color={WHITE} /></mesh>
        <group position={[0, .28, 0]} rotation={[.38, .15, -.98]}>
          <mesh><cylinderGeometry args={[.083, .055, .35, 10]} /><meshStandardMaterial color={WHITE} /></mesh>
          <mesh position={[0, .17, 0]}><cylinderGeometry args={[.095, .087, .075, 10]} /><meshStandardMaterial color={METAL} /></mesh>
          <mesh position={[0, .21, 0]}><cylinderGeometry args={[.072, .072, .013, 12]} /><meshStandardMaterial color={light} emissive={light} emissiveIntensity={.42} /></mesh>
        </group>
      </>;
    case "relay":
      return <>
        <mesh position={[0, .15, 0]}><cylinderGeometry args={[.025, .075, .29, 10]} /><meshStandardMaterial color={WHITE} /></mesh>
        <group position={[0, .32, 0]} rotation={[.75, 0, .36]}>
          <mesh scale={[1, .32, 1]}><sphereGeometry args={[.168, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color={light} metalness={.2} /></mesh>
          <mesh position={[0, .072, 0]}><cylinderGeometry args={[.008, .012, .15, 6]} /><meshStandardMaterial color={WHITE} /></mesh>
          <mesh position={[0, .145, 0]}><sphereGeometry args={[.022, 8, 6]} /><meshStandardMaterial color={WHITE} emissive={light} emissiveIntensity={.46} /></mesh>
        </group>
      </>;
    case "habitat":
      return <>
        {[-.127, .127].map((x, index) => <group key={x} position={[x, .16, index ? -.025 : .025]}>
          <mesh><cylinderGeometry args={[.102, .113, .24, 10]} /><meshStandardMaterial color={WHITE} /></mesh>
          <mesh position={[0, .12, 0]}><sphereGeometry args={[.102, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={light} emissive={light} emissiveIntensity={.19} /></mesh>
          <mesh position={[0, .025, 0]}><cylinderGeometry args={[.106, .106, .045, 10]} /><meshStandardMaterial color={BASE} /></mesh>
        </group>)}
        <mesh position={[0, .12, 0]}><boxGeometry args={[.19, .1, .115]} /><meshStandardMaterial color={METAL} /></mesh>
      </>;
    case "shuttle":
      return <>
        <mesh position={[0, .26, 0]}><cylinderGeometry args={[.074, .094, .36, 12]} /><meshStandardMaterial color={WHITE} /></mesh>
        <mesh position={[0, .48, 0]}><coneGeometry args={[.076, .17, 12]} /><meshStandardMaterial color={light} metalness={.26} /></mesh>
        <mesh position={[0, .32, .075]}><sphereGeometry args={[.047, 10, 8]} /><meshStandardMaterial color="#457cbb" metalness={.5} /></mesh>
        {[-1, 1].map(side => <mesh key={side} position={[side * .105, .15, 0]} rotation={[0, 0, -side * .3]}>
          <boxGeometry args={[.044, .18, .10]} /><meshStandardMaterial color={light} />
        </mesh>)}
      </>;
  }
}
