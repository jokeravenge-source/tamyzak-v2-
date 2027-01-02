import { useId } from "react";

export type EarnPointsIconName = "login" | "flashcards" | "quiz" | "book" | "target" | "video" | "question" | "shield" | "flame" | "lightning";

const palettes: Record<EarnPointsIconName, readonly [string, string, string, string]> = {
  login: ["#b7edff", "#359fe5", "#155baf", "#f3fcff"],
  flashcards: ["#d9ccff", "#9272eb", "#5341a9", "#f7f2ff"],
  quiz: ["#b1dcff", "#4989e7", "#2151ae", "#eff8ff"],
  book: ["#ffc7ce", "#e67b91", "#a64466", "#fff2ea"],
  target: ["#ffcba6", "#f08b4c", "#b14a30", "#fff5e7"],
  video: ["#bceeff", "#58b9d6", "#237e9f", "#effeff"],
  question: ["#def2ff", "#7cb4ff", "#2b64be", "#ffffff"],
  shield: ["#ffe6a1", "#eda747", "#9b5829", "#fff7da"],
  flame: ["#ffe391", "#f48b42", "#b94732", "#fff1cf"],
  lightning: ["#fff3b8", "#ffce53", "#bb771e", "#ffffe8"],
};

/** Lightweight illustrated icons: solid faces, extruded edges, bevels and grounded shadows.
 * The reward title supplies meaning, so the art is decorative in every language.
 */
