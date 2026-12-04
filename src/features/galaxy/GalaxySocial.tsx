import { useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BookHeart, Check, Globe2, Leaf, Loader2, LockKeyhole, Orbit, Search, Star, Users } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { colonyStage, GALAXY_BIOMES, GALAXY_ITEMS, type GalaxyItem } from "./catalog";
import { PlanetExplorer } from "./PlanetExplorer";
import { galaxySocial, type GalaxyGuestbook, type GalaxyStamp, type GalaxyVisibility, type GalaxyVisit } from "./repository";

const STAMPS = {
  star: { Icon: Star, en: "Star", ar: "نجمة" },
  orbit: { Icon: Orbit, en: "Orbit", ar: "مدار" },
  leaf: { Icon: Leaf, en: "Leaf", ar: "ورقة" },
} as const;
const VISIBILITY = [
  { id: "private", Icon: LockKeyhole, en: "Only me", ar: "بس آني" },
  { id: "friends", Icon: Users, en: "My friends", ar: "أصدقائي" },
  { id: "public", Icon: Globe2, en: "Galaxy", ar: "المجرة" },
] as const;

const copy = {
  en: {
    explore: "Explore planets", field: "Find a planet by owner", search: "Search", loading: "Opening the galaxy…",
    noWorlds: "No visitable planets found.", student: "Student", friends: "Friend", visit: "Visit",
    visitBack: "Back to explore", orbitOf: "Planet of ", closed: "This planet is unavailable or its owner changed who can visit.",
    book: "Guestbook", leaveStamp: "Leave a visitor stamp", chooseStamp: "Choose one stamp for this planet today.",
    stamped: "Your stamp is in their guestbook.", failed: "Could not save your change. Try again.",
    visitors: "Who can visit?", shareHelp: "Friends mode lets people you’ve added visit. Galaxy mode opens your planet to signed-in students.",
    privacySaved: "Visit settings saved.", noVisitors: "No visitor stamps yet.", needPlanet: "Open My planet first to claim your world.",
    buildings: "Built on this planet", noBuildings: "The first building is on its way.",
    service: "Galaxy visits are still being set up.", retry: "Try again",
  },
  ar: {
    explore: "استكشف الكواكب", field: "ابحث باسم صاحب الكوكب", search: "ابحث", loading: "دا نفتح المجرة…",
    noWorlds: "حالياً ماكو كواكب متاحة بهاي النتيجة.", student: "طالب", friends: "صديق", visit: "زُر الكوكب",
    visitBack: "رجوع للاستكشاف", orbitOf: "كوكب ", closed: "الكوكب غير متاح أو صاحبه غيّر إعدادات الزيارة.",
    book: "دفتر الزوّار", leaveStamp: "اترك ختم زيارة", chooseStamp: "اختار ختم واحد لهذا الكوكب اليوم.",
    stamped: "ختمك صار بدفتر الزوّار.", failed: "تعذّر حفظ التغيير. جرّب مرة ثانية.",
    visitors: "منو يگدر يزورك؟", shareHelp: "وضع الأصدقاء يسمح للي ضايفهم. وضع المجرة يفتح الكوكب للطلاب المسجّلين.",
    privacySaved: "انحفظت إعدادات الزيارة.", noVisitors: "بعد ماكو أختام زوّار.", needPlanet: "افتح كوكبي أولاً حتى تستلم كوكبك.",
    buildings: "مباني الكوكب", noBuildings: "بعده ينتظر أول بناء.",
    service: "زيارات المجرة دا تتهيأ.", retry: "حاول مرة ثانية",
  },
} as const;

type Props = { account: string; language: AppLanguage };
type Labels = (typeof copy)[AppLanguage];

function Loading({ t }: { t: Labels }) {
  return <p role="status" className="flex min-h-40 items-center justify-center gap-2 text-sm text-muted-foreground">
    <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />{t.loading}
  </p>;
}

function QueryError({ t, error, retry }: { t: Labels; error: Error | null; retry: () => void }) {
  return <div className="rounded-2xl border border-border bg-card p-5 text-center">
    <p role="alert" className="text-sm font-semibold">{error?.message === "galaxy_not_deployed" ? t.service : t.closed}</p>
    <button type="button" className="mt-2 min-h-11 rounded-xl border border-border px-4 text-sm font-bold hover:bg-secondary" onClick={retry}>{t.retry}</button>
  </div>;
}

