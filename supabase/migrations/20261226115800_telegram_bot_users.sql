-- Private directory for users who contact the Tamayzak Telegram bot.
-- Historical direct bot activity is backfilled without assuming a /start or consent.
-- Optional general notices require an affirmative choice, separate from existing reminders.
create table if not exists public.telegram_bot_users (
  telegram_id bigint primary key check (telegram_id > 0 and telegram_id <= 9007199254740991),
  username text check (username is null or username ~ '^[A-Za-z0-9_]{1,32}$'),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  first_start_at timestamptz,
  last_start_at timestamptz,
  notices_enabled boolean not null default false,
  notice_decided_at timestamptz
);
alter table public.telegram_bot_users enable row level security;
alter table public.telegram_bot_users force row level security;
revoke all on public.telegram_bot_users from public, anon, authenticated;
grant select,insert,update on public.telegram_bot_users to service_role;
comment on table public.telegram_bot_users is 'Private bot contact directory. No display names, message content or inferred marketing consent. Historical starts are unknown; notice opt-in is explicit.';
create index if not exists telegram_bot_users_last_seen_idx on public.telegram_bot_users (last_seen_at desc, telegram_id);
create index if not exists telegram_bot_users_notice_optin_idx on public.telegram_bot_users (telegram_id) where notices_enabled;

-- Backfill known direct users only. The old linked-account username is optional
-- and may be stale until the next verified private update; do not repurpose quiz identities.
with historic as (
  select v.telegram_user_id as telegram_id, v.connected_at as seen_at
    from public.telegram_verifications v where v.telegram_user_id between 1 and 9007199254740991 and v.connected_at is not null
  union all
  select s.telegram_id, s.updated_at from public.telegram_study_preferences s where s.telegram_id between 1 and 9007199254740991
  union all
  select a.telegram_id, a.started_at from public.telegram_quiz_attempts a
    join public.telegram_quiz_rounds r on r.id=a.round_id
    where a.telegram_id between 1 and 9007199254740991 and r.test_only=false
), latest_link as (
  select distinct on (v.telegram_user_id) v.telegram_user_id,
    case when v.telegram_username ~ '^[A-Za-z0-9_]{1,32}$' then v.telegram_username else null end as username
  from public.telegram_verifications v where v.telegram_user_id between 1 and 9007199254740991 and v.connected_at is not null
  order by v.telegram_user_id, v.connected_at desc, v.updated_at desc nulls last, v.user_id
), grouped as (
  select telegram_id, coalesce(min(seen_at),now()) as first_seen, coalesce(max(seen_at),now()) as last_seen
  from historic group by telegram_id
)
insert into public.telegram_bot_users (telegram_id,username,first_seen_at,last_seen_at)
select g.telegram_id, l.username,g.first_seen,g.last_seen
from grouped g left join latest_link l on l.telegram_user_id=g.telegram_id
on conflict (telegram_id) do nothing;

create or replace function public.telegram_bot_record_user(
  _telegram_id bigint, _username text, _is_start boolean, _notice_choice boolean default null
) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public
as $$
declare
  _new boolean;
  _enabled boolean;
  _clean_username text := case when _username ~ '^[A-Za-z0-9_]{1,32}$' then _username else null end;
begin
  if _telegram_id is null or _telegram_id < 1 or _telegram_id > 9007199254740991 then
    return jsonb_build_object('recorded',false);
  end if;
  insert into public.telegram_bot_users(telegram_id,username,first_start_at,last_start_at,notices_enabled,notice_decided_at)
  values(_telegram_id,_clean_username,case when _is_start then now() end,case when _is_start then now() end,
    coalesce(_notice_choice,false),case when _notice_choice is not null then now() end)
  on conflict (telegram_id) do nothing;
  _new := found;
  if not _new then
    update public.telegram_bot_users as u set
      username=_clean_username, last_seen_at=now(),
      first_start_at=case when _is_start then coalesce(u.first_start_at, now()) else u.first_start_at end,
      last_start_at=case when _is_start then now() else u.last_start_at end,
      notices_enabled=coalesce(_notice_choice,u.notices_enabled),
      notice_decided_at=case when _notice_choice is not null then now() else u.notice_decided_at end
    where u.telegram_id=_telegram_id;
  end if;
  select notices_enabled into _enabled from public.telegram_bot_users where telegram_id=_telegram_id;
  return jsonb_build_object('recorded',true,'new',_new,'notices_enabled',_enabled);
end
$$;
revoke all on function public.telegram_bot_record_user(bigint,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.telegram_bot_record_user(bigint,text,boolean,boolean) to service_role;

-- Only the established project owner account, with the server-checked admin role,
-- may browse the directory; moderators and ordinary students cannot query it.
create or replace function public.telegram_bot_directory_page(_offset integer default 0, _subscribed_only boolean default false)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public
as $$
declare
  _total bigint; _usernames bigint; _subscribed bigint; _started bigint; _rows jsonb;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false)
     or coalesce(lower(auth.jwt()->>'email'),'') <> 'majs11@gmail.com' then
    raise exception 'forbidden' using errcode='42501';
  end if;
  select count(*),count(username),count(*) filter(where notices_enabled),count(*) filter(where first_start_at is not null)
    into _total,_usernames,_subscribed,_started from public.telegram_bot_users;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.last_seen_at desc,q.telegram_id),'[]'::jsonb) into _rows
  from (
    select telegram_id::text as telegram_id,username,last_seen_at,first_start_at,notices_enabled,notice_decided_at
    from public.telegram_bot_users
    where not coalesce(_subscribed_only,false) or notices_enabled
    order by last_seen_at desc,telegram_id asc
    limit 50 offset greatest(coalesce(_offset,0),0)
  ) q;
  return jsonb_build_object('total',_total,'with_username',_usernames,'subscribed',_subscribed,'started',_started,'rows',_rows);
end
$$;
revoke all on function public.telegram_bot_directory_page(integer,boolean) from public,anon,authenticated;
grant execute on function public.telegram_bot_directory_page(integer,boolean) to authenticated;
notify pgrst, 'reload schema';
