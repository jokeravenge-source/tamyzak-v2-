import { Component, lazy, Suspense, useState, type CSSProperties, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Box, Check, Clock3, Construction, Loader2, LockKeyhole, MapPin, Orbit, PackageOpen, RotateCcw } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { GALAXY_BIOMES, GALAXY_ITEMS, GALAXY_PLOTS, itemAtPlot, type GalaxyItem, type GalaxyPlot } from "@/features/galaxy/catalog";
import { getGalaxyWorld, type GalaxyPlacement, type GalaxyReward, type GalaxyWorld } from "@/features/galaxy/repository";
import "./StudyGalaxy.css";

const PlanetScene = lazy(() => import("@/features/galaxy/PlanetScene"));

const copy = {
  en: {
    title: "Study Galaxy", back: "Back", world: "Your planet", collection: "Collection",
    opening: "Opening your world…", retry: "Try again", unavailable: "Your planet could not load.",
    setup: "Galaxy is still being set up. Try again later.", signIn: "Sign in to open your planet.",
    study: "Start a study session", earned: "collected", minutes: "min studied", days: "study days",
    orbit: "Drag to orbit · Pinch or scroll to zoom", fallback: "The 3D view is unavailable. Use the build sites below.",
    sites: "Build sites", empty: "Empty", site: "Site", placing: "Choose an item from your collection.",
    chooseSite: "Choose an empty site to build.", occupied: "This site is occupied. Choose another.",
    alreadyPlaced: "This item is already on this site.", place: "Build here", move: "Move here", store: "Return to collection",
    saved: "Planet saved.", saveError: "Could not save this change. Try again.",
    progress: "Items unlock from saved sessions. A study day counts after five minutes.",
    starter: "Starter item", totalMinutes: "total study minutes", totalDays: "study days",
  },
  ar: {
    title: "مجرة تميّزك", back: "رجوع", world: "كوكبك", collection: "المجموعة",
    opening: "دا نفتح كوكبك…", retry: "حاول مرة ثانية", unavailable: "تعذّر فتح كوكبك.",
    setup: "المجرة دا تتهيأ. جرّب بعدين.", signIn: "سجّل دخولك حتى تفتح كوكبك.",
    study: "ابدأ جلسة دراسة", earned: "من المجموعة", minutes: "دقيقة دراسة", days: "أيام دراسة",
    orbit: "اسحب حتى تدوّر الكوكب · قرّب بإصبعين أو بعجلة الفأرة", fallback: "العرض الثلاثي الأبعاد غير متاح. تگدر تبني من المواقع أدناه.",
    sites: "مواقع البناء", empty: "فارغ", site: "موقع", placing: "اختار قطعة من مجموعتك.",
    chooseSite: "اختار موقع فارغ حتى تبني.", occupied: "هذا الموقع مشغول. اختار غيره.",
    alreadyPlaced: "هاي القطعة موجودة بنفس الموقع.", place: "ابنِ هنا", move: "انقل لهنا", store: "رجّع للمجموعة",
    saved: "انحفظ كوكبك.", saveError: "تعذّر حفظ التغيير. جرّب مرة ثانية.",
    progress: "القطع تنفتح من الجلسات المحفوظة. يوم الدراسة ينحسب بعد خمس دقايق.",
    starter: "قطعة البداية", totalMinutes: "دقيقة دراسة بالمجموع", totalDays: "أيام دراسة",
  },
} as const;

type Labels = (typeof copy)[AppLanguage];
type StateProps = { language: AppLanguage; onStudy: () => void };

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function PlanetPlaceholder({ world, label }: { world: GalaxyWorld; label?: string }) {
  const biome = GALAXY_BIOMES[world.biome];
  return <div className="galaxy-preview-fallback grid h-full place-content-center place-items-center gap-4 px-6 text-center">
    <span className="galaxy-preview-orb" aria-hidden="true" style={{
      "--galaxy-planet-surface": biome.water, "--galaxy-atmosphere": biome.glow,
    } as CSSProperties} />
    {label && <p className="max-w-64 text-xs text-slate-200">{label}</p>}
  </div>;
}

function rewardRequirement(item: GalaxyReward, t: Labels, number: Intl.NumberFormat) {
  if (item.days) return `${number.format(item.days)} ${t.totalDays}`;
  if (item.minutes) return `${number.format(item.minutes)} ${t.totalMinutes}`;
  return t.starter;
}

