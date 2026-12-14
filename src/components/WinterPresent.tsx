import { useId } from "react";

/** Keep the bow and lid on one moving layer during the reveal. */
export default function WinterPresent() {
  const id = useId().replace(/:/g, "");
  const ribbon = `url(#${id}ribbon)`;
  const velvet = `url(#${id}velvet)`;
  return <svg aria-hidden="true" viewBox="0 0 120 110" className="winter-gift">
    <defs>
      <linearGradient id={id+"ribbon"} x1=".05" x2=".95" y2=".22">
        <stop stopColor="#b96b20"/><stop offset=".15" stopColor="#ffdf84"/>
        <stop offset=".37" stopColor="#ffffd6"/><stop offset=".67" stopColor="#f6bb49"/>
        <stop offset=".9" stopColor="#a95d1e"/><stop offset="1" stopColor="#ffda70"/>
      </linearGradient>
      <linearGradient id={id+"velvet"} x2=".35" y2="1">
        <stop stopColor="#ff7768"/><stop offset=".25" stopColor="#e82b47"/>
        <stop offset=".85" stopColor="#9b082c"/><stop offset="1" stopColor="#680e29"/>
      </linearGradient>
    </defs>
    <path d="M14 44H106V91Q106 95 101 96L61 104Q59 105 56 104L18 96Q14 95 14 91Z" fill={velvet}/>
    <path d="M60 52L106 44V92Q106 95 101 96L60 104Z" fill="#470a20" opacity=".48"/>
    <path d="M29 53L45 55V102L29 98ZM75 55L91 53V98L75 102Z" fill={ribbon}/>
    <path d="M14 46L60 54L106 46V57L60 66L14 57Z" fill="#3c0017" opacity=".45"/>
    <g className="winter-lid">
      <path d="M9 36L60 25L111 36V53L60 62L9 53Z" fill={velvet} stroke="#ff9882" strokeWidth=".7"/>
      <path d="M60 45L111 36V53L60 62Z" fill="#730522" opacity=".5"/>
      <path d="M9 36L60 25L111 36L60 46Z" fill="#fc4860"/>
      <path d="M27 39L75 28L91 32L44 42V59L27 56ZM93 39L45 28L29 32L76 42V59L93 56Z" fill={ribbon}/>
      {[1,-1].map(side => <g key={side} transform={`translate(60 33) scale(${side} 1)`}>
        <path d="M0 0Q15-37 33-24Q46-5 0 4Z" fill={ribbon}/>
        <path d="M6-2Q20-22 31-19Q35-7 6-2" fill="#93431c"/>
        <path d="M5-2Q20-13 30-13Q26-6 5-2" fill={ribbon}/>
        <path d="M0 0Q21-6 38 5L30 6L31 13Q18 4 0 3" fill={ribbon}/>
      </g>)}
      <rect x="52" y="24" width="16" height="15" rx="5" fill={ribbon}/>
    </g>
  </svg>;
}
