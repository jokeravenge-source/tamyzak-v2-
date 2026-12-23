-- Reviewed candidates copied from the existing committed teacher/subject bank seeds.
-- Each live question, choices and answer key must match exactly at migration time.
-- Skip a missing/changed row; never generate substitutes or offer a pack with fewer than 15.
-- No production quiz round or Telegram post is created here.
do $daily_seed$
declare p jsonb; item jsonb; bank_id text; hits int; snap jsonb; source_ref text; q jsonb;
begin
  for p in select value from jsonb_array_elements($reviewed$[
  {
    "key": "biology_ar_ch2",
    "label": "الأحياء · الفصل الثاني (العربي)",
    "title": "تحدي DHS | أحياء – الفصل الثاني، العربي",
    "subject": "biology",
    "chapter": 2,
    "language": "ar",
    "source": "mcq_banks",
    "questions": [
      {
        "stem": "النسيج المرستيمي يتميز بأن خلاياه:",
        "options": [
          "غير متمايزة وقادرة على الانقسام",
          "ميتة ومتغلظة الجدر",
          "متخصصة بنقل الماء",
          "متخصصة بالتهوية"
        ],
        "correct": 0,
        "ordinal": 1
      },
      {
        "stem": "النسيج المرستيمي الجانبي مسؤول عن:",
        "options": [
          "استطالة قمم الجذور",
          "تثخن بعض الجذور والسيقان",
          "نقل الماء",
          "خزن الغذاء"
        ],
        "correct": 1,
        "ordinal": 4
      },
      {
        "stem": "يوجد نسيج البشرة في:",
        "options": [
          "الطبقة الخارجية لأجزاء النبات",
          "داخل الجذر فقط",
          "مركز الساق",
          "الأوعية الخشبية"
        ],
        "correct": 0,
        "ordinal": 7
      },
      {
        "stem": "توجد الخلايا الحارسة في:",
        "options": [
          "الخشب",
          "اللحاء",
          "البشرة",
          "الكولنكيمي"
        ],
        "correct": 2,
        "ordinal": 9
      },
      {
        "stem": "من صفات النسيج الكولنكيمي أن جدران خلاياه:",
        "options": [
          "متغلظة بالخشبين واللكنين",
          "متغلظة بشكل غير منتظم",
          "رقيقة جدًا وميتة",
          "تحتوي على صفيحة منخلية"
        ],
        "correct": 1,
        "ordinal": 10
      },
      {
        "stem": "يتميز النسيج البرنكيمي بوظيفة التهوية بسبب:",
        "options": [
          "تغلظ جدرانه",
          "وجود مسافات بينية بين خلاياه",
          "كون خلاياه ميتة",
          "احتوائه على الخشبين"
        ],
        "correct": 1,
        "ordinal": 11
      },
      {
        "stem": "الألياف النباتية تكون:",
        "options": [
          "قصيرة وكروية",
          "رقيقة الجدر",
          "طويلة ومدببة النهايات",
          "مخروطية الشكل"
        ],
        "correct": 2,
        "ordinal": 13
      },
      {
        "stem": "توجد الخلايا الصخرية في:",
        "options": [
          "الجذور",
          "الأوراق",
          "بعض الثمار مثل الكمثرى",
          "البراعم"
        ],
        "correct": 2,
        "ordinal": 14
      },
      {
        "stem": "وظيفة النسيج الكولنكيمي:",
        "options": [
          "الخزن",
          "الدعم والتقوية",
          "نقل الماء",
          "الإفراز"
        ],
        "correct": 1,
        "ordinal": 15
      },
      {
        "stem": "يتكون النسيج الوعائي من:",
        "options": [
          "البشرة واللحاء",
          "الخشب واللحاء",
          "القشرة واللب",
          "البشرة والخشب"
        ],
        "correct": 1,
        "ordinal": 16
      },
      {
        "stem": "أي مما يأتي من مكونات الخشب؟",
        "options": [
          "الأنابيب المنخلية",
          "الخلايا المرافقة",
          "القصيبات",
          "ألياف اللحاء"
        ],
        "correct": 2,
        "ordinal": 17
      },
      {
        "stem": "وظيفة الخشب الأساسية:",
        "options": [
          "نقل الماء والمعادن المذابة فيه",
          "نقل الكربوهيدرات",
          "إنتاج خلايا جديدة",
          "التهوية"
        ],
        "correct": 0,
        "ordinal": 18
      },
      {
        "stem": "أي مما يأتي من مكونات اللحاء؟",
        "options": [
          "القصيبات",
          "أوعية الخشب",
          "ألياف الخشب",
          "الخلايا المرافقة"
        ],
        "correct": 3,
        "ordinal": 19
      },
      {
        "stem": "النسيج المسؤول عن نقل المواد الغذائية المصنعة في الورقة إلى أجزاء النبات هو:",
        "options": [
          "الخشب",
          "اللحاء",
          "البشرة",
          "الكولنكيمي"
        ],
        "correct": 1,
        "ordinal": 20
      },
      {
        "stem": "تستند خلايا النسيج الطلائي إلى:",
        "options": [
          "غشاء قاعدي",
          "عظم",
          "غضروف",
          "عضلات"
        ],
        "correct": 0,
        "ordinal": 22
      },
      {
        "stem": "يوجد النسيج الطلائي الحرشفي البسيط في:",
        "options": [
          "بشرة الجلد",
          "حويصلات الرئة",
          "حوض الكلية",
          "قنوات الغدد العرقية"
        ],
        "correct": 1,
        "ordinal": 23
      },
      {
        "stem": "نواة خلايا النسيج الطلائي المكعبي البسيط:",
        "options": [
          "بيضوية قريبة من القاعدة",
          "كروية مركزية الموقع",
          "مسطحة",
          "غير موجودة"
        ],
        "correct": 1,
        "ordinal": 25
      },
      {
        "stem": "يوجد النسيج الطلائي العمودي البسيط في:",
        "options": [
          "بطانة الأمعاء",
          "حويصلات الرئة",
          "الأوعية الدموية",
          "حوض الكلية"
        ],
        "correct": 0,
        "ordinal": 26
      },
      {
        "stem": "يوجد النسيج الطلائي الحرشفي المطبق في:",
        "options": [
          "بشرة الجلد",
          "حويصلات الرئة",
          "بطانة الأمعاء",
          "الغدد اللعابية"
        ],
        "correct": 0,
        "ordinal": 27
      },
      {
        "stem": "يوجد النسيج الطلائي المتحول في:",
        "options": [
          "بشرة الجلد",
          "بطانة المثانة البولية",
          "تجويف الفم",
          "حويصلات الرئة"
        ],
        "correct": 1,
        "ordinal": 28
      },
      {
        "stem": "وظيفة النسيج الطلائي المتحول:",
        "options": [
          "السماح للأعضاء بالتمدد والانكماش دون تلف",
          "الامتصاص",
          "النقل",
          "الإسناد"
        ],
        "correct": 0,
        "ordinal": 29
      },
      {
        "stem": "وظيفة النسيج الطلائي الحرشفي المطبق:",
        "options": [
          "الانتشار",
          "الإسناد",
          "الحماية",
          "الإفراز"
        ],
        "correct": 2,
        "ordinal": 31
      },
      {
        "stem": "يتألف النسيج الطلائي البسيط من:",
        "options": [
          "عدة صفوف من الخلايا",
          "صف واحد من الخلايا",
          "خلايا ميتة",
          "ألياف بيضاء"
        ],
        "correct": 1,
        "ordinal": 32
      },
      {
        "stem": "يتكون النسيج الضام من:",
        "options": [
          "خلايا فقط",
          "ألياف فقط",
          "خلايا وألياف ومادة بين خلوية",
          "مادة بين خلوية فقط"
        ],
        "correct": 2,
        "ordinal": 33
      },
      {
        "stem": "تسود الخلايا الدهنية في النسيج الضام:",
        "options": [
          "الرخو",
          "الشحمي",
          "الشبكي",
          "المخاطاني"
        ],
        "correct": 1,
        "ordinal": 35
      },
      {
        "stem": "يوجد النسيج الضام المخاطاني في:",
        "options": [
          "الأوتار",
          "الأربطة",
          "الحبل السري",
          "نقي العظم"
        ],
        "correct": 2,
        "ordinal": 39
      },
      {
        "stem": "الألياف البيضاء (المغراوية):",
        "options": [
          "متفرعة ومنفردة",
          "مرنة جدًا",
          "غير متفرعة وتوجد على شكل حزم",
          "شبكية الشكل"
        ],
        "correct": 2,
        "ordinal": 40
      },
      {
        "stem": "الألياف الصفر (المرنة) تتميز بأنها:",
        "options": [
          "غير متفرعة",
          "تقاوم السحب",
          "تسود في الأوتار",
          "مرنة وقابلة للتمدد"
        ],
        "correct": 3,
        "ordinal": 41
      },
      {
        "stem": "تنشأ الألياف في النسيج الضام من:",
        "options": [
          "الخلايا البدينة",
          "الأرومة الليفية",
          "الخلايا البلازمية",
          "الخلايا البلعمية"
        ],
        "correct": 1,
        "ordinal": 42
      },
      {
        "stem": "وظيفة الخلية البلازمية:",
        "options": [
          "إفراز الأجسام المضادة",
          "ابتالع الجراثيم",
          "تكوين الهيبارين",
          "خزن الدهون"
        ],
        "correct": 0,
        "ordinal": 44
      },
      {
        "stem": "المادة التي تحتويها الخلية البدينة وتمنع تخثر الدم:",
        "options": [
          "الهستامين",
          "السيروتونين",
          "الهيبارين",
          "الثرومبوبلاستين"
        ],
        "correct": 2,
        "ordinal": 45
      },
      {
        "stem": "يوجد الغضروف الشفاف في:",
        "options": [
          "صيوان الأذن",
          "الرغامى",
          "الأقراص بين الفقرات",
          "الأربطة"
        ],
        "correct": 1,
        "ordinal": 46
      },
      {
        "stem": "يوجد في الأقراص بين الفقرات:",
        "options": [
          "الغضروف الليفي الأبيض",
          "الغضروف الشفاف",
          "الغضروف المطاط",
          "العظم الإسفنجي"
        ],
        "correct": 0,
        "ordinal": 47
      },
      {
        "stem": "يوجد الغضروف المطاط في:",
        "options": [
          "الرغامى",
          "الأقراص بين الفقرات",
          "الحبل السري",
          "صيوان الأذن"
        ],
        "correct": 3,
        "ordinal": 48
      },
      {
        "stem": "يكون العظم صلبًا بسبب احتوائه على:",
        "options": [
          "الدهون",
          "الألياف الصفر",
          "مركب المخاطين الغضروفي",
          "نسبة كبيرة من أملاح الكالسيوم"
        ],
        "correct": 3,
        "ordinal": 50
      },
      {
        "stem": "قنوات فولكمان هي:",
        "options": [
          "قنوات توجد في العظم الإسفنجي",
          "قنوات مركزية في العظم المصمت",
          "قنوات مستعرضة تربط قنوات هافرس ببعضها",
          "صفائح عظمية"
        ],
        "correct": 2,
        "ordinal": 51
      },
      {
        "stem": "الدم نسيج:",
        "options": [
          "عضلي",
          "عصبي",
          "ضام متخصص",
          "طلائي"
        ],
        "correct": 2,
        "ordinal": 53
      },
      {
        "stem": "شكل كريات الدم الحمراء في الإنسان:",
        "options": [
          "كروية ذات نواة",
          "قرصية مقعرة الوجهين وخالية من النواة",
          "بيضوية ذات نواة",
          "مغزلية الشكل"
        ],
        "correct": 1,
        "ordinal": 55
      },
      {
        "stem": "يقدر عمر خلايا الدم الحمراء في الإنسان بـ:",
        "options": [
          "9–10 أيام",
          "12 يومًا",
          "112 يومًا",
          "120 يومًا"
        ],
        "correct": 3,
        "ordinal": 57
      },
      {
        "stem": "الصبغة الموجودة في كريات الدم الحمراء:",
        "options": [
          "الهيموغلوبين",
          "الهيبارين",
          "السيروتونين",
          "الهستامين"
        ],
        "correct": 0,
        "ordinal": 58
      },
      {
        "stem": "أي مما يأتي من كريات الدم البيضاء الحبيبية؟",
        "options": [
          "اللمفية",
          "الوحيدة",
          "العدلة",
          "الصفيحة الدموية"
        ],
        "correct": 2,
        "ordinal": 62
      },
      {
        "stem": "أي مما يأتي من كريات الدم البيضاء اللاحبيبية؟",
        "options": [
          "العدلة",
          "الحمضة",
          "القعدة",
          "اللمفية"
        ],
        "correct": 3,
        "ordinal": 63
      },
      {
        "stem": "معدل عمر الصفائح الدموية:",
        "options": [
          "9–10 أيام",
          "120 يومًا",
          "ساعة واحدة",
          "سنة كاملة"
        ],
        "correct": 0,
        "ordinal": 65
      },
      {
        "stem": "تبلغ نسبة الماء في بلازما الدم نحو:",
        "options": [
          "55%",
          "70%",
          "10%",
          "90%"
        ],
        "correct": 3,
        "ordinal": 66
      },
      {
        "stem": "شكل الليف العضلي الأملس:",
        "options": [
          "أسطواني طويل",
          "أسطواني متفرع",
          "مغزلي مدبب النهايات",
          "كروي"
        ],
        "correct": 2,
        "ordinal": 69
      },
      {
        "stem": "العضلات التي تتميز بالتخطيط العرضي وترتبط بالعظام بواسطة الأوتار:",
        "options": [
          "الملساء",
          "الهيكلية",
          "القلبية",
          "جميع ما سبق"
        ],
        "correct": 1,
        "ordinal": 70
      }
    ]
  },
  {
    "key": "biology_en_ch3",
    "label": "الأحياء · الفصل الثالث (الإنكليزي)",
    "title": "تحدي DHS | Biology Chapter 3 (English)",
    "subject": "biology",
    "chapter": 3,
    "language": "en",
    "source": "teacher_topic_mcqs",
    "questions": [
      {
        "topic": "nadia-en-ch3-lec1-exam",
        "title": "Lecture 1 — Introduction to Reproduction",
        "ordinal": 0,
        "stem": "What is the fundamental value of reproduction for survival compared to other vital functions such as respiration and digestion?",
        "options": [
          "Reproduction is essential for the survival of the individual itself; if it ceases, the individual dies immediately.",
          "Reproduction ensures the survival of the species, whereas other functions ensure the survival of the individual; its cessation does not lead to the individual's death but rather to the extinction of the species.",
          "Reproduction consumes far less energy than processes like digestion and filtration.",
          "Reproduction is limited to specific individuals within the species from birth until death, without requiring energy."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec1-exam",
        "title": "Lecture 1 — Introduction to Reproduction",
        "ordinal": 3,
        "stem": "Which of the following represents a method of asexual reproduction?",
        "options": [
          "Fusion of sperm and egg nuclei to form a zygote.",
          "Binary fission, budding, spore formation, and vegetative reproduction.",
          "Cross-fertilization and self-fertilization in hermaphroditic organisms.",
          "Meiotic divisions I and II to form gametes."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec2-exam",
        "title": "Lecture 2 — Spermatogenesis",
        "ordinal": 3,
        "stem": "What is produced by the first meiotic division of a primary spermatocyte (2n)?",
        "options": [
          "Two secondary spermatocytes of equal size, each being haploid (1n).",
          "Four spermatids of equal size (1n).",
          "Two secondary spermatocytes of unequal size (2n).",
          "New spermatogonia ready for growth."
        ],
        "correct": 0
      },
      {
        "topic": "nadia-en-ch3-lec2-exam",
        "title": "Lecture 2 — Spermatogenesis",
        "ordinal": 4,
        "stem": "What is the final product of the second meiotic division of the two secondary spermatocytes?",
        "options": [
          "Two diploid spermatogonia.",
          "Four spermatids of equal size that are haploid (n).",
          "One mature sperm and three degenerating polar bodies.",
          "A fertilized egg ready for division."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec12-exam",
        "title": "Lecture 12 — Reproduction in Polytrichum (Mosses)",
        "ordinal": 1,
        "stem": "What is the chromosomal status of the dominant phase (generation) in Polytrichum?",
        "options": [
          "Diploid (2n) because it is a sporophyte generation.",
          "Haploid (n) because it is a gametophyte generation.",
          "Triploid (3n) resulting from spore fusion.",
          "Tetraploid (4n)."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec12-exam",
        "title": "Lecture 12 — Reproduction in Polytrichum (Mosses)",
        "ordinal": 8,
        "stem": "What forms when the spores (1n) of the Polytrichum plant germinate in the soil?",
        "options": [
          "Male or female primary filaments (protonema) representing the start of the new gametophyte generation.",
          "Thick-walled spore capsule.",
          "Complete vascular fern plant.",
          "Embryo sac containing 8 nuclei."
        ],
        "correct": 0
      },
      {
        "topic": "nadia-en-ch3-lec15-exam",
        "title": "Lecture 15 — Flower Classification and Monocots versus Dicots",
        "ordinal": 4,
        "stem": "How does the number of cotyledons in the embryo of monocotyledonous plants compare to that of dicotyledonous plants?",
        "options": [
          "Monocotyledons have one embryonic cotyledon, and dicotyledons have two embryonic cotyledons.",
          "Monocotyledons have three cotyledons, and dicotyledons have one cotyledon.",
          "Both possess an indeterminate number of cotyledons depending on the soil type.",
          "The embryo is naked, lacking cotyledons in both types."
        ],
        "correct": 0
      },
      {
        "topic": "nadia-en-ch3-lec15-exam",
        "title": "Lecture 15 — Flower Classification and Monocots versus Dicots",
        "ordinal": 5,
        "stem": "How does leaf venation in monocotyledonous plants compare to that of dicotyledonous plants?",
        "options": [
          "In monocotyledons it is net-like (reticulate), and in dicotyledons it is parallel.",
          "In monocotyledons it is parallel, and in dicotyledons it is net-like (reticulate).",
          "It is circular in monocotyledons and absent in dicotyledons.",
          "Both possess long, branching venation."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec18-exam",
        "title": "Lecture 18 — Pollination — Part One",
        "ordinal": 0,
        "stem": "What is the precise scientific definition of pollination in flowering plants?",
        "options": [
          "The union of the pollen grain nucleus with the egg nucleus inside the ovule to form the zygote.",
          "The transfer of pollen grains from the anther to the stigma of the same flower or another flower of the same species.",
          "The mitotic division of the microspore nucleus to form the generative cell.",
          "The release of pollen grains from the anther sacs after the rupture of the partition wall."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec21-exam",
        "title": "Lecture 21 — Seed Formation",
        "ordinal": 1,
        "stem": "What structural component forms the seed coats (testa)?",
        "options": [
          "The thickened outer ovary wall.",
          "The integument(s) of the ovule after they have grown and hardened.",
          "The endosperm tissue after it has been consumed by the embryo.",
          "The funiculus (stalk) connected to the receptacle."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec21-exam",
        "title": "Lecture 21 — Seed Formation",
        "ordinal": 5,
        "stem": "What is the chromosomal set of the seed embryo compared to the endosperm tissue contained within it?",
        "options": [
          "Embryo (1n), Endosperm (2n).",
          "Embryo (2n), Endosperm (3n).",
          "Embryo (3n), Endosperm (2n).",
          "Embryo (2n), Endosperm (1n)."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec25-exam",
        "title": "Lecture 25 — Fertilization and Metamorphosis in Insects",
        "ordinal": 4,
        "stem": "What is the scientific term for the morphological and structural changes an insect undergoes after hatching until it reaches the adult stage?",
        "options": [
          "Repeated parthenogenesis.",
          "Metamorphosis.",
          "Genetic recombination.",
          "Indirect (mitotic) division."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec28-exam",
        "title": "Lecture 28 — Human Male Reproductive System",
        "ordinal": 3,
        "stem": "What is the reproductive and anatomical function of the epididymis in the human male reproductive system?",
        "options": [
          "Secreting the viscous fluid that nourishes fertilized eggs.",
          "Serving as a site for sperm maturation and storage, and connecting the efferent ducts to the vas deferens.",
          "Producing sperm starting from primordial germ cells (2n).",
          "Forcibly expelling urine from the urinary bladder during sexual intercourse."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec31-exam",
        "title": "Lecture 31 — Menstrual and Ovarian Cycle",
        "ordinal": 1,
        "stem": "Which hormone is secreted by the anterior lobe of the pituitary gland and stimulates the onset of the ovarian cycle and follicle growth?",
        "options": [
          "Luteinizing hormone (LH).",
          "Follicle-stimulating hormone (FSH).",
          "Progesterone (storage hormone).",
          "Oxytocin (milk-secreting hormone)."
        ],
        "correct": 1
      },
      {
        "topic": "nadia-en-ch3-lec31-exam",
        "title": "Lecture 31 — Menstrual and Ovarian Cycle",
        "ordinal": 5,
        "stem": "What is the name of the degenerated structure that forms in the ovary when pregnancy does not occur and the corpus luteum regresses at the end of the cycle?",
        "options": [
          "The first polar body.",
          "The corpus albicans.",
          "The primordial follicle.",
          "The dormant zygospore."
        ],
        "correct": 1
      }
    ]
  },
  {
    "key": "english_literature_section2",
    "label": "الإنكليزي · الأدب، القسم الثاني",
    "title": "تحدي DHS | English Literature Section 2",
    "subject": "english_literature",
    "chapter": 2,
    "language": "en",
    "source": "mcq_banks",
    "questions": [
      {
        "stem": "Who does Mr Darcy think is the only beautiful girl in the room?",
        "options": [
          "Elizabeth",
          "Lydia",
          "Jane",
          "Charlotte"
        ],
        "correct": 2,
        "ordinal": 2
      },
      {
        "stem": "How does Elizabeth react to Mr Darcy’s comment?",
        "options": [
          "She feels ridiculous",
          "She finds it funny",
          "She finds it very friendly",
          "She becomes angry"
        ],
        "correct": 1,
        "ordinal": 3
      },
      {
        "stem": "What did Mrs Bennet think of Mr Bingley?",
        "options": [
          "She was curious",
          "She was delighted",
          "She was disappointed",
          "She was frightened"
        ],
        "correct": 1,
        "ordinal": 4
      },
      {
        "stem": "What did Mrs Bennet think of Mr Darcy?",
        "options": [
          "She thought he was not handsome",
          "She thought he was great",
          "She thought he was too proud",
          "She thought he was lively"
        ],
        "correct": 2,
        "ordinal": 5
      },
      {
        "stem": "Which statement about Mr Bingley’s sisters is correct?",
        "options": [
          "Both of them have husbands",
          "Neither of them has a husband",
          "Only Louisa Hurst is presented as married",
          "Caroline Bingley is married to Mr Darcy"
        ],
        "correct": 2,
        "ordinal": 6
      },
      {
        "stem": "What does Mr Bingley think about Mr Darcy?",
        "options": [
          "He is too difficult to please",
          "He is lively and playful",
          "He is very easy to please",
          "He enjoys every ball"
        ],
        "correct": 0,
        "ordinal": 7
      },
      {
        "stem": "What does Mr Bingley think about Elizabeth?",
        "options": [
          "She is proud",
          "She is pretty",
          "She is rude",
          "She is difficult to please"
        ],
        "correct": 1,
        "ordinal": 8
      },
      {
        "stem": "Which statement about Mr Bingley’s dancing is correct?",
        "options": [
          "He danced with all the girls twice",
          "He danced with Jane twice",
          "He refused to dance with Jane",
          "He did not attend the ball"
        ],
        "correct": 1,
        "ordinal": 11
      },
      {
        "stem": "Which word means “to help two people meet”?",
        "options": [
          "Admire",
          "Introduce",
          "Refuse",
          "Attend"
        ],
        "correct": 1,
        "ordinal": 14
      },
      {
        "stem": "Which word means “full of energy”?",
        "options": [
          "Lively",
          "Muddy",
          "Proud",
          "Jealous"
        ],
        "correct": 0,
        "ordinal": 16
      },
      {
        "stem": "Which word means “dress”?",
        "options": [
          "Gown",
          "Estate",
          "Ball",
          "Storm"
        ],
        "correct": 0,
        "ordinal": 19
      },
      {
        "stem": "Who did not attend the ball?",
        "options": [
          "Mr Bennet",
          "Mr Bingley",
          "Mr Darcy",
          "Sir Lucas"
        ],
        "correct": 0,
        "ordinal": 21
      },
      {
        "stem": "Who thought the ball was a waste of time?",
        "options": [
          "Elizabeth",
          "Mrs Bennet",
          "Mr Darcy",
          "Mr Bingley"
        ],
        "correct": 2,
        "ordinal": 22
      },
      {
        "stem": "What is the relationship between the Lucas family and the Bennet family?",
        "options": [
          "They are relatives",
          "They are neighbours",
          "They are enemies",
          "They are business partners"
        ],
        "correct": 1,
        "ordinal": 25
      },
      {
        "stem": "Who is the eldest daughter of the Lucas family?",
        "options": [
          "Jane",
          "Elizabeth",
          "Caroline",
          "Charlotte"
        ],
        "correct": 3,
        "ordinal": 26
      },
      {
        "stem": "Who is Elizabeth’s best friend?",
        "options": [
          "Louisa Hurst",
          "Caroline Bingley",
          "Charlotte Lucas",
          "Mrs Bennet"
        ],
        "correct": 2,
        "ordinal": 27
      },
      {
        "stem": "Who are Mr Bingley’s sisters?",
        "options": [
          "Jane and Elizabeth",
          "Caroline Bingley and Louisa Hurst",
          "Charlotte and Lydia",
          "Elizabeth and Caroline"
        ],
        "correct": 1,
        "ordinal": 28
      },
      {
        "stem": "Who is Louisa Hurst’s husband?",
        "options": [
          "Mr Darcy",
          "Mr Bennet",
          "Mr Hurst",
          "Sir Lucas"
        ],
        "correct": 2,
        "ordinal": 29
      },
      {
        "stem": "When do the Bennets discuss the events of the ball with the Lucases?",
        "options": [
          "During the ball",
          "The evening before the ball",
          "The morning after the ball",
          "One week after the ball"
        ],
        "correct": 2,
        "ordinal": 31
      },
      {
        "stem": "Who points out that Mr Bingley thought Jane was the prettiest girl at the ball?",
        "options": [
          "Mrs Bennet",
          "Caroline Bingley",
          "Charlotte Lucas",
          "Elizabeth"
        ],
        "correct": 2,
        "ordinal": 33
      },
      {
        "stem": "With whom did Charlotte dance before Mr Bingley danced with Jane?",
        "options": [
          "Mr Darcy",
          "Sir Lucas",
          "Mr Hurst",
          "Mr Bingley"
        ],
        "correct": 3,
        "ordinal": 34
      },
      {
        "stem": "Between whom does a romance begin to develop?",
        "options": [
          "Mr Darcy and Caroline",
          "Mr Bingley and Jane",
          "Mr Hurst and Elizabeth",
          "Sir Lucas and Mrs Bennet"
        ],
        "correct": 1,
        "ordinal": 36
      },
      {
        "stem": "Who begins to see the Bennets regularly?",
        "options": [
          "Mr Bingley, his sisters and Mr Darcy",
          "Mr Hurst alone",
          "Sir Lucas and Charlotte only",
          "Caroline Bingley alone"
        ],
        "correct": 0,
        "ordinal": 37
      },
      {
        "stem": "Toward whom does Mr Darcy begin to form an interest?",
        "options": [
          "Jane",
          "Charlotte",
          "Caroline",
          "Elizabeth"
        ],
        "correct": 3,
        "ordinal": 38
      },
      {
        "stem": "What does Mr Darcy begin to do as his interest in Elizabeth develops?",
        "options": [
          "Avoid her completely",
          "Pay more and more attention to her",
          "Ask her to leave the estate",
          "Speak only to Jane"
        ],
        "correct": 1,
        "ordinal": 39
      },
      {
        "stem": "Where does Sir Lucas suggest that Elizabeth and Mr Darcy dance together?",
        "options": [
          "At the Bennets’ house",
          "At Netherfield",
          "At a ball in the Lucases’ house",
          "At Mr Hurst’s house"
        ],
        "correct": 2,
        "ordinal": 40
      },
      {
        "stem": "Who suggests that Elizabeth and Mr Darcy dance together?",
        "options": [
          "Mr Bingley",
          "Sir Lucas",
          "Mr Bennet",
          "Mr Hurst"
        ],
        "correct": 1,
        "ordinal": 41
      },
      {
        "stem": "How does Elizabeth respond to the suggestion that she dance with Mr Darcy?",
        "options": [
          "She accepts immediately",
          "She asks Jane to dance instead",
          "She refuses",
          "She leaves the ball"
        ],
        "correct": 2,
        "ordinal": 42
      },
      {
        "stem": "To whom does Mr Darcy say that he is falling for Elizabeth?",
        "options": [
          "Jane",
          "Charlotte",
          "Caroline",
          "Mrs Bennet"
        ],
        "correct": 2,
        "ordinal": 44
      },
      {
        "stem": "How does Caroline react to Mr Darcy’s growing feelings for Elizabeth?",
        "options": [
          "She becomes delighted",
          "She becomes jealous",
          "She becomes ill",
          "She becomes playful"
        ],
        "correct": 1,
        "ordinal": 45
      },
      {
        "stem": "Where does Jane get caught in a storm?",
        "options": [
          "During a visit to Netherfield",
          "At the Lucases’ house",
          "At the Bennets’ house",
          "At the first ball"
        ],
        "correct": 0,
        "ordinal": 46
      },
      {
        "stem": "What happens to Jane after she is caught in the storm?",
        "options": [
          "She gets lost",
          "She falls ill",
          "She returns home immediately",
          "She refuses to see Mr Bingley"
        ],
        "correct": 1,
        "ordinal": 47
      },
      {
        "stem": "Where does Jane have to stay while recovering?",
        "options": [
          "In the Lucas household",
          "In the Bennet household",
          "In the Bingley household",
          "In the Hurst household"
        ],
        "correct": 2,
        "ordinal": 48
      },
      {
        "stem": "What does Elizabeth do when she hears that Jane is ill?",
        "options": [
          "She sends Mr Darcy to visit her",
          "She walks the whole way to the estate",
          "She waits for Jane to return",
          "She attends another ball"
        ],
        "correct": 1,
        "ordinal": 49
      },
      {
        "stem": "In what condition does Elizabeth arrive at the estate?",
        "options": [
          "In an elegant gown",
          "In a muddy dress",
          "In a wet coat",
          "In a new dress"
        ],
        "correct": 1,
        "ordinal": 50
      }
    ]
  },
  {
    "key": "physics_ar_ch3",
    "label": "الفيزياء · الفصل الثالث (العربي)",
    "title": "تحدي DHS | فيزياء – الفصل الثالث، العربي",
    "subject": "physics",
    "chapter": 3,
    "language": "ar",
    "source": "mcq_banks",
    "questions": [
      {
        "stem": "ترسل القدرة الكهربائية بفولطية عالية وتيار واطئ لغرض:",
        "options": [
          "زيادة خسائر القدرة",
          "زيادة التيار في الأسلاك",
          "تقليل خسائر القدرة الحرارية في الأسلاك الناقلة",
          "زيادة مقاومة الأسلاك"
        ],
        "correct": 2,
        "ordinal": 1
      },
      {
        "stem": "تستعمل المحولة الكهربائية في شبكات توزيع القدرة من أجل:",
        "options": [
          "رفع أو خفض الفولطية المتناوبة",
          "تحويل المتناوب إلى مستمر",
          "زيادة التردد",
          "زيادة القدرة"
        ],
        "correct": 0,
        "ordinal": 2
      },
      {
        "stem": "القدرة المتبددة بشكل حرارة في الأسلاك الناقلة تُعطى بالعلاقة:",
        "options": [
          "P = IR",
          "P = I²R",
          "P = V²I",
          "P = I/R"
        ],
        "correct": 1,
        "ordinal": 3
      },
      {
        "stem": "عند دوران ملف بسرعة زاوية منتظمة داخل مجال مغناطيسي منتظم نحصل على فولطية محتثة:",
        "options": [
          "مستمرة ثابتة",
          "متناوبة جيبية الموجة",
          "تساوي صفرًا",
          "مستمرة نابضة"
        ],
        "correct": 1,
        "ordinal": 5
      },
      {
        "stem": "تكون الفولطية المحتثة أعظم ما يمكن عندما تكون زاوية الطور (ωt) تساوي:",
        "options": [
          "0",
          "π",
          "π/2",
          "2π"
        ],
        "correct": 2,
        "ordinal": 6
      },
      {
        "stem": "مسقط رأس متجه الطور على المحور الشاقولي يمثل المقدار:",
        "options": [
          "الأعظم",
          "المؤثر",
          "المتوسط",
          "الآني"
        ],
        "correct": 3,
        "ordinal": 7
      },
      {
        "stem": "زاوية فرق الطور بين الفولطية والتيار في دائرة مقاومة صرف تساوي:",
        "options": [
          "90°",
          "180°",
          "صفر",
          "45°"
        ],
        "correct": 2,
        "ordinal": 10
      },
      {
        "stem": "منحنى القدرة الآنية في دائرة تحتوي مقاومة صرف:",
        "options": [
          "منحنى دوري لا ينخفض عن الصفر",
          "جيبي فيه أجزاء موجبة وسالبة متساوية",
          "خط مستقيم ثابت",
          "سالب دائمًا"
        ],
        "correct": 0,
        "ordinal": 11
      },
      {
        "stem": "القدرة المتوسطة في دائرة مقاومة صرف تساوي:",
        "options": [
          "صفرًا",
          "Im · Vm",
          "Im · Vm · √2",
          "Im · Vm / 2"
        ],
        "correct": 3,
        "ordinal": 12
      },
      {
        "stem": "المقدار المؤثر للتيار المتناوب يساوي:",
        "options": [
          "0.707 Im",
          "Im · √2",
          "Im / 2",
          "1.5 Im"
        ],
        "correct": 0,
        "ordinal": 14
      },
      {
        "stem": "إذا كان المقدار الأعظم للفولطية (Vm = 200√2 V) فإن مقدارها المؤثر يساوي:",
        "options": [
          "100 V",
          "200 V",
          "283 V",
          "400 V"
        ],
        "correct": 1,
        "ordinal": 15
      },
      {
        "stem": "في دائرة محث صرف:",
        "options": [
          "التيار يتقدم على الفولطية بـ 90°",
          "الفولطية تتقدم على التيار بـ 90°",
          "الفولطية والتيار بالطور نفسه",
          "فرق الطور 180°"
        ],
        "correct": 1,
        "ordinal": 17
      },
      {
        "stem": "رادة الحث (XL) تُعطى بالعلاقة:",
        "options": [
          "1 / (ωL)",
          "L/ω",
          "ωL",
          "ω/L"
        ],
        "correct": 2,
        "ordinal": 18
      },
      {
        "stem": "تتناسب رادة الحث:",
        "options": [
          "طرديًا مع التردد ومع معامل الحث الذاتي",
          "عكسيًا مع التردد",
          "عكسيًا مع معامل الحث الذاتي",
          "لا تعتمد على أي منهما"
        ],
        "correct": 0,
        "ordinal": 19
      },
      {
        "stem": "يعمل الملف مهمل المقاومة عند الترددات الواطئة جدًا عمل:",
        "options": [
          "مفتاح مفتوح",
          "مقاومة صرف",
          "متسعة",
          "مفتاح مغلق"
        ],
        "correct": 3,
        "ordinal": 20
      },
      {
        "stem": "يعمل الملف مهمل المقاومة عند الترددات العالية جدًا عمل:",
        "options": [
          "مقاومة صرف",
          "مفتاح مغلق",
          "مفتاح مفتوح",
          "مصدر فولطية"
        ],
        "correct": 2,
        "ordinal": 21
      },
      {
        "stem": "مصباح مربوط على التوالي مع محث صرف ومصدر فولطية ثابتة المقدار، عند زيادة التردد:",
        "options": [
          "يزداد توهج المصباح",
          "يقل توهج المصباح",
          "لا يتغير التوهج",
          "ينطفئ المصباح دائمًا"
        ],
        "correct": 1,
        "ordinal": 22
      },
      {
        "stem": "القدرة المتوسطة لدورة كاملة في دائرة محث صرف تساوي:",
        "options": [
          "Im · Vm",
          "Im · Vm / 2",
          "Im · Vm / √2",
          "صفرًا"
        ],
        "correct": 3,
        "ordinal": 23
      },
      {
        "stem": "عند إدخال قلب من الحديد المطاوع في جوف ملف مهمل المقاومة (بتردد وفولطية ثابتين):",
        "options": [
          "تقل L ويزداد التيار",
          "تزداد L فتزداد XL ويقل التيار",
          "تقل XL ويزداد التيار",
          "لا يتغير شيء"
        ],
        "correct": 1,
        "ordinal": 25
      },
      {
        "stem": "في دائرة متسعة ذات سعة صرف:",
        "options": [
          "التيار يتقدم على الفولطية بزاوية 90°",
          "التيار يتأخر عن الفولطية بزاوية 90°",
          "التيار والفولطية بالطور نفسه",
          "فرق الطور 180°"
        ],
        "correct": 0,
        "ordinal": 26
      },
      {
        "stem": "رادة السعة (XC) تُعطى بالعلاقة:",
        "options": [
          "ωC",
          "1 / (ωC)",
          "C/ω",
          "ω/C"
        ],
        "correct": 1,
        "ordinal": 27
      },
      {
        "stem": "تتناسب رادة السعة:",
        "options": [
          "طرديًا مع التردد",
          "طرديًا مع سعة المتسعة",
          "عكسيًا مع التردد وعكسيًا مع السعة",
          "لا تعتمد على أي منهما"
        ],
        "correct": 2,
        "ordinal": 28
      },
      {
        "stem": "تعمل المتسعة عند الترددات العالية جدًا عمل:",
        "options": [
          "مفتاح مغلق",
          "مقاومة صرف",
          "مفتاح مفتوح",
          "محث"
        ],
        "correct": 0,
        "ordinal": 29
      },
      {
        "stem": "تعمل المتسعة عند الترددات الواطئة جدًا عمل:",
        "options": [
          "مفتاح مغلق",
          "مفتاح مفتوح",
          "مقاومة صرف",
          "مصدر قدرة"
        ],
        "correct": 1,
        "ordinal": 30
      },
      {
        "stem": "مصباح مربوط على التوالي مع متسعة ذات سعة صرف ومصدر فولطية ثابتة المقدار، عند زيادة التردد:",
        "options": [
          "يقل توهجه",
          "لا يتغير",
          "يزداد توهجه",
          "ينطفئ"
        ],
        "correct": 2,
        "ordinal": 31
      },
      {
        "stem": "عند إدخال مادة عازلة بين لوحي المتسعة في دائرة متسعة ومصباح:",
        "options": [
          "تقل السعة وتزداد XC",
          "تزداد السعة وتقل XC ويزداد توهج المصباح",
          "لا تتغير السعة",
          "تزداد XC ويقل التيار"
        ],
        "correct": 1,
        "ordinal": 32
      },
      {
        "stem": "عند مضاعفة التردد الزاوي في دائرة (R-L-C) متوالية:",
        "options": [
          "تتضاعف XL وتصبح XC نصف ما كانت عليه",
          "تتضاعف كل من XL وXC",
          "تصبح كل من XL وXC نصف ما كانت عليه",
          "تصبح XL نصف ما كانت عليه وتتضاعف XC"
        ],
        "correct": 0,
        "ordinal": 33
      },
      {
        "stem": "عامل القدرة (Pf) يساوي:",
        "options": [
          "Papp / Preal",
          "Preal / Papp = cos φ",
          "sin φ",
          "Z / R"
        ],
        "correct": 1,
        "ordinal": 34
      },
      {
        "stem": "تُقاس القدرة الظاهرة بوحدة:",
        "options": [
          "W",
          "Ω",
          "V·A",
          "H"
        ],
        "correct": 2,
        "ordinal": 35
      },
      {
        "stem": "يكون عامل القدرة مساويًا للواحد الصحيح عندما:",
        "options": [
          "الحمل محث صرف",
          "الحمل متسعة صرف",
          "الحمل محث ومتسعة فقط",
          "الحمل مقاومة صرف أو الدائرة (R-L-C) في حالة رنين"
        ],
        "correct": 3,
        "ordinal": 36
      },
      {
        "stem": "يكون عامل القدرة مساويًا للصفر عندما يكون الحمل:",
        "options": [
          "محثًا صرفًا أو متسعة ذات سعة صرف",
          "مقاومة صرف",
          "دائرة في حالة رنين",
          "دائرة (R-L-C) متوالية"
        ],
        "correct": 0,
        "ordinal": 37
      },
      {
        "stem": "عامل القدرة في دائرة (R-L-C) متوالية يساوي:",
        "options": [
          "Z/R",
          "R/Z",
          "XL/Z",
          "X/R"
        ],
        "correct": 1,
        "ordinal": 40
      },
      {
        "stem": "تتألف دائرة الاهتزاز الكهرومغناطيسي من:",
        "options": [
          "مقاومة ومحث",
          "مقاومة ومتسعة",
          "محث صرف ومتسعة ذات سعة صرف",
          "مصدر ومقاومة"
        ],
        "correct": 2,
        "ordinal": 41
      },
      {
        "stem": "عندما تكون المتسعة مشحونة بالكامل في دائرة (L-C):",
        "options": [
          "الطاقة كلها في المجال المغناطيسي والتيار أعظم",
          "الطاقة كلها في المجال الكهربائي والتيار صفر",
          "الطاقة موزعة نصفين",
          "الطاقة تساوي صفرًا"
        ],
        "correct": 1,
        "ordinal": 42
      },
      {
        "stem": "عندما يكون التيار في دائرة (L-C) بقيمته العظمى تكون الطاقة:",
        "options": [
          "كلها في المجال الكهربائي",
          "متبددة بشكل حرارة",
          "كلها في المجال المغناطيسي للمحث",
          "موزعة بالتساوي"
        ],
        "correct": 2,
        "ordinal": 43
      },
      {
        "stem": "الطاقة المخزونة في المجال المغناطيسي للمحث تساوي:",
        "options": [
          "½ · Q² / C",
          "½ · L · I",
          "L · I²",
          "½ · L · I²"
        ],
        "correct": 3,
        "ordinal": 44
      },
      {
        "stem": "(علل) تتالشى سعة اهتزاز الدائرة العملية مع الزمن بسبب:",
        "options": [
          "فقدان المصدر",
          "احتواء الدائرة على مقاومة",
          "تغير السعة",
          "تغير التردد"
        ],
        "correct": 1,
        "ordinal": 45
      },
      {
        "stem": "شرط حدوث الرنين الكهربائي في دائرة (R-L-C) متوالية:",
        "options": [
          "XL > XC",
          "XC > XL",
          "XL = XC",
          "R = 0"
        ],
        "correct": 2,
        "ordinal": 46
      },
      {
        "stem": "التردد الرنيني (fr) يُعطى بالعلاقة:",
        "options": [
          "1 / (2π√(LC))",
          "2π√(LC)",
          "1 / (2πLC)",
          "√(LC) / (2π)"
        ],
        "correct": 0,
        "ordinal": 47
      },
      {
        "stem": "عند الرنين تكون الممانعة (Z) مساوية إلى:",
        "options": [
          "R",
          "أعظم ما يمكن",
          "XL",
          "صفر"
        ],
        "correct": 0,
        "ordinal": 48
      },
      {
        "stem": "عند الرنين يكون التيار في الدائرة:",
        "options": [
          "أقل ما يمكن",
          "صفرًا",
          "أعظم ما يمكن",
          "نصف مقداره الأعظم"
        ],
        "correct": 2,
        "ordinal": 49
      },
      {
        "stem": "عندما يكون التردد الزاوي (ω) أكبر من التردد الزاوي الرنيني (ωᵣ) فإن للدائرة:",
        "options": [
          "خواص سعوية وفرق الطور (φ) سالب",
          "خواص حثية وفرق الطور (φ) موجب",
          "خواص أومية",
          "φ = 0"
        ],
        "correct": 1,
        "ordinal": 50
      },
      {
        "stem": "عندما يكون التردد الزاوي (ω) أصغر من التردد الزاوي الرنيني (ωᵣ) فإن للدائرة:",
        "options": [
          "خواص حثية",
          "خواص أومية",
          "خواص سعوية لأن رادة السعة (XC) أكبر من رادة الحث (XL)، وفرق الطور (φ) سالب",
          "لا خواص محددة"
        ],
        "correct": 2,
        "ordinal": 51
      },
      {
        "stem": "عند الرنين يكون مقدارا الفولطية عبر المحث والفولطية عبر المتسعة:",
        "options": [
          "متساويين (VL = VC)",
          "VL > VC",
          "VL < VC",
          "صفرًا"
        ],
        "correct": 0,
        "ordinal": 52
      },
      {
        "stem": "عامل النوعية (Qf) يساوي:",
        "options": [
          "Δω / ωᵣ",
          "ωᵣ / Δω",
          "R / L",
          "ωᵣ · R"
        ],
        "correct": 1,
        "ordinal": 53
      },
      {
        "stem": "نطاق التردد الزاوي (Δω) يُعطى بالعلاقة:",
        "options": [
          "L / R",
          "RL",
          "R / L",
          "1 / (RL)"
        ],
        "correct": 2,
        "ordinal": 54
      },
      {
        "stem": "عامل النوعية لدائرة (R-L-C) متوالية يُعطى بالعلاقة:",
        "options": [
          "R√(L/C)",
          "(1/R)√(C/L)",
          "R√(LC)",
          "(1/R)√(L/C)"
        ],
        "correct": 3,
        "ordinal": 55
      },
      {
        "stem": "عندما تكون مقاومة الدائرة الرنينية صغيرة المقدار يكون منحنى القدرة المتوسطة:",
        "options": [
          "عريضًا وعامل النوعية واطئًا",
          "حادًا وعامل النوعية عاليًا",
          "غير متأثر",
          "عريضًا و Δω كبيرًا"
        ],
        "correct": 1,
        "ordinal": 56
      },
      {
        "stem": "عند زيادة المقاومة الكهربائية في دائرة رنينية متوالية:",
        "options": [
          "يزداد نطاق التردد الزاوي ويقل عامل النوعية",
          "يقل نطاق التردد الزاوي (Δω) ويزداد عامل النوعية (Qf)",
          "يزداد كلاهما",
          "يقل كلاهما"
        ],
        "correct": 0,
        "ordinal": 57
      }
    ]
  },
  {
    "key": "physics_en_ch3",
    "label": "الفيزياء · الفصل الثالث (الإنكليزي)",
    "title": "تحدي DHS | Physics Chapter 3 (English)",
    "subject": "physics",
    "chapter": 3,
    "language": "en",
    "source": "mcq_banks",
    "questions": [
      {
        "stem": "Direct current (DC) is the current that:",
        "options": [
          "Alternates periodically with time",
          "Flows in one direction and is generated by batteries",
          "Reverses several times per second",
          "Is generated by giant generators in power stations"
        ],
        "correct": 1,
        "ordinal": 1
      },
      {
        "stem": "Electric power is transmitted at high voltage and low current using step-up transformers in order to:",
        "options": [
          "Increase the current in the wires",
          "Increase the resistance of the wires",
          "Reduce the power loss (P = I²R) in the transfer wires",
          "Increase the frequency"
        ],
        "correct": 2,
        "ordinal": 3
      },
      {
        "stem": "What is used at consumption sites in cities to reduce the voltage and raise the current?",
        "options": [
          "Step-up transformers",
          "Step-down transformers",
          "Batteries",
          "Capacitors"
        ],
        "correct": 1,
        "ordinal": 4
      },
      {
        "stem": "A coil rotating with uniform angular velocity inside a uniform magnetic field produces:",
        "options": [
          "A constant direct voltage",
          "A sinusoidal alternating induced voltage",
          "Zero voltage",
          "A square-wave voltage"
        ],
        "correct": 1,
        "ordinal": 5
      },
      {
        "stem": "The maximum induced voltage (V = Vm) is obtained when the phase angle ωt equals:",
        "options": [
          "0",
          "π",
          "2π",
          "π/2"
        ],
        "correct": 3,
        "ordinal": 6
      },
      {
        "stem": "In an AC circuit with a pure resistor, the phase difference between voltage and current is:",
        "options": [
          "0",
          "90°",
          "180°",
          "45°"
        ],
        "correct": 0,
        "ordinal": 7
      },
      {
        "stem": "The average power in a pure resistor circuit equals:",
        "options": [
          "Im·Vm",
          "Im·Vm / 2",
          "Zero",
          "2·Im·Vm"
        ],
        "correct": 1,
        "ordinal": 10
      },
      {
        "stem": "The relation between effective and maximum current is:",
        "options": [
          "Ieff = 1.414 Im",
          "Ieff = 0.5 Im",
          "Ieff = 0.707 Im",
          "Ieff = 1.5 Im"
        ],
        "correct": 2,
        "ordinal": 11
      },
      {
        "stem": "The effective value of an alternating current is:",
        "options": [
          "Its maximum value",
          "The DC value that produces the same thermal effect in the same resistance and period",
          "Its average value over one cycle",
          "Its instantaneous value at t = 0"
        ],
        "correct": 1,
        "ordinal": 12
      },
      {
        "stem": "Most AC ammeters and voltmeters measure:",
        "options": [
          "The maximum value",
          "The average value",
          "The effective value",
          "The instantaneous value"
        ],
        "correct": 2,
        "ordinal": 13
      },
      {
        "stem": "In an AC circuit with a pure inductor, the voltage phase vector:",
        "options": [
          "Precedes the current phase vector by 90°",
          "Lags behind the current phase vector by 90°",
          "Is in phase with the current",
          "Is 180° out of phase with the current"
        ],
        "correct": 0,
        "ordinal": 15
      },
      {
        "stem": "The inductive reactance is given by:",
        "options": [
          "XL = 1/ωC",
          "XL = ωL = 2πfL",
          "XL = ωC",
          "XL = L/ω"
        ],
        "correct": 1,
        "ordinal": 16
      },
      {
        "stem": "The inductive reactance is directly proportional to:",
        "options": [
          "The self-inductance coefficient L and the frequency f",
          "The reciprocal of frequency",
          "The capacitance C",
          "The resistance R only"
        ],
        "correct": 0,
        "ordinal": 17
      },
      {
        "stem": "A lamp is connected in series with a pure inductor and an AC source of constant voltage. When the frequency increases, the lamp glow:",
        "options": [
          "Increases",
          "Decreases",
          "Stays unchanged",
          "Flickers"
        ],
        "correct": 1,
        "ordinal": 19
      },
      {
        "stem": "The average power in a pure inductor over a full cycle equals:",
        "options": [
          "Im·Vm / 2",
          "Im·Vm",
          "Zero",
          "Im·Vm / 4"
        ],
        "correct": 2,
        "ordinal": 20
      },
      {
        "stem": "The frequency of the power curve in a pure inductor (or pure capacitor) circuit is:",
        "options": [
          "Equal to the frequency of the voltage",
          "Half the frequency of the voltage",
          "Twice the frequency of the voltage",
          "Four times the frequency of the voltage"
        ],
        "correct": 2,
        "ordinal": 21
      },
      {
        "stem": "In an AC circuit with a pure capacitor, the current phase vector:",
        "options": [
          "Precedes the voltage phase vector by 90°",
          "Lags behind the voltage phase vector by 90°",
          "Is in phase with the voltage",
          "Is 180° out of phase with the voltage"
        ],
        "correct": 0,
        "ordinal": 23
      },
      {
        "stem": "The capacitive reactance is given by:",
        "options": [
          "Xc = ωC",
          "Xc = ωL",
          "Xc = 1/ωC = 1/(2πfC)",
          "Xc = C/ω"
        ],
        "correct": 2,
        "ordinal": 24
      },
      {
        "stem": "At very high frequencies, a capacitor in an AC circuit acts as:",
        "options": [
          "A closed switch",
          "An open switch",
          "An inductor",
          "A battery"
        ],
        "correct": 0,
        "ordinal": 25
      },
      {
        "stem": "At very low frequencies, a capacitor in an AC circuit acts as:",
        "options": [
          "A closed switch",
          "A resistor",
          "An open switch",
          "A coil"
        ],
        "correct": 2,
        "ordinal": 26
      },
      {
        "stem": "A lamp is connected in series with a pure capacitor and an AC source of constant voltage. When the frequency increases, the lamp glow:",
        "options": [
          "Decreases",
          "Stays unchanged",
          "Turns off",
          "Increases"
        ],
        "correct": 3,
        "ordinal": 27
      },
      {
        "stem": "An insulating material (dielectric) is inserted between the plates of a capacitor connected in series with a lamp. The effect is:",
        "options": [
          "The lamp dims because the capacitance decreases",
          "The capacitance increases, Xc decreases, the current increases, and the lamp glows brighter",
          "The lamp is not affected",
          "The capacitor becomes a resistor"
        ],
        "correct": 1,
        "ordinal": 28
      },
      {
        "stem": "In AC circuits, power is consumed (as heat) only in:",
        "options": [
          "The pure inductor",
          "The pure capacitor",
          "The resistor",
          "All three elements"
        ],
        "correct": 2,
        "ordinal": 29
      },
      {
        "stem": "The power factor is:",
        "options": [
          "The ratio of real power to apparent power (Preal / Papp = cos φ)",
          "The ratio of apparent power to real power",
          "The product of real and apparent power",
          "The difference between real and apparent power"
        ],
        "correct": 0,
        "ordinal": 30
      },
      {
        "stem": "The unit of apparent power is:",
        "options": [
          "Watt",
          "Volt-ampere (VA)",
          "Ohm",
          "Henry"
        ],
        "correct": 1,
        "ordinal": 31
      },
      {
        "stem": "The greatest value of the power factor is:",
        "options": [
          "0",
          "0.5",
          "1",
          "Infinity"
        ],
        "correct": 2,
        "ordinal": 32
      },
      {
        "stem": "The total impedance of a series R-L-C circuit is:",
        "options": [
          "Z = R + XL + Xc",
          "Z = √(R² + (XL − Xc)²)",
          "Z = R + XL − Xc",
          "Z = √(R² + XL² + Xc²)"
        ],
        "correct": 1,
        "ordinal": 34
      },
      {
        "stem": "The condition of electrical resonance in a series R-L-C circuit is:",
        "options": [
          "XL = Xc",
          "XL > Xc",
          "R = 0",
          "XL = R"
        ],
        "correct": 0,
        "ordinal": 35
      },
      {
        "stem": "The resonant frequency of an R-L-C circuit is:",
        "options": [
          "2π√(LC)",
          "1/√(LC)",
          "1/(2π√(LC))",
          "2π/√(LC)"
        ],
        "correct": 2,
        "ordinal": 36
      },
      {
        "stem": "At resonance in a series R-L-C circuit:",
        "options": [
          "Impedance is maximum",
          "Current is minimum",
          "Z = R, current is maximum, and power factor = 1",
          "Power factor = 0"
        ],
        "correct": 2,
        "ordinal": 37
      },
      {
        "stem": "In a series R-L-C circuit, when the source frequency is less than the resonant frequency, the circuit has:",
        "options": [
          "Inductive properties because XL > Xc",
          "Capacitive properties because Xc > XL",
          "Pure ohmic properties because XL = Xc",
          "A power factor of zero"
        ],
        "correct": 1,
        "ordinal": 38
      },
      {
        "stem": "The quality factor of a series resonant circuit is given by:",
        "options": [
          "Qf = (1/R)·√(C/L)",
          "Qf = R·√(LC)",
          "Qf = (1/R)·√(L/C)",
          "Qf = R·√(C/L)"
        ],
        "correct": 2,
        "ordinal": 39
      },
      {
        "stem": "When the resistance of a series resonant circuit increases:",
        "options": [
          "Δω decreases and Qf increases",
          "Δω increases and Qf decreases",
          "Both Δω and Qf increase",
          "Both Δω and Qf decrease"
        ],
        "correct": 1,
        "ordinal": 40
      },
      {
        "stem": "The angular frequency width is given by:",
        "options": [
          "Δω = L/R",
          "Δω = R/L",
          "Δω = R·L",
          "Δω = 1/(R·L)"
        ],
        "correct": 1,
        "ordinal": 41
      },
      {
        "stem": "In an LC electromagnetic oscillation circuit, when the capacitor is fully charged (all energy stored in its electric field), the current is:",
        "options": [
          "Maximum",
          "Zero",
          "Half the maximum",
          "0.707 of the maximum"
        ],
        "correct": 1,
        "ordinal": 42
      },
      {
        "stem": "The amplitude of oscillation in an LC circuit fades with time because:",
        "options": [
          "The capacitance is too small",
          "The frequency is too high",
          "The circuit contains resistance",
          "The inductance is too large"
        ],
        "correct": 2,
        "ordinal": 43
      },
      {
        "stem": "In a series R-L-C circuit, if the source angular frequency is doubled:",
        "options": [
          "R, XL and Xc all double",
          "XL doubles, Xc is halved, and R stays constant",
          "XL is halved, Xc doubles, and R stays constant",
          "None of them changes"
        ],
        "correct": 1,
        "ordinal": 44
      },
      {
        "stem": "The voltage across one reactance in a series R-L-C circuit may be greater than the total voltage because:",
        "options": [
          "Voltages add as phasors, and VL and Vc are 180° out of phase",
          "Voltages add algebraically",
          "The resistance is zero",
          "The frequency is infinite"
        ],
        "correct": 0,
        "ordinal": 45
      }
    ]
  }
]$reviewed$::jsonb) loop
    snap := '[]'::jsonb;
    for item in select value from jsonb_array_elements(p->'questions') loop
      bank_id := null; hits:=0;
      if p->>'source'='teacher_topic_mcqs' then
        select count(*),min(b.id::text) into hits,bank_id from public.teacher_topic_mcqs b
        where b.teacher_id='nadia-al-nuaimy' and b.topic_key=item->>'topic' and b.title=item->>'title'
          and b.questions->((item->>'ordinal')::int)->'question'=item->'stem'
          and b.questions->((item->>'ordinal')::int)->'choices'=item->'options'
          and b.questions->((item->>'ordinal')::int)->'answer_index'=item->'correct';
        source_ref := 'teacher:'||bank_id||':'||(item->>'ordinal');
      elsif p->>'source'='mcq_banks' then
        select count(*),min(b.id::text) into hits,bank_id from public.mcq_banks b
        where b.subject=p->>'subject' and b.chapter=(p->>'chapter')::int and b.language=p->>'language'
          and b.question=item->>'stem' and to_jsonb(b.choices)=item->'options' and b.answer_index=(item->>'correct')::int;
        source_ref := 'bank:'||bank_id;
      end if;
      if hits=1 and bank_id is not null then
        q:=jsonb_build_object('source',source_ref,'stem',item->'stem','options',item->'options','correct',item->'correct','shuffle_options',true);
        snap:=snap||jsonb_build_array(q);
      end if;
    end loop;
    if public.telegram_daily_quiz_valid_pack(snap) then
      insert into public.telegram_daily_quiz_packs(key,label,title,questions)
        values(p->>'key',p->>'label',p->>'title',snap) on conflict(key) do nothing;
      raise notice 'DHS daily quiz pack %: % verified candidates',p->>'key',jsonb_array_length(snap);
    else
      raise notice 'DHS daily quiz pack % skipped: fewer than 15 or invalid verified candidates',p->>'key';
    end if;
  end loop;
end $daily_seed$;
