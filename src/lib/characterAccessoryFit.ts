import { SPACE_CROWN_VARIANT } from "./spaceCrownCharacter";
import { isChampagneGown } from "./champagneGownCharacter";
import type { CharacterTraits, Gender } from "@/components/CharacterAvatar";
import { isCharacterHat, type CharacterHat } from "@/lib/characterHats";
import { getPixelCharacter } from "./pixelCharacters";

export type AvatarAccessory = CharacterHat | "crown" | "glasses" | "gold-chain";
export type AccessoryAdjustment = { x: number; y: number; scale: number; rotation: number };
export type AccessoryFitEdits = Partial<Record<AvatarAccessory, AccessoryAdjustment | null>>;
export type CharacterAccessoryFits = Record<string, Partial<Record<AvatarAccessory, AccessoryAdjustment>>>;

export const ACCESSORY_ADJUSTMENTS = {
  x: { min: -20, max: 20 },
  y: { min: -20, max: 20 },
  scale: { min: 60, max: 150 },
  rotation: { min: -30, max: 30 },
} as const;

export const DEFAULT_ACCESSORY_ADJUSTMENT: AccessoryAdjustment = { x: 0, y: 0, scale: 100, rotation: 0 };

type Anchor = readonly [x: number, y: number, width: number];
type Landmarks = readonly [head: Anchor, eyes: Anchor, collar: Anchor];

// Percentages of the contained, square artwork. Rows follow the avatar catalog.
// Head marks the brim line, eyes the lens centers, and collar the chain ends.
const landmarks = {
  male: [
    [[50, 23, 52], [50, 42, 37], [50, 51, 23]],
    [[50, 23, 52], [50, 41, 39], [50, 52, 22]],
    [[50, 22, 50], [50, 41, 39], [50, 51, 22]],
    [[50, 22, 49], [50, 40, 40], [50, 50, 22]],
    [[50, 23, 52], [50, 40, 38], [50, 51, 22]],
    [[50, 22, 50], [50, 39, 39], [50, 51, 22]],
    [[50, 22, 50], [50, 40, 39], [50, 51, 22]],
    [[50, 14, 27], [50, 23, 23], [50, 33, 18]],
    [[49, 14, 30], [49, 25, 22], [49, 36, 18]],
    [[49, 13, 27], [49, 22, 20], [49, 31, 18]],
    [[50, 23, 34], [50, 34, 26], [50, 48, 19]],
    [[50, 17, 34], [53, 29, 24], [51, 40, 18]], // Samar (variant 17)
  ],
  female: [
    [[50, 26, 44], [50, 45, 35], [50, 55, 20]],
    [[50, 22, 48], [50, 39, 37], [50, 52, 21]],
    [[50, 22, 53], [50, 39, 38], [50, 51, 22]],
    [[50, 22, 52], [50, 40, 37], [50, 52, 21]],
    [[50, 23, 51], [50, 39, 37], [50, 52, 22]],
    [[50, 23, 56], [50, 40, 35], [50, 54, 20]],
    [[50, 22, 51], [50, 40, 37], [50, 52, 21]],
    [[49, 19, 41], [50, 33, 26], [50, 45, 18]],
    [[50, 17, 37], [50, 28, 28], [49, 41, 18]],
    [[50, 16, 33], [50, 25, 22], [50, 36, 17]],
    [[50, 16, 30], [50, 25, 20], [50, 33, 17]],
    [[50, 20, 23], [50, 26, 16], [50, 34, 13]],
    [[52, 19, 39], [52, 31, 25], [51, 41, 18]],
    [[50, 28, 41], [50, 42, 27], [50, 52, 18]],
    [[50, 11, 36], [50, 20, 24], [50, 31, 19]],
    [[49, 27, 47], [50, 42, 30], [50, 56, 20]], // Koki
  ],
} as const satisfies Record<Gender, readonly Landmarks[]>;

const fit = {
  straw: { landmark: 0, yOffset: 0, widthFactor: 1.08, pivotY: 75 },
  "red-cap": { landmark: 0, yOffset: 1, widthFactor: 1.12, pivotY: 64 },
  "kitty-ears": { landmark: 0, yOffset: -4, widthFactor: 1.04, pivotY: 42 },
  santa: { landmark: 0, yOffset: -1, widthFactor: 1.1, pivotY: 79 },
  elf: { landmark: 0, yOffset: -2, widthFactor: 1.04, pivotY: 81 },
  crown: { landmark: 0, yOffset: -4, widthFactor: .54, pivotY: 94 },
  glasses: { landmark: 1, yOffset: 0, widthFactor: 1, pivotY: 60 },
  "gold-chain": { landmark: 2, yOffset: 0, widthFactor: 1, pivotY: 6 },
} as const satisfies Record<AvatarAccessory, {
  landmark: 0 | 1 | 2;
  yOffset: number;
  widthFactor: number;
  pivotY: number;
}>;

