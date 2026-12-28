// Exact page coordinates measured from the user-supplied 18-page chapter (A4, pp. 131–148).
export const BOOK_FIRST_PAGE = 131;
export const BOOK_LAST_PAGE = 148;
export const BOOK_PAGE_COUNT = 18;
export type DiagramKind = "spectrum" | "induction" | "capacitor" | "diffraction" | "wave" | "hertz" | "dipole" | "resonance" | "antenna" | "circuit" | "detection" | "digital" | "modulation" | "propagation" | "satellite" | "radar" | "radarSystem" | "sensing";
export type BookDiagram = { id: number; page: number; en: string; ar: string; kind: DiagramKind; rect: [number, number, number, number] };
export const BOOK_DIAGRAMS: BookDiagram[] = [
  {
    "id": 1,
    "page": 133,
    "en": "Electromagnetic spectrum",
    "ar": "الطيف الكهرومغناطيسي",
    "kind": "spectrum",
    "rect": [
      9.088,
      31.429,
      77.443,
      34.031
    ]
  },
  {
    "id": 2,
    "page": 134,
    "en": "Electromagnetic induction",
    "ar": "الحث الكهرومغناطيسي",
    "kind": "induction",
    "rect": [
      49.994,
      6.901,
      38.755,
      15.406
    ]
  },
  {
    "id": 3,
    "page": 134,
    "en": "Displacement current",
    "ar": "تيار الإزاحة",
    "kind": "capacitor",
    "rect": [
      62.307,
      45.552,
      26.391,
      28.21
    ]
  },
  {
    "id": 4,
    "page": 135,
    "en": "Diffraction of EM radiation",
    "ar": "حيود الموجات الكهرومغناطيسية",
    "kind": "diffraction",
    "rect": [
      55.688,
      11.153,
      37.142,
      12.65
    ]
  },
  {
    "id": 5,
    "page": 135,
    "en": "Electric and magnetic fields",
    "ar": "المجالان الكهربائي والمغناطيسي",
    "kind": "wave",
    "rect": [
      55.772,
      27.224,
      37.042,
      12.638
    ]
  },
  {
    "id": 6,
    "page": 135,
    "en": "Hertz's experiment",
    "ar": "تجربة هرتز",
    "kind": "hertz",
    "rect": [
      69.699,
      64.034,
      23.099,
      22.307
    ]
  },
  {
    "id": 7,
    "page": 136,
    "en": "Oscillating dipole: charge movement",
    "ar": "ثنائي القطب: حركة الشحنات",
    "kind": "dipole",
    "rect": [
      57.956,
      6.082,
      30.708,
      15.928
    ]
  },
  {
    "id": 8,
    "page": 136,
    "en": "Oscillating dipole: maximum voltage",
    "ar": "ثنائي القطب: أقصى فولتية",
    "kind": "dipole",
    "rect": [
      57.956,
      28.816,
      30.759,
      14.788
    ]
  },
  {
    "id": 9,
    "page": 136,
    "en": "Oscillating dipole: converging fields",
    "ar": "ثنائي القطب: تقارب المجالات",
    "kind": "dipole",
    "rect": [
      57.839,
      51.646,
      30.826,
      13.208
    ]
  },
  {
    "id": 10,
    "page": 136,
    "en": "Oscillating dipole: polarity reversal",
    "ar": "ثنائي القطب: انعكاس القطبية",
    "kind": "dipole",
    "rect": [
      57.839,
      71.185,
      30.809,
      15.263
    ]
  },
  {
    "id": 11,
    "page": 137,
    "en": "Emission of electromagnetic waves",
    "ar": "انبعاث الموجات الكهرومغناطيسية",
    "kind": "dipole",
    "rect": [
      66.524,
      6.082,
      25.484,
      14.717
    ]
  },
  {
    "id": 12,
    "page": 137,
    "en": "Oscillation circuit",
    "ar": "دائرة الرنين المهتزة",
    "kind": "resonance",
    "rect": [
      66.02,
      35.67,
      25.366,
      13.458
    ]
  },
  {
    "id": 13,
    "page": 137,
    "en": "Half-wave antenna",
    "ar": "الهوائي نصف الموجي",
    "kind": "antenna",
    "rect": [
      68.708,
      59.96,
      22.679,
      19.361
    ]
  },
  {
    "id": 14,
    "page": 138,
    "en": "Grounded quarter-wave antenna",
    "ar": "الهوائي ربع الموجي المؤرّض",
    "kind": "antenna",
    "rect": [
      39.629,
      31.334,
      49.859,
      20.228
    ]
  },
  {
    "id": 15,
    "page": 140,
    "en": "Transmission device",
    "ar": "جهاز الإرسال",
    "kind": "circuit",
    "rect": [
      51.203,
      9.301,
      37.73,
      19.991
    ]
  },
  {
    "id": 16,
    "page": 140,
    "en": "Receiving device",
    "ar": "جهاز الاستقبال",
    "kind": "circuit",
    "rect": [
      54.345,
      56.373,
      34.371,
      15.489
    ]
  },
  {
    "id": 17,
    "page": 141,
    "en": "Detection by electric field",
    "ar": "الكشف بالمجال الكهربائي",
    "kind": "detection",
    "rect": [
      45.945,
      22.996,
      46.835,
      20.822
    ]
  },
  {
    "id": 18,
    "page": 141,
    "en": "Detection by magnetic field",
    "ar": "الكشف بالمجال المغناطيسي",
    "kind": "detection",
    "rect": [
      58.04,
      61.991,
      34.807,
      23.685
    ]
  },
  {
    "id": 19,
    "page": 142,
    "en": "Digital modulation",
    "ar": "التضمين الرقمي",
    "kind": "digital",
    "rect": [
      46.651,
      40.659,
      41.762,
      18.399
    ]
  },
  {
    "id": 20,
    "page": 142,
    "en": "Amplitude modulation (AM)",
    "ar": "التضمين السعوي (AM)",
    "kind": "modulation",
    "rect": [
      20.411,
      81.483,
      52.379,
      7.709
    ]
  },
  {
    "id": 21,
    "page": 143,
    "en": "Frequency modulation (FM)",
    "ar": "التضمين الترددي (FM)",
    "kind": "modulation",
    "rect": [
      22.729,
      21.547,
      60.123,
      8.73
    ]
  },
  {
    "id": 22,
    "page": 143,
    "en": "Phase modulation (PM)",
    "ar": "التضمين الطوري (PM)",
    "kind": "modulation",
    "rect": [
      21.587,
      48.367,
      62.408,
      8.695
    ]
  },
  {
    "id": 23,
    "page": 144,
    "en": "Ground and sky waves",
    "ar": "الموجات الأرضية والسماوية",
    "kind": "propagation",
    "rect": [
      51.606,
      66.137,
      37.882,
      19.017
    ]
  },
  {
    "id": 24,
    "page": 145,
    "en": "Ionosphere: day and night",
    "ar": "الأيونوسفير ليلاً ونهاراً",
    "kind": "propagation",
    "rect": [
      54.109,
      6.105,
      37.747,
      16.439
    ]
  },
  {
    "id": 25,
    "page": 145,
    "en": "Satellite communication",
    "ar": "الاتصال بالأقمار الصناعية",
    "kind": "satellite",
    "rect": [
      54.21,
      62.015,
      37.747,
      20.014
    ]
  },
  {
    "id": 26,
    "page": 146,
    "en": "Radar ranging",
    "ar": "تحديد المدى بالرادار",
    "kind": "radar",
    "rect": [
      55.554,
      14.479,
      33.279,
      19.159
    ]
  },
  {
    "id": 27,
    "page": 146,
    "en": "Radar system components",
    "ar": "مكوّنات جهاز الرادار",
    "kind": "radarSystem",
    "rect": [
      43.795,
      47.868,
      44.668,
      23.744
    ]
  },
  {
    "id": 28,
    "page": 147,
    "en": "Remote sensing satellite",
    "ar": "قمر التحسس النائي",
    "kind": "sensing",
    "rect": [
      60.812,
      17.009,
      31.212,
      16.522
    ]
  },
  {
    "id": 29,
    "page": 147,
    "en": "Remote sensing of the Earth",
    "ar": "التحسس النائي لسطح الأرض",
    "kind": "sensing",
    "rect": [
      20.344,
      58.998,
      64.861,
      25.3
    ]
  }
];
export const LESSON_PAGES: readonly [number,number][] = [[131,135],[134,137],[137,138],[137,139],[137,138],[138,140],[140,141],[142,143],[143,145],[146,148]];
export const BOOK_PAGES = [
  {
    "page": 131,
    "en": "Chapter 4 • Contents",
    "ar": "محتويات الفصل"
  },
  {
    "page": 132,
    "en": "Learning targets and terms",
    "ar": "الأهداف والمصطلحات"
  },
  {
    "page": 133,
    "en": "Introduction / Maxwell’s theory",
    "ar": "المقدمة ونظرية ماكسويل"
  },
  {
    "page": 134,
    "en": "Maxwell and displacement current",
    "ar": "ماكسويل وتيار الإزاحة"
  },
  {
    "page": 135,
    "en": "Wave properties / Hertz",
    "ar": "خصائص الموجات وتجربة هرتز"
  },
  {
    "page": 136,
    "en": "Generation by oscillating charges",
    "ar": "التوليد بالشحنات المهتزة"
  },
  {
    "page": 137,
    "en": "Emission / resonance / antenna",
    "ar": "الانبعاث والرنين والهوائي"
  },
  {
    "page": 138,
    "en": "Grounded antenna / Example 1",
    "ar": "الهوائي المؤرّض والمثال الأول"
  },
  {
    "page": 139,
    "en": "Example 2 • antenna length",
    "ar": "المثال الثاني: طول الهوائي"
  },
  {
    "page": 140,
    "en": "Transmission and receiving circuits",
    "ar": "دائرتا الإرسال والاستقبال"
  },
  {
    "page": 141,
    "en": "Detection of radio waves",
    "ar": "الكشف عن الموجات الراديوية"
  },
  {
    "page": 142,
    "en": "Modulation / AM",
    "ar": "التضمين السعوي"
  },
  {
    "page": 143,
    "en": "FM / PM / radio frequency ranges",
    "ar": "التضمين الترددي والطوري ومدى الترددات"
  },
  {
    "page": 144,
    "en": "Propagation / ground waves",
    "ar": "انتشار الموجات الأرضية"
  },
  {
    "page": 145,
    "en": "Sky and space waves",
    "ar": "الموجات السماوية والفضائية"
  },
  {
    "page": 146,
    "en": "Radar",
    "ar": "الرادار"
  },
  {
    "page": 147,
    "en": "Remote sensing",
    "ar": "التحسس النائي"
  },
  {
    "page": 148,
    "en": "Remote sensing applications",
    "ar": "تطبيقات التحسس النائي"
  }
];
export function figuresForPage(page: number) { return BOOK_DIAGRAMS.filter(figure => figure.page === page); }
export function lessonRange(lecture: number) { return LESSON_PAGES[lecture - 1] ?? LESSON_PAGES[0]; }
