-- Student-selected free/scheduled exam mode. Existing plans and completions are preserved.
alter table public.course_exam_plans
  add column if not exists exam_mode text not null default 'scheduled',
  add column if not exists free_curriculum text;
alter table public.course_exam_plans drop constraint if exists course_exam_mode_valid;
alter table public.course_exam_plans add constraint course_exam_mode_valid check (exam_mode in ('scheduled', 'free'));
alter table public.course_exam_plans drop constraint if exists course_free_curriculum_valid;
alter table public.course_exam_plans add constraint course_free_curriculum_valid check (free_curriculum is null or free_curriculum in ('ar', 'en'));

-- Security invoker: the existing own-row RLS remains authoritative. Switching
-- never updates custom_exams or a date, and never creates a completion.
create or replace function public.set_course_exam_mode(p_mode text, p_curriculum text default null)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_mode is null or p_mode not in ('scheduled','free') or
      (p_curriculum is not null and p_curriculum not in ('ar','en')) then
    raise exception 'invalid_course_exam_mode' using errcode = '22023';
  end if;
  insert into public.course_exam_plans (user_id, exam_mode, free_curriculum)
    values (uid, p_mode, p_curriculum)
    on conflict (user_id) do update
    set exam_mode = excluded.exam_mode,
        free_curriculum = coalesce(excluded.free_curriculum, course_exam_plans.free_curriculum);
end;
$$;
revoke all on function public.set_course_exam_mode(text,text) from public, anon, authenticated;
grant execute on function public.set_course_exam_mode(text,text) to authenticated;

create or replace function public.assert_tamayzak_course_available(p_user uuid, p_subject text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  scheduled_at timestamptz;
  latest_completed timestamptz;
begin
  -- Per-user, per-subject lock serializes completions across PDF and graded exams/devices.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_subject, 0));
  -- The voluntary free mode bypasses only scheduling, never authentication,
  -- publication, completion uniqueness, or subject restrictions.
  if p_subject = any(array['islamic','arabic','english','math','physics','chemistry','biology'])
     and exists (select 1 from public.course_exam_plans where user_id = p_user and exam_mode = 'free'
                 and free_curriculum in ('ar','en')) then
    return;
  end if;
  select min(((e->>'date') || ' ' || (e->>'time'))::timestamp at time zone 'Asia/Baghdad')
    into scheduled_at
    from public.course_exam_plans p
    cross join lateral jsonb_array_elements(coalesce(p.custom_exams::jsonb, '[]'::jsonb)) e
    where p.user_id = p_user and e->>'subject' = p_subject;
  if scheduled_at is null then
    raise exception 'course_plan_required';
  end if;
  if now() < scheduled_at then
    raise exception 'course_exam_not_due';
  end if;
  select max(ts) into latest_completed from (
    select completed_at as ts from public.course_pack_completions
      where user_id = p_user and subject = p_subject
    union all
    select completed_at as ts from public.course_exam_completions
      where user_id = p_user and course_id = p_subject
  ) all_completions;
  if latest_completed is not null and now() < latest_completed + interval '48 hours' then
    raise exception 'course_exam_cooldown';
  end if;
end;
$$;
revoke all on function public.assert_tamayzak_course_available(uuid,text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_custom_course_reminders(_at timestamptz DEFAULT now())
RETURNS TABLE (delivery_id uuid, telegram_id bigint, exams jsonb)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH local_clock AS (
    SELECT _at AT TIME ZONE 'Asia/Baghdad' AS t
  ), candidates AS (
    SELECT p.user_id, v.telegram_user_id, daily.exams,
      'custom-course-exams:' || p.user_id || ':' || local_clock.t::date AS reminder_key
    FROM local_clock
    JOIN public.course_exam_plans p ON p.custom_exams IS NOT NULL AND p.exam_mode = 'scheduled'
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

notify pgrst, 'reload schema';