export function getCharacterVariant(gender: Gender, requested: CharacterTraits["variant"]): number {
  const variant = Math.trunc(Number(requested ?? 1));
  if (!Number.isFinite(variant)) return 1;
  const pixelCharacter = getPixelCharacter(variant);
  if (pixelCharacter) return pixelCharacter.gender === gender ? variant : 1;
  if (variant === SPACE_CROWN_VARIANT || isChampagneGown(gender, variant) || (gender === "female" && variant === 16) || (gender === "male" && variant === 17)) return variant;
  const regularVariants = gender === "female" ? landmarks.female.length - 1 : landmarks.male.length - 1;
  return Math.max(1, Math.min(regularVariants, variant));
}

// All layers and scene coordinates must follow the sprite actually displayed.
export function getDisplayedVariant(gender: Gender, traits?: Partial<CharacterTraits> | null) {
  const variant = getCharacterVariant(gender, traits?.variant);
  if (variant === SPACE_CROWN_VARIANT && traits?.spaceCrownUnlocked !== true) return 1;
  if (isChampagneGown(gender, variant) && traits?.champagneGownUnlocked !== true) return 1;
  return variant;
}

// Measured on the final square champagne-gown illustration.
const champagneLandmarks: Landmarks = [[49.5, 15, 29], [49.5, 24.3, 24], [49.5, 37.2, 20]];

function getLandmarks(gender: Gender, variant: number): Landmarks {
  const pixelCharacter = getPixelCharacter(variant);
  if (pixelCharacter?.gender === gender) return pixelCharacter.landmarks;
  if (variant === SPACE_CROWN_VARIANT) return [[55, 23, 39], [45, 45, 17], [47, 49, 16]];
  if (isChampagneGown(gender, variant)) return champagneLandmarks;
  return landmarks[gender][gender === "male" && variant === 17 ? 11 : variant - 1];
}

// Physical silhouette above the collar, in the same contained square as the
// wardrobe. Keep tall headwear clear of the seat label and House Cup crest.
function hairTop(gender: Gender, variant: number) {
  if (variant === SPACE_CROWN_VARIANT) return 12;
  if (getPixelCharacter(variant)) return 6;
  if (gender === "male") return variant === 11 ? 9 : variant >= 8 ? 2 : 0;
  if (variant === 12 || variant === 14) return 13;
  if (variant === 16) return 7;
  return variant >= 8 && variant !== 15 ? 2 : 0;
}

const hatAspect = { straw: 343 / 512, "red-cap": 183 / 256, "kitty-ears": 331 / 512, santa: 198 / 320, elf: 252 / 320, crown: 1 };

function getHeadBounds(gender: Gender, traits?: Partial<CharacterTraits> | null) {
  const variant = getDisplayedVariant(gender, traits);
  const [head, , [cx, cy]] = getLandmarks(gender, variant);
  const hair = hairTop(gender, variant);
  let top = hair;
  let halfSpan = 0;
  const hat = variant !== SPACE_CROWN_VARIANT && getWornAccessories(traits ?? {})[0];
  if (hat && hat !== "glasses" && hat !== "gold-chain") {
    const item = getAccessoryPlacement(gender, traits ?? {}, hat);
    const adjustment = getAccessoryAdjustment(traits?.accessoryFits?.[gender + ":" + variant]?.[hat]);
    const rotation = Math.abs(adjustment.rotation) * Math.PI / 180;
    const hatHeight = item.width * hatAspect[hat];
    const pivot = fit[hat].pivotY / 100;
    const rise = hatHeight * pivot * Math.cos(rotation) + item.width / 2 * Math.sin(rotation);
    halfSpan = Math.abs(parseFloat(item.left) - cx) + item.width / 2 * Math.cos(rotation)
      + hatHeight * Math.max(pivot, 1 - pivot) * Math.sin(rotation);
    top = Math.min(top, parseFloat(item.top) - rise);
  }
  return { variant, head, cx, cy, hair, top, halfSpan };
}

// Lower edge of the visible shoes (or gown) in the contained portrait.
// The remaining transparent padding must sit below the stage, not on it.
function standingBaseline(gender: Gender, variant: number) {
  if (variant === SPACE_CROWN_VARIANT) return 90;
  if (getPixelCharacter(variant)) return 94;
  if (gender === "male") {
    if (variant === 11) return 89.5; // masked portrait
    if (variant === 17) return 98;
    return variant >= 8 ? 96.5 : 100;
  }
  if (isChampagneGown(gender, variant)) return 99;
  // Female catalogue IDs 8–16, including the shorter rectangular portraits.
  return [97.5, 97.5, 95, 94.5, 86.3, 95, 90.3, 99.3, 96.7][variant - 8] ?? 100;
}

export function getHouseStageFit(gender: Gender, traits?: Partial<CharacterTraits> | null) {
  const { variant, top, halfSpan, cx } = getHeadBounds(gender, traits);
  const feet = standingBaseline(gender, variant);
  // The platform is at 83.1% of the scene width. The crest extends to 22.3%.
  // Leave room for both animations at their largest scale, including saved hat offsets.
  const width = 100 * Math.min(55 / (feet - top), 34 / Math.max(1, halfSpan + Math.abs(cx - 50)));
  return { width, feet };
}

