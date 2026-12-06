import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BookHeart, Box, Check, Construction, Globe2, Loader2, LockKeyhole, MapPin, Orbit, PackageOpen, RotateCcw, Sparkles, Rocket } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { colonyStage, GALAXY_ITEMS, GALAXY_SURVIVAL, GALAXY_PLOTS, itemAtPlot, type GalaxyItem, type GalaxyPlot } from "@/features/galaxy/catalog";
import { getGalaxyWorld, type GalaxyPlacement, type GalaxyReward } from "@/features/galaxy/repository";
import { PlanetExplorer } from "@/features/galaxy/PlanetExplorer";
import { GalaxyDiscover, GalaxyGuestbookPanel, GalaxyVisitPanel } from "@/features/galaxy/GalaxySocial";
import { colonyResources } from "@/features/galaxy/survival";
import { ColonyDashboard } from "@/features/galaxy/ColonyDashboard";
import { baghdadDay, missionProgress } from "@/features/galaxy/missions";
import { getGalaxyStudySessions } from "@/features/galaxy/missionRepository";
import { GalaxyMissions } from "@/features/galaxy/GalaxyMissions";
import { GalaxyShop, type ShopTab } from "@/features/galaxy/GalaxyShop";
import { galaxyShop } from "@/features/galaxy/shopRepository";
import type { DecorItem, ShopAction } from "@/features/galaxy/shop";
import "./StudyGalaxy.css";

const GALAXY_TABS = [
  { id: "world", Icon: Orbit, ar: "كوكبي", en: "My planet" },
  { id: "discover", Icon: Globe2, ar: "استكشف", en: "Explore" },
  { id: "guestbook", Icon: BookHeart, ar: "دفتر الزوّار", en: "Guestbook" },
] as const;

const copy = {
  en: {
    title: "Study Galaxy", back: "Back", world: "Your planet", collection: "Collection",
    opening: "Opening your world…", retry: "Try again", unavailable: "Your planet could not load.",
    setup: "Galaxy is still being set up. Try again later.", signIn: "Sign in to open your planet.",
    study: "Start a study session", earned: "collected", minutes: "min studied", days: "study days",
    sites: "Build sites", empty: "Empty", site: "Site", placing: "Choose an item from your collection.",
    chooseSite: "Choose an empty site to build.", occupied: "This site is occupied. Choose another.",
    alreadyPlaced: "This item is already on this site.", place: "Build here", move: "Move here", store: "Return to collection",
    saved: "Planet saved.", saveError: "Could not save this change. Try again.",
    progress: "Items unlock from saved sessions. A study day counts after five minutes.",
    nextReward: "Next unlocks", allRewards: "All buildings unlocked", allRewardsHint: "Place your collection and grow your space city.", minutesLeft: "study minutes left", daysLeft: "study days left", remaining: "Progress towards", checkingRewards: "Your rewards are being checked. Refresh your planet.", refreshRewards: "Refresh progress",
    nextStage: "Next stage", buildings: "buildings placed", starter: "Starter item", totalMinutes: "total study minutes", totalDays: "study days",
  },
  ar: {
    title: "مجرة تميّزك", back: "رجوع", world: "كوكبك", collection: "المجموعة",
    opening: "دا نفتح كوكبك…", retry: "حاول مرة ثانية", unavailable: "تعذّر فتح كوكبك.",
    setup: "المجرة دا تتهيأ. جرّب بعدين.", signIn: "سجّل دخولك حتى تفتح كوكبك.",
    study: "ابدأ جلسة دراسة", earned: "من المجموعة", minutes: "دقيقة دراسة", days: "أيام دراسة",
    sites: "مواقع البناء", empty: "فارغ", site: "موقع", placing: "اختار قطعة من مجموعتك.",
    chooseSite: "اختار موقع فارغ حتى تبني.", occupied: "هذا الموقع مشغول. اختار غيره.",
    alreadyPlaced: "هاي القطعة موجودة بنفس الموقع.", place: "ابنِ هنا", move: "انقل لهنا", store: "رجّع للمجموعة",
    saved: "انحفظ كوكبك.", saveError: "تعذّر حفظ التغيير. جرّب مرة ثانية.",
    progress: "القطع تنفتح من الجلسات المحفوظة. يوم الدراسة ينحسب بعد خمس دقايق.",
    nextReward: "أهدافك القادمة", allRewards: "فتحت كل المباني", allRewardsHint: "رتّب مبانيك وطوّر مدينتك الفضائية.", minutesLeft: "دقيقة دراسة متبقية", daysLeft: "يوم دراسة متبقي", remaining: "التقدّم نحو", checkingRewards: "دا نتحقق من المكافآت. حدّث تقدّم كوكبك.", refreshRewards: "حدّث التقدّم",
    nextStage: "المرحلة الجاية", buildings: "مباني على الكوكب", starter: "قطعة البداية", totalMinutes: "دقيقة دراسة بالمجموع", totalDays: "أيام دراسة",
  },
} as const;

