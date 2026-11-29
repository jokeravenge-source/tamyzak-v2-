-- Ahmed Al-Nadawi chemistry Chapter 3; independent of Mohammed's closed contest.
-- Source: Chapter_3_Theory_MCQs_AR_EN.pdf, pp. 1–7, supplied for this competition.
CREATE TABLE public.ahmed_nadawi_contest_questions (
  id text PRIMARY KEY,
  item jsonb NOT NULL
);
CREATE TABLE public.ahmed_nadawi_contest_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  curriculum text NOT NULL CHECK (curriculum IN ('ar','en')),
  items jsonb NOT NULL CHECK (jsonb_array_length(items) = 17),
  started_at timestamptz NOT NULL,
  question_started_at timestamptz NOT NULL,
  question_index integer NOT NULL DEFAULT 0 CHECK (question_index BETWEEN 0 AND 17),
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  score integer NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 17),
  completed_at timestamptz,
  elapsed_ms bigint CHECK (elapsed_ms >= 0)
);
CREATE INDEX ahmed_nadawi_contest_rankings_idx ON public.ahmed_nadawi_contest_attempts
  (score DESC, elapsed_ms ASC, completed_at ASC) WHERE completed_at IS NOT NULL;
ALTER TABLE public.ahmed_nadawi_contest_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ahmed_nadawi_contest_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ahmed_nadawi_contest_questions, public.ahmed_nadawi_contest_attempts FROM PUBLIC, anon, authenticated;
INSERT INTO public.ahmed_nadawi_contest_questions(id,item) SELECT value->>'id',value FROM jsonb_array_elements($ahmed_bank$[{"id":"en-1","curriculum":"en","kind":"mcq","prompt":"Gram solubility is defined as the number of grams of a substance dissolved in:","choices":["1 mL of its saturated solution","1 L of its unsaturated solution","1 L of its saturated solution","1 L of its supersaturated solution"],"word_bank":[],"answer_key":{"correct":"1 L of its saturated solution"}},{"id":"en-2","curriculum":"en","kind":"mcq","prompt":"What is the unit of gram solubility?","choices":["g/L","mol/L","g/mol","mol/g"],"word_bank":[],"answer_key":{"correct":"g/L"}},{"id":"en-3","curriculum":"en","kind":"mcq","prompt":"Strong electrolytes produce solutions of high electrical conductivity because they:","choices":["Dissociate slightly in water","Remain as neutral molecules","React to form non-electrolytes","Dissociate completely or almost completely into ions"],"word_bank":[],"answer_key":{"correct":"Dissociate completely or almost completely into ions"}},{"id":"en-4","curriculum":"en","kind":"mcq","prompt":"Which of the following groups contains only strong electrolytes?","choices":["HCl, CH₃COOH, NaCl","HCl, NaCl, H₂SO₄","NaCl, CH₃OH, H₂SO₄","CH₃COOH, HCl, CH₃OH"],"word_bank":[],"answer_key":{"correct":"HCl, NaCl, H₂SO₄"}},{"id":"en-5","curriculum":"en","kind":"mcq","prompt":"An aqueous solution is a homogeneous mixture in which:","choices":["Water acts as the solvent","Water must act as the solute","Methyl alcohol acts as the solvent","The solute remains undissolved"],"word_bank":[],"answer_key":{"correct":"Water acts as the solvent"}},{"id":"en-6","curriculum":"en","kind":"mcq","prompt":"Which of the following is a correct composition of a buffer solution?","choices":["A strong acid and its salt","A strong base and its salt","A weak base and its salt","A strong acid and a strong base"],"word_bank":[],"answer_key":{"correct":"A weak base and its salt"}},{"id":"en-7","curriculum":"en","kind":"mcq","prompt":"The main characteristic of a buffer solution is its ability to:","choices":["Increase pH whenever an acid is added","Resist pH changes when small amounts of strong acid or base are added","Maintain a pH of exactly 7","Decrease pH whenever a base is added"],"word_bank":[],"answer_key":{"correct":"Resist pH changes when small amounts of strong acid or base are added"}},{"id":"en-8","curriculum":"en","kind":"mcq","prompt":"According to Bronsted–Lowry theory, a base is a substance that:","choices":["Donates a proton to form its conjugate base","Accepts a proton to form its conjugate base","Donates a proton to form its conjugate acid","Accepts a proton to form its conjugate acid"],"word_bank":[],"answer_key":{"correct":"Accepts a proton to form its conjugate acid"}},{"id":"en-9","curriculum":"en","kind":"mcq","prompt":"A Bronsted–Lowry base can exist as:","choices":["A neutral species, positive ion or negative ion","A negative ion only","A neutral species only","A positive ion only"],"word_bank":[],"answer_key":{"correct":"A neutral species, positive ion or negative ion"}},{"id":"en-10","curriculum":"en","kind":"mcq","prompt":"According to the definition in the model answers, solvolysis means:","choices":["Precipitation of a substance from its saturated solution","Complete evaporation of the solvent","Homogeneous dissociation of a substance by interacting with a suitable solvent","Separation of dissolved ions without solvent interaction"],"word_bank":[],"answer_key":{"correct":"Homogeneous dissociation of a substance by interacting with a suitable solvent"}},{"id":"en-11","curriculum":"en","kind":"mcq","prompt":"When HCl is added to a saturated solution of Mg(OH)₂, the hydrogen ions react with hydroxide ions to form:","choices":["MgCl₂","H₂O","H₂","HCl"],"word_bank":[],"answer_key":{"correct":"H₂O"}},{"id":"en-12","curriculum":"en","kind":"mcq","prompt":"When NaOH is added to a saturated solution of Mg(OH)₂, which change occurs?","choices":["Solubility increases and precipitation decreases","Both solubility and precipitation increase","Both solubility and precipitation decrease","Solubility decreases and precipitation increases"],"word_bank":[],"answer_key":{"correct":"Solubility decreases and precipitation increases"}},{"id":"en-13","curriculum":"en","kind":"mcq","prompt":"The strength of Bronsted acids and bases depends on:","choices":["Proton donation capability only","Proton donation capability, proton acceptance capability and the medium","Proton acceptance capability and the medium only","Proton donation and acceptance capabilities only"],"word_bank":[],"answer_key":{"correct":"Proton donation capability, proton acceptance capability and the medium"}},{"id":"en-14","curriculum":"en","kind":"mcq","prompt":"When NH₄Cl dissolves in water, which ion is responsible for the acidic nature of the solution?","choices":["NH₄⁺","Cl⁻","OH⁻","Na⁺"],"word_bank":[],"answer_key":{"correct":"NH₄⁺"}},{"id":"en-15","curriculum":"en","kind":"mcq","prompt":"The solubility of an ionic substance in water depends on the difference between:","choices":["The energy required for hydration and the energy released by bond breaking","The energies required for bond breaking and evaporation","The energies released by bond breaking and precipitation","The energy required to break ionic bonds and the energy released during ionization and hydration"],"word_bank":[],"answer_key":{"correct":"The energy required to break ionic bonds and the energy released during ionization and hydration"}},{"id":"en-16","curriculum":"en","kind":"mcq","prompt":"Which of the following is an example of a weak electrolyte?","choices":["H₂SO₄","NaCl","CH₃COOH","CH₃OH"],"word_bank":[],"answer_key":{"correct":"CH₃COOH"}},{"id":"en-17","curriculum":"en","kind":"mcq","prompt":"Which group consists entirely of non-electrolytes?","choices":["C₁₂H₂₂O₁₁, NaCl, CH₃OH","C₁₂H₂₂O₁₁, CH₃OH, CH₃COOCH₃","CH₃COOH, CH₃OH, CH₃COOCH₃","HCl, C₁₂H₂₂O₁₁, CH₃COOCH₃"],"word_bank":[],"answer_key":{"correct":"C₁₂H₂₂O₁₁, CH₃OH, CH₃COOCH₃"}},{"id":"ar-1","curriculum":"ar","kind":"mcq","prompt":"ما المقصود بالذوبانية الغرامية؟","choices":["عدد غرامات الملح التي تذوب في لتر واحد من المحلول المشبع عند الاتزان","عدد مولات الملح التي تذوب في لتر واحد من المحلول المشبع","عدد غرامات الملح التي تذوب في لتر واحد من المحلول غير المشبع","عدد غرامات الملح التي تذوب في مليلتر واحد من المحلول المشبع"],"word_bank":[],"answer_key":{"correct":"عدد غرامات الملح التي تذوب في لتر واحد من المحلول المشبع عند الاتزان"}},{"id":"ar-2","curriculum":"ar","kind":"mcq","prompt":"ما وحدة قياس الذوبانية الغرامية؟","choices":["mol/L","g/mol","g/L","mol/g"],"word_bank":[],"answer_key":{"correct":"g/L"}},{"id":"ar-3","curriculum":"ar","kind":"mcq","prompt":"لماذا تكون المحاليل المائية للإلكتروليتات القوية عالية التوصيل للكهربائية؟","choices":["بسبب تفككها الجزئي إلى أيونات","بسبب تفككها التام في محاليلها المائية إلى أيونات","بسبب بقائها على شكل جزيئات متعادلة","بسبب عدم تفككها في الماء"],"word_bank":[],"answer_key":{"correct":"بسبب تفككها التام في محاليلها المائية إلى أيونات"}},{"id":"ar-4","curriculum":"ar","kind":"mcq","prompt":"أي من المجاميع الآتية تتكون من إلكتروليتات قوية فقط؟","choices":["HCl ، CH₃COOH ، NaCl","NaCl ، CH₃OH ، H₂SO₄","CH₃COOH ، CH₃OH ، HCl","HCl ، NaCl ، H₂SO₄"],"word_bank":[],"answer_key":{"correct":"HCl ، NaCl ، H₂SO₄"}},{"id":"ar-5","curriculum":"ar","kind":"mcq","prompt":"المحلول المائي هو:","choices":["مزيج غير متجانس من الماء والمذاب","مزيج متجانس ناتج من ذوبان مادة في الماء (المذيب)","مزيج متجانس يكون فيه الماء مذابًا في كحول المثيل","مزيج من مواد صلبة غير ذائبة في الماء"],"word_bank":[],"answer_key":{"correct":"مزيج متجانس ناتج من ذوبان مادة في الماء (المذيب)"}},{"id":"ar-6","curriculum":"ar","kind":"mcq","prompt":"أي من المزائج الآتية يمثل محلول بفر؟","choices":["حامض ضعيف مع أحد أملاحه","حامض قوي مع أحد أملاحه","قاعدة قوية مع أحد أملاحها","حامض قوي مع قاعدة قوية"],"word_bank":[],"answer_key":{"correct":"حامض ضعيف مع أحد أملاحه"}},{"id":"ar-7","curriculum":"ar","kind":"mcq","prompt":"ما الخاصية الأساسية لمحلول بفر؟","choices":["زيادة الأس الهيدروجيني عند إضافة حامض قوي دائمًا","جعل الأس الهيدروجيني يساوي 7 دائمًا","خفض الأس الهيدروجيني عند إضافة قاعدة قوية دائمًا","مقاومة تغير الأس الهيدروجيني عند إضافة كمية صغيرة من حامض قوي أو قاعدة قوية"],"word_bank":[],"answer_key":{"correct":"مقاومة تغير الأس الهيدروجيني عند إضافة كمية صغيرة من حامض قوي أو قاعدة قوية"}},{"id":"ar-8","curriculum":"ar","kind":"mcq","prompt":"قاعدة برونشتد–لوري هي المادة التي لها القابلية على:","choices":["فقدان بروتون لتكوين قاعدة قرينة","اكتساب بروتون لتكوين قاعدة قرينة","اكتساب بروتون لتكوين حامض قرين","فقدان بروتون لتكوين حامض قرين"],"word_bank":[],"answer_key":{"correct":"اكتساب بروتون لتكوين حامض قرين"}},{"id":"ar-9","curriculum":"ar","kind":"mcq","prompt":"بأي صورة يمكن أن توجد قاعدة برونشتد–لوري؟","choices":["أيون سالب فقط","جزيئة متعادلة أو أيون موجب أو أيون سالب","جزيئة متعادلة فقط","أيون موجب فقط"],"word_bank":[],"answer_key":{"correct":"جزيئة متعادلة أو أيون موجب أو أيون سالب"}},{"id":"ar-10","curriculum":"ar","kind":"mcq","prompt":"ما المقصود بالتمذوب؟","choices":["عملية تفاعل المادة مع المذيب المستعمل لإذابتها","عملية ترسيب المادة من محلولها المشبع","عملية تبخر المذيب من المحلول","عملية فصل الأيونات دون تفاعل المادة مع المذيب"],"word_bank":[],"answer_key":{"correct":"عملية تفاعل المادة مع المذيب المستعمل لإذابتها"}},{"id":"ar-11","curriculum":"ar","kind":"mcq","prompt":"عند إضافة حامض إلى محلول مشبع من هيدروكسيد المغنيسيوم، ماذا يحصل للذوبان والترسيب؟","choices":["يقل الذوبان ويزداد الترسيب","يزداد الذوبان ويزداد الترسيب","يزداد الذوبان ويقل الترسيب","لا يتغير الذوبان أو الترسيب"],"word_bank":[],"answer_key":{"correct":"يزداد الذوبان ويقل الترسيب"}},{"id":"ar-12","curriculum":"ar","kind":"mcq","prompt":"عند إضافة هيدروكسيد الصوديوم إلى محلول مشبع من هيدروكسيد المغنيسيوم، إلى أي اتجاه يتجه التفاعل؟","choices":["الاتجاه الأمامي ويزداد الذوبان","الاتجاه الأمامي ويزداد الترسيب","الاتجاه الخلفي ويزداد الذوبان","الاتجاه الخلفي ويزداد الترسيب"],"word_bank":[],"answer_key":{"correct":"الاتجاه الخلفي ويزداد الترسيب"}},{"id":"ar-13","curriculum":"ar","kind":"mcq","prompt":"على ماذا تعتمد قوة الحامض أو القاعدة حسب نظرية برونشتد–لوري؟","choices":["قابلية الحامض على فقدان بروتون وقابلية القاعدة على اكتساب بروتون والوسط الذي يحتوي هذه الأصناف","قابلية الحامض على فقدان بروتون فقط","قابلية القاعدة على اكتساب بروتون والوسط فقط","قابلية الحامض على فقدان بروتون وقابلية القاعدة على اكتساب بروتون فقط"],"word_bank":[],"answer_key":{"correct":"قابلية الحامض على فقدان بروتون وقابلية القاعدة على اكتساب بروتون والوسط الذي يحتوي هذه الأصناف"}},{"id":"ar-14","curriculum":"ar","kind":"mcq","prompt":"لماذا تكون قيمة تغير الأس الهيدروجيني سالبة عند ذوبان كلوريد الأمونيوم في الماء؟","choices":["لأن تركيز أيون الهيدروجين يقل","لأن تركيز أيون الهيدروجين يزداد نتيجة تفاعل أيون أمونيوم مع أيون الهيدروكسيد","لأن تركيز أيون الهيدروكسيد يزداد","لأن تركيزي أيون الهيدروجين والهيدروكسيد يبقيان متساويين"],"word_bank":[],"answer_key":{"correct":"لأن تركيز أيون الهيدروجين يزداد نتيجة تفاعل أيون أمونيوم مع أيون الهيدروكسيد"}},{"id":"ar-15","curriculum":"ar","kind":"mcq","prompt":"على ماذا تعتمد قابلية ذوبان المواد الأيونية مثل الأملاح في الماء؟","choices":["الفرق بين طاقة التبخر وطاقة الترسيب","الفرق بين طاقة كسر الأواصر وطاقة تبخر الماء","الفرق بين الطاقة اللازمة لكسر الأواصر بين الأيونات والطاقة الناتجة من انتشارها في الماء وتميؤها","الفرق بين طاقة تميؤ الأيونات وطاقة تبخر المذيب"],"word_bank":[],"answer_key":{"correct":"الفرق بين الطاقة اللازمة لكسر الأواصر بين الأيونات والطاقة الناتجة من انتشارها في الماء وتميؤها"}},{"id":"ar-16","curriculum":"ar","kind":"mcq","prompt":"أي من المواد الآتية يُعد إلكتروليتًا ضعيفًا؟","choices":["NaCl","H₂SO₄","CH₃OH","CH₃COOH"],"word_bank":[],"answer_key":{"correct":"CH₃COOH"}},{"id":"ar-17","curriculum":"ar","kind":"mcq","prompt":"أي من المجاميع الآتية تتكون من مواد غير إلكتروليتية فقط؟","choices":["C₁₂H₂₂O₁₁ ، CH₃OH ، CH₃COOCH₃","C₁₂H₂₂O₁₁ ، NaCl ، CH₃OH","CH₃COOH ، CH₃OH ، CH₃COOCH₃","HCl ، C₁₂H₂₂O₁₁ ، CH₃COOCH₃"],"word_bank":[],"answer_key":{"correct":"C₁₂H₂₂O₁₁ ، CH₃OH ، CH₃COOCH₃"}}]$ahmed_bank$::jsonb);

