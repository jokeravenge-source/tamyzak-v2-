-- Keep existing attempts and allow each account one entry in the approved round.
ALTER TABLE public.noura_contest_attempts
  ADD COLUMN IF NOT EXISTS question_set smallint NOT NULL DEFAULT 1;
ALTER TABLE public.noura_contest_attempts
  DROP CONSTRAINT IF EXISTS noura_contest_attempts_user_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS noura_contest_attempts_question_set_user_idx
  ON public.noura_contest_attempts (question_set, user_id);

-- The twenty approved Arabic and English biology questions on Chapter 2: Tissues.
INSERT INTO public.noura_contest_questions(position, ar, en)
SELECT pair.position, pair.item->'ar', pair.item->'en'
FROM jsonb_array_elements($noura_chapter2$
[
{"ar":{"question":"النسيج: «هو مجموعة من _______ بالإضافة إلى نواتج خلوية معينة تخصصت لأداء وظيفة معينة».","choices":["الخلايا المتماثلة","خلايا النسيج","الخلايا المتخصصة","الكائنات وحيدة الخلية"],"answer_index":0,"topic_key":"nadia-ar-ch2-lec1-exam","bank_position":1},"en":{"question":"A tissue is a group of ______, together with certain cellular products, specialized to perform a specific function.","choices":["similar cells","tissue cells","specialized cells","unicellular organisms"],"answer_index":0,"topic_key":"nadia-en-ch2-lec1-exam","bank_position":1}},
{"ar":{"question":"ما وظيفة النسيج المرستيمي الجانبي؟","choices":["استطالة السلاميات في النبات.","إعادة النمو السريع في الأوراق الناضجة.","النمو الثانوي والتثخن في النباتات.","النمو في قمم الجذور والسيقان."],"answer_index":2,"topic_key":"nadia-ar-ch2-lec2-exam","bank_position":4},"en":{"question":"What is the function of lateral meristematic tissue?","choices":["Elongation of plant internodes.","Rapid regrowth of mature leaves.","Secondary growth and thickening in plants.","Growth at the tips of roots and stems."],"answer_index":2,"topic_key":"nadia-en-ch2-lec2-exam","bank_position":4}},
{"ar":{"question":"علّل: من وظائف النسيج البرنكيمي التهوية.","choices":["لاحتوائه على عدة مسافات بينية بين خلايا هذا النسيج.","بسبب تغلظ جدرانها.","بسبب وجود فجوات عصارية كبيرة تعمل على خزن الغذاء وتوصيله.","لاحتوائها على بلاستيدات خضر."],"answer_index":0,"topic_key":"nadia-ar-ch2-lec3-exam","bank_position":6},"en":{"question":"Why is ventilation one of the functions of parenchyma tissue?","choices":["Because many intercellular spaces occur between its cells.","Because its walls are thickened.","Because large sap vacuoles store and transport food.","Because it contains chloroplasts."],"answer_index":0,"topic_key":"nadia-en-ch2-lec3-exam","bank_position":6}},
{"ar":{"question":"ما ميزة خلايا النسيج الكولنكيمي؟","choices":["خلايا ميتة ذات جدران متغلظة لاحتوائها على الخشبين أو اللكنين.","خلايا حية متطاولة وجدرانها متغلظة بشكل غير منتظم.","خلايا حية رقيقة الجدران، تكون كروية الشكل أو مضلعة.","تكون طويلة ومدببة النهايات، وتوجد منفردة أو بشكل حزم."],"answer_index":1,"topic_key":"nadia-ar-ch2-lec3-exam","bank_position":10},"en":{"question":"What characterizes collenchyma cells?","choices":["Dead cells with thickened walls containing lignin.","Living, elongated cells with irregularly thickened walls.","Living, thin-walled cells that are spherical or polygonal.","Long cells with pointed ends, found singly or in bundles."],"answer_index":1,"topic_key":"nadia-en-ch2-lec3-exam","bank_position":10}},
{"ar":{"question":"ما أنواع الخلايا السكلرنكيمية؟","choices":["الألياف والخلايا الصخرية.","الخلايا البرنكيمية والخلايا الكولنكيمية.","الخشب واللحاء الثانويان.","الكامبيوم الوعائي والكامبيوم الفليني."],"answer_index":0,"topic_key":"nadia-ar-ch2-lec4-exam","bank_position":4},"en":{"question":"What are the types of sclerenchyma cells?","choices":["Fibers and sclereids.","Parenchyma and collenchyma cells.","Secondary xylem and phloem.","Vascular cambium and cork cambium."],"answer_index":0,"topic_key":"nadia-en-ch2-lec4-exam","bank_position":4}},
{"ar":{"question":"تتم السيطرة على تبادل الغازات في نسيج البشرة من خلال:","choices":["الخلايا الكلورنكيمية.","أزواج من الخلايا الحارسة.","الخلايا المرافقة.","الخلايا الصخرية."],"answer_index":1,"topic_key":"nadia-ar-ch2-lec5-exam","bank_position":6},"en":{"question":"Gas exchange in epidermal tissue is regulated through:","choices":["chlorenchyma cells.","pairs of guard cells.","companion cells.","sclereids."],"answer_index":1,"topic_key":"nadia-en-ch2-lec5-exam","bank_position":6}},
{"ar":{"question":"بِمَ تتميز القصيبات عن الأوعية الخشبية؟","choices":["بخلاياها المسطحة والمتراصة.","بوجود فجوة عصارية كبيرة.","بشكلها الكروي أو المضلع.","بنهاياتها المدببة."],"answer_index":3,"topic_key":"nadia-ar-ch2-lec6-exam","bank_position":8},"en":{"question":"How do tracheids differ from xylem vessels?","choices":["Their flattened, closely packed cells.","Their large sap vacuole.","Their spherical or polygonal shape.","Their pointed ends."],"answer_index":3,"topic_key":"nadia-en-ch2-lec6-exam","bank_position":8}},
{"ar":{"question":"أي زوج من الآتي يدخل ضمن تركيب نسيج اللحاء؟","choices":["الكامبيوم الوعائي والكامبيوم الفليني.","الأوعية الخشبية والقصيبات.","ألياف الخشب وبرنكيما الخشب.","الأنابيب المنخلية والخلايا المرافقة."],"answer_index":3,"topic_key":"nadia-ar-ch2-lec7-exam","bank_position":7},"en":{"question":"Which pair is part of phloem tissue?","choices":["Vascular cambium and cork cambium.","Xylem vessels and tracheids.","Xylem fibers and xylem parenchyma.","Sieve tubes and companion cells."],"answer_index":3,"topic_key":"nadia-en-ch2-lec7-exam","bank_position":7}},
{"ar":{"question":"أي اختيار يجمع وظائف النسيج الظهاري؟","choices":["الحماية والسيطرة على تبادل الغازات وامتصاص الماء.","نقل الماء والغذاء داخل جسم النبات فضلًا عن الإسناد والدعم.","يغطي سطح الجسم، ويبطن التجاويف الجسمية، ويكوّن الغدد.","التهوية وخزن الغذاء وتوصيله."],"answer_index":2,"topic_key":"nadia-ar-ch2-lec8-exam","bank_position":5},"en":{"question":"Which option lists the functions of epithelial tissue?","choices":["Protection, regulation of gas exchange, and water absorption.","Transport of water and food in plants, as well as support.","Covers the body surface, lines body cavities, and forms glands.","Ventilation and food storage and transport."],"answer_index":2,"topic_key":"nadia-en-ch2-lec8-exam","bank_position":5}},
{"ar":{"question":"أيّ وظيفتين ترتبطان بالنسيج الحرشفي البسيط؟","choices":["الترشيح وتكوين الغدد.","الانتشار والترشيح.","تغطية سطح الجسم وتكوين الغدد.","الانتشار وتكوين الغدد."],"answer_index":1,"topic_key":"nadia-ar-ch2-lec9-exam","bank_position":5},"en":{"question":"Which two functions are associated with simple squamous epithelium?","choices":["Filtration and gland formation.","Diffusion and filtration.","Covering the body surface and gland formation.","Diffusion and gland formation."],"answer_index":1,"topic_key":"nadia-en-ch2-lec9-exam","bank_position":5}},
{"ar":{"question":"عند فحص نسيج، ظهرت خلاياه مربعة في مقاطعها ونواها كروية مركزية الموقع. أيّ موقع يتفق مع هذه الصفات؟","choices":["جسيمات ملبيكي.","بطانة الأوعية الدموية.","بطانة نبيبات الكلية.","بطانة حويصلات الرئة."],"answer_index":2,"topic_key":"nadia-ar-ch2-lec10-exam","bank_position":5},"en":{"question":"A tissue has cells that appear square in section with spherical, centrally located nuclei. Which location agrees with these features?","choices":["Malpighian corpuscles.","Lining of blood vessels.","Lining of kidney tubules.","Lining of pulmonary alveoli."],"answer_index":2,"topic_key":"nadia-en-ch2-lec10-exam","bank_position":5}},
{"ar":{"question":"أيّ اقتران بين النسيج وموقعه صحيح؟","choices":["العمودي البسيط — بطانة نبيبات الكلية.","العمودي البسيط — بطانة الأمعاء وبعض الغدد.","العمودي البسيط — بطانة الأوعية الدموية.","العمودي البسيط — بطانة حويصلات الرئة."],"answer_index":1,"topic_key":"nadia-ar-ch2-lec11-exam","bank_position":3},"en":{"question":"Which tissue–location pairing is correct?","choices":["Simple columnar — lining of kidney tubules.","Simple columnar — lining of the intestine and some glands.","Simple columnar — lining of blood vessels.","Simple columnar — lining of pulmonary alveoli."],"answer_index":1,"topic_key":"nadia-en-ch2-lec11-exam","bank_position":3}},
{"ar":{"question":"ما سبب ظهور النسيج الظهاري العمودي المطبق الكاذب وكأنه مكوّن من عدة طبقات؟","choices":["وقوع أنوية جميع خلاياه في مستوى واحد.","استناد خلاياه إلى أغشية قاعدية متعددة.","وقوع أنوية خلاياه في مستويات مختلفة.","وجود الأهداب على السطح الحر لخلاياه."],"answer_index":2,"topic_key":"nadia-ar-ch2-lec12-exam","bank_position":1},"en":{"question":"Why does pseudostratified columnar epithelium appear to have several layers?","choices":["All its cell nuclei lie at one level.","Its cells rest on several basement membranes.","Its cell nuclei lie at different levels.","Cilia occur on its free surface."],"answer_index":2,"topic_key":"nadia-en-ch2-lec12-exam","bank_position":1}},
{"ar":{"question":"ما صفات خلايا الطبقة السطحية في النسيج الظهاري المتحول؟","choices":["صغيرة مظلية الشكل، تحوي نواة واحدة أو نواتين.","كبيرة مكعبة الشكل، تحوي نواة واحدة أو نواتين.","كبيرة مظلية الشكل، تحوي نواة واحدة أو نواتين.","صغيرة متعددة السطوح، تحوي نواة واحدة أو نواتين."],"answer_index":2,"topic_key":"nadia-ar-ch2-lec16-exam","bank_position":2},"en":{"question":"What characterizes the superficial cells of transitional epithelium?","choices":["Small umbrella-shaped cells with one or two nuclei.","Large cuboidal cells with one or two nuclei.","Large umbrella-shaped cells with one or two nuclei.","Small polyhedral cells with one or two nuclei."],"answer_index":2,"topic_key":"nadia-en-ch2-lec16-exam","bank_position":2}},
{"ar":{"question":"ما وظيفة الأرومة الليفية؟","choices":["حماية الفرد من فقدان الحرارة.","خزن الدهون لتوليد الطاقة.","التهام الجزيئات الغريبة ضمن النسيج.","تكوين جميع أنواع الألياف في النسيج الضام."],"answer_index":3,"topic_key":"nadia-ar-ch2-lec17-exam","bank_position":9},"en":{"question":"What is the function of fibroblasts?","choices":["Protect the individual from heat loss.","Store fat for energy production.","Engulf foreign particles within tissue.","Form all types of connective-tissue fibers."],"answer_index":3,"topic_key":"nadia-en-ch2-lec17-exam","bank_position":9}},
{"ar":{"question":"ما الصفة المميزة للمادة الكروماتينية في نواة الخلية البلازمية؟","choices":["تترتب شعاعيًا بما يشبه وجه الساعة أو عجلة العربة، وتكون النواة لا مركزية الموقع.","تترتب شعاعيًا في نواة لا مركزية، ويكون سايتوبلازم الخلية حبيبيًا.","تترتب شعاعيًا في نواة مركزية، بما يشبه وجه الساعة.","تترتب شعاعيًا بما يشبه عجلة العربة، وتكون النواة مسطحة محيطية الموقع."],"answer_index":0,"topic_key":"nadia-ar-ch2-lec18-exam","bank_position":6},"en":{"question":"What distinguishes chromatin in the plasma-cell nucleus?","choices":["Radially arranged like a clock face or cartwheel, with an eccentric nucleus.","Radially arranged in an eccentric nucleus, with granular cytoplasm.","Radially arranged in a central nucleus like a clock face.","Radially arranged like a cartwheel, with a flattened peripheral nucleus."],"answer_index":0,"topic_key":"nadia-en-ch2-lec18-exam","bank_position":6}},
{"ar":{"question":"أيّ مقارنة بين الألياف البيضاء والصفراء صحيحة؟","choices":["البيضاء مرنة، والصفراء قوية وغير مرنة.","البيضاء قوية وغير مرنة، والصفراء مرنة وليست بقوة البيضاء.","البيضاء والصفراء متساويتان في القوة والمرونة.","البيضاء أقل قوة من الصفراء، وكلتاهما غير مرنة."],"answer_index":1,"topic_key":"nadia-ar-ch2-lec19-exam","bank_position":6},"en":{"question":"Which comparison between white and yellow fibers is correct?","choices":["White fibers are elastic; yellow fibers are strong and inelastic.","White fibers are strong and inelastic; yellow fibers are elastic and weaker than white fibers.","Both are equal in strength and elasticity.","White fibers are weaker than yellow fibers, and both are inelastic."],"answer_index":1,"topic_key":"nadia-en-ch2-lec19-exam","bank_position":6}},
{"ar":{"question":"كيف يكون ترتيب الألياف في النسيج الضام الغراوي الكثيف؟","choices":["غير منتظم في الأوتار وأدمة الجلد.","منتظمًا في الأوتار وأدمة الجلد.","غير منتظم في الأوتار ومنتظمًا في أدمة الجلد.","منتظمًا في الأوتار وغير منتظم في أدمة الجلد."],"answer_index":3,"topic_key":"nadia-ar-ch2-lec22-exam","bank_position":4},"en":{"question":"How are fibers arranged in dense collagenous connective tissue?","choices":["Irregular in tendons and dermis.","Regular in tendons and dermis.","Irregular in tendons and regular in the dermis.","Regular in tendons and irregular in the dermis."],"answer_index":3,"topic_key":"nadia-en-ch2-lec22-exam","bank_position":4}},
{"ar":{"question":"ما نوع الغضروف الموجود في الأقراص بين الفقرات، وما الألياف السائدة فيه؟","choices":["غضروف ليفي أبيض — الألياف البيض.","غضروف شفاف — الألياف البيض قليلة الكثافة.","غضروف ليفي أبيض — الألياف المرنة.","غضروف مطاط — الألياف المرنة."],"answer_index":0,"topic_key":"nadia-ar-ch2-lec23-exam","bank_position":9},"en":{"question":"Which cartilage occurs in intervertebral discs, and which fibers predominate?","choices":["White fibrocartilage — white fibers.","Hyaline cartilage — low-density white fibers.","White fibrocartilage — elastic fibers.","Elastic cartilage — elastic fibers."],"answer_index":0,"topic_key":"nadia-en-ch2-lec23-exam","bank_position":9}},
{"ar":{"question":"أيّ مقارنة بين قناة هافرس وقناة فولكمان صحيحة؟","choices":["قناة هافرس مستعرضة، بينما قناة فولكمان مركزية طولية.","تترتب الصفائح حول القناتين بشكل دوائر متحدة المركز.","تمر الأوعية الدموية والأعصاب في قناة فولكمان فقط.","قناة هافرس مركزية طولية، بينما قناة فولكمان مستعرضة."],"answer_index":3,"topic_key":"nadia-ar-ch2-lec24-exam","bank_position":11},"en":{"question":"Which comparison between Haversian and Volkmann canals is correct?","choices":["Haversian canal is transverse; Volkmann canal is central and longitudinal.","Lamellae are concentrically arranged around both canals.","Blood vessels and nerves pass only through Volkmann canals.","Haversian canal is central and longitudinal; Volkmann canal is transverse."],"answer_index":3,"topic_key":"nadia-en-ch2-lec24-exam","bank_position":11}}
]
$noura_chapter2$::jsonb) WITH ORDINALITY AS pair(item, position)
ON CONFLICT (position) DO UPDATE SET ar = excluded.ar, en = excluded.en;

