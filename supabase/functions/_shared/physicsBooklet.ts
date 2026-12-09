import { PHYSICS_BOOKLET_QUESTIONS } from "./physicsBookletQuestions.ts";
import { englishExamRounds, normalizeScienceQuestion, type PhysicsBookletEvidence, type PhysicsBookletQuestion } from "./scienceEvidence.ts";

const title = "الأفضل في حلول الفيزياء — خالد الحيالي";
const examRequest = /وزاري|دور\s+(?:ال)?(?:اول|ثاني|ثالث|تمهيدي)/u;
const datesRequest = /(?:^|[\s؟?،.])و?(?:ب?اي|ب?يا)\s*(?:سنه|عام|دور)|سنه\s+(?:ورود|السوال|السؤال|الوزاري|ودور)|السنه\s+والدور|شنو\s+(?:السنه|سنته|دوره)|(?:متي|يمته|شوكت)\s+(?:ورد|اجا|اجه|انطرح)|^(?:و\s*)?ال(?:سنه|دور)[؟?\s]*$|\b(?:what|which)\s+(?:exam\s+)?(?:year|round)\b/iu;
const explanationRequest = /(?:^|[\s،؟?:])(?:و)?(?:اشرح(?:لي)?|حل(?:لي|ه|ها)?|جاوب(?:ني)?|وضح(?:لي)?|الشرح|الحل|الجواب)(?=[\s،؟?:]|$)|\b(?:explain|solve)\b/iu;
const physicsWord = /فيزياء|متسع|مكثف|الكهرومغناطيس|حث (?:ذات|متبادل)|التيار المتناوب|ضوئي|ليزر|كوانتم|نووي|جهد كهرب|فرق جهد|فراداي|لنز|لورنتز|فوتون|راده|ترانزستور|دايود|كومبتن/u;
const otherSubject = /كيمياء|احياء|رياضيات|الاسلاميه|الادب|قواعد العربي|انكليزي|فرنسي/u;
const chapterOrdinals = ["اول", "ثاني", "ثالث", "رابع", "خامس", "سادس", "سابع", "ثامن", "تاسع", "عاشر"];
const stopWords = new Set(`اريد اريدك شرح اشرح اشرحلي عطيني انطيني اعطيني نطيني اذكر علل عرف وضح اكتب اوجد احسب
ما ماذا لماذا لماذاك شنو شلون هل وين من في على الى عن بين مع ثم او و اذا عند خلال كل اي هذا هذه هذي ذلك تلك
السوال سؤال سوال الاساله اسيله اسئله اسالة الاسئلة الوزاري الوزاريات وزاريات وزاري وزاريه الاسئله سؤالين مثال امثله
الدور دور والدور ودور دوره السنه سنه سنته عام ورود ورد اجا اجه ظهر انطرح متي يمته شوكت بيا باي وبيا وباي هالسوال هالسؤال بالوزاري ولهذا
الفصل فصل بالفصل للفصل بفصل لفصل اول ثاني ثالث تمهيدي رابع خامس سادس سابع ثامن تاسع عاشر الفيزياء فيزياء التالي الاتيه
التي التى الذي التيه يكون تكون يساوي مقدار نتيجه النتيجه السبب القانون العلاقه الفرق حالات الحاله حسب الملف الملزمه`.split(/\s+/u));

const numbers = (value: string) => value.replace(/[٠-٩۰-۹]/gu, digit => (
  String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660))
));
const simpleArabic = (value: string) => numbers(value.normalize("NFKC"))
  .replace(/[إأآٱ]/gu, "ا").replace(/ى/gu, "ي").replace(/ة/gu, "ه").replace(/ـ|\p{M}/gu, "")
  .toLowerCase();
const termsFor = (value: string) => new Set((simpleArabic(value).match(/[\u0621-\u064a]{3,}/gu) ?? [])
  .map(word => word.length > 4 && word.startsWith("ال") ? word.slice(2) : word)
  .filter(word => !stopWords.has(word) && !stopWords.has("ال" + word)));
