import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getNouraContestParticipants, NOURA_CONTEST_TITLE, NOURA_CURRICULUM, NOURA_PARTICIPANTS_PAGE_SIZE } from "@/lib/nouraContestApi";

const copy = {
  ar: {
    participants: "المشاركون", search: "ابحث بالاسم أو معرّف تيليغرام", find: "بحث", refresh: "تحديث",
    name: "الاسم", handle: "معرّف تيليغرام", curriculum: "المنهج", status: "الحالة", score: "النقاط",
    loading: "جارٍ تحميل المشاركين…", empty: "ماكو مشاركين يطابقون البحث.", failed: "تعذّر تحميل المشاركين.",
    denied: "قائمة المشاركين متاحة لمالك لوحة الإدارة.", prev: "السابق", next: "التالي",
    active: "يشارك الآن", completed: "مكتملة", timed_out: "انتهى الوقت",
  },
  en: {
    participants: "Participants", search: "Search by name or Telegram username", find: "Search", refresh: "Refresh",
    name: "Name", handle: "Telegram username", curriculum: "Curriculum", status: "Status", score: "Score",
    loading: "Loading participants…", empty: "No matching participants.", failed: "Couldn’t load participants.",
    denied: "Participant contacts are available to the dashboard owner.", prev: "Previous", next: "Next",
    active: "In progress", completed: "Completed", timed_out: "Time expired",
  },
} as const;

export default function AdminNouraContestTab({ language, ownerId }: { language: AppLanguage; ownerId: string }) {
  const t = copy[language];
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const participants = useQuery({
    queryKey: ["admin-noura-contest-participants", ownerId, search, page],
    queryFn: () => getNouraContestParticipants(search, page),
    retry: false,
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextSearch = input.trim();
    if (nextSearch === search && page === 0) {
      void participants.refetch();
    } else {
      setSearch(nextSearch);
      setPage(0);
    }
  };
  const data = participants.data;

  return <section dir={language === "ar" ? "rtl" : "ltr"} className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-black">{NOURA_CONTEST_TITLE[language]}</h2>
      <Button variant="outline" type="button" disabled={participants.isFetching} onClick={() => void participants.refetch()} className="min-h-11 rounded-xl">
        <RefreshCw aria-hidden="true" className="size-4" />{t.refresh}
      </Button>
    </div>
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      <Input type="search" aria-label={t.search} dir="auto" placeholder={t.search} maxLength={80}
        value={input} onChange={event => setInput(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-xl" />
      <Button type="submit" className="min-h-11 rounded-xl">{t.find}</Button>
    </form>
    {participants.isPending ? <p role="status" className="text-sm text-muted-foreground">{t.loading}</p>
      : participants.isError ? <p role="alert" className="text-sm text-destructive">
        {participants.error.message.includes("ADMIN_REQUIRED") ? t.denied : t.failed}
      </p> : data?.participants.length ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[32rem] text-sm">
            <caption className="px-3 py-2 text-start text-sm font-semibold text-muted-foreground">{t.participants} · {data.total}</caption>
            <thead className="border-y border-border bg-muted/40">
              <tr>{[t.name, t.handle, t.curriculum, t.status, t.score].map(label => <th key={label} scope="col" className="p-3 text-start">{label}</th>)}</tr>
            </thead>
            <tbody>
              {data.participants.map(row => <tr key={row.id} className="border-b border-border last:border-0">
                <td className="p-3 font-medium"><bdi className="[overflow-wrap:anywhere]">{row.participant_name}</bdi></td>
                <td className="p-3"><a href={`https://t.me/${row.telegram_username}`} dir="ltr" target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-primary underline-offset-4 hover:underline">@{row.telegram_username}</a></td>
                <td className="p-3">{NOURA_CURRICULUM[language][row.curriculum]}</td>
                <td className="whitespace-nowrap p-3">{t[row.status]}</td>
                <td className="p-3 tabular-nums">{row.score}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      ) : <p role="status" className="text-sm text-muted-foreground">{t.empty}</p>}
    {data && (page > 0 || data.total > NOURA_PARTICIPANTS_PAGE_SIZE) && <div className="flex items-center justify-end gap-2">
      <Button type="button" variant="outline" className="min-h-11" disabled={page === 0} onClick={() => setPage(value => value - 1)}>{t.prev}</Button>
      <Button type="button" variant="outline" className="min-h-11" disabled={(page + 1) * NOURA_PARTICIPANTS_PAGE_SIZE >= data.total} onClick={() => setPage(value => value + 1)}>{t.next}</Button>
    </div>}
  </section>;
}
