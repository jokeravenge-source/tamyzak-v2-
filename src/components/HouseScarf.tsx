import HouseCrest from "./HouseCrest";
import { houses, type House } from "@/lib/houseColors";

export default function HouseScarf({ house, style }: { house: House; style?: React.CSSProperties }) {
  const { fabric, trim } = houses[house];
  return <svg viewBox="0 0 110 98" aria-hidden="true" style={{ pointerEvents: "none", ...style }}>
    <g strokeLinejoin="round" strokeLinecap="round">
      <g transform="rotate(-12 72 22)">
        <path d="M60 18h25v61H60z" fill={fabric} stroke="#13162d" strokeWidth="3"/>
        <path d="M61 55h23m-23 12h23" stroke={trim} strokeWidth="6"/>
        <path d="M63 78v8m6-8v9m7-9v8m6-8v7" stroke={fabric} strokeWidth="4"/>
      </g>
      <path d="M66 18Q61 54 42 82L17 71Q42 38 41 16Z" fill={fabric} stroke="#151932" strokeWidth="3"/>
      <path d="M32 51l23 10M25 62l24 10" stroke={trim} strokeWidth="6"/>
      <path d="M20 71l-5 8m11-5-6 9m12-6-5 8m12-5-5 8" stroke={fabric} strokeWidth="5"/>
      <path d="M9 6Q51 25 100 6L104 24Q55 50 5 23Z" fill={fabric} stroke="#151932" strokeWidth="3"/>
      <path d="M21 12l-3 16m12-13-3 16m53-16 4 16m5-19 4 15" stroke={trim} strokeWidth="5"/>
      <path d="M9 19Q54 41 101 19" stroke="#000" opacity=".24" strokeWidth="6" fill="none"/>
      <path d="M39 18q16 4 31 0" stroke="#fff" strokeWidth="3" opacity=".42" fill="none"/>
      <svg x="43" y="13" width="24" height="27"><HouseCrest house={house}/></svg>
    </g>
  </svg>;
}
