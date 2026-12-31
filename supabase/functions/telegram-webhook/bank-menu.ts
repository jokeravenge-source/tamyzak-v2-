import { THIRD_MENU } from "./third-intermediate.ts";
import { SUPPORT_MENU } from "./support-menu.ts";
import { PLANNER_MENU } from "./weekly-planner.ts";
// Public bank browser: only published booklet metadata, with normal site access checks.
import { parseSummarySearch, summaryNameScore } from "../_shared/summary-search.ts";
const SITE = "https://tamyzak.lovable.app";
export const BANKS = "📚 ملازم";
export const SUMMARIES = "📝 ملخصات";
export const OPTIONS = "⚙️ الخيارات";
export const SESSIONS = "⏱️ سشنات";
export const CHALLENGES = "🏆 تحديات";
export const COURSE_MENU = "📝 امتحانات الدورات";
export const MCQ_MENU = "❓ MCQ";

// Deliberately allow-list only the nine owner-uploaded archive records.
// These are independent of the website's published booklet catalogue.
export const ARCHIVE_MENU = "📑 النماذج الوزارية وحلول الكنترول";
export const ARCHIVE_TOPIC = "نماذج وزارية وحلول الكنترول — أرشيف البوت فقط";
export const ARCHIVE_TRACKS = {arabic:"منهج عربي",distinguished:"منهج المتميزين"} as const;
type ArchiveTrack = keyof typeof ARCHIVE_TRACKS;
export const MINISTERIAL_ARCHIVES = [
  {
    "track": "arabic",
    "subject": "physics",
    "label": "الفيزياء",
    "id": "f628dcca-a9d6-4481-b45e-ce91a9afee9f",
    "pages": 386,
    "bytes": 89305668
  },
  {
    "track": "arabic",
    "subject": "chemistry",
    "label": "الكيمياء",
    "id": "abfdc99b-6823-4567-bf99-9b80db283cb8",
    "pages": 366,
    "bytes": 60684657
  },
  {
    "track": "arabic",
    "subject": "biology",
    "label": "الأحياء",
    "id": "ac696c7c-e791-4edf-ac95-e82e6f8acee5",
    "pages": 528,
    "bytes": 397630784
  },
  {
    "track": "arabic",
    "subject": "math",
    "label": "الرياضيات",
    "id": "24711dda-6140-475a-b9d1-c7bcd56ba748",
    "pages": 386,
    "bytes": 76744086
  },
  {
    "track": "arabic",
    "subject": "arabic",
    "label": "العربي",
    "id": "fe8fe43c-b98a-4435-847a-c6bd0e40bdb4",
    "pages": 363,
    "bytes": 52399556
  },
  {
    "track": "arabic",
    "subject": "english",
    "label": "الإنكليزي",
    "id": "210423b0-51ba-40b5-af6b-47c174e865bc",
    "pages": 298,
    "bytes": 45771997
  },
  {
    "track": "arabic",
    "subject": "islamic",
    "label": "الإسلامية",
    "id": "13074863-7ae6-40bb-8075-c7223af32358",
    "pages": 206,
    "bytes": 28202448
  },
  {
    "track": "distinguished",
    "subject": "physics",
    "label": "الفيزياء",
    "id": "9d6f30bd-9c6a-4932-baeb-4cca425a8c03",
    "pages": 61,
    "bytes": 27712402
  },
  {
    "track": "distinguished",
    "subject": "chemistry",
    "label": "الكيمياء",
    "id": "4a3514b6-4929-4ae1-8e1c-c2e5eaed4c71",
    "pages": 40,
    "bytes": 20561469
  }
] as const;
export type MinisterialArchive = (typeof MINISTERIAL_ARCHIVES)[number];
const archiveTrackText = (track: ArchiveTrack) => "كنترول: " + ARCHIVE_TRACKS[track];
const archiveItemText = (item: MinisterialArchive) => "كنترول " + (item.track === "arabic" ? "عربي" : "متميزين") + ": " + item.label;

