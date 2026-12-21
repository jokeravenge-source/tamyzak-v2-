BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS telegram_custom_courses_exam_hour
ON public.telegram_notifications_sent (notification_key)
WHERE notification_key LIKE 'custom-course-exam-hour:%';

CREATE OR REPLACE FUNCTION public.claim_custom_course_exam_hour_reminders(_at timestamptz DEFAULT now())
RETURNS TABLE (delivery_id uuid, telegram_id bigint, exams jsonb)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH exam_window AS (
    SELECT (_at + interval '50 minutes') AT TIME ZONE 'Asia/Baghdad' AS after_time,
      (_at + interval '1 hour') AT TIME ZONE 'Asia/Baghdad' AS through_time
  ), candidates AS (
    SELECT v.telegram_user_id, e.value AS exam,
      concat_ws(':', 'custom-course-exam-hour', p.user_id, e.value->>'subject', e.value->>'chapter',
        e.value->>'curriculum', e.value->>'date', e.value->>'time') AS reminder_key
    FROM exam_window w
    JOIN public.course_exam_plans p ON p.custom_exams IS NOT NULL
    JOIN public.telegram_verifications v ON v.user_id = p.user_id AND v.verified AND v.telegram_user_id > 0
    CROSS JOIN LATERAL jsonb_array_elements(p.custom_exams) e
    WHERE (e.value->>'date') BETWEEN to_char(w.after_time, 'YYYY-MM-DD') AND to_char(w.through_time, 'YYYY-MM-DD')
      AND ((e.value->>'date') || ' ' || (e.value->>'time'))::timestamp > w.after_time
      AND ((e.value->>'date') || ' ' || (e.value->>'time'))::timestamp <= w.through_time
  ), pending AS (
    SELECT c.*
    FROM candidates c
    WHERE NOT EXISTS (
      SELECT 1 FROM public.telegram_notifications_sent n WHERE n.notification_key = c.reminder_key
    )
    ORDER BY c.exam->>'date', c.exam->>'time', c.reminder_key
    LIMIT 24
  ), claims AS (
    INSERT INTO public.telegram_notifications_sent (notification_key, telegram_user_id)
    SELECT reminder_key, telegram_user_id FROM pending
    ON CONFLICT DO NOTHING
    RETURNING id, notification_key, telegram_user_id
  )
  SELECT claims.id, claims.telegram_user_id, jsonb_build_array(pending.exam)
  FROM claims JOIN pending ON pending.reminder_key = claims.notification_key;
$$;
REVOKE ALL ON FUNCTION public.claim_custom_course_exam_hour_reminders(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_custom_course_exam_hour_reminders(timestamptz) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
