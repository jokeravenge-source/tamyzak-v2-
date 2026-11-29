-- Time allowance follows the original question ID, not its randomized position.
CREATE OR REPLACE FUNCTION public._ahmed_question_seconds(item jsonb)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $duration$
  SELECT CASE WHEN item->>'id' IN ('ch2-ar-18','ch2-ar-19','ch2-ar-20','ch2-en-18','ch2-en-19','ch2-en-20') THEN 1200 ELSE 60 END;
$duration$;
REVOKE ALL ON FUNCTION public._ahmed_question_seconds(jsonb) FROM PUBLIC, anon, authenticated;

