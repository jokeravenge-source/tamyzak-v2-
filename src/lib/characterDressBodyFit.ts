type Point = readonly [number, number];
type BodyFit = {
  /** Outermost hair contours and lower edge of the face, on the contained canvas. */
  head: string;
  neck: Point;
  leftHand: Point;
  rightHand: Point | null;
  feet: number;
  legCenters: readonly [number, number];
  foreground?: string;
};

const straight = (y: number) => `0 0,100% 0,100% ${y}%,0 ${y}%`;
// The side cuts retain long hair, while the interior steps stop at the neck.
// Feet start where shoes/socks are drawn, below the baked trousers.
const fit: readonly BodyFit[] = [
  { head: straight(55), neck: [50, 53], leftHand: [35, 79], rightHand: [65, 79], feet: 90, legCenters: [45, 55] },
  { head: "0 0,100% 0,100% 61%,64% 61%,63% 53%,54% 51%,46% 51%,37% 53%,35% 61%,0 61%", neck: [50, 50], leftHand: [35, 76], rightHand: [64, 76], feet: 89, legCenters: [43, 56] },
  { head: "0 0,100% 0,100% 49%,64% 49%,59% 48%,43% 50%,37% 55%,35% 66%,25% 68%,0 68%", neck: [50, 50], leftHand: [34, 77], rightHand: [64, 77], feet: 91, legCenters: [44, 55] },
  { head: straight(53), neck: [50, 50], leftHand: [34, 77], rightHand: [64, 77], feet: 90, legCenters: [45, 55] },
  { head: "0 0,100% 0,100% 75%,65% 75%,64% 60%,60% 54%,55% 50%,45% 50%,40% 54%,36% 61%,35% 75%,0 75%", neck: [50, 50], leftHand: [36, 78], rightHand: [64, 78], feet: 92, legCenters: [45, 55] },
  { head: straight(55), neck: [50, 54], leftHand: [34, 76], rightHand: [65, 76], feet: 91, legCenters: [45, 55] },
  { head: straight(52), neck: [50, 51], leftHand: [35, 76], rightHand: [64, 76], feet: 91, legCenters: [45, 55] },
  { head: straight(46), neck: [50, 44], leftHand: [32, 67], rightHand: [62, 68], feet: 88, legCenters: [45, 55] },
  { head: "0 0,100% 0,100% 43%,61% 43%,60% 45%,54% 45%,53% 48%,47% 48%,45% 44%,38% 43%,0 43%", neck: [49, 43], leftHand: [35, 64], rightHand: [63, 64], feet: 90, legCenters: [45, 54] },
  { head: "0 0,100% 0,100% 58%,64% 58%,64% 51%,61% 44%,59% 37%,42% 37%,38% 44%,36% 51%,35% 58%,0 58%", neck: [50, 36], leftHand: [36, 65], rightHand: [62, 65], feet: 90, legCenters: [44, 55] },
  { head: "0 0,100% 0,100% 49%,61% 49%,59% 39%,55% 33%,44% 33%,41% 41%,38% 50%,0 50%", neck: [51, 33], leftHand: [35, 59], rightHand: null, feet: 89, legCenters: [44, 55], foreground: "59% 49%,65% 49%,66% 57%,62% 59%,59% 57%" },
  { head: straight(35), neck: [50, 33], leftHand: [37, 63], rightHand: [60, 63], feet: 82, legCenters: [45, 54] },
  { head: "0 0,100% 0,100% 40%,61% 40%,58% 43%,47% 42%,42% 45%,35% 66%,25% 67%,0 67%", neck: [52, 39], leftHand: [43, 44], rightHand: [63, 62], feet: 90, legCenters: [46, 55], foreground: "38% 47%,43% 39%,46% 41%,45% 46%,42% 51%,39% 54%,36% 53%" },
  { head: straight(53), neck: [50, 52], leftHand: [34, 69], rightHand: [62, 69], feet: 85, legCenters: [45, 55] },
  { head: "0 0,100% 0,100% 50%,64% 50%,62% 43%,59% 36%,55% 32%,44% 32%,41% 38%,37% 49%,0 49%", neck: [50, 32], leftHand: [41, 57], rightHand: [57, 57], feet: 94, legCenters: [45, 54] },
  { head: "0 0,100% 0,100% 71%,65% 71%,64% 62%,60% 54%,55% 54%,45% 54%,39% 56%,35% 62%,33% 70%,0 70%", neck: [49, 54], leftHand: [36, 72], rightHand: [57, 72], feet: 82, legCenters: [43, 52], foreground: "63% 76%,63% 75%,66% 70%,79% 69%,85% 96%,59% 96%,59% 79%" },
];

// Imported characters have non-contiguous profile IDs and shorter torsos.
// Keep the hair beside the shoulders but remove the baked scarf and sleeves.
const pixelBodies: Partial<Record<number, BodyFit>> = {
  19: { head: "0 0,100% 0,100% 48%,60% 48%,57% 43%,43% 43%,40% 48%,0 48%",
    neck: [50, 44], leftHand: [39, 70], rightHand: [62, 70], feet: 84, legCenters: [46, 55] },
  24: { head: "0 0,100% 0,100% 48%,60% 48%,57% 44%,43% 44%,40% 48%,0 48%",
    neck: [50, 45], leftHand: [38, 70], rightHand: [62, 70], feet: 82, legCenters: [45, 55] },
  26: { head: straight(56), neck: [50, 55], leftHand: [38, 74], rightHand: [62, 74], feet: 85, legCenters: [45, 55] },
  27: { head: "0 0,100% 0,100% 59%,63% 59%,57% 50%,43% 50%,37% 59%,0 59%",
    neck: [50, 50], leftHand: [37, 73], rightHand: [63, 73], feet: 86, legCenters: [45, 55] },
  28: { head: "0 0,100% 0,100% 74%,65% 74%,65% 62%,58% 50%,42% 50%,35% 62%,35% 74%,0 74%",
    neck: [50, 50], leftHand: [37, 72], rightHand: [62, 72], feet: 88, legCenters: [45, 55] },
};

export function getCharacterDressBodyFit(variant: number): BodyFit | undefined {
  return pixelBodies[variant] ?? fit[variant - 1];
}
