import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import type { ProfileCharacter } from "@/lib/profileCharacter";
import type { GalaxyCoordinate } from "./catalog";

const UP = new Vector3(0, 1, 0);

export function atCoordinate({ latitude, longitude }: GalaxyCoordinate) {
  const lat = latitude * Math.PI / 180, lon = longitude * Math.PI / 180;
  return new Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
}

export function SurfaceExplorer({ location, surfaceRadius, reduceMotion, heading = 0, pitch = 0 }: {
  location: GalaxyCoordinate;
  avatar: ProfileCharacter | null;
  surfaceRadius: (point: Vector3) => number;
  reduceMotion: boolean;
  heading?: number;
  pitch?: number;
}) {
  const { camera, invalidate } = useThree();
  const target = useMemo(() => atCoordinate(location), [location]);
  const current = useRef(target.clone());
  const north = useMemo(() => new Vector3(), []);
  const east = useMemo(() => new Vector3(), []);
  const sight = useMemo(() => new Vector3(), []);
  const forward = useMemo(() => new Vector3(), []);
  const right = useMemo(() => new Vector3(), []);
  const gait = useRef({ phase: 0, strength: 0 });

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { fov, near } = camera;
    camera.fov = 70;
    camera.near = .015;
    camera.updateProjectionMatrix();
    invalidate();
    return () => {
      camera.fov = fov;
      camera.near = near;
      camera.updateProjectionMatrix();
      invalidate();
    };
  }, [camera, invalidate]);

  useFrame(({ camera }, delta) => {
    const direction = current.current;
    const dt = Math.min(Math.max(delta, 1 / 120), .05);
    const moving = direction.distanceToSquared(target) > .000004;
    const stride = gait.current;
    if (reduceMotion) { stride.strength = 0; stride.phase = 0; }
    else {
      stride.strength += ((moving ? 1 : 0) - stride.strength) * (1 - Math.exp(-dt * 15));
      if (moving || stride.strength > .005) stride.phase = (stride.phase + dt * Math.PI * 2 * 3.6) % (Math.PI * 4);
    }
    if (reduceMotion || direction.dot(target) < 0) direction.copy(target);
    else direction.lerp(target, Math.min(1, Math.max(delta, 1 / 60) * 10)).normalize();
    const radius = surfaceRadius(direction);
    north.copy(UP).addScaledVector(direction, -direction.y).normalize();
    east.crossVectors(UP, direction).normalize();
    forward.copy(north).multiplyScalar(Math.cos(heading)).addScaledVector(east, Math.sin(heading));
    const bob = Math.sin(stride.phase) * .012 * stride.strength;
    const sway = Math.sin(stride.phase * .5) * .007 * stride.strength;
    right.crossVectors(forward, direction).normalize();
    camera.position.copy(direction).multiplyScalar(radius + .23 + bob).addScaledVector(right, sway);
    camera.up.copy(direction);
    sight.copy(forward).multiplyScalar(Math.cos(pitch)).addScaledVector(direction, Math.sin(pitch));
    camera.lookAt(sight.add(camera.position));
    if (!reduceMotion) camera.rotateZ(Math.sin(stride.phase * .5) * .009 * stride.strength);
    if (direction.distanceToSquared(target) > .000001 || stride.strength > .005) invalidate();
  });

  return null;
}