CREATE OR REPLACE FUNCTION public._noura_contest_round()
RETURNS TABLE(question_set smallint, closes_at timestamptz)
LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
  SELECT 2::smallint, timestamptz '2026-12-11 20:30:00+03';
$$;

CREATE OR REPLACE FUNCTION public._noura_contest_attempt_state(
  attempt public.noura_contest_attempts, current_time_at_server timestamptz
) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'server_now', current_time_at_server, 'attempt_id', attempt.id,
    'curriculum', attempt.curriculum, 'total_questions', jsonb_array_length(attempt.questions),
    'closes_at', schedule.closes_at
  ) || CASE
    WHEN attempt.completed_at IS NOT NULL OR cutoff.finish_at <= current_time_at_server THEN
      jsonb_build_object(
        'status', 'completed', 'score', attempt.score, 'timed_out', attempt.completed_at IS NULL,
        'elapsed_ms', floor(extract(epoch FROM (coalesce(attempt.completed_at, cutoff.finish_at) - attempt.started_at)) * 1000)::bigint
      )
    ELSE (
      SELECT jsonb_build_object(
        'status', 'active', 'question_index', q.question_index,
        'deadline_at', least(q.question_deadline_at, schedule.closes_at),
        'seconds_per_question', attempt.seconds_per_question,
        'question', jsonb_build_object(
          'prompt', attempt.questions->q.question_index->>'prompt',
          'choices', attempt.questions->q.question_index->'choices'
        )
      )
      FROM public._noura_contest_current_question(attempt, current_time_at_server) q
    )
  END
  FROM public._noura_contest_round() schedule
  CROSS JOIN LATERAL (SELECT least(attempt.deadline_at, schedule.closes_at) AS finish_at) cutoff;
