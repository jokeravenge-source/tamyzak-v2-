// Public bank browser: only published booklet metadata, with normal site access checks.
const SITE = "https://tamyzak.lovable.app";
export const BANKS = "📚 ملازم";
export const SUMMARIES = "📝 ملخصات";
const BACK = "رجوع للبنوك";
const SUBJECTS = {
  physics: "الفيزياء", chemistry: "الكيمياء", biology: "الأحياء", math: "الرياضيات",
  arabic: "العربي", english: "الإنكليزي", islamic: "الإسلامية", french: "الفرنسي", revision: "المراجعة المركزة"
} as const;
type Subject = keyof typeof SUBJECTS;
type Booklet = {id: string; name: string; topic?: string | null};
type Gateway = (method: string, body: unknown) => Promise<unknown>;
type Deps = { tg: Gateway; list: (subject: Subject) => Promise<Booklet[]> };
const keyboard = (rows: string[][]) => ({ keyboard: rows.map(row => row.map(text => ({text}))), resize_keyboard: true, is_persistent: true });
export const BANK_MENU = keyboard([[BANKS, SUMMARIES], ["📚 سشن دراسة", "⏱ حالة سشني"], ["⏹ إنهاء السشن", "🔏 خصوصية التقرير"]]);
const subjectRows = Object.values(SUBJECTS).map(label => "ملازم: " + label);
const SUBJECT_MENU = keyboard([...Array.from({length: Math.ceil(subjectRows.length/2)}, (_, i) => subjectRows.slice(i*2,i*2+2)), [BACK]]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean = (raw: string) => raw.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g," ").trim();
const title = (raw: string) => Array.from(clean(raw)).slice(0,85).join("");
function itemLink(row: Booklet) {
  const slug = row.name.normalize("NFKC").trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"-").replace(/^-+|-+$/g,"").slice(0,110) || "malzama";
  return SITE + "/malazam/file/" + row.id + "/" + encodeURIComponent(slug) + "/";
}
export function bookletReply(subject: Subject, rows: Booklet[]) {
  const items = rows.filter(row=>typeof row.id==="string" && uuid.test(row.id) && typeof row.name==="string" && clean(row.name)).slice(0,50);
  const buttons = items.map((row,i)=>[{text: (i+1)+". "+title(row.name), url:itemLink(row)}]);
  return {
    text: items.length ? "📚 ملازم "+SUBJECTS[subject]+"\n"+items.length+" ملزمة متاحة (بحد أقصى 50).\nاختار اسم الملزمة لفتحها في تميّزك.\nللتبديل، اضغط رجوع للبنوك أو أرسل /banks." : "ماكو ملازم منشورة لهالمادة حالياً. جرّب مادة ثانية.",
    reply_markup: {inline_keyboard:[...buttons,[{text:"المزيد على تميّزك",url:SITE+"/malazam/"+subject+"/"}]]}
  };
}
export async function handleBank(update: unknown, deps: Deps): Promise<boolean> {
  if (!update || typeof update!=="object") return false;
  const m=(update as {message?:{chat?:{id?:unknown;type?:unknown};from?:{id?:unknown;is_bot?:unknown};text?:unknown}}).message;
  if (!m || m.chat?.type!=="private" || m.from?.is_bot===true || typeof m.text!=="string") return false;
  const id=m.from?.id;
  if (typeof id!=="number" || !Number.isSafeInteger(id) || id<=0 || m.chat.id!==id) return false;
  const input=m.text.trim();
  const send=async (body: {text:string;reply_markup?:unknown})=>await deps.tg("sendMessage",{chat_id:id,disable_web_page_preview:true,...body});
  if (["/banks","/start banks",BACK].includes(input)) {
    await send({text:"📚 بنوك تميّزك — اختار الملازم أو الملخصات.",reply_markup:BANK_MENU});return true;
  }
  if ([BANKS,"/malazam","/start malazam","ملازم"].includes(input)) {
    await send({text:"📚 اختار المادة حتى أعرض لك أحدث الملازم المنشورة (حد أقصى 50).",reply_markup:SUBJECT_MENU});return true;
  }
  if ([SUMMARIES,"/summaries","/start summaries","ملخصات"].includes(input)) {
    await send({text:"📝 بنك ملخصات تميّزك\nاختار المادة وتصفح ملخصات الطلاب المعتمدة من الرابط.\nللرجوع أرسل /banks.",reply_markup:{inline_keyboard:[[{text:"افتح الملخصات",url:SITE+"/summaries?lang=ar"}]]}});return true;
  }
  const subject=(Object.keys(SUBJECTS) as Subject[]).find(s=>input==="ملازم: "+SUBJECTS[s]);
  if (!subject) return false;
  try { await send(bookletReply(subject,await deps.list(subject))); }
  catch { await send({text:"تعذّر تحميل الملازم حالياً. جرّب مرة ثانية، أو افتح بنك الملازم من الموقع.",reply_markup:{inline_keyboard:[[{text:"افتح الملازم",url:SITE+"/malazam/"+subject+"/"}]]}}); }
  return true;
}
