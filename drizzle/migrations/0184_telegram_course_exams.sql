-- Signed Telegram webhook is the only caller. Never grant these functions to clients.
create or replace function public.telegram_course_set_free(p_telegram bigint,p_curriculum text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid;
begin
  if p_telegram is null or p_telegram<=0 or p_curriculum is null or p_curriculum not in ('ar','en') then return false; end if;
  begin
    select user_id into strict uid from public.telegram_verifications
      where telegram_user_id=p_telegram and verified for update;
  exception when no_data_found or too_many_rows then return false;
  end;
  insert into public.course_exam_plans(user_id,exam_mode,free_curriculum)
    values(uid,'free',p_curriculum)
    on conflict(user_id) do update set exam_mode='free',free_curriculum=excluded.free_curriculum;
  return true;
end;
$$;
revoke all on function public.telegram_course_set_free(bigint,text) from public,anon,authenticated;
grant execute on function public.telegram_course_set_free(bigint,text) to service_role;

create or replace function public.telegram_course_complete(p_telegram bigint,p_source text,p_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid; subject_code text;
begin
  if p_telegram is null or p_telegram<=0 or p_source is null or p_source not in ('p','g') or p_id is null then return false; end if;
  begin
    select user_id into strict uid from public.telegram_verifications
      where telegram_user_id=p_telegram and verified for update;
  exception when no_data_found or too_many_rows then return false;
  end;
  if p_source='p' then
    select subject into subject_code from public.question_bank_pdfs where id=p_id and is_published and chapter_key is not null;
  else
    select course_id into subject_code from public.course_exams where id=p_id;
  end if;
  if subject_code is null or subject_code not in ('islamic','arabic','english','math','physics','chemistry','biology') then return false; end if;
  -- Same lock and availability guard as the existing course website. Idempotent across devices.
  perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||subject_code,0));
  if p_source='p' and exists(select 1 from public.course_pack_completions where user_id=uid and pack_id=p_id) then return true; end if;
  if p_source='g' and exists(select 1 from public.course_exam_completions where user_id=uid and exam_id=p_id) then return true; end if;
  perform public.assert_tamayzak_course_available(uid,subject_code);
  if p_source='p' then
    insert into public.course_pack_completions(user_id,pack_id,subject) values(uid,p_id,subject_code)
      on conflict(user_id,pack_id) do nothing;
  else
    insert into public.course_exam_completions(user_id,exam_id,course_id) values(uid,p_id,subject_code)
      on conflict(user_id,exam_id) do nothing;
  end if;
  return true;
end;
$$;
revoke all on function public.telegram_course_complete(bigint,text,uuid) from public,anon,authenticated;
grant execute on function public.telegram_course_complete(bigint,text,uuid) to service_role;
notify pgrst,'reload schema';