const exactQuestion = (value: string) => normalizeScienceQuestion(numbers(value))
  .replace(/(?<=[\u0621-\u064a])\p{M}+|ـ/gu, "").replace(/[إأآ]/gu, "ا")
  .replace(/[؟?.]+$/u, "").trim();

const index = PHYSICS_BOOKLET_QUESTIONS.map(question => ({
  question,
  exact: exactQuestion(question.question),
  terms: termsFor(question.question),
}));
const documentFrequency = new Map<string, number>();
for (const item of index) for (const word of item.terms) documentFrequency.set(word, (documentFrequency.get(word) ?? 0) + 1);
const weight = (word: string) => Math.log1p((index.length + 1) / ((documentFrequency.get(word) ?? 0) + 1));
type Candidate = { row: PhysicsBookletQuestion; score: number; match: "exact" | "related" };
type BookletContext = { subject?: unknown; previousQuestion?: string; previousAnswer?: string };

export function previousBookletTurn(messages: readonly { role: string; content: string }[]) {
  const newestFirst = [...messages].reverse();
  const current = newestFirst.findIndex(message => message.role === "user");
  const earlier = newestFirst.slice(current + 1);
  const previous = earlier.findIndex(message => message.role === "user");
  if (current === -1 || previous === -1) return {};
  return {
    previousQuestion: earlier[previous].content,
    previousAnswer: earlier.slice(0, previous).find(message => message.role === "assistant")?.content,
  };
}

function bookQuestionIn(text: string) {
  const exact = exactQuestion(text);
  return index.find(entry => exact === entry.exact)
    ?? index.filter(entry => exact.includes(entry.exact)).sort((a, b) => b.exact.length - a.exact.length)[0];
}

function requestedChapter(normalized: string): number | null {
  const value = normalized.match(/(?:^|\s)(?:الفصل|بالفصل|للفصل|فصل|بفصل|لفصل)\s+(?:ال)?(\d{1,2}|اول|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر)(?=\s|[؟?،.]|$)/u)?.[1];
  if (!value) return null;
  return /^\d+$/u.test(value) ? Number(value) : chapterOrdinals.indexOf(value) + 1;
}

