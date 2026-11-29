import type { LoungeTheme } from "./StudyLounge";

const heights = [42, 65, 48, 80, 56, 72, 47, 87, 62, 39];

function Bookshelf({ x, y, width = 104 }: { x: number; y: number; width?: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <rect width={width} height="144" rx="5" fill="#684735" />
    <rect x="6" y="6" width={width-12} height="132" rx="2" fill="#3e302c"/>
    {[0,1,2].map(row => <g key={row} transform={`translate(7 ${row*43+6})`}>
      {Array.from({length:8},(_,i) => <rect key={i} x={i*(width-14)/8} y={6+(i*7+row*3)%11} width={(width-14)/8-2} height={31-(i*7+row*3)%11} rx="1" fill={["#ba7862","#d1ad73","#789a83","#8f86ac","#7192aa"][(i+row)%5]}/>)}
      <rect y="37" width={width-14} height="5" rx="1" fill="#b48c65"/>
    </g>)}
  </g>;
}

function Tree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <rect x="-4" y="-14" width="8" height="28" rx="2" fill="#776147"/>
    <path d="M0 -108L-27 -61H-14L-36 -26H36L14 -61H27Z" fill="#41674f"/>
    <path d="M0 -108L0 -26H36L14 -61H27Z" fill="#355740"/>
    <path d="M0 -84L-19 -50H19Z" fill="#719873"/>
  </g>;
}

