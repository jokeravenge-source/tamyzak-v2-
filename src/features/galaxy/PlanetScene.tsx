import { useCallback, useLayoutEffect, useMemo } from "react";
import { Html, OrbitControls } from "@react-three/drei";
import type { AppLanguage } from "@/components/LanguageGate";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { AdditiveBlending, Color, DoubleSide, MathUtils, Quaternion, Vector3 } from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { GALAXY_BIOMES, GALAXY_ITEMS, GALAXY_PLOTS, itemAtPlot, type GalaxyCoordinate, type GalaxyPlanet, type GalaxyPlot } from "./catalog";
import { VoxelBuilding, VoxelDecoration } from "./VoxelStructures";
import { VoxelTerrain } from "./VoxelTerrain";
import type { ColonyResources } from "./survival";
import { atCoordinate, SurfaceExplorer } from "./SurfaceExplorer";
import { DECOR, DECOR_SLOTS, type DecorMap } from "./shop";
import { PlanetLandscape } from "./PlanetLandscape";
import type { ProfileCharacter } from "@/lib/profileCharacter";

const RADIUS = 3.6;
const UP = new Vector3(0, 1, 0);
const noise = new ImprovedNoise();
const ORBIT_CAMERA = { position: [0, 1.9, 14.0] as [number, number, number], fov: 36, near: .2, far: 75 };

const siteCenters = [...GALAXY_PLOTS, ...DECOR_SLOTS].map(atCoordinate);

function heightAt(point: Vector3, seed: number) {
  const offset = (seed % 10007) / 53;
  const x = point.x + offset, y = point.y - offset, z = point.z + offset * .74;
  const continent = noise.noise(x * 1.65, y * 1.65, z * 1.65) * .82;
  const hills = noise.noise(x * 4.4, y * 4.4, z * 4.4) * .26;
  const ridge = 1 - Math.abs(noise.noise(x * 7.2, y * 7.2, z * 7.2));
  const detail = noise.noise(x * 19, y * 19, z * 19) * .055;
  const raw = continent + hills + detail + Math.pow(ridge, 4) * Math.max(0, continent) * .42 + .075;
  // Keep build sites and decoration lots stable and level enough for walking.
  let pad = 0;
  for (const center of siteCenters) pad = Math.max(pad, MathUtils.smoothstep(point.dot(center), .976, .9965));
  return MathUtils.lerp(raw, .13, pad);
}

// Match the cube-sphere cell centers used by VoxelTerrain, so placement and
// first-person camera heights follow the same stepped surface.
function surfaceAt(p:Vector3,seed:number){
  const {x,y,z}=p,ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z);
  const snap=(v:number)=>Math.max(-.975,Math.min(.975,(Math.floor((v+1)*20)+.5)/20-1));
  let center:Vector3;
  if(ax>=ay&&ax>=az)center=new Vector3(Math.sign(x),snap(y/ax),snap(z/ax));
  else if(ay>=az)center=new Vector3(snap(x/ay),Math.sign(y),snap(z/ay));
  else center=new Vector3(snap(x/az),snap(y/az),Math.sign(z));
  const h=heightAt(center.normalize(),seed);
  return RADIUS+Math.min(.30,Math.round(Math.max(0,h+.015)*.43/.045)*.045);
}

function starPositions(seed: number) {
  let state = seed + 1;
  const sample = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  return new Float32Array(Array.from({ length: 850 }, () => {
    const y = sample() * 2 - 1, angle = sample() * Math.PI * 2;
    const radius = 19 + sample() * 16, horizontal = Math.sqrt(1 - y * y);
    return [radius * horizontal * Math.cos(angle), radius * y, radius * horizontal * Math.sin(angle)];
  }).flat());
}

const atmosphereVertex = `
  varying vec3 viewNormal;
  varying vec3 viewPosition;
  void main() {
    vec4 point = modelViewMatrix * vec4(position, 1.0);
    viewNormal = normalize(normalMatrix * normal);
    viewPosition = -point.xyz;
    gl_Position = projectionMatrix * point;
  }
`;
const atmosphereFragment = `
  varying vec3 viewNormal;
  varying vec3 viewPosition;
  uniform vec3 glow;
  void main() {
    float edge = pow(1.0 - max(0.0, dot(normalize(viewNormal), normalize(viewPosition))), 3.7);
    gl_FragColor = vec4(glow, edge * .48);
  }
`;

