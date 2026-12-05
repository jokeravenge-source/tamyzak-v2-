import { GALAXY_ITEMS, type GalaxyItem } from "./catalog";

const WHITE = "#ecf4ff";
const METAL = "#6480a6";
const BASE = "#28344f";
const WINDOW = "#a5dfff";
const GOLD = "#ffe1a1";

function LitWindow({position,rotation=0}:{position:[number,number,number];rotation?:number}){
  return <group position={position} rotation={[0,rotation,0]}><mesh><boxGeometry args={[.061,.078,.015]}/><meshStandardMaterial color={BASE} metalness={.2}/></mesh><mesh position={[0,0,.01]}><boxGeometry args={[.045,.061,.007]}/><meshStandardMaterial color={GOLD} emissive="#ffb55f" emissiveIntensity={.7} roughness={.25}/></mesh></group>;
}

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
        <mesh position={[0,.065,0]}><cylinderGeometry args={[.15,.18,.06,24]}/><meshStandardMaterial color={METAL}/></mesh>
        <mesh position={[0,.34,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.17,.008,8,40]}/><meshBasicMaterial color={light}/></mesh>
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
          {[-.12,-.06,0,.06,.12].map(x => <mesh key={x} position={[x,.061,0]}><boxGeometry args={[.004,.006,.22]}/><meshStandardMaterial color="#c1dcff"/></mesh>)}
          {[-.055,0,.055].map(z=><mesh key={z} position={[0,.061,z]}><boxGeometry args={[.36,.006,.004]}/><meshStandardMaterial color="#c1dcff"/></mesh>)}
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
          <sphereGeometry args={[.207, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#b2ffda" metalness={.1} transparent opacity={.33} depthWrite={false} roughness={.22} />
        </mesh>
        {[0,Math.PI/3,2*Math.PI/3].map(a=><mesh key={a} position={[0,.10,0]} rotation={[0,a,0]}><torusGeometry args={[.208,.006,6,24,Math.PI]}/><meshStandardMaterial color="#e2f5ff" metalness={.3}/></mesh>)}
        <mesh position={[0,.102,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.208,.008,8,40]}/><meshStandardMaterial color={WHITE}/></mesh>
        <LitWindow position={[0,.09,.213]}/>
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
        <mesh position={[0,.11,0]}><cylinderGeometry args={[.19,.22,.18,24]}/><meshStandardMaterial color={WHITE} metalness={.16}/></mesh>
        <mesh position={[0,.20,0]}><sphereGeometry args={[.19,24,16,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color="#397ac2" emissive="#1f5a9d" emissiveIntensity={.36} metalness={.28} roughness={.23}/></mesh>
        <mesh position={[0,.205,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.193,.01,8,40]}/><meshBasicMaterial color={WINDOW}/></mesh>
        <mesh position={[0,.41,0]}><cylinderGeometry args={[.012,.023,.09,8]}/><meshStandardMaterial color={WHITE}/></mesh>
        <mesh position={[0,.46,0]}><sphereGeometry args={[.024,10,8]}/><meshBasicMaterial color={light}/></mesh>
        {[-1,0,1].map(i=><LitWindow key={i} position={[Math.sin(i*.62)*.19,.11,Math.cos(i*.62)*.19]} rotation={i*.62}/>)}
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
        <mesh position={[0,.075,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.18,.01,8,36]}/><meshBasicMaterial color={light}/></mesh>
        <mesh position={[0, .32, .075]}><sphereGeometry args={[.047, 10, 8]} /><meshStandardMaterial color="#457cbb" metalness={.5} /></mesh>
        {[-1, 1].map(side => <mesh key={side} position={[side * .105, .15, 0]} rotation={[0, 0, -side * .3]}>
          <boxGeometry args={[.044, .18, .10]} /><meshStandardMaterial color={light} />
        </mesh>)}
      </>;
  }
}
