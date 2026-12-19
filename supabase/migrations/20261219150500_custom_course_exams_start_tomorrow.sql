BEGIN;

CREATE OR REPLACE FUNCTION public.check_custom_course_exam_dates() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  first_date date := (statement_timestamp() AT TIME ZONE 'Asia/Baghdad')::date + 1;
  previous_exams jsonb := '[]'::jsonb;
BEGIN
  IF NEW.custom_exams IS NULL THEN RETURN NEW; END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.custom_exams IS NOT DISTINCT FROM OLD.custom_exams THEN RETURN NEW; END IF;
    previous_exams := coalesce(OLD.custom_exams, '[]'::jsonb);
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(NEW.custom_exams) AS scheduled(exam)
    WHERE (scheduled.exam->>'date')::date < first_date
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(previous_exams) AS existing(exam)
      WHERE existing.exam = scheduled.exam
    )
  ) THEN
    RAISE EXCEPTION 'course_exam_date_too_early' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

-- AFTER applies this to the final INSERT or UPDATE, including an upsert.
CREATE OR REPLACE TRIGGER course_exam_plans_check_custom_dates
AFTER INSERT OR UPDATE OF custom_exams ON public.course_exam_plans
FOR EACH ROW EXECUTE FUNCTION public.check_custom_course_exam_dates();
REVOKE ALL ON FUNCTION public.check_custom_course_exam_dates() FROM PUBLIC, anon, authenticated;

COMMIT;
