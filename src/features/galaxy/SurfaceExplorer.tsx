import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, PerspectiveCamera, Vector3, type Group } from "three";
import type { ProfileCharacter } from "@/lib/profileCharacter";
import { GALAXY_PLOTS, itemAtPlot, type GalaxyPlacements, type GalaxyPosition } from "./catalog";
import { groundHeight } from "./islandLayout";
import { VoxelBlocks, type Voxel } from "./VoxelStructures";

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

export function VoxelExplorer({ location, heading, profile, reduceMotion }: {
  location: GalaxyPosition;
  heading: number;
  profile: ProfileCharacter | null;
  reduceMotion: boolean;
}) {
  const body = useRef<Group>(null);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const phase = useRef(0);
  const target = useMemo(() => new Vector3(location.x, groundHeight(location), location.z), [location]);
  const targetPosition = useRef(target.clone());
  const { upper, leg, arm } = useMemo(() => {
    const skin = profile?.traits?.skin ?? "#d4a17e";
    const hair = profile?.traits?.hairColor ?? "#332329";
    const shirt = profile?.traits?.shirt ?? "#35495a";
    const upper: Voxel[] = [
      [0, 1.12, 0, .72, .60, .40, shirt],
      [0, .88, 0, .75, .09, .44, "#354157"],
      [0, 1.75, -.04, .69, .63, .58, skin],
      [0, 2.06, .015, .76, .25, .68, hair],
      [-.26, 1.97, -.253, .20, .24, .21, hair], [.26, 1.96, -.225, .19, .22, .21, hair],
      [0, 1.43, .29, .54, .63, .27, "#28878c"], [0, 1.42, .43, .36, .45, .045, "#48a4a4"],
      [0, 1.57, .46, .16, .09, .022, "#b9e0c5"], [0, 1.07, .42, .42, .12, .09, "#244e64"],
      [-.15, 1.768, -.34, .075, .098, .024, "#262833"], [.15, 1.768, -.34, .075, .098, .024, "#262833"],
    ];
    if (profile?.gender === "female") upper.push([0, 1.7, .231, .70, .55, .22, hair]);
    if (!profile || profile.traits?.accessory === "glasses") {
      upper.push([-.15, 1.773, -.348, .24, .053, .029, "#393644"],
        [.15, 1.773, -.348, .24, .053, .029, "#393644"], [0, 1.772, -.356, .09, .035, .02, "#393644"]);
    }
    const leg: Voxel[] = [[0, -.28, 0, .268, .52, .28, "#29394d"], [0, -.56, -.042, .29, .17, .39, "#594650"],
      [0, -.626, -.059, .30, .058, .405, "#a39d98"]];
    const arm: Voxel[] = [[0, -.168, 0, .226, .33, .29, shirt], [0, -.378, 0, .185, .14, .23, skin]];
    return { upper, leg, arm };
  }, [profile]);
  useFrame(({ invalidate }, delta) => {
    if (!body.current) return;
    const ground = body.current.position;
    const moving = ground.distanceToSquared(target) > .004;
    const blend = reduceMotion ? 1 : 1 - Math.exp(-MathUtils.clamp(delta, .013, .06) * 15);
    if (ground.distanceToSquared(target) > 24) ground.copy(target);
    else ground.lerp(target, blend);
    const yaw = -heading;
    body.current.rotation.y += Math.atan2(Math.sin(yaw - body.current.rotation.y), Math.cos(yaw - body.current.rotation.y)) * blend;
    phase.current = moving && !reduceMotion ? phase.current + Math.min(delta, .06) * 18 : 0;
    const swing = Math.sin(phase.current) * .49;
    if (left.current) left.current.rotation.x = swing;
    if (right.current) right.current.rotation.x = -swing;
    if (leftArm.current) leftArm.current.rotation.x = -.75 * swing;
    if (rightArm.current) rightArm.current.rotation.x = .75 * swing;
    if (moving) invalidate();
  });
  return <group ref={body} position={targetPosition.current}>
    <group scale={.77}>
      <VoxelBlocks blocks={upper} />
      <group ref={left} position={[-.193, .647, 0]}><VoxelBlocks blocks={leg} /></group>
      <group ref={right} position={[.193, .647, 0]}><VoxelBlocks blocks={leg} /></group>
      <group ref={leftArm} position={[-.466, 1.388, 0]}><VoxelBlocks blocks={arm} /></group>
      <group ref={rightArm} position={[.466, 1.388, 0]}><VoxelBlocks blocks={arm} /></group>
    </group>
  </group>;
}
