-- Private Telegram name snapshots for public quiz participants. Existing
-- attempt IDs, aliases, scoring, keyboards, and public leaderboard stay intact.
create table if not exists public.telegram_quiz_attempt_identities (
  attempt_id uuid primary key references public.telegram_quiz_attempts(id) on delete cascade,
  display_name text check (display_name is null or (length(display_name) between 1 and 160 and display_name !~ '[[:cntrl:]]')),
  username text check (username is null or username ~ '^[A-Za-z0-9_]{1,32}$'),
  captured_at timestamptz not null default now()
);
alter table public.telegram_quiz_attempt_identities enable row level security;
alter table public.telegram_quiz_attempt_identities force row level security;
revoke all on public.telegram_quiz_attempt_identities from public, anon, authenticated;
grant select,insert,update on public.telegram_quiz_attempt_identities to service_role;
comment on table public.telegram_quiz_attempt_identities is 'Private Telegram display-name and username snapshots captured after a public quiz attempt is confirmed. Only service-role/admin reporting may access; public leaderboard uses existing pseudonyms.';

create or replace function public.telegram_quiz_capture_identity(
  _attempt uuid, _player bigint, _display_name text, _username text
) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public
as $$
declare
  _stored boolean;
  _clean_name text := nullif(left(btrim(regexp_replace(coalesce(_display_name,''),'[[:cntrl:]]',' ','g')),160),'');
  _clean_username text := case when _username ~ '^[A-Za-z0-9_]{1,32}$' then _username else null end;
begin
  -- An authenticated Telegram webhook supplies the actor ID. Never allow
  -- recording on an account's behalf or on a private administrator rehearsal.
  insert into public.telegram_quiz_attempt_identities as current_identity (attempt_id,display_name,username)
  select a.id,_clean_name,_clean_username
  from public.telegram_quiz_attempts a
  join public.telegram_quiz_rounds r on r.id=a.round_id
  where a.id=_attempt and a.telegram_id=_player and _player>0 and r.test_only=false
  on conflict (attempt_id) do update
    set display_name=coalesce(excluded.display_name,current_identity.display_name),
        username=excluded.username,
        captured_at=now()
  returning true into _stored;
  return coalesce(_stored,false);
end
$$;
revoke all on function public.telegram_quiz_capture_identity(uuid,bigint,text,text) from public,anon,authenticated;
grant execute on function public.telegram_quiz_capture_identity(uuid,bigint,text,text) to service_role;
notify pgrst, 'reload schema';