const BACK = OPTIONS;
const SUBJECTS = {
  physics: "الفيزياء", chemistry: "الكيمياء", biology: "الأحياء", math: "الرياضيات",
  arabic: "العربي", english: "الإنكليزي", islamic: "الإسلامية", french: "الفرنسي", revision: "المراجعة المركزة"
} as const;
type Subject = keyof typeof SUBJECTS;
export const SUMMARY_SUBJECTS = {
  physics: "الفيزياء", chemistry: "الكيمياء", biology: "الأحياء", math: "الرياضيات",
  arabic: "العربية", english: "الإنجليزية", islamic: "التربية الإسلامية", french: "الفرنسية",
  saitoo: "سايتو", success_keys: "مفاتيح النجاح"
} as const;
type SummarySubject = keyof typeof SUMMARY_SUBJECTS;
type Summary = {id: string; name: string; subject: string; approved: boolean};
type SummaryFilter = {subject?: SummarySubject; query?: string};
export const SUMMARY_LIMIT = 20;
export const SUMMARY_SEARCH = "🔎 بحث بالاسم";
export const SUMMARY_PROMPT = "📝 شنو الملخص اللي تدور عليه؟\nاكتب اسم الملخص أو المادة والفصل مباشرة.\nمثال: كيمياء الفصل الثالث أو قوانين الفيزياء.\nللرجوع /options";
const summaryPromptReply = {force_reply: true, input_field_placeholder: "اكتب اسم الملخص أو المادة والفصل"};
const SUMMARY_SITE = "https://tamyazak.site";

