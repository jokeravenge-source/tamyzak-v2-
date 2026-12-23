-- Independently gated daily Telegram poll/MCQ schedule. No cron, settings or live posts created.
-- Existing telegram_quiz_rounds, attempt/shuffle/leaderboard/owner close remain unchanged.
create table public.telegram_daily_quiz_packs (
  key text primary key check (key ~ '^[a-z0-9_]{1,32}$'),
  label text unique not null check (length(label) between 1 and 100),
  title text not null check (length(title) between 1 and 120),
  questions jsonb not null check (jsonb_typeof(questions)='array' and jsonb_array_length(questions) between 15 and 120),
  enabled boolean not null default true
);
create table public.telegram_daily_quiz_settings (
  singleton boolean primary key default true check(singleton),
  duration_minutes int not null default 120 check(duration_minutes between 30 and 180)
);
insert into public.telegram_daily_quiz_settings(singleton) values (true);
create table public.telegram_daily_quiz_days (
  day date primary key,
  channel_id text not null check(channel_id ~ '^-[1-9][0-9]{0,15}$'),
  options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options) <= 10),
  poll_state text not null check(poll_state in ('reserved','open','unknown','closing','closed','insufficient_packs')),
  poll_message_id bigint check(poll_message_id > 0),
  poll_id text,
  votes jsonb,
  winner_key text,
  tie_count int,
  voter_count bigint,
  duration_minutes int not null check(duration_minutes between 30 and 180),
  round_slug text references public.telegram_quiz_rounds(slug),
  announcement_state text not null default 'pending' check(announcement_state in ('pending','sending','sent','unknown')),
  announcement_message_id bigint check(announcement_message_id > 0)
);
alter table public.telegram_daily_quiz_packs enable row level security;
alter table public.telegram_daily_quiz_settings enable row level security;
alter table public.telegram_daily_quiz_days enable row level security;
revoke all on public.telegram_daily_quiz_packs,public.telegram_daily_quiz_settings,public.telegram_daily_quiz_days from public,anon,authenticated;
grant select,insert,update on public.telegram_daily_quiz_packs,public.telegram_daily_quiz_settings,public.telegram_daily_quiz_days to service_role;

-- Window checks in both cron client and database guard against stale jobs.
create function public.telegram_daily_quiz_window(_day date,_start time,_end time) returns boolean
language sql stable set search_path=pg_catalog,public as $$
 select (statement_timestamp() at time zone 'Asia/Baghdad')::date=_day
    and (statement_timestamp() at time zone 'Asia/Baghdad')::time >= _start
    and (statement_timestamp() at time zone 'Asia/Baghdad')::time < _end
$$;

