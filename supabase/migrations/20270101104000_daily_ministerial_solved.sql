-- Keep self-reviewed answers separate from graded attempts: seeing a model
-- answer is not a correct/incorrect grade and must not change mastery or points.
create table if not exists public.ministerial_daily_solved (
  user_id uuid not null references auth.users(id) on delete cascade,
  study_day date not null,
  subject text not null,
  chapter text not null,
  question_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, study_day, subject, chapter, question_key)
);
alter table public.ministerial_daily_solved enable row level security;
revoke all on public.ministerial_daily_solved from public, anon, authenticated;

-- The current authenticated user and Baghdad date are determined on the
-- server, rather than accepting student IDs or backdated receipts.
create or replace function public.record_ministerial_solved(
  _subject text, _chapter text, _question_key text
) returns boolean
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  _uid uuid := auth.uid();
begin
  if _uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if _subject is null or _subject not in ('physics','chemistry','biology','arabic','islamic','math','english','french')
     or _chapter is null or _chapter !~ '^[1-9][0-9]?$'
     or _question_key is null or _question_key !~ '^[0-9a-f]{1,8}$'
  then raise exception 'Invalid ministerial question' using errcode = '22023'; end if;

  insert into public.ministerial_daily_solved (user_id, study_day, subject, chapter, question_key)
  values (_uid, (now() at time zone 'Asia/Baghdad')::date, _subject, _chapter, _question_key)
  on conflict do nothing;
  return true;
end;
$$;

create or replace function public.daily_ministerial_solved_count()
returns integer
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
    select count(*)::integer from (
      select subject, chapter, question_key from public.ministerial_daily_solved
        where user_id = _uid and study_day = _day
      union
      select subject, chapter, question_key from public.topic_practice_attempts
        where user_id = _uid and source = 'ministerial_bank'
          and created_at >= _start and created_at < _end
    ) as unique_questions
  );
end;
$$;
revoke all on function public.record_ministerial_solved(text,text,text), public.daily_ministerial_solved_count() from public, anon, authenticated;
grant execute on function public.record_ministerial_solved(text,text,text), public.daily_ministerial_solved_count() to authenticated;
