import { useState } from "react";
import { ArrowRightLeft, Coins, RotateCw, ShoppingCart, Trash2 } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { GALAXY_ITEMS } from "./catalog";
import type { GalaxyWorld } from "./repository";
import { BUILD_PRICES, DECOR, DECOR_SLOTS, UPGRADE_PRICES, type DecorItem, type DecorPiece, type ShopState, type ShopAction } from "./shop";

const decorations = Object.entries(DECOR) as [DecorItem, (typeof DECOR)[DecorItem]][];
const secondaryButton = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-semibold hover:bg-white/15 disabled:opacity-40";

function PlacedDecoration({ piece, slot, state, language, busy, onAction, number }: {
  piece: DecorPiece;
  slot: number;
  state: ShopState;
  language: AppLanguage;
  busy: boolean;
  onAction: (action: ShopAction) => void;
  number: Intl.NumberFormat;
}) {
  const ar = language === "ar";
  const [target, setTarget] = useState<number | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  return <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
    <p className="text-sm font-bold">{DECOR[piece.item][language]} · <bdi>{number.format(slot)}</bdi></p>
    <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => onAction({ action: "rotate", slot })} className={secondaryButton}>
        <RotateCw aria-hidden="true" className="size-4" />{ar ? "دوّر" : "Rotate"}
      </button>
      <button type="button" disabled={busy} aria-expanded={confirmRemove} onClick={() => setConfirmRemove(value => !value)} className={secondaryButton + " text-rose-200"}>
        <Trash2 aria-hidden="true" className="size-4" />{ar ? "حذف" : "Remove"}
      </button>
    </div>
    {confirmRemove && <button type="button" disabled={busy} onClick={() => {
      onAction({ action: "remove", slot });
      setConfirmRemove(false);
    }} className="mt-2 min-h-11 rounded-lg bg-red-500/30 px-3 text-xs font-bold disabled:opacity-40">
      {ar ? "تأكيد الحذف بدون استرجاع النقاط" : "Confirm removal (no refund)"}
    </button>}
    <div className="mt-2 flex gap-2">
      <select value={target ?? ""} disabled={busy} onChange={event => setTarget(Number(event.target.value) || null)}
        aria-label={ar ? "موقع جديد" : "New site"} className="min-h-11 min-w-0 flex-1 rounded-lg border border-white/10 bg-[#17233e] px-2 text-xs">
        <option value="">{ar ? "موقع جديد" : "New site"}</option>
        {DECOR_SLOTS.filter(site => !state.decor[site.id]).map(site => <option key={site.id} value={site.id}>{number.format(site.id)}</option>)}
      </select>
      <button type="button" disabled={busy || !target || !!state.decor[target]} onClick={() => {
        if (target) onAction({ action: "move", slot, target });
      }} className={secondaryButton}>
        <ArrowRightLeft aria-hidden="true" className="size-4" />{ar ? "نقل" : "Move"}
      </button>
    </div>
  </div>;
}

