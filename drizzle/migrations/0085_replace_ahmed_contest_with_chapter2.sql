-- Replace Chapter 3 with the supplied Chapter 2 bank, preserving the 20:30 Baghdad release.
-- Existing obsolete attempts are archived privately, not mixed with the new leaderboard.
LOCK TABLE public.ahmed_nadawi_contest_questions, public.ahmed_nadawi_contest_attempts, public.ahmed_nadawi_contest_test_attempts IN ACCESS EXCLUSIVE MODE;
CREATE TABLE public.ahmed_nadawi_ch3_attempt_archive (
  attempt_id uuid NOT NULL, user_id uuid NOT NULL, admin_test boolean NOT NULL,
  record jsonb NOT NULL, archived_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (attempt_id, admin_test)
);
ALTER TABLE public.ahmed_nadawi_ch3_attempt_archive ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ahmed_nadawi_ch3_attempt_archive FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ahmed_nadawi_ch3_attempt_archive TO service_role;
INSERT INTO public.ahmed_nadawi_ch3_attempt_archive(attempt_id,user_id,admin_test,record)
SELECT id,user_id,false,to_jsonb(a) FROM public.ahmed_nadawi_contest_attempts a
UNION ALL SELECT id,user_id,true,to_jsonb(a) FROM public.ahmed_nadawi_contest_test_attempts a;
DELETE FROM public.ahmed_nadawi_contest_attempts;
DELETE FROM public.ahmed_nadawi_contest_test_attempts;
DELETE FROM public.ahmed_nadawi_contest_questions;
-- Match old check expressions rather than assuming generated constraint names.
DO $constraints$
DECLARE c record;
BEGIN
  FOR c IN SELECT conrelid::regclass AS tbl, conname FROM pg_constraint
    WHERE contype='c' AND conrelid IN ('public.ahmed_nadawi_contest_attempts'::regclass,'public.ahmed_nadawi_contest_test_attempts'::regclass)
    AND pg_get_constraintdef(oid) ~ '(^|[^0-9])17([^0-9]|$)'
  LOOP EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I',c.tbl,c.conname); END LOOP;
