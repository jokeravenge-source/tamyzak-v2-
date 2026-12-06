import { useEffect, useRef, useState } from "react";
import { ArrowRightLeft, Box, Coins, MapPin, RotateCw, ShoppingCart, Trash2 } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { GALAXY_ITEMS, GALAXY_SURVIVAL } from "./catalog";
import { GalaxyMap } from "./GalaxyMap";
import type { GalaxyWorld } from "./repository";
import { BUILD_PRICES, DECOR, DECOR_SLOTS, UPGRADE_PRICES, type DecorItem, type DecorPiece, type ShopState, type ShopAction } from "./shop";

const decorations = Object.entries(DECOR) as [DecorItem, (typeof DECOR)[DecorItem]][];
const secondaryButton = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-semibold hover:bg-white/15 disabled:opacity-40";
const confirmButton = "min-h-11 rounded-lg bg-amber-200 px-3 text-xs font-black text-slate-950 enabled:hover:bg-amber-100 disabled:opacity-50";

function PlacedDecoration({ piece, slot, language, busy, onAction, onMove }: {
  piece: DecorPiece;
  slot: number;
  language: AppLanguage;
  busy: boolean;
  onAction: (action: ShopAction) => void;
  onMove: () => void;
}) {
  const ar = language === "ar";
  const [confirmRemove, setConfirmRemove] = useState(false);
  const item = DECOR[piece.item];
  return <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
    <p className="text-sm font-bold">{item[language]}</p>
    <p className="mt-1 text-xs leading-relaxed text-slate-200">{item.use[language]}</p>
    <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={onMove} className={secondaryButton}>
        <ArrowRightLeft aria-hidden="true" className="size-4" />{ar ? "انقلها" : "Move"}
      </button>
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
  </div>;
}

export type ShopTab = "build" | "decor";

