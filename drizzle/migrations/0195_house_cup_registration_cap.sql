-- Cup membership limit chosen by the owner: 50 per house, 200 total.
-- Existing membership, captain, points and outfits are unchanged. Closure is latched
-- even if a member account is later deleted; only an authorized administrator can reopen.
select pg_advisory_xact_lock(189, 421);
--> statement-breakpoint
create table if not exists public.cup_registration (
  singleton boolean primary key default true check (singleton),
  per_house_limit integer not null default 50 check (per_house_limit > 0),
  closed_at timestamptz
);
--> statement-breakpoint
alter table public.cup_registration enable row level security;
--> statement-breakpoint
revoke all on public.cup_registration from public, anon, authenticated;
--> statement-breakpoint
insert into public.cup_registration(singleton,per_house_limit) values(true,50) on conflict(singleton) do nothing;
--> statement-breakpoint
update public.cup_registration set closed_at=clock_timestamp()
where singleton=true and closed_at is null
  and (select count(*) from public.cup_members) >= per_house_limit::bigint * 4;
--> statement-breakpoint
create or replace function public.house_cup(_action text default 'board')
returns jsonb language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  me uuid := auth.uid();
  personal jsonb;
  board jsonb;
  per_house integer;
  locked_at timestamptz;
  registration jsonb;
begin
  if me is null then raise exception 'sign_in_required'; end if;
  if _action = 'join' then
    -- Draw among the smallest houses. Serialize only new draws, including concurrent taps.
    if not exists(select 1 from public.cup_members where user_id=me) then
      perform pg_advisory_xact_lock(189, 421);
      -- Recheck inside the existing draw lock: a repeated/concurrent join must not consume a slot.
      if not exists(select 1 from public.cup_members where user_id=me) then
        select per_house_limit,closed_at into strict per_house,locked_at
          from public.cup_registration where singleton=true for update;
        if locked_at is null and (select count(*) from public.cup_members) < per_house::bigint * 4 then
          insert into public.cup_members(user_id,house)
          select me,h from generate_series(1,4) h
          left join public.cup_members m on m.house=h
          group by h having count(m.user_id)<per_house
          order by count(m.user_id),random() limit 1
          on conflict(user_id) do nothing;
        end if;
        -- Latch closed on the final slot. Do not raise: returning the closed state commits the latch.
        if locked_at is null and (select count(*) from public.cup_members) >= per_house::bigint * 4 then
          update public.cup_registration set closed_at=clock_timestamp() where singleton=true and closed_at is null;
        end if;
      end if;
    end if;
  elsif _action in ('wear','remove') then
    update public.cup_members set wearing=(_action='wear') where user_id=me;
    if not found then raise exception 'join_first'; end if;
  elsif _action is null or _action not in ('board','outfit') then
    raise exception 'unknown_action';
  end if;

  select jsonb_build_object('house',house,'wearing',wearing) into personal
    from public.cup_members where user_id=me;
  if _action in ('board','join') then
    select jsonb_build_object('perHouseLimit',per_house_limit,'closed',
      closed_at is not null or (select count(*) from public.cup_members) >= per_house_limit::bigint * 4)
      into strict registration from public.cup_registration where singleton=true;
  end if;
  if _action = 'join' then return jsonb_build_object('member',personal,'registration',registration); end if;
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
  return jsonb_build_object('member',personal,'board',board,'registration',registration);
end $$;
--> statement-breakpoint
revoke all on function public.house_cup(text) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function public.house_cup(text) to authenticated;
--> statement-breakpoint
notify pgrst, 'reload schema';
