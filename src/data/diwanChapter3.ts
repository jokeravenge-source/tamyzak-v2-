import { flashcards as english } from "./flashcards";
import { flashcardsCh3Ar as arabic } from "./flashcardsCh3Ar";
import { getBuiltInPhysicsCh3 } from "@/lib/physicsChapter3Mcqs";
import type { Lecture } from "./enhancedYoutube";

// https://www.youtube.com/playlist?list=PLY-rPLU2wUxw
// Ordered by lesson number, with two videos for lesson 24. Practice topics
// are editorial suggestions, not transcripts. Numbers are one-based bank rows.
type Entry = [string, string, string, string, number[], number[], number[]];
const entries: Entry[] = [
  ["jY6q548Omy4", "1:20:07", "أساسيات التيار المتناوب", "AC fundamentals", [1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2], [1, 2, 3]],
  ["OwIPiK9wlI4", "50:48", "نقل القدرة والمحولات", "Power transmission and transformers", [10, 11, 12, 13, 14, 15, 16], [1, 2, 3, 4], [4, 5, 6]],
  ["Mj-o5e-ubjA", "1:00:34", "المتجه الدوّار وفرق الطور", "Phasors and phase differences", [17, 18, 19, 20, 21, 68, 80], [5, 6, 7, 8, 9], [1, 2, 3, 4, 5, 6]],
  ["d7SrNjbr0lE", "50:21", "المقاومة الصرف والقدرة", "Pure resistance and power", [22, 23, 24, 25, 26, 75, 90], [10, 11, 12, 13], [7, 8, 9, 10]],
  ["7lbkokJYUas", "54:20", "القيم المؤثرة وأجهزة القياس", "RMS values and meters", [27, 28, 29, 30, 71, 72, 94], [14, 15, 16], [11, 12, 13, 14]],
  ["zi9ttrKYKKQ", "57:05", "المحث الصرف وفرق الطور", "Ideal inductor and phase", [31, 32, 33, 34, 39, 40], [17, 18, 19, 20], [15, 16, 17, 18]],
  ["7KUn-LSUMzQ", "55:51", "رادة الحث والتردد", "Inductive reactance and frequency", [35, 36, 37, 38, 67, 82, 95], [21, 22, 23, 24, 25], [19, 20, 21, 22]],
  ["v4ZhMALgTV4", "55:46", "المتسعة ذات السعة الصرف", "Ideal capacitor", [41, 42, 47, 48, 96], [26, 27, 28, 29], [23, 24, 25, 26]],
  ["NotbeBiJTZo", "40:51", "رادة السعة", "Capacitive reactance", [43, 44, 45, 46, 81, 83], [30, 31, 32, 33], [27, 28, 29]],
  ["-1dpb6UJ_nw", "35:46", "مقارنة رادتي الحث والسعة", "Comparing reactances", [33, 41, 67, 81, 82, 83, 84], [18, 22, 27, 32], [16, 20, 24, 28]],
  ["Ppa5ZYr-1L0", "57:31", "ربط التوالي ومخطط الطور", "Series circuits and phasors", [49, 50, 51, 52, 65, 89], [5, 9, 34, 35], [30, 31, 32]],
  ["bSVe75KgMqg", "55:56", "الممانعة وخواص الدائرة", "Impedance and circuit behavior", [49, 50, 51, 85, 86, 89], [35, 36, 37], [30, 31, 32, 33]],
  ["vpPM4noW6EU", "46:40", "القدرة الحقيقية والظاهرية", "Real and apparent power", [53, 54, 74, 75, 91, 92], [34, 35, 36, 37], [30, 31, 32]],
  ["paML4UByl7s", "1:01:09", "عامل القدرة", "Power factor", [55, 56, 73, 93], [38, 39, 40], [32, 33, 34]],
  ["icsnilLBIkA", "2:08:53", "تطبيقات دوائر التوالي", "Series circuit practice", [49, 50, 51, 52, 53, 54, 55, 56, 65, 73, 89], [34, 35, 36, 37, 38, 39, 40], [30, 31, 32, 33, 34]],
  ["2rjAKCX7_DM", "52:41", "الاهتزاز الكهرومغناطيسي", "Electromagnetic oscillations", [57, 58, 59, 99], [41, 42, 43], [42, 43]],
  ["PdAJ5P--K1A", "58:31", "تبادل الطاقة بين المحث والمتسعة", "Energy exchange in LC circuits", [57, 60, 61], [43, 44, 45], [44, 45]],
  ["5ug4oSQI2-I", "57:53", "الرنين في دوائر التوالي", "Series resonance", [51, 52, 69, 70, 76, 77], [46, 47, 48, 49, 50], [35, 36, 37]],
  ["7gZKptF2sIQ", "1:02:06", "تردد الرنين واستجابة الدائرة", "Resonant frequency and response", [58, 63, 69, 70, 76], [49, 50, 51, 52, 53], [37, 38, 39]],
  ["Kr0EjDF4vfw", "1:15:07", "عامل النوعية وعرض النطاق", "Quality factor and bandwidth", [62, 63, 64, 78, 79], [54, 55, 56, 57], [39, 40, 41]],
  ["fm4j2ekb2Fw", "52:58", "تطبيقات الرنين", "Resonance practice", [51, 62, 69, 76, 77, 78, 79], [46, 49, 52, 56], [35, 37, 40]],
  ["5JgNCfVGV3c", "1:47:38", "ربط التوازي والتيارات", "Parallel circuits and currents", [66, 87, 88, 97, 98], [5, 17, 26, 34], [15, 23, 30]],
  ["LPKIrhpwC2I", "1:22:55", "مقارنة التوالي والتوازي", "Series and parallel comparison", [65, 66, 85, 86, 87, 88, 89, 97, 98], [6, 18, 27, 36, 40], [16, 25, 31, 34]],
  ["cKX4F-DQ_Ck", "1:04:08", "حل أسئلة ومسائل الفصل · الجزء الأول", "Chapter exercises · Part 1", [13, 21, 24, 30, 34, 42, 71, 80], [2, 6, 11, 16, 19, 24, 28, 33], [3, 6, 8, 13, 17, 21, 25, 29]],
  ["IyOfYbPGk_I", "1:09:29", "حل أسئلة ومسائل الفصل · الجزء الثاني", "Chapter exercises · Part 2", [51, 53, 55, 57, 62, 69, 88, 99, 100], [34, 40, 42, 45, 47, 50, 53, 57], [30, 34, 36, 38, 41, 43, 45]],
];

const arBank = getBuiltInPhysicsCh3("ar");
const enBank = getBuiltInPhysicsCh3("en");
export const haydarChapter3Lectures: Lecture[] = entries.map(([videoId, duration, ar, en, cards, arRows, enRows], i) => {
  // The English AC deck starts at the fifth Arabic card.
  const enCards = cards.filter(n => n > 4);
  const exercise = i >= 23;
  const named = exercise || i === 7 || i === 8;
  return {
    chapter: 3, n: i + 1, videoId, duration,
    ar: named ? ar : "التيار المتناوب · تدريب على " + ar,
    en: named ? en : "AC · Practice on " + en,
    summaryAr: exercise ? ar : "تدريب مقترح من بنك تميّزك على " + ar,
    summaryEn: exercise ? en : "Suggested Tamayzak practice on " + en,
    cardQuestions: { ar: cards.map(n => arabic[n - 1].q), en: enCards.map(n => english[n - 5].q) },
    mcqIds: { ar: arRows.map(n => arBank[n - 1].id), en: enRows.map(n => enBank[n - 1].id) },
  };
});
