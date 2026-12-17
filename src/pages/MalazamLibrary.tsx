import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Helmet } from "react-helmet-async";
import { AlertCircle, ArrowLeft, BookMarked, Bookmark, BookOpen, CheckCircle2, Download, FileText, FolderOpen, Loader2, LockKeyhole, RefreshCw, Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { invokeMalazamDownload } from "@/lib/malazamDownload";
import { downloadMalzamaPdf, fetchMalzamaPdf, startMalzamaDownload, validateMalzamaPdf } from "@/lib/malazamPdf";
import { getSavedMalzama, listSavedMalazam, removeSavedMalzama, saveMalzama, saveMalzamaPage, type MalzamaMetadata, type SavedMalzama } from "@/lib/savedMalazam";
import SeoHead from "@/components/SeoHead";
import { malzamaPath, parseMalzamaId } from "@/lib/malazamLinks";
import { SITE_URL } from "@/lib/siteUrl";
import {
  MALAZAM_SEO_CATEGORIES,
  getMalazamSeoCategory,
  getMalazamSeoItem,
} from "@/data/malazamSeo";

const loadReader = () => import("@/components/MalzamaReader");
const MalzamaReader = lazy(loadReader);
const CATALOG_PAGE_SIZE = 18;
const CATALOG_STALE_MS = 60_000;
const CATALOG_COLUMNS = "id, subject, topic, name, cover_path, library_section";
const SEARCH_MAX_LENGTH = 48;
const SEARCH_VARIANTS = ["اأإآٱ", "يىئ", "هة", "وؤ", ...Array.from("٠١٢٣٤٥٦٧٨٩", (digit, index) => `${digit}${index}`)];
type FileAction = "open" | "download" | "save";
type LibrarySection = "malazam" | "marked_book";
type Malzama = MalzamaMetadata & { library_section: LibrarySection };

type DownloadGate =
  | { type: "auth" }
  | { type: "telegram" }
  | { type: "error"; message: string };

const subjectName = (code: string) => MALAZAM_SEO_CATEGORIES.find((category) => category.slug === code)?.name ?? code;

function searchWords(value: string) {
  const cleaned = value.normalize("NFKC").toLowerCase().replace(/[ـً-ٰٟ]/gu, "").slice(0, SEARCH_MAX_LENGTH);
  return [...new Set(cleaned.match(/[\p{L}\p{N}]+/gu) ?? [])].join(" ");
}

function searchPatterns(words: string) {
  if (!words) return [];
  // Only letters and numbers from searchWords enter the PostgREST expression.
  return words.split(" ").map((word) => Array.from(word, (letter) => {
    const variants = SEARCH_VARIANTS.find((group) => group.includes(letter));
    const pattern = variants ? `[${variants}]` : letter;
    return /\p{Script=Arabic}/u.test(letter) ? `${pattern}[ـً-ٰٟ]*` : pattern;
  }).join(""));
}

async function responsePayload(data: unknown, error: unknown) {
  if (data && typeof data === "object") return data as Record<string, unknown>;
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try { return await context.clone().json() as Record<string, unknown>; } catch { /* ignore malformed error body */ }
  }
  return {} as Record<string, unknown>;
}

