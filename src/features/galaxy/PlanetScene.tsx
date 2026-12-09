import { useLayoutEffect, useMemo, useRef, type ElementRef } from "react";
import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import type { AppLanguage } from "@/components/LanguageGate";
import type { ProfileCharacter } from "@/lib/profileCharacter";
import { GALAXY_BIOMES, GALAXY_ITEMS, GALAXY_PLOTS, itemAtPlot, type GalaxyItem, type GalaxyPlanet, type GalaxyPlot, type GalaxyPosition } from "./catalog";
import { VoxelDecoration } from "./DecorStructure";
import { groundHeight, landingAt, voxelRandom } from "./islandLayout";
import { PlanetLandscape } from "./PlanetLandscape";
import { DECOR, DECOR_SCALE, DECOR_SLOTS, type DecorItem, type DecorMap } from "./shop";
import { PlanetAvatar, SurfaceExplorer } from "./SurfaceExplorer";
import type { ColonyResources } from "./survival";
import { VoxelBuilding } from "./VoxelStructures";
import { buildingAppearance } from "./voxelBuildingModels";
import { VoxelTerrain } from "./VoxelTerrain";

const cameraSettings = { position: [21, 28, 35] as [number, number, number], fov: 38, near: .12, far: 225 };
const overview = new Vector3(0, -1.65, .5);
const viewDirection = new Vector3(.28, .58, .76).normalize();
const markerLabelStyle = { top: 0, left: 0, pointerEvents: "none" } as const;

type SceneProps = {
  world: GalaxyPlanet;
  language: AppLanguage;
  fallback: React.ReactNode;
  selectedPlot: GalaxyPlot | null;
  previewItem?: GalaxyItem;
  previewDecor?: DecorItem | null;
  decorCloseUp?: boolean;
  selectedDecorSlot?: number | null;
  onPlot?: (plot: GalaxyPlot) => void;
  onDecorSlot?: (slot: number) => void;
  decor?: DecorMap;
  resources?: ColonyResources;
  location: GalaxyPosition | null;
  avatar: ProfileCharacter | null;
  heading: number;
  pitch: number;
  reduceMotion: boolean;
  animate: boolean;
};

function Sky({ seed }: { seed: number }) {
  const stars = useMemo(() => {
    const positions = new Float32Array(960 * 3);
    for (let i = 0; i < 960; i++) {
      const height = voxelRandom(i, 1, seed) * 2 - 1;
      const angle = voxelRandom(i, 2, seed) * Math.PI * 2;
      const radius = 72 + voxelRandom(i, 3, seed) * 63;
      const width = Math.sqrt(1 - height * height) * radius;
      positions.set([width * Math.cos(angle), height * radius, width * Math.sin(angle)], i * 3);
    }
    return positions;
  }, [seed]);
  return <points>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry>
    <pointsMaterial color="#d4e3ff" size={.19} sizeAttenuation transparent opacity={.7} depthWrite={false} />
  </points>;
}

