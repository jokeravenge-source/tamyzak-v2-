import {useState, type CSSProperties} from "react"
import {Trophy,Sparkles,Check} from "lucide-react"
import Crest from "../HouseCrest"
import {houses, houseIds as ids, type House} from "@/lib/houseColors"
import {useProfileCharacter} from "@/hooks/useProfileCharacter"
import type {Member} from "@/lib/houseCup"
import {getHouseStageFit} from "@/lib/characterAccessoryFit"
import Avatar from "../CharacterAvatar"
import HouseScarf from "../HouseScarf"
const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
const rnd=(i:number)=>Math.abs(Math.sin(i*256.73+7)*913.77)%1
const css=(s:Record<string,string|number>)=>s as CSSProperties
function Palace(){
return <svg className="palace" viewBox="0 0 432 460" preserveAspectRatio="none" aria-hidden="true">
<defs>
<linearGradient id="tmzcup-gold" x1=".1" y1="0" x2=".9" y2="1">{['#fdf7bb','#bc752e','#ffdf87','#fffad3','#be742f','#ffe699'].map((c,i)=><stop key={i} offset={i/5} stopColor={c}/>)}</linearGradient>
<linearGradient id="tmzcup-stone"><stop stopColor="#06091b"/><stop offset=".45" stopColor="#18224a"/><stop offset="1" stopColor="#385f9a"/></linearGradient>
<linearGradient id="tmzcup-edge" x2="0" y2="1"><stop stopColor="#264379"/><stop offset="1" stopColor="#05071a"/></linearGradient>
<radialGradient id="tmzcup-fire"><stop stopColor="#fffde2"/><stop offset=".16" stopColor="#ffc34c" stopOpacity=".88"/><stop offset=".49" stopColor="#ff762e" stopOpacity=".26"/><stop offset="1" stopColor="#ff7700" stopOpacity="0"/></radialGradient>
<radialGradient id="tmzcup-base"><stop stopColor="var(--glow)"/><stop offset=".72" stopColor="#132147"/><stop offset="1" stopColor="#345aa3"/></radialGradient>
<path id="tmzcup-star" d="M0-8Q.9-1 6 0Q1 1 0 8Q-1 1-6 0Q-1-1 0-8" fill="currentColor"/>
<g id="tmzcup-tower"><path d="M-15 0V-98H-20L-3-152 0-177 3-152 20-98H15V0Z" fill="currentColor"/><path d="M0-150L20-98H0Z" fill="#809ffc27"/><path d="M-20-98H20M-15-65H15" stroke="#8499ce55" strokeWidth="2"/>
{seq(8).map(i=><rect key={i} x={-10+6*(i%4)} y={-89+35*Math.floor(i/4)} width="2.5" height="10" rx="1.25" fill={i%3?'#ffdc8a':'#627bbc'}/>)}</g>
<g id="tmzcup-lamp"><path d="M0-170V-16" stroke="#d49d50" strokeWidth="1.2"/><circle cy="-18" r="3" fill="none" stroke="#ffdc80"/><path d="M0-15L9-7 7 9 0 21-7 9-9-7Z" fill="#241328" stroke="url(#tmzcup-gold)" strokeWidth="2"/><path d="M-6-6h12L4 8H-4Z" fill="#fff4b3"/><circle r="46" fill="url(#tmzcup-fire)"/><use href="#tmzcup-star" y="24" color="#ffdf86" transform="scale(.65)"/></g>
<g id="tmzcup-side">
 <path d="M0 362V155Q13 57 216 0Q49 62 42 175V362Z" fill="url(#tmzcup-stone)"/>
 {[0,7,30].map(d=><path key={d} d={'M'+(42-d)+' 338V175Q'+(49-d)+' 62 216 0'} stroke={d===7?'#5e6b91':'url(#tmzcup-gold)'} strokeWidth={d===7?4:1.5} fill="none"/>)}
 <rect x="0" y="175" width="41" height="181" fill="url(#tmzcup-stone)"/>
 {[172,179,188,307,318,328].map((y,i)=><path key={y} d={'M0 '+y+'H'+(i%2?52:46)} stroke="url(#tmzcup-gold)" strokeWidth={i%2?4:1.5}/>)}
 <path d="M0 329H46V340H52V356H58V367H0Z" fill="url(#tmzcup-stone)"/><path d="M0 340H52M0 356H58" stroke="url(#tmzcup-gold)" strokeWidth="2"/><path d="M19 194L32 220 19 299 6 220Z" fill="#0d1734" stroke="#b3965e"/><use href="#tmzcup-star" x="19" y="227" color="#cf9c56"/>
 <use href="#tmzcup-lamp" transform="translate(71 157) scale(.87)"/><use href="#tmzcup-lamp" transform="translate(101 98) scale(.54)"/>
 <use href="#tmzcup-lamp" transform="translate(19 273) scale(1.34)"/>
</g>
</defs>
{seq(110).map(i=><circle key={i} cx={rnd(i)*432} cy={rnd(i+130)*342} r={rnd(i+360)*1.3} fill="#fffbd2" opacity={.35+.65*rnd(i+1)}/>)}
{seq(22).map(i=><use key={i} href="#tmzcup-star" transform={'translate('+rnd(i+70)*432+' '+rnd(i+102)*330+') scale('+(.29+.6*rnd(i))+')'} color={i%3?'#fff3bb':'#82f6ff'}/>)}
<path d="M0 257L48 195L105 285L302 275L365 212L384 239L432 180V390H0Z" fill="#284d97"/>
{[0,1].map(i=><g key={i} transform={i?'translate(432 0) scale(-1 1)':''}>
{[.78,.44,.38,.58,.36,.69,.51].map((s,j)=><use href="#tmzcup-tower" key={j} transform={'translate('+(52+j*18)+' '+(336+12*rnd(j+i))+') scale('+s+')'} color={j%2?'#162d65':'#0c1d49'}/>)}
<path d="M0 298L92 333L150 318L222 340V460H0Z" fill="#0b1430"/>
{seq(33).map(k=><path key={k} d="M0 0l-11 29h6l-10 16h7l-12 20h40L8 45h7L5 29h6Z" transform={'translate('+k*7+' '+(301+rnd(k+7)*32)+') scale('+(.43+.5*rnd(k))+')'} fill="#09132c"/>)}
<use href="#tmzcup-side"/></g>)}
<g transform="translate(216 213)" fill="none"><g className="wheel">
<circle r="133" stroke="#ffe9a6" opacity=".67"/>
<circle r="128" stroke="#ffe9a6" strokeDasharray="1 6.45" strokeWidth="5"/>
<circle r="119" stroke="#fff4c2" opacity=".5"/>
{seq(12).map(i=><g key={i} transform={'rotate('+i*30+')'}><path d="M-8-126L0-140L8-126L0-114Z" fill="#1a2850" stroke="url(#tmzcup-gold)" strokeWidth="1.7"/><use href="#tmzcup-star" y="-126" color="#ffe29b"/></g>)}
</g>
</g>
<path d="M61 359v11a155 32 0 0 0 310 0v-11Z" fill="url(#tmzcup-edge)" stroke="#d89b41" strokeWidth="2"/>
<ellipse cx="216" cy="359" rx="155" ry="32" fill="url(#tmzcup-base)" stroke="url(#tmzcup-gold)" strokeWidth="3"/>
{[142,126,101].map((r,i)=><ellipse key={r} cx="216" cy="359" rx={r} ry={r*.2} stroke={i===1?'#ffebaa':'#8dfaff'} fill="none" strokeDasharray={i===1?'2 6':'none'} strokeWidth={i===1?4:1.3}/>)}
<ellipse cx="216" cy="359" rx="65" ry="9" fill="#00063399"/>
<path d="M216 378l12 18-12 16-12-16Z" fill="var(--glow)" stroke="url(#tmzcup-gold)" strokeWidth="3"/>
<use href="#tmzcup-star" x="216" y="395" color="white"/>
</svg>}

