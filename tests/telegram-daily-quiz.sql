-- DISPOSABLE DB ONLY after quiz migrations. Transaction rolls back all fixtures.
begin;
create or replace function public.telegram_daily_quiz_window(_day date,_start time,_end time)
returns boolean language sql stable set search_path=pg_catalog,public as $$ select true $$;
update public.telegram_daily_quiz_packs set enabled=false;
insert into public.telegram_daily_quiz_packs(key,label,title,questions)
select k,k,k,jsonb_agg(jsonb_build_object('source',k||i,'stem',k||i,'options',jsonb_build_array('A','B','C','D'),'correct',0,'shuffle_options',true,'scope',jsonb_build_object('subject',subject,'chapter',chapter,'language','ar')))
from (values ('fixturea','physics',1),('fixtureb','chemistry',1),('fixturea2','physics',2),('fixtureb2','chemistry',3)) keys(k,subject,chapter) cross join generate_series(1,15) i group by k,subject,chapter;
update public.telegram_daily_quiz_packs set enabled=false where key in ('fixturea2','fixtureb2');
do $$
declare d date:='2099-01-02'; n date:='2099-01-03'; u date:='2099-01-04'; c text:='-1001234567890'; opts jsonb; result jsonb; rec record;
begin
  if has_table_privilege('anon','public.telegram_daily_quiz_days','SELECT') or
     has_table_privilege('authenticated','public.telegram_daily_quiz_packs','SELECT') or
     has_function_privilege('anon','public.telegram_daily_quiz_claim_poll(date,text)','EXECUTE') then
    raise exception 'daily quiz private-state privileges broken';
  end if;
  if public.telegram_daily_quiz_valid_pack(
    (select jsonb_set(questions,'{0,scope,chapter}','2'::jsonb) from public.telegram_daily_quiz_packs where key='fixturea')
  ) then raise exception 'mixed chapter accepted'; end if;
  begin
    update public.telegram_daily_quiz_packs set questions=jsonb_set(questions,'{0,scope,chapter}','2'::jsonb) where key='fixturea';
    raise exception 'mixed chapter persisted';
  exception when check_violation then null; end;
  if public.telegram_daily_quiz_valid_pack((select jsonb_agg(jsonb_set(q,'{scope,subject}','"math"'::jsonb)) from public.telegram_daily_quiz_packs p cross join jsonb_array_elements(p.questions) q where p.key='fixturea')) then raise exception 'unverified subject accepted'; end if;
  update public.telegram_daily_quiz_packs set enabled=true where key in ('fixturea2','fixtureb2');
  opts:=public.telegram_daily_quiz_claim_poll(date '2026-12-23',c);
  if jsonb_array_length(opts)<>2 or opts->0->>'key'<>'fixturea' or opts->1->>'key'<>'fixtureb' then raise exception 'first day rotation or duplicate subjects'; end if;
  opts:=public.telegram_daily_quiz_claim_poll(date '2026-12-24',c);
  if jsonb_array_length(opts)<>2 or opts->0->>'key'<>'fixturea2' or opts->1->>'key'<>'fixtureb2' then raise exception 'second day rotation or duplicate subjects'; end if;
  update public.telegram_daily_quiz_packs set enabled=false where key in ('fixturea2','fixtureb2');
  if (select options->0->>'key' from public.telegram_daily_quiz_days where day=date '2026-12-24')<>'fixturea2' then raise exception 'poll snapshot mutated'; end if;
  opts:=public.telegram_daily_quiz_claim_poll(d,c);
  if jsonb_array_length(opts)<>2 or opts->0->>'key'<>'fixturea' or (opts->0) ? 'questions' then raise exception 'poll options'; end if;
  if public.telegram_daily_quiz_claim_poll(d,c) is not null then raise exception 'poll duplicate'; end if;
  if not public.telegram_daily_quiz_record_poll(d,c,41,'poll1') then raise exception 'poll receipt'; end if;
  if public.telegram_daily_quiz_claim_close(d,'-1000000000000') is not null then raise exception 'wrong channel'; end if;
  result:=public.telegram_daily_quiz_claim_close(d,c);
  if result->>'poll_id'<>'poll1' or public.telegram_daily_quiz_claim_close(d,c) is not null then raise exception 'close claim'; end if;
  if not public.telegram_daily_quiz_record_votes(d,c,'[3,3]'::jsonb) then raise exception 'votes receipt'; end if;
  select winner_key,tie_count,voter_count into rec from public.telegram_daily_quiz_days where day=d;
  if rec.winner_key<>'fixturea' or rec.tie_count<>2 or rec.voter_count<>6 then raise exception 'tie rule'; end if;
  result:=public.telegram_daily_quiz_claim_announcement(d,c);
  if result->>'slug'<>'dhs_20990102' or result->>'kind'<>'round' or result->>'duration_minutes'<>'120' then raise exception 'publish round'; end if;
  if public.telegram_daily_quiz_claim_announcement(d,c) is not null then raise exception 'announcement duplicate'; end if;
  select question_count,attempt_seconds,status,opens_at,closes_at,test_only into rec from public.telegram_quiz_rounds where slug='dhs_20990102';
  if rec.question_count<>15 or rec.attempt_seconds<>900 or rec.status<>'published' or rec.test_only or
     rec.opens_at<>'2099-01-02 21:00:00+03'::timestamptz or rec.closes_at<>'2099-01-02 23:00:00+03'::timestamptz then raise exception 'round timing'; end if;
  if not public.telegram_daily_quiz_record_announcement(d,c,42) then raise exception 'announcement receipt'; end if;
  if public.telegram_daily_quiz_record_announcement(d,c,42) then raise exception 'duplicate receipt'; end if;
  perform public.telegram_daily_quiz_claim_poll(n,c);
  perform public.telegram_daily_quiz_record_poll(n,c,43,'poll2');
  perform public.telegram_daily_quiz_claim_close(n,c);
  perform public.telegram_daily_quiz_record_votes(n,c,'[0,0]'::jsonb);
  result:=public.telegram_daily_quiz_claim_announcement(n,c);
  if result->>'kind'<>'no_votes' or exists(select 1 from public.telegram_quiz_rounds where slug='dhs_20990103') then raise exception 'zero vote fabricated round'; end if;
  perform public.telegram_daily_quiz_claim_poll(u,c);
  perform public.telegram_daily_quiz_record_poll(u,c,44,'poll3');
  perform public.telegram_daily_quiz_claim_close(u,c);
  perform public.telegram_daily_quiz_record_votes(u,c,null);
  if public.telegram_daily_quiz_claim_announcement(u,c) is not null then raise exception 'unknown poll announced'; end if;
  if not exists(select 1 from public.telegram_daily_quiz_days where day=u and poll_state='unknown') then raise exception 'unknown poll state'; end if;
end $$;
rollback;