import { useCallback, useEffect, useLayoutEffect, useMemo } from "react";
import { Html, OrbitControls } from "@react-three/drei";
import type { AppLanguage } from "@/components/LanguageGate";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { AdditiveBlending, Color, DoubleSide, Float32BufferAttribute, MathUtils, Quaternion, SphereGeometry, Vector3 } from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { GALAXY_BIOMES, GALAXY_ITEMS, GALAXY_PLOTS, itemAtPlot, type GalaxyCoordinate, type GalaxyPlanet, type GalaxyPlot } from "./catalog";
import { GalaxyStructure } from "./GalaxyStructure";
import { ColonyDistrict, DISTRICT_COLORS, hasDistrict } from "./ColonyDistrict";
import { atCoordinate, SurfaceExplorer } from "./SurfaceExplorer";
import { DECOR_SLOTS, type DecorMap } from "./shop";
import { DecorStructure } from "./DecorStructure";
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

function radiusAt(height: number) {
  return RADIUS + Math.min(.31, Math.max(0, height + .015) * .43);
}

function terrainGeometry({ biome, seed, placements }: GalaxyPlanet) {
  const districts = GALAXY_PLOTS.flatMap(plot => {
    const item = itemAtPlot(placements, plot.id);
    return item && hasDistrict(item) ? [{ center: atCoordinate(plot), color: new Color(DISTRICT_COLORS[item]) }] : [];
  });
  const { water, land, peak } = GALAXY_BIOMES[biome];
  const seaColor = new Color(water);
  const landColor = new Color(biome === "azure" ? "#4a9c52" : land);
  const shoreColor = new Color(biome === "azure" ? "#63c4bc" : water).lerp(landColor,.20);
  const cliffColor = new Color(biome === "azure" ? "#627088" : land).lerp(new Color("#69768f"),.38);
  const peakColor = new Color(peak);
  const current = new Color(), direction = new Vector3();
  const geometry = new SphereGeometry(1, 192, 128);
  const positions = geometry.attributes.position;
  const color = new Float32Array(positions.count * 3);

  for (let index = 0; index < positions.count; index++) {
    direction.fromBufferAttribute(positions, index).normalize();
    const height = heightAt(direction, seed);
    const coast = MathUtils.smoothstep(height, -.06, .085);
    const rock = MathUtils.smoothstep(height,.26,.46);
    const snow = MathUtils.smoothstep(height, .44, .67) * .95;
    const polar = MathUtils.smoothstep(Math.abs(direction.y), .82, .97) * (biome === "ember" ? .17 : .43);
    const detail = noise.noise(direction.x * 36 + seed % 79, direction.y * 36, direction.z * 36);
    const grain = noise.noise(direction.x * 85 + seed % 41, direction.y * 85, direction.z * 85);
    current.copy(seaColor).lerp(shoreColor, MathUtils.smoothstep(height,-.12,.01)).lerp(landColor, coast).lerp(cliffColor, rock).lerp(peakColor, Math.max(snow, polar * .5)).multiplyScalar(1 + detail * .29 + grain * .10);
    for (const district of districts) {
      const amount = MathUtils.smoothstep(direction.dot(district.center) + detail * .007, .984, .999);
      current.lerp(district.color, amount * .42);
    }
    current.toArray(color, index * 3);
    direction.multiplyScalar(radiusAt(height));
    positions.setXYZ(index, direction.x, direction.y, direction.z);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return geometry;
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

function Planet({ world, selectedPlot, onPlot, language = "en", buildingLevels, gearLevels, decor, selectedDecorSlot, onDecorSlot }: SceneProps) {
  const { biome, seed, placements } = world;
  const geometry = useMemo(() => terrainGeometry({ biome, seed, placements }), [biome, seed, placements]);
  const stars = useMemo(() => starPositions(world.seed), [world.seed]);
  const surfaceRadius = useCallback((point:Vector3)=>radiusAt(heightAt(point,seed)),[seed]);
  const glow = GALAXY_BIOMES[world.biome].glow;
  const atmosphere = useMemo(() => ({ glow: { value: new Color(glow) } }), [glow]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return <>
    <hemisphereLight args={["#c9e4ff", "#4c365a", 1.45]} />
    <directionalLight position={[-5, 7, 6]} color="#fff0d4" intensity={2.8} />
    <directionalLight position={[5, -1, -3]} color={glow} intensity={1.35} />
    <points>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry>
      <pointsMaterial color="#c6d7ff" size={.065} transparent opacity={.82} depthWrite={false} />
    </points>

    <mesh geometry={geometry} onClick={event => event.stopPropagation()}>
      <meshStandardMaterial vertexColors roughness={.89} metalness={.02} />
    </mesh>
    <mesh>
      <sphereGeometry args={[RADIUS + .004, 128, 80]} />
      <meshStandardMaterial color={GALAXY_BIOMES[biome].water} roughness={.24} metalness={.26} />
    </mesh>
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
      const position = normal.clone().multiplyScalar(radiusAt(heightAt(normal, world.seed)));
      const orientation = new Quaternion().setFromUnitVectors(UP, normal);
      const selected = slot.id === selectedDecorSlot;
      const color = selected ? "#fff4be" : piece ? "#78efbb" : "#ab9bff";
      return <group key={slot.id} position={position} quaternion={orientation} onClick={onDecorSlot ? event=>{event.stopPropagation();if(event.delta<=5)onDecorSlot(slot.id);} : undefined}>
        {(onDecorSlot || selected) && <mesh position={[0,.024,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.235,.255,32]}/><meshBasicMaterial color={color} side={DoubleSide} transparent opacity={selected?1:.75}/></mesh>}
        {piece ? <DecorStructure piece={piece}/> : <mesh position={[0,.055,0]}><octahedronGeometry args={[.045]}/><meshBasicMaterial color={color}/></mesh>}
        {onDecorSlot && <Html center occlude position={[0,piece?.item === "tower" ? .5 : .34,0]} style={{pointerEvents:"none"}} zIndexRange={[5,1]}><span style={{fontSize:10,fontWeight:800,color,background:"#11172be8",padding:"2px 5px",borderRadius:6,whiteSpace:"nowrap"}}>D{slot.id}</span></Html>}
      </group>;
    })}
    {GALAXY_PLOTS.map(plot => {
      const normal = atCoordinate(plot);
      const position = normal.clone().multiplyScalar(radiusAt(heightAt(normal, world.seed)) - .012);
      const orientation = new Quaternion().setFromUnitVectors(UP, normal);
      const item = itemAtPlot(world.placements, plot.id);
      const selected = plot.id === selectedPlot;
      const level = item ? buildingLevels?.[item] ?? 1 : 1;
      const gear = item ? gearLevels?.[item] ?? 1 : 1;
      const color = selected ? "#eafffc" : item ? "#65ffb2" : "#5cb9ff";
      const choose = (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (event.delta <= 5) onPlot?.(plot.id);
      };

      return <group key={plot.id} position={position} quaternion={orientation} onClick={onPlot && choose}>
        <mesh position={[0, .002, 0]}>
          <cylinderGeometry args={[.215, .24, .047, 32]} />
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
            {item ? "✓ " + GALAXY_ITEMS[item][language] + " · Lv. " + level + (gear > 1 ? " / G" + gear : "") : (language === "ar" ? "＋ موقع " : "＋ Site ") + plot.id}
          </span>
        </Html>
        {item && hasDistrict(item) && <ColonyDistrict item={item} />}
        {item ? <group scale={1 + (level - 1) * .08 + (gear - 1) * .06}><GalaxyStructure item={item} /></group> : <mesh position={[0, .052, 0]}>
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
    <Planet world={props.world} selectedPlot={props.selectedPlot} onPlot={props.onPlot} language={props.language} buildingLevels={props.buildingLevels} gearLevels={props.gearLevels} decor={props.decor} selectedDecorSlot={props.selectedDecorSlot} onDecorSlot={props.onDecorSlot} />
    {props.location ? <SurfaceExplorer location={props.location} avatar={props.avatar} reduceMotion={props.reduceMotion} heading={props.heading} pitch={props.pitch}
      surfaceRadius={point => radiusAt(heightAt(point, props.world.seed))} /> : <OrbitCamera />}
  </Canvas>;
}