type Action = "join" | "wear" | "remove"
type Props = { ar: boolean; userId: string } & (
  | { preview: true }
  | { preview?: false; member?: Member | null; busy: Action | null; reveal: boolean; registrationClosed?: boolean; onAction: (action: Action) => void }
)
export default function HouseCeremony(props: Props) {
 const {ar, userId, preview} = props
 const profile = useProfileCharacter(userId)
 const frame = profile.data && getHouseStageFit(profile.data.gender, profile.data.traits)
 const [sample, setSample] = useState<House>(1)
 const member = props.preview === true ? null : props.member
 const pick = preview ? sample : member?.house
 const busy = props.preview === true ? null : props.busy
 const drawing = busy === "join"
 const registrationClosed = props.preview !== true && !!props.registrationClosed && !member
 const reveal = props.preview !== true && props.reveal
 const wear = preview || member?.wearing
 const t=(a:string,b:string)=>ar?a:b, h=pick?houses[pick]:null
 return <div className="house-scene" dir={ar?'rtl':'ltr'} data-drawing={drawing} data-reveal={reveal} style={css({'--glow':h?.glow||'#52cfff','--ink':h?.ink||'#ffdf97'})}>
 <header><span><Trophy size={17}/>{t("كأس بيوت تميّزك","Tamayzak House Cup")}</span></header>
 <section role="status" key={pick||String(drawing)}><h1>{preview && h ? t('وشاح '+h.ar, h.en+' scarf') : drawing?t('أيّ بيت يناديك؟','Who calls you?'):h?t('بيت '+h.ar,'House '+h.en):t('اكتشف بيتك','Discover your house')}</h1>
 <p>{preview ? t('اضغط على أي درع وجرّب وشاحه','Tap a crest to try on its scarf') : drawing?t('الدروع تدور حولك…','The crests are circling…'):h?t('كل نقطة تكسبها ترفع ترتيب بيتك','Earn points to help your house rise'):t('أربعة بيوت، ووشاح واحد إلك','Four houses. One scarf for you.')}</p></section>
 <div className="stage" aria-hidden="true">
 <Palace/>
 <div className="aura"/><div className="flash"/>
 <div className="person" style={frame ? css({
   "--person-width": frame.width+"%",
   "--feet": frame.feet+"%",
   "--padding-below": frame.width*(100-frame.feet)/100+"cqw",
 }) : undefined}>{profile.data ? <Avatar className="cup-avatar" size={320} traits={profile.data.traits} gender={profile.data.gender} scarf={wear?pick:undefined}/> :
   wear && pick ? <div className="w-1/2"><HouseScarf house={pick}/></div> : <Sparkles size={60}/>}</div>
 {drawing&&ids.map((id,i)=><div className="orbit" key={id} style={css({'--angle':(i*90+45)+'deg','--color':houses[id].glow})}><div><Crest className="crest" house={id}/></div></div>)}
 {pick&&<div key={`crest-${pick}`} className="chosen"><Crest className="crest" house={pick}/></div>}
 <div key={`sparks-${pick ?? drawing}`} className="sparks">{seq(42).map(i=><i key={i} style={css({'--x':(rnd(i)-.5)*100+'%','--y':(rnd(i+70)-.5)*80+'%','--d':rnd(i)*(pick ? 0.27 : 1.6)+'s','--color':i%2?'var(--ink)':'#fff'})}/>)}</div>
 </div>
 <div className="list">{ids.map(id => {
   const content = <><Crest className="crest" house={id}/>{pick===id && <Check className="cup-check" aria-hidden="true"/>}<b>{houses[id][ar?'ar':'en']}</b></>
   const attrs = {className:"badge", "data-selected":pick===id, style:css({"--color":houses[id].glow})}
   return preview
     ? <button type="button" key={id} {...attrs} aria-pressed={pick===id} onClick={() => setSample(id)}>{content}</button>
     : <div key={id} {...attrs}>{content}</div>
 })}</div>
 {props.preview === true ? <footer>{userId
   ? t("التسجيل بعده ما مفتوح. تجربة الوشاح ما تثبّت بيتك.","Registration isn’t open yet. Trying on a scarf doesn’t assign a house.")
   : t("معاينة فقط. سجّل دخولك حتى تعرف حالة التسجيل.","Preview only. Sign in to check registration.")}</footer> : <>
 <div className="controls">
   <button type="button" className="cup-action" disabled={!!busy || registrationClosed}
     onClick={()=>props.onAction(!member?"join":wear?"remove":"wear")}>
    {!member && <Sparkles/>}
    {registrationClosed?t("اكتمل التسجيل","Registration full"):drawing?t("جاري الاختيار…","Drawing…"):busy?t("لحظة…","Saving…"):!member?t("ابدأ القرعة","Draw my house"):wear?t("انزع الوشاح","Take off scarf"):t("البس الوشاح","Wear scarf")}
   </button>
 </div>
 <footer>{registrationClosed?t("اكتملت المقاعد. التسجيل مغلق حالياً، تابعنا لحد ما ينفتح من جديد.","All places are filled. Registration is closed until it reopens."):t("قرعة وحدة بين أقل البيوت عدداً. نقاطك من وقت الانضمام تنحسب لبيتك، عدا منح الإدارة.","One draw among the smallest houses. New points count from joining, excluding admin grants.")}</footer>
 </>}
 </div>
}
