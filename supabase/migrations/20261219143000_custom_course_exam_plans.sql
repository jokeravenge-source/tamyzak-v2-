BEGIN;

CREATE OR REPLACE FUNCTION public.valid_custom_course_exams(exams jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog AS $$
DECLARE
  entry jsonb;
  seen text[] := '{}';
  identity_key text;
BEGIN
  IF jsonb_typeof(exams) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(exams) > 17 THEN RETURN false; END IF;

  FOR entry IN SELECT value FROM jsonb_array_elements(exams) LOOP
    IF jsonb_typeof(entry) IS DISTINCT FROM 'object'
      OR coalesce(entry->>'curriculum','') NOT IN ('ar','en')
      OR coalesce(entry->>'time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      OR coalesce(entry->>'date','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
      OR NOT coalesce(CASE entry->>'subject'
        WHEN 'physics' THEN entry->>'chapter' = 'phys-3' OR (entry->>'chapter' = 'phys-1' AND entry->>'curriculum' = 'ar')
        WHEN 'chemistry' THEN entry->>'chapter' = 'chem-3'
        WHEN 'biology' THEN entry->>'chapter' = 'bio-3'
        WHEN 'math' THEN entry->>'chapter' = 'math-3'
        WHEN 'english' THEN entry->>'chapter' IN ('eng-g3','eng-r3')
        WHEN 'arabic' THEN entry->>'chapter' = 'ar-taqdim'
        WHEN 'islamic' THEN entry->>'chapter' = 'isl-3'
        ELSE false END, false)
    THEN RETURN false; END IF;
    PERFORM (entry->>'date')::date;
    identity_key := concat_ws(':', entry->>'subject', entry->>'chapter', entry->>'curriculum');
    IF identity_key = ANY(seen) THEN RETURN false; END IF;
    seen := array_append(seen, identity_key);
  END LOOP;
  RETURN true;
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RETURN false;
END $$;

ALTER TABLE public.course_exam_plans ADD COLUMN IF NOT EXISTS custom_exams jsonb;
ALTER TABLE public.course_exam_plans DROP CONSTRAINT IF EXISTS course_exam_plans_custom_exams_valid;
ALTER TABLE public.course_exam_plans ADD CONSTRAINT course_exam_plans_custom_exams_valid
CHECK (custom_exams IS NULL OR (subjects = '{}' AND public.valid_custom_course_exams(custom_exams)));

CREATE UNIQUE INDEX IF NOT EXISTS telegram_custom_courses_account_day
ON public.telegram_notifications_sent (notification_key)
WHERE notification_key LIKE 'custom-course-exams:%';

CREATE OR REPLACE FUNCTION public.claim_custom_course_reminders(_at timestamptz DEFAULT now())
RETURNS TABLE (delivery_id uuid, telegram_id bigint, exams jsonb)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH local_clock AS (
    SELECT _at AT TIME ZONE 'Asia/Baghdad' AS t
  ), candidates AS (
    SELECT p.user_id, v.telegram_user_id, daily.exams,
      'custom-course-exams:' || p.user_id || ':' || local_clock.t::date AS reminder_key
    FROM local_clock
    JOIN public.course_exam_plans p ON p.custom_exams IS NOT NULL
    JOIN public.telegram_verifications v ON v.user_id = p.user_id AND v.verified AND v.telegram_user_id > 0
    CROSS JOIN LATERAL (
      SELECT jsonb_agg(e.value ORDER BY e.value->>'time', e.value->>'subject', e.value->>'chapter') AS exams
      FROM jsonb_array_elements(p.custom_exams) e
      WHERE e.value->>'date' = to_char(local_clock.t, 'YYYY-MM-DD')
    ) daily
    WHERE local_clock.t::time >= time '07:00' AND local_clock.t::time < time '12:00' AND daily.exams IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.telegram_notifications_sent n
        WHERE n.notification_key = 'custom-course-exams:' || p.user_id || ':' || local_clock.t::date
      )
    ORDER BY p.user_id LIMIT 16
  ), claims AS (
    INSERT INTO public.telegram_notifications_sent (notification_key, telegram_user_id)
    SELECT reminder_key, telegram_user_id FROM candidates
    ON CONFLICT DO NOTHING
    RETURNING id, notification_key, telegram_user_id
  )
  SELECT claims.id, claims.telegram_user_id, candidates.exams
  FROM claims JOIN candidates ON candidates.reminder_key = claims.notification_key
    AND candidates.telegram_user_id = claims.telegram_user_id;
$$;
REVOKE ALL ON FUNCTION public.claim_custom_course_reminders(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_custom_course_reminders(timestamptz) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
