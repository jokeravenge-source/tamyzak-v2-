import { useId } from "react";

/** Dimensional gift box artwork; decorative and reusable in the daily question. */
export default function DailyGiftArtwork({ className = "" }: { className?: string }) {
  const id = useId();
  const gold = `url(#${id}-gold)`;
  const ribbon = `url(#${id}-ribbon)`;
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 96 96" className={`block shrink-0 overflow-visible ${className}`} fill="none" data-daily-gift-art>
      <defs>
        <linearGradient id={`${id}-gold`} x1="15" y1="20" x2="68" y2="81" gradientUnits="userSpaceOnUse"><stop stopColor="#fff1b3"/><stop offset=".4" stopColor="#ffc261"/><stop offset="1" stopColor="#ca7429"/></linearGradient>
        <linearGradient id={`${id}-ribbon`} x1="28" y1="4" x2="63" y2="76" gradientUnits="userSpaceOnUse"><stop stopColor="#d8f2ff"/><stop offset=".34" stopColor="#76bcff"/><stop offset="1" stopColor="#315bb7"/></linearGradient>
        <radialGradient id={`${id}-shadow`}><stop stopColor="#392b1d" stopOpacity=".48"/><stop offset="1" stopColor="#392b1d" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="48" cy="83" rx="43" ry="9" fill={`url(#${id}-shadow)`}/>
      <path d="M12 36 46 45l36-13v40L48 84 12 70Z" fill={gold} stroke="#ffe6a1" strokeWidth=".7"/>
      <path d="m46 45 36-13v40L48 84Z" fill="#bd762d" stroke="#d68e3a" strokeWidth=".8"/>
      <path d="M12 36 46 45l36-13-35-10Z" fill="#ffdf95" stroke="#fff2bd" strokeWidth="1.3"/>
      <path d="m30 41 11 3v37l-11-4Z" fill={ribbon}/>
      <path d="m56 42 10-4v40l-10 3Z" fill="#477fd7"/>
      <path d="m10 29 36 11 39-13v13L46 53 10 42Z" fill={gold} stroke="#ffedba" strokeWidth=".9"/>
      <path d="m46 40 39-13v13L46 53Z" fill="#db8b37" stroke="#f3b55e" strokeWidth=".7"/>
      <path d="m10 29 37-13 38 11-39 13Z" fill="#fff1b9" stroke="#fff6ce" strokeWidth="1.2"/>
      <path d="m30 22 11-4 34 12-11 4Z" fill={ribbon}/>
      <path d="m57 19 12 4-37 13-12-4Z" fill={ribbon}/>
      <path d="m30 35 11 3v14l-11-4Zm27 2 10-4v13l-10 4Z" fill={ribbon}/>
      <path d="M46 26C28 30 14 15 22 8q11-10 26 12C59 0 78 5 72 17q-5 11-26 9Z" fill={ribbon} stroke="#dbf3ff" strokeWidth="1.2"/>
      <path d="M44 22C32 13 25 10 24 15q-1 5 20 7Zm5 0C57 13 66 9 68 13q2 6-19 9Z" fill="#2f60a8"/>
      <path d="M41 22q5-4 11 0l-2 7q-5 3-10-1Z" fill={ribbon} stroke="#dff5ff"/>
      <path d="m8 8 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM87 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#fff0ab"/>
    </svg>
  );
}

