-- Rooms may start with three accepted students. Keep the same minimum when
-- the existing settlement job pays the pot, including rooms already past their end time.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.settle_due_all_or_nothing_challenges()'::regprocedure);
  previous_rule constant text := '_participant_count >= 5';
  corrected_rule constant text := '_participant_count >= 3';
BEGIN
  IF strpos(definition, previous_rule) = 0 THEN
    IF strpos(definition, corrected_rule) = 0 THEN
      RAISE EXCEPTION 'All or Nothing settlement minimum was not recognized';
    END IF;
    RETURN;
  END IF;
  IF cardinality(string_to_array(definition, previous_rule)) <> 2 OR strpos(definition, corrected_rule) <> 0 THEN
    RAISE EXCEPTION 'All or Nothing settlement minimum is ambiguous';
  END IF;
  EXECUTE replace(definition, previous_rule, corrected_rule);
END
$migration$;
