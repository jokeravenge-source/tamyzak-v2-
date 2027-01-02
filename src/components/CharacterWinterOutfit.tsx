import type { CSSProperties } from "react";
import blackDress from "@/assets/character-black-midi-dress.webp";
import brownDress from "@/assets/character-brown-dress.webp";
import longBrownDress from "@/assets/character-long-brown-dress.webp";
import { getFeminineDressTailoring, type FeminineDress } from "@/lib/feminineDressFit";
import { getPixelCharacter } from "@/lib/pixelCharacters";
import type { Gender } from "./CharacterAvatar";
import "./CharacterWinterOutfit.css";

export const winterOutfits = {
  "brown-dress": { ar: "الفستان البني", en: "Brown dress" },
  "black-midi-dress": { ar: "الفستان الأسود", en: "Black midi dress" },
  "long-brown-dress": { ar: "الفستان البني الطويل", en: "Long brown dress" },
  santa: { ar: "معطف سانتا", en: "Santa coat" },
  elf: { ar: "جاكيت مساعد سانتا", en: "Elf jacket" },
  snow: { ar: "كنزة الثلج", en: "Snow sweater" },
} as const;

export type WinterOutfit = keyof typeof winterOutfits;
export type WinterOutfitPreference = WinterOutfit | "regular" | null;

const seasonalStyles: readonly WinterOutfit[] = ["santa", "elf", "snow"];

const dressArt = {
  "brown-dress": { src: brownDress, skirtWidth: 0, skirtLength: 0 },
  "black-midi-dress": { src: blackDress, skirtWidth: 9, skirtLength: 4 },
  "long-brown-dress": { src: longBrownDress, skirtWidth: 11, skirtLength: 10 },
} satisfies Record<FeminineDress, { src: string; skirtWidth: number; skirtLength: number }>;

function isDress(outfit: WinterOutfit): outfit is FeminineDress {
  return Object.prototype.hasOwnProperty.call(dressArt, outfit);
}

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

// Legacy fits remain unchanged for male avatars.
const maleDressFits: readonly Torso[] = [
  [50, 52, 31, 36], [50, 52, 32, 36], [50, 51, 32, 36],
  [50, 51, 34, 38], [50, 51, 33, 37], [50, 50, 35, 37],
  [50, 50, 34, 37], [50, 35, 33, 45], [50, 35, 33, 43],
  [50, 30, 28, 45], [50, 47, 29, 32],
];

const samarDress: Torso = [49, 39, 33, 43];

export function getWinterOutfitPreference(value: unknown): WinterOutfitPreference {
  if (value === "regular") return value;
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(winterOutfits, value)
    ? value as WinterOutfit
    : null;
}

export function CharacterOutfitLayer({ gender, variant, preference, onDressLoad, onDressError }: {
  gender: Gender;
  variant: number;
  preference: WinterOutfitPreference | undefined;
  onDressLoad?: () => void;
  onDressError?: () => void;
}) {
  const choice = getWinterOutfitPreference(preference);
  if (choice === "regular") return null;
  const outfit = choice ?? seasonalStyles[(variant - 1) % seasonalStyles.length];
  const dress = isDress(outfit) ? dressArt[outfit] : null;
  if (gender === "female" && isDress(outfit)) {
    const { x, y, width, height, neckline } = getFeminineDressTailoring(variant, outfit);
    return <WinterOutfitArt
      outfit={outfit} dressClip={neckline} onDressLoad={onDressLoad} onDressError={onDressError}
      className="character-outfit-layer character-outfit-layer--fitted"
      style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}
    />;
  }
  const isSamar = gender === "male" && variant === 17;
  const pixelCharacter = getPixelCharacter(variant);
  const fit = dress
    ? (isSamar ? samarDress : maleDressFits[variant - 1])
    : (isSamar ? samarTorso : torsos[gender][variant - 1]);
  const [x, y, width, height] = pixelCharacter
    ? [pixelCharacter.landmarks[2][0], pixelCharacter.landmarks[2][1], pixelCharacter.shoulders, dress ? 34 : pixelCharacter.torsoHeight]
    : fit;
  const style = {
    left: `${x}%`,
    top: `${y}%`,
    width: `${width + (dress?.skirtWidth ?? 0)}%`,
    height: `${Math.min(97 - y, height + (dress?.skirtLength ?? 0))}%`,
  };

  return <WinterOutfitArt outfit={outfit} className="character-outfit-layer" themeOnly={!choice} style={style} />;
}

export function WinterOutfitArt({ outfit, className, themeOnly, style, dressClip, onDressLoad, onDressError }: {
  outfit: WinterOutfit;
  className?: string;
  themeOnly?: boolean;
  style?: CSSProperties;
  dressClip?: string;
  onDressLoad?: () => void;
  onDressError?: () => void;
}) {
  const dress = isDress(outfit) ? dressArt[outfit] : null;
  return (
    <span aria-hidden="true" className={`character-outfit ${className ?? ""}`}
      data-winter-outfit={outfit} data-winter-theme-only={themeOnly || undefined} style={style}>
      {dress
        ? <img src={dress.src} style={dressClip ? { clipPath: dressClip } : undefined} onLoad={onDressLoad} onError={onDressError} alt="" decoding="async" draggable={false} className="character-outfit__dress" />
        : <span className="character-outfit__fabric"><span className="character-outfit__detail" /></span>}
    </span>
  );
}