export function GalaxyDiscover({ account, language, onVisit }: Props & { onVisit: (target: string) => void }) {
  const t = copy[language];
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const worlds = useQuery({
    queryKey: ["galaxy-discover", account, filter],
    queryFn: () => galaxySocial(account, "discover", { _value: filter }),
    gcTime: 0,
    retry: false,
  });
  return <section className="min-w-0" aria-labelledby="galaxy-discovery">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 id="galaxy-discovery" className="text-xl font-black">{t.explore}</h2>
      <form role="search" className="flex w-full min-w-0 gap-2 sm:w-auto" onSubmit={event => { event.preventDefault(); setFilter(search.trim()); }}>
        <input type="search" aria-label={t.field} placeholder={t.field} maxLength={60} value={search} onChange={event => setSearch(event.target.value)}
          className="min-h-11 w-full min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-sm sm:w-60" />
        <button type="submit" className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground">
          <Search aria-hidden="true" className="size-4" />{t.search}
        </button>
      </form>
    </div>
    {worlds.isPending ? <Loading t={t} /> : worlds.isError ? <QueryError t={t} error={worlds.error} retry={() => void worlds.refetch()} /> :
      worlds.data.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {worlds.data.map(world => {
          const biome = GALAXY_BIOMES[world.biome];
          return <button key={world.id} type="button" onClick={() => onVisit(world.id)}
            className="galaxy-destination flex min-h-28 min-w-0 items-center gap-3 rounded-[1.45rem] border p-3 text-start sm:p-4"
            style={{ "--galaxy-atmosphere": biome.glow, "--galaxy-planet-surface": biome.water } as CSSProperties}>
            <span aria-hidden="true" className="galaxy-destination-orb size-14 shrink-0 sm:size-16" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-black" dir="auto">{world.name ?? t.student}</span>
              <span className="mt-0.5 block text-xs font-semibold text-slate-200">{biome[language]} · {colonyStage(world.buildings)[language]}</span>
              {world.friend && <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-sky-200"><Users aria-hidden="true" className="size-3" />{t.friends}</span>}
            </span>
            <span className="shrink-0 rounded-full bg-slate-950/45 px-2 py-1 text-[11px] font-extrabold">{t.visit}</span>
          </button>;
        })}
      </div> : <p className="rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">{t.noWorlds}</p>}
  </section>;
}

export function GalaxyVisitPanel({ account, target, language, onExit }: Props & { target: string; onExit: () => void }) {
  const t = copy[language];
  const Back = language === "ar" ? ArrowRight : ArrowLeft;
  const cache = useQueryClient();
  const key = ["galaxy-visit", account, target] as const;
  const visit = useQuery({ queryKey: key, queryFn: () => galaxySocial(account, "visit", { _target: target }), gcTime: 0, retry: false });
  const stamp = useMutation({
    mutationFn: (value: GalaxyStamp) => galaxySocial(account, "stamp", { _target: target, _value: value }),
    onMutate: () => cache.cancelQueries({ queryKey: key }),
    onSuccess: value => cache.setQueryData<GalaxyVisit>(key, old => old && ({ ...old, stamp: value })),
    onError: error => {
      if (error.message === "galaxy_world_unavailable") void cache.invalidateQueries({ queryKey: key });
    },
  });

  return <div>
    <button type="button" onClick={onExit} className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-bold hover:bg-secondary">
      <Back aria-hidden="true" className="size-4" />{t.visitBack}
    </button>
    {visit.isPending ? <Loading t={t} /> : visit.isError ? <QueryError t={t} error={visit.error} retry={() => void visit.refetch()} /> :
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(17rem,1fr)]">
        <PlanetExplorer world={visit.data} account={account} language={language} caption={`${t.orbitOf}${visit.data.name ?? t.student}`} />
        <aside className="space-y-4">
          <section className="rounded-[1.45rem] border border-border bg-card p-4 sm:p-5" aria-labelledby="galaxy-stamp-heading">
            <h2 id="galaxy-stamp-heading" className="flex items-center gap-2 text-lg font-black"><BookHeart aria-hidden="true" className="size-5 text-primary" />{t.leaveStamp}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{t.chooseStamp}</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(Object.keys(STAMPS) as GalaxyStamp[]).map(value => {
                const { Icon, [language]: label } = STAMPS[value];
                const active = visit.data.stamp === value;
                return <button key={value} type="button" aria-pressed={active} disabled={stamp.isPending} onClick={() => stamp.mutate(value)}
                  className={`flex min-h-[3.4rem] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border p-1 text-xs font-bold ${active ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:border-primary/70"}`}>
                  <Icon aria-hidden="true" className="size-4" />{label}
                </button>;
              })}
            </div>
            {stamp.isSuccess && <p role="status" className="mt-2 text-xs font-bold text-primary">{t.stamped}</p>}
            {stamp.isError && <p role="alert" className="mt-2 text-xs font-semibold text-destructive">{t.failed}</p>}
          </section>
          <section className="rounded-[1.45rem] border border-border bg-card p-4 sm:p-5" aria-labelledby="galaxy-visited-buildings">
            <h2 id="galaxy-visited-buildings" className="text-lg font-black">{t.buildings}</h2>
            {Object.keys(visit.data.placements).length ? <ul className="mt-2 space-y-2">
              {(Object.keys(visit.data.placements) as GalaxyItem[]).map(item => {
                const { icon: Icon } = GALAXY_ITEMS[item];
                return <li key={item} className="flex items-center gap-2 rounded-lg bg-background px-2.5 py-2 text-sm font-semibold"><Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />{GALAXY_ITEMS[item][language]}</li>;
              })}
            </ul> : <p className="mt-2 text-sm text-muted-foreground">{t.noBuildings}</p>}
          </section>
        </aside>
      </div>}
  </div>;
}

