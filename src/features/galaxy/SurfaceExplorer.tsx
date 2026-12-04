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
    if (reduceMotion || direction.dot(target) < 0) direction.copy(target);
    else direction.lerp(target, Math.min(1, Math.max(delta, 1 / 60) * 10)).normalize();
    const radius = surfaceRadius(direction);
    north.copy(UP).addScaledVector(direction, -direction.y).normalize();
    east.crossVectors(UP, direction).normalize();
    forward.copy(north).multiplyScalar(Math.cos(heading)).addScaledVector(east, Math.sin(heading));
    camera.position.copy(direction).multiplyScalar(radius + .23);
    camera.up.copy(direction);
    sight.copy(forward).multiplyScalar(Math.cos(pitch)).addScaledVector(direction, Math.sin(pitch));
    camera.lookAt(sight.add(camera.position));
    if (direction.distanceToSquared(target) > .000001) invalidate();
  });

  return null;
}
