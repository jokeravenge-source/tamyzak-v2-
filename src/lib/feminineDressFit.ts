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
  "black-midi-dress": [1.22, 1, -1],
  "long-brown-dress": [1.34, 2, 0],
} as const;

export type FeminineDress = keyof typeof styles;

export function getFeminineDressFit(variant: number, dress: FeminineDress) {
  const [center, neck, shoulders, shortHem, midiHem, longHem] = bodies[variant - 1] ?? bodies[0];
  const [scale, length, collarOffset] = styles[dress];
  const y = neck + collarOffset;
  const hem = [shortHem, midiHem, longHem][length];
  return { x: center, y, width: Math.round(shoulders * scale * 10) / 10, height: hem - y };
}