END $constraints$;
ALTER TABLE public.ahmed_nadawi_contest_attempts ADD CHECK (jsonb_array_length(items)=20), ADD CHECK (question_index BETWEEN 0 AND 20), ADD CHECK (score BETWEEN 0 AND 20);
ALTER TABLE public.ahmed_nadawi_contest_test_attempts ADD CHECK (jsonb_array_length(items)=20), ADD CHECK (question_index BETWEEN 0 AND 20), ADD CHECK (score BETWEEN 0 AND 20);
INSERT INTO public.ahmed_nadawi_contest_questions(id,item)
SELECT value->>'id',value FROM jsonb_array_elements($chapter2$[{"id":"ch2-ar-1","curriculum":"ar","kind":"mcq","prompt":"متى يتحقق الاتزان الكيميائي في التفاعل الانعكاسي؟","choices":["عندما يتوقف التفاعلان تمامًا","عندما تتساوى سرعتا التفاعلين الأمامي والخلفي","عندما تنعدم تراكيز النواتج","عندما تتساوى تراكيز المتفاعلات والنواتج بالضرورة"],"word_bank":[],"answer_key":{"correct":"عندما تتساوى سرعتا التفاعلين الأمامي والخلفي"}},{"id":"ch2-ar-2","curriculum":"ar","kind":"mcq","prompt":"حسب قاعدة لوشاتليه، كيف يستجيب نظام متزن لمؤثر خارجي؟","choices":["يتجه بما يزيد تأثير المؤثر","يتوقف التفاعل في الاتجاهين","يبقى موضع الاتزان ثابتًا دائمًا","يتجه بما يقلل تأثير المؤثر"],"word_bank":[],"answer_key":{"correct":"يتجه بما يقلل تأثير المؤثر"}},{"id":"ch2-ar-3","curriculum":"ar","kind":"mcq","prompt":"حسب قانون فعل الكتلة الوارد في المنهج، عند ثبوت درجة الحرارة، تتناسب سرعة التفاعل في أي اتجاه طرديًا مع:","choices":["حاصل ضرب تراكيز المواد المتفاعلة مرفوعة لأسس معاملاتها في المعادلة الموزونة","مجموع تراكيز المواد الناتجة","مقلوب حاصل ضرب تراكيز المواد المتفاعلة","مجموع معاملات المواد الناتجة"],"word_bank":[],"answer_key":{"correct":"حاصل ضرب تراكيز المواد المتفاعلة مرفوعة لأسس معاملاتها في المعادلة الموزونة"}},{"id":"ch2-ar-4","curriculum":"ar","kind":"mcq","prompt":"للتفاعل الغازي: 2SO₃ ⇌ 2SO₂ + O₂، ما تعبير ثابت الاتزان Kc؟","choices":["[SO₃]² / ([SO₂]² × [O₂])","[SO₂] × [O₂] / [SO₃]","([SO₂]² × [O₂]) / [SO₃]²","[SO₂]² / ([SO₃]² × [O₂])"],"word_bank":[],"answer_key":{"correct":"([SO₂]² × [O₂]) / [SO₃]²"}},{"id":"ch2-ar-5","curriculum":"ar","kind":"mcq","prompt":"ما الفرق بين حاصل التفاعل Q وثابت الاتزان Kc؟","choices":["يحسب Q فقط عند الاتزان","يحسب Q في أي لحظة باستخدام التراكيز في تلك اللحظة","يحسب Q باستخدام الكتل بدلًا من التراكيز دائمًا","لا يمكن التعبير عنهما بالعلاقة نفسها"],"word_bank":[],"answer_key":{"correct":"يحسب Q في أي لحظة باستخدام التراكيز في تلك اللحظة"}},{"id":"ch2-ar-6","curriculum":"ar","kind":"mcq","prompt":"متى يكون التفاعل الانعكاسي غير متجانس؟","choices":["عندما توجد المتفاعلات والنواتج في طور غازي فقط","عندما توجد جميع المواد في طور واحد","عندما تتساوى معاملات المتفاعلات والنواتج","عندما توجد المتفاعلات والنواتج في أكثر من طور واحد"],"word_bank":[],"answer_key":{"correct":"عندما توجد المتفاعلات والنواتج في أكثر من طور واحد"}},{"id":"ch2-ar-7","curriculum":"ar","kind":"mcq","prompt":"لماذا تبدو التفاعلات الانعكاسية وكأنها متوقفة عند الاتزان؟","choices":["لأن التفاعلين مستمران بسرعتين متساويتين وتبقى التراكيز ثابتة","لأن جميع المتفاعلات تستهلك تمامًا","لأن التفاعل الخلفي يتوقف وحده","لأن التفاعل الأمامي يتوقف وحده"],"word_bank":[],"answer_key":{"correct":"لأن التفاعلين مستمران بسرعتين متساويتين وتبقى التراكيز ثابتة"}},{"id":"ch2-ar-8","curriculum":"ar","kind":"mcq","prompt":"لماذا تكون قيمة ثابت الاتزان للتفاعلات التامة كبيرة جدًا؟","choices":["لأن تراكيز النواتج تكون صغيرة جدًا","لأن تراكيز المتفاعلات تزداد باستمرار","لأن المتفاعلات تستهلك وتكون تراكيز النواتج كبيرة جدًا نسبة إليها","لأن التفاعلات التامة لا تكوّن نواتج"],"word_bank":[],"answer_key":{"correct":"لأن المتفاعلات تستهلك وتكون تراكيز النواتج كبيرة جدًا نسبة إليها"}},{"id":"ch2-ar-9","curriculum":"ar","kind":"mcq","prompt":"متى لا تؤثر زيادة الضغط الناتجة عن تقليل الحجم في موضع الاتزان الغازي؟","choices":["عندما يكون عدد مولات النواتج الغازية أكبر","عندما يكون Δn(g) = 0","عندما يكون عدد مولات المتفاعلات الغازية أكبر","عندما يكون Δn(g) = 1"],"word_bank":[],"answer_key":{"correct":"عندما يكون Δn(g) = 0"}},{"id":"ch2-ar-10","curriculum":"ar","kind":"mcq","prompt":"ما الصفة المميزة للتفاعلات الانعكاسية (غير التامة)؟","choices":["تستهلك جميع المتفاعلات دون إمكانية رجوع","تجري في الاتجاه الأمامي فقط","لا تستطيع النواتج أن تتفاعل في الظروف نفسها","تستطيع النواتج أن تتفاعل لتكوين المواد المتفاعلة مرة أخرى"],"word_bank":[],"answer_key":{"correct":"تستطيع النواتج أن تتفاعل لتكوين المواد المتفاعلة مرة أخرى"}},{"id":"ch2-ar-11","curriculum":"ar","kind":"mcq","prompt":"في تفاعل متزن ماص للحرارة، ما تأثير خفض درجة الحرارة على اتجاه التفاعل وثابت الاتزان؟","choices":["ينزاح خلفيًا ويقل ثابت الاتزان","ينزاح أماميًا ويزداد ثابت الاتزان","ينزاح خلفيًا ويزداد ثابت الاتزان","ينزاح أماميًا ولا يتغير ثابت الاتزان"],"word_bank":[],"answer_key":{"correct":"ينزاح خلفيًا ويقل ثابت الاتزان"}},{"id":"ch2-ar-12","curriculum":"ar","kind":"mcq","prompt":"عند إضافة كمية من إحدى المواد الناتجة إلى خليط الاتزان مع ثبوت درجة الحرارة، ماذا يحدث؟","choices":["ينزاح نحو النواتج ويزداد K","ينزاح نحو المتفاعلات ويقل K","ينزاح نحو المتفاعلات ولا يتغير K","لا ينزاح التفاعل ويزداد K"],"word_bank":[],"answer_key":{"correct":"ينزاح نحو المتفاعلات ولا يتغير K"}},{"id":"ch2-ar-13","curriculum":"ar","kind":"mcq","prompt":"عند سحب جزء من إحدى المواد الناتجة من خليط الاتزان مع ثبوت درجة الحرارة:","choices":["ينزاح التفاعل خلفيًا ويقل K","ينزاح التفاعل أماميًا ولا يتغير K","ينزاح التفاعل خلفيًا ولا يتغير K","ينزاح التفاعل أماميًا ويزداد K"],"word_bank":[],"answer_key":{"correct":"ينزاح التفاعل أماميًا ولا يتغير K"}},{"id":"ch2-ar-14","curriculum":"ar","kind":"mcq","prompt":"عند زيادة ضغط تفاعل غازي متزن بتقليل حجمه، وكانت أعداد المولات الغازية في الطرفين مختلفة، مع ثبوت الحرارة، فإن التفاعل:","choices":["ينزاح نحو المولات الغازية الأكبر ويزداد K","ينزاح نحو المولات الغازية الأصغر ويقل K","ينزاح نحو المولات الغازية الأكبر ولا يتغير K","ينزاح نحو المولات الغازية الأصغر ولا يتغير K"],"word_bank":[],"answer_key":{"correct":"ينزاح نحو المولات الغازية الأصغر ولا يتغير K"}},{"id":"ch2-ar-15","curriculum":"ar","kind":"mcq","prompt":"ما تأثير العامل المساعد في تفاعل انعكاسي؟","choices":["يخفض طاقة التنشيط ويسرّع الوصول للاتزان دون تغيير موضعه أو ثابته","يزيد ثابت الاتزان ويزيد تركيز النواتج","يخفض ثابت الاتزان ويزيح التفاعل نحو المتفاعلات","يرفع طاقة التنشيط ويؤخر الوصول للاتزان"],"word_bank":[],"answer_key":{"correct":"يخفض طاقة التنشيط ويسرّع الوصول للاتزان دون تغيير موضعه أو ثابته"}},{"id":"ch2-ar-16","curriculum":"ar","kind":"mcq","prompt":"إذا كان حاصل التفاعل Q أقل من Kc، فإن التفاعل يسير باتجاه:","choices":["المتفاعلات","لا يحدث انزياح صافٍ","النواتج","يتوقف التفاعل في الاتجاهين"],"word_bank":[],"answer_key":{"correct":"النواتج"}},{"id":"ch2-ar-17","curriculum":"ar","kind":"mcq","prompt":"إذا كان حاصل التفاعل Q أكبر من Kc، ثم أصبح مساويًا له، فما اتجاه الانزياح في الحالتين على التوالي؟","choices":["أمامي، ثم خلفي","خلفي، ثم لا انزياح صافٍ","أمامي، ثم لا انزياح صافٍ","خلفي، ثم أمامي"],"word_bank":[],"answer_key":{"correct":"خلفي، ثم لا انزياح صافٍ"}},{"id":"ch2-ar-18","curriculum":"ar","kind":"mcq","prompt":"للتفاعل 2NO + O₂ ⇌ 2NO₂، وضع NO و O₂ في وعاء حجمه 1 L. عند الاتزان تكون 0.8 mol من NO₂ وتساوى تركيز NO مع O₂، وكان Kc = 10. ما عدد مولات NO و O₂ الابتدائية على التوالي؟ (لأقرب منزلتين عشريتين).","choices":["1.20 mol; 0.80 mol","1.17 mol; 0.77 mol","0.80 mol; 0.80 mol","1.05 mol; 0.65 mol"],"word_bank":[],"answer_key":{"correct":"1.20 mol; 0.80 mol"}},{"id":"ch2-ar-19","curriculum":"ar","kind":"mcq","prompt":"وضع HF في وعاء مغلق حجمه 2 L عند 27°C حسب التفاعل 2HF ⇌ H₂ + F₂. عند الاتزان كان ضغط F₂ يساوي 0.85 atm، وكان Kp = 1.21. احسب ضغط HF عند الاتزان وكتلته الابتدائية (لأقرب منزلتين عشريتين، دون تقريب النتائج الوسيطة، واستخدم T = 300 K). المعطيات: M = 20 g/mol، R = 0.082 L·atm/(mol·K).","choices":["0.77 atm; 3.97 g","0.77 atm; 2.64 g","0.70 atm; 3.91 g","0.77 atm; 4.02 g"],"word_bank":[],"answer_key":{"correct":"0.77 atm; 4.02 g"}},{"id":"ch2-ar-20","curriculum":"ar","kind":"mcq","prompt":"وعاء حجمه 2 L يحتوي ابتداءً على 8 mol من SO₃ عند 227°C. عند الاتزان تكون 4 mol من SO₂ حسب التفاعل 2SO₃ ⇌ 2SO₂ + O₂. احسب Kc و Kp على التوالي. (R = 0.082 L·atm/(mol·K))","choices":["1; 18.61","2; 82","1; 41","1; 40"],"word_bank":[],"answer_key":{"correct":"1; 41"}},{"id":"ch2-en-1","curriculum":"en","kind":"mcq","prompt":"Which statement correctly defines chemical equilibrium?","choices":["When both reactions stop completely","When the forward and reverse reaction rates are equal","When product concentrations become zero","When reactant and product concentrations are necessarily equal"],"word_bank":[],"answer_key":{"correct":"When the forward and reverse reaction rates are equal"}},{"id":"ch2-en-2","curriculum":"en","kind":"mcq","prompt":"According to Le Chatelier’s principle, how does a reaction at equilibrium respond to an external stress?","choices":["It shifts to increase the effect of the stress","Both reaction directions stop","The equilibrium position always remains unchanged","It shifts to reduce the effect of the stress"],"word_bank":[],"answer_key":{"correct":"It shifts to reduce the effect of the stress"}},{"id":"ch2-en-3","curriculum":"en","kind":"mcq","prompt":"According to the law of mass action in the curriculum, at constant temperature the reaction rate in either direction is proportional to:","choices":["The product of reactant concentrations raised to their stoichiometric coefficients","The sum of product concentrations","The reciprocal of the product of reactant concentrations","The sum of product coefficients"],"word_bank":[],"answer_key":{"correct":"The product of reactant concentrations raised to their stoichiometric coefficients"}},{"id":"ch2-en-4","curriculum":"en","kind":"mcq","prompt":"What is the equilibrium constant in terms of molar concentrations (Kc) for 2SO₃(g) ⇌ 2SO₂(g) + O₂(g)?","choices":["[SO₃]² / ([SO₂]² × [O₂])","[SO₂] × [O₂] / [SO₃]","([SO₂]² × [O₂]) / [SO₃]²","[SO₂]² / ([SO₃]² × [O₂])"],"word_bank":[],"answer_key":{"correct":"([SO₂]² × [O₂]) / [SO₃]²"}},{"id":"ch2-en-5","curriculum":"en","kind":"mcq","prompt":"Which statement correctly describes the reaction quotient Q?","choices":["Q is calculated only at equilibrium","Q is calculated at any instant using the concentrations at that instant","Q always uses masses instead of concentrations","They cannot be expressed using the same expression"],"word_bank":[],"answer_key":{"correct":"Q is calculated at any instant using the concentrations at that instant"}},{"id":"ch2-en-6","curriculum":"en","kind":"mcq","prompt":"Which condition defines a reversible heterogeneous reaction?","choices":["When reactants and products are all gases","When all substances are in one phase","When reactant and product coefficients are equal","When reactants and products occupy more than one phase"],"word_bank":[],"answer_key":{"correct":"When reactants and products occupy more than one phase"}},{"id":"ch2-en-7","curriculum":"en","kind":"mcq","prompt":"Why do some reactions actually stop while reversible reactions only appear to stop at equilibrium?","choices":["Irreversible reactions consume a reactant; reversible reactions continue at equal forward and reverse rates","Both types consume all reactants at equilibrium","Reversible reactions stop in the reverse direction only","Irreversible reactions continue at equal forward and reverse rates"],"word_bank":[],"answer_key":{"correct":"Irreversible reactions consume a reactant; reversible reactions continue at equal forward and reverse rates"}},{"id":"ch2-en-8","curriculum":"en","kind":"mcq","prompt":"Why are the equilibrium constants of irreversible reactions very large?","choices":["Product concentrations are very small","Reactant concentrations continually increase","Reactants are consumed and product concentrations are very large relative to them","Complete reactions do not form products"],"word_bank":[],"answer_key":{"correct":"Reactants are consumed and product concentrations are very large relative to them"}},{"id":"ch2-en-9","curriculum":"en","kind":"mcq","prompt":"For A(g) ⇌ B(g) + energy, why does increasing pressure by reducing volume not shift the equilibrium?","choices":["Gaseous products have more moles","The number of gaseous moles is equal on both sides (Δn(g) = 0)","Gaseous reactants have more moles","The difference in gaseous moles is one (Δn(g) = 1)"],"word_bank":[],"answer_key":{"correct":"The number of gaseous moles is equal on both sides (Δn(g) = 0)"}},{"id":"ch2-en-10","curriculum":"en","kind":"mcq","prompt":"Which statement distinguishes reversible reactions from irreversible reactions?","choices":["All reactants are consumed without reversal","They proceed only in the forward direction","Products cannot react under the same conditions","Products can react to form the original reactants again"],"word_bank":[],"answer_key":{"correct":"Products can react to form the original reactants again"}},{"id":"ch2-en-11","curriculum":"en","kind":"mcq","prompt":"For PCl₅(g) + 29.5 kJ ⇌ PCl₃(g) + Cl₂(g), what is the effect of decreasing temperature?","choices":["Shifts backward and K decreases","Shifts forward and K increases","Shifts backward and K increases","Shifts forward and K remains unchanged"],"word_bank":[],"answer_key":{"correct":"Shifts backward and K decreases"}},{"id":"ch2-en-12","curriculum":"en","kind":"mcq","prompt":"For PCl₅(g) ⇌ PCl₃(g) + Cl₂(g), what happens when more Cl₂ is added at constant temperature?","choices":["Shifts toward products and K increases","Shifts toward reactants and K decreases","Shifts toward reactants and K remains unchanged","No shift occurs and K increases"],"word_bank":[],"answer_key":{"correct":"Shifts toward reactants and K remains unchanged"}},{"id":"ch2-en-13","curriculum":"en","kind":"mcq","prompt":"For PCl₅(g) ⇌ PCl₃(g) + Cl₂(g), what happens when PCl₃ is withdrawn at constant temperature?","choices":["The reaction shifts backward and K decreases","The reaction shifts forward and K remains unchanged","The reaction shifts backward and K remains unchanged","The reaction shifts forward and K increases"],"word_bank":[],"answer_key":{"correct":"The reaction shifts forward and K remains unchanged"}},{"id":"ch2-en-14","curriculum":"en","kind":"mcq","prompt":"For PCl₅(g) ⇌ PCl₃(g) + Cl₂(g), what happens when pressure increases by decreasing volume at constant temperature?","choices":["Shifts toward more gaseous moles and K increases","Shifts toward fewer gaseous moles and K decreases","Shifts toward more gaseous moles and K remains unchanged","Shifts toward fewer gaseous moles and K remains unchanged"],"word_bank":[],"answer_key":{"correct":"Shifts toward fewer gaseous moles and K remains unchanged"}},{"id":"ch2-en-15","curriculum":"en","kind":"mcq","prompt":"What is the effect of adding a catalyst on the equilibrium state and equilibrium constant?","choices":["Lowers activation energy and speeds up attainment of equilibrium without changing its position or constant","Increases K and increases product concentration","Decreases K and shifts the reaction toward reactants","Raises activation energy and delays attainment of equilibrium"],"word_bank":[],"answer_key":{"correct":"Lowers activation energy and speeds up attainment of equilibrium without changing its position or constant"}},{"id":"ch2-en-16","curriculum":"en","kind":"mcq","prompt":"If Kc > Q, Kc < Q and Kc = Q, what is the net reaction direction in each case, respectively?","choices":["Reactants; products; no net shift","Products; no net shift; reactants","Products; reactants; no net shift","No net shift; products; reactants"],"word_bank":[],"answer_key":{"correct":"Products; reactants; no net shift"}},{"id":"ch2-en-17","curriculum":"en","kind":"mcq","prompt":"For SO₂Cl₂(g) + energy ⇌ SO₂(g) + Cl₂(g), why does adding SO₂ favor heat release?","choices":["It favors the forward, endothermic reaction","It favors the reverse, exothermic reaction","It stops both directions of reaction","It favors the reverse, endothermic reaction"],"word_bank":[],"answer_key":{"correct":"It favors the reverse, exothermic reaction"}},{"id":"ch2-en-18","curriculum":"en","kind":"mcq","prompt":"For 2NO + O₂ ⇌ 2NO₂, different amounts of NO and O₂ are placed in a 1 L container. At equilibrium, 0.8 mol of NO₂ is formed, [O₂] = [NO], and Kc = 10. Find the initial moles of NO and O₂, respectively. Round both values to two decimal places.","choices":["1.20 mol; 0.80 mol","1.17 mol; 0.77 mol","0.80 mol; 0.80 mol","1.05 mol; 0.65 mol"],"word_bank":[],"answer_key":{"correct":"1.20 mol; 0.80 mol"}},{"id":"ch2-en-19","curriculum":"en","kind":"mcq","prompt":"HF gas is placed in a closed 2 L container at 27°C and left to decompose: 2HF(g) ⇌ H₂(g) + F₂(g). At equilibrium P(F₂) = 0.85 atm and Kp = 1.21. Find P(HF) and the initial mass of HF, both to two decimal places. Use T = 300 K and do not round intermediate results. (M = 20 g/mol, R = 0.082 L·atm/(mol·K))","choices":["0.77 atm; 3.97 g","0.77 atm; 2.64 g","0.70 atm; 3.91 g","0.77 atm; 4.02 g"],"word_bank":[],"answer_key":{"correct":"0.77 atm; 4.02 g"}},{"id":"ch2-en-20","curriculum":"en","kind":"mcq","prompt":"A 2 L container initially contains 8 mol of SO₃ gas at 227°C. At equilibrium it contains 4 mol of SO₂. Calculate Kc and Kp, respectively, for 2SO₃ ⇌ 2SO₂ + O₂. (R = 0.082 L·atm/(mol·K))","choices":["1; 18.61","2; 82","1; 41","1; 40"],"word_bank":[],"answer_key":{"correct":"1; 41"}}]$chapter2$::jsonb);
CREATE OR REPLACE FUNCTION public._ahmed_nadawi_contest_step(_id uuid, _index integer DEFAULT NULL, _answer text DEFAULT NULL, _accept boolean DEFAULT false)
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
    IF a.question_index = 20 THEN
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
    IF a.question_index = 20 THEN
      a.completed_at := t;
      a.elapsed_ms := floor(extract(epoch FROM (t - a.started_at)) * 1000)::bigint;
    END IF;
  END IF;
  UPDATE public.ahmed_nadawi_contest_attempts SET question_index=a.question_index, question_started_at=a.question_started_at,
    answers=a.answers, score=a.score, completed_at=a.completed_at, elapsed_ms=a.elapsed_ms WHERE id=a.id;
  IF a.completed_at IS NOT NULL THEN
    RETURN jsonb_build_object('status','completed','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
      'completed_at',a.completed_at,'score',a.score,'total_questions',20,'elapsed_ms',a.elapsed_ms);
  END IF;
  item := a.items -> a.question_index;
  RETURN jsonb_build_object('status','active','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
    'question_index',a.question_index,'total_questions',20,'deadline_at',a.question_started_at + interval '60 seconds',
    'question',jsonb_build_object('kind',item->>'kind','prompt',item->>'prompt','choices',item->'choices','word_bank',item->'word_bank'));
