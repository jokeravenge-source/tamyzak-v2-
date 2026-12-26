// Shared, deterministic search for approved-summary names. Never use the query
// as an instruction, no AI calls, and no storage URLs or private metadata here.
export const SUMMARY_SEARCH_ALIASES = {
  physics: ["الفيزياء","فيزياء","فيزيا","physics"],
  chemistry: ["الكيمياء","كيمياء","كيميا","كيميائية","chemistry"],
  biology: ["الاحياء","احياء","احيا","biology"],
  math: ["الرياضيات","رياضيات","رياضه","math","mathematics"],
  arabic: ["العربي","العربية","عربي","عربية","arabic"],
  english: ["الانكليزي","الانجليزي","الانكليزية","الانجليزية","انكليزي","انجليزي","english"],
  islamic: ["الاسلامية","اسلامية","اسلاميه","islamic"],
  french: ["الفرنسي","الفرنسية","فرنسي","فرنسية","french"],
  saitoo: ["سايتو","saitoo"],
  success_keys: ["مفاتيح النجاح","success keys"]
} as const;
export type SummarySearchSubject = keyof typeof SUMMARY_SEARCH_ALIASES;
const ordinals: Record<string, string> = {
  اول:"1", ثاني:"2", ثالث:"3", رابع:"4", خامس:"5", سادس:"6", سابع:"7", ثامن:"8", تاسع:"9", عاشر:"10", اولي:"1", ثانيه:"2", ثالثه:"3", رابعه:"4", خامسه:"5", سادسه:"6", سابعه:"7", ثامنه:"8", تاسعه:"9", عاشره:"10",
};
export function normalizeSummaryText(raw: string) {
  return raw.normalize("NFKC").toLocaleLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g,"")
    .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
    .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x660))
    .replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x6f0))
    .replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim();
}
function normalizedChapters(text: string) {
  return text.replace(/(?:^|\s)(الفصل|فصل|chapter|ch|الوحده|وحده|unit|يونت)\s*(\d{1,2}|(?:ال)?(?:اولي|ثانيه|ثالثه|رابعه|خامسه|سادسه|سابعه|ثامنه|تاسعه|عاشره|اول|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر))(?=\s|$)/g, (_m, kind:string, value:string) => {
    const number = ordinals[value.replace(/^ال/,"")] ?? value;
    return " " + (["الوحده","وحده","unit","يونت"].includes(kind) ? "unit" : "chapter") + number;
  }).trim();
}
const ignored = new Set(["ملخص","ملخصات","خلاصه","اريد","اريدلي","اعطيني","نطيني","طلعلي","دزلي","اريدك","مال","من","عن","في","ماده","الماده","لي","ال","سادس","السادس","العلمي","علمي","للصف","summary","summaries","please","the","for"]);
const article = (word:string) => word.length>3 && word.startsWith("ال") ? word.slice(2) : word;
export function parseSummarySearch(raw: string) {
  let text = normalizedChapters(normalizeSummaryText(raw));
  let subject: SummarySearchSubject | undefined;
  for (const [key, names] of Object.entries(SUMMARY_SEARCH_ALIASES)) {
    for (const name of names) {
      const alias = normalizeSummaryText(name);
      if ((" "+text+" ").includes(" "+alias+" ")) {
        subject = key as SummarySearchSubject;
        text = (" "+text+" ").replace(" "+alias+" "," ").trim();
        break;
      }
    }
    if (subject) break;
  }
  const tokens = [...new Set(text.split(" ").filter(w=>w && !ignored.has(w)).map(article))];
  return { subject, tokens, normalized: normalizedChapters(normalizeSummaryText(raw)) };
}
export function summaryNameScore(row: {name:string;subject:string}, query: string): number {
  const parsed = parseSummarySearch(query);
  if (parsed.subject && row.subject !== parsed.subject) return -1;
  const name = normalizedChapters(normalizeSummaryText(row.name));
  const words = name.split(" ").map(article);
  if (!parsed.tokens.length) return parsed.subject ? 1 : 0;
  if (!parsed.tokens.every(token => /^(chapter|unit)\d+$/.test(token)
      ? words.includes(token)
      : words.some(word=>word===token || (token.length>=3 && word.includes(token))))) return -1;
  return 10 + parsed.tokens.filter(token=>words.includes(token)).length*2 +
    (name.includes(parsed.normalized) ? 5 : 0);
}
