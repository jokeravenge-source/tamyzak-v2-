-- Creates one UNPUBLISHED pilot draft from the existing English Biology Chapter 3 MCQ bank.
-- Explicit values below are verification baselines; INSERT uses exact live rows, not alternative questions.
do $quiz_seed$
declare
  item jsonb;
  bank public.teacher_topic_mcqs%rowtype;
  question jsonb;
  matches integer;
  snapshot jsonb := '[]'::jsonb;
begin
  for item in select value from jsonb_array_elements($verified$[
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
]$verified$::jsonb) loop
    select count(*) into matches from public.teacher_topic_mcqs
    where teacher_id='nadia-al-nuaimy' and topic_key=item->>'topic';
    if matches <> 1 then raise exception 'Expected one English Biology MCQ row for %; found %',item->>'topic',matches; end if;
    select * into strict bank from public.teacher_topic_mcqs
    where teacher_id='nadia-al-nuaimy' and topic_key=item->>'topic';
    question := bank.questions->((item->>'ordinal')::integer);
    if bank.title is distinct from item->>'title'
      or question->'question' is distinct from item->'stem'
      or question->'choices' is distinct from item->'options'
      or question->'answer_index' is distinct from item->'correct'
      then raise exception 'Verified source bank question changed: % item %',item->>'topic',item->>'ordinal'; end if;
    snapshot := snapshot || jsonb_build_array(jsonb_build_object(
      'source',bank.id::text || ':' || (item->>'ordinal'),
      'stem',question->'question','options',question->'choices','correct',question->'answer_index',
      'shuffle_options',true
    ));
  end loop;
  if jsonb_array_length(snapshot)<>15 then raise exception 'Cannot stage incomplete English Biology draft'; end if;
  insert into public.telegram_quiz_rounds(slug,title,questions,question_count,attempt_seconds,status)
  values ('bio_en_ch3_01','تحدّي تميّزك | Biology Chapter 3 (English)',snapshot,15,900,'draft');
  insert into public.telegram_quiz_rounds(slug,title,questions,question_count,attempt_seconds,status,test_only)
  values ('bio_en_ch3_01_test','اختبار خاص | Biology Chapter 3 (English)',snapshot,15,900,'draft',true);
end
$quiz_seed$;
