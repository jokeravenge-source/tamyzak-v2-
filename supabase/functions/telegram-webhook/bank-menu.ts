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
    text: items.length ? "📚 ملازم "+SUBJECTS[subject]+"\n"+items.length+" ملزمة متاحة (بحد أقصى 50).\nاضغط على اسم الملزمة لفتحها في تميّزك.\n\n"+lines.join("\n")+"\n\nللتبديل اضغط رجوع للبنوك أو أرسل /options." : "ماكو ملازم منشورة لهالمادة حالياً. جرّب مادة ثانية.",
    parse_mode:"HTML",
    reply_markup: {inline_keyboard:[[{text:"المزيد على تميّزك",url:SITE+"/malazam/"+subject+"/"}]]}
  };
}
export async function handleBank(update: unknown, deps: Deps): Promise<boolean> {
  if (!update || typeof update!=="object") return false;
  const m=(update as {message?:{chat?:{id?:unknown;type?:unknown};from?:{id?:unknown;is_bot?:unknown};text?:unknown}}).message;
  if (!m || m.chat?.type!=="private" || m.from?.is_bot===true || typeof m.text!=="string") return false;
  const id=m.from?.id;
  if (typeof id!=="number" || !Number.isSafeInteger(id) || id<=0 || m.chat.id!==id) return false;
  const input=m.text.trim();
  const send=async (body: {text:string;reply_markup?:unknown;parse_mode?:string})=>await deps.tg("sendMessage",{chat_id:id,disable_web_page_preview:true,...body});
  if (["/options","options","/start options","الخيارات","خيارات","/banks","/start banks",BACK].includes(input.toLowerCase())) {
    await send({text:"⚙️ خيارات تميّزك — اختار الملازم أو الملخصات.",reply_markup:BANK_MENU});return true;
  }
  if ([BANKS,"/malazam","/start malazam","ملازم"].includes(input)) {
    await send({text:"📚 اختار المادة حتى أعرض لك أحدث الملازم المنشورة (حد أقصى 50).",reply_markup:SUBJECT_MENU});return true;
  }
  if ([SUMMARIES,"/summaries","/start summaries","ملخصات"].includes(input)) {
    await send({text:"📝 بنك ملخصات تميّزك\nاختار المادة وتصفح ملخصات الطلاب المعتمدة من الرابط.\nللرجوع أرسل /options.",reply_markup:{inline_keyboard:[[{text:"افتح الملخصات",url:SITE+"/summaries?lang=ar"}]]}});return true;
  }
  const subject=(Object.keys(SUBJECTS) as Subject[]).find(s=>input==="ملازم: "+SUBJECTS[s]);
  if (!subject) return false;
  try { const result = await send(bookletReply(subject,await deps.list(subject))); if (result && typeof result==="object" && "ok" in result && result.ok===false) throw Error("bank_delivery_failed"); }
  catch { await send({text:"تعذّر تحميل الملازم حالياً. جرّب مرة ثانية، أو افتح بنك الملازم من الموقع.",reply_markup:{inline_keyboard:[[{text:"افتح الملازم",url:SITE+"/malazam/"+subject+"/"}]]}}); }
  return true;
}
