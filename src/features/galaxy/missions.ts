import type { GalaxyItem } from "./catalog";

export const TECH_SUBJECTS = {
  physics: { ar: "الفيزياء", en: "Physics", color: "#facc15" },
  chemistry: { ar: "الكيمياء", en: "Chemistry", color: "#fb923c" },
  biology: { ar: "الأحياء", en: "Biology", color: "#4ade80" },
  math: { ar: "الرياضيات", en: "Mathematics", color: "#a78bfa" },
  english: { ar: "الإنكليزي", en: "English", color: "#38bdf8" },
} as const;
export type TechSubject = keyof typeof TECH_SUBJECTS;
export const TECH_IDS = Object.keys(TECH_SUBJECTS) as TechSubject[];
export const BUILDING_SUBJECT = { beacon: "math", solar: "physics", greenhouse: "biology", telescope: "physics", relay: "english", habitat: "math", shuttle: "chemistry" } as const satisfies Record<GalaxyItem, TechSubject>;
export const UPGRADE_MINUTES = 60;

export type SavedSession = { id: string; created_at: string; duration_seconds: number; subject: string };
const dayFormatter = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Baghdad", year: "numeric", month: "2-digit", day: "2-digit"});
export function baghdadDay(date: Date) {
  const parts = dayFormatter.formatToParts(date);
  return ["year", "month", "day"].map(key => parts.find(p => p.type === key)?.value ?? "").join("-");
}
export function normalizeTechSubject(subject: string): TechSubject | null {
  const s = subject.toLowerCase().normalize("NFKC").replace(/[\u064b-\u065f\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/\s+/g, " ").trim();
  if (/physics|فيزيا/.test(s)) return "physics";
  if (/chemistry|كيميا/.test(s)) return "chemistry";
  if (/biology|احياء/.test(s)) return "biology";
  if (/math|رياضيات/.test(s)) return "math";
  if (/english|انكليزي|انجليزي|انكليزية|انجليزية|انكليزيه|انجليزيه|انگليزي/.test(s)) return "english";
  return null;
}
const blank = () => ({physics: 0, chemistry: 0, biology: 0, math: 0, english: 0});
export function missionProgress(sessions: SavedSession[], day: string) {
  const totals = blank(), daily = blank();
  let todaySeconds = 0;
  const seen = new Set<string>();
  const days: Record<string, { seconds: number; subjects: ReturnType<typeof blank> }> = {};
  for (const session of sessions) {
    if (seen.has(session.id) || !Number.isFinite(session.duration_seconds) || session.duration_seconds <= 0) continue;
    const date = new Date(session.created_at);
    if (!Number.isFinite(date.getTime())) continue;
    const dateKey = baghdadDay(date);
    if (dateKey > day) continue;
    seen.add(session.id);
    const seconds = Math.floor(session.duration_seconds);
    const subject = normalizeTechSubject(session.subject);
    const bucket = days[dateKey] ?? (days[dateKey] = {seconds: 0, subjects: blank()});
    bucket.seconds += seconds;
    if (subject) { totals[subject] += seconds; bucket.subjects[subject] += seconds; }
    if (dateKey === day) { todaySeconds += seconds; if (subject) daily[subject] += seconds; }
  }
  const focusFor = (d: string) => TECH_IDS[Math.floor(Date.parse(d + "T00:00:00Z") / 86400000) % TECH_IDS.length] ?? TECH_IDS[0];
  const focus = focusFor(day);
  let missionCredits = 0;
  for (const [date, bucket] of Object.entries(days)) {
    if (bucket.seconds >= 900) missionCredits += 1;
    if (bucket.seconds >= 1800) missionCredits += 2;
    if (bucket.subjects[focusFor(date)] >= 900) missionCredits += 2;
  }
  return { todaySeconds, totals, daily, focus, missionCredits,
    missions: [
      { id: "supply", seconds: todaySeconds, target: 900, reward: 1 },
      { id: "repair", seconds: todaySeconds, target: 1800, reward: 2 },
      { id: "research", seconds: daily[focus], target: 900, reward: 2 },
    ] as const };
}
export type MissionProgress = ReturnType<typeof missionProgress>;
export function buildingLevel(id: GalaxyItem, progress?: MissionProgress) {
  return Math.min(5, 1 + Math.floor((progress?.totals[BUILDING_SUBJECT[id]] ?? 0) / (UPGRADE_MINUTES * 60)));
}
