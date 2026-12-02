const subjects: Record<string, string> = {
  physics: "الفيزياء", chemistry: "الكيمياء", biology: "الأحياء", math: "الرياضيات",
  arabic: "العربي", english: "الإنكليزي", english_literature: "الأدب الإنكليزي", french: "الفرنسي", islamic: "الإسلامية",
};
const minuteMs = 60_000;
const timeInBaghdad = new Intl.DateTimeFormat("ar-IQ", { timeZone: "Asia/Baghdad", hour: "numeric", minute: "2-digit" });
const localHour = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Baghdad" });
const studentNumber = new Intl.NumberFormat("ar-IQ");

export type SessionTopic = { subject: string; chapter: number; language: "ar" | "en" };
export type SessionPostKind = "session" | "break" | "battle";
export type SessionNotice = { kind: "session" | "break"; studentCount: number } | { kind: "battle"; winner: SessionTopic };

// Baghdad is UTC+03:00 year-round, so local hour boundaries align with UTC.
// Breaks use their own :55 reservation key, including during the rollout from
// the old schedule that reserved a break at the same time as the start post.
export function sessionAnnouncementSlot(now: number): number {
  const hour = Math.floor(now / (60 * minuteMs)) * 60 * minuteMs;
  return now - hour >= 55 * minuteMs ? hour + 55 * minuteMs : hour;
}

export function dueSessionPosts(slotTime: number, now: number): SessionPostKind[] {
  const elapsed = now - slotTime;
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= 5 * minuteMs) return [];
  const minute = new Date(slotTime).getUTCMinutes();
  if (minute === 55) return ["break"];
  if (minute !== 0) return [];
  if (elapsed < 3 * minuteMs) return ["session"];
  // Keep the existing three-hour Battle Royale schedule and voting windows.
  return Number(localHour.format(slotTime)) % 3 === 0 ? ["battle"] : [];
}

export function makeSessionNotice(slot: string, origin: string, notice: SessionNotice) {
  const link = new URL("/room?code=37ECJK", origin);
  if (link.protocol !== "https:") throw new Error("INVALID_SITE_URL");
  const slotTime = Date.parse(slot);
  const returnTime = timeInBaghdad.format(slotTime + 5 * minuteMs);

  let text: string;
  if (notice.kind === "battle") {
    const { winner } = notice;
    text = `⚔️ تحدّي نهاية السشن\n\nفاز بالتصويت: ${subjects[winner.subject] ?? winner.subject} · الفصل ${winner.chapter} · المنهج ${winner.language === "ar" ? "العربي" : "الإنكليزي"}\nتبدأ الجولة الساعة ${returnTime} بتوقيت بغداد. ادخل غرفة تميّزك واضغط «انضم للتحدّي» قبل البداية.`;
  } else {
    if (!Number.isSafeInteger(notice.studentCount) || notice.studentCount < 0) throw new Error("ROOM_COUNT_UNAVAILABLE");
    const countLine = `👥 عدد الطلاب بالغرفة هسه · ${studentNumber.format(notice.studentCount)}`;
    if (notice.kind === "break") {
      text = `☕ استراحة ٥ دقايق\nنرجع الساعة ${returnTime} بتوقيت بغداد.\n\n${countLine}`;
    } else {
      const hour = Number(localHour.format(slotTime));
      const from = timeInBaghdad.format(slotTime);
      const until = timeInBaghdad.format(slotTime + 55 * minuteMs);
      text = `♥️ بدأ السشن ${studentNumber.format(hour + 1)}\n${from} – ${until} بتوقيت بغداد\n٥٥ دقيقة دراسة + ٥ دقايق استراحة\n\n${countLine}\nادخل غرفة تميّزك واستعد للدراسة.`;
    }
  }

  return { text: `${text}\n\n${link}`, link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [[{ text: "ادخل غرفة تميّزك", url: link.toString() }]] } };
}
