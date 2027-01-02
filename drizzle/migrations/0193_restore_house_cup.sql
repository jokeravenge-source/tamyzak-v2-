-- 0189 was skipped on databases already at 0192. Replay its idempotent SQL
-- as a forward migration, preserving all existing memberships and captains.
-- One permanent entry per student. No balance changes or new account privileges.
create table if not exists public.cup_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  house smallint not null check (house between 1 and 4),
  joined_at timestamptz not null default clock_timestamp(),
  wearing boolean not null default true
);
--> statement-breakpoint
create table if not exists public.cup_captains (
  house smallint primary key check (house between 1 and 4),
  leader uuid not null references auth.users(id) on delete cascade
);
--> statement-breakpoint
alter table public.cup_members enable row level security;
--> statement-breakpoint
alter table public.cup_captains enable row level security;
--> statement-breakpoint
revoke all on public.cup_members, public.cup_captains from public, anon, authenticated;
--> statement-breakpoint
-- Bind once to the verified account. Never expose an email to the client.
insert into public.cup_captains(house,leader)
select h, u.id from generate_series(1,4) h cross join auth.users u
where u.deleted_at is null and u.email_confirmed_at is not null
  and encode(sha256(convert_to(lower(u.email),'UTF8')),'hex') =
    '0f9cfde4d81e0b26d8013a5b6d615eca0337539efcfeb22c569645980ed4548a'
on conflict (house) do nothing;
--> statement-breakpoint
create or replace function public.house_cup(_action text default 'board')
returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  me uuid := auth.uid();
  personal jsonb;
  board jsonb;
begin
  if me is null then raise exception 'sign_in_required'; end if;
  if _action = 'join' then
    -- Draw among the smallest houses. Serialize only new draws, including concurrent taps.
    if not exists(select 1 from public.cup_members where user_id=me) then
      perform pg_advisory_xact_lock(189, 421);
      insert into public.cup_members(user_id,house)
      select me,h from generate_series(1,4) h
      left join public.cup_members m on m.house=h
      group by h order by count(m.user_id),random() limit 1
      on conflict(user_id) do nothing;
    end if;
  elsif _action in ('wear','remove') then
    update public.cup_members set wearing=(_action='wear') where user_id=me;
    if not found then raise exception 'join_first'; end if;
  elsif _action is null or _action not in ('board','outfit') then
    raise exception 'unknown_action';
  end if;

  select jsonb_build_object('house',house,'wearing',wearing) into personal
    from public.cup_members where user_id=me;
  if _action <> 'board' then return jsonb_build_object('member',personal); end if;

  with scores as (
    select m.house,m.user_id,coalesce(sum(p.points),0) points
    from public.cup_members m left join public.user_points p
      on p.user_id=m.user_id and p.created_at>=m.joined_at and p.points>0 and p.source<>'admin_grant'
    group by m.house,m.user_id
  ), totals as (
    select h, count(s.user_id) members,coalesce(sum(s.points),0) points,
      coalesce(sum(s.points) filter(where s.user_id=me),0) mine
    from generate_series(1,4) h left join scores s on s.house=h group by h
  )
  select jsonb_agg(jsonb_build_object('house',h,'members',members,'points',points,'mine',mine,
    'captain',case when c.leader is not null then coalesce(case when p.username not like '%@%' then nullif(trim(p.username),'') end, 'Tamayzak') end,
    'isCaptain',coalesce(c.leader=me,false)) order by points desc,h)
    into board from totals left join public.cup_captains c on c.house=h
    left join public.profiles p on p.user_id=c.leader;
  return jsonb_build_object('member',personal,'board',board);
end $$;
--> statement-breakpoint
revoke all on function public.house_cup(text) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function public.house_cup(text) to authenticated;
--> statement-breakpoint
notify pgrst, 'reload schema';