export function getCabinReaderFit(gender: Gender, traits?: Partial<CharacterTraits> | null) {
  const { head, cx, cy, hair, top, halfSpan } = getHeadBounds(gender, traits);
  // In the SVG seat the book begins at y=122 and the label ends at -27.
  // Aim for a 94-unit head, allowing a little more room for a tall hat.
  const size = Math.floor(100 * Math.min(
    3.26, 94 / (cy - hair), 112 / (cy - top), 128 / head[2], 112 / Math.max(1, halfSpan),
  ));
  return { size, x: 95 - size * cx / 100, y: 94 - size * cy / 100 };
}

export function getCharacterFitKey(gender: Gender, variant: CharacterTraits["variant"]): string {
  return `${gender}:${getCharacterVariant(gender, variant)}`;
}

export function getWornAccessories(traits: Partial<CharacterTraits>): AvatarAccessory[] {
  const worn: AvatarAccessory[] = [];
  if (isCharacterHat(traits.hat)) worn.push(traits.hat);
  else if (traits.accessory === "crown") worn.push("crown");
  if (traits.accessory === "glasses") worn.push("glasses");
  if (traits.chain === "gold") worn.push("gold-chain");
  return worn;
}

export function getAccessoryAdjustment(adjustment?: AccessoryAdjustment | null): AccessoryAdjustment {
  function value(key: keyof AccessoryAdjustment) {
    const { min, max } = ACCESSORY_ADJUSTMENTS[key];
    const saved = adjustment?.[key];
    return typeof saved === "number" && Number.isFinite(saved) ? Math.round(Math.max(min, Math.min(max, saved))) : DEFAULT_ACCESSORY_ADJUSTMENT[key];
  }
  return { x: value("x"), y: value("y"), scale: value("scale"), rotation: value("rotation") };
}

export function getAccessoryPlacement(gender: Gender, traits: Partial<CharacterTraits>, accessory: AvatarAccessory) {
  const variant = getDisplayedVariant(gender, traits);
  const item = fit[accessory];
  const [x, y, width] = getLandmarks(gender, variant)[item.landmark];
  const adjustment = getAccessoryAdjustment(traits.accessoryFits?.[`${gender}:${variant}`]?.[accessory]);
  return {
    left: `${x + adjustment.x}%`,
    top: `${y + item.yOffset + adjustment.y}%`,
    width: width * item.widthFactor * adjustment.scale / 100,
    transform: `translate(-50%, -${item.pivotY}%) rotate(${adjustment.rotation}deg)`,
    transformOrigin: `50% ${item.pivotY}%`,
  };
}

export function getCharacterPenGrip(gender: Gender, requested: CharacterTraits["variant"]) {
  const variant = getCharacterVariant(gender, requested);
  const [, , [x, y, width]] = getLandmarks(gender, variant);
  if (isChampagneGown(gender, variant)) {
    return { left: "61.5%", top: "61.5%", "--student-character-note-width": "22px" };
  }
  // Keep the raised hand closer to the body on taller, narrower sprites.
  const reach = gender === "female" && variant === 16 ? .5 : .65;
  return {
    left: `${x + width * reach}%`,
    top: `${42 + y / 2}%`,
    "--student-character-note-width": `${13 + width / 2}px`,
  };
}

export function getCharacterBookPlacement(gender: Gender, variant: number) {
  if (isChampagneGown(gender, variant)) {
    // Place the book at waist height, between the existing downward hands.
    return { left: "49.5%", top: "50.5%", width: "27%" };
  }
  const [, , [x, y, width]] = getLandmarks(gender, variant);
  const koki = gender === "female" && variant === 16;
  return {
    left: `${koki ? x - 4 : x}%`,
    top: `${koki ? 58 : 22 + y * .72}%`,
    width: `${25 + width * .68}%`,
  };
}

export function getCharacterSighPosition(gender: Gender, requested: CharacterTraits["variant"]) {
  const [, [x, y, width]] = getLandmarks(gender, getCharacterVariant(gender, requested));
  return { left: `${x + width * .6}%`, top: `${y + 9}%` };
}

export function mergeAccessoryFitEdits(saved: CharacterAccessoryFits | undefined, character: string, edits: AccessoryFitEdits): CharacterAccessoryFits {
  const fits = { ...saved };
  const characterFits = { ...fits[character] };
  for (const accessory of Object.keys(edits) as AvatarAccessory[]) {
    const adjustment = edits[accessory];
    if (adjustment) characterFits[accessory] = getAccessoryAdjustment(adjustment);
    else delete characterFits[accessory];
  }

  if (Object.keys(characterFits).length) fits[character] = characterFits;
  else delete fits[character];
  return fits;
}
