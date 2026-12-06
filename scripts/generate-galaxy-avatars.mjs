// Regenerate the two game assets with: node scripts/generate-galaxy-avatars.mjs
import { mkdir, writeFile } from "node:fs/promises";
import {
  AnimationClip, BoxGeometry, Color, Euler, Float32BufferAttribute, Group,
  Mesh, MeshStandardMaterial, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

// GLTFExporter reads its buffers through FileReader, including a texture-free GLB in Node.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    void blob.arrayBuffer().then(result => {
      this.result = result;
      this.onloadend?.();
    });
  }
};

const palette = new MeshStandardMaterial({ name: "Voxel colors", roughness: .88, vertexColors: true });
const skin = new MeshStandardMaterial({ name: "Skin", color: "#fff6f1", roughness: .88, vertexColors: true });
const darkHair = "#49342d", hair = "#6c5144", middleHair = "#795b4d", brightHair = "#8c6956";
const skinLight = "#fdf3ef", skinWarm = "#e8c9be", blush = "#e9b6ab";
const eyeDark = "#41332e", iris = "#967954", cream = "#f8f3e9", shoe = "#262635";

const colors = {
  man: { blouse: "#a4c6d9", stripe: "#d2e4eb", seam: "#7c9fb7", collar: "#c6deea", trousers: "#353746", trouserSide: "#2b2e3a", hem: "#cdd8dd" },
  woman: { blouse: "#e5a6ae", stripe: "#f4d0d1", seam: "#c2828b", collar: "#f3bfc8", trousers: "#9abfc1", trouserSide: "#80a4ac", hem: "#779da6" },
};

// Blocks are center x/y/z, width/height/depth, and color in each part's local space.
function voxelMesh(blocks, material) {
  const color = new Color();
  const boxes = blocks.map(([x, y, z, width, height, depth, tint]) => {
    const box = new BoxGeometry(width, height, depth);
    box.translate(x, y, z);
    box.deleteAttribute("uv");
    color.set(tint);
    const vertices = box.getAttribute("position").count;
    const rgb = new Float32Array(vertices * 3);
    for (let index = 0; index < vertices; index++) color.toArray(rgb, index * 3);
    box.setAttribute("color", new Float32BufferAttribute(rgb, 3));
    return box;
  });
  const geometry = mergeGeometries(boxes);
  for (const box of boxes) box.dispose();
  return new Mesh(geometry, material);
}

function part(parent, name, position, solid, skinBlocks = []) {
  const group = new Group();
  group.name = name;
  group.position.set(...position);
  if (solid.length) group.add(voxelMesh(solid, palette));
  if (skinBlocks.length) group.add(voxelMesh(skinBlocks, skin));
  parent.add(group);
  return group;
}

function torso(root, tone) {
  const stripes = [-.25, -.175, -.10, .10, .175, .25];
  part(root, "Torso", [0, 0, 0], [
    [0, .858, 0, .66, .535, .439, tone.blouse],
    [0, 1.112, -.012, .60, .092, .408, tone.blouse],
    [0, .592, .005, .638, .062, .427, tone.seam],
    [-.154, .570, .060, .306, .060, .313, tone.blouse],
    [.154, .570, .060, .306, .060, .313, tone.blouse],
    ...[-1, 1].flatMap(side => stripes.map(x => [x, .843, side * .222, .026, .485, .008, tone.stripe])),
    [0, .827, .226, .062, .481, .011, tone.seam],
    ...[.656, .772, .883, .987].map(y => [0, y, .239, .028, .028, .017, cream]),
    ...[-1, 1].flatMap(side => [
      [side * .114, 1.121, .223, .138, .088, .032, tone.collar],
      [side * .078, 1.070, .244, .088, .059, .024, tone.collar],
      [side * .034, 1.034, .248, .041, .037, .025, tone.collar],
    ]),
    [0, 1.115, -.212, .411, .047, .019, tone.collar],
  ], [[0, 1.155, .01, .25, .144, .239, skinLight]]);
}