-- Only RPCs read/write attempts. In particular, clients cannot supply scores or times.
CREATE FUNCTION public._ahmed_nadawi_contest_step(_id uuid, _index integer DEFAULT NULL, _answer text DEFAULT NULL, _accept boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a public.ahmed_nadawi_contest_attempts%ROWTYPE;
  t timestamptz := clock_timestamp();
  deadline timestamptz;
  item jsonb;
  picked text;
  good boolean := false;
  value text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO a FROM public.ahmed_nadawi_contest_attempts WHERE id = _id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
  t := clock_timestamp();
  -- Time keeps running while the browser is closed. Catch up every elapsed window.
  WHILE a.completed_at IS NULL AND t >= a.question_started_at + interval '60 seconds' LOOP
    deadline := a.question_started_at + interval '60 seconds';
    a.answers := a.answers || jsonb_build_array(jsonb_build_object('index',a.question_index,'answer',NULL,'correct',false,'elapsed_ms',60000,'timed_out',true));
    a.question_index := a.question_index + 1;
    a.question_started_at := deadline;
    IF a.question_index = 17 THEN
      a.completed_at := deadline;
      a.elapsed_ms := floor(extract(epoch FROM (deadline - a.started_at)) * 1000)::bigint;
    END IF;
  END LOOP;
  -- A retried/late answer for an old index never applies to the next question.
  IF _accept AND a.completed_at IS NULL AND _index = a.question_index AND _answer IS NOT NULL THEN
    IF length(_answer) > 60 THEN RAISE EXCEPTION 'ANSWER_TOO_LONG'; END IF;
    item := a.items -> a.question_index;
    IF item ->> 'kind' = 'mcq' THEN
      IF _answer ~ '^[0-9]$' THEN
        picked := (item -> 'choices') ->> (_answer::integer);
        good := coalesce(picked = item -> 'answer_key' ->> 'correct', false);
      END IF;
    ELSE
      value := lower(regexp_replace(btrim(_answer), '[.!?,;:]+$', ''));
      IF value = '' OR btrim(_answer) ~ '[[:space:]]' THEN RAISE EXCEPTION 'ONE_WORD_REQUIRED'; END IF;
      good := (item -> 'answer_key' -> 'answers') ? value;
    END IF;
    a.answers := a.answers || jsonb_build_array(jsonb_build_object('index',a.question_index,'answer',_answer,'correct',good,
      'elapsed_ms',greatest(0,floor(extract(epoch FROM (t - a.question_started_at)) * 1000)::bigint),'timed_out',false));
    IF good THEN a.score := a.score + 1; END IF;
    a.question_index := a.question_index + 1;
    a.question_started_at := t;
    IF a.question_index = 17 THEN
      a.completed_at := t;
      a.elapsed_ms := floor(extract(epoch FROM (t - a.started_at)) * 1000)::bigint;
    END IF;
  END IF;
  UPDATE public.ahmed_nadawi_contest_attempts SET question_index=a.question_index, question_started_at=a.question_started_at,
    answers=a.answers, score=a.score, completed_at=a.completed_at, elapsed_ms=a.elapsed_ms WHERE id=a.id;
  IF a.completed_at IS NOT NULL THEN
    RETURN jsonb_build_object('status','completed','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
      'completed_at',a.completed_at,'score',a.score,'total_questions',17,'elapsed_ms',a.elapsed_ms);
  END IF;
  item := a.items -> a.question_index;
  RETURN jsonb_build_object('status','active','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
    'question_index',a.question_index,'total_questions',17,'deadline_at',a.question_started_at + interval '60 seconds',
    'question',jsonb_build_object('kind',item->>'kind','prompt',item->>'prompt','choices',item->'choices','word_bank',item->'word_bank'));
END $$;
REVOKE ALL ON FUNCTION public._ahmed_nadawi_contest_step(uuid,integer,text,boolean) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.start_ahmed_nadawi_contest(_curriculum text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  attempt_id uuid;
  shuffled jsonb;
  t timestamptz := clock_timestamp();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid();
  IF FOUND THEN RETURN public._ahmed_nadawi_contest_step(attempt_id); END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar','en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;
  SELECT jsonb_agg(
    CASE WHEN q.item->>'kind'='mcq' THEN
      q.item || jsonb_build_object('choices',(SELECT jsonb_agg(option.value ORDER BY random()) FROM jsonb_array_elements(q.item->'choices') AS option(value)))
      ELSE q.item END ORDER BY random()) INTO shuffled
  FROM public.ahmed_nadawi_contest_questions q WHERE q.item->>'curriculum' = _curriculum;
  IF jsonb_array_length(shuffled) IS DISTINCT FROM 17 THEN RAISE EXCEPTION 'QUESTION_BANK_INCOMPLETE'; END IF;
  INSERT INTO public.ahmed_nadawi_contest_attempts(user_id,curriculum,items,started_at,question_started_at)
    VALUES(auth.uid(),_curriculum,shuffled,t,t) ON CONFLICT(user_id) DO NOTHING RETURNING id INTO attempt_id;
  IF attempt_id IS NULL THEN SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid(); END IF;
  RETURN public._ahmed_nadawi_contest_step(attempt_id);
END $$;

CREATE FUNCTION public.get_ahmed_nadawi_contest_state()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE attempt_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid();
  IF NOT FOUND THEN RETURN jsonb_build_object('status','not_started','server_now',clock_timestamp()); END IF;
  RETURN public._ahmed_nadawi_contest_step(attempt_id);
END $$;

CREATE FUNCTION public.submit_ahmed_nadawi_contest_answer(_attempt_id uuid, _question_index integer, _answer text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public._ahmed_nadawi_contest_step(_attempt_id,_question_index,_answer,true);
$$;

CREATE FUNCTION public.get_ahmed_nadawi_contest_leaderboard(_curriculum text)
RETURNS TABLE(rank bigint, display_name text, score integer, elapsed_ms bigint, is_me boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t timestamptz := clock_timestamp();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  -- Settle fully elapsed attempts even if their owners never reopen the page.
  UPDATE public.ahmed_nadawi_contest_attempts a SET
    completed_at = a.question_started_at + interval '60 seconds' * (17-a.question_index),
    elapsed_ms = floor(extract(epoch FROM (a.question_started_at + interval '60 seconds' * (17-a.question_index) - a.started_at))*1000)::bigint,
    answers = a.answers || (SELECT jsonb_agg(jsonb_build_object('index',i,'answer',NULL,'correct',false,'elapsed_ms',60000,'timed_out',true) ORDER BY i) FROM generate_series(a.question_index,16) i),
    question_started_at = a.question_started_at + interval '60 seconds' * (17-a.question_index),
    question_index = 17
  WHERE a.curriculum = _curriculum AND a.completed_at IS NULL AND t >= a.question_started_at + interval '60 seconds' * (17-a.question_index);
  RETURN QUERY
  WITH results AS (
    SELECT dense_rank() OVER(ORDER BY a.score DESC,a.elapsed_ms ASC) AS place,
      row_number() OVER(ORDER BY a.score DESC,a.elapsed_ms ASC,a.completed_at ASC,a.id) AS row_no,
      a.user_id,a.score,a.elapsed_ms
    FROM public.ahmed_nadawi_contest_attempts a WHERE a.completed_at IS NOT NULL AND a.curriculum = _curriculum
  )
  SELECT r.place,coalesce(nullif(btrim(p.display_name),''),'Student'),r.score,r.elapsed_ms,r.user_id=auth.uid()
  FROM results r LEFT JOIN public.profiles p ON p.user_id=r.user_id
  WHERE r.row_no<=20 OR r.user_id=auth.uid() ORDER BY r.place,r.row_no;
END $$;

REVOKE ALL ON FUNCTION public.start_ahmed_nadawi_contest(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_ahmed_nadawi_contest_state() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_ahmed_nadawi_contest_answer(uuid,integer,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_ahmed_nadawi_contest_leaderboard(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_ahmed_nadawi_contest(text),public.get_ahmed_nadawi_contest_state(),
  public.submit_ahmed_nadawi_contest_answer(uuid,integer,text),public.get_ahmed_nadawi_contest_leaderboard(text) TO authenticated;
-- Admin previews use separate private storage. Official attempts/rankings are untouched.
CREATE TABLE public.ahmed_nadawi_contest_test_attempts
  (LIKE public.ahmed_nadawi_contest_attempts INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES);
ALTER TABLE public.ahmed_nadawi_contest_test_attempts
  ADD FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.ahmed_nadawi_contest_test_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ahmed_nadawi_contest_test_attempts FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public._ahmed_nadawi_admin_contest_step(_id uuid, _index integer DEFAULT NULL, _answer text DEFAULT NULL, _accept boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a public.ahmed_nadawi_contest_test_attempts%ROWTYPE;
  t timestamptz := clock_timestamp();
  deadline timestamptz;
  item jsonb;
  picked text;
  good boolean := false;
  value text;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin') IS DISTINCT FROM true THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
  SELECT * INTO a FROM public.ahmed_nadawi_contest_test_attempts WHERE id = _id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
  t := clock_timestamp();
  -- Time keeps running while the browser is closed. Catch up every elapsed window.
  WHILE a.completed_at IS NULL AND t >= a.question_started_at + interval '60 seconds' LOOP
    deadline := a.question_started_at + interval '60 seconds';
    a.answers := a.answers || jsonb_build_array(jsonb_build_object('index',a.question_index,'answer',NULL,'correct',false,'elapsed_ms',60000,'timed_out',true));
    a.question_index := a.question_index + 1;
    a.question_started_at := deadline;
    IF a.question_index = 17 THEN
      a.completed_at := deadline;
      a.elapsed_ms := floor(extract(epoch FROM (deadline - a.started_at)) * 1000)::bigint;
    END IF;
  END LOOP;
  -- A retried/late answer for an old index never applies to the next question.
  IF _accept AND a.completed_at IS NULL AND _index = a.question_index AND _answer IS NOT NULL THEN
    IF length(_answer) > 60 THEN RAISE EXCEPTION 'ANSWER_TOO_LONG'; END IF;
    item := a.items -> a.question_index;
    IF item ->> 'kind' = 'mcq' THEN
      IF _answer ~ '^[0-9]$' THEN
        picked := (item -> 'choices') ->> (_answer::integer);
        good := coalesce(picked = item -> 'answer_key' ->> 'correct', false);
      END IF;
    ELSE
      value := lower(regexp_replace(btrim(_answer), '[.!?,;:]+$', ''));
      IF value = '' OR btrim(_answer) ~ '[[:space:]]' THEN RAISE EXCEPTION 'ONE_WORD_REQUIRED'; END IF;
      good := (item -> 'answer_key' -> 'answers') ? value;
    END IF;
    a.answers := a.answers || jsonb_build_array(jsonb_build_object('index',a.question_index,'answer',_answer,'correct',good,
      'elapsed_ms',greatest(0,floor(extract(epoch FROM (t - a.question_started_at)) * 1000)::bigint),'timed_out',false));
    IF good THEN a.score := a.score + 1; END IF;
    a.question_index := a.question_index + 1;
    a.question_started_at := t;
    IF a.question_index = 17 THEN
      a.completed_at := t;
      a.elapsed_ms := floor(extract(epoch FROM (t - a.started_at)) * 1000)::bigint;
    END IF;
  END IF;
  UPDATE public.ahmed_nadawi_contest_test_attempts SET question_index=a.question_index, question_started_at=a.question_started_at,
    answers=a.answers, score=a.score, completed_at=a.completed_at, elapsed_ms=a.elapsed_ms WHERE id=a.id;
  IF a.completed_at IS NOT NULL THEN
    RETURN jsonb_build_object('status','completed','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
      'completed_at',a.completed_at,'score',a.score,'total_questions',17,'elapsed_ms',a.elapsed_ms);
  END IF;
  item := a.items -> a.question_index;
  RETURN jsonb_build_object('status','active','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
    'question_index',a.question_index,'total_questions',17,'deadline_at',a.question_started_at + interval '60 seconds',
    'question',jsonb_build_object('kind',item->>'kind','prompt',item->>'prompt','choices',item->'choices','word_bank',item->'word_bank'));
END $$;

CREATE FUNCTION public.start_ahmed_nadawi_admin_test(_curriculum text, _restart boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  attempt_id uuid;
  shuffled jsonb;
  t timestamptz := clock_timestamp();
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin') IS DISTINCT FROM true THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar','en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;
  IF _restart THEN DELETE FROM public.ahmed_nadawi_contest_test_attempts WHERE user_id=auth.uid(); END IF;
  SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_test_attempts WHERE user_id=auth.uid();
  IF FOUND THEN RETURN public._ahmed_nadawi_admin_contest_step(attempt_id); END IF;
  SELECT jsonb_agg(
    CASE WHEN q.item->>'kind'='mcq' THEN
      q.item || jsonb_build_object('choices',(SELECT jsonb_agg(option.value ORDER BY random()) FROM jsonb_array_elements(q.item->'choices') AS option(value)))
      ELSE q.item END ORDER BY random()) INTO shuffled
  FROM public.ahmed_nadawi_contest_questions q WHERE q.item->>'curriculum' = _curriculum;
  IF jsonb_array_length(shuffled) IS DISTINCT FROM 17 THEN RAISE EXCEPTION 'QUESTION_BANK_INCOMPLETE'; END IF;
  INSERT INTO public.ahmed_nadawi_contest_test_attempts(user_id,curriculum,items,started_at,question_started_at)
    VALUES(auth.uid(),_curriculum,shuffled,t,t) ON CONFLICT(user_id) DO NOTHING RETURNING id INTO attempt_id;
  IF attempt_id IS NULL THEN SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_test_attempts WHERE user_id=auth.uid(); END IF;
  RETURN public._ahmed_nadawi_admin_contest_step(attempt_id);
END $$;

CREATE FUNCTION public.get_ahmed_nadawi_admin_test_state()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE attempt_id uuid;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin') IS DISTINCT FROM true THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
  SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_test_attempts WHERE user_id=auth.uid();
  IF NOT FOUND THEN RETURN jsonb_build_object('status','not_started','server_now',clock_timestamp()); END IF;
  RETURN public._ahmed_nadawi_admin_contest_step(attempt_id);
END $$;

CREATE FUNCTION public.submit_ahmed_nadawi_admin_test_answer(_attempt_id uuid, _question_index integer, _answer text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 SELECT public._ahmed_nadawi_admin_contest_step(_attempt_id,_question_index,_answer,true);
$$;
REVOKE ALL ON FUNCTION public._ahmed_nadawi_admin_contest_step(uuid,integer,text,boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.start_ahmed_nadawi_admin_test(text,boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_ahmed_nadawi_admin_test_state() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_ahmed_nadawi_admin_test_answer(uuid,integer,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_ahmed_nadawi_admin_test(text,boolean),public.get_ahmed_nadawi_admin_test_state(),
 public.submit_ahmed_nadawi_admin_test_answer(uuid,integer,text) TO authenticated;
-- Own completed attempt only; answers never leave the server during a live round.
CREATE FUNCTION public.get_ahmed_nadawi_contest_mistakes(_admin_test boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a record;
  result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF _admin_test THEN
    IF public.has_role(auth.uid(),'admin') IS DISTINCT FROM true THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
    SELECT items, answers, completed_at INTO a FROM public.ahmed_nadawi_contest_test_attempts WHERE user_id=auth.uid();
  ELSE
    SELECT items, answers, completed_at INTO a FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid();
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
  IF a.completed_at IS NULL THEN RAISE EXCEPTION 'REVIEW_NOT_READY'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'question_number', (entry->>'index')::integer + 1,
    'prompt', item->>'prompt',
    'word_bank', item->'word_bank',
    'user_answer', CASE WHEN entry->>'answer' IS NULL THEN NULL
      WHEN item->>'kind'='mcq' AND entry->>'answer' ~ '^[0-9]$'
        THEN item->'choices'->>((entry->>'answer')::integer)
      ELSE entry->>'answer' END,
    'correct_answers', CASE WHEN item->>'kind'='mcq'
      THEN jsonb_build_array(item->'answer_key'->>'correct')
      ELSE item->'answer_key'->'answers' END,
    'timed_out', coalesce((entry->>'timed_out')::boolean, false)
  ) ORDER BY (entry->>'index')::integer), '[]'::jsonb) INTO result
  FROM jsonb_array_elements(a.answers) AS entries(entry)
  CROSS JOIN LATERAL (SELECT a.items->((entry->>'index')::integer) AS item) AS questions
  WHERE (entry->>'correct')::boolean IS NOT TRUE;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.get_ahmed_nadawi_contest_mistakes(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_ahmed_nadawi_contest_mistakes(boolean) TO authenticated;
