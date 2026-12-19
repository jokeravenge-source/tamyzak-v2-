import type { CSSProperties } from "react";
import { getCharacterDressBodyFit } from "@/lib/characterDressBodyFit";
import { getFeminineDressTailoring, type FeminineDress } from "@/lib/feminineDressFit";

export function CharacterDressBody({ variant, src, skin, dress }: {
  variant: number; src: string; skin: string; dress: FeminineDress;
}) {
  const fit = getCharacterDressBodyFit(variant);
  if (!fit) return null;
  const { neck: [center, collar], leftHand, rightHand, feet, legCenters, foreground } = fit;
  const garment = getFeminineDressTailoring(variant, dress);
  const hem = garment.y + garment.height;
  const arm = ([x, y]: readonly [number, number], side: number) => {
    if (y < collar + 10) return null; // Raised forearm comes from the original sprite.
    const shoulderX = garment.x + side * garment.shoulderOffset;
    const shoulderY = Math.min(garment.shoulderY, y - 6);
    const elbowX = shoulderX + (x - shoulderX) * 0.48 + side * 0.6;
    const elbowY = shoulderY + (y - shoulderY) * 0.52;
    // A broader upper arm narrows at the elbow and wrist. Follow the baked
    // fingertips instead of ending in the same-width diagonal stroke.
    const points = [
      [shoulderX - side * 2.05, shoulderY - 1],
      [shoulderX + side * 2.15, shoulderY + 1],
      [elbowX + side * 1.8, elbowY],
      [x + side * 1.25, y - 0.4],
      [x - side * 1.15, y + 0.25],
      [elbowX - side * 1.3, elbowY + 0.4],
    ].map(point => point.join(",")).join(" ");
    return <polygon key={side} points={points} />;
  };
  const neckBottom = Math.max(collar + 5, garment.y + garment.height * 0.15);
  const shortBrown = dress === "brown-dress";
  const shoulder = garment.width * 0.20;
  const chin = garment.y - 0.8;
  const neckSpread = garment.y + garment.height * 0.115;
  return <>
    <svg aria-hidden="true" className="character-avatar__dress-limbs" viewBox="0 0 100 100"
      style={{ "--dress-skin": skin } as CSSProperties}>
      {shortBrown ? (
        <g className="character-avatar__open-dress-neck">
          <path className="character-avatar__open-dress-neck-skin" d={
            `M${center - 3} ${chin}H${center + 3}Q${center + 3} ${neckSpread} ${center + shoulder} ${neckSpread + 1}V${neckBottom}H${center - shoulder}V${neckSpread + 1}Q${center - 3} ${neckSpread} ${center - 3} ${chin}Z`
          } />
          <path className="character-avatar__open-dress-neck-shadow" d={
            `M${center - 3} ${chin}H${center + 3}V${chin + 1.8}Q${center} ${chin + 3.3} ${center - 3} ${chin + 1.8}Z`
          } />
        </g>
      ) : (
        <path className="character-avatar__dress-neck" d={`M${center} ${collar - 2}V${neckBottom}`} />
      )}
      <g className="character-avatar__dress-arms">
        {arm(leftHand, -1)}
        {rightHand && arm(rightHand, 1)}
      </g>
      {hem < feet && <g className="character-avatar__dress-legs">
        {legCenters.map(x => <path key={x} d={`M${x} ${hem - 4}V${feet + 1}`} />)}
      </g>}
    </svg>
    <img aria-hidden="true" alt="" draggable={false} src={src} className="character-avatar__dress-shoes"
      style={{ clipPath: `inset(${feet}% 0 0)` }} />
    {foreground && <img aria-hidden="true" alt="" draggable={false} src={src}
      className="character-avatar__dress-preserved" style={{ clipPath: `polygon(${foreground})` }} />}
  </>;
}