function Pendant({ x, y = 0 }: { x: number; y?: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M0 0V26" stroke="#62534e" strokeWidth="2"/>
    <path d="M-9 26H9L20 43H-20Z" fill="#9b7656"/>
    <ellipse cy="43" rx="18" ry="3" fill="#ffe0a0"/>
    <path d="M-18 46L-42 104H42L18 46Z" fill="#ffdf8d" opacity=".12"/>
  </g>;
}

export function RoomScene({ theme, preview = false }: { theme: LoungeTheme; preview?: boolean }) {
  return <svg className={preview ? "tmz-room-art tmz-room-art--preview" : "tmz-room-art"} data-room-scene={theme} viewBox="0 0 480 180" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    {theme === "sunset" && <>
      <rect width="480" height="180" fill="#c8b5c4"/>
      <rect x="18" y="12" width="444" height="139" rx="12" fill="#705b79"/>
      <rect x="25" y="19" width="430" height="125" rx="6" fill="#ad8bb8"/>
      <rect x="25" y="78" width="430" height="66" fill="#e5a29e"/>
      <circle cx="337" cy="77" r="32" fill="#ffdcac"/>
      {heights.map((h,i)=><g key={i}><rect x={28+i*43} y={144-h} width="39" height={h} rx="2" fill="#6d6088"/>{[0,1,2].map(j=><rect key={j} x={35+i*43+j*10} y={151-h} width="4" height="7" fill="#ffcda1" opacity=".65"/>)}</g>)}
      {[132,240,348].map(x=><path key={x} d={`M${x} 19V144`} stroke="#705b79" strokeWidth="6"/>)}
      <path d="M25 94H455" stroke="#705b79" strokeWidth="5"/>
      <rect y="151" width="480" height="29" fill="#917487"/>
      <path d="M0 168H480" stroke="#ba9caa" strokeWidth="2"/>
    </>}
    {theme === "midnight" && <>
      <rect width="480" height="180" fill="#141c38"/>
      <circle cx="240" cy="77" r="69" fill="#596c9e"/>
      <circle cx="240" cy="77" r="63" fill="#121b41"/>
      <circle cx="263" cy="55" r="25" fill="#ffefd0"/><circle cx="275" cy="46" r="24" fill="#121b41"/>
      {Array.from({length:22},(_,i)=><circle key={i} cx={185+(i*37)%108} cy={20+(i*23)%108} r={i%4===0?1.4:.7} fill="#d9e5ff"/>)}
      <path d="M181 99Q240 71 299 99V115Q240 137 181 115Z" fill="#536a9c" opacity=".6"/>
      {[34,374].map(x=><g key={x} transform={`translate(${x} 27)`}><rect width="72" height="108" rx="30" fill="#263655" stroke="#53698f" strokeWidth="3"/><rect x="13" y="18" width="46" height="57" rx="6" fill="#111e37"/><path d="M20 58L31 45 40 52 53 29" stroke="#9fdcff" strokeWidth="2" fill="none"/><circle cx="36" cy="90" r="4" fill="#a7d5fc"/></g>)}
      <path d="M0 155H480M0 171H480" stroke="#40557c" strokeWidth="2"/>
      <path d="M240 154L200 180M240 154L280 180" stroke="#86baff" opacity=".4"/>
    </>}
    {theme === "rain" && <>
      <rect width="480" height="180" fill="#647e84"/>
      <path d="M0 0H480V31L440 53H40L0 31Z" fill="#384e58"/>
      <rect x="24" y="40" width="196" height="116" rx="5" fill="#354b56"/>
      <rect x="30" y="46" width="184" height="104" fill="#93a9ad"/>
      <path d="M30 127L66 89 102 120 142 73 181 116 214 90V150H30Z" fill="#657e87"/>
      <g className="tmz-scene-rain">{Array.from({length:30},(_,i)=><path key={i} d={`M${33+(i*19)%178} ${48+(i*23)%85}l-5 12`} stroke="#deeff7" strokeWidth="1.4" opacity=".65"/>)}</g>
      <path d="M122 46V150M30 99H214" stroke="#354b56" strokeWidth="5"/>
      <rect x="266" y="56" width="174" height="100" rx="4" fill="#50646b"/>
      <rect x="275" y="65" width="156" height="25" rx="3" fill="#303d42"/>
      <path d="M287 77H358M371 77H419" stroke="#f0ddba" strokeWidth="3" strokeLinecap="round" opacity=".8"/>
      {[0,1,2].map(i=><g key={i} transform={`translate(${294+i*43} 105)`}><rect width="23" height="26" rx="4" fill="#d9c3aa"/><path d="M23 6h5v10h-5" stroke="#d9c3aa" strokeWidth="3" fill="none"/></g>)}
      <rect x="253" y="139" width="202" height="12" rx="4" fill="#c0a58b"/>
      <Pendant x={265}/><Pendant x={398}/>
      <rect y="157" width="480" height="23" fill="#465c66"/>
    </>}
    {theme === "forest" && <>
      <rect width="480" height="180" fill="#d4e7cd"/>
      <path d="M0 120Q105 42 214 98T480 80V180H0Z" fill="#a8c6a2"/>
      {[35,92,154,215,278,340,405,462].map((x,i)=><Tree key={x} x={x} y={135+(i%3)*7} size={.8+(i%3)*.15}/>)}
      <path d="M0 0H480L454 18H26Z" fill="#8b6745"/>
      <path d="M22 8V177M458 8V177" stroke="#8b6745" strokeWidth="15"/>
      <path d="M0 156H480V180H0Z" fill="#bba77e"/>
      <path d="M0 167H480M90 156L68 180M240 156V180M390 156L411 180" stroke="#887656" strokeWidth="2"/>
      <path d="M22 30L64 8M458 30L416 8" stroke="#a4865e" strokeWidth="8"/>
      <circle cx="240" cy="39" r="15" fill="#f7e5a0" opacity=".85"/>
    </>}
    {theme === "library" && <>
      <rect width="480" height="180" fill="#d9c2a0"/>
      <Bookshelf x={9} y={8} width={130}/><Bookshelf x={341} y={8} width={130}/>
      <path d="M149 155V62Q149 7 240 7Q331 7 331 62V155" fill="#79543e"/>
      <path d="M157 155V65Q157 17 240 17Q323 17 323 65V155" fill="#b49573"/>
      <path d="M175 145V77Q175 37 240 37Q305 37 305 77V145Z" fill="#ede0c5"/>
      <path d="M240 38V145M175 89H305" stroke="#8b6b50" strokeWidth="5"/>
      <circle cx="240" cy="103" r="21" fill="#f8efdc" stroke="#89664a" strokeWidth="4"/>
      <path d="M240 89V103L249 108" stroke="#79543e" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
      <Pendant x={240}/>
      <rect y="154" width="480" height="26" fill="#a17c5d"/>
      <path d="M100 180L145 154H335L380 180Z" fill="#925c58"/>
      <path d="M120 180L153 158H327L360 180" fill="none" stroke="#d4ad82" strokeWidth="2"/>
    </>}
    {theme === "ocean" && <>
      <rect width="480" height="180" fill="#bde5ed"/>
      <circle cx="365" cy="36" r="25" fill="#fff1bb"/>
      <path d="M0 75H480V151H0Z" fill="#67b6d3"/>
      <path d="M0 108Q65 94 120 108T240 108T360 108T480 108V151H0Z" fill="#439dbf"/>
      <g className="tmz-scene-waves" stroke="#dbf8fb" strokeWidth="2" fill="none">{[89,112,135].map(y=><path key={y} d={`M-30 ${y}q30 -8 60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0`}/>)}</g>
      <path d="M0 152H480V180H0Z" fill="#d9c5a3"/>
      <path d="M0 164H480M90 152L76 180M240 152V180M390 152L404 180" stroke="#b39c7d" strokeWidth="2"/>
      <path d="M0 146H480M0 117H480" stroke="#f5eee0" strokeWidth="5"/>
      {[22,110,197,283,370,458].map(x=><path key={x} d={`M${x} 116V152`} stroke="#f5eee0" strokeWidth="4"/>)}
      {[70,240,410].map(x=><g key={x}><path d={`M${x} 15V76`} stroke="#9c8873" strokeWidth="4"/><path d={`M${x-62} 32Q${x} -25 ${x+62} 32Z`} fill="#f8f0df" stroke="#9db8bc" strokeWidth="2"/><path d={`M${x-30} 32Q${x} -17 ${x+30} 32Z`} fill="#7caebc"/></g>)}
    </>}
  </svg>;
}
