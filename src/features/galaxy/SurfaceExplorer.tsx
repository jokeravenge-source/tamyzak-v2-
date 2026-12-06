import { Component, Suspense, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, PerspectiveCamera, Vector3, type Group } from "three";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { getCharacterVariant } from "@/lib/characterAccessoryFit";
import type { ProfileCharacter } from "@/lib/profileCharacter";
import { GALAXY_PLOTS, itemAtPlot, type GalaxyPlacements, type GalaxyPosition } from "./catalog";
import { DefaultPlanetAvatar, type PlanetAvatarMotion } from "./DefaultPlanetAvatar";
import { groundHeight } from "./islandLayout";

export function SurfaceExplorer({ location, heading, pitch, placements, reduceMotion }: {
  location: GalaxyPosition;
  heading: number;
  pitch: number;
  placements: GalaxyPlacements;
  reduceMotion: boolean;
}) {
  const look = useMemo(() => new Vector3(), []);
  const desiredLook = useMemo(() => new Vector3(), []);
  const desiredPosition = useMemo(() => new Vector3(), []);
  const buildings = useMemo(() => GALAXY_PLOTS.filter(site => itemAtPlot(placements, site.id)), [placements]);
  const { size, camera, invalidate } = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { fov, near } = camera;
    camera.fov = 59;
    camera.near = .07;
    camera.updateProjectionMatrix();
    invalidate();
    return () => {
      camera.fov = fov;
      camera.near = near;
      camera.updateProjectionMatrix();
      invalidate();
    };
  }, [camera, invalidate]);
  useLayoutEffect(() => invalidate(), [location, heading, pitch, invalidate]);
  useFrame(({ camera, invalidate }, delta) => {
    const { x, z } = location;
    const y = groundHeight(location);
    const sx = Math.sin(heading), sz = Math.cos(heading);
    const backX = -.978 * sx + .207 * sz, backZ = .978 * sz + .207 * sx;
    let distance = size.width < 600 ? 6.3 : 7.7;
    for (const site of buildings) {
      const dx = site.x - x, dz = site.z - z;
      const along = dx * backX + dz * backZ;
      const across = Math.abs(dx * backZ - dz * backX);
      if (along > 0 && across < 2.65) distance = Math.min(distance, Math.max(2.2, along - 2.7));
    }
    const behind = { x: x + backX * distance, z: z + backZ * distance };
    desiredPosition.set(behind.x, Math.max(groundHeight(behind) + 2.4, y + 5.8 + pitch * 2.5), behind.z);
    desiredLook.set(x + sx * 1.05, y + 1.14 + pitch * 2.7, z - sz * 1.05);
    const blend = reduceMotion ? 1 : 1 - Math.exp(-MathUtils.clamp(delta, .012, .05) * 10);
    camera.position.lerp(desiredPosition, blend);
    look.lerp(desiredLook, blend);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    if (camera.position.distanceToSquared(desiredPosition) + look.distanceToSquared(desiredLook) > .001) invalidate();
  }, -2);
  return null;
}

class AvatarModelBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function restingFacing(heading: number | null) {
  return heading === null ? .32 : Math.PI - heading;
}

export function PlanetAvatar({ location, profile, heading, reduceMotion, occluders }: {
  location: GalaxyPosition;
  profile: ProfileCharacter | null;
  heading: number | null;
  reduceMotion: boolean;
  occluders: RefObject<Group>[];
}) {
  const body = useRef<Group>(null);
  const sprite = useRef<Group>(null);
  const phase = useRef(0);
  const surface = heading !== null;
  const previousSurface = useRef(surface);
  const motion = useRef<PlanetAvatarMotion>({ facing: restingFacing(heading), distance: 0, walking: false });
  const target = useMemo(() => new Vector3(location.x, groundHeight(location), location.z), [location]);
  const initialPosition = useRef(target.clone());
  const { size, invalidate } = useThree();
  const avatarSize = 144;
  const avatarHeight = 2.2;
  const gender = profile?.gender ?? "male";
  const isDefault = getCharacterVariant(gender, profile?.traits?.variant) === 1;
  useLayoutEffect(() => invalidate(), [target, invalidate]);
  useFrame(({ invalidate }, delta) => {
    if (!body.current) return;
    const ground = body.current.position;
    const distance = ground.distanceToSquared(target);
    const dx = target.x - ground.x, dz = target.z - ground.z;
    const newLocation = previousSurface.current !== surface || distance > 24;
    const moving = !reduceMotion && !newLocation && distance > .003;
    const blend = reduceMotion ? 1 : 1 - Math.exp(-MathUtils.clamp(delta, .013, .06) * 15);
    previousSurface.current = surface;
    const state = motion.current;
    state.walking = surface && moving && Math.hypot(dx, dz) > .024;
    if (newLocation || !surface) {
      state.facing = restingFacing(heading);
      state.distance = 0;
    } else if (dx * dx + dz * dz > .003) {
      state.facing = Math.atan2(dx, dz);
      state.distance += Math.hypot(dx, dz) * (moving ? blend : 1);
    }
    if (moving) ground.lerp(target, blend);
    else ground.copy(target);
    phase.current = moving ? phase.current + Math.min(delta, .06) * 16 : 0;
    if (sprite.current) sprite.current.position.y = .085 + Math.abs(Math.sin(phase.current)) * .11;
    if (moving) invalidate();
  }, -1);
  const portrait = <group ref={sprite} position={[0, .085, 0]}>
    <Html center occlude={occluders} distanceFactor={size.height * avatarHeight / avatarSize} zIndexRange={[3, 0]}
      style={{ top: 0, left: 0, pointerEvents: "none" }}>
      <div className="galaxy-character-sprite" aria-hidden="true">
        <CharacterAvatar gender={gender} traits={profile?.traits} size={avatarSize} />
      </div>
    </Html>
  </group>;
  return <group ref={body} position={initialPosition.current}>
    <mesh position={[0, .025, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, .64, 1]}>
      <circleGeometry args={[.55, 16]} />
      <meshBasicMaterial color="#0b1628" transparent opacity={.36} depthWrite={false} />
    </mesh>
    {isDefault ? <AvatarModelBoundary key={gender} fallback={portrait}>
      <Suspense fallback={portrait}>
        <DefaultPlanetAvatar gender={gender} traits={profile?.traits} motion={motion} reduceMotion={reduceMotion} />
      </Suspense>
    </AvatarModelBoundary> : portrait}
  </group>;
}