type Booklet = {id: string; name: string; topic?: string | null};
type Gateway = (method: string, body: unknown) => Promise<unknown>;
type Round = {slug:string; title:string; opens_at:string; closes_at:string; has_english?:boolean};
type Deps = { tg: Gateway; list: (subject: Subject) => Promise<Booklet[]>; rounds?: () => Promise<Round[]>; listSummaries?: (filter: SummaryFilter) => Promise<Summary[]>; archiveDownload?: (item: MinisterialArchive) => Promise<string | null> };
const keyboard = (rows: string[][]) => ({ keyboard: rows.map(row => row.map(text => ({text}))), resize_keyboard: true, is_persistent: true });
export const BANK_MENU = keyboard([[BANKS, SUMMARIES], [COURSE_MENU, MCQ_MENU], [ARCHIVE_MENU], [THIRD_MENU], [SESSIONS, CHALLENGES], [PLANNER_MENU, SUPPORT_MENU]]);
const subjectRows = Object.values(SUBJECTS).map(label => "ملازم: " + label);
const SUBJECT_MENU = keyboard([...Array.from({length: Math.ceil(subjectRows.length/2)}, (_, i) => subjectRows.slice(i*2,i*2+2)), [BACK]]);
const summariesRows = Object.values(SUMMARY_SUBJECTS).map(label => "ملخصات: " + label);
const SUMMARY_MENU = keyboard([...Array.from({length: Math.ceil(summariesRows.length/2)}, (_, i) => summariesRows.slice(i*2,i*2+2)), [SUMMARY_SEARCH], [BACK]]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (raw: string) => raw.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g," ").trim();
const title = (raw: string) => clean(raw).slice(0,60).replace(/[\uD800-\uDBFF]$/g,"");
const esc = (raw:string) => raw.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
function itemLink(row: Booklet) {
  // The detail route resolves by published UUID; a short fixed slug is accepted by the existing parser.
  return SITE + "/malazam/file/" + row.id + "/malzama/";
}
export function bookletReply(subject: Subject, rows: Booklet[]) {
  const items=rows.filter(row=>typeof row.id==="string" && uuid.test(row.id) && typeof row.name==="string" && clean(row.name)).slice(0,50);
  const lines=items.map((row,i)=>(i+1)+'. <a href="'+itemLink(row)+'">'+esc(title(row.name))+'</a>');
  return {
    text: items.length ? "📚 ملازم "+SUBJECTS[subject]+"\n"+items.length+" ملزمة متاحة (بحد أقصى 50).\nاضغط على اسم الملزمة لفتحها في تميّزك.\n\n"+lines.join("\n")+"\n\nللتبديل اضغط الخيارات أو أرسل /options." : "ماكو ملازم منشورة لهالمادة حالياً. جرّب مادة ثانية.",
    parse_mode:"HTML",
    reply_markup: {inline_keyboard:[[{text:"المزيد على تميّزك",url:SITE+"/malazam/"+subject+"/"}]]}
  };
}
function isSummarySubject(code: string): code is SummarySubject {
  return Object.prototype.hasOwnProperty.call(SUMMARY_SUBJECTS, code);
}
export function summaryLink(filter: SummaryFilter = {}, id?: string) {
  const url = new URL("/summaries", SUMMARY_SITE);
  url.searchParams.set("lang", "ar");
  if (filter.subject) url.searchParams.set("subject", filter.subject);
  if (filter.query) url.searchParams.set("q", filter.query);
  if (id) url.searchParams.set("summary", id);
  return url.toString();
}
export function summaryReply(filter: SummaryFilter, rows: Summary[]) {
  const seen = new Set<string>();
  const items = rows.filter(row => row.approved === true &&
    typeof row.id === "string" && uuid.test(row.id) && !seen.has(row.id) &&
    typeof row.name === "string" && clean(row.name) && typeof row.subject === "string" &&
    isSummarySubject(row.subject) && (!filter.subject || filter.subject === row.subject) &&
    (seen.add(row.id), true));
  const filtered = filter.query ? items.map(row=>({row, score: summaryNameScore(row, filter.query!)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score).map(x=>x.row) : items;
  const displayed = filtered.slice(0, SUMMARY_LIMIT);
  const lines = displayed.map((row, i) => (i+1) + ". <a href=\"" +
    esc(summaryLink({subject: row.subject as SummarySubject}, row.id)) + "\">" +
    esc(title(row.name)) + "</a>" + (filter.subject ? "" : " · " + esc(SUMMARY_SUBJECTS[row.subject as SummarySubject])));
  const heading = filter.query ? "🔎 نتائج البحث: " + esc(title(filter.query)) : "📝 ملخصات " + (filter.subject ? SUMMARY_SUBJECTS[filter.subject] : "تميّزك");
  return {
    text: heading + "\n\n" + (displayed.length
      ? (filter.query ? "لقيت " : "أحدث ") + displayed.length + " ملخص معتمد" + (filtered.length > SUMMARY_LIMIT || (filter.query && rows.length >= 1000) ? " (تصفح المزيد بالموقع)." : ".") +
        "\nاضغط اسم الملخص حتى تعاينه أو تحمّله من تميّزك حسب صلاحيات حسابك.\n\n" + lines.join("\n")
      : (filter.query && rows.length >= 1000 ? "ما لگيت نتيجة ضمن أحدث ١٠٠٠ ملف. جرّب كلمات ثانية أو افتح كل النتائج بالموقع." : "ماكو ملخصات مطابقة حالياً. جرّب اسم أو مادة ثانية.")) +
      "\n\nللرجوع اكتب /options أو اضغط الخيارات.",
    parse_mode: "HTML",
    reply_markup: {inline_keyboard: [[{text: "كل النتائج بالموقع", url: summaryLink(filter)}]]}
  };
}
export async function handleBank(update: unknown, deps: Deps): Promise<boolean> {
  if (!update || typeof update!=="object") return false;
  const m=(update as {message?:{chat?:{id?:unknown;type?:unknown};from?:{id?:unknown;is_bot?:unknown};text?:unknown;reply_to_message?:{text?:unknown;from?:{is_bot?:unknown}};forward_origin?:unknown;forward_from?:unknown;forward_from_chat?:unknown;forward_date?:unknown;is_automatic_forward?:unknown}}).message;
  if (!m || m.chat?.type!=="private" || m.from?.is_bot===true || typeof m.text!=="string") return false;
  const id=m.from?.id;
  if (typeof id!=="number" || !Number.isSafeInteger(id) || id<=0 || m.chat.id!==id) return false;
  const input=m.text.trim();
  const send=async (body: {text:string;reply_markup?:unknown;parse_mode?:string})=>await deps.tg("sendMessage",{chat_id:id,disable_web_page_preview:true,...body});
  if (["/options","options","/start options","الخيارات","خيارات","/banks","/start banks","رجوع للبنوك",BACK].includes(input.toLowerCase())) {
    await send({text:"⚙️ خيارات تميّزك\nاختار الخدمة اللي تحتاجها 👇",reply_markup:BANK_MENU});return true;
  }
  // Only explicit archive buttons/commands can request an allow-listed file.
  // No archive input is ever passed through as a storage path.
  const archiveTrack = (Object.keys(ARCHIVE_TRACKS) as ArchiveTrack[]).find(t => input === archiveTrackText(t));
  const archiveItem = MINISTERIAL_ARCHIVES.find(item => input === archiveItemText(item));
  const archiveHome = [ARCHIVE_MENU,"النماذج الوزارية وحلول الكنترول","/archives","/start archives"].includes(input);
  if (archiveHome || archiveTrack || archiveItem) {
    if (m.forward_origin || m.forward_from || m.forward_from_chat || m.forward_date || m.is_automatic_forward) return false;
    if (archiveHome) {
      await send({text:"📑 النماذج الوزارية وحلول الكنترول\nاختار المنهج. الملفات تضم نماذج كاملة متوفرة من سنوات وأدوار مختلفة، وكل نموذج يتبعه حل الكنترول. الأرشيف قيد الاكتمال.",reply_markup:keyboard([[archiveTrackText("arabic")],[archiveTrackText("distinguished")],[BACK]])});
      return true;
    }
    if (archiveTrack) {
      const items=MINISTERIAL_ARCHIVES.filter(item=>item.track===archiveTrack).map(archiveItemText);
      await send({text:"اختار المادة — "+ARCHIVE_TRACKS[archiveTrack]+"\nهذه النماذج المتوفرة حالياً.",reply_markup:keyboard([...Array.from({length:Math.ceil(items.length/2)},(_,i)=>items.slice(i*2,i*2+2)),[ARCHIVE_MENU,BACK]])});
      return true;
    }
    if (archiveItem) {
      try {
        const link=await deps.archiveDownload?.(archiveItem);
        if (!link || !link.startsWith("https://")) throw Error("archive_unavailable");
        const mb=Math.round(archiveItem.bytes/1024/1024);
        await send({text:"📄 "+archiveItem.label+" — "+ARCHIVE_TRACKS[archiveItem.track]+"\n"+archiveItem.pages+" صفحة · "+mb+" ميغابايت تقريباً\nالنماذج المتوفرة وحلول الكنترول، مرتبة داخل ملف PDF واحد.\nاضغط تحميل. الرابط صالح لساعتين؛ إذا انتهى اضغط المادة مرة ثانية."+(mb>100?"\nالملف كبير، يفضّل تحميله على واي فاي.":""),reply_markup:{inline_keyboard:[[{text:"⬇️ تحميل PDF",url:link}]]}});
      } catch {await send({text:"تعذّر تجهيز رابط الملف حالياً. جرّب تضغط المادة مرة ثانية."});}
      return true;
    }
  }
  if ([CHALLENGES,"تحديات","/challenges","/start challenges"].includes(input)) {
    try {
      const now=Date.now();
      const rounds=(await deps.rounds?.() ?? []).filter(r=>/^[a-z0-9_]{1,40}$/.test(r.slug) &&
        Number.isFinite(Date.parse(r.opens_at)) && Number.isFinite(Date.parse(r.closes_at)) && Date.parse(r.closes_at)>now);
      const active=rounds.filter(r=>Date.parse(r.opens_at)<=now).slice(0,5);
      const next=rounds.find(r=>Date.parse(r.opens_at)>now);
      const nextTime=next ? new Intl.DateTimeFormat("ar-IQ",{timeZone:"Asia/Baghdad",dateStyle:"short",timeStyle:"short"}).format(new Date(next.opens_at)) : null;
      const buttons=active.flatMap(r=>r.has_english ? [
        [{text:"ابدأ العربي: "+title(r.title),url:"https://t.me/sovforcejoin_bot?start=tq_"+r.slug+"_ar"}],
        [{text:"Start English: "+title(r.title),url:"https://t.me/sovforcejoin_bot?start=tq_"+r.slug+"_en"}],
      ] : [[{text:"ابدأ: "+title(r.title),url:"https://t.me/sovforcejoin_bot?start=tq_"+r.slug}]]);
      await send({text: active.length ? "🏆 التحديات المفتوحة\nاختار التحدي اللي تريد تشارك بيه. ما تبدأ المحاولة إلا من تفتح رابط التحدي." : (nextTime ? "🏆 التحدي الجاي يفتح "+nextTime+" بتوقيت بغداد." : "🏆 حالياً ماكو تحدي مفتوح. تابع إعلان التحدي الجاي بقناة DHS Sessions.") ,
        reply_markup:{inline_keyboard:[...buttons,[{text:"📢 قناة DHS Sessions",url:"https://t.me/DHSSession"}]]}});
    } catch {await send({text:"تعذّر التحقق من التحديات المفتوحة. جرّب بعد شويّة."});}
    return true;
  }
  if ([BANKS,"/malazam","/start malazam","ملازم"].includes(input)) {
    await send({text:"📚 اختار المادة حتى أعرض لك أحدث الملازم المنشورة (حد أقصى 50).",reply_markup:SUBJECT_MENU});return true;
  }
  if ([SUMMARIES,"/summaries","/start summaries","ملخصات",SUMMARY_SEARCH,"بحث بالاسم","/summary"].includes(input)) {
    await send({text:SUMMARY_PROMPT,reply_markup:summaryPromptReply});return true;
  }
  if (["ملخصات حسب المادة","/summary_subjects"].includes(input)) {
    await send({text:"📝 اختار المادة حتى تشوف أحدث الملخصات المعتمدة، أو اضغط بحث بالاسم.",reply_markup:SUMMARY_MENU});return true;
  }
  const summarySubject=(Object.keys(SUMMARY_SUBJECTS) as SummarySubject[]).find(s=>input==="ملخصات: "+SUMMARY_SUBJECTS[s]);
  const searchMatch=input.match(/^(?:بحث ملخص\s*:\s*|\/summary(?:@[a-zA-Z0-9_]+)?\s+)(.*)$/s);
  // Telegram ForceReply carries the bot's prompt, without storing chat state.
  // Also support natural subject/chapter/summary queries typed directly.
  // Existing command, link-code, group and forwarded-message paths are unchanged.
  const askedForSummary=m.reply_to_message?.from?.is_bot===true && m.reply_to_message.text===SUMMARY_PROMPT;
  const forwarded=!!(m.forward_origin || m.forward_from || m.forward_from_chat || m.forward_date || m.is_automatic_forward);
  const eligibleText=!forwarded && !input.startsWith("/") && !/^[a-f0-9]{48}$/i.test(input) && !/^(?:ملازم|مادة)\s*:/.test(input);
  const parsed=eligibleText ? parseSummarySearch(input) : null;
  const naturalSearch=eligibleText && (askedForSummary || !!parsed?.subject ||
    !!parsed?.tokens.some(t=>/^(chapter|unit)\d+$/.test(t)) ||
    /(?:^|\s)(?:ملخص|ملخصات|قوانين|حفظيات|اشتقاقات)(?:\s|$)/.test(input));
  if (!forwarded && (summarySubject || searchMatch || naturalSearch)) {
    const query=summarySubject ? undefined : clean(searchMatch ? searchMatch[1] : input);
    if (query !== undefined && (query.length<2 || query.length>80 || !/\p{L}/u.test(query))) {
      await send({text:"اكتب اسم الملخص أو المادة والفصل من ٢ إلى ٨٠ حرف.",reply_markup:summaryPromptReply});return true;
    }
    const inferred=query ? parseSummarySearch(query).subject : undefined;
    const filter: SummaryFilter = summarySubject ? {subject:summarySubject} : {query,subject:inferred};
    try {
      if (!deps.listSummaries) throw Error("summary_catalog_unavailable");
      const result=await send(summaryReply(filter,await deps.listSummaries(filter)));
      if (result && typeof result==="object" && "ok" in result && result.ok===false) throw Error("summary_delivery_failed");
    } catch {
      await send({text:"تعذّر تحميل الملخصات حالياً. جرّب مرة ثانية أو افتح النتائج بالموقع.",reply_markup:{inline_keyboard:[[{text:"افتح الملخصات",url:summaryLink(filter)}]]}});
    }
    return true;
  }
  const subject=(Object.keys(SUBJECTS) as Subject[]).find(s=>input==="ملازم: "+SUBJECTS[s]);
  if (!subject) return false;
  try { const result = await send(bookletReply(subject,await deps.list(subject))); if (result && typeof result==="object" && "ok" in result && result.ok===false) throw Error("bank_delivery_failed"); }
  catch { await send({text:"تعذّر تحميل الملازم حالياً. جرّب مرة ثانية، أو افتح بنك الملازم من الموقع.",reply_markup:{inline_keyboard:[[{text:"افتح الملازم",url:SITE+"/malazam/"+subject+"/"}]]}}); }
  return true;
}
