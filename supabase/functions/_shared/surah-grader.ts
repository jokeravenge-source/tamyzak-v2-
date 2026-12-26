// Deterministic Quran writing-practice grader. The five passages below mirror the
// displayed curriculum passages in src/pages/IslamicSurahs.tsx. Never grade against
// arbitrary client-supplied reference text or send a student's answer to an AI.
export const SURAH_REFERENCES: Readonly<Record<string, string>> = {
  "imran": "إِنَّ الَّذِينَ كَفَرُوا بَعْدَ إِيمَانِهِمْ ثُمَّ ازْدَادُوا كُفْرًا لَّن تُقْبَلَ تَوْبَتُهُمْ وَأُولَٰئِكَ هُمُ الضَّالُّونَ إِنَّ الَّذِينَ كَفَرُوا وَمَاتُوا وَهُمْ كُفَّارٌ فَلَن يُقْبَلَ مِنْ أَحَدِهِم مِّلْءُ الْأَرْضِ ذَهَبًا وَلَوِ افْتَدَىٰ بِهِ أُولَٰئِكَ لَهُمْ عَذَابٌ أَلِيمٌ وَمَا لَهُم مِّن نَّاصِرِينَ لَن تَنَالُوا الْبِرَّ حَتَّىٰ تُنفِقُوا مِمَّا تُحِبُّونَ وَمَا تُنفِقُوا مِن شَيْءٍ فَإِنَّ اللَّهَ بِهِ عَلِيمٌ كُلُّ الطَّعَامِ كَانَ حِلًّا لِّبَنِي إِسْرَائِيلَ إِلَّا مَا حَرَّمَ إِسْرَائِيلُ عَلَىٰ نَفْسِهِ مِن قَبْلِ أَن تُنَزَّلَ التَّوْرَاةُ قُلْ فَأْتُوا بِالتَّوْرَاةِ فَاتْلُوهَا إِن كُنتُمْ صَادِقِينَ فَمَنِ افْتَرَىٰ عَلَى اللَّهِ الْكَذِبَ مِن بَعْدِ ذَٰلِكَ فَأُولَٰئِكَ هُمُ الظَّالِمُونَ",
  "baqarah": "يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ وَلَا تَقُولُوا لِمَن يُقْتَلُ فِي سَبِيلِ اللَّهِ أَمْوَاتٌ ۚ بَلْ أَحْيَاءٌ وَلَٰكِن لَّا تَشْعُرُونَ وَلَنَبْلُوَنَّكُم بِشَيْءٍ مِّنَ الْخَوْفِ وَالْجُوعِ وَنَقْصٍ مِّنَ الْأَمْوَالِ وَالْأَنفُسِ وَالثَّمَرَاتِ ۗ وَبَشِّرِ الصَّابِرِينَ الَّذِينَ إِذَا أَصَابَتْهُم مُّصِيبَةٌ قَالُوا إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ أُولَٰئِكَ عَلَيْهِمْ صَلَوَاتٌ مِّن رَّبِّهِمْ وَرَحْمَةٌ ۚ وَأُولَٰئِكَ هُمُ الْمُهْتَدُونَ",
  "anbiya": "اقْتَرَبَ لِلنَّاسِ حِسَابُهُمْ وَهُمْ فِي غَفْلَةٍ مُّعْرِضُونَ مَا يَأْتِيهِم مِّن ذِكْرٍ مِّن رَّبِّهِم مُّحْدَثٍ إِلَّا اسْتَمَعُوهُ وَهُمْ يَلْعَبُونَ لَاهِيَةً قُلُوبُهُمْ ۗ وَأَسَرُّوا النَّجْوَى الَّذِينَ ظَلَمُوا هَلْ هَٰذَا إِلَّا بَشَرٌ مِّثْلُكُمْ ۖ أَفَتَأْتُونَ السِّحْرَ وَأَنتُمْ تُبْصِرُونَ قَالَ رَبِّي يَعْلَمُ الْقَوْلَ فِي السَّمَاءِ وَالْأَرْضِ ۖ وَهُوَ السَّمِيعُ الْعَلِيمُ بَلْ قَالُوا أَضْغَاثُ أَحْلَامٍ بَلِ افْتَرَاهُ بَلْ هُوَ شَاعِرٌ فَلْيَأْتِنَا بِآيَةٍ كَمَا أُرْسِلَ الْأَوَّلُونَ مَا آمَنَتْ قَبْلَهُم مِّن قَرْيَةٍ أَهْلَكْنَاهَا ۖ أَفَهُمْ يُؤْمِنُونَ وَمَا أَرْسَلْنَا قَبْلَكَ إِلَّا رِجَالًا نُّوحِي إِلَيْهِمْ ۖ فَاسْأَلُوا أَهْلَ الذِّكْرِ إِن كُنتُمْ لَا تَعْلَمُونَ",
  "nisa": "يَا أَيُّهَا النَّاسُ اتَّقُوا رَبَّكُمُ الَّذِي خَلَقَكُم مِّن نَّفْسٍ وَاحِدَةٍ وَخَلَقَ مِنْهَا زَوْجَهَا وَبَثَّ مِنْهُمَا رِجَالًا كَثِيرًا وَنِسَاءً ۚ وَاتَّقُوا اللَّهَ الَّذِي تَسَاءَلُونَ بِهِ وَالْأَرْحَامَ ۚ إِنَّ اللَّهَ كَانَ عَلَيْكُمْ رَقِيبًا وَآتُوا الْيَتَامَىٰ أَمْوَالَهُمْ ۖ وَلَا تَتَبَدَّلُوا الْخَبِيثَ بِالطَّيِّبِ ۖ وَلَا تَأْكُلُوا أَمْوَالَهُمْ إِلَىٰ أَمْوَالِكُمْ ۚ إِنَّهُ كَانَ حُوبًا كَبِيرًا وَإِنْ خِفْتُمْ أَلَّا تُقْسِطُوا فِي الْيَتَامَىٰ فَانكِحُوا مَا طَابَ لَكُم مِّنَ النِّسَاءِ مَثْنَىٰ وَثُلَاثَ وَرُبَاعَ ۖ فَإِنْ خِفْتُمْ أَلَّا تَعْدِلُوا فَوَاحِدَةً أَوْ مَا مَلَكَتْ أَيْمَانُكُمْ ۚ ذَٰلِكَ أَدْنَىٰ أَلَّا تَعُولُوا وَآتُوا النِّسَاءَ صَدُقَاتِهِنَّ نِحْلَةً ۚ فَإِن طِبْنَ لَكُمْ عَن شَيْءٍ مِّنْهُ نَفْسًا فَكُلُوهُ هَنِيئًا مَّرِيئًا وَلَا تُؤْتُوا السُّفَهَاءَ أَمْوَالَكُمُ الَّتِي جَعَلَ اللَّهُ لَكُمْ قِيَامًا وَارْزُقُوهُمْ فِيهَا وَاكْسُوهُمْ وَقُولُوا لَهُمْ قَوْلًا مَّعْرُوفًا",
  "isra": "إِنَّ رَبَّكَ يَبْسُطُ الرِّزْقَ لِمَن يَشَاءُ وَيَقْدِرُ ۚ إِنَّهُ كَانَ بِعِبَادِهِ خَبِيرًا بَصِيرًا وَلَا تَقْتُلُوا أَوْلَادَكُمْ خَشْيَةَ إِمْلَاقٍ ۖ نَّحْنُ نَرْزُقُهُمْ وَإِيَّاكُمْ ۚ إِنَّ قَتْلَهُمْ كَانَ خِطْئًا كَبِيرًا وَلَا تَقْرَبُوا الزِّنَا ۖ إِنَّهُ كَانَ فَاحِشَةً وَسَاءَ سَبِيلًا وَلَا تَقْتُلُوا النَّفْسَ الَّتِي حَرَّمَ اللَّهُ إِلَّا بِالْحَقِّ ۗ وَمَن قُتِلَ مَظْلُومًا فَقَدْ جَعَلْنَا لِوَلِيِّهِ سُلْطَانًا فَلَا يُسْرِف فِّي الْقَتْلِ ۖ إِنَّهُ كَانَ مَنصُورًا وَلَا تَقْرَبُوا مَالَ الْيَتِيمِ إِلَّا بِالَّتِي هِيَ أَحْسَنُ حَتَّىٰ يَبْلُغَ أَشُدَّهُ ۚ وَأَوْفُوا بِالْعَهْدِ ۖ إِنَّ الْعَهْدَ كَانَ مَسْئُولًا وَأَوْفُوا الْكَيْلَ إِذَا كِلْتُمْ وَزِنُوا بِالْقِسْطَاسِ الْمُسْتَقِيمِ ۚ ذَٰلِكَ خَيْرٌ وَأَحْسَنُ تَأْوِيلًا وَلَا تَقْفُ مَا لَيْسَ لَكَ بِهِ عِلْمٌ ۚ إِنَّ السَّمْعَ وَالْبَصَرَ وَالْفُؤَادَ كُلُّ أُولَٰئِكَ كَانَ عَنْهُ مَسْئُولًا وَلَا تَمْشِ فِي الْأَرْضِ مَرَحًا ۖ إِنَّكَ لَن تَخْرِقَ الْأَرْضَ وَلَن تَبْلُغَ الْجِبَالَ طُولًا كُلُّ ذَٰلِكَ كَانَ سَيِّئُهُ عِندَ رَبِّكَ مَكْرُوهًا ذَٰلِكَ مِمَّا أَوْحَىٰ إِلَيْكَ رَبُّكَ مِنَ الْحِكْمَةِ ۖ وَلَا تَجْعَلْ مَعَ اللَّهِ إِلَٰهًا آخَرَ فَتُلْقَىٰ فِي جَهَنَّمَ مَلُومًا مَّدْحُورًا"
};

