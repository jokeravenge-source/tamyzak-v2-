import yellowCoat from "@/assets/character-yellow-coat.webp";
import tanCoat from "@/assets/character-tan-coat.webp";
import blackJacket from "@/assets/character-black-jacket.webp";
import whiteSweater from "@/assets/character-white-sweater.webp";
import checkeredCoat from "@/assets/character-checkered-coat.webp";
import redScarf from "@/assets/character-red-scarf.webp";
import redArmor from "@/assets/character-red-armor.webp";
import greenTunic from "@/assets/character-green-tunic.webp";
import whiteHair from "@/assets/character-white-hair.webp";
import copperHair from "@/assets/character-copper-hair.webp";
import type { Gender } from "@/components/CharacterAvatar";

type Anchor = readonly [x: number, y: number, width: number];

type PixelCharacter = {
  src: string;
  gender: Gender;
  landmarks: readonly [head: Anchor, eyes: Anchor, collar: Anchor];
  shoulders: number;
  torsoHeight: number;
};

// Coordinates refer to the square sprite canvas. IDs are saved on profiles.
const pixelCharacters = {
  19: { src: yellowCoat, gender: "female", landmarks: [[50, 22, 44], [50, 33, 30], [50, 45, 18]], shoulders: 28, torsoHeight: 26 },
  20: { src: tanCoat, gender: "male", landmarks: [[50, 21, 46], [50, 36, 30], [50, 48, 18]], shoulders: 28, torsoHeight: 23 },
  21: { src: blackJacket, gender: "male", landmarks: [[51, 22, 44], [52, 39, 33], [52, 50, 18]], shoulders: 29, torsoHeight: 24 },
  22: { src: whiteSweater, gender: "male", landmarks: [[50, 22, 43], [50, 36, 28], [50, 46, 18]], shoulders: 29, torsoHeight: 27 },
  23: { src: checkeredCoat, gender: "male", landmarks: [[50, 22, 43], [50, 38, 31], [50, 49, 18]], shoulders: 31, torsoHeight: 24 },
  24: { src: redScarf, gender: "female", landmarks: [[50, 21, 44], [50, 35, 29], [50, 46, 18]], shoulders: 28, torsoHeight: 22 },
  25: { src: redArmor, gender: "male", landmarks: [[50, 27, 37], [50, 43, 28], [50, 53, 18]], shoulders: 30, torsoHeight: 21 },
  26: { src: greenTunic, gender: "female", landmarks: [[50, 28, 42], [50, 46, 27], [50, 56, 17]], shoulders: 26, torsoHeight: 19 },
  27: { src: whiteHair, gender: "female", landmarks: [[50, 23, 41], [50, 39, 31], [50, 51, 18]], shoulders: 26, torsoHeight: 22 },
  28: { src: copperHair, gender: "female", landmarks: [[50, 23, 42], [50, 40, 27], [50, 50, 16]], shoulders: 26, torsoHeight: 22 },
} as const satisfies Record<number, PixelCharacter>;

export type PixelCharacterVariant = keyof typeof pixelCharacters;

export function getPixelCharacter(variant: number | undefined): PixelCharacter | undefined {
  return variant === undefined ? undefined : pixelCharacters[variant as PixelCharacterVariant];
}

export function getPixelCharacterOptions(gender: Gender) {
  return (Object.keys(pixelCharacters).map(Number) as PixelCharacterVariant[])
    .filter(variant => pixelCharacters[variant].gender === gender)
    .map(variant => ({ src: pixelCharacters[variant].src, variant }));
}
