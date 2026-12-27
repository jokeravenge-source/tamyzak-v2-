-- One contest, two equivalent question sets. Existing single-language rounds remain unchanged.
alter table public.telegram_quiz_rounds add column english_questions jsonb;
alter table public.telegram_quiz_rounds add column has_english boolean generated always as (english_questions is not null) stored;
alter table public.telegram_quiz_attempts add column quiz_language text check (quiz_language in ('ar','en'));
alter table public.telegram_quiz_rounds add constraint bilingual_quiz_question_count
  check (english_questions is null or (jsonb_typeof(english_questions)='array' and jsonb_array_length(english_questions)=question_count and length(slug)<=37));

create function public.telegram_quiz_validate_english() returns trigger
language plpgsql set search_path=pg_catalog,public as $$
declare q jsonb;
begin
  if tg_op='UPDATE' and old.status <> 'draft' and new.english_questions is distinct from old.english_questions
    then raise exception 'Published English quiz contents cannot be changed'; end if;
  if new.english_questions is null then return new; end if;
  for q in select value from jsonb_array_elements(new.english_questions) loop
    if jsonb_typeof(q) is distinct from 'object'
        or jsonb_typeof(q->'source') is distinct from 'string'
        or length(trim(q->>'source')) not between 1 and 250
        or jsonb_typeof(q->'stem') is distinct from 'string'
        or length(trim(q->>'stem')) not between 1 and 500
        or jsonb_typeof(q->'options') is distinct from 'array'
        or jsonb_typeof(q->'correct') is distinct from 'number'
        or not coalesce(q->>'correct' ~ '^[0-3]$', false)
    then raise exception 'Each quiz question requires source, stem, options and a 0-based correct index'; end if;
    if jsonb_array_length(q->'options') <> 4
        or exists(select 1 from jsonb_array_elements(q->'options') v
                  where jsonb_typeof(v) is distinct from 'string' or length(trim(v #>> '{}')) not between 1 and 400)
        or (select count(distinct lower(trim(value))) from jsonb_array_elements_text(q->'options')) <> 4
    then raise exception 'Each quiz question needs four distinct nonempty choices'; end if;
    if q ? 'shuffle_options' and jsonb_typeof(q->'shuffle_options') is distinct from 'boolean'
    then raise exception 'shuffle_options must be boolean'; end if;
  end loop;
  if (select count(distinct lower(trim(v->>'stem'))) from jsonb_array_elements(new.english_questions) v) <> new.question_count
  then raise exception 'Quiz question stems must be distinct'; end if;
  return new;
end;
$$;
revoke all on function public.telegram_quiz_validate_english() from public,anon,authenticated;
create trigger telegram_quiz_validate_english before insert or update on public.telegram_quiz_rounds
for each row execute function public.telegram_quiz_validate_english();

CREATE OR REPLACE FUNCTION public.telegram_quiz_step(_player bigint, _mode text, _slug text DEFAULT NULL::text, _attempt uuid DEFAULT NULL::uuid, _position integer DEFAULT NULL::integer, _choice integer DEFAULT NULL::integer, _allow_test boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  r public.telegram_quiz_rounds%rowtype;
  a public.telegram_quiz_attempts%rowtype;
  q jsonb;
  pos integer;
  t timestamptz;
  rank_number bigint;
  winners jsonb;
  requested_language text;
begin
  if _player is null or _player < 1 or _mode is null or _mode not in ('start','answer','board')
    then return jsonb_build_object('state','unavailable'); end if;
  if _mode = 'answer' then
    select * into a from public.telegram_quiz_attempts where id=_attempt and telegram_id=_player for update;
    if not found then return jsonb_build_object('state','unavailable'); end if;
    select * into r from public.telegram_quiz_rounds where id=a.round_id;
  elsif _slug is not null then
    select * into r from public.telegram_quiz_rounds where slug=_slug and status in ('published','closed');
    if r.id is null and _slug ~ '_(ar|en)$' then
      requested_language := right(_slug,2);
      select * into r from public.telegram_quiz_rounds where slug=left(_slug,length(_slug)-3)
        and has_english and status in ('published','closed');
    end if;
  else
    select * into r from public.telegram_quiz_rounds
      where not test_only and status in ('published','closed') and opens_at <= clock_timestamp()
      order by (status='published' and closes_at > clock_timestamp()) desc, opens_at desc, id limit 1;
  end if;
  if r.id is null or (r.test_only and not coalesce(_allow_test,false) and not exists
      (select 1 from public.telegram_quiz_tester where singleton and telegram_id=_player))
    then return jsonb_build_object('state','unavailable'); end if;
  t := clock_timestamp();

  if _mode = 'board' then
    if r.status = 'published' and t < r.closes_at then return jsonb_build_object('state','not_closed'); end if;
    with ranked as (
      select alias,correct_count,elapsed_ms,rank() over(order by correct_count desc,elapsed_ms) place
      from public.telegram_quiz_attempts where round_id=r.id and finished_at is not null
    )
    select coalesce(jsonb_agg(to_jsonb(board) order by place,alias),'[]'::jsonb) into winners
      from (select * from ranked order by place,alias limit 10) board;
    select * into a from public.telegram_quiz_attempts where round_id=r.id and telegram_id=_player;
    if a.finished_at is not null then
      select 1+count(*) into rank_number from public.telegram_quiz_attempts x
      where x.round_id=r.id and x.finished_at is not null
        and (x.correct_count > a.correct_count or (x.correct_count = a.correct_count and x.elapsed_ms < a.elapsed_ms));
    end if;
    return jsonb_build_object('state','board','title',r.title,'total',r.question_count,'winners',winners,'rank',rank_number);
  end if;

  if _mode = 'start' then
    select * into a from public.telegram_quiz_attempts where round_id=r.id and telegram_id=_player for update;
    if a.id is null then
      if r.status <> 'published' or t < r.opens_at or t >= r.closes_at
        then return jsonb_build_object('state','unavailable'); end if;
      if r.has_english and requested_language is null then
        return jsonb_build_object('state','choose_language','slug',r.slug,'title',r.title,'total',r.question_count,'limit_seconds',r.attempt_seconds);
      end if;
      insert into public.telegram_quiz_attempts(round_id,telegram_id,shuffled,quiz_language)
      values (r.id,_player,public.telegram_quiz_shuffle(case when r.has_english and requested_language='en' then r.english_questions else r.questions end),
        case when r.has_english then requested_language else null end)
      on conflict (round_id,telegram_id) do nothing;
      select * into a from public.telegram_quiz_attempts where round_id=r.id and telegram_id=_player for update;
      t := clock_timestamp();
    end if;
    t := clock_timestamp();
  end if;

  if r.has_english then
    r.title := r.title || case when a.quiz_language='en' then ' (English)' else ' (العربي)' end;
  end if;
  if a.finished_at is not null then
    return jsonb_build_object('state','completed','title',r.title,'slug',r.slug,'total',r.question_count,
                              'score',a.correct_count,'elapsed_ms',a.elapsed_ms,'alias',a.alias);
  end if;
  if r.status <> 'published' or t < r.opens_at or t >= r.closes_at
    then return jsonb_build_object('state','unavailable'); end if;
  if t >= a.started_at + make_interval(secs => r.attempt_seconds)
    then return jsonb_build_object('state','expired'); end if;
  pos := jsonb_array_length(a.answers);
  if _mode='answer' then
    if _position is distinct from pos or _choice is null or _choice not between 0 and 3
      then return jsonb_build_object('state','stale'); end if;
    q := a.shuffled->pos;
    a.correct_count := a.correct_count + case when _choice = (q->>'correct')::int then 1 else 0 end;
    if pos+1 = r.question_count then
      a.finished_at := t;
      a.elapsed_ms := greatest(0, floor(extract(epoch from t-a.started_at)*1000)::bigint);
    end if;
    update public.telegram_quiz_attempts
      set answers=answers||to_jsonb(_choice),correct_count=a.correct_count,finished_at=a.finished_at,elapsed_ms=a.elapsed_ms
      where id=a.id;
    if a.finished_at is not null then
      return jsonb_build_object('state','completed','title',r.title,'slug',r.slug,'total',r.question_count,
                                'score',a.correct_count,'elapsed_ms',a.elapsed_ms,'alias',a.alias);
    end if;
    pos := pos+1;
  end if;
  q := a.shuffled->pos;
  return jsonb_build_object('state','question','attempt',a.id,'slug',r.slug,'title',r.title,
    'position',pos,'total',r.question_count,'stem',q->>'stem','options',q->'options','limit_seconds',r.attempt_seconds,'quiz_language',a.quiz_language);
end;
$function$;
revoke all on function public.telegram_quiz_step(bigint,text,text,uuid,integer,integer,boolean) from public,anon,authenticated;
grant execute on function public.telegram_quiz_step(bigint,text,text,uuid,integer,integer,boolean) to service_role;