$$;

CREATE OR REPLACE FUNCTION public.get_noura_contest_state() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller uuid := auth.uid();
  attempt public.noura_contest_attempts;
  schedule record;
  checked_at timestamptz;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO STRICT schedule FROM public._noura_contest_round();
  SELECT a.* INTO attempt FROM public.noura_contest_attempts a
  WHERE a.user_id = caller AND a.question_set = schedule.question_set;
  checked_at := clock_timestamp();
  IF FOUND THEN RETURN public._noura_contest_attempt_state(attempt, checked_at); END IF;

  IF checked_at >= schedule.closes_at THEN
    RETURN jsonb_build_object('status', 'closed', 'server_now', checked_at, 'total_questions', 20, 'closes_at', schedule.closes_at);
  END IF;

  RETURN jsonb_build_object(
    'status', 'registration', 'server_now', checked_at, 'total_questions', 20,
    'duration_seconds', 1200, 'seconds_per_question', 60, 'closes_at', schedule.closes_at,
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
  schedule record;
  quiz jsonb;
  start_time timestamptz;
  seconds_per_question constant integer := 60;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO STRICT schedule FROM public._noura_contest_round();
  SELECT a.* INTO attempt FROM public.noura_contest_attempts a
  WHERE a.user_id = caller AND a.question_set = schedule.question_set;
  IF FOUND THEN RETURN public._noura_contest_attempt_state(attempt, clock_timestamp()); END IF;
  IF clock_timestamp() >= schedule.closes_at THEN RETURN public.get_noura_contest_state(); END IF;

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
    FROM public.noura_contest_questions WHERE position BETWEEN 1 AND 20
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
  IF start_time >= schedule.closes_at THEN RETURN public.get_noura_contest_state(); END IF;
  INSERT INTO public.noura_contest_attempts(
    user_id, participant_name, telegram_username, curriculum, questions, started_at, deadline_at, seconds_per_question, question_set
  ) VALUES (
    caller, name_to_save, handle_to_save, _curriculum, quiz, start_time,
    start_time + jsonb_array_length(quiz) * make_interval(secs => seconds_per_question), seconds_per_question, schedule.question_set
  )
  ON CONFLICT (user_id, question_set) DO NOTHING
  RETURNING * INTO attempt;
  IF NOT FOUND THEN
    SELECT a.* INTO STRICT attempt FROM public.noura_contest_attempts a
    WHERE a.user_id = caller AND a.question_set = schedule.question_set;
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
  schedule record;
  answered_at timestamptz;
  current_index integer;
  remaining_questions integer;
  correct integer;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO STRICT schedule FROM public._noura_contest_round();
  SELECT a.* INTO attempt FROM public.noura_contest_attempts a
  WHERE a.id = _attempt_id AND a.user_id = caller FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
  IF attempt.question_set <> schedule.question_set THEN RETURN public.get_noura_contest_state(); END IF;

  answered_at := clock_timestamp();
  IF attempt.completed_at IS NOT NULL OR answered_at >= least(attempt.deadline_at, schedule.closes_at) THEN
    RETURN public._noura_contest_attempt_state(attempt, answered_at);
  END IF;

  -- The closing time caps the displayed countdown, while fixed question slots
  -- keep their original ordering and duration when calculating the index.
  SELECT q.question_index INTO current_index
  FROM public._noura_contest_current_question(attempt, answered_at) q;
  IF _question_index IS DISTINCT FROM current_index THEN
    RETURN public._noura_contest_attempt_state(attempt, answered_at);
  END IF;

  IF _choice IS NULL OR _choice NOT BETWEEN 0 AND 3 THEN RAISE EXCEPTION 'INVALID_CHOICE'; END IF;
  correct := (attempt.questions->current_index->>'answer_index')::integer;
  remaining_questions := jsonb_array_length(attempt.questions) - current_index - 1;
  UPDATE public.noura_contest_attempts
  SET answered_count = current_index + 1,
    score = attempt.score + CASE WHEN _choice = correct THEN 1 ELSE 0 END,
    completed_at = CASE WHEN remaining_questions = 0 THEN answered_at END,
    deadline_at = CASE WHEN remaining_questions > 0
      THEN answered_at + remaining_questions * make_interval(secs => attempt.seconds_per_question)
      ELSE attempt.deadline_at END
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
      floor(extract(epoch FROM (coalesce(a.completed_at, cutoff.finish_at) - a.started_at)) * 1000)::bigint AS elapsed_ms
    FROM public.noura_contest_attempts a
    JOIN public._noura_contest_round() schedule ON a.question_set = schedule.question_set
    CROSS JOIN LATERAL (SELECT least(a.deadline_at, schedule.closes_at) AS finish_at) cutoff
    WHERE a.completed_at IS NOT NULL OR cutoff.finish_at <= statement_timestamp()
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
  IF caller IS NULL OR public.has_role(caller, 'admin'::public.app_role) IS DISTINCT FROM true
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = caller AND lower(btrim(email)) = 'majs11@gmail.com') THEN
    RAISE EXCEPTION 'ADMIN_REQUIRED';
  END IF;

  RETURN (
    WITH matching AS (
      SELECT a.id, a.participant_name, a.telegram_username, a.curriculum, a.started_at, a.score,
        CASE
          WHEN a.completed_at IS NOT NULL THEN 'completed'
          WHEN least(a.deadline_at, schedule.closes_at) <= statement_timestamp() THEN 'timed_out'
          ELSE 'active'
        END AS status
      FROM public.noura_contest_attempts a
      JOIN public._noura_contest_round() schedule ON a.question_set = schedule.question_set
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

REVOKE ALL ON FUNCTION public._noura_contest_round() FROM PUBLIC, anon, authenticated;