function arm(root, name, side, tone) {
  part(root, name, [side * .401, 1.093, 0], [
    [0, -.053, -.012, .200, .146, .267, tone.blouse],
    [side * .012, -.210, 0, .183, .330, .261, tone.blouse],
    ...[-1, 1].flatMap(front => [-.049, .014, .058].map(x => [
      x, -.221, front * .133, .023, .286, .009, tone.stripe,
    ])),
    [side * .007, -.375, 0, .194, .059, .279, tone.collar],
    [side * .007, -.401, .149, .152, .026, .018, tone.seam],
  ], [
    [side * .012, -.443, .019, .157, .089, .207, skinLight],
    [side * .018, -.488, .031, .115, .037, .164, skinWarm],
  ]);
}

function leg(root, name, side, tone) {
  part(root, name, [side * .174, .601, 0], [
    [0, -.179, 0, .314, .379, .358, tone.trousers],
    [side * .135, -.199, 0, .050, .322, .353, tone.trouserSide],
    [0, -.364, .005, .293, .103, .348, tone.trousers],
    [0, -.422, .008, .277, .066, .347, tone.hem],
    [0, -.494, .078, .272, .138, .409, shoe],
    [0, -.548, .086, .282, .054, .421, "#44404a"],
    [0, -.579, .087, .277, .041, .413, cream],
    [0, -.485, .265, .233, .046, .047, "#504952"],
  ]);
}

function face(woman) {
  const eyeY = woman ? .306 : .352;
  return {
    skinBlocks: [
      [0, .332, .012, .845, .568, .676, skinLight],
      [0, .115, .021, .713, .174, .610, skinLight],
      [0, .055, .057, .568, .066, .531, skinWarm],
      [0, eyeY - .104, .350, .074, .058, .066, skinLight],
      ...[-1, 1].flatMap(side => [
        [side * .439, .215, .036, .108, .162, .192, skinLight],
        [side * .458, .209, .134, .064, .078, .034, skinWarm],
        [side * .314, eyeY - .118, .354, .091, .038, .018, blush],
      ]),
    ],
    solid: [
      [0, eyeY - .201, .354, .098, .021, .016, "#ba817d"],
      ...[-1, 1].flatMap(side => {
        const x = side * .195;
        return [
          [x, eyeY + .135, .355, .156, .035, .016, middleHair],
          [x, eyeY + .002, .353, .201, .145, .020, cream],
          [x, eyeY - .010, .369, .111, .125, .019, iris],
          [x, eyeY + .014, .382, .063, .073, .017, "#5e493c"],
          [x - .031, eyeY + .035, .394, .043, .036, .016, "#fffaf1"],
          [x, eyeY + .064, .377, .213, woman ? .034 : .027, .035, eyeDark],
        ];
      }),
    ],
  };
}

const tousledHair = [
  [0, .464, -.252, .913, .657, .281, darkHair],
  [0, .692, -.035, .958, .353, .705, hair],
  [-.035, .858, -.065, .795, .197, .629, middleHair],
  [.062, .937, -.105, .569, .092, .477, hair],
  [.017, .993, -.083, .327, .072, .304, darkHair],
  [-.317, .647, .270, .289, .349, .235, hair],
  [-.266, .646, .384, .219, .214, .067, middleHair],
  [-.435, .448, .101, .155, .308, .336, darkHair],
  [-.462, .628, -.060, .129, .151, .202, hair],
  [-.137, .688, .363, .204, .255, .118, brightHair],
  [-.151, .566, .390, .127, .124, .085, hair],
  [.036, .666, .365, .192, .350, .145, hair],
  [.042, .493, .380, .117, .095, .104, darkHair],
  [.216, .681, .352, .213, .287, .155, middleHair],
  [.341, .606, .300, .207, .319, .201, hair],
  [.443, .468, .110, .153, .342, .341, darkHair],
  [.475, .592, .023, .115, .133, .213, middleHair],
  [-.218, .941, .147, .185, .054, .158, brightHair],
  [.275, .846, -.261, .172, .058, .182, brightHair],
];

