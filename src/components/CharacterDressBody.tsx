import type { CSSProperties } from "react";
import { getCharacterDressBodyFit } from "@/lib/characterDressBodyFit";

export function CharacterDressBody({ variant, src, skin, hem }: {
  variant: number; src: string; skin: string; hem: number;
}) {
  const fit = getCharacterDressBodyFit(variant);
  if (!fit) return null;
  const { neck: [center, collar], leftHand, rightHand, feet, legCenters, foreground } = fit;
  const arm = ([x, y]: readonly [number, number], side: number) => {
    if (y < collar + 10) return null; // The original sprite already supplies the raised arm.
    const shoulder = center + side * 6;
    const elbow = (x + shoulder) / 2 + side * 1;
    const pivot = collar + (y - collar) * 0.55;
    return <polyline key={side} points={`${shoulder},${collar + 5} ${elbow},${pivot} ${x},${y}`} />;
  };
  const limbPaths = <>
    <path className="character-avatar__dress-neck" d={`M${center} ${collar - 2}v7`} />
    <g className="character-avatar__dress-arms">
      {arm(leftHand, -1)}
      {rightHand && arm(rightHand, 1)}
    </g>
    {hem < feet && <g className="character-avatar__dress-legs">
      {legCenters.map(x => <path key={x} d={`M${x} ${hem - 4}V${feet + 1}`} />)}
    </g>}
  </>;
  return <>
    <svg aria-hidden="true" className="character-avatar__dress-limbs" viewBox="0 0 100 100"
      style={{ "--dress-skin": skin } as CSSProperties}>
      <g className="character-avatar__dress-limb-outline">{limbPaths}</g>
      {limbPaths}
    </svg>
    <img aria-hidden="true" alt="" draggable={false} src={src} className="character-avatar__dress-shoes"
      style={{ clipPath: `inset(${feet}% 0 0)` }} />
    {foreground && <img aria-hidden="true" alt="" draggable={false} src={src}
      className="character-avatar__dress-preserved" style={{ clipPath: `polygon(${foreground})` }} />}
  </>;
}