END $$;

CREATE OR REPLACE FUNCTION public._ahmed_nadawi_admin_contest_step(_id uuid, _index integer DEFAULT NULL, _answer text DEFAULT NULL, _accept boolean DEFAULT false)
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
    IF a.question_index = 20 THEN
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
    IF a.question_index = 20 THEN
      a.completed_at := t;
      a.elapsed_ms := floor(extract(epoch FROM (t - a.started_at)) * 1000)::bigint;
    END IF;
  END IF;
  UPDATE public.ahmed_nadawi_contest_test_attempts SET question_index=a.question_index, question_started_at=a.question_started_at,
    answers=a.answers, score=a.score, completed_at=a.completed_at, elapsed_ms=a.elapsed_ms WHERE id=a.id;
  IF a.completed_at IS NOT NULL THEN
    RETURN jsonb_build_object('status','completed','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
      'completed_at',a.completed_at,'score',a.score,'total_questions',20,'elapsed_ms',a.elapsed_ms);
  END IF;
  item := a.items -> a.question_index;
  RETURN jsonb_build_object('status','active','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
    'question_index',a.question_index,'total_questions',20,'deadline_at',a.question_started_at + interval '60 seconds',
    'question',jsonb_build_object('kind',item->>'kind','prompt',item->>'prompt','choices',item->'choices','word_bank',item->'word_bank'));
