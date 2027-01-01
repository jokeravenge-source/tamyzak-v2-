-- Proven first private starts from shared item links, not inline impressions,
-- group members, repeat starts or notification consent. User identity remains
-- private; the item reference supports aggregate reporting and is not a file URL.
CREATE TABLE IF NOT EXISTS public.telegram_inline_acquisitions (
  telegram_id bigint PRIMARY KEY REFERENCES public.telegram_bot_users(telegram_id) ON DELETE CASCADE,
  item_kind text NOT NULL CHECK (item_kind IN ('s','b','e')),
  item_id uuid NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE public.telegram_inline_acquisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_inline_acquisitions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.telegram_inline_acquisitions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.telegram_inline_acquisitions TO service_role;
CREATE INDEX IF NOT EXISTS telegram_inline_acquisitions_opened_idx ON public.telegram_inline_acquisitions(opened_at);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.telegram_bot_record_inline_start(
  _telegram_id bigint, _username text, _kind text, _item_id uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  directory_state jsonb;
  item_available boolean := false;
BEGIN
  -- The authenticated webhook has already verified the signed token, role
  -- and that the recipient is not the original inline searcher. In the same
  -- transaction, the existing directory atomically decides if this was the
  -- first-ever known private contact (including historical backfills).
  directory_state := public.telegram_bot_record_user(_telegram_id,_username,true,NULL);
  IF coalesce((directory_state->>'new')::boolean,false) THEN
    CASE _kind
      WHEN 's' THEN
        SELECT EXISTS(SELECT 1 FROM public.summaries WHERE id=_item_id AND approved=true) INTO item_available;
      WHEN 'b' THEN
        SELECT EXISTS(SELECT 1 FROM public.malazam WHERE id=_item_id AND is_published=true AND library_section='malazam') INTO item_available;
      WHEN 'e' THEN
        SELECT EXISTS(SELECT 1 FROM public.question_bank_pdfs WHERE id=_item_id AND is_published=true) INTO item_available;
      ELSE item_available := false;
    END CASE;
    IF item_available THEN
      INSERT INTO public.telegram_inline_acquisitions(telegram_id,item_kind,item_id)
      VALUES(_telegram_id,_kind,_item_id) ON CONFLICT (telegram_id) DO NOTHING;
    END IF;
  END IF;
  RETURN directory_state;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.telegram_bot_record_inline_start(bigint,text,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_bot_record_inline_start(bigint,text,text,uuid) TO service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.telegram_bot_inline_stats()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE result jsonb;
BEGIN
  -- Same owner-only rule as telegram_bot_directory_page; no row-level
  -- identities or message/group/query content leave this aggregate RPC.
  IF auth.uid() IS NULL OR NOT coalesce(public.has_role(auth.uid(),'admin'::public.app_role),false)
     OR coalesce(lower(auth.jwt()->>'email'),'') <> 'majs11@gmail.com' THEN
    RAISE EXCEPTION 'forbidden' USING errcode='42501';
  END IF;
  SELECT jsonb_build_object(
    'total',count(*),
    'today',count(*) FILTER (WHERE opened_at >= date_trunc('day',now() AT TIME ZONE 'Asia/Baghdad') AT TIME ZONE 'Asia/Baghdad'),
    'summaries',count(*) FILTER (WHERE item_kind='s'),
    'booklets',count(*) FILTER (WHERE item_kind='b'),
    'exams',count(*) FILTER (WHERE item_kind='e')
  ) INTO result FROM public.telegram_inline_acquisitions;
  RETURN result;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.telegram_bot_inline_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_bot_inline_stats() TO authenticated;
NOTIFY pgrst, 'reload schema';
