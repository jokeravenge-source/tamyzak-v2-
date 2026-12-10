-- Twenty paired MCQs from Nadia Al-Nuaimi's first lectures in chapters 1–4.
-- A frozen copy gives both curricula equivalent questions throughout the contest.
CREATE TABLE IF NOT EXISTS public.noura_contest_questions (
  position smallint PRIMARY KEY,
  ar jsonb NOT NULL,
  en jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.noura_contest_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  participant_name text NOT NULL CHECK (char_length(participant_name) BETWEEN 1 AND 80),
  telegram_username text NOT NULL CHECK (telegram_username COLLATE "C" ~ '^[a-z0-9_]{4,32}$'),
  curriculum text NOT NULL CHECK (curriculum IN ('ar', 'en')),
  questions jsonb NOT NULL CHECK (jsonb_array_length(questions) = 20),
  answered_count integer NOT NULL DEFAULT 0 CHECK (answered_count BETWEEN 0 AND 20),
  score integer NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND answered_count),
  started_at timestamptz NOT NULL,
  deadline_at timestamptz NOT NULL,
  completed_at timestamptz,
  CHECK (deadline_at > started_at),
  CHECK (completed_at IS NULL OR (answered_count = 20 AND completed_at BETWEEN started_at AND deadline_at))
);

ALTER TABLE public.noura_contest_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.noura_contest_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.noura_contest_questions, public.noura_contest_attempts FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS noura_contest_recent_participants_idx
  ON public.noura_contest_attempts (started_at DESC, id DESC);

