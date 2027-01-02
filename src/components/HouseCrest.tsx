import { useId } from "react";
import { houses, type House } from "@/lib/houseColors";

// The mascots share a 64-unit drawing area so the same artwork can be
// used on the selector, the score table and the small scarf clasp.
function Lion() {
  return <>
    <path d="M32 1 44 6 42 3Q55 8 58 21L61 18 59 37 55 33 53 48 48 44 42 56 40 51 32 63 24 51 22 56 16 44 11 48 9 33 5 37 3 18 6 21Q9 8 22 3L20 6Z"/>
    <path fill="#6c1621" d="M19 17Q6 8 11 23L16 26 13 35 21 32 19 40 25 38 32 53 39 38 45 40 43 32 51 35 48 26 53 23Q58 8 45 17L39 13 32 16 25 13Z"/>
    <path d="M32 10 45 19 42 24 43 31 36 36 40 29 33 26 36 35 40 38Q38 44 32 40 26 44 24 38L28 35 31 26 24 29 28 36 21 31 22 24 19 19Z"/>
    <path fill="#541326" d="M19 20 30 24 29 28 22 26ZM45 20 34 24 35 28 42 26ZM27 34H37L32 39Z"/>
    <path fill="#fff7ca" d="M23 23 28 25 26 26ZM41 23 36 25 38 26ZM28 43H36L32 47Z"/>
  </>;
}

function Eagle() {
  return <>
    <path d="M3 44Q10 38 13 25L5 28Q12 14 25 11L17 9Q32 1 44 10L51 18Q65 21 60 37L53 30 44 31 35 41 39 52 31 48 24 58 22 50 12 53 17 39Z"/>
    <path fill="#19305b" d="M23 17Q35 18 50 21L41 24 37 29 34 25ZM13 44 24 30 19 42 25 40 24 48 32 34 28 39 29 31ZM41 25Q55 20 58 29L53 27 37 32 31 40 33 32Z"/>
    <circle cx="37" cy="22.6" r="2.3" fill="#fff5cf"/>
    <circle cx="38" cy="22.5" r="1.1" fill="#141829"/>
    <path d="M36 37 42 32 51 32Z" fill="#ffe3af"/>
  </>;
}

function Serpent() {
  return <>
    <path d="M8 51Q13 58 27 56C44 54 45 50 30 47C10 44 6 34 15 25C22 18 41 22 41 16Q40 12 32 15L27 20 9 19 5 14 20 5 30 6C54-3 64 23 39 28C31 30 21 29 22 34C23 38 50 36 51 48C53 64 15 67 8 51Z"/>
    <path fill="#054c3b" d="M15 11 25 10 21 14ZM6 15 24 16 11 17ZM32 9Q52 4 49 17 45 9 32 9M17 35Q20 41 37 42 25 42 17 35"/>
    <path fill="none" stroke="#ffcb78" strokeWidth="2" strokeLinecap="round" d="M12 18 7 23 2 23M7 23 6 28"/>
    <path fill="none" stroke="#48656b" strokeWidth="1.5" d="m33 23 3 4m2-5 3 4m-8 14-2 5m7-4-2 5"/>
  </>;
}

function Badger() {
  return <>
    <path d="M13 23C-4 16 9-3 20 11Q32 5 44 11C55-3 68 16 51 23L60 38 53 37 55 42 45 41 40 53Q32 63 24 53L19 41 9 42 11 37 4 38Z"/>
    <path fill="#fff4d5" d="M32 10Q27 16 27 28L24 44 27 54H37L40 44 37 28Q37 16 32 10ZM16 18Q8 14 13 10L19 14ZM48 18Q56 14 51 10L45 14ZM18 19 9 35 15 33 14 38 22 37 24 43 23 34 16 29ZM46 19 55 35 49 33 50 38 42 37 40 43 41 34 48 29Z"/>
    <path d="M24 45Q32 41 40 45L37 51 32 53 27 51Z"/>
    <path fill="#ffdb77" d="M17 25 24 27 23 30 19 29ZM47 25 40 27 41 30 45 29Z"/>
  </>;
}

const mascots = { 1: Lion, 2: Eagle, 3: Serpent, 4: Badger };
const shield = "M40 3Q54 12 76 12L73 46Q71 69 40 86Q9 69 7 46L4 12Q26 12 40 3Z";

export default function HouseCrest({ house, className }: { house: House; className?: string }) {
  const id = useId().replaceAll(":", "");
  const { fabric, trim, glow, ink } = houses[house];
  const Mascot = mascots[house];
  return <svg className={className} viewBox="0 0 80 90" aria-hidden="true" data-crest={house}>
    <defs>
      <linearGradient id={id + "field"} x2=".28" y2="1">
        <stop stopColor={glow}/><stop offset=".55" stopColor={fabric}/>
        <stop offset="1" stopColor={house === 4 ? "#b4720e" : "#100f25"}/>
      </linearGradient>
      <linearGradient id={id + "metal"} x2=".45" y2="1">
        <stop stopColor="#fff6d6"/><stop offset=".45" stopColor={ink}/>
        <stop offset=".8" stopColor={trim}/><stop offset="1" stopColor={ink}/>
      </linearGradient>
    </defs>
    <path d={shield} fill={house === 4 ? "#27212a" : "url(#" + id + "metal)"} stroke="#241326" strokeWidth="3"/>
    <path d={shield} transform="translate(4 4.6) scale(.9)" fill={"url(#" + id + "field)"} stroke="#291b2d" strokeWidth="1.6"/>
    <path d={shield} transform="translate(7.7 8.6) scale(.808)" stroke={trim} fill="none" strokeWidth="1.25"/>
    <path d="M11 18Q30 16 40 10L69 18Q45 18 14 51Z" fill="#ffffff20"/>
    <path d="M40 2l5 6-5 7-5-7zM40 68l2 4-2 4-2-4z" fill={ink} stroke="#3a2417"/>
    <g transform="translate(15 16) scale(.78)" fill={house === 4 ? trim : "url(#" + id + "metal)"}>
      <Mascot/>
    </g>
  </svg>;
}
