import type { PhysicsBookletQuestion } from "./scienceEvidence.ts";

// Selected stems from الأفضل في حلول الفيزياء, compiled by خالد الحيالي.
// Each year, round and variant is attributed to the printed scan at the specified one-based PDF page.
export const PHYSICS_BOOKLET_QUESTIONS: readonly PhysicsBookletQuestion[] = [
  {
    id: "khalid-physics-reviewed-5-1",
    question: "علل: نادرًا ما يستعمل الموصل الكروي المنفرد المعزول لتخزين الشحنات الكهربائية؟",
    chapter: 1,
    occurrences: [
      { year: 2018, round: "الدور الثاني", pdfPage: 5, variant: "تطبيقي • خارج القطر" },
      { year: 2019, round: "الدور الأول", pdfPage: 5, variant: "تطبيقي • خارج القطر" },
      { year: 2020, round: "الدور الثالث", pdfPage: 5 },
      { year: 2022, round: "الدور الأول", pdfPage: 5, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-reviewed-5-2",
    question: "هل يمكن؟ مع التوضيح: أن يستعمل الموصل الكروي المنفرد المعزول لتخزين الشحنات الكهربائية.",
    chapter: 1,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 5, variant: "خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-reviewed-5-3",
    question: "لماذا لا يمكن استعمال الموصل الكروي المنفرد المعزول لتخزين الشحنات الكهربائية؟",
    chapter: 1,
    occurrences: [
      { year: 2018, round: "الدور الأول", pdfPage: 5, variant: "خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-reviewed-5-4",
    question: "الموصل الكروي المنفرد المعزول يمكنه تخزين كمية محدودة من الشحنات الكهربائية، علل ذلك.",
    chapter: 1,
    occurrences: [
      { year: 2020, round: "الدور الأول", pdfPage: 5, variant: "تطبيقي" },
      { year: 2023, round: "الدور الثاني", pdfPage: 5, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-reviewed-5-5",
    question: "اختر الإجابة الصحيحة: وحدة (Farad) تستعمل لقياس سعة المتسعة وهي لا تكافئ إحدى الوحدات الآتية: (coulomb × V²، J/V²، coulomb/V، coulomb²/J).",
    chapter: 1,
    occurrences: [
      { year: 2019, round: "الدور الأول", pdfPage: 5, variant: "خارج القطر" },
      { year: 2022, round: "الدور الأول", pdfPage: 5, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-reviewed-5-6",
    question: "علل: صافي الشحنة على صفيحتي المتسعة المشحونة يساوي صفرًا.",
    chapter: 1,
    occurrences: [
      { year: 2020, round: "الدور الثالث", pdfPage: 5, variant: "تطبيقي" },
      { year: 2022, round: "التمهيدي", pdfPage: 5, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-reviewed-5-7",
    question: "ما الفرق بين العوازل القطبية وغير القطبية؟",
    chapter: 1,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 5, variant: "خارج القطر" },
      { year: 2017, round: "الدور الثاني", pdfPage: 5, variant: "تطبيقي • خارج القطر" },
      { year: 2020, round: "الدور الثاني", pdfPage: 5, variant: "تطبيقي" },
      { year: 2023, round: "الدور الأول", pdfPage: 5, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-reviewed-6-3",
    question: "ما تأثير المجال الكهربائي المنتظم في المواد العازلة غير القطبية الموضوعة بين صفيحتي متسعة مشحونة؟",
    chapter: 1,
    occurrences: [
      { year: 2015, round: "الدور الثاني", pdfPage: 6 },
    ],
  },
  {
    id: "khalid-physics-reviewed-6-4",
    question: "في أي نوع من أنواع العوازل الكهربائية تظهر شحنات سطحية على وجهيها؟ ذاكرًا العلاقة الرياضية للمجال الكهربائي المتولد من هذه الشحنات.",
    chapter: 1,
    occurrences: [
      { year: 2014, round: "الدور الأول", pdfPage: 6, variant: "النازحين" },
    ],
  },
  {
    id: "khalid-physics-reviewed-6-5",
    question: "ماذا يحصل لمقدار المجال الكهربائي بين صفيحتي المتسعة عند إدخال مادة عازلة بين صفيحتيها؟ ولماذا؟",
    chapter: 1,
    occurrences: [
      { year: 2015, round: "الدور الثالث", pdfPage: 6 },
      { year: 2016, round: "الدور الأول", pdfPage: 6, variant: "النازحين" },
    ],
  },
  {
    id: "khalid-physics-reviewed-6-6",
    question: "ماذا يحصل للمجال الكهربائي بين صفيحتي متسعة مشحونة ومفصولة عن المصدر عند إدخال مادة عازلة كهربائية بين صفيحتيها؟",
    chapter: 1,
    occurrences: [
      { year: 2024, round: "الدور الثاني", pdfPage: 6, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-reviewed-6-7",
    question: "علل: يقل مقدار المجال الكهربائي بين صفيحتي المتسعة عند إدخال مادة عازلة بين صفيحتيها؟",
    chapter: 1,
    occurrences: [
      { year: 2013, round: "التمهيدي", pdfPage: 6 },
      { year: 2015, round: "التمهيدي", pdfPage: 6 },
      { year: 2015, round: "الدور الثاني", pdfPage: 6, variant: "النازحين" },
      { year: 2016, round: "الدور الأول", pdfPage: 6, variant: "خارج القطر" },
      { year: 2017, round: "الدور الأول", pdfPage: 6, variant: "الموصل" },
      { year: 2019, round: "الدور الأول", pdfPage: 6 },
    ],
  },
  {
    id: "khalid-physics-reviewed-6-8",
    question: "يلاحظ على كل متسعة كتابة أقصى فرق جهد كهربائي تعمل فيه المتسعة، فهل ترى ذلك ضروريًا؟ وضح ذلك.",
    chapter: 1,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 6, variant: "خارج القطر • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-8-2",
    question: "ما المقصود بقوة العزل الكهربائي؟ وبأي وحدة تقاس؟",
    chapter: 1,
    occurrences: [
      { year: 2022, round: "الدور الثاني", pdfPage: 8, variant: "تطبيقي" },
      { year: 2023, round: "التمهيدي", pdfPage: 8, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-8-3",
    question: "ما المقصود بالعازل الكهربائي، مع ذكر فائدتين عمليتين نتيجة إدخال مادة عازلة كهربائيًا تملأ الحيز بين صفيحتي متسعة ذات الصفيحتين المتوازيتين بدلًا من الهواء.",
    chapter: 1,
    occurrences: [
      { year: 2018, round: "الدور الثاني", pdfPage: 8 },
    ],
  },
  {
    id: "khalid-physics-8-7",
    question: "ما المقصود بثابت العزل الكهربائي؟",
    chapter: 1,
    occurrences: [
      { year: 2022, round: "التمهيدي", pdfPage: 8, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-10-1",
    question: "ماذا يحصل لمقدار المجال الكهربائي والشحنة المختزنة بين صفيحتي متسعة ذات الصفيحتين المتوازيتين مربوطة بين قطبي بطارية، إذا أبعدت الصفيحتان عن بعضهما قليلًا مع بقائها موصولة بالبطارية؟",
    chapter: 1,
    occurrences: [
      { year: 2014, round: "الدور الأول", pdfPage: 10 },
    ],
  },
  {
    id: "khalid-physics-10-6",
    question: "متسعة مشحونة فرق الجهد بين صفيحتيها عالٍ جدًا وهي مفصولة عن مصدر الفولطية. تكون مثل هذه المتسعة ولمدة طويلة خطرة عند مسكها باليد مباشرة، ما تفسير ذلك؟",
    chapter: 1,
    occurrences: [
      { year: 2018, round: "الدور الثالث", pdfPage: 10, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-20-1",
    question: "ما الغرض من ربط المتسعات على التوازي؟",
    chapter: 1,
    occurrences: [
      { year: 2018, round: "الدور الأول", pdfPage: 20, variant: "خارج القطر • تطبيقي" },
      { year: 2019, round: "الدور الأول", pdfPage: 20, variant: "خارج القطر" },
      { year: 2022, round: "الدور الثاني", pdfPage: 20, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-reviewed-23-1",
    question: "متسعتان موصولتان على التوازي فإذا شحنت مجموعتهما بشحنة كلية مقدارها (600 µC)، وسعتاهما (C₁ = 4 µF، C₂ = 8 µF)، بواسطة مصدر للفولطية المستمرة ثم فصلت عنه، احسب: ١) الشحنة المختزنة على أي من صفيحتي كل متسعة. ٢) أدخل لوح من مادة عازلة ثابت عزلها (k) بين صفيحتي المتسعة الثانية فأصبحت شحنتها المختزنة (480 µC)، فما مقدار ثابت العزل (k)؟",
    chapter: 1,
    occurrences: [
      { year: 2015, round: "الدور الأول", pdfPage: 23 },
      { year: 2021, round: "الدور الأول", pdfPage: 23, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-reviewed-23-2",
    question: "متسعتان (C₁ = 9 µF، C₂ = 3 µF) مربوطتان على التوازي، فإذا شحنت مجموعتهما بشحنة كلية مقدارها (288 µC) بواسطة مصدر للفولطية المستمرة ثم فصلت عنه: ١) احسب لكل متسعة مقدار الشحنة المختزنة على أي من صفيحتيها. ٢) أدخل لوح من مادة عازلة ثابت عزلها (5) بين صفيحتي المتسعة الثانية، فما مقدار الشحنة المختزنة في أي من صفيحتي كل متسعة وفرق جهد كل متسعة بعد وضع العازل؟",
    chapter: 1,
    occurrences: [
      { year: 2015, round: "الدور الأول", pdfPage: 23, variant: "النازحين" },
      { year: 2024, round: "التمهيدي", pdfPage: 23 },
    ],
  },
  {
    id: "khalid-physics-33-1",
    question: "ما الغرض (الفائدة العلمية) من ربط مجموعة من المتسعات على التوالي؟",
    chapter: 1,
    occurrences: [
      { year: 2019, round: "التمهيدي", pdfPage: 33 },
      { year: 2019, round: "الدور الأول", pdfPage: 33, variant: "خارج القطر" },
      { year: 2020, round: "الدور الثاني", pdfPage: 33 },
    ],
  },
  {
    id: "khalid-physics-33-5",
    question: "ما الفرق بين الغرض من ربط المتسعات على التوازي والغرض من ربط المتسعات على التوالي؟",
    chapter: 1,
    occurrences: [
      { year: 2021, round: "الدور الأول", pdfPage: 33, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-reviewed-43-1",
    question: "ثلاث متسعات من ذوات الصفيحتين المتوازيتين سعتها حسب الترتيب (6 µF، 9 µF، 18 µF) مربوطة مع بعضها على التوالي. شحنت المجموعة بشحنة كلية (300 µC)، احسب مقدار: ١) السعة المكافئة. ٢) فرق الجهد الكلي بين طرفي المجموعة. ٣) فرق الجهد بين صفيحتي كل متسعة.",
    chapter: 1,
    occurrences: [
      { year: 2020, round: "التمهيدي", pdfPage: 43, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-54-1",
    question: "علل: المتسعة الموضوعة في دائرة التيار المستمر تعد مفتاحًا مفتوحًا؟",
    chapter: 1,
    occurrences: [
      { year: 2024, round: "الدور الأول", pdfPage: 54 },
      { year: 2024, round: "الدور الأول", pdfPage: 54, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-55-3",
    question: "ارسم مخططًا لدائرة كهربائية، مع التأشير على الأجزاء، توضح فيها عملية شحن المتسعة.",
    chapter: 1,
    occurrences: [
      { year: 2014, round: "الدور الأول", pdfPage: 55, variant: "النازحين" },
      { year: 2018, round: "الدور الثالث", pdfPage: 55 },
      { year: 2020, round: "الدور الثاني", pdfPage: 55, variant: "تطبيقي" },
      { year: 2021, round: "الدور الثاني", pdfPage: 55 },
    ],
  },
  {
    id: "khalid-physics-61-1",
    question: "ماذا يحصل عند الضغط على أحد مفاتيح الحاسوب؟",
    chapter: 1,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 61, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-63-6",
    question: "ما الفائدة العملية من قوة لورنتز؟",
    chapter: 2,
    occurrences: [
      { year: 2022, round: "التمهيدي", pdfPage: 63 },
    ],
  },
  {
    id: "khalid-physics-65-3",
    question: "اشرح نشاطًا لتوضيح ظاهرة الحث الكهرومغناطيسي.",
    chapter: 2,
    occurrences: [
      { year: 2019, round: "التمهيدي", pdfPage: 65, variant: "أحيائي" },
      { year: 2020, round: "الدور الثاني", pdfPage: 65 },
      { year: 2021, round: "الدور الأول", pdfPage: 65, variant: "تطبيقي" },
      { year: 2023, round: "الدور الثالث", pdfPage: 65, variant: "تكميلي" },
    ],
  },
  {
    id: "khalid-physics-66-1",
    question: "ما المقصود بالقوة الدافعة الكهربائية الحركية؟",
    chapter: 2,
    occurrences: [
      { year: 2015, round: "الدور الثالث", pdfPage: 66 },
    ],
  },
  {
    id: "khalid-physics-reviewed-70-1",
    question: "حلقة دائرية موصلة قطرها (0.6 cm) وضعت داخل مجال مغناطيسي منتظم كثافة فيضه (B = 0.2 T)، ويتجه باتجاه موازٍ لمتجه مساحة الحلقة A. ١) احسب مقدار الفيض المغناطيسي الذي يخترق الحلقة. ٢) ما مقدار الفيض المغناطيسي على فرض أن الحلقة دارت باتجاه معاكس لدوران عقارب الساعة لحين صار متجه المساحة A يصنع زاوية (θ = 60°) مع اتجاه كثافة الفيض المغناطيسي B؟",
    chapter: 2,
    occurrences: [
      { year: 2023, round: "التمهيدي", pdfPage: 70, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-77-3",
    question: "ما الفائدة العملية من تطبيق قانون لنز؟ وكيف يعد القانون تطبيقًا لقانون حفظ الطاقة؟",
    chapter: 2,
    occurrences: [
      { year: 2016, round: "الدور الثاني", pdfPage: 77, variant: "النازحين" },
      { year: 2018, round: "الدور الأول", pdfPage: 77, variant: "خارج القطر • أحيائي" },
    ],
  },
  {
    id: "khalid-physics-77-4",
    question: "ما تأثير المجال المغناطيسي الذي يولده التيار المحتث (المجال المغناطيسي المحتث) في العامل الأساسي الذي ولد هذا التيار؟",
    chapter: 2,
    occurrences: [
      { year: 2021, round: "الدور الثاني", pdfPage: 77 },
    ],
  },
  {
    id: "khalid-physics-79-1",
    question: "ماذا يحصل لو سحبت صفيحة من النحاس أفقيًا بين قطبي مغناطيس كهربائي كثافة فيضه منتظمة؟",
    chapter: 2,
    occurrences: [
      { year: 2016, round: "الدور الأول", pdfPage: 79 },
      { year: 2024, round: "الدور الأول", pdfPage: 79 },
      { year: 2024, round: "الدور الأول", pdfPage: 79, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-79-2",
    question: "هل يمكن تقليل خسائر الطاقة التي تسببها التيارات الدوامة المتولدة في قلب الحديد للملفات أو المحولات؟ وضح ذلك.",
    chapter: 2,
    occurrences: [
      { year: 2016, round: "الدور الثالث", pdfPage: 79 },
    ],
  },
  {
    id: "khalid-physics-79-3",
    question: "اذكر مجالين من المجالات التي تستثمر فيها التيارات الدوامة.",
    chapter: 2,
    occurrences: [
      { year: 2014, round: "التمهيدي", pdfPage: 79 },
    ],
  },
  {
    id: "khalid-physics-79-5",
    question: "كيف تعمل التيارات الدوامة على كبح اهتزاز الصفيحة المعدنية المهتزة عموديًا على مجال مغناطيسي منتظم؟",
    chapter: 2,
    occurrences: [
      { year: 2016, round: "الدور الثاني", pdfPage: 79 },
      { year: 2020, round: "الدور الثاني", pdfPage: 79, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-79-6",
    question: "اذكر بعض المجالات التي تستثمر فيها التيارات الدوامة موضحًا واحدة منها.",
    chapter: 2,
    occurrences: [
      { year: 2018, round: "الدور الأول", pdfPage: 79, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-80-2",
    question: "ما مضار التيارات الدوامة؟ وكيف يمكن تقليل خسائر التيارات الدوامة؟",
    chapter: 2,
    occurrences: [
      { year: 2023, round: "التمهيدي", pdfPage: 80, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-81-3",
    question: "ما الفائدة العلمية من مولد التيار المتناوب ذي الأطوار الثلاثة؟",
    chapter: 2,
    occurrences: [
      { year: 2017, round: "الدور الثالث", pdfPage: 81 },
      { year: 2023, round: "الدور الثالث", pdfPage: 81, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-82-3",
    question: "هل يمكن؟ وكيف؟ جعل التيار الخارج من مولد التيار المستمر ذي الملف الواحد أقرب إلى تيار النضيدة؟",
    chapter: 2,
    occurrences: [
      { year: 2013, round: "الدور الأول", pdfPage: 82 },
      { year: 2015, round: "الدور الأول", pdfPage: 82, variant: "النازحين" },
      { year: 2017, round: "الدور الأول", pdfPage: 82, variant: "تطبيقي" },
      { year: 2024, round: "التمهيدي", pdfPage: 82 },
    ],
  },
  {
    id: "khalid-physics-reviewed-88-1",
    question: "اكتب العلاقة الرياضية التي تعطى فيها الفولتية في دائرة تيار مستمر تحوي ملفًا وبطارية ومفتاحًا، في الحالات الآتية: ١) عند انسياب تيار متزايد المقدار في الملف. ٢) عند انسياب تيار متناقص المقدار في الملف.",
    chapter: 2,
    occurrences: [
      { year: 2015, round: "الدور الثاني", pdfPage: 88 },
    ],
  },
  {
    id: "khalid-physics-reviewed-88-2",
    question: "ماذا يحصل مع ذكر السبب: معامل الحث الذاتي عند ازدياد المعدل الزمني للتغير في التيار المنساب في الملف.",
    chapter: 2,
    occurrences: [
      { year: 2020, round: "التمهيدي", pdfPage: 88 },
    ],
  },
  {
    id: "khalid-physics-100-2",
    question: "ماذا يحصل لو تغير التيار المنساب في أحد ملفين متجاورين؟ ولماذا؟",
    chapter: 2,
    occurrences: [
      { year: 2014, round: "الدور الثاني", pdfPage: 100 },
    ],
  },
  {
    id: "khalid-physics-108-2",
    question: "ما المقصود بالمجالات الكهربائية المستقرة والمجالات الكهربائية غير المستقرة؟",
    chapter: 2,
    occurrences: [
      { year: 2015, round: "الدور الثالث", pdfPage: 108, variant: "المؤجلين" },
    ],
  },
  {
    id: "khalid-physics-108-4",
    question: "اذكر بعض التطبيقات العملية لظاهرة الحث الكهرومغناطيسي موضحًا واحدًا منها.",
    chapter: 2,
    occurrences: [
      { year: 2018, round: "الدور الثالث", pdfPage: 108, variant: "تطبيقي" },
      { year: 2020, round: "الدور الثالث", pdfPage: 108 },
    ],
  },
  {
    id: "khalid-physics-110-2",
    question: "ما الغرض من إرسال القدرة الكهربائية بفولطية عالية وتيار واطئ باستعمال المحولات الرافعة؟",
    chapter: 3,
    occurrences: [
      { year: 2019, round: "التمهيدي", pdfPage: 110 },
    ],
  },
  {
    id: "khalid-physics-111-1",
    question: "ما المقصود بالمقدار المؤثر للتيار المتناوب؟",
    chapter: 3,
    occurrences: [
      { year: 2017, round: "التمهيدي", pdfPage: 111 },
      { year: 2018, round: "الدور الثالث", pdfPage: 111 },
      { year: 2020, round: "الدور الأول", pdfPage: 111 },
      { year: 2020, round: "الدور الثاني", pdfPage: 111, variant: "أحيائي • تكميلي" },
      { year: 2021, round: "الدور الثاني", pdfPage: 111, variant: "تطبيقي • تكميلي" },
    ],
  },
  {
    id: "khalid-physics-111-3",
    question: "علل: معظم أجهزة قياس التيار المستمر (DC) يقف مؤشرها عند تدريجة الصفر عند وضعها في دوائر التيار المتناوب؟",
    chapter: 3,
    occurrences: [
      { year: 2019, round: "الدور الأول", pdfPage: 111, variant: "خارج القطر • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-111-4",
    question: "علل: القدرة المتبددة بواسطة التيار المتناوب له مقدار أعظم لا تساوي القدرة التي ينتجها تيار مستمر يمتلك المقدار نفسه.",
    chapter: 3,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 111 },
      { year: 2019, round: "التمهيدي", pdfPage: 111 },
    ],
  },
  {
    id: "khalid-physics-114-1",
    question: "أثبت أن رادة الحث تقاس بالأوم.",
    chapter: 3,
    occurrences: [
      { year: 2013, round: "الدور الأول", pdfPage: 114, variant: "خارج القطر" },
      { year: 2020, round: "الدور الثالث", pdfPage: 114 },
    ],
  },
  {
    id: "khalid-physics-114-2",
    question: "اشرح نشاطًا توضح فيه تأثير تغير التردد (f) في مقدار رادة الحث (Xₗ) مع رسم الدائرة الكهربائية ورسم المخطط البياني لتوضيح الاستنتاج.",
    chapter: 3,
    occurrences: [
      { year: 2014, round: "الدور الأول", pdfPage: 114, variant: "النازحين" },
      { year: 2017, round: "التمهيدي", pdfPage: 114 },
      { year: 2017, round: "الدور الثاني", pdfPage: 114, variant: "خارج القطر" },
      { year: 2024, round: "الدور الثاني", pdfPage: 114, variant: "محاولات • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-116-1",
    question: "كيف تفسر نقصان توهج مصباح كهربائي مربوط على التوالي مع محث صرف في دائرة تيار متناوب عند ازدياد تردد فولطية المصدر، بثبوت مقدار فولطية المصدر؟",
    chapter: 3,
    occurrences: [
      { year: 2020, round: "الدور الثالث", pdfPage: 116 },
    ],
  },
  {
    id: "khalid-physics-116-3",
    question: "ما مقدار القدرة المتوسطة في دائرة تيار متناوب تحتوي على محث صرف لدورة كاملة أو عدد صحيح من الدورات؟ وضح ذلك.",
    chapter: 3,
    occurrences: [
      { year: 2018, round: "الدور الثالث", pdfPage: 116 },
      { year: 2019, round: "الدور الثاني", pdfPage: 116, variant: "تطبيقي" },
      { year: 2024, round: "الدور الأول", pdfPage: 116 },
      { year: 2024, round: "الدور الأول", pdfPage: 116, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-116-6",
    question: "ما الذي تمثله كل من الأجزاء الموجبة والأجزاء السالبة في منحني القدرة الآنية في دائرة تيار متناوب تحتوي فقط على محث صرف؟",
    chapter: 3,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 116, variant: "الموصل" },
      { year: 2019, round: "الدور الثاني", pdfPage: 116 },
      { year: 2022, round: "الدور الثاني", pdfPage: 116 },
    ],
  },
  {
    id: "khalid-physics-117-2",
    question: "ما مميزات منحني القدرة في دائرة تيار متناوب تحتوي محث صرف فقط؟",
    chapter: 3,
    occurrences: [
      { year: 2020, round: "الدور الثاني", pdfPage: 117 },
    ],
  },
  {
    id: "khalid-physics-118-2",
    question: "اشرح نشاطًا توضح فيه تأثير تغير مقدار تردد فولطية المصدر في مقدار رادة السعة لمتسعة.",
    chapter: 3,
    occurrences: [
      { year: 2014, round: "الدور الأول", pdfPage: 118 },
      { year: 2015, round: "الدور الثالث", pdfPage: 118 },
      { year: 2018, round: "الدور الأول", pdfPage: 118, variant: "خارج القطر" },
      { year: 2018, round: "الدور الثاني", pdfPage: 118, variant: "تطبيقي" },
      { year: 2021, round: "الدور الثاني", pdfPage: 118 },
      { year: 2022, round: "الدور الأول", pdfPage: 118 },
    ],
  },
  {
    id: "khalid-physics-119-2",
    question: "اشرح نشاطًا توضح فيه تأثير تغير سعة المتسعة في مقدار رادة السعة مع رسم الدائرة الكهربائية. وماذا يستنتج من النشاط مع رسم العلاقة البيانية بين السعة ورادة السعة؟",
    chapter: 3,
    occurrences: [
      { year: 2019, round: "الدور الأول", pdfPage: 119 },
    ],
  },
  {
    id: "khalid-physics-119-6",
    question: "بين بواسطة رسم مخطط بياني كيف تتغير رادة السعة مع تردد الفولطية.",
    chapter: 3,
    occurrences: [
      { year: 2014, round: "الدور الثاني", pdfPage: 119 },
      { year: 2016, round: "التمهيدي", pdfPage: 119 },
      { year: 2023, round: "الدور الثالث", pdfPage: 119, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-120-3",
    question: "ربط مصباح كهربائي على التوالي مع متسعة ذات سعة صرف ومصدر للتيار المتناوب. عند أي من الترددات الزاوية العالية أم الواطئة يكون المصباح أكثر توهجًا؟ وعند أي منها يكون المصباح أقل توهجًا؟ (بثبوت مقدار فولطية المصدر). وضح ذلك.",
    chapter: 3,
    occurrences: [
      { year: 2024, round: "الدور الأول", pdfPage: 120, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-123-3",
    question: "ماذا يحصل عند ربط صفيحتي متسعة بين طرفي مصدر ذي فولطية متناوبة؟",
    chapter: 3,
    occurrences: [
      { year: 2014, round: "الدور الأول", pdfPage: 123 },
    ],
  },
  {
    id: "khalid-physics-124-1",
    question: "ما الفرق بين المقاومة والرادة السعوية من حيث تأثيرها في فرق الطور بين الفولطية والتيار في دائرة التيار المتناوب؟",
    chapter: 3,
    occurrences: [
      { year: 2019, round: "الدور الأول", pdfPage: 124, variant: "خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-125-3",
    question: "ما العلاقة بين القدرة الحقيقية والقدرة الظاهرية في دوائر التيار المتناوب التي تحتوي على مقاومة صرف ومتسعة صرف ومحث صرف؟",
    chapter: 3,
    occurrences: [
      { year: 2016, round: "التمهيدي", pdfPage: 125 },
    ],
  },
  {
    id: "khalid-physics-125-5",
    question: "ما مقدار عامل القدرة في دائرة تيار متناوب (مع ذكر السبب) إذا كان الحمل فيها يتألف من ملف ومتسعة والدائرة متوالية الربط وليست في حالة رنين؟",
    chapter: 3,
    occurrences: [
      { year: 2016, round: "الدور الأول", pdfPage: 125 },
      { year: 2018, round: "الدور الثاني", pdfPage: 125, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-125-6",
    question: "دائرة تيار متناوب متوالية الربط تحتوي على متسعة ومصباح متوهج. ما تأثير وضع مادة عازلة بين لوحي المتسعة على توهج المصباح وعامل القدرة؟",
    chapter: 3,
    occurrences: [
      { year: 2018, round: "الدور الثاني", pdfPage: 125, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-140-4",
    question: "كيف يمكن الحصول على حالة الرنين في دائرة الاهتزاز الكهرومغناطيسي؟",
    chapter: 3,
    occurrences: [
      { year: 2022, round: "التمهيدي", pdfPage: 140, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-140-5",
    question: "ماذا يحصل لسعة اهتزاز الطاقة في دائرة الاهتزاز الكهرومغناطيسي العملية التي تحتوي على متسعة وملف (غير مهمل المقاومة)؟ ولماذا؟",
    chapter: 3,
    occurrences: [
      { year: 2024, round: "الدور الأول", pdfPage: 140 },
    ],
  },
  {
    id: "khalid-physics-reviewed-161-1",
    question: "دائرة تيار متناوب متوازية الربط تحتوي مقاومة صرف ومتسعة ذات سعة صرف ومحث صرف. ربطت المجموعة بين قطبي مصدر للفولطية المتناوبة فرق الجهد بين طرفيه (240 V)، وكان تيار الدائرة الرئيس المنساب في الدائرة (5 A) والتيار المار في المحث (12 A) وللدائرة خصائص حثية وعامل القدرة (0.6). جد مقدار: ١) التيار المار في فرع المتسعة وفي فرع المقاومة. ٢) الممانعة الكلية في الدائرة. ٣) زاوية فرق الطور بين المتجه الطوري للتيار الرئيس ومتجه الطور للفولطية في الدائرة. ٤) القدرة الحقيقية (المستهلكة في الدائرة) والقدرة الظاهرية (المجهزة للدائرة).",
    chapter: 3,
    occurrences: [
      { year: 2019, round: "الدور الثاني", pdfPage: 161 },
    ],
  },
  {
    id: "khalid-physics-166-1",
    question: "عرّف الطيف الكهرومغناطيسي.",
    chapter: 4,
    occurrences: [
      { year: 2021, round: "الدور الثاني", pdfPage: 166 },
    ],
  },
  {
    id: "khalid-physics-166-4",
    question: "ما الحقائق التي توصل إليها العالم ماكسويل والتي تمكن من خلالها من ربط القوانين الخاصة بالمجالات الكهربائية والمجالات الكهرومغناطيسية؟",
    chapter: 4,
    occurrences: [
      { year: 2022, round: "الدور الثاني", pdfPage: 166, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-166-5",
    question: "ما المقصود بتيار الإزاحة؟ وبماذا يختلف عن تيار التوصيل؟",
    chapter: 4,
    occurrences: [
      { year: 2014, round: "التمهيدي", pdfPage: 166 },
      { year: 2024, round: "الدور الأول", pdfPage: 166, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-170-2",
    question: "وضح مع الرسم الأجزاء الرئيسية لجهاز إرسال الموجات الكهرومغناطيسية.",
    chapter: 4,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 170 },
    ],
  },
  {
    id: "khalid-physics-170-3",
    question: "ما الأجزاء الأساسية لجهاز الإرسال للموجات الكهرومغناطيسية؟",
    chapter: 4,
    occurrences: [
      { year: 2016, round: "الدور الثالث", pdfPage: 170 },
    ],
  },
  {
    id: "khalid-physics-170-6",
    question: "ماذا يتولد عند اعتراض موجة كهرومغناطيسية لهوائي المذياع؟",
    chapter: 4,
    occurrences: [
      { year: 2015, round: "التمهيدي", pdfPage: 170 },
    ],
  },
  {
    id: "khalid-physics-173-2",
    question: "ما المقصود بالتضمين؟ وما أنواعه؟",
    chapter: 4,
    occurrences: [
      { year: 2015, round: "التمهيدي", pdfPage: 173 },
      { year: 2016, round: "التمهيدي", pdfPage: 173 },
    ],
  },
  {
    id: "khalid-physics-174-3",
    question: "ما الفرق بين التضمين السعوي والتضمين الترددي؟",
    chapter: 4,
    occurrences: [
      { year: 2016, round: "الدور الأول", pdfPage: 174, variant: "النازحين" },
      { year: 2017, round: "الدور الثاني", pdfPage: 174, variant: "تطبيقي • خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-176-1",
    question: "ما السبب في أن يكون تسلم الموجات الراديوية في أثناء النهار مدى أقل مما عليه أثناء الليل؟",
    chapter: 4,
    occurrences: [
      { year: 2013, round: "الدور الثالث", pdfPage: 176 },
    ],
  },
  {
    id: "khalid-physics-176-2",
    question: "ما سبب أن يكون تسلم الموجات السماوية في أثناء النهار مدى أقل مما عليه أثناء الليل؟",
    chapter: 4,
    occurrences: [
      { year: 2023, round: "الدور الثالث", pdfPage: 176, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-176-5",
    question: "ما المقصود بالموجات الفضائية؟",
    chapter: 4,
    occurrences: [
      { year: 2024, round: "الدور الأول", pdfPage: 176, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-176-6",
    question: "ما المقصود بالموجات الفضائية؟ وما الفائدة العملية منها؟",
    chapter: 4,
    occurrences: [
      { year: 2016, round: "الدور الأول", pdfPage: 176 },
    ],
  },
  {
    id: "khalid-physics-179-4",
    question: "ما المقصود بالموجات المتشاكهة في الضوء؟",
    chapter: 5,
    occurrences: [
      { year: 2013, round: "التمهيدي", pdfPage: 179 },
      { year: 2014, round: "الدور الثاني", pdfPage: 179, variant: "النازحين" },
      { year: 2015, round: "الدور الأول", pdfPage: 179, variant: "خارج القطر" },
      { year: 2019, round: "الدور الأول", pdfPage: 179, variant: "خارج القطر" },
      { year: 2020, round: "الدور الثالث", pdfPage: 179 },
    ],
  },
  {
    id: "khalid-physics-179-5",
    question: "ما المقصود بالمسار البصري؟",
    chapter: 5,
    occurrences: [
      { year: 2023, round: "الدور الثالث", pdfPage: 179, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-184-1",
    question: "كيف يتغير مقدار فاصلة الهدب في تجربة يونك بتغير كل من بعد الشقين عن الشاشة، والبعد بين الشقين، والطول الموجي للضوء الأحادي المستعمل؟",
    chapter: 5,
    occurrences: [
      { year: 2018, round: "الدور الثاني", pdfPage: 184 },
    ],
  },
  {
    id: "khalid-physics-184-6",
    question: "ما العلاقة بين فاصلة الهدب في تجربة شقي يونك وبعد الشقين عن الشاشة؟",
    chapter: 5,
    occurrences: [
      { year: 2021, round: "الدور الأول", pdfPage: 184 },
    ],
  },
  {
    id: "khalid-physics-186-1",
    question: "وضح كيف يمكن للضوء الصادر عن المصادر غير المتشاكهة أن يتداخل. وهل يوجد فارق بين المصادر المتشاكهة وغير المتشاكهة؟ وضح ذلك.",
    chapter: 5,
    occurrences: [
      { year: 2017, round: "الدور الثالث", pdfPage: 186, variant: "الموصل • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-186-2",
    question: "هل يمكن؟ وضح ذلك: الحصول على التداخل البناء والإتلافي إذا كان المصدران الضوئيان غير متشاكهين.",
    chapter: 5,
    occurrences: [
      { year: 2018, round: "الدور الأول", pdfPage: 186, variant: "خارج القطر • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-186-3",
    question: "هل يمكن للضوء الصادر عن مصادر غير متشاكهة أن يتداخل؟ ولماذا؟",
    chapter: 5,
    occurrences: [
      { year: 2013, round: "الدور الأول", pdfPage: 186 },
      { year: 2016, round: "الدور الثالث", pdfPage: 186, variant: "خارج القطر" },
      { year: 2017, round: "التمهيدي", pdfPage: 186 },
      { year: 2017, round: "الدور الأول", pdfPage: 186, variant: "خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-190-6",
    question: "ما سبب حصول انقلاب في طور الموجة المنعكسة عن السطح الأمامي للغشاء الرقيق؟",
    chapter: 5,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 190, variant: "الموصل" },
      { year: 2018, round: "الدور الأول", pdfPage: 190 },
      { year: 2024, round: "التمهيدي", pdfPage: 190 },
    ],
  },
  {
    id: "khalid-physics-190-9",
    question: "كم يجب أن يكون السمك البصري للغشاء الرقيق لكي نحصل على التداخل البناء للضوء أحادي اللون الساقط على الغشاء؟",
    chapter: 5,
    occurrences: [
      { year: 2016, round: "الدور الثالث", pdfPage: 190 },
    ],
  },
  {
    id: "khalid-physics-191-1",
    question: "كم يجب أن يكون السمك البصري للغشاء الرقيق لكي نحصل على التداخل الإتلافي؟",
    chapter: 5,
    occurrences: [
      { year: 2019, round: "الدور الأول", pdfPage: 191, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-192-4",
    question: "اشرح نشاطًا توضح فيه ظاهرة حيود الضوء.",
    chapter: 5,
    occurrences: [
      { year: 2013, round: "التمهيدي", pdfPage: 192 },
      { year: 2015, round: "الدور الثاني", pdfPage: 192 },
      { year: 2017, round: "الدور الثالث", pdfPage: 192, variant: "تطبيقي" },
      { year: 2024, round: "التمهيدي", pdfPage: 192 },
    ],
  },
  {
    id: "khalid-physics-192-6",
    question: "ما التغير الذي يحصل في عرض المنطقة المركزية المضيئة لنمط الحيود من شق واحد عندما نجعل عرض الشق يضيق أكثر؟",
    chapter: 5,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 192, variant: "الموصل • تطبيقي" },
      { year: 2019, round: "التمهيدي", pdfPage: 192 },
    ],
  },
  {
    id: "khalid-physics-197-2",
    question: "اشرح نشاطًا يوضح المادة المستقطبة وشدة الضوء المستقطب النافذ من خلالها.",
    chapter: 5,
    occurrences: [
      { year: 2024, round: "الدور الثاني", pdfPage: 197 },
    ],
  },
  {
    id: "khalid-physics-197-3",
    question: "ما المقصود بالضوء المستقطب؟",
    chapter: 5,
    occurrences: [
      { year: 2013, round: "الدور الثاني", pdfPage: 197 },
      { year: 2013, round: "الدور الثالث", pdfPage: 197 },
    ],
  },
  {
    id: "khalid-physics-198-1",
    question: "قارن بين الضوء المستقطب والضوء غير المستقطب.",
    chapter: 5,
    occurrences: [
      { year: 2020, round: "التمهيدي", pdfPage: 198, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-198-2",
    question: "علل: ضوء الشمس والمصابيح الاعتيادية غير مستقطب؟",
    chapter: 5,
    occurrences: [
      { year: 2015, round: "التمهيدي", pdfPage: 198 },
    ],
  },
  {
    id: "khalid-physics-198-5",
    question: "كيف يمكن الحصول على حزمة ضوئية مستقطبة كليًا (استوائيًا أو كليًا) من حزمة ضوئية غير مستقطبة؟",
    chapter: 5,
    occurrences: [
      { year: 2018, round: "التمهيدي", pdfPage: 198 },
    ],
  },
  {
    id: "khalid-physics-198-7",
    question: "ما المقصود بالمواد النشطة بصريا؟",
    chapter: 5,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 198, variant: "الموصل • تطبيقي" },
      { year: 2018, round: "التمهيدي", pdfPage: 198, variant: "تطبيقي" },
      { year: 2020, round: "التمهيدي", pdfPage: 198 },
    ],
  },
  {
    id: "khalid-physics-200-3",
    question: "ما المقصود بالاستطارة؟",
    chapter: 5,
    occurrences: [
      { year: 2015, round: "الدور الأول", pdfPage: 200, variant: "النازحين" },
      { year: 2015, round: "الدور الأول", pdfPage: 200, variant: "خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-201-4",
    question: "علل: تبدو السماء باللون الأزرق الباهت عندما تكون الشمس فوق الأفق.",
    chapter: 5,
    occurrences: [
      { year: 2021, round: "الدور الثاني", pdfPage: 201, variant: "تطبيقي" },
      { year: 2022, round: "الدور الأول", pdfPage: 201, variant: "تطبيقي" },
      { year: 2024, round: "الدور الأول", pdfPage: 201, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-201-5",
    question: "أي الأطوال الموجية للضوء الأبيض (ضوء الشمس) يستطار بنسبة أكبر وأي منها يستطار بنسبة أقل؟ ولماذا؟",
    chapter: 5,
    occurrences: [
      { year: 2023, round: "الدور الثاني", pdfPage: 201, variant: "أحيائي • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-202-2",
    question: "ماذا يقصد بالجسم الأسود وكيف يمكننا تمثيله عمليًا؟",
    chapter: 6,
    occurrences: [
      { year: 2014, round: "الدور الأول", pdfPage: 202, variant: "الأنبار" },
      { year: 2023, round: "الدور الثالث", pdfPage: 202, variant: "تكميلي" },
    ],
  },
  {
    id: "khalid-physics-202-5",
    question: "ما الكميات الفيزيائية التي تقاس بالوحدات الآتية؟ W/m².",
    chapter: 6,
    occurrences: [
      { year: 2016, round: "الدور الثالث", pdfPage: 202 },
      { year: 2023, round: "الدور الثالث", pdfPage: 202, variant: "تطبيقي" },
      { year: 2024, round: "الدور الأول", pdfPage: 202, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-202-7",
    question: "ماذا يحصل لذروة التوزيع الموجي للإشعاع المنبعث من الجسم الأسود عند ارتفاع درجة الحرارة المطلقة ذاكرًا العلاقة الرياضية لذلك؟",
    chapter: 6,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 202 },
    ],
  },
  {
    id: "khalid-physics-208-5",
    question: "ما المقصود بطول موجة العتبة؟",
    chapter: 6,
    occurrences: [
      { year: 2024, round: "الدور الأول", pdfPage: 208 },
    ],
  },
  {
    id: "khalid-physics-208-8",
    question: "ما أهم تطبيقات الظاهرة الكهروضوئية؟",
    chapter: 6,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 208, variant: "خارج القطر" },
      { year: 2023, round: "الدور الثالث", pdfPage: 208, variant: "تكميلي" },
    ],
  },
  {
    id: "khalid-physics-209-4",
    question: "ما الفائدة العملية من استعمال الخلية الكهروضوئية؟",
    chapter: 6,
    occurrences: [
      { year: 2020, round: "الدور الثاني", pdfPage: 209 },
    ],
  },
  {
    id: "khalid-physics-211-1",
    question: "هل يمكن؟ وضح ذلك: أن يستمر الانبعاث الكهروضوئي عند نقصان الطول الموجي للضوء الساقط مع ثبوت شدته على سطح فلزي معين.",
    chapter: 6,
    occurrences: [
      { year: 2018, round: "الدور الأول", pdfPage: 211, variant: "تطبيقي" },
      { year: 2024, round: "الدور الأول", pdfPage: 211, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-211-2",
    question: "في تجربة الانبعاث الكهروضوئي لسطح باعث معين، وضح كيف يتأثر جهد الإيقاف بنقصان الطول الموجي للضوء الساقط بشدة معينة؟",
    chapter: 6,
    occurrences: [
      { year: 2018, round: "الدور الثاني", pdfPage: 211, variant: "خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-223-2",
    question: "ما النظرة الحديثة لطبيعة الضوء؟",
    chapter: 6,
    occurrences: [
      { year: 2015, round: "الدور الثاني", pdfPage: 223 },
      { year: 2017, round: "الدور الثاني", pdfPage: 223, variant: "خارج القطر • تطبيقي" },
      { year: 2017, round: "الدور الثالث", pdfPage: 223 },
      { year: 2020, round: "التمهيدي", pdfPage: 223 },
      { year: 2020, round: "الدور الثاني", pdfPage: 223 },
      { year: 2022, round: "الدور الثاني", pdfPage: 223 },
      { year: 2023, round: "الدور الثالث", pdfPage: 223, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-223-3",
    question: "هل إن للجسيمات سلوكًا ثنائيًا؟ بين ذلك.",
    chapter: 6,
    occurrences: [
      { year: 2023, round: "الدور الثاني", pdfPage: 223, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-226-1",
    question: "ما تفسير (أو علل) عدم ملاحظة الطبيعة الموجية للأجسام الاعتيادية المتحركة في حياتنا اليومية في العالم البصري مثل سيارة متحركة؟",
    chapter: 6,
    occurrences: [
      { year: 2019, round: "الدور الأول", pdfPage: 226, variant: "خارج القطر" },
      { year: 2021, round: "الدور الأول", pdfPage: 226, variant: "تطبيقي" },
      { year: 2022, round: "الدور الثاني", pdfPage: 226, variant: "تطبيقي" },
      { year: 2023, round: "الدور الأول", pdfPage: 226, variant: "أحيائي" },
      { year: 2023, round: "الدور الثاني", pdfPage: 226, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-229-1",
    question: "ما المقصود بالميكانيك الكمي؟",
    chapter: 6,
    occurrences: [
      { year: 2016, round: "الدور الثالث", pdfPage: 229 },
      { year: 2017, round: "الدور الثاني", pdfPage: 229, variant: "أحيائي • خارج القطر" },
      { year: 2019, round: "الدور الأول", pdfPage: 229, variant: "خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-229-2",
    question: "ما الكمية التي يهتم بدراستها الميكانيك الكمي؟ وماذا يقصد بها؟",
    chapter: 6,
    occurrences: [
      { year: 2015, round: "الدور الثاني", pdfPage: 229 },
      { year: 2017, round: "الدور الأول", pdfPage: 229, variant: "خارج القطر • تطبيقي" },
      { year: 2020, round: "الدور الثاني", pdfPage: 229, variant: "تطبيقي" },
      { year: 2024, round: "الدور الأول", pdfPage: 229 },
    ],
  },
  {
    id: "khalid-physics-229-5",
    question: "ما المقصود بمبدأ اللادقة لهايزنبرك؟",
    chapter: 6,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 229, variant: "الموصل • تطبيقي" },
      { year: 2018, round: "التمهيدي", pdfPage: 229 },
    ],
  },
  {
    id: "khalid-physics-230-5",
    question: "علل: عدم ملاحظتنا لمبدأ اللادقة في حياتنا ومشاهدتنا اليومية الاعتيادية في العالم البصري.",
    chapter: 6,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 230, variant: "الموصل • أحيائي" },
    ],
  },
  {
    id: "khalid-physics-235-3",
    question: "ما الذي أضافته النظرية النسبية للمفاهيم الكلاسيكية؟",
    chapter: 6,
    occurrences: [
      { year: 2018, round: "التمهيدي", pdfPage: 235, variant: "أحيائي" },
      { year: 2018, round: "الدور الأول", pdfPage: 235, variant: "خارج القطر • أحيائي" },
      { year: 2023, round: "الدور الثاني", pdfPage: 235, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-235-4",
    question: "كيف يتم رصد حدث ما في الفضاء بدقة وفقًا للنظرية النسبية؟",
    chapter: 6,
    occurrences: [
      { year: 2021, round: "الدور الثاني", pdfPage: 235, variant: "تطبيقي" },
      { year: 2023, round: "الدور الأول", pdfPage: 235, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-238-7",
    question: "علل: تقل قابلية التوصيل الكهربائي في المواد الموصلة (المعادن) بارتفاع درجة حرارتها.",
    chapter: 7,
    occurrences: [
      { year: 2019, round: "الدور الثالث", pdfPage: 238 },
    ],
  },
  {
    id: "khalid-physics-238-8",
    question: "ما سبب كون المعادن تمتلك قابلية توصيل كهربائي عالية؟",
    chapter: 7,
    occurrences: [
      { year: 2013, round: "الدور الثالث", pdfPage: 238 },
    ],
  },
  {
    id: "khalid-physics-238-9",
    question: "ماذا يحصل عند تسليط مجال كهربائي كبير المقدار على المادة العازلة أو عند تعرضها لتأثير حراري كبير؟ ولماذا؟",
    chapter: 7,
    occurrences: [
      { year: 2014, round: "الدور الثالث", pdfPage: 238 },
    ],
  },
  {
    id: "khalid-physics-239-3",
    question: "هل تمتلك المعادن قابلية توصيل كهربائي عالية؟ وضح ذلك.",
    chapter: 7,
    occurrences: [
      { year: 2015, round: "الدور الثالث", pdfPage: 239 },
    ],
  },
  {
    id: "khalid-physics-239-5",
    question: "ما الفرق بين حزمة التكافؤ وحزمة التوصيل في المواد الصلبة؟",
    chapter: 7,
    occurrences: [
      { year: 2023, round: "الدور الأول", pdfPage: 239, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-239-6",
    question: "هل يمكن جعل شبه الموصل النقي (السليكون مثلًا) يمتلك قابلية توصيل كهربائي بواسطة التأثير الحراري؟",
    chapter: 7,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 239 },
    ],
  },
  {
    id: "khalid-physics-240-8",
    question: "ما تأثير ارتفاع درجة حرارة شبه الموصل النقي في مقدار ثغرة الطاقة المحظورة؟",
    chapter: 7,
    occurrences: [
      { year: 2019, round: "التمهيدي", pdfPage: 240, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-241-1",
    question: "ما تأثير ارتفاع درجة الحرارة في قابلية التوصيل الكهربائي للمواد شبه الموصلة النقية؟",
    chapter: 7,
    occurrences: [
      { year: 2018, round: "الدور الأول", pdfPage: 241, variant: "تطبيقي" },
      { year: 2022, round: "التمهيدي", pdfPage: 241 },
    ],
  },
  {
    id: "khalid-physics-243-3",
    question: "ما المقصود بالمستوى المانح؟ وكيف يتولد؟",
    chapter: 7,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 243 },
    ],
  },
  {
    id: "khalid-physics-243-9",
    question: "لماذا تسمى بلورة شبه الموصل بعد تطعيمها بشوائب خماسية التكافؤ بشبه الموصل نوع (n) وأحيانًا بالبلورة السالبة؟",
    chapter: 7,
    occurrences: [
      { year: 2015, round: "الدور الأول", pdfPage: 243, variant: "خارج القطر" },
      { year: 2017, round: "الدور الأول", pdfPage: 243, variant: "خارج القطر • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-245-1",
    question: "ما الفرق بين شبه الموصل نوع n وشبه الموصل نوع p من حيث نوع الشائبة المطعمة فيه وحاملات الشحنة الأغلبية وحاملات الشحنة الأقلية؟",
    chapter: 7,
    occurrences: [
      { year: 2016, round: "الدور الثالث", pdfPage: 245, variant: "خارج القطر" },
      { year: 2019, round: "التمهيدي", pdfPage: 245, variant: "تطبيقي" },
      { year: 2022, round: "الدور الثاني", pdfPage: 245 },
    ],
  },
  {
    id: "khalid-physics-245-4",
    question: "ما الفرق بين شبه الموصل نوع n وشبه الموصل نوع p من حيث نوع الشائبة المطعمة فيه أولًا، ثم من حيث المستوى الذي تولده كل شائبة وموقعه ثانيًا؟",
    chapter: 7,
    occurrences: [
      { year: 2023, round: "الدور الثاني", pdfPage: 245, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-246-7",
    question: "لماذا يستعمل الثنائي البلوري في الأجهزة الإلكترونية؟",
    chapter: 7,
    occurrences: [
      { year: 2023, round: "الدور الثاني", pdfPage: 246, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-247-8",
    question: "عرّف منطقة الاستنزاف في الثنائي البلوري.",
    chapter: 7,
    occurrences: [
      { year: 2023, round: "الدور الأول", pdfPage: 247, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-252-1",
    question: "علل: ممانعة ملتقى الجامع والقاعدة في الترانزستور تكون عالية بينما ممانعة ملتقى الباعث والقاعدة تكون واطئة.",
    chapter: 7,
    occurrences: [
      { year: 2013, round: "الدور الأول", pdfPage: 252, variant: "خارج القطر" },
      { year: 2015, round: "الدور الثالث", pdfPage: 252 },
      { year: 2016, round: "الدور الثاني", pdfPage: 252, variant: "خارج القطر" },
      { year: 2017, round: "الدور الأول", pdfPage: 252 },
    ],
  },
  {
    id: "khalid-physics-261-2",
    question: "ما الفرق بين سلسلة بالمر وسلسلة باشن في طيف ذرة الهيدروجين؟",
    chapter: 8,
    occurrences: [
      { year: 2019, round: "الدور الثالث", pdfPage: 261, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-261-3",
    question: "ما الفرق بين سلسلة لايمان وسلسلة بالمر في طيف ذرة الهيدروجين؟",
    chapter: 8,
    occurrences: [
      { year: 2021, round: "الدور الأول", pdfPage: 261, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-262-2",
    question: "وضح بنشاط أنواع الأطياف.",
    chapter: 8,
    occurrences: [
      { year: 2014, round: "الدور الثالث", pdfPage: 262 },
      { year: 2017, round: "التمهيدي", pdfPage: 262, variant: "تطبيقي" },
      { year: 2017, round: "الدور الثالث", pdfPage: 262, variant: "الموصل" },
      { year: 2018, round: "الدور الأول", pdfPage: 262, variant: "تطبيقي" },
      { year: 2021, round: "التمهيدي", pdfPage: 262 },
    ],
  },
  {
    id: "khalid-physics-262-5",
    question: "ما الفائدة العلمية من دراسة الطيف الخطي البراق؟",
    chapter: 8,
    occurrences: [
      { year: 2016, round: "الدور الثاني", pdfPage: 262 },
      { year: 2024, round: "الدور الأول", pdfPage: 262, variant: "محاولات" },
    ],
  },
  {
    id: "khalid-physics-263-1",
    question: "كيف يمكن الكشف عن وجود عنصر مجهول في مادة ما أو معرفة مكونات سبيكة بالطرائق الطيفية؟",
    chapter: 8,
    occurrences: [
      { year: 2015, round: "الدور الأول", pdfPage: 263, variant: "خارج القطر" },
      { year: 2018, round: "التمهيدي", pdfPage: 263 },
      { year: 2019, round: "الدور الثالث", pdfPage: 263 },
      { year: 2022, round: "الدور الأول", pdfPage: 263 },
    ],
  },
  {
    id: "khalid-physics-263-2",
    question: "وضح كيف يمكن معرفة مكونات سبيكة بالطرائق الطيفية؟",
    chapter: 8,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 263, variant: "الموصل" },
    ],
  },
  {
    id: "khalid-physics-263-3",
    question: "قارن بين الطيف المستمر والطيف الخطي من حيث كيفية الحصول على كل منهما.",
    chapter: 8,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 263 },
      { year: 2023, round: "الدور الثاني", pdfPage: 263, variant: "أحيائي • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-263-4",
    question: "قارن بين الطيف المستمر وطيف الانبعاث الخطي.",
    chapter: 8,
    occurrences: [
      { year: 2021, round: "الدور الثاني", pdfPage: 263 },
    ],
  },
  {
    id: "khalid-physics-263-5",
    question: "ما المقصود بالطيف الحزمي البراق؟",
    chapter: 8,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 263, variant: "الموصل" },
    ],
  },
  {
    id: "khalid-physics-264-4",
    question: "ما المقصود بطيف الامتصاص؟ وكيف نحصل عليه؟",
    chapter: 8,
    occurrences: [
      { year: 2016, round: "الدور الثاني", pdfPage: 264, variant: "النازحين" },
      { year: 2017, round: "الدور الثاني", pdfPage: 264 },
      { year: 2018, round: "الدور الأول", pdfPage: 264, variant: "خارج القطر" },
      { year: 2021, round: "الدور الأول", pdfPage: 264 },
    ],
  },
  {
    id: "khalid-physics-266-1",
    question: "علل: يصنع الهدف الفلزي في أنبوبة الأشعة السينية من التنكستن؟",
    chapter: 8,
    occurrences: [
      { year: 2015, round: "التمهيدي", pdfPage: 266 },
    ],
  },
  {
    id: "khalid-physics-266-4",
    question: "علل: في إنتاج الأشعة السينية يصنع الهدف من مادة درجة انصهارها عالية جدًا وعدد ذري كبير؟",
    chapter: 8,
    occurrences: [
      { year: 2016, round: "الدور الأول", pdfPage: 266, variant: "خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-reviewed-267-1",
    question: "علام يعتمد مقدار أعظم تردد لفوتون الأشعة السينية؟",
    chapter: 8,
    occurrences: [
      { year: 2022, round: "الدور الأول", pdfPage: 267 },
    ],
  },
  {
    id: "khalid-physics-reviewed-267-2",
    question: "علام يتوقف أعظم تردد فوتون الأشعة السينية؟ وضح ذلك رياضيًا.",
    chapter: 8,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 267, variant: "تطبيقي" },
      { year: 2023, round: "الدور الثالث", pdfPage: 267, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-268-4",
    question: "كيف تستثمر الأشعة السينية للتعرف على أساليب الرسامين والتمييز بين اللوحات الحقيقية والمزيفة؟",
    chapter: 8,
    occurrences: [
      { year: 2014, round: "الدور الأول", pdfPage: 268, variant: "الأنبار" },
      { year: 2015, round: "الدور الأول", pdfPage: 268 },
      { year: 2016, round: "الدور الثالث", pdfPage: 268, variant: "خارج القطر" },
      { year: 2021, round: "التمهيدي", pdfPage: 268 },
    ],
  },
  {
    id: "khalid-physics-268-5",
    question: "وضح كيف تستثمر الأشعة السينية في التعرف على أساليب الرسامين والتمييز بين اللوحات الحقيقية والمزيفة؟",
    chapter: 8,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 268, variant: "خارج القطر • تطبيقي" },
      { year: 2018, round: "الدور الثاني", pdfPage: 268, variant: "أحيائي • خارج القطر" },
      { year: 2022, round: "الدور الأول", pdfPage: 268, variant: "تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-274-1",
    question: "علل: تأثير كومبتن هو إحدى الأدلة التي تؤكد السلوك الدقائقي للأشعة الكهرومغناطيسية.",
    chapter: 8,
    occurrences: [
      { year: 2014, round: "الدور الثاني", pdfPage: 274 },
      { year: 2016, round: "الدور الثاني", pdfPage: 274, variant: "النازحين" },
      { year: 2017, round: "الدور الثاني", pdfPage: 274 },
      { year: 2019, round: "الدور الثاني", pdfPage: 274 },
    ],
  },
  {
    id: "khalid-physics-274-2",
    question: "لماذا يعد تأثير كومبتن إحدى الأدلة التي تؤكد السلوك الدقائقي للأشعة الكهرومغناطيسية؟",
    chapter: 8,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 274, variant: "الموصل • تطبيقي" },
      { year: 2021, round: "التمهيدي", pdfPage: 274, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-279-1",
    question: "ما المكونات الرئيسية التي يشترط وجودها في أجهزة الليزر؟",
    chapter: 8,
    occurrences: [
      { year: 2013, round: "الدور الثاني", pdfPage: 279 },
    ],
  },
  {
    id: "khalid-physics-280-1",
    question: "ما المقصود بالوسط الفعال؟",
    chapter: 8,
    occurrences: [
      { year: 2017, round: "الدور الثالث", pdfPage: 280, variant: "الموصل • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-280-3",
    question: "ما المقصود بتقنية الضخ؟",
    chapter: 8,
    occurrences: [
      { year: 2018, round: "الدور الأول", pdfPage: 280, variant: "خارج القطر • تطبيقي" },
    ],
  },
  {
    id: "khalid-physics-289-5",
    question: "كيف تستطيع النوى الخفيفة والنوى الثقيلة أن تصبح أكثر استقرارًا؟",
    chapter: 9,
    occurrences: [
      { year: 2014, round: "التمهيدي", pdfPage: 289 },
    ],
  },
  {
    id: "khalid-physics-289-6",
    question: "كيف تستطيع النوى الثقيلة أن تصبح أكثر استقرارًا؟",
    chapter: 9,
    occurrences: [
      { year: 2017, round: "الدور الأول", pdfPage: 289 },
    ],
  },
  {
    id: "khalid-physics-292-1",
    question: "ما المقصود بالانحلال الإشعاعي؟",
    chapter: 9,
    occurrences: [
      { year: 2013, round: "الدور الثاني", pdfPage: 292 },
    ],
  },
  {
    id: "khalid-physics-292-3",
    question: "متى تعاني النواة غير المستقرة انحلال ألفا التلقائي؟",
    chapter: 9,
    occurrences: [
      { year: 2015, round: "الدور الثالث", pdfPage: 292 },
    ],
  },
  {
    id: "khalid-physics-292-4",
    question: "متى تعاني النواة غير المستقرة انحلال ألفا التلقائي؟ وما الذي يفعله انحلال ألفا في قيم العدد الكتلي والعدد الذري للنواة الأم؟",
    chapter: 9,
    occurrences: [
      { year: 2017, round: "الدور الثاني", pdfPage: 292, variant: "الموصل • تطبيقي" },
      { year: 2024, round: "الدور الأول", pdfPage: 292 },
    ],
  },
  {
    id: "khalid-physics-292-6",
    question: "ما الشرط اللازم لنواة تنحل تلقائيًا بواسطة انحلال ألفا؟",
    chapter: 9,
    occurrences: [
      { year: 2013, round: "الدور الأول", pdfPage: 292, variant: "خارج القطر" },
    ],
  },
  {
    id: "khalid-physics-296-2",
    question: "ما المقصود بالنيوترينو؟",
    chapter: 9,
    occurrences: [
      { year: 2019, round: "الدور الثاني", pdfPage: 296, variant: "أحيائي" },
    ],
  },
  {
    id: "khalid-physics-296-6",
    question: "ما الجسيم الذي يرافق البوزترون في انحلال بيتا الموجبة التلقائي؟",
    chapter: 9,
    occurrences: [
      { year: 2019, round: "الدور الأول", pdfPage: 296, variant: "أحيائي" },
    ],
  },
];