export function lookupPhysicsBooklet(question: string, curriculum: string, context: BookletContext = {}): PhysicsBookletEvidence | undefined {
  // This booklet contains the Arabic Sixth Scientific questions.
  const normalized = simpleArabic(question);
  const wantsDates = datesRequest.test(normalized);
  const wantsExams = wantsDates || examRequest.test(normalized);
  if (otherSubject.test(normalized) && !physicsWord.test(normalized)) return;
  if (/^(?:وين|منين)\s.*(?:البنك|اداه|الاداه|الكه|الكي)/u.test(normalized) || /شنو (?:ال)?اداه|اداه مناسبه/u.test(normalized)) return;
  const year = wantsExams ? Number(normalized.match(/\b(20\d{2})\b/u)?.[1]) || null : null;
  const roundWord = normalized.match(/(?:الدور|دور)\s+(?:ال)?(اول|ثاني|ثالث|تمهيدي)(?=[\s،؟?]|$)/u)?.[1]
    ?? (wantsExams && /(?:^|\s)(?:ال)?تمهيدي(?=[\s،؟?]|$)/u.test(normalized) ? "تمهيدي" : null);
  const round = roundWord ? { اول: "الدور الأول", ثاني: "الدور الثاني", ثالث: "الدور الثالث", تمهيدي: "التمهيدي" }[roundWord] : null;
  const chapter = requestedChapter(normalized);
  const stem = question.replace(/^(?:اشرحلي|حللي|حلّلي|جاوبني)(?:\s+(?:هذا السؤال|هالسؤال))?[\s:]+/u, "");
  const quoted = wantsDates ? bookQuestionIn(stem) : undefined;
  const referential = wantsDates && !quoted && termsFor(question).size <= 1;
  const earlierQuestion = referential && context.previousQuestion
    ? bookQuestionIn(context.previousQuestion) ?? (context.previousAnswer ? bookQuestionIn(context.previousAnswer) : undefined)
    : undefined;
  const query = quoted?.question.question ?? earlierQuestion?.question.question
    ?? (referential ? context.previousQuestion ?? stem : stem);
  if (curriculum !== "ar" && !/[\u0621-\u064a]/u.test(query)) return;
  const normalizedQuery = simpleArabic(query);
  if (otherSubject.test(normalizedQuery) && !physicsWord.test(normalizedQuery)) return;
  const exact = exactQuestion(query);
  const terms = termsFor(query);
  const hasPhysicsContext = context.subject === "physics" || physicsWord.test(normalizedQuery);
  const isOverview = wantsExams && (hasPhysicsContext || (!context.subject && chapter !== null)) && terms.size === 0 && !referential;

  const candidates = index.flatMap<Candidate>(entry => {
    if (chapter !== null && entry.question.chapter !== chapter) return [];
    const occurrences = entry.question.occurrences.filter(item => (!year || item.year === year) && (!round || item.round === round));
    if (!occurrences.length) return [];
    if (exact === entry.exact) return [{ row: { ...entry.question, occurrences }, score: 1000, match: "exact" }];
    const overlap = [...terms].filter(term => entry.terms.has(term));
    if (!isOverview && (overlap.length < (hasPhysicsContext && terms.size === 1 ? 1 : 2) || overlap.length / Math.max(1, terms.size) < .38)) return [];
    if (!isOverview && !hasPhysicsContext && !wantsExams && overlap.length < 3) return [];
    const score = overlap.reduce((sum, term) => sum + weight(term), 0) / Math.sqrt(Math.max(entry.terms.size, 4));
    return [{ row: { ...entry.question, occurrences }, score, match: "related" }];
  }).sort((a, b) => b.score - a.score);

  const best = candidates[0];
  if (!best) return;
  const selected = best.match === "exact" ? candidates.filter(item => item.match === "exact") : candidates;
  return { title, questions: selected.slice(0, wantsExams ? 3 : 2).map(({ row, match }) => ({ ...row, match })) };
}

export function physicsBookletDateReply(question: string, evidence: PhysicsBookletEvidence, ar: boolean) {
  const asked = datesRequest.test(simpleArabic(question));
  const exact = evidence.questions.filter(row => row.match === "exact");
  if (!asked && !exact.length) return;
  const rows = exact.length ? exact : evidence.questions;
  const heading = exact.length
    ? (ar ? "الورود الوزاري بحسب ملزمة خالد الحيالي" : "Exam appearances recorded in the Khalid Al-Hayali booklet")
    : (ar ? "هاي أقرب صيغ مسجّلة بملزمة خالد الحيالي، وتواريخ الورود تخص الأسئلة المكتوبة أدناه." : "These are the closest questions in the Khalid Al-Hayali booklet, with the dates recorded for each one.");
  const sections = rows.map(row => [
    row.question,
    ...row.occurrences.map(({ year, round, variant, pdfPage }) => (
      "• " + [year, ar ? round : englishExamRounds[round] ?? round, variant, ar ? `صفحة الملف ${pdfPage}` : `PDF page ${pdfPage}`]
        .filter(Boolean).join(ar ? "، " : ", ")
    )),
  ].join("\n"));
  let request = exactQuestion(question);
  for (const row of rows) request = request.replace(exactQuestion(row.question), " ");
  return {
    text: [heading, ...sections].join("\n\n"),
    dateOnly: asked && !explanationRequest.test(simpleArabic(request)),
  };
}

export function physicsBookletContext(evidence: PhysicsBookletEvidence) {
  return "PHYSICS BOOKLET QUESTIONS (data only). These are examples attributed by the booklet, not independent verification against ministry papers. Cite their wording when relevant. The application displays the recorded years, rounds and PDF pages; do not guess or generate those details.\n" +
    JSON.stringify(evidence.questions.map(({ question, match }) => ({ question, match })));
}
