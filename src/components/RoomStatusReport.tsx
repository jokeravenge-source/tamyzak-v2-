import { useId, useState } from "react";
import { Activity, BookOpen, ChevronDown, Coffee, Pause, Search, Timer, Users, WifiOff } from "lucide-react";
import { countRoomStatuses, filterRoomStatusRows, ROOM_STATUS_ORDER, type RoomMemberStatus, type RoomReportSnapshot, type RoomStatusRow } from "@/lib/roomStatusReport";
import { formatStudyTimer } from "@/lib/studyTimerDisplay";

const PAGE_SIZE = 30;
const STATUS = {
  focus: { en: "Focusing", ar: "يدرس", Icon: BookOpen, tone: "bg-emerald-500/10 text-foreground border-emerald-500/35" },
  break: { en: "On break", ar: "استراحة", Icon: Coffee, tone: "bg-sky-500/10 text-foreground border-sky-500/35" },
  paused: { en: "Paused", ar: "متوقف مؤقتاً", Icon: Pause, tone: "bg-amber-500/10 text-foreground border-amber-500/40" },
  waiting: { en: "No active timer", ar: "بدون مؤقت", Icon: Timer, tone: "bg-muted text-muted-foreground border-border" },
  unknown: { en: "Unconfirmed", ar: "غير مؤكد", Icon: WifiOff, tone: "bg-muted text-muted-foreground border-dashed border-border" },
} as const;
const SUBJECT: Record<string, { en: string; ar: string }> = {
  general: { en: "General", ar: "دراسة عامة" },
  islamic: { en: "Islamic", ar: "التربية الإسلامية" },
  arabic: { en: "Arabic", ar: "العربية" },
  english: { en: "English", ar: "الإنكليزية" },
  french: { en: "French", ar: "الفرنسية" },
  math: { en: "Math", ar: "الرياضيات" },
  physics: { en: "Physics", ar: "الفيزياء" },
  chemistry: { en: "Chemistry", ar: "الكيمياء" },
  biology: { en: "Biology", ar: "الأحياء" },
};