type Labels = (typeof copy)[AppLanguage];
type StateProps = { language: AppLanguage; onStudy: () => void };

function rewardRequirement(item: GalaxyReward, t: Labels, number: Intl.NumberFormat) {
  const requirements = [];
  if (item.minutes) requirements.push(`${number.format(item.minutes)} ${t.totalMinutes}`);
  if (item.days) requirements.push(`${number.format(item.days)} ${t.totalDays}`);
  return requirements.join(" · ") || t.starter;
}

function WorldBuilder({ account, language, onStudy, onTravel, onCommunicate }: StateProps & { account: string; onTravel: () => void; onCommunicate: () => void }) {
  const t = copy[language];
  const number = new Intl.NumberFormat(language === "ar" ? "ar-IQ" : "en");
  const queryClient = useQueryClient();
  const key = ["study-galaxy", account] as const;
  const worldQuery = useQuery({ queryKey: key, queryFn: () => getGalaxyWorld(account), retry: false });
  const [day, setDay] = useState(() => baghdadDay(new Date()));
  useEffect(() => {
    const tick = () => setDay(baghdadDay(new Date()));
    const timer = window.setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", tick); };
  }, []);
  const missionsQuery = useQuery({ queryKey: ["galaxy-study-history", account, day], queryFn: () => getGalaxyStudySessions(account), staleTime: 30000, refetchOnWindowFocus: "always", retry: false });
  const progress = useMemo(() => missionsQuery.data ? missionProgress(missionsQuery.data, day) : undefined, [missionsQuery.data, day]);
  const [selectedItem, setSelectedItem] = useState<GalaxyItem | null>(null);
  const [selectedPlot, setSelectedPlot] = useState<GalaxyPlot | null>(null);
  const [showSurvey, setShowSurvey] = useState(false);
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
  const shopKey = ["galaxy-shop", account] as const;
  const shopQuery = useQuery({ queryKey: shopKey, queryFn: () => galaxyShop(account), enabled: !!worldQuery.data, retry: false });
  const [decorSlot, setDecorSlot] = useState<number | null>(null);
  const [previewDecor, setPreviewDecor] = useState<DecorItem | null>(null);
  const shopMutation = useMutation({
    mutationFn: (action: ShopAction) => galaxyShop(account, action),
    onMutate: () => queryClient.cancelQueries({ queryKey: shopKey }),
    onSuccess: (state, action) => {
      queryClient.setQueryData(shopKey, state);
      if (action.action === "decorate") setPreviewDecor(null);
      if (action.action === "move") setDecorSlot(action.target ?? null);
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: () => { void queryClient.invalidateQueries({ queryKey: shopKey }); },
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

  const resources = colonyResources(world.studySeconds, world.placements, progress, shopQuery.data?.upgrades);
  const unlocked = world.items.filter(item => item.unlocked);
  const collected = unlocked.length;
  const buildings = Object.keys(world.placements).length;
  const nextStage = [1, 2, 5].find(threshold => buildings < threshold);
  const locked = world.items.filter(item => !item.unlocked);
  // Separate time and day milestones: neither type hides the other's next goal.
  const nextMinutes = locked.filter(item => item.minutes > 0 && world.studySeconds < item.minutes * 60)
    .sort((a, b) => a.minutes - b.minutes)[0];
  const nextDays = locked.filter(item => item.days > world.studyDays)
    .sort((a, b) => a.days - b.days)[0];
  const nextRewards: { reward: GalaxyReward; byDays: boolean }[] = [];
  if (nextMinutes) nextRewards.push({ reward: nextMinutes, byDays: false });
  if (nextDays) nextRewards.push({ reward: nextDays, byDays: true });
  const itemPosition = selectedItem ? world.placements[selectedItem] : undefined;
  const occupying = selectedPlot ? itemAtPlot(world.placements, selectedPlot) : undefined;
  const occupied = occupying !== undefined && occupying !== selectedItem;
  const sameSite = selectedPlot !== null && selectedPlot === itemPosition;
  const canPlace = selectedItem && selectedPlot && !occupied && !sameSite && !save.isPending;
  const hint = !selectedItem ? t.placing : !selectedPlot ? t.chooseSite : occupied ? t.occupied : sameSite ? t.alreadyPlaced : null;
  const chooseSite = (plot: GalaxyPlot) => {
    if (!save.isPending) {
      save.reset();
      setPreviewDecor(null);
      setSelectedPlot(plot);
    }
  };
  const chooseItem = (item: GalaxyItem) => {
    if (save.isPending) return;
    save.reset();
    setPreviewDecor(null);
    setSelectedItem(item);
    const placed = world.placements[item];
    setSelectedPlot(current => placed ?? (current && !itemAtPlot(world.placements, current) ? current
      : item === "beacon" && !itemAtPlot(world.placements, 7) ? 7 : null));
  };
  const chooseDecorSite = (slot: number) => {
    if (shopMutation.isPending) return;
    shopMutation.reset();
    setDecorSlot(slot);
    if (shopQuery.data?.decor[slot]) setPreviewDecor(null);
  };
  const chooseDecoration = (item: DecorItem | null) => {
    if (shopMutation.isPending) return;
    shopMutation.reset();
    setPreviewDecor(item);
    if (item) setSelectedPlot(null);
  };

  const sitePicker = <>
    <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label={t.sites}>
      {GALAXY_PLOTS.map(({ id }) => {
        const item = itemAtPlot(world.placements, id);
        const active = id === selectedPlot;
        return <button type="button" key={id} disabled={save.isPending} aria-pressed={active}
          aria-label={t.site + " " + number.format(id) + " · " + (item ? GALAXY_ITEMS[item][language] : t.empty)}
          onClick={() => chooseSite(id)} className="galaxy-build-site">
          {item ? <Box aria-hidden="true" className="size-3.5" /> : <span aria-hidden="true" className="size-2 rounded-full border border-current opacity-60" />}
          <bdi>{number.format(id)}</bdi>
        </button>;
      })}
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {selectedItem && <>
        <button type="button" disabled={!canPlace} onClick={() => selectedPlot && save.mutate({ item: selectedItem, plot: selectedPlot })}
          className="galaxy-confirm-build inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-extrabold disabled:opacity-50">
          {save.isPending ? <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : <Construction aria-hidden="true" className="size-4" />}
          {itemPosition ? t.move : t.place}
        </button>
        {itemPosition && <button type="button" disabled={save.isPending} onClick={() => save.mutate({ item: selectedItem, plot: 0 })}
          className="galaxy-build-site px-3 text-xs">
          <PackageOpen aria-hidden="true" className="size-4" />{t.store}
        </button>}
      </>}
      {hint && <p className="text-xs opacity-85">{hint}</p>}
    </div>
    {save.isSuccess && <p role="status" className="mt-2 text-xs font-bold">{t.saved}</p>}
    {save.isError && <p role="alert" className="mt-2 text-xs font-bold">{save.error.message === "galaxy_plot_occupied" ? t.occupied : t.saveError}</p>}
  </>;

  const buildPanel = <>
    <h3 className="text-sm font-black">{t.collection}</h3>
    <div className="mt-2 grid grid-cols-2 gap-2">
      {unlocked.map(({ id }) => {
        const item = GALAXY_ITEMS[id], Icon = item.icon;
        return <button type="button" key={id} disabled={save.isPending} aria-pressed={id === selectedItem}
          onClick={() => chooseItem(id)} className="galaxy-build-site justify-start px-2 text-start text-xs">
          <Icon aria-hidden="true" className="size-4 shrink-0" style={{ color: item.color }} />
          {item[language]}
        </button>;
      })}
    </div>
    {selectedItem && <p className="mt-3 text-xs leading-relaxed text-slate-200">{GALAXY_SURVIVAL[selectedItem][language].importance}</p>}
    {sitePicker}
  </>;

  const shopPanel = (onViewPreview?: () => void, initialTab?: ShopTab) => <>
    {shopQuery.data ? <GalaxyShop state={shopQuery.data} world={world} language={language} busy={shopMutation.isPending}
      onAction={action => shopMutation.mutate(action)} selectedSlot={decorSlot} onSelectSlot={chooseDecorSite}
      previewDecor={previewDecor} onPreviewDecor={chooseDecoration} onViewPreview={onViewPreview} initialTab={initialTab} />
    : <p className="rounded-xl border border-border p-3 text-xs text-muted-foreground">
      {shopQuery.isError ? language === "ar" ? "متجر المجرة يحتاج تفعيل تحديث قاعدة البيانات أو إعادة المحاولة." : "Galaxy shop requires the database update or a retry."
        : language === "ar" ? "تحميل المتجر…" : "Loading shop…"}
      {shopQuery.isError && <button type="button" className="mt-2 block min-h-11 font-bold text-primary" onClick={() => void shopQuery.refetch()}>{t.retry}</button>}
    </p>}
    {shopMutation.isError && <p role="alert" className="mt-2 text-xs font-bold text-destructive">
      {shopMutation.error.message.includes("insufficient") ? language === "ar" ? "رصيد المجرة غير كافٍ." : "Not enough galaxy credits."
        : language === "ar" ? "تعذر تنفيذ العملية. حدّث المتجر وحاول مجدداً." : "Action failed. Refresh and retry."}
    </p>}
  </>;
  return <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,1fr)] lg:gap-5">
    <PlanetExplorer world={world} account={account} language={language} caption={t.world}
      selectedPlot={selectedPlot} onPlot={chooseSite} className="lg:col-span-2"
      resources={resources} decor={shopQuery.data?.decor} selectedDecorSlot={decorSlot} previewDecor={previewDecor}
      onDecorSlot={shopQuery.data ? chooseDecorSite : undefined} shopPanel={shopPanel}
      previewItem={selectedItem && selectedPlot && !occupying ? selectedItem : undefined} buildPanel={buildPanel}
      unlockedBuildings={unlocked.map(({ id }) => id)} onBuildItem={chooseItem} onStudy={onStudy} />

    <aside className="min-w-0 rounded-[1.6rem] border border-border bg-card p-4 shadow-sm sm:p-5 lg:col-start-2 lg:row-span-2 lg:row-start-2" aria-labelledby="galaxy-collection">
      <div className="flex items-center justify-between gap-3">
        <h2 id="galaxy-collection" className="flex items-center gap-2 text-lg font-black"><PackageOpen aria-hidden="true" className="size-5 text-primary" />{t.collection}</h2>
        <span className="min-w-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary"><bdi>{number.format(collected)} / {number.format(world.items.length)}</bdi> {t.earned}</span>
      </div>
      <div className="mt-3">{shopPanel()}</div>
      <div className="mt-3"><ColonyDashboard state={resources} placements={world.placements} language={language} onTravel={onTravel} onCommunicate={onCommunicate} onSurvey={() => setShowSurvey(value => !value)} /></div>
      <div className="mt-3">{progress ? <GalaxyMissions progress={progress} language={language} placements={world.placements} onStudy={onStudy}/> : <div className="rounded-xl border border-border p-3 text-xs text-muted-foreground">{missionsQuery.isError ? (language === "ar" ? "تعذر تحميل مهمات الدراسة." : "Could not load study missions.") : (language === "ar" ? "جاري تحميل مهمات الدراسة…" : "Loading study missions…")}{missionsQuery.isError && <button type="button" className="mt-2 block font-bold text-primary" onClick={() => void missionsQuery.refetch()}>{t.retry}</button>}</div>}</div>
      {showSurvey && resources.active.telescope && <section className="mt-3 rounded-xl border border-sky-500/40 bg-background p-3"><h3 className="text-sm font-black">{language === "ar" ? "نتائج مسح المواقع" : "Site survey results"}</h3><p className="mt-1 text-xs text-muted-foreground">{language === "ar" ? "اختار موقعاً من نتائج المسح لتحديده على الكوكب." : "Select a surveyed site to highlight it on the planet."}</p><div className="mt-2 grid grid-cols-2 gap-2">{GALAXY_PLOTS.map(plot => {const id = itemAtPlot(world.placements, plot.id); return <button type="button" key={plot.id} onClick={() => chooseSite(plot.id)} className="min-h-11 rounded-lg border border-border p-2 text-start text-xs hover:bg-secondary"><bdi>{plot.id}</bdi> · {id ? GALAXY_ITEMS[id][language] : language === "ar" ? "متاح" : "Available"}<span className="mt-1 block text-[10px] text-muted-foreground" dir="ltr">X {plot.x} · Z {plot.z}</span></button>;})}</div></section>}
      {nextStage && <div className="mt-3 rounded-xl border border-border bg-background p-2.5">
        <p className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold">
          <span>{t.nextStage} · {colonyStage(nextStage)[language]}</span>
          <span className="text-muted-foreground"><bdi>{number.format(buildings)} / {number.format(nextStage)}</bdi> {t.buildings}</span>
        </p>
        <progress aria-label={t.nextStage} value={buildings} max={nextStage}
          className="galaxy-colony-progress mt-2 block h-1.5 w-full overflow-hidden rounded-full" />
      </div>}
      <section className="mt-3 rounded-2xl border border-sky-400/25 bg-gradient-to-br from-[#162745] via-[#203C68] to-[#303B72] p-3 text-white shadow-sm" aria-labelledby="galaxy-next-rewards">
        <h3 id="galaxy-next-rewards" className="flex items-center gap-2 text-sm font-black"><Sparkles aria-hidden="true" className="size-4 text-sky-200"/>{t.nextReward}</h3>
        {nextRewards.length ? <div className="mt-3 space-y-3">
          {nextRewards.map(({ reward, byDays }) => {
            const item = GALAXY_ITEMS[reward.id], Icon = item.icon;
            const target = byDays ? reward.days : reward.minutes * 60;
            const current = Math.min(target, byDays ? world.studyDays : world.studySeconds);
            const left = byDays ? target - current : Math.ceil((target - current) / 60);
            const percent = target > 0 ? Math.floor(current / target * 100) : 100;
            return <div key={`${reward.id}-${byDays ? "days" : "minutes"}`} className="rounded-xl border border-white/15 bg-black/15 p-2.5">
              <div className="flex items-center gap-2.5">
                <span className="galaxy-item-symbol grid size-10 shrink-0 place-items-center rounded-xl" style={{ "--galaxy-item": item.color } as CSSProperties}><Icon aria-hidden="true" className="size-5"/></span>
                <div className="min-w-0 flex-1"><p className="text-sm font-black">{item[language]}</p><p className="mt-0.5 text-[11px] text-sky-100">{number.format(left)} {byDays ? t.daysLeft : t.minutesLeft}</p></div>
                <span className="shrink-0 text-xs font-black tabular-nums text-sky-100"><bdi>{number.format(percent)}%</bdi></span>
              </div>
              <progress aria-label={`${t.remaining} ${item[language]}`} value={current} max={target} className="galaxy-colony-progress mt-2.5 block h-1.5 w-full overflow-hidden rounded-full" />
            </div>;
          })}
        </div> : locked.length === 0 ? <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 p-3"><Rocket aria-hidden="true" className="size-6 shrink-0 text-amber-200"/><div><p className="text-sm font-black">{t.allRewards}</p><p className="mt-0.5 text-xs text-sky-100">{t.allRewardsHint}</p></div></div> : <div className="mt-3 rounded-xl bg-white/10 p-3"><p className="text-xs text-sky-100">{t.checkingRewards}</p><button type="button" disabled={worldQuery.isFetching || save.isPending} onClick={() => void worldQuery.refetch()} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 px-3 text-xs font-bold disabled:opacity-50"><RotateCcw aria-hidden="true" className={`size-4 ${worldQuery.isFetching ? "motion-safe:animate-spin" : ""}`}/>{t.refreshRewards}</button></div>}
      </section>
      <ul className="mt-4 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 lg:grid-cols-1" aria-labelledby="galaxy-collection">
        {world.items.map(reward => {
          const item = GALAXY_ITEMS[reward.id];
          const Icon = item.icon;
          const plot = world.placements[reward.id];
          const selected = reward.id === selectedItem;
          const survival = GALAXY_SURVIVAL[reward.id][language];
          return <li key={reward.id} className={`min-w-0 overflow-hidden rounded-2xl border ${plot ? "border-emerald-500/60" : reward.unlocked ? "border-sky-500/60" : "border-border"}`} >
            <button type="button" disabled={!reward.unlocked || save.isPending} aria-pressed={selected}
              onClick={() => chooseItem(reward.id)}
              className={`flex min-h-[4.25rem] w-full min-w-0 items-center gap-2 px-2.5 py-2 text-start transition-colors sm:px-3 ${selected ? "bg-primary/10 ring-inset ring-1 ring-primary/50" : "bg-background enabled:hover:bg-secondary"}`}>
              <span className="galaxy-item-symbol grid size-8 shrink-0 place-items-center rounded-lg sm:size-9" style={{ "--galaxy-item": item.color } as CSSProperties}>
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-extrabold leading-snug sm:text-sm">{item[language]}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                  {plot ? `${t.site} ${number.format(plot)} · ${language === "ar" ? "مبني" : "Built"}` : reward.unlocked ? (language === "ar" ? "مفتوح للبناء" : "Unlocked to build") : rewardRequirement(reward, t, number)}
                </span>
              </span>
              {!reward.unlocked && <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
              {plot && <Check aria-hidden="true" className="size-3.5 shrink-0 text-primary" />}
            </button>
            <details className="border-t border-border bg-background px-2.5 py-2 text-xs">
              <summary className="cursor-pointer font-bold text-primary">{survival.role}</summary>
              <p className="mt-2 leading-relaxed text-muted-foreground">{survival.importance}</p>
              <p className="mt-2 font-semibold text-muted-foreground">{rewardRequirement(reward, t, number)}</p>
            </details>
          </li>;
        })}
      </ul>
      <p className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">{t.progress}</p>
      <p className="mt-1.5 text-xs font-bold text-foreground">{number.format(world.studyDays)} {t.days}</p>
    </aside>

    <section className="min-w-0 rounded-[1.6rem] border border-border bg-card p-4 shadow-sm sm:p-5 lg:col-start-1 lg:row-start-2" aria-labelledby="galaxy-sites">
      <h2 id="galaxy-sites" className="flex items-center gap-2 text-lg font-black"><MapPin aria-hidden="true" className="size-5 text-primary" />{t.sites}</h2>
      {sitePicker}
    </section>
  </div>;
}

function GalaxyAccount({ account, language, onStudy }: StateProps & { account: string }) {
  const [tab, setTab] = useState<(typeof GALAXY_TABS)[number]["id"]>("world");
  const [visiting, setVisiting] = useState<string | null>(null);
  return <>
    <nav aria-label={copy[language].title} className="mb-4 grid grid-cols-3 gap-1 rounded-2xl border border-border bg-card p-1 sm:mb-5 sm:w-fit">
      {GALAXY_TABS.map(({ id, Icon, ...label }) => <button key={id} type="button" aria-current={tab === id ? "page" : undefined}
        onClick={() => { setTab(id); setVisiting(null); }}
        className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold sm:px-4 sm:text-sm ${tab === id ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}>
        <Icon aria-hidden="true" className="size-4 shrink-0" />{label[language]}
      </button>)}
    </nav>
    {tab === "world" ? <WorldBuilder account={account} language={language} onStudy={onStudy} onTravel={() => { setVisiting(null); setTab("discover"); }} onCommunicate={() => setTab("guestbook")} /> :
      tab === "guestbook" ? <GalaxyGuestbookPanel account={account} language={language} /> :
        visiting ? <GalaxyVisitPanel key={visiting} account={account} language={language} target={visiting} onExit={() => setVisiting(null)} /> :
          <GalaxyDiscover account={account} language={language} onVisit={setVisiting} />}
  </>;
}

export default function StudyGalaxy({ language, userId, accountLoading, onStudy, onBack }: StateProps & {
  userId: string | null;
  accountLoading: boolean;
  onBack: () => void;
}) {
  const t = copy[language];
  const Back = language === "ar" ? ArrowRight : ArrowLeft;
  return <main dir={language === "ar" ? "rtl" : "ltr"} className="mx-auto min-h-dvh w-full max-w-7xl px-3 pb-10 pt-5 text-foreground sm:px-6 sm:pt-8">
    <header className="mb-4 flex items-center gap-3 sm:mb-5">
      <button type="button" onClick={onBack} aria-label={t.back} className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-card hover:bg-secondary"><Back aria-hidden="true" className="size-5" /></button>
      <Orbit aria-hidden="true" className="size-6 shrink-0 text-primary" />
      <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{t.title}</h1>
    </header>
    {userId ? <GalaxyAccount key={userId} account={userId} language={language} onStudy={onStudy} /> :
      <p role="status" className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">{accountLoading ? t.opening : t.signIn}</p>}
  </main>;
}
