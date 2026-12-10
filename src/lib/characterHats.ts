import strawHat from "@/assets/straw-hat.png.asset.json";
import redCap from "@/assets/red-cap-front.png.asset.json";
import kittyEars from "@/assets/kitty-ears.png.asset.json";
import santaHat from "@/assets/santa-hat.webp";
import elfHat from "@/assets/elf-hat.webp";

export const characterHats = {
  straw: { src: strawHat.url, en: "Straw hat", ar: "قبعة القش" },
  "red-cap": { src: redCap.url, en: "Red cap", ar: "القبعة الحمراء" },
  "kitty-ears": { src: kittyEars.url, en: "Kitty ears", ar: "آذان القطة" },
  santa: { src: santaHat, en: "Santa hat", ar: "قبعة سانتا" },
  elf: { src: elfHat, en: "Christmas elf hat", ar: "قبعة مساعد سانتا" },
} as const;

export type CharacterHat = keyof typeof characterHats;
export const selectableCharacterHats = ["straw", "red-cap", "santa", "elf"] as const satisfies readonly CharacterHat[];

export function isCharacterHat(hat: unknown): hat is CharacterHat {
  return typeof hat === "string" && Object.prototype.hasOwnProperty.call(characterHats, hat);
}

export function hasTallHat(hat: CharacterHat | null | undefined) {
  return hat === "santa" || hat === "elf";
}
