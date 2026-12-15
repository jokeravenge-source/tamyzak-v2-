import { useState } from "react";
import { ArrowLeft, ArrowRight, Clock3, RefreshCw, Trophy } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { EidiytakBanner } from "@/components/home/EidiytakCard";
import type { AppLanguage } from "@/components/LanguageGate";
import { contestDate, contestTime, eidiytakRequest, useEidiytak } from "@/lib/eidiytak";

export default function Eidiytak({ language, userId, onBack, onStudy, admin = false }: {
  language: AppLanguage;
  userId: string | null;
  onBack?: () => void;
  onStudy?: () => void;
  admin?: boolean;
}) {
  const ar = language === "ar";
  const queryClient = useQueryClient();
  const board = useEidiytak(userId, true);
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const Back = ar ? ArrowRight : ArrowLeft;
  const mutation = useMutation({
    mutationFn: () => eidiytakRequest(admin ? "finalize" : "join"),
    onSuccess: (result) => {
      queryClient.setQueryData(["eidiytak", userId, true], result);
      queryClient.setQueryData(["eidiytak", userId, false], result);
      setConfirmFinalize(false);
    },
    onError: () => void board.refetch(),
  });
  const data = board.data;
  const winner = data?.phase === "final" ? data.leaders.find(row => row.place === 1) : undefined;
  const dateText = data && (ar
    ? `تنتهي ${contestDate(data.endsAt, language)} بتوقيت بغداد`
    : `Ends ${contestDate(data.endsAt, language)} Baghdad time`);
  const error = mutation.error?.message;
  const errors: Record<string, string> = {
    authentication_required: ar ? "سجّل دخولك من جديد وبعدين جرّب تنضم." : "Sign in again, then try joining.",
    eidiytak_student_required: ar ? "انضم للمسابقة من حساب طالب مسجّل." : "Join with a registered student account.",
    eidiytak_registration_closed: ar ? "التسجيل بالمسابقة مغلق حالياً." : "Contest registration is closed.",
    eidiytak_timers_pending: ar ? "أكو مؤقتات بعدها ديحفظ وقتها. حدّث النتائج بعد ما يكتمل الحفظ."
      : "Some timers are still saving. Refresh once the saves finish.",
    eidiytak_tied_first: ar ? "أكو تعادل تام بالمركز الأول ويحتاج مراجعة الإدارة."
      : "First place is tied and needs admin review.",
  };
  const errorText = (error && errors[error]) ?? (ar ? "ما اكتملت العملية. جرّب مرة ثانية." : "That action could not be completed. Try again.");

  return (
    <section className="mx-auto max-w-3xl space-y-4 px-4 pb-28 pt-4" dir={ar ? "rtl" : "ltr"} aria-label={ar ? "مسابقة عيديتك" : "Eidiytak contest"}>
      {onBack && <Button variant="ghost" className="min-h-11" onClick={onBack}><Back className="size-4" />{ar ? "رجوع" : "Back"}</Button>}
      <EidiytakBanner language={language} />
      {!userId ? <p>{ar ? "سجّل دخولك حتى تشارك." : "Sign in to take part."}</p>
        : !data ? (
          <div className="rounded-2xl border border-border bg-card p-4" role="status">
            {board.isError ? (
              <>
                <p>{ar ? "تعذّر تحميل المسابقة." : "The contest could not be loaded."}</p>
                <Button variant="outline" className="mt-2 min-h-11" onClick={() => void board.refetch()}>{ar ? "إعادة المحاولة" : "Try again"}</Button>
              </>
            ) : (ar ? "جاري تحميل المسابقة…" : "Loading the contest…")}
          </div>
        ) : (
          <>
            <div className="space-y-3 rounded-3xl border border-border bg-card p-4 text-card-foreground sm:p-6">
              <p className="flex items-center gap-2 text-sm font-bold"><Clock3 aria-hidden="true" className="size-4 shrink-0" />{dateText}</p>
              {data.phase === "upcoming" && <p>{ar ? `تبدأ ${contestDate(data.startsAt, language)} بتوقيت بغداد` : `Starts ${contestDate(data.startsAt, language)} Baghdad time`}</p>}
              {data.phase === "open" && (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {ar ? "انضم وادرس بمؤقّت تميّزك. احفظ الجلسة قبل الموعد حتى ينحسب وقت التركيز من لحظة انضمامك. ينعرض اسمك بجدول الترتيب."
                    : "Join and study with the Tamayzak timer. Save before the deadline to count focus time recorded after joining. Your display name appears on the leaderboard."}
                </p>
              )}
              {data.phase === "review" && <p className="font-bold">{ar ? "خلصت المسابقة. النتائج بانتظار الاعتماد." : "The contest is over. Results are awaiting approval."}</p>}
              {data.phase === "final" && <p className="font-bold">{ar ? "النتائج النهائية" : "Final results"}</p>}
              {winner && (
                <p className="flex flex-wrap items-center gap-2 rounded-xl bg-primary/10 p-3 font-black text-foreground">
                  <Trophy aria-hidden="true" className="size-5 text-primary" />
                  {ar ? "الفائز بـ100 دولار" : "$100 winner"} <bdi>{winner.name || (ar ? "طالب" : "Student")}</bdi>
                </p>
              )}
              {data.joined && (
                <p className="text-sm font-extrabold">
                  {ar ? "وقتك بالمسابقة" : "Your contest time"} <bdi className="tabular-nums">{contestTime(data.seconds, language)}</bdi>
                  {data.place !== null && <> · {ar ? "ترتيبك" : "Your rank"} <bdi>#{data.place}</bdi></>}
                </p>
              )}
              {!admin && data.phase === "open" && (data.joined
                ? <Button className="min-h-11" onClick={onStudy}>{ar ? "افتح مؤقّت الدراسة" : "Open the study timer"}</Button>
                : <Button className="min-h-11" disabled={mutation.isPending} aria-busy={mutation.isPending} onClick={() => mutation.mutate()}>
                    {mutation.isPending ? (ar ? "جاري الانضمام…" : "Joining…") : (ar ? "انضم للمسابقة" : "Join the contest")}
                  </Button>
              )}
              {error && <p role="alert" className="text-sm text-destructive">{errorText}</p>}
            </div>

            <div className="rounded-3xl border border-border bg-card p-4 text-card-foreground sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-black"><Trophy aria-hidden="true" className="size-5 shrink-0 text-primary" />{ar ? "المتصدرون" : "Leaderboard"}</h2>
                <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label={ar ? "حدّث الترتيب" : "Refresh leaderboard"} disabled={board.isFetching} onClick={() => void board.refetch()}><RefreshCw className="size-4" /></Button>
              </div>
              <p className="mb-3 text-xs text-muted-foreground">{new Intl.NumberFormat(ar ? "ar-IQ" : "en-GB").format(data.entrantCount)} {ar ? "مشارك" : "participants"}</p>
              {data.leaders.length === 0 ? <p className="text-sm text-muted-foreground">{ar ? "بعد ماكو وقت دراسة محسوب." : "No study time has been scored yet."}</p> : (
                <ol className="divide-y divide-border">
                  {data.leaders.map((row, index) => (
                    <li key={index} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 py-3 text-sm">
                      <bdi className="font-black text-primary">#{row.place}</bdi>
                      <span className="min-w-0 break-words font-bold" dir="auto">{row.name || (ar ? "طالب" : "Student")}{row.mine ? (ar ? " (إنت)" : " (you)") : ""}</span>
                      <bdi className="font-extrabold tabular-nums">{contestTime(row.seconds, language)}</bdi>
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {ar ? "التصنيف حسب وقت التركيز المحفوظ. إذا تساوت الساعات، يتقدّم اللي وصل للمجموع قبل." : "Ranked by saved focus time. If totals match, the student who reached that total first ranks higher."}
              </p>
            </div>
            {admin && data.phase === "review" && (
              <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
                <p className="text-sm">
                  {data.tiedFirst
                    ? (ar ? "المركز الأول متعادل. راجع السجلات قبل إعلان الفائز." : "First place is tied. Review the records before announcing a winner.")
                    : (ar ? "راجع أوقات الدراسة قبل اعتماد النتيجة وتسليم الجائزة." : "Review the recorded study time before approving the result and awarding the prize.")}
                </p>
                {confirmFinalize ? (
                  <div className="flex flex-wrap gap-2">
                    <Button className="min-h-11" disabled={mutation.isPending || data.tiedFirst} onClick={() => mutation.mutate()}>{ar ? "تأكيد اعتماد النتائج" : "Confirm final results"}</Button>
                    <Button variant="outline" className="min-h-11" onClick={() => setConfirmFinalize(false)}>{ar ? "إلغاء" : "Cancel"}</Button>
                  </div>
                ) : <Button className="min-h-11" disabled={data.tiedFirst} onClick={() => setConfirmFinalize(true)}>{ar ? "اعتماد النتائج" : "Finalize results"}</Button>}
              </div>
            )}
          </>
        )}
    </section>
  );
}
