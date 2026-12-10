import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useGLTF } from "@react-three/drei";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { AnimationMixer, MathUtils, Mesh, MeshStandardMaterial, type Group } from "three";
import manUrl from "@/assets/galaxy/tamayzak-default-man.glb?url";
import womanUrl from "@/assets/galaxy/tamayzak-default-woman.glb?url";
import type { CharacterTraits, Gender } from "@/components/CharacterAvatar";
import { getAccessoryAdjustment, getWornAccessories, type AvatarAccessory } from "@/lib/characterAccessoryFit";
import { VoxelBlocks, type Voxel } from "./VoxelStructures";

export type PlanetAvatarMotion = { facing: number; distance: number; walking: boolean };

const models = { male: manUrl, female: womanUrl };
const gold = "#f6bf62", goldShadow = "#bb8545", navy = "#292736";
const accessories: Record<AvatarAccessory, Voxel[]> = {
  straw: [
    [0, .041, .025, 1.14, .086, .84, "#b68752"], [0, .085, 0, 1.044, .058, .747, "#deb278"],
    [0, .148, -.031, .741, .10, .619, "#973d43"], [0, .243, -.036, .715, .147, .585, "#dfb784"],
    [0, .328, -.037, .564, .054, .462, "#efca8f"],
  ],
  "red-cap": [
    [0, .084, -.012, .897, .138, .680, "#bb3446"], [0, .188, -.019, .755, .075, .611, "#de4e56"],
    [0, .236, -.022, .537, .029, .493, "#f56863"], [0, .047, .377, .62, .049, .357, "#a42b42"],
    [0, .057, .525, .533, .050, .075, "#b83346"], [0, .144, .337, .131, .080, .025, "#ffe3c5"],
  ],
  "kitty-ears": [
    [0, .007, 0, .857, .040, .172, navy],
    ...[-1, 1].flatMap((side): Voxel[] => [
      [side * .323, .088, 0, .201, .208, .172, navy],
      [side * .359, .229, 0, .127, .087, .154, navy],
      [side * .334, .126, .092, .112, .113, .030, "#eca1b4"],
      [side * .356, .199, .094, .063, .047, .026, "#f3b8c4"],
    ]),
  ],
  santa: [
    [0, .057, 0, .927, .155, .734, "#fff6e8"],
    [0, .188, -.018, .792, .158, .649, "#b92337"],
    [-.023, .320, -.020, .615, .130, .542, "#e24647"],
    [.042, .423, -.021, .431, .112, .391, "#f25953"],
    [.232, .445, -.014, .252, .097, .257, "#db323a"],
    [.391, .369, .008, .192, .127, .176, "#c22639"],
    [.469, .284, .017, .170, .162, .162, "#fff6e8"],
  ],
  elf: [
    [0, .055, 0, .911, .132, .719, "#ba2d42"],
    [0, .174, -.012, .773, .143, .621, "#14834c"],
    [-.030, .303, -.020, .597, .140, .491, "#19a45a"],
    [.045, .419, -.020, .417, .119, .343, "#28b16b"],
    [.234, .431, -.013, .229, .098, .224, "#218b50"],
    [.372, .355, .008, .146, .132, .148, "#177145"],
    [.425, .272, .025, .146, .147, .141, gold],
    [-.287, .144, .318, .126, .133, .086, "#e54c4f"],
    [0, .164, .326, .129, .160, .083, "#e54c4f"],
    [.287, .144, .318, .126, .133, .086, "#e54c4f"],
  ],
  crown: [
    [0, .063, 0, .597, .114, .466, goldShadow], [0, .122, .003, .573, .053, .456, gold],
    [0, .224, .203, .139, .168, .081, gold],
    [-.224, .181, .195, .122, .112, .105, gold], [.224, .181, .195, .122, .112, .105, gold],
    [0, .202, .251, .081, .076, .026, "#7de8f3"],
    [-.220, .160, .253, .055, .058, .030, "#e589a6"], [.220, .160, .253, .055, .058, .030, "#e589a6"],
  ],
  glasses: [
    [0, .028, 0, .158, .045, .047, navy],
    ...[-1, 1].flatMap((side): Voxel[] => [
      [side * .195, 0, 0, .281, .154, .055, navy],
      [side * .197, -.006, .036, .222, .105, .025, "#464858"],
      [side * .243, .025, .050, .092, .023, .013, "#9b9baa"],
      [side * .327, .038, -.074, .041, .046, .171, navy],
    ]),
  ],
  "gold-chain": [
    [-.149, .043, -.004, .042, .122, .030, goldShadow], [.149, .043, -.004, .042, .122, .030, goldShadow],
    [-.111, -.023, .012, .058, .035, .023, gold], [.111, -.023, .012, .058, .035, .023, gold],
    [-.068, -.062, .022, .067, .041, .020, gold], [.068, -.062, .022, .067, .041, .020, gold],
    [0, -.095, .031, .068, .076, .036, gold], [0, -.098, .051, .036, .039, .013, "#ffe6a3"],
  ],
};