INSERT INTO public.noura_contest_questions(position, ar, en)
SELECT pair.position, pair.item->'ar', pair.item->'en'
FROM jsonb_array_elements($noura_bank$
[
{"ar":{"question":"ما هي الخلايا من حيث الوصف التركيبي لجميع الكائنات الحية؟","choices":["هي تراكيب لا خلوية تمثل حلقة وصل بين الأحياء والجماد.","تعد الخلايا الوحدات التركيبية لجميع الكائنات الحية.","هي أجزاء وعائية مخصصة لامتصاص الماء من البيئة.","هي كتل بروتوبلازمية تتحرك عشوائياً بدون نواة."],"answer_index":1,"topic_key":"nadia-ar-ch1-lec1-exam","bank_position":1},"en":{"question":"What are cells in terms of the structural composition of all living organisms?","choices":["They are non-cellular structures representing a link between living and non-living matter.","Cells are considered the structural units of all living organisms.","They are vascular parts specialized for absorbing water from the environment.","They are protoplasmic masses that move randomly and lack a nucleus."],"answer_index":1,"topic_key":"nadia-en-ch1-lec1-exam","bank_position":1}},
{"ar":{"question":"ما هما النوعان الرئيسيان للخلايا من حيث التركيب؟","choices":["خلايا نباتية وخلايا حيوانية.","خلية بدائية النواة وخلية حقيقية النواة.","خلايا جنينية وخلايا بالغة.","خلايا ذاتية التغذية وخلايا طفيلية."],"answer_index":1,"topic_key":"nadia-ar-ch1-lec1-exam","bank_position":2},"en":{"question":"What are the two main types of cells based on structure?","choices":["Plant cells and animal cells.","Prokaryotic cells and eukaryotic cells.","Embryonic cells and adult cells.","Autotrophic cells and parasitic cells."],"answer_index":1,"topic_key":"nadia-en-ch1-lec1-exam","bank_position":2}},
{"ar":{"question":"ما الذي يميز الخلية بدائية النواة من حيث النواة والأعضاء؟","choices":["لها نواة واضحة محاطة بغشاء نووي وتحتوي ميتوكوندريا.","تفتقد الغشاء النووي والنوية وتسمى منطقة النواة أو المنطقة النووية، وتفتقد العضيات الغشائية كأجسام جولجي والميتوكوندريا.","تحتوي على بلاستيدات خضراء كأسية الشكل وجسيم حركي.","تحتوي على 40 إنزيماً هيدروليكياً في السايتوبلازم."],"answer_index":1,"topic_key":"nadia-ar-ch1-lec1-exam","bank_position":3},"en":{"question":"What distinguishes a prokaryotic cell regarding its nucleus and organelles?","choices":["It has a distinct nucleus surrounded by a nuclear membrane and contains mitochondria.","It lacks a nuclear membrane and nucleolus—referred to as a nucleoid or nuclear region—and lacks membrane-bound organelles such as Golgi bodies and mitochondria.","It contains cup-shaped chloroplasts and a kinetosome.","It contains 40 hydrolytic enzymes in the cytoplasm."],"answer_index":1,"topic_key":"nadia-en-ch1-lec1-exam","bank_position":3}},
{"ar":{"question":"ما الذي يميز الخلية حقيقية النواة حسب نص الكتاب؟","choices":["لها نواة واضحة محاطة بغلاف نووي وعضيات الخلية.","تفتقد تماماً للغشاء البلازمي وتتكون من جدار خلوي فقط.","تحتوي على منطقة نووية طافية بدون ريبوسومات.","تقتصر فقط على الكائنات بدائية النواة مثل البكتيريا."],"answer_index":0,"topic_key":"nadia-ar-ch1-lec1-exam","bank_position":4},"en":{"question":"What distinguishes a eukaryotic cell according to the textbook?","choices":["It has a distinct nucleus surrounded by a nuclear envelope and possesses cell organelles.","It completely lacks a plasma membrane and consists only of a cell wall.","It contains a floating nuclear region without ribosomes.","It is limited only to prokaryotic organisms such as bacteria."],"answer_index":0,"topic_key":"nadia-en-ch1-lec1-exam","bank_position":4}},
{"ar":{"question":"من هو أول شخص استعمل كلمة (خلية) بعد أن قام بفحص تركيب قشرة شجرة البلوط ووصف الوحدات الفلينية في قطاع الفلين؟","choices":["أنتوني فان ليفينهوك","روبرت هوك","روبرت براون","ماثياس شلايدن"],"answer_index":1,"topic_key":"nadia-ar-ch1-lec1-exam","bank_position":5},"en":{"question":"Who was the first person to use the word \"cell\" after examining the structure of oak tree bark and describing the cork-like units in a section of cork?","choices":["Antonie van Leeuwenhoek","Robert Hooke","Robert Brown","Matthias Schleiden"],"answer_index":1,"topic_key":"nadia-en-ch1-lec1-exam","bank_position":5}},
{"ar":{"question":"النسيج: «هو مجموعة من _______ بالإضافة إلى نواتج خلوية معينة تخصصت لأداء وظيفة معينة».","choices":["الخلايا المتخصصة","الخلايا المتماثلة","خلايا النسيج","الكائنات وحيدة الخلية"],"answer_index":1,"topic_key":"nadia-ar-ch2-lec1-exam","bank_position":1},"en":{"question":"A tissue is a group of ______, together with certain cellular products, specialized to perform a specific function.","choices":["specialized cells","similar cells","tissue cells","unicellular organisms"],"answer_index":1,"topic_key":"nadia-en-ch2-lec1-exam","bank_position":1}},
{"ar":{"question":"«هو مجموعة من الخلايا المتماثلة بالإضافة إلى _______ تخصصت لأداء وظيفة معينة».","choices":["أعضاء مختلفة","أنسجة وظيفية","المواد بين الخلوية","نواتج خلوية معينة"],"answer_index":3,"topic_key":"nadia-ar-ch2-lec1-exam","bank_position":2},"en":{"question":"A tissue is a group of similar cells together with ______ that are specialized to perform a specific function.","choices":["different organs","functional tissues","intercellular substances","certain cellular products"],"answer_index":3,"topic_key":"nadia-en-ch2-lec1-exam","bank_position":2}},
{"ar":{"question":"تتكون الكائنات المعقدة «من خلايا تترتب بشكل _______ ضمن أعضاء مختلفة».","choices":["أنسجة وظيفية","نواتج خلوية معينة","المواد بين الخلوية","الكائنات وحيدة الخلية"],"answer_index":0,"topic_key":"nadia-ar-ch2-lec1-exam","bank_position":3},"en":{"question":"Complex organisms are composed of cells arranged as ______ within different organs.","choices":["functional tissues","certain cellular products","intercellular substances","unicellular organisms"],"answer_index":0,"topic_key":"nadia-en-ch2-lec1-exam","bank_position":3}},
{"ar":{"question":"«وتعمل هذه الأنسجة بعضها مع بعض _______ على بناء الكائن الحي».","choices":["في بعض الأحيان","ضمن أعضاء مختلفة","في تناسق تام","بشكل أنسجة وظيفية"],"answer_index":2,"topic_key":"nadia-ar-ch2-lec1-exam","bank_position":4},"en":{"question":"These tissues work together ______ to build the organism.","choices":["occasionally","within different organs","in complete coordination","as functional tissues"],"answer_index":2,"topic_key":"nadia-en-ch2-lec1-exam","bank_position":4}},
{"ar":{"question":"«وقد يتم تنوع _______ في بعض الأحيان».","choices":["أنواع الأنسجة","المواد بين الخلوية","نواتج خلوية معينة","خلايا النسيج"],"answer_index":3,"topic_key":"nadia-ar-ch2-lec1-exam","bank_position":5},"en":{"question":"Sometimes, the ______ may vary.","choices":["types of tissues","intercellular substances","certain cellular products","tissue cells"],"answer_index":3,"topic_key":"nadia-en-ch2-lec1-exam","bank_position":5}},
{"ar":{"question":"ما القيمة الأساسية للتكاثر في البقاء مقارنة بالوظائف الحيوية الأخرى كالتنفس والهضم؟","choices":["التكاثر ضروري لبقاء الفرد نفسه، وإذا توقف يموت الفرد فوراً.","التكاثر يؤمّن بقاء النوع، بينما تؤمّن الوظائف الأخرى بقاء الفرد؛ لذلك لا يؤدي توقف التكاثر إلى موت الفرد، بل إلى انقراض النوع.","التكاثر يستهلك طاقة أقل بكثير من عمليتي الهضم والترشيح.","التكاثر يقتصر على أفراد محددين من النوع منذ الولادة حتى الموت من دون طاقة."],"answer_index":1,"topic_key":"nadia-ar-ch3-lec1-exam","bank_position":1},"en":{"question":"What is the fundamental value of reproduction for survival compared to other vital functions such as respiration and digestion?","choices":["Reproduction is essential for the survival of the individual itself; if it ceases, the individual dies immediately.","Reproduction ensures the survival of the species, whereas other functions ensure the survival of the individual; its cessation does not lead to the individual's death but rather to the extinction of the species.","Reproduction consumes far less energy than processes like digestion and filtration.","Reproduction is limited to specific individuals within the species from birth until death, without requiring energy."],"answer_index":1,"topic_key":"nadia-en-ch3-lec1-exam","bank_position":1}},
{"ar":{"question":"علل نصاً: يقع عاتق التكاثر في بعض الأنواع الحيوانية على عدد قليل من أفراد الجيل الواحد؟","choices":["لأن أغلب الأفراد تكون مصابة بالعقم الوراثي نتيجة الظروف البيئية.","كما في نحل العسل، إذ تكون الأغلبية الساحقة إناثاً عقيمة، وهي العاملات، بينما تقتصر الخصوبة على ملكة واحدة وعدد قليل من الذكور.","لأن الذكور تموت دائماً قبل نضج الأعضاء التناسلية في فصل الشتاء.","بسبب عدم توفر الغذاء الكافي لجميع الأفراد في الخلية الواحدة."],"answer_index":1,"topic_key":"nadia-ar-ch3-lec1-exam","bank_position":2},"en":{"question":"Explain—based on the study material—why the burden of reproduction in some animal species falls upon only a few individuals of a single generation?","choices":["Because most individuals suffer from genetic infertility due to environmental conditions.","As seen in honeybees, where the overwhelming majority are sterile females (workers), while fertility is limited to a single queen and a small number of males.","Because males always die before their reproductive organs mature during the winter season.","Due to the lack of sufficient food for all individuals within a single colony."],"answer_index":1,"topic_key":"nadia-en-ch3-lec1-exam","bank_position":2}},
{"ar":{"question":"ما النمطان الأساسيان اللذان يجسدهما التكاثر بنوعيه الجنسي واللاجنسي؟","choices":["تحويل المواد الكيميائية غير العضوية إلى مواد عضوية داخل الخلايا.","تحويل المواد الخام من البيئة المحيطة إلى النسل أو الخلايا الجنسية، ونقل المعلومات الوراثية (DNA) من الآباء إلى الأبناء.","السيطرة على عمليتي الانقسام المباشر وغير المباشر في خلايا الجسم.","إنتاج هرمونات النمو وتحفيز الغدد الصماء في الكائن الحي."],"answer_index":1,"topic_key":"nadia-ar-ch3-lec1-exam","bank_position":3},"en":{"question":"What are the fundamental patterns embodied by reproduction in both its sexual and asexual forms?","choices":["Converting inorganic chemical substances into organic substances within cells.","Converting raw materials from the surrounding environment into offspring or reproductive cells, and transmitting genetic information (DNA) from parents to offspring.","Controlling the processes of direct and indirect cell division within the body's cells.","Production of growth hormones and stimulation of endocrine glands in the organism."],"answer_index":1,"topic_key":"nadia-en-ch3-lec1-exam","bank_position":3}},
{"ar":{"question":"أي مما يلي يمثل طرائق من طرق التكاثر اللاجنسي (Asexual reproduction)؟","choices":["اندماج نواتي النطفة والبيضة لتكوين الزيجة.","الانقسام الثنائي، والتبرعم، وتكوين الأبواغ، والتكاثر الخضري.","الإخصاب الخلطي والإخصاب الذاتي في الكائنات الخنثية.","الانقسام الاختزالي الأول والثاني لتكوين الأمشاج."],"answer_index":1,"topic_key":"nadia-ar-ch3-lec1-exam","bank_position":4},"en":{"question":"Which of the following represents a method of asexual reproduction?","choices":["Fusion of sperm and egg nuclei to form a zygote.","Binary fission, budding, spore formation, and vegetative reproduction.","Cross-fertilization and self-fertilization in hermaphroditic organisms.","Meiotic divisions I and II to form gametes."],"answer_index":1,"topic_key":"nadia-en-ch3-lec1-exam","bank_position":4}},
{"ar":{"question":"ما الذي يميز التكاثر الجنسي (Sexual reproduction) من الناحية الوراثية؟","choices":["ينتج أفراداً مطابقة تماماً للأب الواحد من دون أي تغيير.","يشتمل على عمليات إخصاب وينتج تغايرات وراثية ذات أهمية كبيرة للتطور والتلاؤم مع البيئة.","يحدث من دون الحاجة إلى انقسام اختزالي أو تكوين أمشاج ذكرية وأنثوية.","يقتصر على الكائنات بدائية النواة مثل البكتيريا والطحالب."],"answer_index":1,"topic_key":"nadia-ar-ch3-lec1-exam","bank_position":5},"en":{"question":"What characterizes sexual reproduction from a genetic perspective?","choices":["It produces individuals that are genetically identical to a single parent, without any variation.","It involves fertilization processes and results in genetic variations that are significant for evolution and adaptation to the environment.","It occurs without the need for meiosis or the formation of male and female gametes.","It is limited only to prokaryotic organisms such as bacteria and algae."],"answer_index":1,"topic_key":"nadia-en-ch3-lec1-exam","bank_position":5}},
{"ar":{"question":"ما هي العملية الحيوية التي يُقصد بها التكوين الجنيني حسب نص كتاب الأحياء؟","choices":["عملية انقسام الخلايا بالانشطار الثنائي الطولي لإنتاج سلالات بكتيرية جديدة.","عملية نمو وتطور تكاثر الأحياء، والتي يتكون فيها الفرد الجديد من خلية واحدة هي البيضة المخصبة حتى يصبح كائناً كاملاً يشبه أبويه.","تحول المواد الكيميائية غير العضوية إلى سكريات معقدة داخل نسيج السويداء.","ظاهرة تعاقب الأجيال التي يمر فيها النبات بجيل جنسي وجيل لاجنسي مستقل."],"answer_index":1,"topic_key":"nadia-ar-ch4-lec1-exam","bank_position":1},"en":{"question":"According to the biology textbook, what biological process is referred to as \"embryonic development\"?","choices":["The process of cell division via longitudinal binary fission to produce new bacterial strains.","The process of growth and development in organisms, wherein a new individual forms from a single cell—the fertilized egg—and evolves into a complete organism resembling its parents.","The conversion of inorganic chemicals into complex sugars within the endosperm tissue.","The phenomenon of alternation of generations, in which the plant passes through both a sexual generation and an independent asexual generation."],"answer_index":1,"topic_key":"nadia-en-ch4-lec1-exam","bank_position":1}},
{"ar":{"question":"ما هو العلم الذي يبحث في دراسة مراحل التكوين الجنيني وتغيراتها الهيكلية؟","choices":["علم الأنسجة الخلوية (Histology).","علم الأجنة (Embryology).","علم الوراثة البشرية (Genetics).","علم البيئة والأيض الخلوي."],"answer_index":1,"topic_key":"nadia-ar-ch4-lec1-exam","bank_position":2},"en":{"question":"Which branch of science studies the stages of embryonic development and their structural changes?","choices":["Histology.","Embryology.","Human Genetics.","Ecology and Cellular Metabolism."],"answer_index":1,"topic_key":"nadia-en-ch4-lec1-exam","bank_position":2}},
{"ar":{"question":"علل نصاً من الكتاب: لا تقتصر عملية التكوين الجنيني على المراحل التي تقضيها داخل البيضة أو الرحم؟","choices":["لأن الكروموسومات الجينية تضاعف عددها بعد الولادة مباشرة لتصبح (4س).","لأن نمو الفرد يستمر بعد فقس البيضة أو بعد الولادة، حيث يمر بمراحل نمو ونضج متعاقبة حتى يصبح كائناً بالغاً ثم مسناً.","لكون الجسيمات الحالة تبدأ بعملية التحلل الذاتي للأنسجة الجنينية فوراً.","بسبب عدم قدرة الجنين على التنفس الخلوي الهوائي إلا بعد البلوغ."],"answer_index":1,"topic_key":"nadia-ar-ch4-lec1-exam","bank_position":3},"en":{"question":"Why is the process of embryonic development not limited to the stages spent inside the egg or the uterus?","choices":["Because the number of genetic chromosomes doubles immediately after birth to become (4n).","Because the individual's growth continues after hatching or birth, passing through successive stages of growth and maturation until becoming an adult and eventually an elderly organism.","Because lysosomes immediately begin the process of autolysis (self-digestion) of embryonic tissues.","Due to the embryo's inability to perform aerobic cellular respiration until after reaching puberty."],"answer_index":1,"topic_key":"nadia-en-ch4-lec1-exam","bank_position":3}},
{"ar":{"question":"ما هي أولى المراحل الأساسية والمشتركة التي ينطلق منها التكوين الجنيني في الأحياء متعددة الخلايا؟","choices":["تكوين أرومة البيضة وتلاشي الأجسام القطبية.","إنتاج الأمشاج (الحيوانات المنوية والبيوض) والتقاؤها بعملية الإخصاب لتكوين الزيجة (الزايجوت).","انقسام الخلايا الجرثومية اميتوزياً بدون صرف طاقة الـ ATP.","تكوين الثالوس الأولي الأخضر الحامل للأنثريديا."],"answer_index":1,"topic_key":"nadia-ar-ch4-lec1-exam","bank_position":4},"en":{"question":"What is the initial, fundamental, and common stage from which embryonic development begins in multicellular organisms?","choices":["Formation of the ootid and disintegration of the polar bodies.","Production of gametes (sperm and ova) and their union via fertilization to form the zygote.","Amitotic division of germ cells without the expenditure of ATP energy.","Formation of the green prothallus bearing the antheridia."],"answer_index":1,"topic_key":"nadia-en-ch4-lec1-exam","bank_position":4}},
{"ar":{"question":"ماذا تمثل \"الزيجة\" (البيضة المخصبة) من الناحية الوراثية والتطورية في بداية التكوين الجنيني؟","choices":["الطور المشيجي غير الناضج أحادي المجموعة الكروموسومية (1س).","بداية الكائن الحي الجديد، وتجسد نقطة الانطلاق لتكوين الملايين من الخلايا المتخصصة التي تشكل الأنسجة والأعضاء.","التركيب الضامر المقاوم للجفاف المحاط بمادة اللغنين الخشبية.","الخلية المعطية الذكرية التي تحتوي على عامل الخصوبة البلازميدي."],"answer_index":1,"topic_key":"nadia-ar-ch4-lec1-exam","bank_position":5},"en":{"question":"What does the \"zygote\" (fertilized egg) represent—genetically and developmentally—at the onset of embryonic development?","choices":["The immature haploid (1n) gametophyte stage.","The beginning of the new organism, representing the starting point for the formation of the millions of specialized cells that constitute tissues and organs.","The vestigial, drought-resistant structure surrounded by woody lignin.","The male donor cell containing the fertility plasmid factor."],"answer_index":1,"topic_key":"nadia-en-ch4-lec1-exam","bank_position":5}}
]
$noura_bank$::jsonb) WITH ORDINALITY AS pair(item, position)
ON CONFLICT (position) DO NOTHING;

