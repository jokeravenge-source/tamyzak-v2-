import { useId } from "react";
import { palettes } from "@/lib/christmasTree";

const spots = [[120,79], [92,125], [148,125], [66,172], [120,178], [174,172]];

/** The card and the interactive tree use the same ornament positions. */
export default function ChristmasTree({ colors, ar, change }: {
  colors: string; ar: boolean; change?: (index: number) => void;
}) {
  const id = useId().replace(/:/g, "");
  const ref = (part: string) => "url(#" + id + part + ")";
  return <div className={change ? "xmas-tree xmas-editor" : "xmas-tree xmas-mini"} dir="ltr">
    <svg viewBox="0 0 240 240" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id={id+"fir"} x2=".25" y2="1">
          <stop stopColor="#94ffe5"/><stop offset=".3" stopColor="#2dc7a6"/>
          <stop offset=".72" stopColor="#087573"/><stop offset="1" stopColor="#063652"/>
        </linearGradient>
        <linearGradient id={id+"gold"} x2=".3" y2="1">
          <stop stopColor="#fffde0"/><stop offset=".55" stopColor="#ffda69"/><stop offset="1" stopColor="#ff932b"/>
        </linearGradient>
        <radialGradient id={id+"glow"}><stop stopColor="#ffcc60" stopOpacity=".8"/><stop offset="1" stopColor="#fbb948" stopOpacity="0"/></radialGradient>
        {palettes.map(([light, mid, dark], i) => <radialGradient key={i} id={id+"ball"+i} cx=".34" cy=".25" r=".78">
          <stop stopColor={light}/><stop offset=".57" stopColor={mid}/><stop offset="1" stopColor={dark}/>
        </radialGradient>)}
        <g id={id+"bough"}>
          <path d="M0 -78 Q-18 -42 -89 -8 Q-83 0 -62 1 L-72 9 Q-46 17 -28 11 L-36 19 Q0 32 36 19 L28 11 Q46 17 72 9 L62 1 Q83 0 89 -8 Q18 -42 0 -78Z" fill={ref("fir")} stroke="#103c55" strokeWidth="2"/>
          <path d="M-89 -8Q-56 -22 -35 -42Q-56 -16 -49 -16Q-44 -15 -39 -8Q-48 -10 -63 -6Q-79 1 -89 -8M89 -8Q56 -22 35 -42Q46 -23 42 -19Q54 -12 59 -6Q66 -11 74 -4Z" fill="#d1fafa"/>
          <path d="M-68 -21Q-2 12 68 -21" fill="none" stroke="#ffbd56" strokeWidth="2"/>
          <g className="winter-lights">{[-60,-39,-15,15,39,60].map(x => <circle key={x} cx={x} cy={-4.5 - x*x/280} r="2.6" fill="#fff6bd"/>)}</g>
        </g>
      </defs>
      <ellipse fill="#a6cfff" cx="120" cy="217" rx="110" ry="14" opacity=".6"/>
      <ellipse fill="#e5f6ff" cx="120" cy="214" rx="105" ry="12"/>
      <ellipse fill="#628ab9" cx="120" cy="215" rx="58" ry="6" opacity=".6"/>
      <rect x="110" y="169" width="20" height="48" rx="4" fill="#78422e"/>
      <use href={"#"+id+"bough"} transform="translate(120 181) scale(1.12 1)"/>
      <use href={"#"+id+"bough"} transform="translate(120 136) scale(.87 .94)"/>
      <use href={"#"+id+"bough"} transform="translate(120 91) scale(.61 .83)"/>
      <circle cx="120" cy="27" r="32" fill={ref("glow")}/>
      <path fill={ref("gold")} stroke="#fff2af" strokeLinejoin="round" strokeWidth="2" d="M120 5l6 14 16 2-12 11 4 15-14-8-14 8 4-15-12-11 16-2Z"/>
      <path fill="#fff7cd" d="M120 5v22l-22-6 16-2Z"/>
      {spots.map(([x,y],i) => <g key={i+"-"+colors[i]} transform={`translate(${x} ${y})`}>
        <g className="xmas-ball">
          <path d="M0-13v-9" stroke="#ffe6a4" strokeWidth="1.4"/>
          <rect x="-5" y="-17" width="10" height="6" rx="2" fill={ref("gold")}/>
          <circle cy="3" r="14" fill="#081732" opacity=".4"/>
          <circle r="14" fill={ref("ball"+colors[i])} stroke="#fff6dd" strokeWidth=".85"/>
          <ellipse cx="-5" cy="-6" rx="3.7" ry="2.4" fill="#fff" opacity=".9" transform="rotate(-25 -5 -6)"/>
          <path d="M-11 4q11 7 22 0" fill="none" stroke="#ffffff91" strokeWidth="1.3"/>
        </g>
      </g>)}
    </svg>
    {change && spots.map(([x,y],i) => {
      const shade = palettes[Number(colors[i])];
      const title = ar ? `غيّر لون الكرة ${i+1}، لونها ${shade[3]}` : `Change ornament ${i+1}, currently ${shade[4]}`;
      return <button type="button" key={i} style={{left:x/2.4+"%", top:y/2.4+"%"}} aria-label={title} onClick={() => change(i)} />;
    })}
  </div>;
}
