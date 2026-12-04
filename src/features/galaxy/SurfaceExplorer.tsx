import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Group, Vector3 } from "three";
import CharacterAvatar from "@/components/CharacterAvatar";
import type { ProfileCharacter } from "@/lib/profileCharacter";
import type { GalaxyCoordinate } from "./catalog";

const UP = new Vector3(0, 1, 0);

export function atCoordinate({ latitude, longitude }: GalaxyCoordinate) {
  const lat = latitude * Math.PI / 180, lon = longitude * Math.PI / 180;
  return new Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
}

export function SurfaceExplorer({ location, avatar, surfaceRadius, reduceMotion }: {
  location: GalaxyCoordinate;
  avatar: ProfileCharacter | null;
  surfaceRadius: (point: Vector3) => number;
  reduceMotion: boolean;
}) {
  const marker = useRef<Group>(null);
  const invalidate = useThree(state => state.invalidate);
  const target = useMemo(() => atCoordinate(location), [location]);
  const current = useRef(target.clone());
  const north = useMemo(() => new Vector3(), []);
  const sight = useMemo(() => new Vector3(), []);

  useFrame(({ camera }, delta) => {
    const direction = current.current;
    if (reduceMotion || direction.dot(target) < 0) direction.copy(target);
    else direction.lerp(target, Math.min(1, Math.max(delta, 1 / 60) * 10)).normalize();
    const radius = surfaceRadius(direction);
    north.copy(UP).addScaledVector(direction, -direction.y).normalize();
    marker.current?.position.copy(direction).multiplyScalar(radius + .012);
    marker.current?.quaternion.setFromUnitVectors(UP, direction);
    camera.position.copy(direction).multiplyScalar(radius + 2.45).addScaledVector(north, -.95);
    camera.up.copy(UP);
    camera.lookAt(sight.copy(direction).multiplyScalar(radius - .05).addScaledVector(north, .28));
    if (direction.distanceToSquared(target) > .000001) invalidate();
  });

  return <group ref={marker}>
    <mesh position={[0, .036, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[.087, .105, 24]} />
      <meshBasicMaterial color="#d5faff" toneMapped={false} />
    </mesh>
    {avatar ? <Html distanceFactor={3.25} position={[0, .052, 0]} zIndexRange={[8, 1]}
      style={{ left: 0, top: 0, pointerEvents: "none", transform: "translate(-50%, -100%)" }}>
      <span aria-hidden="true" className="galaxy-surface-avatar"><CharacterAvatar gender={avatar.gender} traits={avatar.traits} size={64} /></span>
    </Html> : <>
      <mesh position={[0, .113, 0]}>
        <capsuleGeometry args={[.055, .085, 4, 10]} />
        <meshStandardMaterial color="#e6f7ff" roughness={.55} />
      </mesh>
      <mesh position={[0, .246, 0]}>
        <sphereGeometry args={[.064, 12, 10]} />
        <meshStandardMaterial color="#81d9f7" emissive="#195778" emissiveIntensity={.38} metalness={.4} />
      </mesh>
    </>}
  </group>;
}