CREATE OR REPLACE FUNCTION public._noura_contest_attempt_state(
  attempt public.noura_contest_attempts, current_time_at_server timestamptz
) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'server_now', current_time_at_server, 'attempt_id', attempt.id,
    'curriculum', attempt.curriculum, 'total_questions', jsonb_array_length(attempt.questions)
  ) || CASE
    WHEN attempt.completed_at IS NOT NULL OR attempt.deadline_at <= current_time_at_server THEN
      jsonb_build_object(
        'status', 'completed', 'score', attempt.score, 'timed_out', attempt.completed_at IS NULL,
        'elapsed_ms', floor(extract(epoch FROM (coalesce(attempt.completed_at, attempt.deadline_at) - attempt.started_at)) * 1000)::bigint
      )
    ELSE
      jsonb_build_object(
        'status', 'active', 'question_index', attempt.answered_count, 'deadline_at', attempt.deadline_at,
        'question', jsonb_build_object(
          'prompt', attempt.questions->attempt.answered_count->>'prompt',
          'choices', attempt.questions->attempt.answered_count->'choices'
        )
      )
  END;
$$;

CREATE OR REPLACE FUNCTION public.get_noura_contest_state() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller uuid := auth.uid();
  attempt public.noura_contest_attempts;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO attempt FROM public.noura_contest_attempts WHERE user_id = caller;
  IF FOUND THEN RETURN public._noura_contest_attempt_state(attempt, clock_timestamp()); END IF;

  RETURN jsonb_build_object(
    'status', 'registration', 'server_now', clock_timestamp(), 'total_questions', 20, 'duration_seconds', 600,
    'display_name', (
      SELECT nullif(btrim(profile.display_name), 'Student')
      FROM public.profiles profile WHERE profile.user_id = caller
    ),
    'telegram_username', (
      SELECT link.telegram_username FROM public.telegram_verifications link
      WHERE link.user_id = caller AND link.verified IS TRUE
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.start_noura_contest(
  _participant_name text, _telegram_username text, _curriculum text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller uuid := auth.uid();
  name_to_save text := btrim(regexp_replace(coalesce(_participant_name, ''), '[[:space:]]+', ' ', 'g'));
  handle_to_save text := lower(regexp_replace(btrim(coalesce(_telegram_username, '')), '^@', '') COLLATE "C");
  attempt public.noura_contest_attempts;
  quiz jsonb;
  start_time timestamptz;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO attempt FROM public.noura_contest_attempts WHERE user_id = caller;
  IF FOUND THEN RETURN public._noura_contest_attempt_state(attempt, clock_timestamp()); END IF;

  IF char_length(name_to_save) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'INVALID_PARTICIPANT_NAME'; END IF;
  IF handle_to_save COLLATE "C" !~ '^[a-z0-9_]{4,32}$' THEN RAISE EXCEPTION 'INVALID_TELEGRAM_USERNAME'; END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar', 'en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'prompt', q.item->>'question', 'choices', ordered.choices,
    'answer_index', array_position(ordered.original_positions, (q.item->>'answer_index')::integer + 1) - 1
  ) ORDER BY random())
  INTO quiz
  FROM (
    SELECT CASE WHEN _curriculum = 'ar' THEN ar ELSE en END AS item
    FROM public.noura_contest_questions
  ) q
  CROSS JOIN LATERAL (
    SELECT jsonb_agg(shuffled.choice ORDER BY shuffled.slot) AS choices,
      array_agg(shuffled.original_position ORDER BY shuffled.slot) AS original_positions
    FROM (
      SELECT choice, original_position::integer, row_number() OVER (ORDER BY random()) AS slot
      FROM jsonb_array_elements(q.item->'choices') WITH ORDINALITY AS bank(choice, original_position)
    ) shuffled
  ) ordered;

  IF coalesce(jsonb_array_length(quiz), 0) <> 20 THEN RAISE EXCEPTION 'CONTEST_UNAVAILABLE'; END IF;
  start_time := clock_timestamp();
  INSERT INTO public.noura_contest_attempts(user_id, participant_name, telegram_username, curriculum, questions, started_at, deadline_at)
  VALUES (caller, name_to_save, handle_to_save, _curriculum, quiz, start_time, start_time + interval '10 minutes')
  ON CONFLICT (user_id) DO NOTHING
  RETURNING * INTO attempt;
  IF NOT FOUND THEN
    SELECT * INTO STRICT attempt FROM public.noura_contest_attempts WHERE user_id = caller;
  END IF;

  RETURN public._noura_contest_attempt_state(attempt, clock_timestamp());
END;
$$;

CREATE OR REPLACE FUNCTION public.answer_noura_contest(
  _attempt_id uuid, _question_index integer, _choice integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller uuid := auth.uid();
  attempt public.noura_contest_attempts;
  answered_at timestamptz;
  correct integer;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO attempt FROM public.noura_contest_attempts
  WHERE id = _attempt_id AND user_id = caller FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;

  answered_at := clock_timestamp();
  -- A retry or out-of-date client receives the current question without grading twice.
  IF attempt.completed_at IS NOT NULL OR answered_at >= attempt.deadline_at
     OR _question_index IS DISTINCT FROM attempt.answered_count THEN
    RETURN public._noura_contest_attempt_state(attempt, answered_at);
  END IF;

  IF _choice IS NULL OR _choice NOT BETWEEN 0 AND 3 THEN RAISE EXCEPTION 'INVALID_CHOICE'; END IF;
  correct := (attempt.questions->attempt.answered_count->>'answer_index')::integer;
  UPDATE public.noura_contest_attempts
  SET answered_count = attempt.answered_count + 1,
    score = attempt.score + CASE WHEN _choice = correct THEN 1 ELSE 0 END,
    completed_at = CASE WHEN attempt.answered_count + 1 = jsonb_array_length(attempt.questions) THEN answered_at END
  WHERE id = attempt.id RETURNING * INTO attempt;

  RETURN public._noura_contest_attempt_state(attempt, answered_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_noura_contest_leaderboard()
RETURNS TABLE(place bigint, display_name text, curriculum text, score integer, elapsed_ms bigint, is_me boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  RETURN QUERY
  WITH finished AS (
    SELECT a.user_id, a.curriculum, a.score, a.started_at,
      floor(extract(epoch FROM (coalesce(a.completed_at, a.deadline_at) - a.started_at)) * 1000)::bigint AS elapsed_ms
    FROM public.noura_contest_attempts a
    WHERE a.completed_at IS NOT NULL OR a.deadline_at <= statement_timestamp()
  ), ranked AS (
    SELECT f.*, rank() OVER (ORDER BY f.score DESC, f.elapsed_ms) AS place
    FROM finished f
  )
  SELECT r.place, coalesce(nullif(btrim(p.display_name), ''), 'Student'), r.curriculum, r.score, r.elapsed_ms, r.user_id = auth.uid()
  FROM ranked r
  LEFT JOIN public.profiles p ON p.user_id = r.user_id
  WHERE r.place <= 50 OR r.user_id = auth.uid()
  ORDER BY r.place, r.started_at, r.user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_noura_contest_participants(
  _search text DEFAULT '', _offset integer DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller uuid := auth.uid();
  query text := lower(left(btrim(coalesce(_search, '')), 80));
BEGIN
  -- Match the owner-only sections in the existing admin dashboard.
  IF caller IS NULL OR public.has_role(caller, 'admin'::public.app_role) IS DISTINCT FROM true
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = caller AND lower(btrim(email)) = 'majs11@gmail.com') THEN
    RAISE EXCEPTION 'ADMIN_REQUIRED';
  END IF;

  RETURN (
    WITH matching AS (
      SELECT a.id, a.participant_name, a.telegram_username, a.curriculum, a.started_at, a.score,
        CASE
          WHEN a.completed_at IS NOT NULL THEN 'completed'
          WHEN a.deadline_at <= statement_timestamp() THEN 'timed_out'
          ELSE 'active'
        END AS status
      FROM public.noura_contest_attempts a
      WHERE query = '' OR strpos(lower(a.participant_name), query) > 0
        OR strpos('@' || a.telegram_username, query) > 0
    ), page AS (
      SELECT * FROM matching ORDER BY started_at DESC, id DESC LIMIT 50 OFFSET greatest(coalesce(_offset, 0), 0)
    )
    SELECT jsonb_build_object(
      'total', (SELECT count(*) FROM matching),
      'participants', coalesce(jsonb_agg(to_jsonb(page) ORDER BY page.started_at DESC, page.id DESC), '[]'::jsonb)
    )
    FROM page
  );
END;
$$;

REVOKE ALL ON FUNCTION public._noura_contest_attempt_state(public.noura_contest_attempts, timestamptz)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_noura_contest_state(), public.start_noura_contest(text, text, text),
  public.answer_noura_contest(uuid, integer, integer), public.get_noura_contest_leaderboard(),
  public.admin_noura_contest_participants(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_noura_contest_state(), public.start_noura_contest(text, text, text),
  public.answer_noura_contest(uuid, integer, integer), public.get_noura_contest_leaderboard(),
  public.admin_noura_contest_participants(text, integer) TO authenticated;
