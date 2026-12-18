import { useId } from "react";
import { palettes } from "@/lib/christmasTree";
import type { TreeDecoration } from "@/lib/christmasGifts";
import snowman from "@/assets/christmas-snowman.svg";
import WinterVillage from "./WinterVillage";

const spots = [[120, 78], [96, 119], [144, 119], [74, 159], [120, 165], [166, 159]];
const brass = ["#865025", "#ffdda0", "#bb782e", "#ffe8a4", "#fffbdd", "#cf8736", "#855122", "#ffe7a4", "#a36b32"];
const tiers = [[181, 1], [157, .87], [133, .73], [110, .6], [89, .46], [72, .31]];

/** The preview, editor and read-only streak all share one glass globe. */
export default function ChristmasTree({ colors, ar, change, decorations = [] }: {
  colors: string; ar: boolean; decorations?: TreeDecoration[]; change?: (index: number) => void;
}) {
  const id = useId().replace(/:/g, "");
  const has = (item: TreeDecoration) => decorations.includes(item);
  const ref = (part: string) => "url(#" + id + part + ")";
  return <div className={change ? "xmas-tree xmas-editor" : "xmas-tree xmas-mini"} dir="ltr">
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <defs>
        {has("aurora") && <linearGradient id={id+"veil"} x2="0" y2="1">
          <stop stopColor="#6b7bff" stopOpacity="0"/><stop offset=".65" stopColor="#7a58ff" stopOpacity=".55"/>
          <stop offset="1" stopColor="#6bffca" stopOpacity=".95"/>
        </linearGradient>}
        <clipPath id={id+"sphere"}><circle cx="120" cy="110" r="105"/></clipPath>
        <radialGradient id={id+"sky"} cx=".48" cy=".75" r=".73">
          <stop stopColor="#95fff0"/><stop offset=".44" stopColor="#147b98"/>
          <stop offset=".73" stopColor="#104365"/><stop offset="1" stopColor="#061328"/>
        </radialGradient>
        <radialGradient id={id+"glass"}>
          <stop offset=".72" stopColor="#00142b" stopOpacity="0"/><stop offset=".92" stopColor="#031929" stopOpacity=".32"/>
          <stop offset=".982" stopColor="#a5f5ff" stopOpacity=".31"/><stop offset="1" stopColor="#f2faff" stopOpacity=".72"/>
        </radialGradient>
        <linearGradient id={id+"fir"} x1=".15" x2=".82" y2=".9">
          <stop stopColor="#052437"/><stop offset=".42" stopColor="#0b7a6c"/>
          <stop offset=".7" stopColor="#00544e"/><stop offset="1" stopColor="#02192e"/>
        </linearGradient>
        <linearGradient id={id+"gold"}>
          {brass.map((color, i) => <stop key={i} offset={i/(brass.length-1)} stopColor={color}/>)}
        </linearGradient>
        <linearGradient id={id+"snow"} x2="0" y2="1">
          <stop stopColor="#ecffff"/><stop offset="1" stopColor="#77b4da"/>
        </linearGradient>
        <radialGradient id={id+"glow"}>
          <stop stopColor="#fffeda"/><stop offset=".21" stopColor="#ffcb53" stopOpacity=".85"/>
          <stop offset="1" stopColor="#ffb733" stopOpacity="0"/>
        </radialGradient>
        {palettes.map(([light, mid, dark], i) => <radialGradient key={i} id={id+"ball"+i} cx=".32" cy=".22" r=".8">
          <stop stopColor="#fffce0"/><stop offset=".18" stopColor={light}/><stop offset=".54" stopColor={mid}/>
          <stop offset=".87" stopColor={dark}/><stop offset="1" stopColor={mid}/>
        </radialGradient>)}
        <g id={id+"bough"}>
          <path d="M0-65Q-31-28-78-10L-69-8L-82-2Q-70 1-56-1L-61 4L-40 4L-45 8Q-25 8-11 5L-15 10Q-1 14 14 10L11 6L44 9L39 4L62 5L57-1L81-2L70-9L76-10Q32-29 0-65" fill={ref("fir")} stroke="#012534" strokeWidth="1"/>
          {Array.from({length: 13}, (_, i) => {
            const x = (i-6)*12;
            const y = 10 - Math.abs(x)*.17;
            return <path key={i} d={`M${x*.48} -35 Q${x*.76-3} ${y-9} ${x-6} ${y} l7 -3 6 2 Q${x*.63} ${y-14} ${x*.48} -35`}
              fill={i%2 ? "#60e4bb" : "#031d36"} opacity={i%2 ? .18 : .27}/>;
          })}
          <path d="M-78-10Q-56-20-34-34L-48-20L-43-19L-61-14L-59-12L-72-8ZM76-10Q52-22 41-28L54-17L51-16L68-10Z" fill={ref("snow")}/>
          <path d="M-70-7Q-28 7 66-16" stroke="#f6bb59" strokeWidth="1.1" fill="none"/>
          {Array.from({length: 14}, (_, i) => {
            const t = i / 13;
            const x = -70 + 84*t + 52*t*t;
            const y = -7 + 28*t - 37*t*t;
            return <g key={i} transform={`translate(${x} ${y})`}>
              <circle r="7" fill={ref("glow")}/><circle r={has("lights") ? 2.5 : 1.65} fill={has("lights") ? ["#ff4774", "#66ffee", "#fff48c", "#bf9bff"][i%4] : "#ffffea"}/>
            </g>;
          })}
        </g>
      </defs>
      <g clipPath={ref("sphere")}>
        <circle cx="120" cy="110" r="105" fill={ref("sky")}/>
        {has("aurora") && <g data-decoration="aurora" fill={ref("veil")}>
          <path d="M12 0H223V46Q188 105 130 63T12 88Z"/>
          <path d="M8 5H230V31C153 137 112 2 8 108Z" opacity=".65"/>
        </g>}
        <WinterVillage/>
        {has("fireworks") && <g data-decoration="fireworks">
          {([[66,63,"#ff89a6"],[172,51,"#ffe194"],[194,88,"#73faff"]] as const).map(([x,y,color]) =>
            <g key={x} transform={`translate(${x} ${y})`} stroke={color} strokeLinecap="round">
              {Array.from({length:14}, (_,i) => <g key={i} transform={`rotate(${i*360/14}) scale(${i%2 ? .69 : 1})`}>
                <path d="M0-6V-18" strokeWidth="1.6"/><circle cy="-22" r="1" fill="#fff"/>
              </g>)}
              <circle r="5" stroke="none" fill={ref("glow")}/>
            </g>)}
        </g>}
        {has("stars") && <g data-decoration="stars" fill={ref("snow")} stroke="#fff" strokeWidth=".7">
          {[[42,96],[89,34],[149,76],[199,116],[76,97],[156,21]].map(([x,y]) =>
            <path key={x} transform={`translate(${x} ${y})`} d="M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9"/>)}
        </g>}
        {Array.from({length: 76}, (_, i) => <circle key={i} cx={(i*83)%213+14} cy={(i*i*7+43*i)%163+13}
          r={.38+(i%4)*.21} fill="#fcffff" opacity={.35+(i%5)*.13}/>)}
        <path d="M14 174 Q51 162 116 180T227 167V222H14Z" fill={ref("snow")}/>
        <ellipse cx="120" cy="186" rx="68" ry="7" fill="#143557" opacity=".42"/>
        {tiers.map(([y, width], i) => <use key={i} href={"#"+id+"bough"}
          transform={`translate(120 ${y}) scale(${width} ${.72-i*.055})`}/>)}
        {has("gold_garland") && <g data-decoration="gold_garland" fill="none" strokeLinecap="round">
          <path d="M75 125Q125 140 160 114M54 171Q119 197 185 166" stroke="#6a421d" strokeWidth="5"/>
          <path d="M75 124Q125 139 160 113M54 170Q119 196 185 165" stroke="#ffcf68" strokeWidth="3.5"/>
          <path d="M75 124Q125 139 160 113M54 170Q119 196 185 165" stroke="#fff4c6" strokeWidth="2" strokeDasharray="1 4"/>
        </g>}
        {has("icicles") && <g data-decoration="icicles" fill={ref("snow")} stroke="#cff8ff" strokeWidth=".7">
          <path d="M64 139l5-1-1 17zM73 138l4-1-1 11zM163 134l5 1-4 13zM171 135l5 2-3 16zM180 138l4 2-2 9z"/>
        </g>}
        {spots.map(([x,y],i) => <g key={i+"-"+colors[i]} transform={`translate(${x} ${y})`}>
          <g className="xmas-ball">
            <path d="M0-9v-6" stroke="#ffe6a4" strokeWidth="1"/>
            <rect x="-3" y="-12" width="6" height="4" rx="1" fill={ref("gold")}/>
            <circle cy="2" r="9.9" fill="#041225" opacity=".48"/>
            <circle r="9.4" fill={ref("ball"+colors[i])} stroke="#ffe3a2" strokeWidth=".55"/>
            <ellipse cx="-3" cy="-4" rx="2.6" ry="1.5" fill="white" opacity=".9" transform="rotate(-25 -3 -4)"/>
            <path d="M-8 2Q0 7 8 2" fill="none" stroke="#fff3cc" strokeDasharray="1 1.25" strokeWidth="1.2"/>
          </g>
        </g>)}
        {has("snowman") && <image data-decoration="snowman" href={snowman} x="31" y="137" width="43" height="50"/>}
        {has("candy") && <g data-decoration="candy" transform="translate(185 145) rotate(18)" fill="none" strokeLinecap="round">
          <path d="M0 39V0a8 8 0 1 1 16 0" stroke="#b10935" strokeWidth="8"/>
          <path d="M0 39V0a8 8 0 1 1 16 0" stroke="#fff6e5" strokeWidth="7" strokeDasharray="4 7" strokeLinecap="butt"/>
          <path d="M-2 39V0a10 10 0 1 1 20 0" stroke="#fff" opacity=".55"/>
        </g>}
        {has("bow") && <g data-decoration="bow" transform="translate(120 98)" fill={ref("ball0")} stroke="#881333" strokeWidth=".7">
          <path d="M0 0L-6 15L-10 11L-16 12L-5-2H5L16 12L10 11L6 15Z"/>
          <path d="M0 0Q-23-17-19-2Q-23 11 0 2Q23 11 19-2Q23-17 0 0Z"/>
          <circle r="4" fill={ref("ball1")}/>
        </g>}
        {has("bells") && <g data-decoration="bells" transform="translate(120 136)">
          {[-1,1].map(side => <g key={side} transform={`scale(${side} 1) rotate(-22)`}>
            <circle cy="9" cx="5" r="3" fill="#ffde79"/>
            <path d="M-4 7Q-1 4-1-2a6 6 0 0 1 12 0Q11 4 15 7Q5 11-4 7" fill={ref("gold")} stroke="#bf7537"/>
          </g>)}
          <circle cy="-8" r="4" fill={ref("ball0")}/>
        </g>}
        {has("holly") && <g data-decoration="holly" transform="translate(120 62)">
          <path d="M0 4Q-8 4-10-3L-16-9Q-12-7-9-8L-7-11Q-1-10 0 1Q2-10 8-11L10-8Q13-7 16-9L11-3Q8 4 0 4Z"
            fill="#198d61" stroke="#8ae5a3"/>
          <path d="M-10-7L0 2 10-7" fill="none" stroke="#b7ed9e" strokeWidth=".7"/>
          <g fill={ref("ball0")} stroke="#ff9fa8" strokeWidth=".4">
            <circle cx="-3" cy="1" r="3"/><circle cx="3" cy="1" r="3"/><circle cy="5" r="3"/>
          </g>
        </g>}
        {has("lantern") && <g data-decoration="lantern" transform="translate(62 122)">
          <circle cy="2" r="21" fill={ref("glow")}/>
          <path d="M-3-10v-3a3 3 0 0 1 6 0v3" fill="none" stroke="#ffe1a3"/>
          <path d="M-9-6 0-12 9-6 6 12H-6Z" fill={ref("gold")} stroke="#653d27" strokeWidth="1.2"/>
          <path d="M-5-4H5L3 8H-3Z" fill="#fff1aa"/>
          <path d="M0 7Q-5 4 1-2Q5 5 0 7Z" fill="#f9a742"/>
        </g>}
        {has("stocking") && <g data-decoration="stocking" transform="translate(179 119) rotate(16)">
          <path d="M-3-9v-4h4v4" fill="none" stroke="#ffe1a3"/>
          <path d="M-6-7H6V7Q6 12 0 12H-10Q-14 10-12 6Q-10 3-6 4Z" fill={ref("ball0")} stroke="#921439"/>
          <path d="M-12 6Q-8 5-6 12H-10Q-14 10-12 6Z" fill={ref("snow")}/>
          <rect x="-7" y="-9" width="14" height="5" rx="1.6" fill={ref("snow")}/>
        </g>}
        {has("mittens") && <g data-decoration="mittens" transform="translate(141 177)">
          <path d="M-9-1Q0-14 9-1" fill="none" stroke="#e2e6fd" strokeWidth="1.3"/>
          {[-1, 1].map(side => <g key={side} transform={`scale(${side} 1) translate(7 0) rotate(-15)`}>
            <path d="M-4-1H4V5Q4 11 0 11Q-4 11-4 7L-6 5Q-7 2-4 3Z" fill="#9175d7" stroke="#eedeff" strokeWidth=".8"/>
            <rect x="-5" y="-2" width="10" height="3" rx="1" fill={ref("snow")}/>
          </g>)}
        </g>}
        <g transform="translate(120 43)">
          <circle className="winter-star" r="36" fill={ref("glow")}/>
          {[0,72,144,216,288].map(angle => <g key={angle} transform={`rotate(${angle})`}>
            <path d="M0 0L-4.6-6.35 0-19Z" fill="#fffbd6"/>
            <path d="M0 0L4.6-6.35 0-19Z" fill="#fcb643"/>
          </g>)}
        </g>
        <circle cx="120" cy="110" r="105" fill={ref("glass")}/>
        <path d="M26 80Q42 18 108 13Q57 26 26 80M211 137Q218 87 193 47Q228 92 211 137" fill="#e1fbff" opacity=".26"/>
        <path d="M33 67Q45 39 82 22M218 99Q223 130 205 157" fill="none" stroke="#f7ffff" strokeWidth="2" strokeLinecap="round" opacity=".74"/>
      </g>
      <circle cx="120" cy="110" r="105" fill="none" stroke="#c3e4f5" strokeWidth=".75"/>
      <g fill={ref("gold")}>
        <path d="M50 189Q120 201 190 189L194 194L198 217Q120 238 42 217L46 194Z"/>
        <path d="M47 197Q120 210 193 197L196 214Q120 232 44 214Z" fill="#081e33"/>
        <path d="M46 194Q120 208 194 194M44 216Q120 234 196 216" fill="none" stroke="#fff1bd"/>
        {Array.from({length: 17},(_,i) => <path key={i} d="M0-3 1.75 0 0 3-1.75 0Z" transform={`translate(${56+i*8} ${212-(8-i)**2/10})`}/>)}
      </g>
    </svg>
    {change && spots.map(([x,y],i) => {
      const shade = palettes[Number(colors[i])];
      const title = ar ? `غيّر لون الكرة ${i+1}، لونها ${shade[3]}` : `Change ornament ${i+1}, currently ${shade[4]}`;
      return <button type="button" key={i} style={{left:x/2.4+"%", top:y/2.4+"%"}} aria-label={title} onClick={() => change(i)} />;
    })}
  </div>;
}
