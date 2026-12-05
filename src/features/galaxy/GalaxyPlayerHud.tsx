import { useQuery } from "@tanstack/react-query";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { loadProfileCharacter } from "@/lib/profileCharacter";
import { useStudyStatus } from "@/hooks/useStudyStatus";
import type { AppLanguage } from "@/components/LanguageGate";
import { GALAXY_PLOTS, GALAXY_ITEMS, itemAtPlot, type GalaxyPlanet, type GalaxyCoordinate } from "./catalog";
import { DECOR, DECOR_SLOTS, type DecorMap } from "./shop";
import type { ColonyResources } from "./survival";

const meters=[
  {key:"oxygen",ar:"أوكسجين",en:"Oxygen",color:"#72d8ff"},
  {key:"food",ar:"غذاء",en:"Food",color:"#a3e56c"},
  {key:"water",ar:"ماء",en:"Water",color:"#70aaff"},
  {key:"energy",ar:"طاقة",en:"Energy",color:"#ffcf65"},
  {key:"safety",ar:"أمان",en:"Safety",color:"#ef9fa8"},
] as const;
export function GalaxyPlayerHud({account,world,language,resources,decor,location,heading}:{account:string;world:GalaxyPlanet;language:AppLanguage;resources?:ColonyResources;decor?:DecorMap;location:GalaxyCoordinate|null;heading:number}){
  const ar=language==="ar";
  const profile=useQuery({queryKey:["galaxy-player-avatar",account],queryFn:()=>loadProfileCharacter(account),enabled:!!account,staleTime:30000,retry:false});
  const study=useStudyStatus(account);
  const state=study==="studying"?(ar?"يدرس":"Studying"):study==="rest"?(ar?"استراحة":"Resting"):study==="paused"?(ar?"متوقف مؤقتاً":"Paused"):location?(ar?"يستكشف":"Exploring"):(ar?"في المدار":"In orbit");
  const points=[...GALAXY_PLOTS.flatMap(plot=>{const id=itemAtPlot(world.placements,plot.id);return id?[{key:"B"+plot.id,latitude:plot.latitude,longitude:plot.longitude,label:GALAXY_ITEMS[id][language],color:resources&&!resources.active[id]?"#ffc66d":"#79f3ad"}]:[];}),...DECOR_SLOTS.flatMap(slot=>{const item=decor?.[slot.id];return item?[{key:"D"+slot.id,latitude:slot.latitude,longitude:slot.longitude,label:DECOR[item.item][language],color:"#d9afff"}]:[];})];
  const xy=(p:GalaxyCoordinate)=>[(p.longitude+180)/360*160,(90-p.latitude)/180*80] as const;
  const pos=location?xy(location):null;
  return <aside className="galaxy-player-hud" aria-label={ar?"حالة الشخصية والخريطة":"Character status and map"}>
    <div className="galaxy-player-card">
      <div className="flex items-center gap-2">
        <div className="galaxy-player-portrait">{profile.data?<CharacterAvatar gender={profile.data.gender} traits={profile.data.traits} size={48}/>:<span aria-hidden="true" className="text-xl">▣</span>}</div>
        <div className="min-w-0"><p className="text-xs font-black">{ar?"شخصيتك":"Your character"}</p><p className="text-[10px] text-emerald-200">{state}</p></div>
      </div>
      {resources&&<><p className="mt-1.5 text-[9px] text-slate-300">{ar?"جاهزية المستعمرة":"Colony readiness"}</p>{meters.map(m=><div className="galaxy-player-meter" key={m.key}><span>{m[language]}</span><div role="progressbar" aria-label={m[language]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={resources.levels[m.key]}><i style={{width:resources.levels[m.key]+"%",background:m.color}}/></div><bdi>{resources.levels[m.key]}%</bdi></div>)}</>}
    </div>
    <details className="galaxy-player-map" open>
      <summary className="cursor-pointer text-[11px] font-bold">{ar?"خريطة الممتلكات":"Owned sites"} · {points.length}</summary>
      <svg viewBox="0 0 160 80" className="mt-1 w-full" role="img" aria-label={ar?"خريطة مواقع البناء والشخصية":"Map of placed items and player"}>
        <rect width="160" height="80" rx="3" fill="#101f32"/>
        {[20,40,60].map(y=><path key={y} d={`M0 ${y} H160`} stroke="#34485b" strokeWidth=".5"/>)}
        {[20,40,60,80,100,120,140].map(x=><path key={x} d={`M${x} 0 V80`} stroke="#34485b" strokeWidth=".5"/>)}
        {points.map(p=>{const [x,y]=xy(p);return <rect key={p.key} x={x-2} y={y-2} width="4" height="4" fill={p.color} stroke="#101522" strokeWidth=".6"><title>{p.label} · {p.key}</title></rect>})}
        {pos&&<path transform={`translate(${pos[0]} ${pos[1]}) rotate(${heading*180/Math.PI})`} d="M0 -5 L3 3 L0 1 L-3 3 Z" fill="#fff" stroke="#0a1625" strokeWidth=".7"><title>{ar?"موقعك":"You"}</title></path>}
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-2 text-[9px]"><span className="text-emerald-300">■ {ar?"مبني":"Built"}</span><span className="text-amber-200">■ {ar?"بلا طاقة":"No power"}</span><span className="text-violet-300">■ {ar?"زينة":"Decor"}</span>{location&&<span>▲ {ar?"أنت":"You"}</span>}</div>
    </details>
  </aside>;
}
