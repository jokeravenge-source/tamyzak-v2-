import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Helmet } from "react-helmet-async";
import { AlertCircle, ArrowLeft, BookMarked, Bookmark, BookOpen, CheckCircle2, Download, FileText, FolderOpen, Loader2, LockKeyhole, RefreshCw, Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { invokeMalazamDownload } from "@/lib/malazamDownload";
import { downloadMalzamaPdf, fetchMalzamaPdf, startMalzamaDownload, validateMalzamaPdf } from "@/lib/malazamPdf";
import { getSavedMalzama, listSavedMalazam, removeSavedMalzama, saveMalzama, saveMalzamaPage, type MalzamaMetadata, type SavedMalzama } from "@/lib/savedMalazam";
import routes from "@/data/malazamRoutes.json";
import { topicLabel, bookSchema, crumbs, relatedBooklets, teacherAt, teacherCopy, teacherFor, teacherGroups } from "@/lib/bookletDiscovery.mjs";
import { safeLocalStorage, safeSessionStorage } from "@/lib/safeStorage";
import { bookletHeading, bookletTitle, bookletDescription, bookletRoute, matchesRoute } from "@/lib/bookletSeo.mjs";
import SeoHead from "@/components/SeoHead";
import MalazamSectionTabs from "@/components/MalazamSectionTabs";
import { malzamaPath, parseMalzamaId } from "@/lib/malazamLinks";
import { malazamCatalogPath, malazamSections, parseMalazamSection, type MalazamSection } from "@/lib/malazamSections";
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
type Malzama = MalzamaMetadata & { library_section: MalazamSection };
type DirectoryEntry = Pick<Malzama, "id" | "name" | "subject" | "topic" | "library_section">;
const DIRECTORY_PAGE_SIZE = 500;

type DownloadGate =
  | { type: "auth" }
  | { type: "error"; message: string };

const subjectName = (code: string) => MALAZAM_SEO_CATEGORIES.find((category) => category.slug === code)?.name ?? code;

function searchWords(value: string) {
  const cleaned = value.normalize("NFKC").toLowerCase().replace(/(?:ـ|[\u064B-\u065F]|\u0670)/gu, "").slice(0, SEARCH_MAX_LENGTH);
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
  const originalId = parseMalzamaId(pathname);
  const slug = pathname.replace(/\/+$/, "").split("/")[2] ?? "";
  const isTeacherPage = slug === "teacher";
  const teacher = teacherAt(pathname);
  const requestedCategory = getMalazamSeoCategory(teacher?.subject ?? slug);
  const legacyItem = getMalazamSeoItem(slug);
  const route = bookletRoute(routes, originalId, legacyItem);
  const dynamicItemId = route?.target ?? originalId;
  const activeSubject = requestedCategory?.slug ?? legacyItem?.subject ?? null;
  const requestedSection = isTeacherPage ? "malazam" : parseMalazamSection(search);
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
  const waitingForSearch = !isTeacherPage && !dynamicItemId && !savedOnly && words !== catalogSearch;

  useEffect(() => {
    if (!waitingForSearch) return;
    const debounce = window.setTimeout(() => setSettledSearch(words), 250);
    return () => window.clearTimeout(debounce);
  }, [waitingForSearch, words]);

  const catalog = useInfiniteQuery({
    queryKey: ["malazam", "catalog", requestedSection, activeSubject, catalogSearch],
    enabled: !isTeacherPage && !dynamicItemId && !savedOnly && !waitingForSearch,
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
  const detailItem = route && !matchesRoute(detail.data, route) ? null : detail.data ?? null;
  const directorySubject = detailItem?.subject ?? activeSubject;
  // A lightweight, public, crawlable index of all published files. It does not
  // fetch PDF objects, private paths, user data or cover image downloads.
  const directory = useQuery({
    queryKey: ["malazam", "public-directory", directorySubject],
    enabled: !dynamicItemId || !!detailItem,
    staleTime: CATALOG_STALE_MS,
    retry: false,
    queryFn: async ({ signal }) => {
      const entries: DirectoryEntry[] = [];
      for (let offset = 0; ; offset += DIRECTORY_PAGE_SIZE) {
        let query = supabase.from("malazam")
          .select("id, name, subject, topic, library_section")
          .eq("is_published", true).order("id");
        if (directorySubject) query = query.eq("subject", directorySubject);
        const { data, error } = await query.range(offset, offset + DIRECTORY_PAGE_SIZE - 1).abortSignal(signal);
        if (error) throw error;
        const batch = (data ?? []) as DirectoryEntry[];
        entries.push(...batch);
        if (batch.length < DIRECTORY_PAGE_SIZE) break;
      }
      return entries;
    },
  });
  // Only normalize a URL after the public query confirms the destination.
  useEffect(() => {
    if (onBack || !detailItem || window.location.pathname !== pathname) return;
    const next = malzamaPath(detailItem);
    if (next === pathname) return;
    const url = next + window.location.search;
    window.history.replaceState(window.history.state, "", url + window.location.hash);
    setLocation(url);
  }, [onBack, detailItem, pathname]);
  const librarySection = detailItem?.library_section ?? requestedSection;
  const directoryEntries = useMemo(() => (directory.data ?? [])
    .filter((entry) => entry.library_section === librarySection &&
      (!activeSubject || entry.subject === activeSubject))
    .sort((a, b) => a.name.localeCompare(b.name, "ar")),
  [directory.data, librarySection, activeSubject]);
  const groups = useMemo(() => teacherGroups(directoryEntries), [directoryEntries]);
  const activeTeacher = teacher ?? teacherFor(detailItem);
  const activeGroup = groups.find(group => group.slug === activeTeacher?.slug);
  const relatedEntries = useMemo(() => detailItem ? relatedBooklets(detailItem, directoryEntries) : [], [detailItem, directoryEntries]);
  const currentQuery = isTeacherPage ? directory : dynamicItemId ? detail : catalog;
  const teacherInfo = isTeacherPage && activeGroup ? teacherCopy(activeGroup, subjectName(activeGroup.subject)) : null;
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
      setSearchText(""); setSettledSearch("");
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
      if (isTeacherPage || href.startsWith("/malazam/teacher/")) { setSearchText(""); setSettledSearch(""); }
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

  const isBookSection = librarySection !== "malazam";
  const sectionTitle = malazamSections[librarySection].title;
  const bookDescription = librarySection === "marked_book" ? "الكتب المدرسية المؤشّرة من تميّزك" : "كتب المنهج المدرسي";
  const emptyCatalogTitle = {
    malazam: "ماكو ملازم منشورة بهذا القسم حالياً",
    marked_book: "ماكو كتب مؤشّرة مضافة حالياً",
    curriculum_book: "ماكو كتب منهج منشورة حالياً",
  }[librarySection];
  const catalogTitle = isBookSection
    ? activeSubject ? `${sectionTitle} — ${subjectName(activeSubject)}` : sectionTitle
    : requestedCategory?.title ?? "ملازم السادس العلمي 2027 PDF";
  const catalogDescription = isBookSection
    ? `تصفّح ${bookDescription}${activeSubject ? ` لمادة ${subjectName(activeSubject)}` : " لجميع مواد السادس العلمي"}، واقرأها أو حمّلها بحسابك.`
    : requestedCategory?.description ?? "تصفح ملازم السادس العلمي 2027 لجميع المواد والأساتذة في العراق، واقرأ الملفات وحمّلها بحساب تميّزك.";
  const unavailable = !!dynamicItemId && detail.isSuccess && !detailItem;
  const detailLabel = detailItem ? (subjectName(detailItem.subject) || "ملازم السادس العلمي") : "";
  const retiredCatalog = !!legacyItem && !dynamicItemId;
  const emptySection = !dynamicItemId && directory.isSuccess && directoryEntries.length === 0;
  const alternatives = retiredCatalog ? (route?.alternatives ?? []).flatMap((id: string) =>
    directoryEntries.filter(entry => entry.id === id)) : [];
  const title = isTeacherPage ? (teacherInfo?.heading ?? "مجموعة غير متاحة") + " | تميزك" : detailItem
    ? bookletTitle(detailItem, detailLabel)
    : unavailable ? "الملف غير متاح | تميزك"
    : legacyItem ? `${legacyItem.title} PDF | تميزك`
    : `${catalogTitle}${/\bPDF\b/i.test(catalogTitle) ? "" : " PDF"} | تميزك`;
  const description = isTeacherPage ? teacherInfo?.description ?? "تصفّح الملفات المتوفرة في بنك الملازم." : detailItem
    ? bookletDescription(detailItem, detailLabel)
    : unavailable ? "هذا الملف غير متاح حالياً. تصفّح الملفات المنشورة في مكتبة تميّزك."
    : retiredCatalog ? "هذا الإصدار غير متاح حالياً. تگدر تختار من الملفات المنشورة أدناه." : catalogDescription;
  const canonicalPath = isTeacherPage ? teacher?.path ?? "/malazam/" : detailItem ? malzamaPath(detailItem) : dynamicItemId ? pathname : legacyItem ? `/malazam/${slug}/` : malazamCatalogPath(activeSubject ?? undefined, requestedSection);
  // Do not overwrite pre-rendered file metadata with the generic library title
  // while the public metadata request is pending or temporarily unavailable.
  const seoReady = isTeacherPage ? directory.isSuccess : !dynamicItemId || detail.isSuccess;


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

  const visibleHeading = isTeacherPage ? teacherInfo?.heading ?? (directory.isSuccess ? "مجموعة غير متاحة" : "ملازم الأساتذة")
    : unavailable ? "الملف غير متاح" : detailItem ? bookletHeading(detailItem, detailLabel) : legacyItem?.title ?? catalogTitle;
  const trail = crumbs(detailItem ? getMalazamSeoCategory(detailItem.subject) : requestedCategory,
    activeGroup, detailItem ? { name: visibleHeading, path: canonicalPath } : null);
  const image = detailItem?.cover_path ? coverUrl(detailItem.cover_path) : SITE_URL + "/tamayzak-social.jpg";
  const browse = !dynamicItemId && !isTeacherPage;
  const categoryLinks = useMemo(() => MALAZAM_SEO_CATEGORIES.filter((category) => category.slug !== "revision"), []);
  const savedPatterns = useMemo(() => searchPatterns(words).map((pattern) => new RegExp(pattern, "iu")), [words]);
  const displayedItems = savedOnly ? savedItems.filter((item) =>
    (item.library_section ?? "malazam") === librarySection &&
    (!activeSubject || item.subject === activeSubject) &&
    savedPatterns.every((pattern) => pattern.test(item.name) || pattern.test(item.topic)),
  ) : detailItem ? [detailItem] : items;
  const catalogHref = (subject?: string) => malazamCatalogPath(subject, librarySection);
  const actions = (item: MalzamaMetadata) => {
    const saved = savedItems.some((entry) => entry.id === item.id);
    const isBook = !!item.library_section && item.library_section !== "malazam";
    return <div className="mt-5 space-y-2">
      <button type="button" disabled={!!downloadId} onClick={() => void startAction(item, "open")} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 font-bold text-primary disabled:opacity-50"><BookOpen className="size-5" />قراءة داخل تميّزك</button>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!!downloadId} onClick={() => void startAction(item, "download")} className="inline-flex min-h-12 min-w-32 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 font-black text-primary-foreground disabled:opacity-50">{downloadId === item.id ? <Loader2 className="size-5 animate-spin" /> : <Download className="size-5" />}{isBook ? "تحميل الكتاب" : "تحميل الملزمة"}</button>
        <button type="button" aria-pressed={saved} disabled={!!downloadId} onClick={() => void startAction(item, "save")} className="inline-flex min-h-12 min-w-32 flex-1 items-center justify-center gap-2 rounded-xl border border-primary/30 px-3 font-bold text-primary disabled:opacity-50"><Bookmark className={`size-5 ${saved ? "fill-current" : ""}`} />{saved ? "إزالة الحفظ" : isBook ? "حفظ الكتاب" : "حفظ الملزمة"}</button>
      </div>
    </div>;
  };

  return (
    <main dir="rtl" className="min-h-screen bg-background px-4 py-8 text-foreground md:py-14">
      {seoReady && <SeoHead title={title} description={description} path={canonicalPath} noindex={unavailable || retiredCatalog || emptySection || (isTeacherPage && !activeGroup)} />}
      {seoReady && <Helmet>
        <html lang="ar" dir="rtl" />
        <meta property="og:image" content={image} />
        <script type="application/ld+json">{bookSchema({
          site: SITE_URL, path: canonicalPath, name: visibleHeading, description, trail,
          item: detailItem, subject: detailLabel, image,
          entries: isTeacherPage ? activeGroup?.entries.map((entry: DirectoryEntry) => ({ name: entry.name, href: malzamaPath(entry) })) : [],
        })}</script>
      </Helmet>}

      <div className="mx-auto max-w-6xl">
        {onBack ? <button onClick={onBack} className="mb-2 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold hover:bg-secondary"><ArrowLeft className="size-4" />الرجوع للرئيسية</button> : <a href="/" onClick={() => safeLocalStorage.removeItem("app_menu_choice_v1")} className="mb-2 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold hover:bg-secondary"><ArrowLeft className="size-4" />الرجوع للرئيسية</a>}

        {trail.length > 1 && <nav aria-label="مسار التصفح" className="mb-3 flex flex-wrap gap-x-3 text-sm font-bold">
          {trail.slice(0, -1).map((part: { name: string; path: string }) =>
            <a key={part.path} href={part.path} onClick={follow} className="inline-flex min-h-11 items-center text-foreground underline decoration-primary underline-offset-4">{part.name}</a>)}
        </nav>}
        <header className="overflow-hidden rounded-[2rem] border border-primary/20 bg-gradient-to-br from-primary/15 via-card to-card p-6 shadow-sm md:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-black text-primary"><BookMarked className="size-4" />بنك الملازم</p>
              <h1 className="mt-4 max-w-3xl [overflow-wrap:anywhere] text-2xl font-black leading-snug md:text-4xl">{visibleHeading}</h1>
              {!detailItem && <p className="mt-4 max-w-3xl leading-8 text-muted-foreground">{description}</p>}
            </div>
            {!detailItem && !isTeacherPage && <div className="shrink-0 rounded-2xl border border-border bg-background/70 p-4 text-sm font-bold text-muted-foreground backdrop-blur">
              <LockKeyhole className="mb-2 size-6 text-primary" />
              قراءة وتحميل بحساب تميّزك
            </div>}
          </div>
        </header>

        {!!alternatives.length && <nav aria-label="ملفات بديلة" className="mt-5 rounded-3xl border border-border bg-card p-5">
          <h2 className="text-lg font-black">ملفات بديلة من نفس المادة</h2>
          {alternatives.map((file: DirectoryEntry) => <a key={file.id} href={malzamaPath(file)} onClick={follow}
            className="flex min-h-12 items-center py-2 font-bold text-primary underline underline-offset-4">{file.name}</a>)}
        </nav>}

        {browse && <div role="search" className="relative mt-6 max-w-xl rounded-xl border border-border bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
          <label htmlFor={searchId} className="sr-only">البحث في {sectionTitle}</label>
          <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input id={searchId} ref={searchInput} type="search" value={searchText}
            onChange={(event) => setSearchText(event.target.value)} maxLength={SEARCH_MAX_LENGTH}
            placeholder={isBookSection ? "ابحث باسم الكتاب أو الموضوع" : "ابحث باسم الملزمة أو الأستاذ أو الموضوع"}
            className="min-h-12 w-full rounded-xl bg-transparent ps-10 pe-12 text-base text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none" />
          {searchText && <button type="button" aria-label="مسح البحث" onClick={() => { setSearchText(""); searchInput.current?.focus(); }}
            className="absolute end-0 top-0 grid size-12 place-items-center rounded-xl text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><X className="size-5" aria-hidden="true" /></button>}
        </div>}

        {browse && <div className="mt-7">
          <MalazamSectionTabs selected={librarySection} onChange={(section) => navigate(malazamCatalogPath(activeSubject ?? undefined, section), false)} />
        </div>}

        {browse && <>
        <div className="mt-6 flex flex-wrap items-center gap-3">
            <button aria-pressed={!savedOnly} onClick={() => setSavedOnly(false)} className={`min-h-11 rounded-xl border px-4 font-bold ${!savedOnly ? "bg-primary text-primary-foreground" : "bg-card"}`}>{`كل ${librarySection === "marked_book" ? "الكتب المؤشّرة" : sectionTitle}`}</button>
            <button aria-pressed={savedOnly} onClick={() => setSavedOnly(true)} className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 font-bold ${savedOnly ? "bg-primary text-primary-foreground" : "bg-card"}`}><Bookmark className="size-4" />المحفوظة ({savedItems.length})</button>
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
        </>}
        {actionError && <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-4 text-destructive">{actionError}</p>}

        {browse && <nav className="mt-7 flex gap-2 overflow-x-auto pb-2" aria-label="مواد الملازم">
          <a href={catalogHref()} onClick={follow} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold ${!activeSubject ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>الكل</a>
          {categoryLinks.map((category) => (
            <a key={category.slug} href={catalogHref(category.slug)} onClick={follow} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold ${activeSubject === category.slug ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/40"}`}>{category.name}</a>
          ))}
        </nav>}

        {browse && !savedOnly && !words && groups.length > 0 && (
          <nav aria-label="ملازم الأساتذة" className="mt-6">
            <h2 className="mb-3 text-lg font-black">ملازم حسب الأستاذ</h2>
            <div className="flex gap-2 overflow-x-auto pb-2 sm:flex-wrap">
              {groups.map(group => <a key={group.path} href={group.path} onClick={follow}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border border-border bg-card px-4 text-sm font-bold hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                {group.name}<span className="text-muted-foreground">({group.entries.length})</span>
              </a>)}
            </div>
          </nav>
        )}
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
          ) : isTeacherPage ? (
            activeGroup ? <nav aria-label="ملفات الأستاذ" className="grid gap-3 sm:grid-cols-2">
              {activeGroup.entries.map((entry: DirectoryEntry) => <a key={entry.id} href={malzamaPath(entry)} onClick={follow}
                className="flex min-h-20 items-center gap-3 rounded-3xl border border-border bg-card p-5 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                <FileText className="size-6 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0 break-words font-bold leading-7">{entry.name}<small className="block text-muted-foreground">{topicLabel(entry)}</small></span>
              </a>)}
            </nav> : <a href={catalogHref(activeSubject ?? undefined)} onClick={follow} className="inline-flex min-h-11 items-center font-bold text-primary underline">تصفح الملازم المنشورة</a>
          ) : savedOnly && savedError ? (
            <div role="alert" className="rounded-xl border p-4"><p>{savedError}</p><button onClick={() => { if (userId) void refreshSaved(userId); }} className="mt-2 min-h-11 font-bold text-primary">إعادة تحميل المحفوظات</button></div>
          ) : dynamicItemId && !detailItem ? (
            <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
              <FileText className="mx-auto size-10 text-muted-foreground" />
              <h2 className="mt-4 text-xl font-black">الملزمة غير متاحة حالياً</h2>
              <p className="mt-2 text-sm text-muted-foreground">تگدر ترجع للمكتبة وتختار ملزمة منشورة.</p>
              <a href={route?.subject ? malazamCatalogPath(route.subject, "malazam") : "/malazam/"} onClick={follow} className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-bold text-primary-foreground">{route?.subject ? "تصفح ملازم " + subjectName(route.subject) : "الرجوع للمكتبة"}</a>
            </div>
          ) : savedOnly && !userId ? (
            <div className="rounded-3xl border p-8 text-center"><h2 className="text-xl font-black">سجّل دخولك لعرض محفوظاتك</h2><a href="/" onClick={() => safeSessionStorage.setItem("tamayzak_return_after_auth", window.location.pathname)} className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-primary-foreground">تسجيل الدخول</a></div>
          ) : displayedItems.length === 0 && words ? (
            <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
              <Search className="mx-auto size-9 text-muted-foreground" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-black">ما لكينا نتائج للبحث</h2>
              <p className="mt-2 text-sm text-muted-foreground">{isBookSection ? "جرّب اسم الكتاب أو كلمة من الموضوع." : "جرّب اسم الملزمة أو الأستاذ أو كلمة من الموضوع."}</p>
            </div>
          ) : displayedItems.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center">
              <FileText className="mx-auto size-10 text-muted-foreground" />
              <h2 className="mt-4 text-xl font-black">{savedOnly ? (isBookSection ? "ما عندك كتب محفوظة بهذا القسم بعد" : "ما عندك ملازم محفوظة بهذا القسم بعد") : emptyCatalogTitle}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{savedOnly ? (isBookSection ? "اضغط حفظ الكتاب حتى ترجع إله هنا." : "اضغط حفظ الملزمة بجانب زر التحميل حتى ترجع إلها هنا.") : (isBookSection ? "راح تظهر الكتب هنا من ترفعها الإدارة." : "راح تظهر هنا مباشرة من ينشرها الأدمن.")}</p>
            </div>
          ) : detailItem ? (
            <article className="overflow-hidden rounded-[2rem] border border-border bg-card shadow-lg">
              <div className="grid md:grid-cols-[minmax(280px,420px)_1fr]">
                <img src={coverUrl(detailItem.cover_path)} alt={`غلاف ${detailItem.name}`} decoding="async" loading="eager" className="h-44 w-full bg-secondary object-contain md:h-full md:max-h-[32rem]" />
                <div className="flex min-w-0 flex-col justify-center p-4 md:p-8">
                  <p className="font-black">{topicLabel(detailItem)} · PDF</p>
                  {!userId && <p className="mt-2 text-sm leading-6 text-muted-foreground">سجّل دخولك بحساب تميّزك للقراءة والتحميل والحفظ.</p>}
                  {actions(detailItem)}
                  <nav aria-label="تصفّح المزيد" className="mt-3 flex flex-wrap gap-x-4 font-bold underline decoration-primary underline-offset-4">
                    {activeGroup && <a href={activeGroup.path} onClick={follow} className="inline-flex min-h-11 items-center">كل ملازم {activeGroup.name} ({activeGroup.entries.length})</a>}
                    <a href={catalogHref(detailItem.subject)} onClick={follow} className="inline-flex min-h-11 items-center">كل ملفات {detailLabel}</a>
                  </nav>
                  <p className="mt-1 text-sm leading-7 text-muted-foreground">من القارئ تگدر تتصفّح الصفحات، وتفتح الفهرس إذا متوفر، وتختار «ادرس من الملزمة» للأدوات المتاحة بحسابك.</p>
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
          {browse && !savedOnly && !waitingForSearch && catalog.hasNextPage && (
            <button type="button" disabled={catalog.isFetching} onClick={() => void catalog.fetchNextPage()} className="mx-auto mt-6 flex min-h-12 items-center gap-2 rounded-xl border border-border bg-card px-5 font-bold text-primary hover:bg-accent disabled:opacity-60">
              {catalog.isFetchingNextPage && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {catalog.isFetchingNextPage ? "جاري جلب المزيد…" : catalog.isFetchNextPageError ? "إعادة محاولة جلب المزيد" : "عرض المزيد"}
            </button>
          )}
        </section>
        {!onBack && browse && !savedOnly && !words && (
          <div className="mt-10 border-t border-border pt-5">
            <nav aria-label="أقسام المكتبة" className="flex flex-wrap gap-3 text-sm font-bold text-primary">
              {(Object.keys(malazamSections) as MalazamSection[]).map((section) =>
                <a key={section} href={malazamCatalogPath(activeSubject ?? undefined, section)} onClick={follow} className="underline underline-offset-4">{malazamSections[section].title}</a>
              )}
            </nav>
            {!!directoryEntries.length && <details className="mt-5 rounded-xl border border-border bg-card p-4">
              <summary className="cursor-pointer font-bold">فهرس جميع الملفات المنشورة ({directoryEntries.length})</summary>
              <ul className="mt-4 grid max-h-96 gap-2 overflow-auto text-sm sm:grid-cols-2">
                {directoryEntries.map((entry) => <li key={entry.id}>
                  <a href={malzamaPath(entry)} onClick={follow} className="block rounded-md px-2 py-2 text-primary hover:bg-accent hover:underline">{entry.name} <span className="text-muted-foreground">— {subjectName(entry.subject)}</span></a>
                </li>)}
              </ul>
            </details>}
          </div>
        )}
        {!!relatedEntries.length && <aside className="mt-8 rounded-xl border border-border bg-card p-5" aria-label="ملفات ذات صلة">
          <h2 className="font-black">ملفات ذات صلة</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {relatedEntries.map((entry) => <li key={entry.id}><a href={malzamaPath(entry)} onClick={follow} className="flex min-h-11 items-center rounded-md px-2 py-2 text-sm font-bold text-primary hover:bg-accent hover:underline">{entry.name}</a></li>)}
          </ul>
        </aside>}
      </div>

      {gate && pendingItem && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="malazam-gate-title">
          <section className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><FileText className="size-6" /></span>
              <button type="button" onClick={() => setGate(null)} className="grid size-10 place-items-center rounded-xl border border-border hover:bg-secondary" aria-label="إغلاق"><X className="size-5" /></button>
            </div>
            <h2 id="malazam-gate-title" className="mt-5 text-2xl font-black">
              {gate.type === "auth" ? "سجّل دخولك أولاً" : "تعذّر إكمال الطلب"}
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">
              {gate.type === "auth" && "سجّل دخولك بحساب تميّزك لقراءة الملزمة وتحميلها وحفظها."}
              {gate.type === "error" && gate.message}
            </p>

            {gate.type === "auth" && <a href="/" onClick={() => safeSessionStorage.setItem("tamayzak_return_after_auth", window.location.pathname + window.location.search)} className="mt-5 flex min-h-12 items-center justify-center rounded-xl bg-primary px-4 font-black text-primary-foreground">تسجيل الدخول</a>}
            {gate.type !== "auth" && (
              <button type="button" onClick={() => void startAction(pendingItem, pendingAction)} disabled={downloadId === pendingItem.id} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 px-4 font-black text-primary hover:bg-primary/5 disabled:opacity-60">
                {downloadId === pendingItem.id ? <Loader2 className="size-5 animate-spin" /> : <CheckCircle2 className="size-5" />}
                إعادة المحاولة
              </button>
            )}
          </section>
        </div>
      )}
      {reader && <Suspense fallback={<div role="status" className="fixed inset-0 z-[110] grid place-items-center bg-background/95">جاري فتح القارئ…</div>}><MalzamaReader ownerId={userId} subject={reader.item.subject} blob={reader.blob} name={reader.item.name} initialPage={reader.page} onClose={() => setReader(null)} onPage={(page) => {
        if (userId && savedItems.some((item) => item.id === reader.item.id)) {
          void saveMalzamaPage(userId, reader.item.id, page).then(() => setSavedItems((items) => items.map((item) => item.id === reader.item.id ? { ...item, page } : item))).catch(() => setActionError("تعذر حفظ آخر صفحة على الجهاز."));
        }
      }} /></Suspense>}
    </main>
  );
}
