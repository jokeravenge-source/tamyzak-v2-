-- Telegram quiz data is private. Only the authenticated bot gateway invokes these RPCs.
create table public.telegram_quiz_rounds (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9_]{1,40}$'),
  title text not null check (length(title) between 1 and 120),
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 30),
  question_count integer not null default 15 check (question_count between 1 and 30),
  attempt_seconds integer not null default 900 check (attempt_seconds between 30 and 3600),
  test_only boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  opens_at timestamptz,
  closes_at timestamptz,
  check (jsonb_array_length(questions) = question_count),
  check (status = 'draft' or (opens_at is not null and closes_at is not null and opens_at < closes_at))
);
create table public.telegram_quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.telegram_quiz_rounds(id) on delete restrict,
  telegram_id bigint not null check (telegram_id > 0),
  alias text not null default ('Player ' || left(replace(gen_random_uuid()::text,'-',''),12)),
  shuffled jsonb not null check (jsonb_typeof(shuffled) = 'array'),
  answers jsonb not null default '[]',
  started_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  elapsed_ms bigint,
  correct_count integer not null default 0,
  unique (round_id, telegram_id),
  unique (round_id, alias)
);
create index telegram_quiz_finished_rank on public.telegram_quiz_attempts
  (round_id, correct_count desc, elapsed_ms, alias) where finished_at is not null;
alter table public.telegram_quiz_rounds enable row level security;
alter table public.telegram_quiz_attempts enable row level security;
revoke all on public.telegram_quiz_rounds, public.telegram_quiz_attempts from public, anon, authenticated;
grant select, insert, update on public.telegram_quiz_rounds, public.telegram_quiz_attempts to service_role;

create table public.telegram_quiz_tester (
  singleton boolean primary key default true check (singleton),
  telegram_id bigint not null check (telegram_id > 0),
  bound_at timestamptz not null default clock_timestamp()
);
alter table public.telegram_quiz_tester enable row level security;
revoke all on public.telegram_quiz_tester from public, anon, authenticated;
grant select, insert on public.telegram_quiz_tester to service_role;

-- The webhook calls this only after validating the one-time capability and
-- matching the sender in the authenticated private Telegram update.
create function public.telegram_quiz_bind_tester(_player bigint) returns boolean
language plpgsql volatile set search_path = pg_catalog, public as $$
declare bound boolean;
begin
  if _player is null or _player < 1 then return false; end if;
  insert into public.telegram_quiz_tester(singleton,telegram_id)
    values (true,_player) on conflict (singleton) do nothing returning true into bound;
  return coalesce(bound,false);
end;
$$;
revoke all on function public.telegram_quiz_bind_tester(bigint) from public, anon, authenticated;
grant execute on function public.telegram_quiz_bind_tester(bigint) to service_role;

create function public.telegram_quiz_validate_round() returns trigger
language plpgsql set search_path = pg_catalog, public as $$
declare q jsonb;
begin
  if tg_op = 'UPDATE' and old.status <> 'draft'
      and (new.slug, new.title, new.questions, new.question_count, new.attempt_seconds, new.test_only, new.opens_at, new.closes_at)
       is distinct from
          (old.slug, old.title, old.questions, old.question_count, old.attempt_seconds, old.test_only, old.opens_at, old.closes_at)
  then raise exception 'Published quiz contents and schedule cannot be changed'; end if;
  if tg_op = 'UPDATE' and ((old.status = 'closed' and new.status <> 'closed')
      or (old.status = 'published' and new.status = 'draft'))
  then raise exception 'Published or closed rounds cannot be reset'; end if;
  for q in select value from jsonb_array_elements(new.questions) loop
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
  if (select count(distinct lower(trim(v->>'stem'))) from jsonb_array_elements(new.questions) v) <> new.question_count
  then raise exception 'Quiz question stems must be distinct'; end if;
  return new;
end;
$$;
revoke all on function public.telegram_quiz_validate_round() from public, anon, authenticated;
create trigger telegram_quiz_validate_round before insert or update on public.telegram_quiz_rounds
for each row execute function public.telegram_quiz_validate_round();

create function public.telegram_quiz_shuffle(_questions jsonb) returns jsonb
language sql volatile set search_path = pg_catalog, public as $$
  select jsonb_agg(
    case when coalesce((q->>'shuffle_options')::boolean,false) then
      (select jsonb_build_object('stem',q->>'stem','options',jsonb_agg(opt order by n),
                                 'correct',min(n-1) filter (where old_n = (q->>'correct')::int + 1))
       from (select opt,old_n,row_number() over (order by random()) n
             from jsonb_array_elements(q->'options') with ordinality opts(opt,old_n)) shuffled_options)
    else jsonb_build_object('stem',q->>'stem','options',q->'options','correct',q->'correct') end
  order by random())
  from jsonb_array_elements(_questions) q;
$$;
revoke all on function public.telegram_quiz_shuffle(jsonb) from public, anon, authenticated;
grant execute on function public.telegram_quiz_shuffle(jsonb) to service_role;

-- Serialize answers for one attempt. Stale/duplicate callbacks never increment the score.
create function public.telegram_quiz_step(
  _player bigint, _mode text, _slug text default null, _attempt uuid default null,
  _position integer default null, _choice integer default null, _allow_test boolean default false
) returns jsonb language plpgsql volatile set search_path = pg_catalog, public as $$
declare
  r public.telegram_quiz_rounds%rowtype;
  a public.telegram_quiz_attempts%rowtype;
  q jsonb;
  pos integer;
  t timestamptz;
  rank_number bigint;
  winners jsonb;
begin
  if _player is null or _player < 1 or _mode is null or _mode not in ('start','answer','board')
    then return jsonb_build_object('state','unavailable'); end if;
  if _mode = 'answer' then
    select * into a from public.telegram_quiz_attempts where id=_attempt and telegram_id=_player for update;
    if not found then return jsonb_build_object('state','unavailable'); end if;
    select * into r from public.telegram_quiz_rounds where id=a.round_id;
  elsif _slug is not null then
    select * into r from public.telegram_quiz_rounds where slug=_slug and status in ('published','closed');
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
      insert into public.telegram_quiz_attempts(round_id,telegram_id,shuffled)
      values (r.id,_player,public.telegram_quiz_shuffle(r.questions))
      on conflict (round_id,telegram_id) do nothing;
      select * into a from public.telegram_quiz_attempts where round_id=r.id and telegram_id=_player for update;
      t := clock_timestamp();
    end if;
    t := clock_timestamp();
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
    'position',pos,'total',r.question_count,'stem',q->>'stem','options',q->'options','limit_seconds',r.attempt_seconds);
end;
$$;
revoke all on function public.telegram_quiz_step(bigint,text,text,uuid,integer,integer,boolean) from public, anon, authenticated;
grant execute on function public.telegram_quiz_step(bigint,text,text,uuid,integer,integer,boolean) to service_role;