export default function EarnPointsIcon3D({ name, className = "" }: { name: EarnPointsIconName; className?: string }) {
  const id = useId();
  const [light, mid, dark, paper] = palettes[name];
  const face = `url(#${id}-face)`;
  const side = `url(#${id}-side)`;
  const sheet = `url(#${id}-paper)`;
  return (
    <svg aria-hidden="true" focusable="false" data-points-icon={name} className={`block shrink-0 overflow-visible ${className}`} viewBox="0 0 64 64" fill="none">
      <defs>
        <linearGradient id={`${id}-face`} x1="13" y1="9" x2="48" y2="52" gradientUnits="userSpaceOnUse"><stop stopColor={light}/><stop offset=".37" stopColor={mid}/><stop offset="1" stopColor={dark}/></linearGradient>
        <linearGradient id={`${id}-side`} x1="12" y1="12" x2="54" y2="58" gradientUnits="userSpaceOnUse"><stop stopColor={mid}/><stop offset="1" stopColor={dark}/></linearGradient>
        <linearGradient id={`${id}-paper`} x1="20" y1="9" x2="50" y2="50" gradientUnits="userSpaceOnUse"><stop stopColor="#fff"/><stop offset="1" stopColor={paper}/></linearGradient>
        <radialGradient id={`${id}-shadow`}><stop stopColor={dark} stopOpacity=".35"/><stop offset="1" stopColor={dark} stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="32" cy="55" rx="27" ry="7" fill={`url(#${id}-shadow)`}/>
      {name === "login" && <>
        <path d="M12 19 45 12l7 5v31l-7 6-33-9z" fill={side}/>
        <rect x="9" y="14" width="39" height="35" rx="7" fill={face} stroke={light} strokeWidth=".8" transform="rotate(-7 28 31)"/>
        <rect x="13" y="22" width="31" height="23" rx="4" fill={sheet} transform="rotate(-7 28 31)"/>
        <path d="m17 11 1 10m18-12 1 10" stroke={dark} strokeWidth="5" strokeLinecap="round"/>
        <path d="m16 10 1 9m18-11 1 9" stroke={paper} strokeWidth="2.5" strokeLinecap="round"/>
        <circle cx="39" cy="42" r="12" fill={side}/><circle cx="37" cy="39" r="11" fill={face} stroke={light}/>
        <path d="m31 39 4 4 8-9" stroke="white" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      </>}
      {name === "flashcards" && <>
        <rect x="17" y="10" width="34" height="42" rx="6" fill={side} transform="rotate(14 34 31)"/>
        <rect x="17" y="8" width="34" height="42" rx="6" fill={face} stroke={light} transform="rotate(14 34 31)"/>
        <rect x="11" y="13" width="33" height="41" rx="6" fill={side} transform="rotate(-12 28 33)"/>
        <rect x="9" y="10" width="33" height="41" rx="6" fill={sheet} stroke={light} transform="rotate(-12 25 31)"/>
        <path d="m25 18 2.4 6.1L34 25l-4.7 4.4 1 6.6-5.5-3.1L19 36l1.2-6.6L15.5 25l6.3-.9z" fill={face} stroke={dark} strokeWidth=".6"/>
        <path d="m17 42 17-4" stroke={mid} strokeWidth="2.5" strokeLinecap="round"/>
      </>}
      {name === "quiz" && <>
        <path d="m16 12 30 1 7 7v31l-6 5-33-6V18z" fill={side}/>
        <rect x="10" y="11" width="37" height="40" rx="6" fill={face} stroke={light}/>
        <rect x="14" y="16" width="29" height="31" rx="3" fill={sheet}/>
        <rect x="20" y="7" width="17" height="10" rx="4" fill={side}/><rect x="20" y="6" width="17" height="8" rx="4" fill={face} stroke={light}/>
        {[24,33,42].map(y=><g key={y}><path d={`M18 ${y}l2 2 4-5`} stroke={mid} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d={`M28 ${y}h10`} stroke={dark} strokeOpacity=".65" strokeWidth="2.2" strokeLinecap="round"/></g>)}
      </>}
      {name === "book" && <>
        <path d="M6 19q13-6 26 4 13-10 26-4v27q-14-3-26 8Q19 44 6 47Z" fill={side}/>
        <path d="M7 14q14-5 25 5 12-10 25-5v26q-15-4-25 8Q19 37 7 41Z" fill={sheet} stroke={mid} strokeWidth="1.2"/>
        <path d="M32 19v29" stroke={dark} strokeOpacity=".5" strokeWidth="1.8"/>
        <path d="M12 23q9-3 15 2m-15 4q9-3 15 2m-15 4q9-3 15 2m11-12q6-5 14-3m-14 9q6-5 14-3" stroke={mid} strokeWidth="1.7" strokeLinecap="round"/>
        <path d="M45 12v18l4-4 4 2V11" fill={face} stroke={mid}/>
      </>}
      {name === "target" && <>
        <ellipse cx="33" cy="34" rx="22" ry="23" fill={side} transform="rotate(-20 33 34)"/>
        <ellipse cx="28" cy="30" rx="21" ry="23" fill={face} stroke={light} transform="rotate(-20 28 30)"/>
        <ellipse cx="28" cy="30" rx="15" ry="17" fill={sheet} transform="rotate(-20 28 30)"/>
        <ellipse cx="28" cy="30" rx="10" ry="12" fill={face} transform="rotate(-20 28 30)"/>
        <ellipse cx="28" cy="30" rx="5" ry="6" fill={sheet}/>
        <path d="m29 29 20-18" stroke={dark} strokeWidth="4" strokeLinecap="round"/>
        <path d="m29 28 20-18" stroke="#fff2ce" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="m46 13-1-7 9-2-1 9-7 3z" fill={face} stroke={light} strokeWidth=".7"/>
      </>}
      {name === "video" && <>
        <path d="m10 14 36-4 9 7v29l-8 7-37-6z" fill={side}/>
        <rect x="7" y="10" width="44" height="36" rx="7" fill={face} stroke={light}/>
        <rect x="11" y="14" width="36" height="26" rx="4" fill={dark}/>
        <path d="M24 20q0-2 2-1l10 7q2.5 2 0 3l-10 6q-2 1-2-1Z" fill={sheet}/>
        <path d="M18 47h25" stroke={dark} strokeWidth="3" strokeLinecap="round"/>
        <path d="M19 45h22" stroke={light} strokeWidth="1.7" strokeLinecap="round"/>
        <rect x="34" y="34" width="18" height="21" rx="4" fill={side}/><rect x="32" y="32" width="18" height="21" rx="4" fill={sheet} stroke={light}/>
        <path d="M36 38h10m-10 4h10m-10 4h6" stroke={mid} strokeWidth="1.8" strokeLinecap="round"/>
      </>}
      {name === "question" && <>
        <path d="M14 12h32q10 0 10 11v18q0 10-12 10h-7l-10 6-2-6H14Q5 49 5 39V23q0-10 9-11Z" fill={side}/>
        <path d="M12 7h32q10 0 10 11v18q0 10-12 10h-7l-13 8-1-8H12Q3 46 3 35V18Q3 7 12 7Z" fill={face} stroke={light}/>
        <path d="M20 20c0-12 20-12 20 0 0 7-10 6-10 12" stroke={dark} strokeWidth="6.5" strokeLinecap="round"/>
        <path d="M20 18c0-11 18-11 18 0 0 7-9 6-9 12" stroke={paper} strokeWidth="5.5" strokeLinecap="round"/>
        <circle cx="29" cy="38" r="3.4" fill={paper}/>
      </>}
      {name === "shield" && <>
        <path d="m34 7 21 9-2 17q-2 13-20 23Q14 48 12 31L10 15Z" fill={side}/>
        <path d="m30 5 22 9-2 17q-2 13-20 22Q11 44 9 29L7 14Z" fill={face} stroke={light}/>
        <path d="m30 11 15 6-1 13q-2 9-14 17Q17 39 16 29l-1-12Z" fill={dark} stroke={light} strokeOpacity=".8"/>
        <path d="m21 28 6 6 13-15" stroke={paper} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
      </>}
      {name === "flame" && <>
        <path d="M34 5c3 13 18 23 18 37 0 10-9 15-20 13C12 54 8 43 12 32c3-9 11-14 11-23 5 4 8 9 8 15 4-6 5-13 3-19Z" fill={side}/>
        <path d="M30 3c2 13 18 23 18 36 0 11-7 16-17 16-17 0-25-11-21-23 4-12 13-15 13-24 5 5 7 10 7 16 4-8 3-14 0-21Z" fill={face} stroke={light} strokeWidth=".9"/>
        <path d="M30 31c-2 7-8 11-7 17 1 4 3 6 9 6 7-1 10-5 8-11-1-4-5-8-6-12l-2 7Z" fill={sheet}/>
      </>}
      {name === "lightning" && <>
        <path d="m35 5 10 6-7 17h15l1 6-25 25-7-4 7-22H12L9 25Z" fill={side}/>
        <path d="M35 5 10 30h18l-7 25 29-30H33l11-20Z" fill={face} stroke={light} strokeWidth="1.1" strokeLinejoin="round"/>
        <path d="m35 8-19 19h13" stroke={paper} strokeWidth="2" strokeLinecap="round" opacity=".85"/>
      </>}
    </svg>
  );
}
