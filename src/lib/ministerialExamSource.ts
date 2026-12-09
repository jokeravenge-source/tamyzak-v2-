type Round = "preliminary" | "first" | "second" | "third" | "supplementary" | "special";
export type ExamSource = { year: number; round: Round; qualifier?: string; questionNumber?: string; paperUrl?: string };

const roundNames: Record<Round, { ar: string; en: string }> = {
  preliminary: { ar: "التمهيدي", en: "Preliminary" },
  first: { ar: "الدور الأول", en: "First round" },
  second: { ar: "الدور الثاني", en: "Second round" },
  third: { ar: "الدور الثالث", en: "Third round" },
  supplementary: { ar: "الدور التكميلي", en: "Supplementary round" },
  special: { ar: "الدور الخاص", en: "Special round" },
};

const normalize = (s: string) => s.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf))
  .replace(/[أإآ]/g, "ا").replace(/[\u064b-\u065f\u0670ـ\u200e\u200f]/g, "").trim();

const qualifiers: [RegExp, string][] = [
  [/خارج (?:العراق|القطر)|خارجية|خارجي|(?:^|[\s/])خ(?=$|[\s/])/g, "خارج العراق"],
  [/المتميزين|متميزين|للمتميزين/g, "المتميزين"],
  [/التكميلي|تكميلي|التكامل/g, "التكميلي"],
  [/التطبيقي|تطبيقي/g, "التطبيقي"],
  [/الاحيائي|احيائي/g, "الأحيائي"],
  [/الادبي|ادبي/g, "الأدبي"],
  [/العلمي|علمي/g, "العلمي"],
  [/نازحين|النازحين/g, "النازحين"],
  [/(?:^|[\s/])م(?=$|[\s/])/g, "م"],
  [/(?:^|[\s/])ب(?=$|[\s/])/g, "ب"],
  [/(?:^|[\s/])ا(?=$|[\s/])/g, "أ"],
];

function parsePart(value: string): ExamSource | null {
  const s = normalize(value);
  const years = [...s.matchAll(/(^|[^\d])(19[89]\d|20\d\d)(?!\d)/g)];
  if (years.length !== 1) return null;
  const year = Number(years[0][2]);
  const offset = years[0].index + years[0][1].length;
  const stamp = s.slice(0, offset) + " # " + s.slice(offset + 4);
  const shorthandRound = stamp.match(/^\s*(?:#\s*\/\s*([123])|([123])\s*\/\s*#)(?=\s|\/|$)/u);
  const tags: string[] = [];
  let rest = stamp;
  for (const [rule, label] of qualifiers) {
    if (label === "التكميلي" && !/د\s*[123]|[123]\s*د|\/\s*[123]|(?:ال)?(?:اول|ثاني|ثالث)/.test(rest)) continue;
    rest = rest.replace(rule, () => { tags.push(label); return " "; });
  }
  const code = rest.replace(/[\s/#]/g, "").toLowerCase();
  const round = shorthandRound
    ? ({ "1": "first", "2": "second", "3": "third" } as const)[(shorthandRound[1] || shorthandRound[2]) as "1" | "2" | "3"]
    : /^(?:د1|1د|(?:الدور|دور)?(?:ال)?اول|firstround)$/.test(code) ? "first"
    : /^(?:د2|2د|(?:الدور|دور)?(?:ال)?ثاني|secondround)$/.test(code) ? "second"
    : /^(?:د3|3د|(?:الدور|دور)?(?:ال)?ثالث|thirdround)$/.test(code) ? "third"
    : /^(?:ت|(?:الدور|دور)?(?:ال)?تمهيدي|preliminary(?:round)?)$/.test(code) ? "preliminary"
    : /^(?:(?:الدور|دور)?(?:ال)?تكميلي|supplementary(?:round)?)$/.test(code) ? "supplementary"
    : /^(?:(?:الدور|دور)?(?:ال)?خاص|specialround)$/.test(code) ? "special"
    : undefined;
  // A numerical tag must contain only the already recognized qualifiers and round.
  if (!round || (shorthandRound && !/^[123]$/.test(code))) return null;
  return { year, round, qualifier: tags.length ? [...new Set(tags)].join("، ") : undefined };
}

/** Read only explicit source annotations. Do not infer a year or round from question wording. */
export function getMinisterialExamSources(question: string, verifiedSources: readonly ExamSource[] = []): ExamSource[] {
  const found = new Map<string, ExamSource>();
  for (const match of question.matchAll(/\(([^()\r\n]{2,160})\)/g)) {
    const entries = normalize(match[1]).split(/\s+[\/–—-]\s+|[،,؛;]|\s+و\s*/);
    // Try the whole note first: spaces around a single slash may belong to one reference.
    const single = parsePart(match[1]);
    for (const ref of single ? [single] : entries.map(parsePart)) {
      if (ref) found.set(`${ref.year}:${ref.round}:${ref.qualifier ?? ""}`, ref);
    }
  }
  for (const ref of verifiedSources) {
    found.set(`${ref.year}:${ref.round}:${ref.qualifier ?? ""}`, ref);
  }
  return [...found.values()];
}

export function formatMinisterialExamSource(source: ExamSource, language: "ar" | "en") {
  const year = language === "ar" ? new Intl.NumberFormat("ar-IQ", { useGrouping: false }).format(source.year) : String(source.year);
  return [year, roundNames[source.round][language], source.qualifier, source.questionNumber && (language === "ar" ? "س " : "Q ") + source.questionNumber].filter(Boolean).join(" · ");
}
