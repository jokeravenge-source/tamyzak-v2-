export const target = "@a6th_dhs";
export const site = "https://tamyzak.lovable.app/summaries?lang=ar";
const subjects: Record<string, string> = {physics:"الفيزياء",chemistry:"الكيمياء",biology:"الأحياء",math:"الرياضيات",english:"الإنجليزية",french:"الفرنسية",arabic:"العربية",islamic:"التربية الإسلامية"};
function oneLine(s: string) {
  return s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();
}
export function inPostingWindow(t: Date) {
  const b = new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Baghdad",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(t);
  return b.startsWith("18:") && Number(b.split(":")[1]) < 15;
}
export function hasPostingRights(chat: Record<string,unknown> | undefined, member: Record<string,unknown> | undefined) {
  return chat?.type === "channel" && chat?.username?.toString().toLowerCase() === target.slice(1)
    && (member?.status === "creator" || (member?.status === "administrator" && member.can_post_messages === true));
}
export function dailyText(row: {title:string; subject:string; lead:string}) {
  return [
    "📚 ملخّص اليوم | السادس العلمي",
    (subjects[row.subject] || "ملخصات تميّزك") + " · " + oneLine(row.title).slice(0,160),
    "",
    oneLine(row.lead).slice(0,600),
    "",
    "📎 افتح مكتبة الملخصات وابحث عن العنوان أعلاه:",
    site,
    "تميّزك | #ملخص_اليوم"
  ].join("\n");
}
