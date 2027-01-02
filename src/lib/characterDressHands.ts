import { getCharacterDressBodyFit } from "./characterDressBodyFit";
import type { FeminineDress } from "./feminineDressFit";

const dresses: readonly FeminineDress[] = ["brown-dress", "black-midi-dress", "long-brown-dress"];

export function isFeminineDress(value: string | null | undefined): value is FeminineDress {
  return dresses.some(dress => dress === value);
}

// Tight polygons in the same contained square as the avatar. Copy only the
// original exposed fingers/palms, not a strip of the sleeves, hips or trousers.
// Catalogue sprites without a visible hand on one side have a single region.
const handClips: readonly (readonly string[])[] = [
  ["33% 75%, 38% 76%, 38% 81%, 35% 83%, 33% 80%", "62% 76%, 67% 75%, 67% 80%, 64% 83%, 62% 81%"],
  ["32% 74%, 38% 75%, 38% 80%, 34% 80%, 32% 77%", "62% 75%, 67% 74%, 67% 77%, 65% 80%, 62% 80%"],
  ["31% 72%, 38% 72%, 38% 78%, 34% 80%, 32% 77%", "61% 72%, 67% 71%, 67% 77%, 64% 80%, 61% 79%"],
  ["33% 75%, 38% 75%, 38% 80%, 34% 80%", "61% 75%, 66% 75%, 65% 80%, 61% 80%"],
  ["33% 77%, 39% 76%, 39% 80%, 35% 80%", "61% 76%, 67% 77%, 65% 80%, 61% 80%"],
  ["32% 72%, 36% 71%, 37% 76%, 35% 80%, 32% 77%", "63% 71%, 68% 72%, 68% 77%, 64% 80%, 63% 76%"],
  ["31% 72%, 36% 73%, 39% 80%, 34% 80%, 31% 77%", "64% 73%, 68% 72%, 68% 77%, 66% 80%, 61% 80%"],
  ["30% 64%, 35% 64%, 36% 67%, 33% 70%, 30% 69%", "58% 64%, 63% 64%, 65% 68%, 62% 71%, 59% 70%"],
  ["31% 61%, 37% 61%, 37% 67%, 34% 67%, 31% 64%", "61% 61%, 66% 61%, 65% 65%, 62% 67%, 61% 65%"],
  ["33% 60%, 39% 61%, 39% 68%, 36% 69%, 33% 66%", "59% 60%, 65% 60%, 65% 66%, 62% 69%, 59% 68%"],
  ["33% 56%, 37% 56%, 38% 58%, 36% 62%, 33% 62%"],
  ["34% 60%, 39% 60%, 41% 66%, 37% 66%, 35% 64%", "57% 60%, 63% 60%, 63% 64%, 60% 66%, 57% 66%"],
  ["37% 51%, 43% 43%, 45% 43%, 45% 46%, 42% 52%, 39% 54%", "59% 59%, 64% 59%, 65% 63%, 63% 65%, 60% 64%"],
  ["31% 64%, 36% 64%, 36% 72%, 33% 74%, 31% 73%", "59% 64%, 64% 64%, 65% 72%, 63% 74%, 59% 73%"],
  ["38% 54%, 42% 54%, 43% 59%, 40% 60%, 38% 58%", "55% 54%, 60% 54%, 60% 58%, 58% 60%, 55% 59%"],
  ["34% 71%, 38% 71%, 38% 74%, 36% 74%, 34% 73%", "55% 71%, 59% 71%, 59% 73%, 57% 74%, 55% 74%"],
];

export function getCharacterDressHandClips(variant: number): readonly string[] {
  const clips = handClips[variant - 1];
  if (clips) return clips;
  const body = getCharacterDressBodyFit(variant);
  if (!body) return [];
  // The pixel sprites use small, straight palms at the measured wrists.
  const palm = ([x, y]: readonly [number, number]) =>
    `${x - 2}% ${y - 1}%, ${x + 2}% ${y - 1}%, ${x + 2}% ${y + 2}%, ${x - 2}% ${y + 2}%`;
  return body.rightHand ? [palm(body.leftHand), palm(body.rightHand)] : [palm(body.leftHand)];
}