export function GalaxyShop({ state, world, language, busy, onAction, selectedSlot, onSelectSlot, previewDecor, onPreviewDecor, onViewPreview, initialTab = "decor" }: {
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
  initialTab?: ShopTab;
}) {
  const ar = language === "ar";
  const number = new Intl.NumberFormat(ar ? "ar-IQ" : "en");
  const [tab, setTab] = useState<ShopTab>(initialTab);
  const [relocation, setRelocation] = useState<{ slot: number; target: number | null } | null>(null);
  const checkout = useRef<HTMLDivElement>(null);
  const piece = selectedSlot === null ? undefined : state.decor[selectedSlot];
  const move = piece && relocation?.slot === selectedSlot ? relocation : null;
  const target = move?.target && !state.decor[move.target] ? move.target : null;
  const preview = previewDecor ? DECOR[previewDecor] : null;
  const inExplorer = !!onViewPreview;
  const showCheckout = !!preview && selectedSlot !== null && !piece;
  useEffect(() => {
    if (inExplorer && showCheckout) checkout.current?.scrollIntoView?.({ block: "nearest" });
  }, [inExplorer, showCheckout, previewDecor]);

  const act = (action: ShopAction) => onAction({ ...action, revision: state.revision });
  const affordable = (price: number) => !busy && state.balance >= price;
  const selectSite = (slot: number) => {
    if (move) {
      if (!state.decor[slot]) setRelocation({ ...move, target: slot });
      return;
    }
    onSelectSlot(slot);
  };
  const siteName = (slot: number) => (ar ? "موقع " : "Site ") + number.format(slot);
  return <section className="galaxy-shop rounded-2xl border border-violet-400/30 bg-gradient-to-br from-[#18294c] via-[#24284d] to-[#382651] p-3 text-white">
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="flex items-center gap-2 text-sm font-black"><ShoppingCart aria-hidden="true" className="size-4 text-violet-200" />{ar ? "متجر المجرة" : "Galaxy shop"}</h2>
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/25 px-2 py-1.5 text-xs font-bold text-amber-100">
        <Coins aria-hidden="true" className="size-4 text-amber-300" /><bdi>{number.format(state.balance)}</bdi> {ar ? "رصيد المجرة" : "Galaxy credits"}
      </span>
    </div>
    <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-black/20 p-1">
      {(["decor", "build"] as const).map(value => <button type="button" key={value} disabled={busy} aria-pressed={tab === value} onClick={() => {
        setTab(value);
        if (value === "build") {
          onPreviewDecor(null);
          setRelocation(null);
        }
      }} className={"min-h-11 rounded-lg px-2 text-xs font-bold " + (tab === value ? "bg-white/15" : "text-slate-300")}>
        {value === "decor" ? ar ? "التزيين" : "Decorate" : ar ? "المباني والتطوير" : "Build & upgrade"}
      </button>)}
    </div>

    {tab === "build" ? <div className="mt-3 space-y-2">
      {world.items.map(reward => {
        const item = GALAXY_ITEMS[reward.id];
        const Icon = item.icon;
        const survival = GALAXY_SURVIVAL[reward.id][language];
        const level = state.upgrades[reward.id] ?? 1;
        const price = BUILD_PRICES[reward.id];
        const upgrade = UPGRADE_PRICES[level];
        return <div key={reward.id} className="rounded-xl bg-black/20 p-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Icon aria-hidden="true" className="size-5 shrink-0" style={{ color: item.color }} />
            <span className="flex-1">{item[language]}</span><span>{ar ? "تجهيز" : "Gear"} <bdi>{level}/5</bdi></span>
          </div>
          <p className="mt-2 text-xs font-bold text-sky-100">{survival.role}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-200">{survival.importance}</p>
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
      <h3 className="flex items-center gap-1.5 text-sm font-black"><MapPin aria-hidden="true" className="size-4 text-sky-200" />{ar ? "خريطة الزينة" : "Decoration map"}</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-200">{move
        ? (ar ? "اختار موقع فارغ حتى تعاين النقل." : "Choose an empty spot to preview the move.")
        : (ar ? "اضغط موقع فارغ للمعاينة، أو قطعة موجودة حتى ترتّبها." : "Tap an empty spot to preview, or a placed item to rearrange it.")}</p>
      <div className="galaxy-decor-map mt-2" data-disabled={busy}>
        <GalaxyMap world={world} language={language} decor={state.decor} selectedSlot={selectedSlot}
          preview={move && target && piece ? { slot: target, item: piece.item }
            : previewDecor && selectedSlot !== null && !piece ? { slot: selectedSlot, item: previewDecor } : undefined}
          placement={{ disabled: busy, onSelect: selectSite }} />
      </div>
      <div className="galaxy-map-legend" aria-hidden="true">
        <span><i data-marker="empty" />{ar ? "فارغ" : "Empty"}</span>
        <span><i data-marker="placed" />{ar ? "مثبّت" : "Placed"}</span>
        <span><i data-marker="preview" />{ar ? "معاينة" : "Preview"}</span>
      </div>
      <select value={(move ? target : selectedSlot) ?? ""} disabled={busy} onChange={event => selectSite(Number(event.target.value))}
        aria-label={move ? (ar ? "موقع النقل" : "Move destination") : (ar ? "اختار موقع زينة" : "Choose a decoration site")}
        className="min-h-11 w-full rounded-lg border border-white/20 bg-[#17233e] px-2 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-200">
        <option value="" disabled>{move ? (ar ? "اختار موقع النقل" : "Choose a move destination") : (ar ? "اختار موقع زينة" : "Choose a decoration site")}</option>
        {DECOR_SLOTS.map(({ id }) => {
          const placed = state.decor[id];
          if (move && placed) return null;
          return <option key={id} value={id}>{siteName(id)}{placed ? " · " + DECOR[placed.item][language] : ""}</option>;
        })}
      </select>
      {piece && selectedSlot !== null ? move ? <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || target === null} onClick={() => {
          if (target === null) return;
          act({ action: "move", slot: move.slot, target });
          setRelocation(null);
        }} className={confirmButton}>{ar ? "ثبّت النقل" : "Confirm move"}</button>
        <button type="button" disabled={busy} onClick={() => setRelocation(null)} className={secondaryButton}>{ar ? "إلغاء" : "Cancel"}</button>
      </div> : <PlacedDecoration key={selectedSlot} piece={piece} slot={selectedSlot} language={language} busy={busy}
        onAction={act} onMove={() => setRelocation({ slot: selectedSlot, target: null })} />
      : <>
        <h3 className="mt-3 text-sm font-black">{ar ? "اختار القطعة" : "Choose a decoration"}</h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-200">{ar ? "رتّب الممرات والمعالم بالزينة. مباني دعم الحياة ترفع المؤشرات من تبويب البناء والتطوير." : "Use decorations to lay out paths and landmarks. Life-support buildings in Build & upgrade raise survival readiness."}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {decorations.map(([id, item]) => {
            const selected = id === previewDecor;
            return <button key={id} type="button" disabled={busy} aria-pressed={selected} onClick={() => onPreviewDecor(selected ? null : id)}
              data-home-tone={item.tone} className="galaxy-decor-choice group">
              <span className="galaxy-decor-glyph"><FeatureIcon3D icon={item.icon} /></span>
              <span className="min-w-0">
                <span className="block font-bold leading-snug">{item[language]}</span>
                <bdi className="mt-0.5 inline-block">{number.format(item.price)}</bdi>
              </span>
            </button>;
          })}
        </div>
        {preview && previewDecor && <div ref={checkout} className="mt-3 rounded-xl border border-amber-200/35 bg-[#222743] p-3">
          <p className="text-sm font-bold" role="status">{preview[language]}{selectedSlot !== null && <> · <bdi>{siteName(selectedSlot)}</bdi></>}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-200">{preview.use[language]}</p>
          {selectedSlot === null ? <p className="mt-2 text-xs font-bold text-amber-100">{ar ? "اختار موقع فارغ بالخريطة حتى تظهر المعاينة." : "Choose an empty spot on the map to see the preview."}</p> : <>
            <div className="mt-3 flex flex-wrap gap-2">
              {onViewPreview && <button type="button" disabled={busy} className={secondaryButton} onClick={onViewPreview}>
                <Box aria-hidden="true" className="size-4" />{ar ? "معاينة ثلاثية الأبعاد" : "View 3D preview"}
              </button>}
              <button type="button" disabled={!affordable(preview.price)}
                onClick={() => act({ action: "decorate", item: previewDecor, slot: selectedSlot })}
                className={confirmButton}>
                {ar ? "اشتري وثبّت" : "Buy & place"} · <bdi>{number.format(preview.price)}</bdi>
              </button>
            </div>
            {state.balance < preview.price && <p className="mt-2 text-xs text-amber-100">{ar ? "رصيد المجرة غير كافٍ." : "Not enough galaxy credits."}</p>}
          </>}
        </div>}
      </>}
    </div>}
    <details className="mt-2 text-xs text-slate-200">
      <summary className="min-h-11 cursor-pointer content-center font-semibold text-sky-100">{ar ? "تفاصيل الرصيد" : "Credit details"}</summary>
      <p>{ar ? "كل نقطة تكتسبها بتميّزك تضيف نقطة لرصيد المجرة." : "Each lifetime Tamayzak point adds one galaxy credit."}</p>
      <p className="mt-1">{ar ? "إجمالي النقاط" : "Lifetime points"} <bdi>{number.format(state.lifetime)}</bdi> · {ar ? "المصروف" : "Spent"} <bdi>{number.format(state.spent)}</bdi></p>
    </details>
  </section>;
}
