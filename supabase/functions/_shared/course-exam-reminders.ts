import { callTelegramGateway, verifyTamayzakBotConnection } from "./telegram-gateway.ts";

const subjects: Record<string, string> = {
  islamic: "التربية الإسلامية", arabic: "اللغة العربية", english: "اللغة الإنجليزية",
  math: "الرياضيات", physics: "الفيزياء", chemistry: "الكيمياء", biology: "الأحياء",
};
const chapterNames: Record<string, string> = {
  "phys-1": "الفصل الأول · المتسعات", "eng-g3": "الوحدة الثالثة · القواعد",
  "eng-r3": "الوحدة الثالثة · القراءة", "ar-taqdim": "الموضوع الثالث · التقديم والتأخير",
  "isl-3": "الوحدة الثالثة",
};
type Reminder = { delivery_id: string; telegram_id: number; exams: { subject: string; chapter: string; curriculum: string; time: string }[] };
type Query = PromiseLike<{ error: unknown }> & { eq(field: "id", value: string): Query };
type Client = {
  rpc(name: "claim_custom_course_reminders"): PromiseLike<{ data: unknown; error: unknown }>;
  from(name: "telegram_notifications_sent"): { update(update: { message_id: number }): Query; delete(): Query };
};

export async function deliverCustomCourseReminders(admin: Client, now: number) {
  const hour = new Date(now + 3 * 3600_000).getUTCHours();
  if (hour < 7 || hour >= 12) return { sent: 0 };
  const { data, error } = await admin.rpc("claim_custom_course_reminders");
  if (error) return { sent: 0, state: "queue_unavailable" };
  const reminders = (data as Reminder[] | null) ?? [];
  if (!reminders.length) return { sent: 0 };
  const bot = await verifyTamayzakBotConnection();
  let sent = 0;
  const origin = (Deno.env.get("PUBLIC_SITE_URL") || "https://tamyzak.lovable.app").replace(/\/+$/, "");
  for (const item of reminders) {
    const receipt = admin.from("telegram_notifications_sent");
    if (!bot.ok) {
      await receipt.delete().eq("id", item.delivery_id);
      continue;
    }

    const rows = item.exams.map(e => {
      const label = chapterNames[e.chapter] ?? "الفصل الثالث";
      return `• ${e.time} — ${subjects[e.subject]} · ${label} · ${e.curriculum === "ar" ? "عربي" : "إنكليزي"}`;
    });
    const result = await callTelegramGateway("sendMessage", {
      chat_id: item.telegram_id,
      text: "📚 امتحاناتك اليوم في دورات تميّزك\n\n" + rows.join("\n") + "\n\nالأوقات بتوقيت بغداد.",
      reply_markup: { inline_keyboard: [[{ text: "افتح خطة امتحاناتك", url: origin + "/courses" }]] },
    });
    const id = (result.data?.result as { message_id?: number } | undefined)?.message_id;
    if (result.ok && id && Number.isSafeInteger(id)) {
      await receipt.update({ message_id: id }).eq("id", item.delivery_id);
      sent++;
    } else if (Number(result.data?.error_code ?? result.status) === 429) {
      // Telegram definitively rejected the send. Let the next clock tick retry.
      await receipt.delete().eq("id", item.delivery_id);
    }
  }
  return { sent, state: bot.ok ? "processed" : "bot_unavailable" };
}