function WorldBuilder({ account, language, onStudy }: StateProps & { account: string }) {
  const t = copy[language];
  const number = new Intl.NumberFormat(language === "ar" ? "ar-IQ" : "en");
  const queryClient = useQueryClient();
  const key = ["study-galaxy", account] as const;
  const worldQuery = useQuery({ queryKey: key, queryFn: () => getGalaxyWorld(account), retry: false });
  const [selectedItem, setSelectedItem] = useState<GalaxyItem | null>(null);
  const [selectedPlot, setSelectedPlot] = useState<GalaxyPlot | null>(null);
  const save = useMutation({
    mutationFn: (change: GalaxyPlacement) => getGalaxyWorld(account, change),
    onMutate: () => queryClient.cancelQueries({ queryKey: key }),
    onSuccess: (world, change) => {
      queryClient.setQueryData(key, world);
      if (change.plot === 0) setSelectedPlot(null);
    },
    onError: error => {
      if (error.message === "galaxy_plot_occupied") void queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const world = worldQuery.data;
  if (!world) return <div className="grid min-h-72 place-content-center gap-3 rounded-[1.6rem] border border-border bg-card p-5 text-center">
    {worldQuery.isPending
      ? <p role="status" className="inline-flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 aria-hidden="true" className="size-5 motion-safe:animate-spin" />{t.opening}</p>
      : <>
        <p role="alert" className="text-sm font-semibold">{worldQuery.error?.message === "galaxy_not_deployed" ? t.setup : t.unavailable}</p>
        <button type="button" onClick={() => void worldQuery.refetch()} className="mx-auto inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-bold hover:bg-secondary"><RotateCcw aria-hidden="true" className="size-4" />{t.retry}</button>
      </>}
  </div>;

  const biome = GALAXY_BIOMES[world.biome];
  const collected = world.items.filter(item => item.unlocked).length;
  const itemPosition = selectedItem ? world.placements[selectedItem] : undefined;
  const occupying = selectedPlot ? itemAtPlot(world.placements, selectedPlot) : undefined;
  const occupied = occupying !== undefined && occupying !== selectedItem;
  const sameSite = selectedPlot !== null && selectedPlot === itemPosition;
  const canPlace = selectedItem && selectedPlot && !occupied && !sameSite && !save.isPending;
  const hint = !selectedItem ? t.placing : !selectedPlot ? t.chooseSite : occupied ? t.occupied : sameSite ? t.alreadyPlaced : null;
  const webglFallback = <PlanetPlaceholder world={world} label={t.fallback} />;
  const chooseSite = (plot: GalaxyPlot) => {
    if (!save.isPending) {
      save.reset();
      setSelectedPlot(plot);
    }
  };

  return <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(18rem,1fr)] lg:gap-5">
    <section className="galaxy-stage relative isolate min-w-0 overflow-hidden rounded-[1.65rem] border lg:col-start-1 lg:row-start-1"
      style={{ "--galaxy-atmosphere": biome.glow } as CSSProperties} aria-labelledby="galaxy-planet-name">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-4 sm:p-5">
        <div>
          <p className="text-xs font-semibold text-slate-200">{t.world}</p>
          <h2 id="galaxy-planet-name" className="mt-1 text-xl font-black leading-snug text-white sm:text-2xl">{biome[language]}</h2>
        </div>
        <p className="flex items-center gap-1.5 rounded-full border border-white/25 bg-slate-950/70 px-2.5 py-1.5 text-xs font-bold text-white">
          <Clock3 aria-hidden="true" className="size-3.5" />{number.format(Math.floor(world.studySeconds / 60))} {t.minutes}
        </p>
      </header>
      <div className="galaxy-viewport h-[22rem] sm:h-[27rem] lg:h-[31rem]">
        <SceneBoundary fallback={webglFallback}>
          <Suspense fallback={<PlanetPlaceholder world={world} />}>
            <PlanetScene world={world} selectedPlot={selectedPlot} onPlot={chooseSite} label={biome[language]} fallback={webglFallback} />
          </Suspense>
        </SceneBoundary>
      </div>
      <p className="galaxy-orbit-hint pointer-events-none absolute inset-x-0 bottom-2 mx-auto w-fit max-w-[90%] rounded-full bg-slate-950/80 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-100 sm:bottom-3">{t.orbit}</p>
    </section>

    <aside className="min-w-0 rounded-[1.6rem] border border-border bg-card p-4 shadow-sm sm:p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-labelledby="galaxy-collection">
      <div className="flex items-center justify-between gap-3">
        <h2 id="galaxy-collection" className="flex items-center gap-2 text-lg font-black"><PackageOpen aria-hidden="true" className="size-5 text-primary" />{t.collection}</h2>
        <span className="min-w-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary"><bdi>{number.format(collected)} / {number.format(world.items.length)}</bdi> {t.earned}</span>
      </div>
      <ul className="mt-4 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 lg:grid-cols-1" aria-labelledby="galaxy-collection">
        {world.items.map(reward => {
          const item = GALAXY_ITEMS[reward.id];
          const Icon = item.icon;
          const plot = world.placements[reward.id];
          const selected = reward.id === selectedItem;
          return <li key={reward.id} className="min-w-0">
            <button type="button" disabled={!reward.unlocked || save.isPending} aria-pressed={selected}
              onClick={() => { save.reset(); setSelectedItem(reward.id); setSelectedPlot(plot ?? null); }}
              className={`flex min-h-[4.25rem] w-full min-w-0 items-center gap-2 rounded-2xl border px-2.5 py-2 text-start transition-colors sm:px-3 ${selected ? "border-primary bg-primary/10 ring-1 ring-primary/50" : "border-border bg-background enabled:hover:border-primary/60"}`}>
              <span className="galaxy-item-symbol grid size-8 shrink-0 place-items-center rounded-lg sm:size-9" style={{ "--galaxy-item": item.color } as CSSProperties}>
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-extrabold leading-snug sm:text-sm">{item[language]}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                  {plot ? `${t.site} ${number.format(plot)}` : rewardRequirement(reward, t, number)}
                </span>
              </span>
              {!reward.unlocked && <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
              {plot && <Check aria-hidden="true" className="size-3.5 shrink-0 text-primary" />}
            </button>
          </li>;
        })}
      </ul>
      <p className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">{t.progress}</p>
      <p className="mt-1.5 text-xs font-bold text-foreground">{number.format(world.studyDays)} {t.days}</p>
      <button type="button" onClick={onStudy} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 text-sm font-bold text-primary hover:bg-primary/10">
        <Clock3 aria-hidden="true" className="size-4" />{t.study}
      </button>
    </aside>

    <section className="min-w-0 rounded-[1.6rem] border border-border bg-card p-4 shadow-sm sm:p-5 lg:col-start-1 lg:row-start-2" aria-labelledby="galaxy-sites">
      <h2 id="galaxy-sites" className="flex items-center gap-2 text-lg font-black"><MapPin aria-hidden="true" className="size-5 text-primary" />{t.sites}</h2>
      <div className="mt-3 grid grid-cols-4 gap-2 xl:grid-cols-8">
        {GALAXY_PLOTS.map(({ id }) => {
          const item = itemAtPlot(world.placements, id);
          const active = id === selectedPlot;
          return <button type="button" key={id} disabled={save.isPending} aria-pressed={active}
            aria-label={`${t.site} ${number.format(id)} · ${item ? GALAXY_ITEMS[item][language] : t.empty}`}
            onClick={() => chooseSite(id)}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border text-sm font-black transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary/60"}`}>
            {item ? <Box aria-hidden="true" className="size-3.5" /> : <span aria-hidden="true" className="size-2 rounded-full border border-current opacity-60" />}
            <bdi>{number.format(id)}</bdi>
          </button>;
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {selectedItem && <>
          <button type="button" disabled={!canPlace} onClick={() => selectedPlot && save.mutate({ item: selectedItem, plot: selectedPlot })}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-extrabold text-primary-foreground hover:brightness-110 disabled:opacity-50">
            {save.isPending ? <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : <Construction aria-hidden="true" className="size-4" />}
            {itemPosition ? t.move : t.place}
          </button>
          {itemPosition && <button type="button" disabled={save.isPending} onClick={() => save.mutate({ item: selectedItem, plot: 0 })}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm font-bold hover:bg-secondary disabled:opacity-50">
            <PackageOpen aria-hidden="true" className="size-4" />{t.store}
          </button>}
        </>}
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {save.isSuccess && <p role="status" className="mt-2 text-xs font-bold text-primary">{t.saved}</p>}
      {save.isError && <p role="alert" className="mt-2 text-xs font-semibold text-destructive">{save.error.message === "galaxy_plot_occupied" ? t.occupied : t.saveError}</p>}
    </section>
  </div>;
}

export default function StudyGalaxy({ language, userId, accountLoading, onStudy, onBack }: StateProps & {
  userId: string | null;
  accountLoading: boolean;
  onBack: () => void;
}) {
  const t = copy[language];
  const Back = language === "ar" ? ArrowRight : ArrowLeft;
  return <main dir={language === "ar" ? "rtl" : "ltr"} className="mx-auto min-h-dvh w-full max-w-6xl px-3 pb-28 pt-5 text-foreground sm:px-6 sm:pt-8">
    <header className="mb-4 flex items-center gap-3 sm:mb-5">
      <button type="button" onClick={onBack} aria-label={t.back} className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-card hover:bg-secondary"><Back aria-hidden="true" className="size-5" /></button>
      <Orbit aria-hidden="true" className="size-6 shrink-0 text-primary" />
      <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{t.title}</h1>
    </header>
    {userId ? <WorldBuilder key={userId} account={userId} language={language} onStudy={onStudy} /> :
      <p role="status" className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">{accountLoading ? t.opening : t.signIn}</p>}
  </main>;
}