export type MistakeKind = "missing" | "extra" | "wrong_word" | "spelling" | "order";
export type Mistake = { student_wrote?: string; should_be?: string; kind: MistakeKind; note: string };
export type SurahResult = {
  verdict: "correct" | "minor_errors" | "incorrect";
  score: number;
  summary: string;
  correct_text: string;
  mistakes: Mistake[];
  tips: string[];
  source_hint: string;
};
type Token = { raw: string; norm: string };

// Ignore tashkeel, recitation annotations, tatweel, punctuation, verse numbers
// and the common typed alef forms. Keep ya/maqsura and ha/ta-marbuta distinct;
// actual missing/extra/reordered words and other misspellings must be marked.
function normalize(word: string): string {
  return word.normalize("NFKC")
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "ا")
    .replace(/\p{M}/gu, "");
}
function tokens(text: string): Token[] {
  return (text.match(/[\p{L}\p{M}\u0640]+/gu) ?? [])
    .map(raw => ({ raw, norm: normalize(raw) }))
    .filter(t => t.norm.length > 0);
}
function normalizedText(text: string): string {
  return tokens(text).map(t => t.norm).join(" ");
}
// Accept only the exact formerly published reference for cached clients. It
// included verse 95 even though the textbook's memorization range is 90–94.
// Always grade against the corrected server-owned reference, never the extra verse.
const legacyImranReference = SURAH_REFERENCES.imran + " قُلْ صَدَقَ اللَّهُ ۗ فَاتَّبِعُوا مِلَّةَ إِبْرَاهِيمَ حَنِيفًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ";
const byName = new Map<string, string>([
  ["سورة آل عمران · الآيات 90 - 94", "imran"], ["Surah Al-Imran · Verses 90 – 94", "imran"],
  ["سورة البقرة · الآيات 153 - 157", "baqarah"], ["Surah Al-Baqarah · Verses 153 – 157", "baqarah"],
  ["سورة الأنبياء · الآيات 1 - 7", "anbiya"], ["Surah Al-Anbiya · Verses 1 – 7", "anbiya"],
  ["سورة النساء · الآيات 1 - 5", "nisa"], ["Surah An-Nisa · Verses 1 – 5", "nisa"],
  ["سورة الإسراء · الآيات 30 - 39", "isra"], ["Surah Al-Isra · Verses 30 – 39", "isra"],
]);
export function resolveSurahReference(referenceText: string, surahName?: unknown): string | null {
  const proposed = normalizedText(referenceText);
  if (!proposed) return null;
  const name = typeof surahName === "string" ? surahName.trim() : "";
  const key = byName.get(name);
  if (key) {
    const trusted = SURAH_REFERENCES[key];
    return normalizedText(trusted) === proposed || (key === "imran" && normalizedText(legacyImranReference) === proposed) ? trusted : null;
  }
  // Backward compatibility for older clients that only send referenceText.
  if (!name && normalizedText(legacyImranReference) === proposed) return SURAH_REFERENCES.imran;
  return Object.values(SURAH_REFERENCES).find(trusted => normalizedText(trusted) === proposed) ?? null;
}

