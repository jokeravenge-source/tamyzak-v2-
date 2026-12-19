-- Private, editorial opt-in for Telegram. Approval for in-app use is not republishing permission.
create table public.telegram_summary_queue (
  summary_id uuid primary key references public.summaries(id) on delete cascade,
  lead text not null check (length(trim(lead)) between 1 and 600),
  enqueued_at timestamptz not null default now()
);
create table public.telegram_summary_delivery (
  baghdad_day date primary key,
  summary_id uuid not null unique,
  state text not null default 'reserved' check (state in ('reserved','sent')),
  telegram_message_id bigint,
  created_at timestamptz not null default now(),
  check ((state = 'sent') = (telegram_message_id is not null))
);
alter table public.telegram_summary_queue enable row level security;
alter table public.telegram_summary_delivery enable row level security;
revoke all on public.telegram_summary_queue, public.telegram_summary_delivery from public, anon, authenticated;
grant select, insert, update, delete on public.telegram_summary_queue, public.telegram_summary_delivery to service_role;

create function public.claim_telegram_daily_summary(_first_only boolean default false)
returns table(summary_id uuid, baghdad_day date, title text, subject text, lead text)
language sql
set search_path = ''
as $$
  with candidate as materialized (
    select s.id, s.name, s.subject, q.lead, (now() at time zone 'Asia/Baghdad')::date as today
    from public.telegram_summary_queue q
    join public.summaries s on s.id = q.summary_id
    where s.approved = true
      and (not _first_only or not exists (select 1 from public.telegram_summary_delivery))
      and not exists (select 1 from public.telegram_summary_delivery d where d.summary_id = s.id)
    order by q.enqueued_at, s.id limit 1
  ), inserted as (
    insert into public.telegram_summary_delivery (baghdad_day, summary_id)
      select today,id from candidate on conflict do nothing
    returning telegram_summary_delivery.summary_id, telegram_summary_delivery.baghdad_day
  )
  select i.summary_id, i.baghdad_day, c.name, c.subject, c.lead
  from inserted i join candidate c on c.id = i.summary_id;
$$;
revoke all on function public.claim_telegram_daily_summary(boolean) from public, anon, authenticated;
grant execute on function public.claim_telegram_daily_summary(boolean) to service_role;