export function GalaxyShop({ state, world, language, busy, onAction, selectedSlot, onSelectSlot, previewDecor, onPreviewDecor, onViewPreview }: {
  state: ShopState;
  world: GalaxyWorld;
  language: AppLanguage;
  busy: boolean;
  onAction: (action: ShopAction) => void;
  selectedSlot: number | null;
  onSelectSlot: (slot: number) => void;
  previewDecor: DecorItem | null;
  onPreviewDecor: (item: DecorItem | null) => void;
  onViewPreview?: () => void;
}) {
  const ar = language === "ar";
  const number = new Intl.NumberFormat(ar ? "ar-IQ" : "en");
  const [tab, setTab] = useState<"build" | "decor">("decor");
  const piece = selectedSlot === null ? undefined : state.decor[selectedSlot];
  const preview = previewDecor ? DECOR[previewDecor] : null;
  const act = (action: ShopAction) => onAction({ ...action, revision: state.revision });
  const affordable = (price: number) => !busy && state.balance >= price;
  return <section className="rounded-2xl border border-violet-400/30 bg-gradient-to-br from-[#18294c] via-[#24284d] to-[#382651] p-3 text-white">
    <h2 className="flex items-center gap-2 text-sm font-black"><ShoppingCart aria-hidden="true" className="size-4 text-violet-200" />{ar ? "متجر المجرة" : "Galaxy shop"}</h2>
    <div className="mt-3 flex items-center gap-2 rounded-xl bg-black/25 p-3">
      <Coins aria-hidden="true" className="size-6 shrink-0 text-amber-300" />
      <div className="flex-1">
        <p className="text-xs text-amber-100">{ar ? "رصيد المجرة" : "Galaxy credits"}</p>
        <p className="text-xl font-black tabular-nums"><bdi>{number.format(state.balance)}</bdi></p>
      </div>
      <p className="text-end text-[11px] text-slate-200">
        {ar ? "إجمالي النقاط" : "Lifetime points"} <bdi>{number.format(state.lifetime)}</bdi>
        <br />{ar ? "المصروف" : "Spent"} <bdi>{number.format(state.spent)}</bdi>
      </p>
    </div>
    <p className="mt-2 text-[11px] text-slate-200">{ar ? "كل نقطة تكتسبها بتميّزك تضيف نقطة لرصيد المجرة." : "Each lifetime Tamayzak point adds one galaxy credit."}</p>
    <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-black/20 p-1">
      {(["decor", "build"] as const).map(value => <button type="button" key={value} disabled={busy} aria-pressed={tab === value} onClick={() => {
        setTab(value);
        if (value === "build") onPreviewDecor(null);
      }} className={"min-h-11 rounded-lg px-2 text-xs font-bold " + (tab === value ? "bg-white/15" : "text-slate-300")}>
        {value === "decor" ? ar ? "التزيين" : "Decorate" : ar ? "المباني والتطوير" : "Build & upgrade"}
      </button>)}
    </div>

    {tab === "build" ? <div className="mt-3 space-y-2">
      {world.items.map(reward => {
        const item = GALAXY_ITEMS[reward.id];
        const Icon = item.icon;
        const level = state.upgrades[reward.id] ?? 1;
        const price = BUILD_PRICES[reward.id];
        const upgrade = UPGRADE_PRICES[level];
        return <div key={reward.id} className="rounded-xl bg-black/20 p-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Icon aria-hidden="true" className="size-5 shrink-0" style={{ color: item.color }} />
            <span className="flex-1">{item[language]}</span><span>{ar ? "تجهيز" : "Gear"} <bdi>{level}/5</bdi></span>
          </div>
          {!reward.unlocked && price !== undefined ? <button type="button" disabled={!affordable(price)}
            onClick={() => act({ action: "buy", item: reward.id })} className="mt-2 min-h-11 w-full rounded-lg bg-violet-500/30 p-2 text-xs font-bold disabled:opacity-40">
            {ar ? "افتح بالنقاط" : "Unlock with points"} · <bdi>{number.format(price)}</bdi>
          </button> : world.placements[reward.id] && level < 5 && upgrade !== undefined ? <button type="button" disabled={!affordable(upgrade)}
            onClick={() => act({ action: "upgrade", item: reward.id })} className="mt-2 min-h-11 w-full rounded-lg bg-sky-500/25 p-2 text-xs font-bold disabled:opacity-40">
            {ar ? "طوّر التجهيز" : "Upgrade gear"} · <bdi>{number.format(upgrade)}</bdi>
          </button> : <p className="mt-2 text-[11px] text-slate-300">
            {level === 5 ? ar ? "أقصى تطوير" : "Max gear" : ar ? "مفتوح بالدراسة أو النقاط؛ ابنِ أولاً للتطوير." : "Unlocked; build first to upgrade."}
          </p>}
        </div>;
      })}
      <p className="text-[11px] text-slate-300">{ar ? "تطوير التجهيز بالنقاط مستقل عن مستوى تكنولوجيا المادة الدراسية." : "Paid gear upgrades are separate from study technology levels."}</p>
    </div> : <div className="mt-3">
      <p className="text-xs font-bold">{ar ? "اختار موقع للزينة" : "Choose a decoration site"}</p>
      <div className="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-6">
        {DECOR_SLOTS.map(slot => {
          const placed = state.decor[slot.id];
          const label = (ar ? "موقع زينة " : "Decoration site ") + number.format(slot.id);
          return <button key={slot.id} type="button" disabled={busy} aria-pressed={selectedSlot === slot.id}
            aria-label={placed ? label + " · " + DECOR[placed.item][language] : label}
            onClick={() => onSelectSlot(slot.id)} className={"min-h-11 rounded-lg border text-xs font-bold hover:border-white/70 disabled:opacity-50 " +
              (selectedSlot === slot.id ? "border-amber-200 bg-white/15" : placed ? "border-emerald-300/40 bg-emerald-500/15" : "border-white/15 bg-black/20")}>
            <bdi>{number.format(slot.id)}</bdi>{placed ? " ✓" : ""}
          </button>;
        })}
      </div>
      {selectedSlot === null ? <p className="mt-3 text-xs text-slate-300">{ar ? "اختار موقع فارغ حتى تعاين الزينة." : "Pick an empty site to preview a decoration."}</p>
      : piece ? <PlacedDecoration key={selectedSlot} piece={piece} slot={selectedSlot} state={state} language={language} busy={busy} onAction={act} number={number} />
      : <>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {decorations.map(([id, item]) => {
            const Icon = item.icon;
            const selected = id === previewDecor;
            return <button key={id} type="button" disabled={busy} aria-pressed={selected} onClick={() => onPreviewDecor(selected ? null : id)}
              className={"min-h-16 rounded-xl border p-2 text-start text-xs transition-colors hover:border-white/60 disabled:opacity-50 " +
                (selected ? "border-amber-200/80 bg-white/15" : "border-white/10 bg-black/20")}>
              <Icon aria-hidden="true" className="size-5" style={{ color: item.color }} />
              <span className="mt-1 block font-bold leading-snug">{item[language]}</span>
              <span className="mt-0.5 block text-amber-200"><bdi>{number.format(item.price)}</bdi></span>
            </button>;
          })}
        </div>
        {preview && previewDecor && <div className="sticky bottom-0 mt-2 rounded-xl border border-amber-200/35 bg-[#222743] p-2 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <p className="text-xs font-bold">{ar ? "معاينة" : "Preview"} · {preview[language]}</p>
            {onViewPreview && <button type="button" className="min-h-11 px-1 text-xs font-bold text-sky-200 hover:text-white"
              onClick={onViewPreview}>{ar ? "شوفها بالكوكب" : "View on planet"}</button>}
          </div>
          <button type="button" disabled={!affordable(preview.price)}
            onClick={() => act({ action: "decorate", item: previewDecor, slot: selectedSlot })}
            className="mt-2 min-h-11 w-full rounded-lg bg-amber-200 px-2 text-xs font-black text-slate-950 enabled:hover:bg-amber-100 disabled:opacity-50">
            {ar ? "اشتري وثبّت" : "Buy & place"} · <bdi>{number.format(preview.price)}</bdi>
          </button>
          {state.balance < preview.price && <p className="mt-1 text-[11px] text-amber-100">{ar ? "رصيد المجرة غير كافٍ." : "Not enough galaxy credits."}</p>}
        </div>}
      </>}
    </div>}
  </section>;
}