export function DefaultPlanetAvatar({ gender, traits, motion, reduceMotion }: {
  gender: Gender;
  traits: Partial<CharacterTraits> | null | undefined;
  motion: RefObject<PlanetAvatarMotion>;
  reduceMotion: boolean;
}) {
  const { scene, animations } = useGLTF(models[gender], false, false);
  const { invalidate } = useThree();
  const orientation = useRef<Group>(null);
  const blend = useRef(0);
  const startingFacing = useRef(motion.current.facing);
  const rig = useMemo(() => {
    const model = scene.clone(true);
    let skin: MeshStandardMaterial | undefined;
    model.traverse(object => {
      if (!(object instanceof Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      if (object.material instanceof MeshStandardMaterial && object.material.name === "Skin") {
        skin ??= object.material.clone();
        object.material = skin;
      }
    });
    const mixer = new AnimationMixer(model);
    const clip = animations.find(animation => animation.name === "Walk");
    return { model, mixer, clip, skin, head: model.getObjectByName("Head"), torso: model.getObjectByName("Torso") };
  }, [scene, animations]);
  const walk = useMemo(() => rig.clip && rig.mixer.clipAction(rig.clip), [rig]);

  useLayoutEffect(() => {
    walk?.play();
    if (walk) walk.paused = true;
    return () => { walk?.stop(); };
  }, [walk]);

  useEffect(() => () => {
    rig.mixer.uncacheRoot(rig.model);
    rig.skin?.dispose();
  }, [rig]);

  useLayoutEffect(() => {
    const tone = traits?.skin;
    rig.skin?.color.set(tone && /^#[0-9a-f]{6}$/i.test(tone) ? tone : "#fff6f1");
    invalidate();
  }, [rig, traits?.skin, invalidate]);

  useFrame(({ invalidate }, delta) => {
    if (!orientation.current) return;
    const { facing, distance, walking } = motion.current;
    const dt = MathUtils.clamp(delta, .012, .05);
    const turn = facing - orientation.current.rotation.y;
    const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
    orientation.current.rotation.y += Math.abs(angle) < .008 || reduceMotion ? angle : angle * (1 - Math.exp(-dt * 17));
    if (walk) {
      const amount = walking && !reduceMotion ? 1 : 0;
      blend.current = Math.abs(amount - blend.current) < .015 || reduceMotion ? amount
        : MathUtils.damp(blend.current, amount, amount ? 25 : 22, dt);
      walk.setEffectiveWeight(blend.current);
      walk.time = (distance % 1.72) / 1.72 * walk.getClip().duration;
      rig.mixer.update(0);
      if (Math.abs(amount - blend.current) > .015) invalidate();
    }
    if (!reduceMotion && Math.abs(angle) > .008) invalidate();
  });

  return <group ref={orientation} rotation={[0, startingFacing.current, 0]} position={[0, .017, 0]}>
    <primitive object={rig.model} dispose={null} />
    {getWornAccessories(traits ?? {}).map(accessory => {
      const parent = accessory === "gold-chain" ? rig.torso : rig.head;
      if (!parent) return null;
      const fit = getAccessoryAdjustment(traits?.accessoryFits?.[gender + ":1"]?.[accessory]);
      const [y, z] = accessory === "glasses" ? [gender === "female" ? .315 : .364, .436]
        : accessory === "gold-chain" ? [.982, .247] : [gender === "female" ? 1.10 : .92, -.04];
      return <Fragment key={accessory}>{createPortal(
        <group position={[fit.x * .022, y - fit.y * .022, z]}
          rotation={[0, 0, -MathUtils.degToRad(fit.rotation)]} scale={fit.scale / 100}>
          <VoxelBlocks blocks={accessories[accessory]} />
        </group>,
        parent,
      )}</Fragment>;
    })}
  </group>;
}
