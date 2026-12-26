import assert from "node:assert/strict";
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
console.log(count,"checks passed");
