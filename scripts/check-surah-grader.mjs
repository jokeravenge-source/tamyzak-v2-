import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gradeSurah, resolveSurahReference, SURAH_REFERENCES } from "../supabase/functions/_shared/surah-grader.ts";
let count=0;
function check(name, f){try{f(); count++; console.log("PASS",name)}catch(e){console.error("FAIL",name,e);process.exitCode=1}}
const strip=s=>s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g,"");
for(const [id,ref] of Object.entries(SURAH_REFERENCES)){
 check(id+" exact",()=>{const r=gradeSurah(ref,ref,"ar");assert.equal(r.score,100);assert.equal(r.verdict,"correct");assert.equal(r.mistakes.length,0);assert.equal(r.correct_text,ref)});
 check(id+" no tashkil and whitespace",()=>{let student=strip(ref).replace(/\s+/g,"   \n");const r=gradeSurah(student,ref,"ar");assert.equal(r.score,100);assert.equal(resolveSurahReference(student),ref)});
 check(id+" missing word",()=>{let student=strip(ref).trim().split(/\s+/).filter(Boolean);student.splice(1,1);const r=gradeSurah(student.join(" "),ref,"en");assert.equal(r.mistakes.length,1);assert.equal(r.mistakes[0].kind,"missing");assert.ok(r.score<100)});
 check(id+" extra word",()=>{let student=strip(ref).trim().split(/\s+/).filter(Boolean);student.splice(3,0,"زيادة");const r=gradeSurah(student.join(" "),ref,"ar");assert.equal(r.mistakes.length,1);assert.equal(r.mistakes[0].kind,"extra");assert.equal(r.mistakes[0].student_wrote,"زيادة");assert.ok(r.score<100)});
}
check("adjacent swapped words",()=>{const r=gradeSurah("الله إن مع الصابرين","إِنَّ اللَّهَ مَعَ الصَّابِرِينَ","ar");assert.equal(r.mistakes.length,1);assert.equal(r.mistakes[0].kind,"order");assert.equal(r.score,50)});
check("word spelling exact distinction",()=>{const r=gradeSurah("رحمه","رَحْمَةٌ","ar");assert.equal(r.mistakes[0].kind,"spelling");assert.equal(r.score,0)});
check("maqsura not ya",()=>assert.equal(gradeSurah("إلي","إِلَىٰ","ar").mistakes[0].kind,"spelling"));
check("wrong word",()=>assert.equal(gradeSurah("سلام","الصابرين","en").mistakes[0].kind,"wrong_word"));
check("punctuation/verse number",()=>assert.equal(gradeSurah("يا أيها، الذين آمنوا ۞ ١٥٣", "يَا أَيُّهَا الَّذِينَ آمَنُوا","ar").score,100));
check("common alef normalization",()=>assert.equal(gradeSurah("ان الله مع الصابرين","إِنَّ اللَّهَ مَعَ الصَّابِرِينَ","ar").score,100));
check("Quran ligature",()=>assert.equal(gradeSurah("ﷲ","الله","ar").score,100));
check("blank is not perfect",()=>{const r=gradeSurah("١٢٣ ۞","الله","ar");assert.equal(r.score,0);assert.equal(r.mistakes[0].kind,"missing")});
check("non-Arabic is not perfect",()=>assert.equal(gradeSurah("abc","الله","en").score,0));
check("unknown reference rejected",()=>assert.equal(resolveSurahReference("foo","Surah Al-Imran · Verses 90 – 94"),null));
check("known name mismatch rejected",()=>assert.equal(resolveSurahReference(SURAH_REFERENCES.nisa,"Surah Al-Imran · Verses 90 – 94"),null));
check("known name matches",()=>assert.equal(resolveSurahReference(SURAH_REFERENCES.nisa,"سورة النساء · الآيات 1 - 5"),SURAH_REFERENCES.nisa));
check("duplicate word",()=>{const r=gradeSurah("مع الله الله الصابرين","مع الله الصابرين","ar");assert.equal(r.mistakes.length,1);assert.equal(r.mistakes[0].kind,"extra")});
check("oversize bounded",()=>assert.throws(()=>gradeSurah("كلمة ".repeat(1201),SURAH_REFERENCES.imran,"ar"),/invalid passage length/));
check("deterministic result",()=>{const a=gradeSurah("الذين كفروا",SURAH_REFERENCES.imran,"ar"),b=gradeSurah("الذين كفروا",SURAH_REFERENCES.imran,"ar");assert.deepEqual(a,b)});

