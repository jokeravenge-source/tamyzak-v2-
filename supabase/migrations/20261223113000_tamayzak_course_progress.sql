-- Tamayzak Courses: self-confirmed PDF completions and subject-level cooldown.
-- Existing exam/plan documents and former course data are intentionally preserved.
create table if not exists public.course_pack_completions (
  user_id uuid not null references auth.users(id) on delete cascade,
  pack_id uuid not null references public.question_bank_pdfs(id) on delete cascade,
  subject text not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, pack_id)
);
create index if not exists course_pack_completions_user_subject_time
  on public.course_pack_completions(user_id, subject, completed_at desc);
create index if not exists course_exam_completions_user_subject_time
  on public.course_exam_completions(user_id, course_id, completed_at desc);
alter table public.course_pack_completions enable row level security;
revoke all on public.course_pack_completions from anon, authenticated;
grant select on public.course_pack_completions to authenticated;
drop policy if exists "Students read their own PDF exam completions" on public.course_pack_completions;
create policy "Students read their own PDF exam completions"
  on public.course_pack_completions for select to authenticated using (user_id = auth.uid());

create or replace function public.assert_tamayzak_course_available(p_user uuid, p_subject text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  scheduled_at timestamptz;
  latest_completed timestamptz;
begin
  -- Per-user, per-subject lock serializes completions across PDF and graded exams/devices.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_subject, 0));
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

create or replace function public.complete_course_pack(p_pack_id uuid)
returns timestamptz language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  pack_subject text;
  done_at timestamptz;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select subject into pack_subject from public.question_bank_pdfs where id = p_pack_id and is_published;
  if pack_subject is null then raise exception 'course_exam_not_found'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':' || pack_subject, 0));
  select completed_at into done_at from public.course_pack_completions where user_id = uid and pack_id = p_pack_id;
  if done_at is not null then return done_at; end if;
  perform public.assert_tamayzak_course_available(uid, pack_subject);
  insert into public.course_pack_completions(user_id, pack_id, subject)
    values (uid, p_pack_id, pack_subject) returning completed_at into done_at;
  return done_at;
end;
$$;
revoke all on function public.complete_course_pack(uuid) from public, anon, authenticated;
grant execute on function public.complete_course_pack(uuid) to authenticated;

create or replace function public.guard_tamayzak_course_exam_completion()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  subject_code text;
  existing_at timestamptz;
begin
  -- Retakes and grading updates cannot reset a student's original cooldown.
  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id or new.exam_id is distinct from old.exam_id
       or new.course_id is distinct from old.course_id then
      raise exception 'course_completion_identity_immutable';
    end if;
    new.completed_at := old.completed_at;
    return new;
  end if;
  select course_id into subject_code from public.course_exams where id = new.exam_id;
  if subject_code is null then raise exception 'course_exam_not_found'; end if;
  new.course_id := subject_code;
  if auth.uid() = new.user_id then
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text || ':' || subject_code, 0));
    select completed_at into existing_at from public.course_exam_completions
      where user_id = new.user_id and exam_id = new.exam_id;
    if existing_at is not null then
      new.completed_at := existing_at;
    else
      perform public.assert_tamayzak_course_available(new.user_id, subject_code);
      new.completed_at := now();
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_tamayzak_course_exam_completion() from public, anon, authenticated;
drop trigger if exists guard_tamayzak_course_exam_completion on public.course_exam_completions;
create trigger guard_tamayzak_course_exam_completion
before insert or update on public.course_exam_completions
for each row execute function public.guard_tamayzak_course_exam_completion();