const bobAndBun = [
  [0, .444, -.228, .904, .694, .395, hair],
  [0, .676, -.044, .926, .316, .707, hair],
  [0, .832, -.063, .741, .122, .582, middleHair],
  [0, .906, -.080, .509, .085, .434, hair],
  [0, .944, -.088, .343, .063, .342, darkHair],
  [0, 1.057, -.099, .368, .163, .350, hair],
  [-.008, 1.146, -.114, .275, .069, .259, middleHair],
  [-.079, 1.169, -.057, .104, .032, .109, brightHair],
  ...[-1, 1].flatMap(side => [
    [side * .427, .372, .019, .156, .569, .527, hair],
    [side * .372, .241, .225, .152, .414, .183, darkHair],
    [side * .384, .368, .316, .127, .473, .111, middleHair],
    [side * .364, .123, .254, .127, .164, .172, hair],
    [side * .446, .491, .003, .127, .226, .335, middleHair],
    [side * .291, .461, -.426, .080, .446, .028, middleHair],
  ]),
  ...[-.280, -.172, -.063, .048, .157, .267].map((x, index) => [
    x, .627 - (index % 3) * .007, .361, .113, .262 + (index % 3) * .025, .130,
    [hair, middleHair, darkHair][index % 3],
  ]),
  [-.196, .688, .427, .092, .070, .025, brightHair],
  [.099, .690, .427, .074, .063, .025, middleHair],
];

function rotations(name, axis, times, angles) {
  const euler = new Euler();
  const q = new Quaternion();
  return new QuaternionKeyframeTrack(name + ".quaternion", times, angles.flatMap(angle => {
    euler.set(0, 0, 0);
    euler[axis] = angle;
    return q.setFromEuler(euler).toArray();
  }));
}

function animations() {
  const time = [0, .18, .36, .54, .72];
  const legs = [-.43, 0, .43, 0, -.43];
  const arms = [.31, 0, -.31, 0, .31];
  return [
    new AnimationClip("Idle", 2.4, [
      rotations("Head", "y", [0, 1.2, 2.4], [0, .045, 0]),
    ]),
    new AnimationClip("Walk", .72, [
      rotations("LegLeft", "x", time, legs),
      rotations("LegRight", "x", time, legs.map(angle => -angle)),
      rotations("ArmLeft", "x", time, arms),
      rotations("ArmRight", "x", time, arms.map(angle => -angle)),
      rotations("Head", "y", time, [0, .03, 0, -.03, 0]),
      new VectorKeyframeTrack("Stride.position", time, time.flatMap((_, index) => [0, index % 2 ? .052 : .012, 0])),
    ]),
  ];
}

function character(kind) {
  const model = new Group();
  model.name = kind === "man" ? "Tamayzak Default Man" : "Tamayzak Default Woman";
  const stride = part(model, "Stride", [0, 0, 0], []);
  const tone = colors[kind];
  torso(stride, tone);
  arm(stride, "ArmLeft", -1, tone);
  arm(stride, "ArmRight", 1, tone);
  leg(stride, "LegLeft", -1, tone);
  leg(stride, "LegRight", 1, tone);
  const { solid, skinBlocks } = face(kind === "woman");
  part(stride, "Head", [0, 1.203, 0], [...solid, ...(kind === "man" ? tousledHair : bobAndBun)], skinBlocks);
  return model;
}

const output = new URL("../src/assets/galaxy/", import.meta.url);
await mkdir(output, { recursive: true });
const exporter = new GLTFExporter();
for (const kind of ["man", "woman"]) {
  const buffer = await exporter.parseAsync(character(kind), { binary: true, animations: animations() });
  await writeFile(new URL("tamayzak-default-" + kind + ".glb", output), Buffer.from(buffer));
  console.log(kind + ": " + buffer.byteLength + " bytes");
}
