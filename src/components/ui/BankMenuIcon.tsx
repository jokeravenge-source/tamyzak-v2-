import { useId } from "react";

type BankIconName = "malazam" | "summaries";

/** Original dimensional resource artwork, matching the study-rewards icon style. */
export default function BankMenuIcon({ name }: { name: BankIconName }) {
  const id = useId();
  const book = name === "malazam";
  const [light, mid, dark, pale] = book
    ? ["#ffdb9e", "#e8a45f", "#a34e36", "#fff5df"]
    : ["#c0eaff", "#71adff", "#325cae", "#edf7ff"];
  const face = `url(#${id}-face)`;
  const side = `url(#${id}-side)`;
  const paper = `url(#${id}-paper)`;
  return (
    <svg aria-hidden="true" focusable="false" data-bank-art={name} viewBox="0 0 80 80" className="block size-[4.25rem] shrink-0 overflow-visible sm:size-[4.75rem]" fill="none">
      <defs>
        <linearGradient id={`${id}-face`} x1="15" y1="12" x2="66" y2="64" gradientUnits="userSpaceOnUse"><stop stopColor={light}/><stop offset=".35" stopColor={mid}/><stop offset="1" stopColor={dark}/></linearGradient>
        <linearGradient id={`${id}-side`} x1="18" y1="13" x2="65" y2="70" gradientUnits="userSpaceOnUse"><stop stopColor={mid}/><stop offset="1" stopColor={dark}/></linearGradient>
        <linearGradient id={`${id}-paper`} x1="22" y1="12" x2="63" y2="65" gradientUnits="userSpaceOnUse"><stop stopColor="#fff"/><stop offset="1" stopColor={pale}/></linearGradient>
        <radialGradient id={`${id}-shadow`}><stop stopColor="#10254a" stopOpacity=".52"/><stop offset="1" stopColor="#10254a" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="40" cy="69" rx="35" ry="9" fill={`url(#${id}-shadow)`}/>
      {book ? <>
        <path d="M16 19 55 10l10 6v43l-10 8-41-10z" fill={side} stroke={dark} strokeWidth=".8"/>
        <path d="M21 18 56 12l7 5-1 41-7 6-33-7q-7-2-7-9V26q0-6 6-8Z" fill={paper}/>
        <path d="m21 56 34 7 7-6M21 51l35 7 6-5" stroke={mid} strokeWidth="1.2" opacity=".7"/>
        <path d="M13 17 48 9q7-2 10 5v41l-38 8q-9 1-9-8V27q0-8 2-10Z" fill={face} stroke={light} strokeWidth="1.1"/>
        <path d="M20 19q-4 2-4 8v27q0 3 3 4" stroke={light} strokeWidth="3" strokeLinecap="round"/>
        <path d="m23 29 24-5m-24 12 19-4m-19 11 14-3" stroke={pale} strokeWidth="3" strokeLinecap="round"/>
        <path d="m42 11 10-2v20l-5-3-5 6z" fill={paper} stroke={light} strokeWidth=".8"/>
      </> : <>
        <rect x="20" y="11" width="43" height="53" rx="6" fill={side} transform="rotate(11 42 38)"/>
        <rect x="18" y="9" width="43" height="53" rx="6" fill={face} stroke={light} transform="rotate(11 40 36)"/>
        <path d="M11 21 40 12l12 8 8 39-34 9q-6 1-8-6Z" fill={side}/>
        <path d="M10 19 39 11l12 8 8 36q1 6-5 8l-34 6q-5 0-6-5L6 27q-1-6 4-8Z" fill={paper} stroke={light} strokeWidth="1"/>
        <path d="m39 11 2 11q1 4 5 3l8-2" fill={face} stroke={mid} strokeWidth="1"/>
        <path d="m17 34 26-6" stroke={mid} strokeWidth="7" strokeLinecap="round" opacity=".52"/>
        <path d="m17 34 26-6m-23 15 29-6m-27 14 21-5m-19 13 25-5" stroke={dark} strokeWidth="2.5" strokeLinecap="round"/>
        <circle cx="58" cy="52" r="14" fill={side}/>
        <circle cx="56" cy="49" r="13" fill={face} stroke={light}/>
        <path d="m49 49 4 4 9-10" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      </>}
    </svg>
  );
}
