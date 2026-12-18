import type { CSSProperties } from "react";
import type { Gender } from "./CharacterAvatar";
import "./CharacterWinterOutfit.css";

export const winterOutfits = {
  santa: { ar: "معطف سانتا", en: "Santa coat" },
  elf: { ar: "جاكيت مساعد سانتا", en: "Elf jacket" },
  snow: { ar: "كنزة الثلج", en: "Snow sweater" },
} as const;

export type WinterOutfit = keyof typeof winterOutfits;
export type WinterOutfitPreference = WinterOutfit | "regular" | null;

const seasonalStyles: readonly WinterOutfit[] = ["santa", "elf", "snow"];

type Torso = readonly [x: number, y: number, width: number, height: number];

// Positions in the contained sprite, following the character catalog order.
const torsos = {
  male: [
    [50, 51, 32, 27], [50, 52, 32, 26], [50, 51, 31, 26],
    [50, 51, 32, 27], [50, 51, 32, 27], [50, 51, 34, 26],
    [50, 51, 33, 28], [50, 35, 30, 27], [49, 37, 29, 26],
    [49, 29, 29, 27], [50, 47, 25, 23],
  ],
  female: [
    [50, 54, 30, 26], [50, 52, 30, 27], [50, 51, 31, 24],
    [50, 52, 32, 26], [50, 51, 26, 28], [50, 55, 28, 24],
    [50, 51, 28, 28], [50, 45, 24, 25], [49, 41, 23, 26],
    [50, 36, 24, 25], [50, 34, 24, 28], [50, 34, 21, 25],
    [51, 40, 24, 24], [50, 52, 25, 23], [50, 32, 25, 25],
    [50, 55, 24, 27], // Koki
  ],
} as const satisfies Record<Gender, readonly Torso[]>;

const samarTorso: Torso = [51, 40, 25, 25];

export function getWinterOutfitPreference(value: unknown): WinterOutfitPreference {
  if (value === "regular" || value === "santa" || value === "elf" || value === "snow") return value;
  return null;
}

export function CharacterOutfitLayer({ gender, variant, preference }: {
  gender: Gender;
  variant: number;
  preference: WinterOutfitPreference | undefined;
}) {
  const choice = getWinterOutfitPreference(preference);
  if (choice === "regular") return null;
  const outfit = choice ?? seasonalStyles[(variant - 1) % seasonalStyles.length];
  const [x, y, width, height] = gender === "male" && variant === 17
    ? samarTorso
    : torsos[gender][variant - 1];
  const style = { left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` };

  return <WinterOutfitArt outfit={outfit} className="character-outfit-layer" themeOnly={!choice} style={style} />;
}

export function WinterOutfitArt({ outfit, className, themeOnly, style }: {
  outfit: WinterOutfit;
  className?: string;
  themeOnly?: boolean;
  style?: CSSProperties;
}) {
  return (
    <span aria-hidden="true" className={`character-outfit ${className ?? ""}`}
      data-winter-outfit={outfit} data-winter-theme-only={themeOnly || undefined} style={style}>
      <span className="character-outfit__fabric"><span className="character-outfit__detail" /></span>
    </span>
  );
}
