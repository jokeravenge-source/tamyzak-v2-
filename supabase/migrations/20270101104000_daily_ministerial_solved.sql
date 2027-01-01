-- The student's self-assessment is not an AI grade or a points award.
create table if not exists public.ministerial_daily_solved (
  user_id uuid not null references auth.users(id) on delete cascade,
  study_day date not null,
  subject text not null,
  chapter text not null,
  question_key text not null,
  good boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, study_day, subject, chapter, question_key)
);
alter table public.ministerial_daily_solved enable row level security;
revoke all on public.ministerial_daily_solved from public, anon, authenticated;

create or replace function public.record_ministerial_solved(
  _subject text, _chapter text, _question_key text, _good boolean,
  _question text, _model_answer text, _language text, _student_answer text default null
) returns boolean
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  _uid uuid := auth.uid();
  _changed boolean;
  _mistake_id uuid;
  _ref text := 'ministerial:' || _subject || ':' || _chapter || ':' || _question_key;
begin
  if _uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if _subject is null or _subject not in ('physics','chemistry','biology','arabic','islamic','math','english','french')
     or _chapter is null or _chapter !~ '^[1-9][0-9]?$'
     or _question_key is null or _question_key !~ '^[0-9a-f]{1,8}$'
     or _good is null or _language is null or _language not in ('ar','en')
     or nullif(btrim(_question), '') is null or nullif(btrim(_model_answer), '') is null
     or length(_question) > 4000 or length(_model_answer) > 20000 or length(coalesce(_student_answer,'')) > 4000
  then raise exception 'Invalid ministerial question' using errcode = '22023'; end if;

  -- ON CONFLICT serializes concurrent evaluations of a student's question.
  -- A repeated request with the same rating is intentionally idempotent.
  insert into public.ministerial_daily_solved (user_id, study_day, subject, chapter, question_key, good)
  values (_uid, (now() at time zone 'Asia/Baghdad')::date, _subject, _chapter, _question_key, _good)
  on conflict (user_id, study_day, subject, chapter, question_key)
  do update set good = excluded.good where ministerial_daily_solved.good is distinct from excluded.good
  returning true into _changed;

  if _changed then
    if not _good then
      select public.record_mistake('ministerial_questions', _question, _ref, _subject, _chapter,
        _language, '[]'::jsonb, _model_answer, nullif(btrim(coalesce(_student_answer,'')),''), null) into _mistake_id;
      if _mistake_id is null then raise exception 'Could not record mistake'; end if;
      -- If the same paired question is assessed in another language, keep
      -- the saved question consistent with its newly saved model answer.
      update public.my_mistakes set question = _question, language = _language
        where id = _mistake_id and user_id = _uid;
    else
      -- A later successful self-assessment resolves precisely this question
      -- from the mistakes queue, never a student's unrelated mistakes.
      select id into _mistake_id from public.my_mistakes
        where user_id = _uid and source = 'ministerial_questions' and ref_id = _ref and not resolved;
      if _mistake_id is not null then perform public.resolve_mistake(_mistake_id, true); end if;
    end if;
  end if;
  return true;
end;
$$;

create or replace function public.daily_ministerial_solved_count()
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
declare
  _uid uuid := auth.uid();
  _day date := (now() at time zone 'Asia/Baghdad')::date;
  _start timestamptz := _day::timestamp at time zone 'Asia/Baghdad';
  _end timestamptz := (_day + 1)::timestamp at time zone 'Asia/Baghdad';
begin
  if _uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  return (
    with attempts as (
      select subject, chapter, question_key, good, created_at, 0 as priority from public.ministerial_daily_solved
        where user_id = _uid and study_day = _day
      union all
      select subject, chapter, question_key, correct as good, created_at, 1 as priority from public.topic_practice_attempts
        where user_id = _uid and source = 'ministerial_bank'
          and created_at >= _start and created_at < _end
    ), unique_questions as (
      select distinct on (subject, chapter, question_key) good from attempts
      order by subject, chapter, question_key, priority, created_at desc, good desc
    )
    select jsonb_build_object('total', count(*), 'good', count(*) filter (where good),
      'needs_review', count(*) filter (where not good))
    from unique_questions
  );
end;
$$;
revoke all on function public.record_ministerial_solved(text,text,text,boolean,text,text,text,text), public.daily_ministerial_solved_count() from public, anon, authenticated;
grant execute on function public.record_ministerial_solved(text,text,text,boolean,text,text,text,text), public.daily_ministerial_solved_count() to authenticated;