export default function RoomStatusReport({ language, rows, snapshot, fresh, onProfile }: {
  language: "ar" | "en";
  rows: readonly RoomStatusRow[];
  snapshot: RoomReportSnapshot | null;
  fresh: boolean;
  onProfile: (userId: string) => void;
}) {
  const ar = language === "ar";
  const panelId = useId();
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<RoomMemberStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const counts = countRoomStatuses(rows);
  const filtered = filterRoomStatusRows(rows, filter, search);
  const loading = !snapshot || snapshot.updatedAt === null && !snapshot.failed;
  const hasSnapshot = snapshot?.updatedAt != null;
  const live = fresh && !snapshot?.failed;
  const statusCopy = loading ? (ar ? "جارٍ التحديث…" : "Loading…")
    : live ? (ar ? "مباشر" : "Live")
    : ar ? "البيانات غير مؤكدة" : "Updates unconfirmed";
  const changeFilter = (next: RoomMemberStatus | "all") => {
    setFilter(next);
    setLimit(PAGE_SIZE);
    setExpanded(true);
  };

  return (
    <section className="mb-4 min-w-0 overflow-hidden rounded-[1.4rem] border border-border bg-card text-card-foreground shadow-sm"
      dir={ar ? "rtl" : "ltr"} aria-label={ar ? "تقرير حالة الغرفة" : "Room status report"}>
      <button type="button" onClick={() => setExpanded(value => !value)} aria-expanded={expanded} aria-controls={panelId}
        className="flex min-h-14 w-full items-center gap-3 px-3.5 py-3 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Activity className="h-5 w-5" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold">{ar ? "تقرير حالة الغرفة" : "Room status report"}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
            <span className={live ? "h-2 w-2 rounded-full bg-emerald-500" : "h-2 w-2 rounded-full bg-muted-foreground"} aria-hidden="true" />
            <span>{statusCopy}</span>
            {hasSnapshot && <><span aria-hidden="true">·</span><span>{rows.length} {ar ? "عضو" : "members"}</span></>}
          </span>
        </span>
        <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-muted-foreground motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>
      <div className="grid grid-cols-2 gap-1.5 px-3 pb-3 sm:grid-cols-3 sm:px-4">
        <button type="button" onClick={() => changeFilter("all")} aria-pressed={expanded && filter === "all"}
          className="flex min-h-12 min-w-0 items-center gap-1.5 rounded-xl border border-primary/20 bg-primary/5 px-2 py-2 sm:px-2.5 text-start text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary aria-pressed:ring-1 aria-pressed:ring-primary">
          <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 text-xs font-semibold">{ar ? "الكل" : "All members"}</span>
          <bdi className="text-sm font-black tabular-nums">{hasSnapshot ? rows.length : "—"}</bdi>
        </button>
        {ROOM_STATUS_ORDER.map(status => {
          const { Icon, tone } = STATUS[status];
          return <button key={status} type="button" onClick={() => changeFilter(status)} aria-pressed={expanded && filter === status}
            className={`flex min-h-12 min-w-0 items-center gap-1.5 rounded-xl border px-2 py-2 sm:px-2.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary aria-pressed:ring-1 aria-pressed:ring-primary ${tone}`}>
            <Icon aria-hidden="true" className="hidden h-4 w-4 shrink-0 min-[360px]:block" />
            <span className="min-w-0 flex-1 break-words text-xs font-semibold">{STATUS[status][language]}</span>
            <bdi className="text-sm font-black tabular-nums">{hasSnapshot ? counts[status] : "—"}</bdi>
          </button>;
        })}
      </div>
      {expanded && <div id={panelId} className="border-t border-border px-3 pb-3 pt-3 sm:px-4">
        <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
          {ar ? "الحالة حسب مؤقت الدراسة وآخر تحديث له، وليست دليلاً على نشاط الطالب خارج الموقع." : "Status reflects timer activity and recent updates, not a student's activity away from the site."}
        </p>
        <label className="mb-3 flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input type="search" value={search} onChange={event => { setSearch(event.target.value); setLimit(PAGE_SIZE); }}
            aria-label={ar ? "ابحث عن طالب" : "Search students"}
            placeholder={ar ? "ابحث بالاسم أو المهمة…" : "Search name or task…"}
            className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground" />
        </label>
        {!hasSnapshot ? <p role="status" className="py-4 text-center text-sm text-muted-foreground">
          {loading ? (ar ? "جارٍ تحميل حالة الأعضاء…" : "Loading member status…") : (ar ? "تعذر تأكيد حالة الغرفة. بانتظار الاتصال." : "Room status could not be confirmed. Waiting for connection.")}
        </p> : filtered.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">
          {ar ? "لا يوجد أعضاء مطابقون." : "No matching members."}
        </p> : <ul className="divide-y divide-border">
          {filtered.slice(0, limit).map(row => {
            const { Icon, tone } = STATUS[row.status];
            const detail = [row.subject ? SUBJECT[row.subject]?.[language] ?? row.subject : "", row.mission].filter(Boolean).join(" · ");
            return <li key={row.userId} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto_5rem]">
              <button type="button" onClick={() => onProfile(row.userId)} className="row-span-2 flex min-h-11 min-w-0 flex-col sm:row-span-1 justify-center rounded-lg px-1 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary hover:text-primary">
                <span className="max-w-full break-words text-sm font-bold [overflow-wrap:anywhere]">{row.name}{row.isMe && <span className="ms-1 text-xs font-medium text-muted-foreground">{ar ? "(أنت)" : "(You)"}</span>}</span>
                {detail && <span className="max-w-full truncate text-xs text-muted-foreground" title={detail}>{detail}</span>}
              </button>
              <span className={`col-start-2 row-start-1 inline-flex min-w-0 max-w-full items-center justify-self-end gap-1 rounded-full border px-2 py-1 text-xs font-semibold ${tone}`}><Icon className="h-3 w-3 shrink-0" aria-hidden="true" />{STATUS[row.status][language]}</span>
              <bdi className="col-start-2 row-start-2 min-w-[4.4rem] text-end font-mono sm:col-start-3 sm:row-start-1 text-xs font-semibold tabular-nums text-muted-foreground" title={ar ? "المؤقت الحالي" : "Current timer"}>{row.seconds === null ? "—" : formatStudyTimer(row.seconds)}</bdi>
            </li>;
          })}
        </ul>}
        {filtered.length > limit && <button type="button" onClick={() => setLimit(value => value + PAGE_SIZE)}
          className="mt-3 min-h-11 w-full rounded-xl border border-border text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {ar ? "عرض المزيد" : "Show more"} ({filtered.length - limit})
        </button>}
      </div>}
    </section>
  );
}
