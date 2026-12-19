-- Run with psql -v ON_ERROR_STOP=1 on a disposable database after applying the quiz schema.
begin;
do $$
declare
  sample_q jsonb;
  q jsonb;
  a jsonb;
  repeat_a jsonb;
  b jsonb;
  stale jsonb;
  board jsonb;
  aid uuid;
  bid uuid;
  done_a jsonb;
  done_b jsonb;
  source uuid;
begin
  if has_function_privilege('anon','public.telegram_quiz_step(bigint,text,text,uuid,integer,integer,boolean)','execute')
      or has_function_privilege('authenticated','public.telegram_quiz_step(bigint,text,text,uuid,integer,integer,boolean)','execute')
      or has_table_privilege('authenticated','public.telegram_quiz_attempts','select')
      or has_table_privilege('anon','public.telegram_quiz_rounds','select')
  then raise exception 'Untrusted roles may not read/score quiz state'; end if;
  sample_q := jsonb_build_array(
      jsonb_build_object('source','test:0','stem','Unique Q1','options',jsonb_build_array('one','two','three','four'),'correct',2,'shuffle_options',true),
      jsonb_build_object('source','test:1','stem','Unique Q2','options',jsonb_build_array('five','six','seven','eight'),'correct',1,'shuffle_options',true));
  insert into public.telegram_quiz_rounds (slug,title,questions,question_count,attempt_seconds)
    values ('weekly_quiz_sql_test','Quiz integration test',sample_q,2,300) returning id into source;
  if public.telegram_quiz_step(9990001,'start','weekly_quiz_sql_test')->>'state' <> 'unavailable'
    then raise exception 'Draft leaked'; end if;
  update public.telegram_quiz_rounds set status='published',opens_at=clock_timestamp()-interval '1 hour',
    closes_at=clock_timestamp()+interval '1 hour' where id=source;
  a := public.telegram_quiz_step(9990001,'start','weekly_quiz_sql_test');
  repeat_a := public.telegram_quiz_step(9990001,'start','weekly_quiz_sql_test');
  b := public.telegram_quiz_step(9990002,'start','weekly_quiz_sql_test');
  insert into public.telegram_quiz_rounds (slug,title,questions,question_count,attempt_seconds,test_only,status,opens_at,closes_at)
    values ('weekly_quiz_sql_private_test','Private fixture',sample_q,2,300,true,'published',
            clock_timestamp()-interval '10 minutes',clock_timestamp()+interval '1 hour');
  if public.telegram_quiz_step(9990001,'start','weekly_quiz_sql_private_test')->>'state' <> 'unavailable'
     or public.telegram_quiz_step(9990001,'board','weekly_quiz_sql_private_test')->>'state' <> 'unavailable'
    then raise exception 'Owner-only test was accessible to an ordinary participant'; end if;
  stale := public.telegram_quiz_step(9990001,'start','weekly_quiz_sql_private_test',null,null,null,true);
  if stale->>'state' <> 'question'
     or stale->>'attempt'=a->>'attempt'
     or public.telegram_quiz_step(9990001,'start',null,null,null,null,true)->>'attempt' <> a->>'attempt'
     or public.telegram_quiz_step(9990001,'answer',null,(stale->>'attempt')::uuid,0,0,false)->>'state' <> 'unavailable'
    then raise exception 'Private attempt was not isolated or access gate failed'; end if;
  if has_function_privilege('authenticated','public.telegram_quiz_bind_tester(bigint)','execute')
     or has_table_privilege('anon','public.telegram_quiz_tester','select')
     or not public.telegram_quiz_bind_tester(9990003)
     or public.telegram_quiz_bind_tester(9990004)
     or public.telegram_quiz_bind_tester(9990003)
     or public.telegram_quiz_step(9990003,'start','weekly_quiz_sql_private_test')->>'state' <> 'question'
     or public.telegram_quiz_step(9990004,'start','weekly_quiz_sql_private_test')->>'state' <> 'unavailable'
    then raise exception 'Owner handshake was not private, one-use or durable'; end if;
  if a is distinct from repeat_a or a ? 'correct' or a ? 'source' or a->>'state' <> 'question'
    then raise exception 'Initial state unstable or leaked'; end if;
  aid := (a->>'attempt')::uuid; bid := (b->>'attempt')::uuid;
  if public.telegram_quiz_step(9990002,'answer',null,aid,0,0)->>'state' <> 'unavailable'
    then raise exception 'Another user could answer this attempt'; end if;
  for q in select value from jsonb_array_elements((select shuffled from public.telegram_quiz_attempts where id=aid)) loop
    if (q->'options'->>((q->>'correct')::int)) is distinct from (case q->>'stem' when 'Unique Q1' then 'three' else 'six' end)
      then raise exception 'Shuffling separated right option from answer index'; end if;
  end loop;
  select shuffled->0 into q from public.telegram_quiz_attempts where id=aid;
  done_a := public.telegram_quiz_step(9990001,'answer',null,aid,0,(q->>'correct')::int);
  stale := public.telegram_quiz_step(9990001,'answer',null,aid,0,(q->>'correct')::int);
  if done_a->>'position' <> '1' or stale->>'state' <> 'stale' then raise exception 'Repeated click incorrectly counted'; end if;
  select shuffled->1 into q from public.telegram_quiz_attempts where id=aid;
  done_a := public.telegram_quiz_step(9990001,'answer',null,aid,1,(q->>'correct')::int);
  select shuffled->0 into q from public.telegram_quiz_attempts where id=bid;
  done_b := public.telegram_quiz_step(9990002,'answer',null,bid,0,(q->>'correct')::int);
  select shuffled->1 into q from public.telegram_quiz_attempts where id=bid;
  done_b := public.telegram_quiz_step(9990002,'answer',null,bid,1,((q->>'correct')::int+1)%4);
  if done_a->>'score' <> '2' or done_b->>'score' <> '1'
    or public.telegram_quiz_step(9990001,'start','weekly_quiz_sql_test') is distinct from done_a
    then raise exception 'Wrong scoring or repeat attempt allowed'; end if;
  if public.telegram_quiz_step(9990001,'board','weekly_quiz_sql_test')->>'state' <> 'not_closed'
    then raise exception 'Board became visible before close'; end if;
  update public.telegram_quiz_attempts set elapsed_ms=100 where id=bid;
  update public.telegram_quiz_attempts set elapsed_ms=500 where id=aid;
  update public.telegram_quiz_rounds set status='closed' where id=source;
  board := public.telegram_quiz_step(9990001,'board','weekly_quiz_sql_test');
  if board->>'rank' <> '1' or board->'winners'->0->>'correct_count' <> '2'
     or board->'winners'->0 ? 'telegram_id' then raise exception 'Leaderboard order/privacy incorrect'; end if;
  update public.telegram_quiz_attempts set elapsed_ms=500,correct_count=2 where id=bid;
  board := public.telegram_quiz_step(9990002,'board','weekly_quiz_sql_test');
  if board->>'rank' <> '1' or board->'winners'->1->>'place' <> '1' then raise exception 'Tied scorers not tied'; end if;
end;
$$;
rollback;
