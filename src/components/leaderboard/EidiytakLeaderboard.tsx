import { Crown, Medal, RefreshCw, Trophy } from "lucide-react";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import type { AppLanguage } from "@/components/LanguageGate";
import { contestTime, type EidiytakLeader, type EidiytakState } from "@/lib/eidiytak";
import { splitEidiytakStandings } from "@/lib/eidiytakStandings";
import "./eidiytakLeaderboard.css";

type Props = {
  language: AppLanguage;
  data: EidiytakState;
  refreshing: boolean;
  onRefresh: () => void;
};

function StudentAvatar({ row, size, fallback }: { row: EidiytakLeader; size: number; fallback: string }) {
  const firstLetter = Array.from(row.name?.trim() || fallback)[0];
  return (
    <span className="eidiytak-board-avatar" aria-hidden="true">
      {row.gender === "female" || row.gender === "male" ? (
        <CharacterAvatar gender={row.gender} traits={row.traits} size={size} />
      ) : <span className="eidiytak-board-initial">{firstLetter}</span>}
    </span>
  );
}

export function EidiytakLeaderboard({ language, data, refreshing, onRefresh }: Props) {
  const ar = language === "ar";
  const t = (english: string, arabic: string) => ar ? arabic : english;
  const format = new Intl.NumberFormat(ar ? "ar-IQ" : "en-GB");
  const { podium, standings } = splitEidiytakStandings(data.leaders, data.tiedFirst);
  const name = (row: EidiytakLeader) => row.name?.trim() || t("Student", "طالب");
  const rank = (row: EidiytakLeader) => format.format(row.place);

  return (
    <section className="eidiytak-board" dir={ar ? "rtl" : "ltr"} aria-labelledby="eidiytak-board-title">
      <header className="eidiytak-board-header">
        <div>
          <h2 id="eidiytak-board-title"><Trophy aria-hidden="true" />{t("Leaderboard", "المتصدرون")}</h2>
          <p>{format.format(data.entrantCount)} {t("participants", "مشارك")}</p>
        </div>
        <button type="button" className="eidiytak-board-refresh" aria-label={t("Refresh leaderboard", "حدّث الترتيب")} disabled={refreshing} onClick={onRefresh}>
          <RefreshCw aria-hidden="true" className={refreshing ? "eidiytak-board-spinning" : undefined} />
        </button>
      </header>
      <span className="sr-only" role="status">{refreshing ? t("Updating standings…", "جاري تحديث الترتيب…") : ""}</span>
      {data.leaders.length === 0 ? (
        <p className="eidiytak-board-empty">{t("No study time has been scored yet.", "بعد ماكو وقت دراسة محسوب.")}</p>
      ) : (
        <>
          <p className="eidiytak-board-time-label">{t("Study time · hours : minutes : seconds", "وقت الدراسة · ساعة : دقيقة : ثانية")}</p>
          {podium.length > 0 && (
            <ol className="eidiytak-board-podium" dir="ltr" aria-label={t("Top three students", "الطلاب الثلاثة الأوائل")}>
              {podium.map(row => (
                <li key={row.place} value={row.place} data-place={row.place} className="eidiytak-board-podium-entry" dir={ar ? "rtl" : "ltr"} aria-current={row.mine ? "true" : undefined}>
                  <div className="eidiytak-board-stage">
                    {row.place === 1 && <Crown className="eidiytak-board-crown" aria-hidden="true" fill="currentColor" strokeWidth={1.5} />}
                    <span className="eidiytak-board-medallion" title={t("Place", "المركز")}><span className="sr-only">{t("Place", "المركز")} </span><bdi>{rank(row)}</bdi></span>
                    <StudentAvatar row={row} size={144} fallback={name(row)} />
                  </div>
                  <div className="eidiytak-board-podium-details">
                    <bdi className="eidiytak-board-name">{name(row)}</bdi>
                    {row.mine && <span className="eidiytak-board-you">{t("You", "أنت")}</span>}
                    <bdi dir="ltr" className="eidiytak-board-time">{contestTime(row.seconds, language)}</bdi>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {standings.length > 0 && (
            <ol className="eidiytak-board-standings" start={standings[0].place} aria-label={t("Standings", "الترتيب")}>
              {standings.map((row, index) => (
                <li key={`${row.place}-${index}`} value={row.place} className="eidiytak-board-row" aria-current={row.mine ? "true" : undefined}>
                  <div className="eidiytak-board-row-rank"><Medal aria-hidden="true" /><bdi>{rank(row)}</bdi></div>
                  <StudentAvatar row={row} size={48} fallback={name(row)} />
                  <div className="eidiytak-board-row-person">
                    <bdi className="eidiytak-board-name">{name(row)}</bdi>
                    {row.mine && <span className="eidiytak-board-you">{t("You", "أنت")}</span>}
                  </div>
                  <bdi dir="ltr" className="eidiytak-board-time">{contestTime(row.seconds, language)}</bdi>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <p className="eidiytak-board-note">{t("Ranked by saved focus time. If totals match, the student who reached that total first ranks higher.", "التصنيف حسب وقت التركيز المحفوظ. إذا تساوت الساعات، يتقدّم اللي وصل للمجموع قبل.")}</p>
    </section>
  );
}