const explanations: Record<MistakeKind, [string,string]> = {
  missing: ["هذه الكلمة ناقصة من النص.", "This word is missing from the passage."],
  extra: ["هذه الكلمة زائدة في هذا الموضع.", "This word is extra at this position."],
  wrong_word: ["الكلمة لا تطابق النص في هذا الموضع.", "This word does not match the passage at this position."],
  spelling: ["راجع حروف الكلمة وكتابتها.", "Check the letters and spelling of this word."],
  order: ["وردت الكلمتان بترتيب معكوس.", "These two words appear in the wrong order."],
};

// A one-letter edit is an orthographic mistake; more extensive differences
// are word substitutions. Compare full words, never substrings.
function isOneLetterEdit(a: string, b: string): boolean {
  const x = Array.from(a), y = Array.from(b);
  if (Math.abs(x.length-y.length) > 1) return false;
  let i=0,j=0,edits=0;
  while(i<x.length && j<y.length) {
    if (x[i]===y[j]) {i++;j++;continue;}
    if (++edits>1) return false;
    if(x.length>=y.length)i++;
    if(y.length>=x.length)j++;
  }
  return edits+(x.length-i)+(y.length-j)===1;
}

export function gradeSurah(studentText: string, trustedReference: string, language: unknown): SurahResult {
  const ar=language !== "en";
  const ref=tokens(trustedReference), student=tokens(studentText);
  const n=ref.length,m=student.length;
  if (!n || n>500 || m>1200 || studentText.length>12000) throw new Error("invalid passage length");
  // Minimum word edit alignment (with adjacent reversed-pair detection).
  const dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n;i>=0;i--) {
    for(let j=m;j>=0;j--) {
      if(i===n){dp[i][j]=m-j;continue;}
      if(j===m){dp[i][j]=n-i;continue;}
      if(ref[i].norm===student[j].norm){dp[i][j]=dp[i+1][j+1];continue;}
      let least=Math.min(1+dp[i+1][j+1],1+dp[i+1][j],1+dp[i][j+1]);
      if(i+1<n && j+1<m && ref[i].norm===student[j+1].norm && ref[i+1].norm===student[j].norm)
        least=Math.min(least,2+dp[i+2][j+2]);
      dp[i][j]=least;
    }
  }
  const mistakes:Mistake[]=[];
  const add=(kind:MistakeKind,student_wrote?:string,should_be?:string)=>{
    mistakes.push({kind,...(student_wrote?{student_wrote}:{}),...(should_be?{should_be}:{}),note:explanations[kind][ar?0:1]});
  };
  let i=0,j=0;
  while(i<n||j<m) {
    if(i<n&&j<m&&ref[i].norm===student[j].norm){i++;j++;continue;}
    if(i+1<n&&j+1<m&&ref[i].norm===student[j+1].norm&&ref[i+1].norm===student[j].norm&&dp[i][j]===2+dp[i+2][j+2]){
      add("order",student[j].raw+" "+student[j+1].raw,ref[i].raw+" "+ref[i+1].raw);i+=2;j+=2;continue;
    }
    if(i<n&&j<m&&dp[i][j]===1+dp[i+1][j+1]){
      add(isOneLetterEdit(student[j].norm,ref[i].norm)?"spelling":"wrong_word",student[j].raw,ref[i].raw);i++;j++;continue;
    }
    if(i<n&&dp[i][j]===1+dp[i+1][j]){add("missing",undefined,ref[i].raw);i++;continue;}
    if(j<m&&dp[i][j]===1+dp[i][j+1]){add("extra",student[j].raw);j++;continue;}
    throw new Error("invalid alignment");
  }
  const edits=dp[0][0];
  const score=edits===0?100:Math.min(99,Math.max(0,Math.round(100*(1-edits/Math.max(n,m)))));
  const verdict=edits===0?"correct":edits<=Math.max(2,Math.floor(n*0.1))?"minor_errors":"incorrect";
  return {
    verdict,score,correct_text:trustedReference,mistakes,
    summary: edits===0
      ? (ar?"مطابق للنص بعد تجاهل التشكيل وعلامات الوقف.":"Matches the passage, ignoring diacritics and recitation marks.")
      : (ar?`عدد اختلافات الكلمات: ${edits}. راجع المواضع الموضّحة أدناه.`:`${edits} word differences. Review the locations listed below.`),
    tips:edits===0?[]:[ar?"اقرأ المواضع المصححة ثم أعد كتابتها من ذاكرتك.":"Read the corrected words and then write them again from memory."],
    source_hint:"",
  };
}
