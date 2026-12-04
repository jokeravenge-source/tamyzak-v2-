import { useEffect, useMemo } from "react";
import { OrbitControls } from "@react-three/drei";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { AdditiveBlending, Color, DoubleSide, Float32BufferAttribute, MathUtils, Quaternion, SphereGeometry, Vector3 } from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { GALAXY_BIOMES, GALAXY_ITEMS, GALAXY_PLOTS, itemAtPlot, type GalaxyPlot } from "./catalog";
import { GalaxyStructure } from "./GalaxyStructure";
import type { GalaxyWorld } from "./repository";

const RADIUS = 2.05;
const UP = new Vector3(0, 1, 0);
const noise = new ImprovedNoise();

function heightAt(point: Vector3, seed: number) {
  const offset = (seed % 10007) / 53;
  const x = point.x + offset, y = point.y - offset, z = point.z + offset * .74;
  return noise.noise(x * 1.7, y * 1.7, z * 1.7) * .75
    + noise.noise(x * 4.4, y * 4.4, z * 4.4) * .25
    + noise.noise(x * 10, y * 10, z * 10) * .105;
}

function radiusAt(height: number) {
  return RADIUS + Math.max(0, height + .03) * .072;
}

function terrainGeometry(biome: GalaxyWorld["biome"], seed: number) {
  const { water, land, peak } = GALAXY_BIOMES[biome];
  const seaColor = new Color(water);
  const landColor = new Color(land);
  const peakColor = new Color(peak);
  const current = new Color(), direction = new Vector3();
  const geometry = new SphereGeometry(1, 96, 64);
  const positions = geometry.attributes.position;
  const color = new Float32Array(positions.count * 3);

  for (let index = 0; index < positions.count; index++) {
    direction.fromBufferAttribute(positions, index).normalize();
    const height = heightAt(direction, seed);
    const coast = MathUtils.smoothstep(height, -.105, .045);
    const snow = MathUtils.smoothstep(height, .17, .55) * .76;
    const polar = MathUtils.smoothstep(Math.abs(direction.y), .82, .97) * (biome === "ember" ? .17 : .43);
    const detail = noise.noise(direction.x * 36 + seed % 79, direction.y * 36, direction.z * 36);
    current.copy(seaColor).lerp(landColor, coast).lerp(peakColor, Math.max(snow, polar)).multiplyScalar(1 + detail * .3);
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
  return new Float32Array(Array.from({ length: 210 }, () =>
    [(sample() - .5) * 28, (sample() - .5) * 18, -4 - sample() * 13],
  ).flat());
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
    gl_FragColor = vec4(glow, edge * .62);
  }
`;

function Planet({ world, selectedPlot, onPlot }: SceneProps) {
  const geometry = useMemo(() => terrainGeometry(world.biome, world.seed), [world.biome, world.seed]);
  const stars = useMemo(() => starPositions(world.seed), [world.seed]);
  const glow = GALAXY_BIOMES[world.biome].glow;
  const atmosphere = useMemo(() => ({ glow: { value: new Color(glow) } }), [glow]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return <>
    <hemisphereLight args={["#b9d8ff", "#2c183e", 1.14]} />
    <directionalLight position={[-4, 6, 5]} color="#fff3e1" intensity={2.55} />
    <directionalLight position={[5, -1, -3]} color={glow} intensity={.94} />
    <points>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry>
      <pointsMaterial color="#c6d7ff" size={.052} transparent opacity={.63} depthWrite={false} />
    </points>

    <mesh geometry={geometry} onClick={event => event.stopPropagation()}>
      <meshStandardMaterial vertexColors roughness={.89} metalness={.05} />
    </mesh>
    <mesh>
      <sphereGeometry args={[RADIUS + .065, 64, 42]} />
      <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending} uniforms={atmosphere}
        vertexShader={atmosphereVertex} fragmentShader={atmosphereFragment} />
    </mesh>
    {world.biome === "violet" && <group rotation={[-1.15, -.21, -.24]}>
      {[[2.54, 2.65, .52], [2.70, 2.85, .2]].map(([inner, outer, opacity]) => (
        <mesh key={inner}>
          <ringGeometry args={[inner, outer, 100]} />
          <meshBasicMaterial color={glow} transparent opacity={opacity} side={DoubleSide} depthWrite={false} />
        </mesh>
      ))}
    </group>}

    {GALAXY_PLOTS.map(plot => {
      const latitude = MathUtils.degToRad(plot.latitude);
      const longitude = MathUtils.degToRad(plot.longitude);
      const normal = new Vector3(Math.sin(longitude) * Math.cos(latitude), Math.sin(latitude), Math.cos(longitude) * Math.cos(latitude));
      const position = normal.clone().multiplyScalar(radiusAt(heightAt(normal, world.seed)) - .012);
      const orientation = new Quaternion().setFromUnitVectors(UP, normal);
      const item = itemAtPlot(world.placements, plot.id);
      const selected = plot.id === selectedPlot;
      const color = selected ? "#eafffc" : item ? GALAXY_ITEMS[item].color : "#72b5d5";
      const choose = (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (event.delta <= 5) onPlot(plot.id);
      };

      return <group key={plot.id} position={position} quaternion={orientation} onClick={choose}>
        <mesh position={[0, .002, 0]}>
          <cylinderGeometry args={[.215, .24, .047, 18]} />
          <meshStandardMaterial color={item ? "#253c62" : "#263957"} roughness={.69} metalness={.24} />
        </mesh>
        <mesh position={[0, .035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[selected ? .162 : .185, .217, 24]} />
          <meshBasicMaterial color={color} transparent opacity={selected ? 1 : .78} />
        </mesh>
        {item ? <GalaxyStructure item={item} /> : <mesh position={[0, .052, 0]}>
          <octahedronGeometry args={[selected ? .075 : .052]} />
          <meshBasicMaterial color={color} />
        </mesh>}
      </group>;
    })}
  </>;
}

type SceneProps = {
  world: GalaxyWorld;
  selectedPlot: GalaxyPlot | null;
  onPlot: (plot: GalaxyPlot) => void;
};

export default function PlanetScene(props: SceneProps & { label: string; fallback: React.ReactNode }) {
  return <Canvas
    aria-hidden="true"
    aria-label={props.label}
    className="touch-none"
    fallback={props.fallback}
    frameloop="demand"
    dpr={[1, 1.6]}
    camera={{ position: [0, 1.3, 9.6], fov: 36, near: .2, far: 48 }}
    gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
  >
    <Planet world={props.world} selectedPlot={props.selectedPlot} onPlot={props.onPlot} />
    <OrbitControls enablePan={false} enableDamping={false} minDistance={5.85} maxDistance={13} rotateSpeed={.63} />
  </Canvas>;
}