function Footprint({ size, color }: { size: number; color: string }) {
  const edge = size / 2;
  return <group position={[0, .10, 0]}>
    {[-edge, edge].map(offset => <group key={offset}>
      <mesh position={[0, 0, offset]}>
        <boxGeometry args={[size + .07, .045, .065]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={[offset, 0, 0]}>
        <boxGeometry args={[.065, .045, size]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>)}
  </group>;
}

function Marker({ height, color, size = .22 }: { height: number; color: string; size?: number }) {
  return <mesh position={[0, height, 0]} rotation={[0, .38, 0]}>
    <octahedronGeometry args={[size]} />
    <meshBasicMaterial color={color} toneMapped={false} />
  </mesh>;
}

function Lots({ world, language, selectedPlot, previewItem, previewDecor, decor, selectedDecorSlot, onPlot, onDecorSlot, resources, animate }: SceneProps) {
  const number = new Intl.NumberFormat(language === "ar" ? "ar-IQ" : "en");
  const ar = language === "ar";
  return <>
    {GALAXY_PLOTS.map(site => {
      const item = itemAtPlot(world.placements, site.id);
      const selected = selectedPlot === site.id;
      const preview = selected && !item ? previewItem : undefined;
      const model = item ?? preview;
      const powered = item ? resources?.active[item] ?? true : false;
      const color = selected ? "#ffca74" : powered ? "#86ecae" : "#e7ac64";
      const width = 9.2;
      const buildingLevel = item ? resources?.buildingLevels[item] ?? 1 : 1;
      const gearLevel = item ? resources?.gearLevels[item] ?? 1 : 1;
      const level = Math.max(buildingLevel, gearLevel);
      const height = width + (buildingLevel - 1) * .29 + (gearLevel - 1) * .22;
      const markerHeight = model ? buildingAppearance(model, level).height * height + .84 : .72;
      const choose = onPlot ? (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (event.delta <= 5) onPlot(site.id);
      } : undefined;
      return <group key={site.id} position={[site.x, groundHeight(site), site.z]} onClick={choose}>
        <mesh position={[0, .024, 0]} receiveShadow>
          <boxGeometry args={[4.6, .064, 4.6]} />
          <meshStandardMaterial color="#767581" roughness={.93} transparent={!model} opacity={model ? 1 : 0} depthWrite={!!model} />
        </mesh>
        {!item && !selected && [-2.12, 2.12].flatMap(x => [-2.12, 2.12].map(z => <mesh key={x + ":" + z} position={[x, .10, z]}>
          <boxGeometry args={[.44, .20, .44]} /><meshStandardMaterial color="#a6a494" roughness={.91} />
        </mesh>))}
        {selected && <Footprint size={4.48} color={color} />}
        {model && <group position={[0, .062, 0]} scale={[width, height, width]}>
          <VoxelBuilding item={model} powered={powered} level={level} preview={!!preview} animate={animate} />
        </group>}
        {powered && item === "greenhouse" && <pointLight position={[0, 2.05, .46]} color="#ffc48d" intensity={37} distance={6.5} />}
        {powered && item === "beacon" && <pointLight position={[0, 2.5, 1]} color="#6ce7ff" intensity={17} distance={5.5} />}
        {item && <Marker color={color} height={markerHeight} />}
        {selected && <Html center occlude position={[0, markerHeight + .51, 0]} zIndexRange={[7, 2]} style={markerLabelStyle}>
          <span className="galaxy-site-label" dir={ar ? "rtl" : "ltr"}>
            {preview && (ar ? "معاينة · " : "Preview · ")}
            {model ? GALAXY_ITEMS[model][language] : (ar ? "موقع " : "Site ") + number.format(site.id)}
            {item && resources && !powered ? ar ? " · يحتاج طاقة" : " · Needs power" : null}
          </span>
        </Html>}
      </group>;
    })}
    {DECOR_SLOTS.map(site => {
      const piece = decor?.[site.id];
      const selected = selectedDecorSlot === site.id;
      const preview = selected && !piece && previewDecor ? { item: previewDecor, rotation: 0 } : null;
      const model = piece ?? preview;
      if (!model && !onDecorSlot) return null;
      const height = model ? DECOR[model.item].height * DECOR_SCALE : .23;
      const choose = onDecorSlot ? (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (event.delta <= 5) onDecorSlot(site.id);
      } : undefined;
      return <group key={site.id} position={[site.x, groundHeight(site), site.z]} onClick={choose}>
        {(selected || !model) && <Footprint size={selected ? site.widthScale * .52 : 1.88} color={selected ? "#ffca74" : "#b29adb"} />}
        {model ? <VoxelDecoration piece={model} biome={world.biome} widthScale={site.widthScale} preview={!!preview} animate={animate} /> : <mesh position={[0, .037, 0]}>
          <boxGeometry args={[1.65, .075, 1.65]} /><meshStandardMaterial color="#615678" />
        </mesh>}
        {piece && <Marker color={selected ? "#ffca74" : DECOR[piece.item].color} height={height + .29} size={.15} />}
        {selected && <Html center occlude position={[0, height + .65, 0]} zIndexRange={[7, 2]} style={markerLabelStyle}>
          <span className="galaxy-site-label" dir={ar ? "rtl" : "ltr"}>
            {preview && (ar ? "معاينة · " : "Preview · ")}
            {model ? DECOR[model.item][language] : (ar ? "موقع زينة " : "Decor site ") + number.format(site.id)}
          </span>
        </Html>}
      </group>;
    })}
  </>;
}

function OverviewCamera({ selectedPlot, selectedDecorSlot, decorCloseUp, decorHeight, reduceMotion }: {
  selectedPlot: GalaxyPlot | null;
  selectedDecorSlot?: number | null;
  decorCloseUp?: boolean;
  decorHeight: number;
  reduceMotion: boolean;
}) {
  const { camera, size, invalidate } = useThree();
  const controls = useRef<ElementRef<typeof OrbitControls>>(null);
  const shift = useMemo(() => new Vector3(), []);
  const decorSite = DECOR_SLOTS.find(site => site.id === selectedDecorSlot);
  const target = useMemo(() => {
    const plot = decorSite ?? GALAXY_PLOTS.find(site => site.id === selectedPlot);
    if (!plot) return overview;
    return decorCloseUp
      ? new Vector3(plot.x, groundHeight(plot) + Math.max(.66, decorHeight * .47), plot.z)
      : new Vector3(plot.x * .42, groundHeight(plot) * .32 - 1.1, plot.z * .42);
  }, [decorSite, selectedPlot, decorCloseUp, decorHeight]);
  const direction = useMemo(() => {
    if (!decorCloseUp || !decorSite) return viewDirection;
    return new Vector3(decorSite.x, 0, decorSite.z).normalize().multiplyScalar(.75).setY(.66);
  }, [decorCloseUp, decorSite]);
  const aspect = size.width / Math.max(1, size.height);
  const distance = decorCloseUp ? Math.max(7.8, (decorHeight + 1.8) * 1.5, 5.9 / Math.max(.32, aspect))
    : Math.max(37, 51 / Math.max(.35, aspect)) / (2 * Math.tan(cameraSettings.fov * Math.PI / 360));
  const startingTarget = decorCloseUp ? target : overview;
  useLayoutEffect(() => {
    if (!controls.current) return;
    camera.position.copy(startingTarget).addScaledVector(direction, distance);
    controls.current.target.copy(startingTarget);
    controls.current.update();
    invalidate();
  }, [camera, direction, distance, startingTarget, invalidate]);
  useFrame((_, delta) => {
    const orbit = controls.current;
    if (!orbit || orbit.target.distanceToSquared(target) < .0004) return;
    shift.subVectors(target, orbit.target).multiplyScalar(reduceMotion ? 1 : 1 - Math.exp(-Math.max(delta, .012) * 9));
    orbit.target.add(shift);
    camera.position.add(shift);
    orbit.update();
    invalidate();
  }, -2);
  return <OrbitControls ref={controls} enablePan={false} enableDamping={!reduceMotion} dampingFactor={.16}
    minDistance={decorCloseUp ? 4.5 : 19} maxDistance={Math.max(85, distance * 1.35)}
    minPolarAngle={.22} maxPolarAngle={1.45} rotateSpeed={.65} />;
}

export default function PlanetScene(props: SceneProps) {
  const { world, location, heading, pitch, selectedPlot, selectedDecorSlot, decorCloseUp, reduceMotion, animate } = props;
  const accent = GALAXY_BIOMES[world.biome].glow;
  const selectedDecoration = selectedDecorSlot == null ? null : props.decor?.[selectedDecorSlot]?.item ?? props.previewDecor;
  const decorHeight = decorCloseUp && selectedDecoration ? DECOR[selectedDecoration].height * DECOR_SCALE : 0;
  const terrain = useRef<Group>(null);
  const occluders = useMemo(() => [terrain], []);
  return <Canvas aria-hidden="true" className="touch-none" fallback={props.fallback} shadows frameloop="demand"
    dpr={[1, 1.35]} camera={cameraSettings} gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}>
    <hemisphereLight args={["#c4deff", "#42304a", 1.5]} />
    <directionalLight position={[-23, 31, 13]} color="#ffd6ad" intensity={2.65} castShadow
      shadow-mapSize={[1024, 1024]} shadow-camera-left={-29} shadow-camera-right={29} shadow-camera-top={29} shadow-camera-bottom={-29}
      shadow-camera-far={96} shadow-normalBias={.11} shadow-bias={-.0003} />
    <directionalLight position={[14, 6, -29]} color={accent} intensity={.93} />
    <Sky seed={world.seed} />
    <group ref={terrain}>
      <VoxelTerrain biome={world.biome} seed={world.seed} animate={animate} />
      <PlanetLandscape biome={world.biome} seed={world.seed} />
      <Lots {...props} />
    </group>
    <PlanetAvatar location={location ?? landingAt(world.placements.beacon)} profile={props.avatar}
      heading={location ? heading : null} reduceMotion={reduceMotion} occluders={occluders} />
    {location ? <SurfaceExplorer location={location} heading={heading} pitch={pitch} placements={world.placements} reduceMotion={reduceMotion} />
      : <OverviewCamera selectedPlot={selectedPlot} selectedDecorSlot={selectedDecorSlot} decorCloseUp={decorCloseUp} decorHeight={decorHeight} reduceMotion={reduceMotion} />}
  </Canvas>;
}