export default function MalazamLibrary({ onBack }: { onBack?: () => void } = {}) {
  const queryClient = useQueryClient();
  const [location, setLocation] = useState(() => onBack || typeof window === "undefined"
    ? "/malazam/"
    : window.location.pathname + window.location.search);
  const [pathname, search] = location.split("?");
  const dynamicItemId = parseMalzamaId(pathname);
  const slug = pathname.replace(/\/+$/, "").split("/")[2] ?? "";
  const requestedCategory = getMalazamSeoCategory(slug);
  const legacyItem = getMalazamSeoItem(slug);
  const activeSubject = requestedCategory?.slug ?? legacyItem?.subject ?? null;
  const requestedSection: LibrarySection = new URLSearchParams(search).get("section") === "marked-books" ? "marked_book" : "malazam";
  const [downloadId, setDownloadId] = useState<string | null>(null);
  const [gate, setGate] = useState<DownloadGate | null>(null);
  const [pendingItem, setPendingItem] = useState<MalzamaMetadata | null>(null);
  const [pendingAction, setPendingAction] = useState<FileAction>("download");
  const [userId, setUserId] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<SavedMalzama[]>([]);
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reader, setReader] = useState<{ item: MalzamaMetadata; blob: Blob; page: number } | null>(null);
  const [searchText, setSearchText] = useState("");
  const [settledSearch, setSettledSearch] = useState("");
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const currentOwner = useRef<string | null | undefined>(undefined);
  const words = searchWords(searchText);
  const catalogSearch = words ? settledSearch : "";
  const waitingForSearch = !dynamicItemId && !savedOnly && words !== catalogSearch;

  useEffect(() => {
    if (!waitingForSearch) return;
    const debounce = window.setTimeout(() => setSettledSearch(words), 250);
    return () => window.clearTimeout(debounce);
  }, [waitingForSearch, words]);

  const catalog = useInfiniteQuery({
    queryKey: ["malazam", "catalog", requestedSection, activeSubject, catalogSearch],
    enabled: !dynamicItemId && !savedOnly && !waitingForSearch,
    initialPageParam: 0,
    staleTime: CATALOG_STALE_MS,
    retry: false,
    queryFn: async ({ pageParam, signal }) => {
      let query = supabase.from("malazam").select(CATALOG_COLUMNS)
        .eq("is_published", true).eq("library_section", requestedSection)
        .order("sort_order").order("created_at", { ascending: false }).order("id")
        .range(pageParam, pageParam + CATALOG_PAGE_SIZE).abortSignal(signal);
      if (activeSubject) query = query.eq("subject", activeSubject);
      for (const pattern of searchPatterns(catalogSearch)) {
        query = query.or(`name.imatch."${pattern}",topic.imatch."${pattern}"`);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as Malzama[];
    },
    getNextPageParam: (lastPage, _pages, offset) => lastPage.length > CATALOG_PAGE_SIZE ? offset + CATALOG_PAGE_SIZE : undefined,
  });
  const detail = useQuery({
    queryKey: ["malazam", "file", dynamicItemId],
    enabled: !!dynamicItemId,
    staleTime: CATALOG_STALE_MS,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!dynamicItemId) return null;
      const { data, error } = await supabase.from("malazam").select(CATALOG_COLUMNS)
        .eq("id", dynamicItemId).eq("is_published", true).abortSignal(signal).maybeSingle();
      if (error) throw error;
      return (data ?? null) as Malzama | null;
    },
  });
  const detailItem = detail.data ?? null;
  const librarySection = detailItem?.library_section ?? requestedSection;
  const currentQuery = dynamicItemId ? detail : catalog;
  const items = useMemo(() => {
    const byId = new Map<string, Malzama>();
    for (const page of catalog.data?.pages ?? []) {
      for (const item of page.slice(0, CATALOG_PAGE_SIZE)) byId.set(item.id, item);
    }
    return [...byId.values()];
  }, [catalog.data]);

  useEffect(() => {
    if (onBack) return;
    const syncLocation = () => {
      setLocation(window.location.pathname + window.location.search);
      setSavedOnly(false);
    };
    window.addEventListener("popstate", syncLocation);
    return () => window.removeEventListener("popstate", syncLocation);
  }, [onBack]);

  const navigate = (href: string, scroll = true) => {
    if (href !== location) {
      if (!onBack) window.history.pushState(null, "", href);
      setLocation(href);
      setGate(null);
      setActionError("");
    }
    setSavedOnly(false);
    if (scroll) window.scrollTo({ top: 0 });
  };

  const follow = (event: MouseEvent<HTMLAnchorElement>, item?: MalzamaMetadata) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const listed = item && items.find((row) => row.id === item.id);
    if (listed) {
      queryClient.setQueryData(["malazam", "file", listed.id], listed, { updatedAt: catalog.dataUpdatedAt });
    }
    navigate(event.currentTarget.pathname + event.currentTarget.search);
  };

  const refreshSaved = useCallback(async (owner: string) => {
    if (currentOwner.current !== owner) return;
    setSavedLoading(true); setSavedError("");
    try { const records = await listSavedMalazam(owner); if (currentOwner.current === owner) setSavedItems(records); }
    catch { if (currentOwner.current === owner) setSavedError("تعذر قراءة المحفوظات على هذا الجهاز. تأكد من السماح بتخزين بيانات الموقع."); }
    finally { if (currentOwner.current === owner) setSavedLoading(false); }
  }, []);
  useEffect(() => {
    let active = true;
    const sync = (owner: string | null) => {
      if (!active || currentOwner.current === owner) return;
      currentOwner.current = owner;
      setUserId(owner); setSavedItems([]); setReader(null); setSavedLoading(false); setSavedError("");
    };
    void supabase.auth.getSession().then(({ data }) => sync(data.session?.user.id ?? null)).catch(() => sync(null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => sync(session?.user.id ?? null));
    return () => { active = false; currentOwner.current = undefined; subscription.unsubscribe(); };
  }, []);
  useEffect(() => { if (userId) void refreshSaved(userId); }, [userId, refreshSaved]);

  const isMarkedBooks = librarySection === "marked_book";
  const catalogTitle = isMarkedBooks
    ? activeSubject ? `الكتب المؤشّرة بتميّزك — ${subjectName(activeSubject)}` : "الكتب المؤشّرة بتميّزك"
    : requestedCategory?.title ?? "مكتبة ملازم السادس العلمي";
  const catalogDescription = isMarkedBooks
    ? `تصفّح الكتب المدرسية المؤشّرة من تميّزك${activeSubject ? ` لمادة ${subjectName(activeSubject)}` : " لجميع مواد السادس العلمي"}، واقرأها أو حمّلها بحسابك.`
    : requestedCategory?.description ?? "تصفح ملازم السادس العلمي 2027 لجميع المواد والأساتذة في العراق، واقرأ الملفات وحمّلها بحساب تميّزك.";
  const title = detailItem
    ? `${detailItem.name} ${subjectName(detailItem.subject)} PDF | تميزك`
    : legacyItem
    ? `${legacyItem.title} PDF | تميزك`
    : `${catalogTitle} PDF | تميزك`;
  const description = detailItem
    ? `تحميل ${detailItem.name} ضمن ${subjectName(detailItem.subject)} — ${detailItem.topic} لطلاب السادس العلمي بحساب تميّزك.`
    : legacyItem?.description ?? catalogDescription;
  const canonicalPath = detailItem ? malzamaPath(detailItem) : dynamicItemId ? pathname : slug ? `/malazam/${slug}/` : "/malazam/";

  const coverUrl = (path: string) => supabase.storage.from("malazam-covers").getPublicUrl(path).data.publicUrl;

  const startAction = async (item: MalzamaMetadata, action: FileAction) => {
    setPendingItem(item);
    setPendingAction(action);
    setDownloadId(item.id);
    setActionError("");
    if (action === "open") void loadReader().catch(() => undefined);
    try {
      const saved = savedItems.find((entry) => entry.id === item.id);
      if (userId && saved) {
        if (action === "save") {
          await removeSavedMalzama(userId, item.id);
          await refreshSaved(userId);
          return;
        }
        const blob = await getSavedMalzama(userId, item.id);
        if (currentOwner.current !== userId) return;
        if (blob) {
          if (action === "download") downloadMalzamaPdf(blob, item.name);
          else setReader({ item, blob, page: saved.page });
          return;
        }
      }
      const result = await invokeMalazamDownload(item.id);
      if (result.signedOut) {
        setGate({ type: "auth" });
        return;
      }
      if (currentOwner.current !== result.userId) return;
      const payload = await responsePayload(result.data, result.error);
      if (currentOwner.current !== result.userId) return;
      const downloadUrl = typeof payload.downloadUrl === "string" ? payload.downloadUrl : null;
      if (downloadUrl) {
        setGate(null);
        if (action === "download") {
          startMalzamaDownload(downloadUrl);
          return;
        }
        const blob = await fetchMalzamaPdf(downloadUrl);
        if (currentOwner.current !== result.userId) return;
        if (action === "save") {
          await saveMalzama(result.userId, item, blob);
          await refreshSaved(result.userId);
        }
        if (currentOwner.current !== result.userId) return;
        setReader({ item, blob, page: 1 });
        return;
      }

      const code = String(payload.error ?? "");
      if (code === "unauthenticated") {
        setGate({ type: "auth" });
      } else if (code === "telegram_membership_required") {
        setGate({ type: "telegram" });
      } else if (code === "telegram_verification_unavailable") {
        setGate({ type: "telegram" });
      } else if (code === "too_many_requests" || code.toLowerCase().includes("too many")) {
        setGate({ type: "error", message: "صارت محاولات كثيرة خلال دقيقة. انتظر دقيقة واحدة ثم جرّب مجدداً." });
      } else {
        setGate({ type: "error", message: "تعذّر تجهيز الملف حالياً. حاول مرة ثانية بعد قليل." });
      }
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "تعذر فتح الملف أو حفظه. تحقق من الاتصال ومساحة الجهاز ثم حاول مجدداً.");
    } finally {
      setDownloadId(null);
    }
  };

  const visibleHeading = detailItem?.name ?? legacyItem?.title ?? catalogTitle;
  const categoryLinks = useMemo(() => MALAZAM_SEO_CATEGORIES.filter((category) => category.slug !== "revision"), []);
  const savedPatterns = useMemo(() => searchPatterns(words).map((pattern) => new RegExp(pattern, "iu")), [words]);
  const displayedItems = savedOnly ? savedItems.filter((item) =>
    (item.library_section ?? "malazam") === librarySection &&
    (!activeSubject || item.subject === activeSubject) &&
    savedPatterns.every((pattern) => pattern.test(item.name) || pattern.test(item.topic)),
  ) : detailItem ? [detailItem] : items;
  const catalogHref = (subject?: string, section = librarySection) =>
    `/malazam/${subject ? `${subject}/` : ""}${section === "marked_book" ? "?section=marked-books" : ""}`;
  const actions = (item: MalzamaMetadata) => {
    const saved = savedItems.some((entry) => entry.id === item.id);
    const markedBook = item.library_section === "marked_book";
    return <div className="mt-5 space-y-2">
      <button type="button" disabled={!!downloadId} onClick={() => void startAction(item, "open")} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 font-bold text-primary disabled:opacity-50"><BookOpen className="size-5" />قراءة داخل تميّزك</button>
      <div className="flex gap-2">
        <button type="button" disabled={!!downloadId} onClick={() => void startAction(item, "download")} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 font-black text-primary-foreground disabled:opacity-50">{downloadId === item.id ? <Loader2 className="size-5 animate-spin" /> : <Download className="size-5" />}{markedBook ? "تحميل الكتاب" : "تحميل الملزمة"}</button>
        <button type="button" aria-pressed={saved} disabled={!!downloadId} onClick={() => void startAction(item, "save")} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-primary/30 px-3 font-bold text-primary disabled:opacity-50"><Bookmark className={`size-5 ${saved ? "fill-current" : ""}`} />{saved ? "إزالة الحفظ" : markedBook ? "حفظ الكتاب" : "حفظ الملزمة"}</button>
      </div>
    </div>;
  };

  return (
    <main dir="rtl" className="min-h-screen bg-background px-4 py-8 text-foreground md:py-14">
      <SeoHead title={title} description={description} path={canonicalPath} />
      <Helmet>
        <html lang="ar" dir="rtl" />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": detailItem ? "LearningResource" : "CollectionPage",
          name: visibleHeading,
          description,
          url: `${SITE_URL}${canonicalPath}`,
          inLanguage: "ar",
          educationalLevel: "السادس العلمي",
          ...(detailItem ? {
            learningResourceType: "ملزمة دراسية PDF",
            about: subjectName(detailItem.subject),
            image: coverUrl(detailItem.cover_path),
            provider: { "@type": "Organization", name: "تميزك", url: `${SITE_URL}/` },
          } : {}),
        })}</script>
      </Helmet>

      <div className="mx-auto max-w-6xl">
        {onBack ? <button onClick={onBack} className="mb-8 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold hover:bg-secondary"><ArrowLeft className="size-4" />الرجوع للرئيسية</button> : <a href="/" onClick={() => localStorage.removeItem("app_menu_choice_v1")} className="mb-8 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold hover:bg-secondary"><ArrowLeft className="size-4" />الرجوع للرئيسية</a>}

        <header className="overflow-hidden rounded-[2rem] border border-primary/20 bg-gradient-to-br from-primary/15 via-card to-card p-6 shadow-sm md:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-black text-primary"><BookMarked className="size-4" />بنك الملازم</p>
              <h1 className="mt-4 max-w-3xl text-3xl font-black leading-tight md:text-5xl">{visibleHeading}</h1>
              <p className="mt-4 max-w-3xl leading-8 text-muted-foreground">{description}</p>
            </div>
            <div className="shrink-0 rounded-2xl border border-border bg-background/70 p-4 text-sm font-bold text-muted-foreground backdrop-blur">
              <LockKeyhole className="mb-2 size-6 text-primary" />
              قراءة وتحميل بحساب تميّزك
            </div>
          </div>
        </header>

        {!dynamicItemId && <div role="search" className="relative mt-6 max-w-xl rounded-xl border border-border bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
          <label htmlFor={searchId} className="sr-only">البحث في الملازم</label>
          <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input id={searchId} ref={searchInput} type="search" value={searchText}
            onChange={(event) => setSearchText(event.target.value)} maxLength={SEARCH_MAX_LENGTH}
            placeholder="ابحث باسم الملزمة أو الأستاذ أو الموضوع"
            className="min-h-12 w-full rounded-xl bg-transparent ps-10 pe-12 text-base text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none" />
          {searchText && <button type="button" aria-label="مسح البحث" onClick={() => { setSearchText(""); searchInput.current?.focus(); }}
            className="absolute end-0 top-0 grid size-12 place-items-center rounded-xl text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><X className="size-5" aria-hidden="true" /></button>}
        </div>}

        {!dynamicItemId && <div className="mt-7 grid gap-3 sm:grid-cols-2" role="tablist" aria-label="أقسام بنك تميّزك">
          <button type="button" role="tab" aria-selected={librarySection === "malazam"} onClick={() => navigate(catalogHref(slug, "malazam"), false)} className={`flex min-h-24 items-center gap-4 rounded-3xl border p-5 text-start transition ${librarySection === "malazam" ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "border-border bg-card hover:border-primary/40"}`}>
            <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${librarySection === "malazam" ? "bg-white/15" : "bg-primary/10 text-primary"}`}><BookMarked className="size-6" /></span>
            <span><span className="block text-lg font-black">الملازم</span><span className={`mt-1 block text-sm ${librarySection === "malazam" ? "text-primary-foreground/75" : "text-muted-foreground"}`}>جميع الملازم المرفوعة حالياً</span></span>
          </button>
          <button type="button" role="tab" aria-selected={librarySection === "marked_book"} onClick={() => navigate(catalogHref(slug, "marked_book"), false)} className={`flex min-h-24 items-center gap-4 rounded-3xl border p-5 text-start transition ${librarySection === "marked_book" ? "border-sky-600 bg-sky-700 text-white shadow-lg shadow-sky-700/20" : "border-border bg-card hover:border-sky-500/50"}`}>
            <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${librarySection === "marked_book" ? "bg-white/15" : "bg-sky-500/10 text-sky-700"}`}><BookOpen className="size-6" /></span>
            <span><span className="block text-lg font-black">الكتب المؤشّرة بتميّزك</span><span className={`mt-1 block text-sm ${librarySection === "marked_book" ? "text-white/75" : "text-muted-foreground"}`}>كتب مؤشّرة وجاهزة للدراسة</span></span>
          </button>
        </div>}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {!dynamicItemId && <>
            <button aria-pressed={!savedOnly} onClick={() => setSavedOnly(false)} className={`min-h-11 rounded-xl border px-4 font-bold ${!savedOnly ? "bg-primary text-primary-foreground" : "bg-card"}`}>{isMarkedBooks ? "كل الكتب المؤشّرة" : "كل الملازم"}</button>
            <button aria-pressed={savedOnly} onClick={() => setSavedOnly(true)} className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 font-bold ${savedOnly ? "bg-primary text-primary-foreground" : "bg-card"}`}><Bookmark className="size-4" />المحفوظة ({savedItems.length})</button>
          </>}
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border bg-card px-4 font-bold"><FolderOpen className="size-4" />فتح PDF من جهازي
            <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(event) => {
              const file = event.target.files?.[0]; event.target.value = "";
              if (!file) return;
              setActionError("");
              void validateMalzamaPdf(file).then((blob) => setReader({ item: { id: "local", name: file.name.replace(/\.pdf$/i, ""), subject: "", topic: "", cover_path: "" }, blob, page: 1 })).catch((error) => setActionError(error.message));
            }} />
          </label>
        </div>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">حفظ الملزمة يحتفظ بنسخة PDF وآخر صفحة على هذا الجهاز لهذا الحساب. المحفوظات لا تنتقل تلقائياً إلى جهاز آخر وقد تُحذف عند مسح بيانات المتصفح.</p>
        {actionError && <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-4 text-destructive">{actionError}</p>}

        {!dynamicItemId && <nav className="mt-7 flex gap-2 overflow-x-auto pb-2" aria-label="مواد الملازم">
          <a href={catalogHref()} onClick={follow} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold ${!activeSubject ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>الكل</a>
          {categoryLinks.map((category) => (
            <a key={category.slug} href={catalogHref(category.slug)} onClick={follow} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold ${activeSubject === category.slug ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/40"}`}>{category.name}</a>
          ))}
        </nav>}

        <section className="mt-8" aria-live="polite">
          {(savedOnly ? savedLoading : waitingForSearch || currentQuery.isPending) ? (
            <div className="grid min-h-72 place-items-center" role="status" aria-label={words ? "جارٍ البحث" : "جارٍ تحميل الملازم"}><Loader2 className="size-8 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" /></div>
          ) : !savedOnly && currentQuery.isError && currentQuery.data === undefined ? (
            <div role="alert" className="rounded-3xl border border-amber-500/40 bg-card p-10 text-center">
              <AlertCircle className="mx-auto size-10 text-amber-600" />
              <h2 className="mt-4 text-xl font-black">تعذّر تحميل الملازم من الخادم</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">صار خطأ بجلب القائمة. هذا لا يعني أن الملازم غير موجودة.</p>
              <button type="button" onClick={() => void currentQuery.refetch()} className="mx-auto mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-bold text-primary-foreground"><RefreshCw className="size-4" />إعادة المحاولة</button>
            </div>
          ) : savedOnly && savedError ? (
            <div role="alert" className="rounded-xl border p-4"><p>{savedError}</p><button onClick={() => { if (userId) void refreshSaved(userId); }} className="mt-2 min-h-11 font-bold text-primary">إعادة تحميل المحفوظات</button></div>
          ) : dynamicItemId && !detailItem ? (
            <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
              <FileText className="mx-auto size-10 text-muted-foreground" />
              <h2 className="mt-4 text-xl font-black">الملزمة غير متاحة حالياً</h2>
              <p className="mt-2 text-sm text-muted-foreground">تگدر ترجع للمكتبة وتختار ملزمة منشورة.</p>
              <a href="/malazam/" onClick={follow} className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-bold text-primary-foreground">الرجوع للمكتبة</a>
            </div>
          ) : savedOnly && !userId ? (
            <div className="rounded-3xl border p-8 text-center"><h2 className="text-xl font-black">سجّل دخولك لعرض محفوظاتك</h2><a href="/" onClick={() => sessionStorage.setItem("tamayzak_return_after_auth", window.location.pathname)} className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-primary-foreground">تسجيل الدخول</a></div>
          ) : displayedItems.length === 0 && words ? (
            <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
              <Search className="mx-auto size-9 text-muted-foreground" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-black">ما لكينا نتائج للبحث</h2>
              <p className="mt-2 text-sm text-muted-foreground">جرّب اسم الملزمة أو الأستاذ أو كلمة من الموضوع.</p>
            </div>
          ) : displayedItems.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
              <FileText className="mx-auto size-10 text-muted-foreground" />
              <h2 className="mt-4 text-xl font-black">{savedOnly ? (isMarkedBooks ? "ما عندك كتب مؤشّرة محفوظة بهذا القسم بعد" : "ما عندك ملازم محفوظة بهذا القسم بعد") : (isMarkedBooks ? "ماكو كتب مؤشّرة مضافة حالياً" : "ماكو ملازم منشورة بهذا القسم حالياً")}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{savedOnly ? (isMarkedBooks ? "اضغط حفظ الكتاب حتى ترجع إله هنا." : "اضغط حفظ الملزمة بجانب زر التحميل حتى ترجع إلها هنا.") : (isMarkedBooks ? "هذا القسم فارغ حالياً، وراح تظهر الكتب هنا من ترفعها الإدارة." : "راح تظهر هنا مباشرة من ينشرها الأدمن.")}</p>
            </div>
          ) : detailItem ? (
            <article className="overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg">
              <div className="grid md:grid-cols-[minmax(280px,420px)_1fr]">
                <img src={coverUrl(detailItem.cover_path)} alt={`غلاف ${detailItem.name}`} decoding="async" className="h-full min-h-80 w-full bg-secondary object-cover" />
                <div className="flex flex-col justify-center p-6 md:p-10">
                  <a href={catalogHref(detailItem.subject)} onClick={follow} className="w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-black text-primary">{subjectName(detailItem.subject)}</a>
                  <p className="mt-5 text-sm font-black text-primary">{detailItem.topic}</p>
                  <h2 className="mt-2 text-3xl font-black leading-tight md:text-4xl">{detailItem.name}</h2>
                  <p className="mt-4 leading-8 text-muted-foreground">{detailItem.library_section === "marked_book" ? "كتاب مؤشّر من تميّزك لطلاب السادس العلمي." : "ملزمة دراسية لطلاب السادس العلمي."} سجّل دخولك بحساب تميّزك لقراءة الملف وتحميله وحفظه.</p>
                  {actions(detailItem)}
                </div>
              </div>
            </article>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {displayedItems.map((item) => (
                <article key={item.id} className="group overflow-hidden rounded-3xl border border-border bg-card shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
                  <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
                    <a href={malzamaPath(item)} onClick={(event) => follow(event, item)} aria-label={`فتح صفحة ${item.name}`}><img src={coverUrl(item.cover_path)} alt={`غلاف ${item.name}`} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" loading="lazy" decoding="async" /></a>
                    <span className="absolute right-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs font-black text-foreground backdrop-blur">{subjectName(item.subject)}</span>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-black text-primary">{item.topic}</p>
                    <h2 className="mt-2 min-h-14 text-lg font-black leading-7"><a href={malzamaPath(item)} onClick={(event) => follow(event, item)} className="hover:text-primary">{item.name}</a></h2>
                    {actions(item)}
                  </div>
                </article>
              ))}
            </div>
          )}
          {!dynamicItemId && !savedOnly && !waitingForSearch && catalog.hasNextPage && (
            <button type="button" disabled={catalog.isFetching} onClick={() => void catalog.fetchNextPage()} className="mx-auto mt-6 flex min-h-12 items-center gap-2 rounded-xl border border-border bg-card px-5 font-bold text-primary hover:bg-accent disabled:opacity-60">
              {catalog.isFetchingNextPage && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {catalog.isFetchingNextPage ? "جاري جلب المزيد…" : catalog.isFetchNextPageError ? "إعادة محاولة جلب المزيد" : "عرض المزيد"}
            </button>
          )}
        </section>
      </div>

      {gate && pendingItem && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="malazam-gate-title">
          <section className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><FileText className="size-6" /></span>
              <button type="button" onClick={() => setGate(null)} className="grid size-10 place-items-center rounded-xl border border-border hover:bg-secondary" aria-label="إغلاق"><X className="size-5" /></button>
            </div>
            <h2 id="malazam-gate-title" className="mt-5 text-2xl font-black">
              {gate.type === "auth" ? "سجّل دخولك أولاً" : gate.type === "telegram" ? "تحقق من اشتراك التليگرام" : "تعذّر إكمال الطلب"}
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              {gate.type === "auth" && "سجّل دخولك بحساب تميّزك لقراءة الملزمة وتحميلها وحفظها."}
              {gate.type === "telegram" && "اربط حساب التليگرام وتأكد من اشتراكك بقناتي تميّزك و6th DHS حتى تگدر تحمل الملزمة."}
              {gate.type === "error" && gate.message}
            </p>

            {gate.type === "auth" && <a href="/" onClick={() => sessionStorage.setItem("tamayzak_return_after_auth", window.location.pathname + window.location.search)} className="mt-5 flex min-h-12 items-center justify-center rounded-xl bg-primary px-4 font-black text-primary-foreground">تسجيل الدخول</a>}
            {gate.type === "telegram" && <div className="mt-5 space-y-3"><a href="/" className="flex min-h-12 items-center justify-center rounded-xl bg-primary px-4 font-black text-primary-foreground">تحقق من الاشتراك</a><a href="https://t.me/ias404" target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary/30 px-3 text-sm font-bold text-primary">عندك مشكلة؟ تواصل مع الدعم <span dir="ltr">@ias404</span></a></div>}
            {gate.type !== "auth" && (
              <button type="button" onClick={() => void startAction(pendingItem, pendingAction)} disabled={downloadId === pendingItem.id} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 px-4 font-black text-primary hover:bg-primary/5 disabled:opacity-60">
                {downloadId === pendingItem.id ? <Loader2 className="size-5 animate-spin" /> : <CheckCircle2 className="size-5" />}
                إعادة المحاولة
              </button>
            )}
          </section>
        </div>
      )}
      {reader && <Suspense fallback={<div role="status" className="fixed inset-0 z-[110] grid place-items-center bg-background/95">جاري فتح القارئ…</div>}><MalzamaReader blob={reader.blob} name={reader.item.name} initialPage={reader.page} onClose={() => setReader(null)} onPage={(page) => {
        if (userId && savedItems.some((item) => item.id === reader.item.id)) {
          void saveMalzamaPage(userId, reader.item.id, page).then(() => setSavedItems((items) => items.map((item) => item.id === reader.item.id ? { ...item, page } : item))).catch(() => setActionError("تعذر حفظ آخر صفحة على الجهاز."));
        }
      }} /></Suspense>}
    </main>
  );
}
