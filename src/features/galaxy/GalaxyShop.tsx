import { useState } from "react";
import { Coins, ShoppingCart, RotateCw, ArrowRightLeft, Trash2 } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { GALAXY_ITEMS } from "./catalog";
import type { GalaxyWorld } from "./repository";
import { BUILD_PRICES, DECOR, DECOR_SLOTS, UPGRADE_PRICES, type DecorItem, type ShopState, type ShopAction } from "./shop";

export function GalaxyShop({state,world,language,busy,onAction,selectedSlot,onSelectSlot}:{
  state:ShopState;world:GalaxyWorld;language:AppLanguage;busy:boolean;
  onAction:(action:ShopAction)=>void;selectedSlot:number|null;onSelectSlot:(slot:number)=>void;
}){
  const ar=language==="ar",n=new Intl.NumberFormat(ar?"ar-IQ":"en");
  const [tab,setTab]=useState<"build"|"decor">("decor");
  const [target,setTarget]=useState<number|null>(null);
  const [remove,setRemove]=useState(false);
  const piece=selectedSlot===null?undefined:state.decor[selectedSlot];
  const act=(action:ShopAction)=>{onAction({...action,revision:state.revision});setRemove(false);setTarget(null);};
  const affordable=(price:number)=>!busy&&state.balance>=price;
  return <section className="rounded-2xl border border-violet-400/30 bg-gradient-to-br from-[#18294c] via-[#24284d] to-[#382651] p-3 text-white">
    <h2 className="flex items-center gap-2 text-sm font-black"><ShoppingCart className="size-4 text-violet-200"/>{ar?"متجر المجرة":"Galaxy shop"}</h2>
    <div className="mt-3 flex items-center gap-2 rounded-xl bg-black/25 p-3"><Coins className="size-6 text-amber-300"/><div className="flex-1"><p className="text-xs text-amber-100">{ar?"رصيد المجرة":"Galaxy credits"}</p><p className="text-xl font-black tabular-nums">{n.format(state.balance)}</p></div><div className="text-end text-[11px] text-slate-200">{ar?"إجمالي النقاط":"Lifetime points"}: {n.format(state.lifetime)}<br/>{ar?"المصروف":"Spent"}: {n.format(state.spent)}</div></div>
    <p className="mt-2 text-[11px] text-slate-200">{ar?"كل نقطة تميّزك كلية = رصيد مجرة واحد. الصرف هنا لا يغيّر الترتيب أو رصيد التميزك الأصلي.":"Each lifetime Tamayzak point grants one galaxy credit. Spending here does not change your original points or rank."}</p>
    <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-black/20 p-1">{(["decor","build"] as const).map(t=><button type="button" key={t} onClick={()=>setTab(t)} className={`rounded-lg p-2 text-xs font-bold ${tab===t?"bg-white/15":"text-slate-300"}`}>{t==="decor"?(ar?"التزيين":"Decorate"):(ar?"المباني والتطوير":"Build & upgrade")}</button>)}</div>
    {tab==="build"?<div className="mt-3 space-y-2">{world.items.map(reward=>{
      const item=GALAXY_ITEMS[reward.id],Icon=item.icon,level=state.upgrades[reward.id]??1,price=BUILD_PRICES[reward.id],upgrade=UPGRADE_PRICES[level as 1|2|3|4];
      return <div key={reward.id} className="rounded-xl bg-black/20 p-2"><div className="flex items-center gap-2 text-xs font-bold"><Icon className="size-5" style={{color:item.color}}/><span className="flex-1">{item[language]}</span><span>{ar?"تجهيز":"Gear"} Lv. {level}/5</span></div>
      {!reward.unlocked&&price!==undefined?<button type="button" disabled={!affordable(price)} onClick={()=>act({action:"buy",item:reward.id})} className="mt-2 w-full rounded-lg bg-violet-500/30 p-2 text-xs font-bold disabled:opacity-40">{ar?"افتح بالنقاط":"Unlock with points"} · {n.format(price)}</button>:world.placements[reward.id]&&level<5?<button type="button" disabled={!affordable(upgrade)} onClick={()=>act({action:"upgrade",item:reward.id})} className="mt-2 w-full rounded-lg bg-sky-500/25 p-2 text-xs font-bold disabled:opacity-40">{ar?"طوّر التجهيز":"Upgrade gear"} · {n.format(upgrade)}</button>:<p className="mt-2 text-[11px] text-slate-300">{level===5?(ar?"أقصى تطوير":"Max gear"):(ar?"مفتوح بالدراسة أو النقاط؛ ابنِ أولاً للتطوير.":"Unlocked; build first to upgrade.")}</p>}
      </div>;
    })}<p className="text-[11px] text-slate-300">{ar?"تطوير التجهيز بالنقاط مستقل عن مستوى تكنولوجيا المادة الدراسية.":"Paid gear upgrades are separate from study technology levels."}</p></div>:<div className="mt-3">
      <p className="text-xs font-bold">{ar?"اختار موقع تزيين":"Choose a decoration site"}</p>
      <div className="mt-2 grid grid-cols-6 gap-1">{DECOR_SLOTS.map(slot=><button key={slot.id} type="button" aria-pressed={selectedSlot===slot.id} aria-label={(ar?"موقع ":"Site ")+slot.id} onClick={()=>{onSelectSlot(slot.id);setTarget(null);setRemove(false);}} className={`min-h-9 rounded-lg border text-xs font-bold ${selectedSlot===slot.id?"border-white bg-violet-500/40":state.decor[slot.id]?"border-emerald-300/40 bg-emerald-500/15":"border-white/15 bg-black/20"}`}>{slot.id}{state.decor[slot.id]?" ✓":""}</button>)}</div>
      {selectedSlot===null?<p className="mt-2 text-xs text-slate-300">{ar?"اختار موقع فارغ حتى تشتري زينة.":"Select an empty site to buy a decoration."}</p>:piece?<div className="mt-3 rounded-xl bg-black/20 p-3"><p className="text-sm font-bold">{DECOR[piece.item][language]} · {selectedSlot}</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>act({action:"rotate",slot:selectedSlot})} className="flex items-center gap-1 rounded-lg bg-white/10 p-2 text-xs"><RotateCw className="size-4"/>{ar?"دوّر":"Rotate"}</button><button type="button" disabled={busy} onClick={()=>setRemove(v=>!v)} className="flex items-center gap-1 rounded-lg bg-red-500/20 p-2 text-xs"><Trash2 className="size-4"/>{ar?"حذف":"Remove"}</button></div>
      {remove&&<button type="button" disabled={busy} onClick={()=>act({action:"remove",slot:selectedSlot})} className="mt-2 rounded-lg bg-red-500/30 p-2 text-xs">{ar?"تأكيد الحذف بدون استرجاع النقاط":"Confirm removal (no refund)"}</button>}
      <div className="mt-2 flex gap-1"><select value={target??""} onChange={e=>setTarget(Number(e.target.value)||null)} className="min-w-0 flex-1 rounded-lg bg-[#17233e] p-2 text-xs"><option value="">{ar?"موقع جديد":"New site"}</option>{DECOR_SLOTS.filter(s=>!state.decor[s.id]).map(s=><option key={s.id} value={s.id}>{s.id}</option>)}</select><button type="button" disabled={busy||!target} onClick={()=>{if(target){act({action:"move",slot:selectedSlot,target});onSelectSlot(target);}}} className="flex items-center gap-1 rounded-lg bg-white/10 p-2 text-xs disabled:opacity-40"><ArrowRightLeft className="size-4"/>{ar?"نقل":"Move"}</button></div></div>:<div className="mt-3 grid grid-cols-2 gap-2">{(Object.keys(DECOR) as DecorItem[]).map(id=>{const item=DECOR[id],Icon=item.icon;return <button key={id} type="button" disabled={!affordable(item.price)} onClick={()=>act({action:"decorate",item:id,slot:selectedSlot})} className="rounded-xl border border-white/10 bg-black/20 p-3 text-start text-xs disabled:opacity-40"><Icon className="size-6" style={{color:item.color}}/><span className="mt-2 block font-bold">{item[language]}</span><span className="mt-1 block text-amber-200">{n.format(item.price)}</span></button>})}</div>}
    </div>}
  </section>;
}