export function GalaxyGuestbookPanel({ account, language }: Props) {
  const t = copy[language];
  const cache = useQueryClient();
  const key = ["galaxy-guestbook", account] as const;
  const book = useQuery({ queryKey: key, queryFn: () => galaxySocial(account, "guestbook", {}), retry: false });
  const change = useMutation({
    mutationFn: (value: GalaxyVisibility) => galaxySocial(account, "visibility", { _value: value }),
    onMutate: () => cache.cancelQueries({ queryKey: key }),
    onSuccess: visibility => cache.setQueryData<GalaxyGuestbook>(key, old => old && ({ ...old, visibility })),
  });
  if (book.isPending) return <Loading t={t} />;
  if (book.isError) return <QueryError t={t} error={book.error} retry={() => void book.refetch()} />;

  const date = new Intl.DateTimeFormat(language === "ar" ? "ar-IQ" : "en", { dateStyle: "medium", timeZone: "Asia/Baghdad" });
  return <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(16rem,1fr)]">
    <section className="rounded-[1.45rem] border border-border bg-card p-4 sm:p-5" aria-labelledby="galaxy-guestbook">
      <h2 id="galaxy-guestbook" className="flex items-center gap-2 text-lg font-black"><BookHeart aria-hidden="true" className="size-5 text-primary" />{t.book}</h2>
      {book.data.entries.length ? <ul className="mt-4 space-y-2">
        {book.data.entries.map((entry, index) => {
          const { Icon, [language]: label } = STAMPS[entry.stamp];
          return <li key={`${entry.at}-${index}`} className="flex items-center gap-3 rounded-xl border border-border bg-background p-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Icon aria-hidden="true" className="size-4" /></span>
            <div className="min-w-0 flex-1"><p dir="auto" className="truncate text-sm font-extrabold">{entry.name ?? t.student}</p><p className="text-xs text-muted-foreground">{label}</p></div>
            <time dateTime={entry.at} className="text-xs text-muted-foreground">{date.format(new Date(entry.at))}</time>
          </li>;
        })}
      </ul> : <p className="mt-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t.noVisitors}</p>}
    </section>

    <section className="rounded-[1.45rem] border border-border bg-card p-4 sm:p-5" aria-labelledby="galaxy-privacy">
      <h2 id="galaxy-privacy" className="text-lg font-black">{t.visitors}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{book.data.visibility === null ? t.needPlanet : t.shareHelp}</p>
      {book.data.visibility !== null && <div className="mt-3 space-y-2">
        {VISIBILITY.map(({ id, Icon, [language]: label }) => <button key={id} type="button" aria-pressed={book.data.visibility === id} disabled={change.isPending}
          onClick={() => book.data.visibility !== id && change.mutate(id)}
          className={`flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 text-start text-sm font-bold ${book.data.visibility === id ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:border-primary/70"}`}>
          <Icon aria-hidden="true" className="size-4" />{label}
          {book.data.visibility === id && <Check aria-hidden="true" className="ms-auto size-4" />}
        </button>)}
      </div>}
      {change.isSuccess && <p role="status" className="mt-2 text-xs font-bold text-primary">{t.privacySaved}</p>}
      {change.isError && <p role="alert" className="mt-2 text-xs font-semibold text-destructive">{t.failed}</p>}
    </section>
  </div>;
}
