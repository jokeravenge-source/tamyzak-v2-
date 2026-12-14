import { useId } from "react";

/** A personal desk decoration, with cocoa marshmallows or a latte-art heart. */
export default function WinterCup({ cocoa }: { cocoa: boolean }) {
  const id = useId().replace(/:/g, "");
  return <svg className="winter-cup" viewBox="0 0 124 120" aria-hidden="true">
    <defs>
      <linearGradient id={id} x2="1" y2=".3">
        <stop stopColor={cocoa ? "#a6243f" : "#126458"}/>
        <stop offset=".42" stopColor={cocoa ? "#ff6655" : "#37b998"}/>
        <stop offset="1" stopColor={cocoa ? "#99213e" : "#11475a"}/>
      </linearGradient>
    </defs>
    <g strokeWidth="3" stroke="#fae3b3" strokeLinecap="round" fill="none">
      {[37,54,71].map((x,i) => <path key={x} className="winter-steam" style={{ animationDelay: i * .34 + "s" }} d={`M${x} 32q6-7 0-13t0-13`} />)}
    </g>
    <ellipse cx="58" cy="103" rx="54" ry="11" fill="#05102d" opacity=".3"/>
    <ellipse cx="58" cy="100" rx="52" ry="9" fill="#f4c267"/>
    <ellipse cx="58" cy="97" rx="52" ry="9" fill="#fff3d2"/>
    <path d="M88 55C126 36 122 88 88 83" stroke={`url(#${id})`} strokeWidth="10" fill="none" />
    <path d="M13 45Q15 80 26 93C38 105 75 105 84 93Q97 78 97 45Z" fill={`url(#${id})`} />
    <ellipse cx="55" cy="45" rx="42" ry="12" fill="#ffe5a9"/>
    <ellipse cx="55" cy="46" rx="38" ry="9" fill={cocoa ? "#61352a" : "#b97645"}/>
    {cocoa ? <g fill="#fff9e9" stroke="#efd4b6">
      <rect x="32" y="36" width="15" height="12" rx="4" transform="rotate(15 39 42)" />
      <rect x="50" y="39" width="15" height="12" rx="4" transform="rotate(-9 57 45)" />
      <rect x="65" y="34" width="15" height="12" rx="4" transform="rotate(17 72 40)" />
    </g> : <path fill="#fff4d8" d="M55 52C22 44 48 35 55 43C65 35 88 44 55 52Z"/>}
    <g transform="translate(55 78)" stroke="#fff2d0" strokeLinecap="round" strokeWidth="2.5" fill="none">
      {[0,60,120,180,240,300].map(angle=><path key={angle} transform={`rotate(${angle})`} d="M0 0V-13M-4-10l4 4 4-4" />)}
    </g>
  </svg>;
}