function Planet({ world, selectedPlot, onPlot, language = "en", buildingLevels, gearLevels, decor, selectedDecorSlot, onDecorSlot, active }: SceneProps) {
  const { biome, seed } = world;

  const stars = useMemo(() => starPositions(world.seed), [world.seed]);
  const surfaceRadius = useCallback((point:Vector3)=>surfaceAt(point,seed),[seed]);
  const glow = GALAXY_BIOMES[world.biome].glow;
  const atmosphere = useMemo(() => ({ glow: { value: new Color(glow) } }), [glow]);


  return <>
    <hemisphereLight args={["#c9e4ff", "#4c365a", 1.45]} />
    <directionalLight position={[-5, 7, 6]} color="#fff0d4" intensity={2.8} />
    <directionalLight position={[5, -1, -3]} color={glow} intensity={1.35} />
    <points>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry>
      <pointsMaterial color="#c6d7ff" size={.065} transparent opacity={.82} depthWrite={false} />
    </points>

    <VoxelTerrain biome={biome} seed={seed} radius={surfaceRadius}/>
    <PlanetLandscape seed={seed} biome={biome} radius={surfaceRadius}/>
    <mesh>
      <sphereGeometry args={[RADIUS + .33, 80, 56]} />
      <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} uniforms={atmosphere}
        vertexShader={atmosphereVertex} fragmentShader={atmosphereFragment} />
    </mesh>
    {<group rotation={[-1.15, -.21, -.24]}>
      {[[4.18, 4.21, .60], [4.27, 4.40, .13], [4.48, 4.50, .36]].map(([inner, outer, opacity]) => (
        <mesh key={inner}>
          <ringGeometry args={[inner, outer, 100]} />
          <meshBasicMaterial color={glow} transparent opacity={opacity} side={DoubleSide} depthWrite={false} />
        </mesh>
      ))}
    </group>}

    {DECOR_SLOTS.map(slot => {
      const piece = decor?.[slot.id];
      if (!piece && !onDecorSlot) return null;
      const normal = atCoordinate(slot);
      const position = normal.clone().multiplyScalar(surfaceRadius(normal));
      const orientation = new Quaternion().setFromUnitVectors(UP, normal);
      const selected = slot.id === selectedDecorSlot;
      const color = selected ? "#fff4be" : piece ? "#78efbb" : "#ab9bff";
      return <group key={slot.id} position={position} quaternion={orientation} onClick={onDecorSlot ? event=>{event.stopPropagation();if(event.delta<=5)onDecorSlot(slot.id);} : undefined}>
        {(piece || onDecorSlot || selected) && <mesh position={[0,.024,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.235,.255,32]}/><meshBasicMaterial color={color} side={DoubleSide} transparent opacity={selected?1:.75}/></mesh>}
        {piece ? <VoxelDecoration piece={piece}/> : <mesh position={[0,.055,0]}><octahedronGeometry args={[.045]}/><meshBasicMaterial color={color}/></mesh>}
        {(piece || onDecorSlot) && <Html center occlude position={[0,piece?.item === "tower" ? .5 : .34,0]} style={{pointerEvents:"none"}} zIndexRange={[5,1]}><span style={{fontSize:10,fontWeight:800,color,background:"#11172be8",padding:"2px 5px",borderRadius:6,whiteSpace:"nowrap"}}>{piece ? "✓ "+DECOR[piece.item][language]+" · D"+slot.id : "+ D"+slot.id}</span></Html>}
      </group>;
    })}
    {GALAXY_PLOTS.map(plot => {
      const normal = atCoordinate(plot);
      const position = normal.clone().multiplyScalar(surfaceRadius(normal) - .012);
      const orientation = new Quaternion().setFromUnitVectors(UP, normal);
      const item = itemAtPlot(world.placements, plot.id);
      const selected = plot.id === selectedPlot;
      const level = item ? buildingLevels?.[item] ?? 1 : 1;
      const gear = item ? gearLevels?.[item] ?? 1 : 1;
      const color = selected ? "#eafffc" : item ? active && !active[item] ? "#ffc66d" : "#65ffb2" : "#5cb9ff";
      const choose = (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (event.delta <= 5) onPlot?.(plot.id);
      };

      return <group key={plot.id} position={position} quaternion={orientation} onClick={onPlot && choose}>
        <mesh position={[0, .002, 0]}>
          <boxGeometry args={[.44, .047, .44]} />
          <meshStandardMaterial color={item ? "#8b95a6" : "#486d53"} roughness={.82} metalness={.12} />
        </mesh>
        <mesh position={[0, .035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[selected ? .162 : .185, .217, 48]} />
          <meshBasicMaterial color={color} transparent opacity={selected ? 1 : .78} />
        </mesh>
        {Array.from({length: 8}, (_, i) => i * Math.PI / 4).map(angle => <mesh key={angle} position={[Math.sin(angle) * .226, .041, Math.cos(angle) * .226]}>
          <boxGeometry args={[.025, .018, .025]}/><meshBasicMaterial color={color} toneMapped={false}/>
        </mesh>)}
        <mesh position={[0, .048, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[.255, .265, 48]}/><meshBasicMaterial color={color} transparent opacity={.55} depthWrite={false} side={DoubleSide}/>
        </mesh>
        <Html center occlude position={[0, item ? .65 + (level - 1) * .055 : .22, 0]} zIndexRange={[5, 1]} style={{ pointerEvents: "none" }}>
          <span dir={language === "ar" ? "rtl" : "ltr"} style={{ whiteSpace: "nowrap", display: "block", color: item ? "#a6ffd0" : "#c9eaff", background: "#081326e8", border: "1px solid " + color, borderRadius: 8, padding: "4px 7px", fontSize: 10, fontWeight: 800, boxShadow: "0 0 10px " + color + "55" }}>
            {item ? "✓ " + GALAXY_ITEMS[item][language] + " · Lv. " + level + (gear > 1 ? " / G" + gear : "") + (active ? active[item] ? (language==="ar"?" · يعمل":" · Online") : (language==="ar"?" · بلا طاقة":" · No power") : "") : (language === "ar" ? "＋ موقع " : "＋ Site ") + plot.id}
          </span>
        </Html>
        
        {item ? <group scale={1 + (level - 1) * .08 + (gear - 1) * .06}><VoxelBuilding item={item} /></group> : <mesh position={[0, .052, 0]}>
          <octahedronGeometry args={[selected ? .075 : .052]} />
          <meshBasicMaterial color={color} />
        </mesh>}
      </group>;
    })}
  </>;
}

type SceneProps = {
  world: GalaxyPlanet;
  selectedPlot: GalaxyPlot | null;
  language?: AppLanguage;
  buildingLevels?: Partial<Record<keyof typeof GALAXY_ITEMS, number>>;
  gearLevels?: Partial<Record<keyof typeof GALAXY_ITEMS, number>>;
  decor?: DecorMap;
  selectedDecorSlot?: number|null;
  onDecorSlot?: (slot:number)=>void;
  onPlot?: (plot: GalaxyPlot) => void;
  active?: ColonyResources["active"];
};

function OrbitCamera() {
  const { camera, invalidate, size } = useThree();
  const aspect = size.width / Math.max(1,size.height);
  const distance = 14 / Math.min(1, Math.max(.40, aspect));
  useLayoutEffect(() => {
    camera.position.set(0, distance*.16, distance);
    camera.up.copy(UP);
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [camera, invalidate, distance]);
  return <OrbitControls enablePan={false} enableDamping={false} minDistance={7.2} maxDistance={Math.max(21,distance*1.35)} rotateSpeed={.63} />;
}

export default function PlanetScene(props: SceneProps & {
  fallback: React.ReactNode;
  location: GalaxyCoordinate | null;
  avatar: ProfileCharacter | null;
  reduceMotion: boolean;
  heading?: number;
  pitch?: number;
}) {
  return <Canvas
    aria-hidden="true"
    className="touch-none"
    fallback={props.fallback}
    frameloop="demand"
    dpr={[1, 1.6]}
    camera={ORBIT_CAMERA}
    gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
  >
    <Planet world={props.world} selectedPlot={props.selectedPlot} onPlot={props.onPlot} language={props.language} buildingLevels={props.buildingLevels} gearLevels={props.gearLevels} decor={props.decor} selectedDecorSlot={props.selectedDecorSlot} onDecorSlot={props.onDecorSlot} active={props.active} />
    {props.location ? <SurfaceExplorer location={props.location} avatar={props.avatar} reduceMotion={props.reduceMotion} heading={props.heading} pitch={props.pitch}
      surfaceRadius={point => surfaceAt(point, props.world.seed)} /> : <OrbitCamera />}
  </Canvas>;
}
