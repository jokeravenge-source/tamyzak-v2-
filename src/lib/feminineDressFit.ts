import { getCharacterDressBodyFit } from "./characterDressBodyFit";
import { getPixelCharacter } from "./pixelCharacters";

// Coordinates are percentages of the square avatar canvas (object-fit: contain).
// Measure the collar, sleeve span and shoes on each catalogue sprite, not on its
// outer bounding box: hats, hair and Koki's pet can extend beyond the shoulders.
const bodies = [
  [50, 52, 28, 85, 89, 92], [50, 49, 28, 79, 87, 92],
  [50, 48, 29, 78, 86, 92], [50, 49, 30, 79, 87, 92],
  [50, 49, 25, 79, 87, 92], [50, 52, 28, 81, 89, 94],
  [50, 49, 27, 79, 88, 94], [50, 44, 26, 78, 83, 88],
  [49, 39, 27, 74, 84, 90], [50, 35, 26, 72, 81, 89],
  [51, 31, 25, 81, 85, 90], [50, 31, 24, 69, 75, 81],
  [52, 38, 24, 71, 78, 86], [50, 51, 24, 76, 81, 86],
  [50, 30, 27, 73, 83, 93], [49, 53, 27, 73, 78, 84],
] as const;

// Wider styles flare below the waist. Do not add their whole skirt allowance
// to the body width as a fixed number of canvas points on every sprite.
const styles = {
  "brown-dress": [0.97, 0, -1],
  "black-midi-dress": [1.22, 1, 1],
  "long-brown-dress": [1.34, 2, 1.5],
} as const;

export type FeminineDress = keyof typeof styles;

export function getFeminineDressFit(variant: number, dress: FeminineDress) {
  const pixelCharacter = getPixelCharacter(variant);
  const feet = getCharacterDressBodyFit(variant)?.feet ?? 89;
  const [center, neck, shoulders, shortHem, midiHem, longHem] = pixelCharacter
    ? [pixelCharacter.landmarks[2][0], pixelCharacter.landmarks[2][1], pixelCharacter.shoulders, feet - 9, feet - 3, feet + 1]
    : bodies[variant - 1] ?? bodies[0];
  const [scale, length, collarOffset] = styles[dress];
  const y = neck + collarOffset;
  const hem = [shortHem, midiHem, longHem][length];
  return { x: center, y, width: Math.round(shoulders * scale * 10) / 10, height: hem - y };
}

// Sleeve landmarks sampled from the worn art, not from the flared hem.
// The black garment can show a shallow neckline; keep the mock neck on the
// long brown one and retain the actual opening in the short brown artwork.
const tailoring = {
  "brown-dress": { sleeveX: 0.24, sleeveY: 0.20, neckline: undefined },
  "black-midi-dress": {
    sleeveX: 0.22, sleeveY: 0.08,
    neckline: "polygon(0 0,34% 0,38% 4%,44% 6%,50% 7%,56% 6%,62% 4%,66% 0,100% 0,100% 100%,0 100%)",
  },
  "long-brown-dress": {
    sleeveX: 0.18, sleeveY: 0.09,
    neckline: "polygon(0 0,39% 0,43% 2%,50% 3%,57% 2%,61% 0,100% 0,100% 100%,0 100%)",
  },
};

export function getFeminineDressTailoring(variant: number, dress: FeminineDress) {
  const fit = getFeminineDressFit(variant, dress);
  const { sleeveX, sleeveY, neckline } = tailoring[dress];
  return { ...fit, shoulderOffset: fit.width * sleeveX, shoulderY: fit.y + fit.height * sleeveY, neckline };
}