-- Validate reviewed pack contents using the same quiz limits, then choose exactly 15.
create function public.telegram_daily_quiz_valid_pack(_questions jsonb) returns boolean
language plpgsql immutable set search_path=pg_catalog,public as $$
declare q jsonb; first_scope jsonb;
begin
  if jsonb_typeof(_questions) is distinct from 'array' then return false; end if;
  if jsonb_array_length(_questions) not between 15 and 120 then return false; end if;
  first_scope := _questions->0->'scope';
  if jsonb_typeof(first_scope) is distinct from 'object'
     or not coalesce(first_scope->>'subject' in ('arabic','biology','chemistry','english_literature','physics'),false)
     or jsonb_typeof(first_scope->'chapter') is distinct from 'number'
     or not coalesce(first_scope->>'chapter' ~ '^[1-9][0-9]?$',false)
     or not coalesce(first_scope->>'language' in ('ar','en'),false)
  then return false; end if;
  for q in select value from jsonb_array_elements(_questions) loop
    if q->'scope' is distinct from first_scope then return false; end if;
    if jsonb_typeof(q) is distinct from 'object' or jsonb_typeof(q->'source') is distinct from 'string'
      or length(trim(q->>'source')) not between 1 and 250 or jsonb_typeof(q->'stem') is distinct from 'string'
      or length(trim(q->>'stem')) not between 1 and 500 or jsonb_typeof(q->'options') is distinct from 'array'
      or jsonb_typeof(q->'correct') is distinct from 'number' or not coalesce(q->>'correct' ~ '^[0-3]$',false)
    then return false; end if;
    if jsonb_array_length(q->'options') <> 4 or exists (
       select 1 from jsonb_array_elements(q->'options') v where jsonb_typeof(v) is distinct from 'string' or length(trim(v#>>'{}')) not between 1 and 400)
       or (select count(distinct lower(trim(value))) from jsonb_array_elements_text(q->'options')) <> 4
    then return false; end if;
    if q ? 'shuffle_options' and jsonb_typeof(q->'shuffle_options') is distinct from 'boolean' then return false; end if;
  end loop;
  return (select count(distinct lower(trim(value->>'stem'))) from jsonb_array_elements(_questions))=jsonb_array_length(_questions)
     and (select count(distinct value->>'source') from jsonb_array_elements(_questions))=jsonb_array_length(_questions);
end $$;

alter table public.telegram_daily_quiz_packs
  add constraint telegram_daily_quiz_single_chapter check(public.telegram_daily_quiz_valid_pack(questions));

create function public.telegram_daily_quiz_labels(_options jsonb) returns jsonb
language sql immutable set search_path=pg_catalog,public as $$
  select coalesce(jsonb_agg(jsonb_build_object('key',o->>'key','label',o->>'label') order by ord),'[]'::jsonb)
  from jsonb_array_elements(_options) with ordinality opts(o,ord)
$$;

-- Deduplicate polls transactionally, snapshot candidates in poll option order.
-- Least-recently appeared source first, randomized among sources never/equally used.
create function public.telegram_daily_quiz_claim_poll(_day date,_channel text) returns jsonb
language plpgsql volatile set search_path=pg_catalog,public as $$
declare opts jsonb; state text; minutes int; acquired date;
begin
  if not public.telegram_daily_quiz_window(_day,time '18:00',time '18:05') then return null; end if;
  if exists(select 1 from public.telegram_daily_quiz_days where day=_day) then return null; end if;
  select duration_minutes into strict minutes from public.telegram_daily_quiz_settings where singleton;
  select coalesce(jsonb_agg(jsonb_build_object('key',p.key,'label',p.label,'title',p.title,'questions',p.sample) order by p.key),'[]'::jsonb)
  into opts
  from (
    select q.key,q.label,q.title,
     (select jsonb_agg(x.value order by x.value->>'source') from (
       select value
       from jsonb_array_elements(q.questions) pool(value)
       order by
         (select max(r.opens_at) from public.telegram_daily_quiz_days d
          join public.telegram_quiz_rounds r on r.slug=d.round_slug
          where d.day < _day and r.questions @> jsonb_build_array(jsonb_build_object('source',pool.value->>'source'))) nulls first,
         random() limit 15
     ) x) sample
    from (
      select p.*,row_number() over(partition by p.questions->0->'scope'->>'subject' order by p.key)-1 as slot,
        count(*) over(partition by p.questions->0->'scope'->>'subject') as slots
      from public.telegram_daily_quiz_packs p
      where p.enabled and public.telegram_daily_quiz_valid_pack(p.questions)
    ) q
    where q.slot=mod(mod((_day-date '2026-12-23')::bigint,q.slots)+q.slots,q.slots)
    order by q.key limit 10
  ) p;
  state := case when jsonb_array_length(opts) < 2 then 'insufficient_packs' else 'reserved' end;
  insert into public.telegram_daily_quiz_days(day,channel_id,options,poll_state,duration_minutes)
    values(_day,_channel,opts,state,minutes) on conflict(day) do nothing returning day into acquired;
  if acquired is null or state<>'reserved' then return null; end if;
  return public.telegram_daily_quiz_labels(opts);
end $$;

-- Timeout/ambiguous delivery is retained as unknown. Never resend a reserved poll.
create function public.telegram_daily_quiz_record_poll(_day date,_channel text,_message_id bigint,_poll_id text) returns boolean
language plpgsql volatile set search_path=pg_catalog,public as $$
declare changed date;
begin
  update public.telegram_daily_quiz_days set
    poll_state=case when _message_id>0 and length(_poll_id)>0 then 'open' else 'unknown' end,
    poll_message_id=_message_id,poll_id=_poll_id
  where day=_day and channel_id=_channel and poll_state='reserved'
  returning day into changed;
  return changed is not null;
end $$;
create function public.telegram_daily_quiz_claim_close(_day date,_channel text) returns jsonb
language plpgsql volatile set search_path=pg_catalog,public as $$
declare d public.telegram_daily_quiz_days%rowtype;
begin
  if not public.telegram_daily_quiz_window(_day,time '20:50',time '20:59') then return null; end if;
  update public.telegram_daily_quiz_days set poll_state='closing'
  where day=_day and channel_id=_channel and poll_state='open' and poll_message_id is not null and poll_id is not null
  returning * into d;
  if not found then return null; end if;
  return jsonb_build_object('channel_id',d.channel_id,'poll_message_id',d.poll_message_id,
    'poll_id',d.poll_id,'options',public.telegram_daily_quiz_labels(d.options));
end $$;
create function public.telegram_daily_quiz_record_votes(_day date,_channel text,_votes jsonb) returns boolean
language plpgsql volatile set search_path=pg_catalog,public as $$
declare d public.telegram_daily_quiz_days%rowtype; total bigint; top_count int; first_index int; ties int; win text;
begin
  select * into d from public.telegram_daily_quiz_days where day=_day and channel_id=_channel and poll_state='closing' for update;
  if not found then return false; end if;
  if _votes is null or jsonb_typeof(_votes) is distinct from 'array' then
    update public.telegram_daily_quiz_days set poll_state='unknown' where day=_day;
    return true;
  end if;
  if jsonb_array_length(_votes) <> jsonb_array_length(d.options) or exists(
    select 1 from jsonb_array_elements(_votes) v
    where jsonb_typeof(v) is distinct from 'number' or not coalesce(v::text ~ '^[0-9]{1,10}$',false)
      or case when v::text ~ '^[0-9]{1,10}$' then v::text::bigint > 2147483647 else true end
  ) then
    update public.telegram_daily_quiz_days set poll_state='unknown' where day=_day;
    return true;
  end if;
  select coalesce(sum(v::int),0),max(v::int) into total,top_count from jsonb_array_elements_text(_votes) v;
  if total>0 then
    select min(ord)::int - 1, count(*)::int into first_index,ties
      from jsonb_array_elements_text(_votes) with ordinality counts(n,ord) where n::int=top_count;
    win:=d.options->first_index->>'key';
  else
    ties:=0; win:=null;
  end if;
  update public.telegram_daily_quiz_days set poll_state='closed',votes=_votes,winner_key=win,tie_count=ties,voter_count=total where day=_day;
  return true;
end $$;

-- Atomically publish one dated round from the exact winning immutable poll snapshot;
-- reserve the channel announcement before calling Telegram. Existing owner /quizclose works.
create function public.telegram_daily_quiz_claim_announcement(_day date,_channel text) returns jsonb
language plpgsql volatile set search_path=pg_catalog,public as $$
declare d public.telegram_daily_quiz_days%rowtype; winner jsonb; slug text; opens timestamptz; closes timestamptz;
begin
  if not public.telegram_daily_quiz_window(_day,time '21:00',time '21:05') then return null; end if;
  select * into d from public.telegram_daily_quiz_days where day=_day and channel_id=_channel
    and poll_state='closed' and announcement_state='pending' for update;
  if not found then return null; end if;
  if d.voter_count=0 and d.winner_key is null then
    update public.telegram_daily_quiz_days set announcement_state='sending' where day=_day;
    return jsonb_build_object('channel_id',d.channel_id,'kind','no_votes');
  end if;
  if d.voter_count is null or d.voter_count<1 or d.winner_key is null or d.tie_count is null or d.tie_count<1 then
    raise exception 'No verified winning poll';
  end if;
  select value into strict winner from jsonb_array_elements(d.options) where value->>'key'=d.winner_key;
  if not public.telegram_daily_quiz_valid_pack(winner->'questions') or jsonb_array_length(winner->'questions') <>15 then
    raise exception 'Daily quiz snapshot invalid';
  end if;
  slug := 'dhs_'||to_char(_day,'YYYYMMDD');
  opens := (_day::timestamp + interval '21 hours') at time zone 'Asia/Baghdad';
  closes := opens + make_interval(mins=>d.duration_minutes);
  insert into public.telegram_quiz_rounds(slug,title,questions,question_count,attempt_seconds,test_only,status,opens_at,closes_at)
    values (slug,winner->>'title',winner->'questions',15,900,false,'published',opens,closes);
  update public.telegram_daily_quiz_days set announcement_state='sending',round_slug=slug where day=_day;
  return jsonb_build_object('channel_id',d.channel_id,'kind','round','label',winner->>'label','slug',slug,
    'voters',d.voter_count,'tie_count',d.tie_count,'duration_minutes',d.duration_minutes);
end $$;
create function public.telegram_daily_quiz_record_announcement(_day date,_channel text,_message_id bigint) returns boolean
language plpgsql volatile set search_path=pg_catalog,public as $$
declare changed date;
begin
  update public.telegram_daily_quiz_days set announcement_state=case when _message_id>0 then 'sent' else 'unknown' end,
    announcement_message_id=_message_id
    where day=_day and channel_id=_channel and announcement_state='sending' returning day into changed;
  return changed is not null;
end $$;

-- Read only; the state-changing claims remain the authority under concurrency.
create function public.telegram_daily_quiz_needs_work(_day date,_phase text) returns boolean
language sql stable set search_path=pg_catalog,public as $$
  select case _phase
    when 'poll' then public.telegram_daily_quiz_window(_day,time '18:00',time '18:05')
      and not exists(select 1 from public.telegram_daily_quiz_days where day=_day)
    when 'close' then public.telegram_daily_quiz_window(_day,time '20:50',time '20:59')
      and exists(select 1 from public.telegram_daily_quiz_days where day=_day and poll_state='open')
    when 'announce' then public.telegram_daily_quiz_window(_day,time '21:00',time '21:05')
      and exists(select 1 from public.telegram_daily_quiz_days where day=_day and poll_state='closed' and announcement_state='pending')
    else false end
$$;

revoke all on function public.telegram_daily_quiz_needs_work(date,text), public.telegram_daily_quiz_window(date,time,time),
  public.telegram_daily_quiz_valid_pack(jsonb), public.telegram_daily_quiz_labels(jsonb),
  public.telegram_daily_quiz_claim_poll(date,text), public.telegram_daily_quiz_record_poll(date,text,bigint,text),
  public.telegram_daily_quiz_claim_close(date,text), public.telegram_daily_quiz_record_votes(date,text,jsonb),
  public.telegram_daily_quiz_claim_announcement(date,text), public.telegram_daily_quiz_record_announcement(date,text,bigint)
  from public,anon,authenticated;
grant execute on function public.telegram_daily_quiz_needs_work(date,text), public.telegram_daily_quiz_window(date,time,time),
  public.telegram_daily_quiz_valid_pack(jsonb), public.telegram_daily_quiz_labels(jsonb),
  public.telegram_daily_quiz_claim_poll(date,text), public.telegram_daily_quiz_record_poll(date,text,bigint,text),
  public.telegram_daily_quiz_claim_close(date,text), public.telegram_daily_quiz_record_votes(date,text,jsonb),
  public.telegram_daily_quiz_claim_announcement(date,text), public.telegram_daily_quiz_record_announcement(date,text,bigint)
  to service_role;