// Textbook memorization boundary: Al-Imran 90–94, not the wider lesson (90–97).
// Reference: https://madrasa.me/files/posts/2025-10-05_1021759664288.pdf#page=46
// Independent typed fixture ends at verse 94, not derived from SURAH_REFERENCES.
const imranMemorization = "إن الذين كفروا بعد إيمانهم ثم ازدادوا كفرا لن تقبل توبتهم وأولئك هم الضالون إن الذين كفروا وماتوا وهم كفار فلن يقبل من أحدهم ملء الأرض ذهبا ولو افتدى به أولئك لهم عذاب أليم وما لهم من ناصرين لن تنالوا البر حتى تنفقوا مما تحبون وما تنفقوا من شيء فإن الله به عليم كل الطعام كان حلا لبني إسرائيل إلا ما حرم إسرائيل على نفسه من قبل أن تنزل التوراة قل فأتوا بالتوراة فاتلوها إن كنتم صادقين فمن افترى على الله الكذب من بعد ذلك فأولئك هم الظالمون";
const verse95 = "قل صدق الله فاتبعوا ملة إبراهيم حنيفا وما كان من المشركين";
const imranLabels = ["سورة آل عمران · الآيات 90 - 94", "Surah Al-Imran · Verses 90 – 94"];
check("Al-Imran textbook 90–94 is correct in both languages",()=>{
 for(const [i,label] of imranLabels.entries()) {
  const ref=resolveSurahReference(imranMemorization,label);
  assert.equal(ref,SURAH_REFERENCES.imran);
  const result=gradeSurah(imranMemorization,ref,i===0?"ar":"en");
  assert.equal(result.score,100);assert.equal(result.verdict,"correct");assert.equal(result.mistakes.length,0);
 }
});
check("cached Al-Imran 90–95 reference resolves to canonical 90–94",()=>{
 const oldReference=imranMemorization+" "+verse95;
 for(const label of [...imranLabels, undefined]) {
  const ref=resolveSurahReference(oldReference,label);
  assert.equal(ref,SURAH_REFERENCES.imran);
  assert.equal(gradeSurah(imranMemorization,ref,"ar").score,100);
 }
 assert.equal(resolveSurahReference(oldReference,"سورة النساء · الآيات 1 - 5"),null);
 assert.equal(resolveSurahReference(oldReference+" زيادة",imranLabels[0]),null);
});
check("verse 95 is not part of the required answer",()=>{
 const result=gradeSurah(imranMemorization+" "+verse95,SURAH_REFERENCES.imran,"ar");
 assert.ok(result.score<100);assert.ok(result.mistakes.every(m=>m.kind==="extra"));
});
check("Al-Imran page shows only the official memorization range",()=>{
 const page=readFileSync(new URL("../src/pages/IslamicSurahs.tsx",import.meta.url),"utf8");
 const passage=page.match(/const IMRAN_LINES: Line\[\] = \[([\s\S]*?)\];/)[1];
 const reference=[...passage.matchAll(/ar: "([^"]+)"/g)].map(match=>match[1]).join(" ");
 for(const label of imranLabels) assert.ok(page.includes(label));
 assert.equal(resolveSurahReference(reference,imranLabels[0]),SURAH_REFERENCES.imran);
 assert.equal(gradeSurah(imranMemorization,reference,"ar").score,100);
 assert.ok(!passage.includes("قُلْ صَدَقَ"));
});
console.log(count,"checks passed");