END $$;

CREATE OR REPLACE FUNCTION public.start_ahmed_nadawi_admin_test(_curriculum text, _restart boolean DEFAULT false)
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
  IF jsonb_array_length(shuffled) IS DISTINCT FROM 20 THEN RAISE EXCEPTION 'QUESTION_BANK_INCOMPLETE'; END IF;
  INSERT INTO public.ahmed_nadawi_contest_test_attempts(user_id,curriculum,items,started_at,question_started_at)
    VALUES(auth.uid(),_curriculum,shuffled,t,t) ON CONFLICT(user_id) DO NOTHING RETURNING id INTO attempt_id;
  IF attempt_id IS NULL THEN SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_test_attempts WHERE user_id=auth.uid(); END IF;
  RETURN public._ahmed_nadawi_admin_contest_step(attempt_id);
END $$;

CREATE OR REPLACE FUNCTION public.start_ahmed_nadawi_contest(_curriculum text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  attempt_id uuid;
  shuffled jsonb;
  t timestamptz := clock_timestamp();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF clock_timestamp() < timestamptz '2026-11-29 20:30:00+03' THEN RAISE EXCEPTION 'CONTEST_NOT_OPEN'; END IF;
  SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid();
  IF FOUND THEN RETURN public._ahmed_nadawi_contest_step(attempt_id); END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar','en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;
  SELECT jsonb_agg(
    CASE WHEN q.item->>'kind'='mcq' THEN
      q.item || jsonb_build_object('choices',(SELECT jsonb_agg(option.value ORDER BY random()) FROM jsonb_array_elements(q.item->'choices') AS option(value)))
      ELSE q.item END ORDER BY random()) INTO shuffled
  FROM public.ahmed_nadawi_contest_questions q WHERE q.item->>'curriculum' = _curriculum;
  IF jsonb_array_length(shuffled) IS DISTINCT FROM 20 THEN RAISE EXCEPTION 'QUESTION_BANK_INCOMPLETE'; END IF;
  INSERT INTO public.ahmed_nadawi_contest_attempts(user_id,curriculum,items,started_at,question_started_at)
    VALUES(auth.uid(),_curriculum,shuffled,t,t) ON CONFLICT(user_id) DO NOTHING RETURNING id INTO attempt_id;
  IF attempt_id IS NULL THEN SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid(); END IF;
  RETURN public._ahmed_nadawi_contest_step(attempt_id);
END $$;

CREATE OR REPLACE FUNCTION public.get_ahmed_nadawi_contest_state()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE attempt_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF clock_timestamp() < timestamptz '2026-11-29 20:30:00+03' THEN RETURN jsonb_build_object('status','not_started','server_now',clock_timestamp()); END IF;
  SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid();
  IF NOT FOUND THEN RETURN jsonb_build_object('status','not_started','server_now',clock_timestamp()); END IF;
  RETURN public._ahmed_nadawi_contest_step(attempt_id);
END $$;

CREATE OR REPLACE FUNCTION public.submit_ahmed_nadawi_contest_answer(_attempt_id uuid, _question_index integer, _answer text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF clock_timestamp() < timestamptz '2026-11-29 20:30:00+03' THEN RAISE EXCEPTION 'CONTEST_NOT_OPEN'; END IF;
  RETURN public._ahmed_nadawi_contest_step(_attempt_id,_question_index,_answer,true);
END $$;

CREATE OR REPLACE FUNCTION public.get_ahmed_nadawi_contest_leaderboard(_curriculum text)
RETURNS TABLE(rank bigint, display_name text, score integer, elapsed_ms bigint, is_me boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t timestamptz := clock_timestamp();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar','en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;
  IF t < timestamptz '2026-11-29 20:30:00+03' THEN RETURN; END IF;
  UPDATE public.ahmed_nadawi_contest_attempts a SET
    completed_at = a.question_started_at + interval '60 seconds' * (20-a.question_index),
    elapsed_ms = floor(extract(epoch FROM (a.question_started_at + interval '60 seconds' * (20-a.question_index) - a.started_at))*1000)::bigint,
    answers = a.answers || (SELECT jsonb_agg(jsonb_build_object('index',i,'answer',NULL,'correct',false,'elapsed_ms',60000,'timed_out',true) ORDER BY i) FROM generate_series(a.question_index,19) i),
    question_started_at = a.question_started_at + interval '60 seconds' * (20-a.question_index),
    question_index = 20
  WHERE a.curriculum = _curriculum AND a.completed_at IS NULL AND t >= a.question_started_at + interval '60 seconds' * (20-a.question_index);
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
