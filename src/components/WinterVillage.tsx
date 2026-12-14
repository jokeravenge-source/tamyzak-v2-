import { useId } from "react";

/** Shared winter illustration. Unique fragment references allow a second scene in the gift dialog. */
export default function WinterVillage() {
  const id = useId().replace(/:/g, "");
  return <svg x="8" y="48" width="224" height="133" opacity=".65" viewBox="0 0 320 190" aria-hidden="true">
    <defs>
      <radialGradient id={id+"light"}>
        <stop stopColor="#ffe6a1" stopOpacity=".5" /><stop offset="1" stopColor="#ffd268" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={id+"ice"} x2="0" y2="1">
        <stop stopColor="#e3f5ff" /><stop offset="1" stopColor="#7cabeb" />
      </linearGradient>
      <g id={id+"pine"}>
        <path d="M-3 0v-14h6V0" fill="#15274a" />
        <path d="M0-65-13-39h5l-10 18h7L-22-6h44L11-21h7L8-39h5Z" fill="#0a2740" />
        <path d="M0-65-12-41l12-6 9 4ZM-7-35l-10 14 16-6 10 2ZM-10-18-22-6l11-3 12-6Z" fill="#accff9" />
      </g>
      <g id={id+"house"}>
        <path fill="#683944" d="M0 0v-32l23-21 24 21V0Z" />
        <path fill="#343260" d="M47 0v-32h32V0Z" />
        <path fill="#b06352" d="M0-32h47L23-55Z" />
        <path fill="#85424b" d="M22-54h35l28 24H47Z" />
        <path fill="#8d4b4a" d="M55-48v-14h9v22" />
        <path fill="none" stroke="#def5ff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" d="M54-62h11M-4-30l27-25h35l25 24H47L23-55" />
        <path fill="#34243c" d="M17 0v-18a6 6 0 0 1 12 0V0" />
        <path fill="#ffce68" d="M4-21h9v13H4zm29 0h9v13h-9zm20 0h8v13h-8zm13 0h8v13h-8z" />
        <circle cx="23" cy="-35" r="5" fill="#fff2a3" />
        <path d="M4-15h38m11 0h21" stroke="#754035" strokeWidth="1.6"/>
        <circle cx="23" cy="-22" r="39" fill={`url(#${id}light)`}/>
      </g>
    </defs>
    <circle cx="254" cy="35" r="47" fill={`url(#${id}light)`}/>
    <path d="M263 14a23 23 0 1 0 14 37 21 21 0 0 1-14-37" fill="#ffe6a3" />
    {[42,74,120,159,185,247,270,302,100,152,85,258,179,280].map((x,i) =>
      <path key={i} className="winter-star" transform={`translate(${x} ${10+(i*37)%85}) scale(${i%3===0?1:.55})`} fill="#ffe4a1" d="M0-5 1-1 5 0 1 1 0 5-1 1-5 0-1-1Z" />)}
    <path d="M0 167 88 87l24 18 35-33 56 50 51-43 66 42v69H0Z" fill="#355d9a"/>
    <path d="m119 26 33-33 38 34-31-15-6 10-5-16Z" transform="translate(-5 79)" fill="#8db1e1"/>
    <path d="M0 165Q110 108 196 132t124-24v82H0Z" fill="#638dcc"/>
    {[39,65,86,124,168,229,251,296,318].map((x,i) =>
      <use key={x} href={`#${id}pine`} transform={`translate(${x} ${147-i%3*5}) scale(${.55+(i%4)/5})`}/>)}
    <use href={`#${id}house`} transform="translate(80 143) scale(.72)" />
    <use href={`#${id}house`} transform="translate(226 139) scale(.85)" />
    <path d="M0 175Q60 120 174 145t146-4v49H0Z" fill={`url(#${id}ice)`}/>
    <use href={`#${id}house`} transform="translate(140 162) scale(1.17)" />
    <use href={`#${id}pine`} transform="translate(270 175) scale(1.68)" />
    <use href={`#${id}pine`} transform="translate(92 181) scale(1.24)" />
    <path d="M256 107q15 9 27-2m-34 24q21 11 42-2m-51 25q31 12 58-2" fill="none" stroke="#d8944f" strokeWidth="2"/>
    <g className="winter-lights" fill="#ffdd7a">
      {[[258,108],[269,111],[280,107],[250,129],[263,133],[276,133],[287,129],[243,153],[255,156],[270,157],[283,155],[296,151]].map(([x,y])=>
        <circle key={x} cx={x} cy={y} r="2.9" />)}
      <path d="m270 53 3 8 9 1-7 6 2 9-7-5-8 5 2-9-7-6 9-1Z" />
    </g>
    <path d="M0 190q74-27 157-16t163-14v30Z" fill="#d9f2ff"/>
  </svg>;
}
