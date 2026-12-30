-- The signed Telegram webhook is the only caller. A private Telegram identity,
-- not a user-supplied ID, selects the weekly plan. Weeks begin Sunday 00:00
-- Baghdad. Previous weeks are retained but cannot be changed by an old button.
CREATE TABLE IF NOT EXISTS public.telegram_weekly_plans (
  telegram_id bigint NOT NULL CHECK (telegram_id BETWEEN 1 AND 9007199254740991),
  week_start date NOT NULL CHECK (extract(dow from week_start) = 0),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision BETWEEN 0 AND 9007199254740990),
  draft jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(draft) = 'array' AND jsonb_array_length(draft) <= 84),
  saved jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(saved) = 'array' AND jsonb_array_length(saved) <= 84),
  saved_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (telegram_id, week_start)
);
--> statement-breakpoint
ALTER TABLE public.telegram_weekly_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_weekly_plans FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.telegram_weekly_plans FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.telegram_weekly_plans TO service_role;
COMMENT ON TABLE public.telegram_weekly_plans IS 'Private Telegram planner. Draft and explicitly saved tasks are scoped to one verified bot contact and Baghdad week. No broadcast access.';
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.telegram_weekly_planner(
  _telegram_id bigint, _action text, _week date DEFAULT NULL,
  _revision bigint DEFAULT NULL, _day integer DEFAULT NULL,
  _task_id bigint DEFAULT NULL, _text text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  local_day date := (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Baghdad')::date;
  current_week date := local_day - extract(dow from local_day)::integer;
  row_data public.telegram_weekly_plans%ROWTYPE;
  result_status text := 'ok';
  d jsonb;
  s jsonb;
  item jsonb;
  task_text text := btrim(_text);
BEGIN
  IF _telegram_id IS NULL OR _telegram_id NOT BETWEEN 1 AND 9007199254740991
    OR _action IS NULL OR _action NOT IN ('open', 'add', 'edit', 'delete', 'save', 'toggle') THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  -- Only opening the current week initializes a row. Expired actions cannot
  -- change any past week. The database clock alone determines the week.
  IF _action = 'open' THEN
    INSERT INTO public.telegram_weekly_plans(telegram_id, week_start)
      VALUES (_telegram_id, current_week) ON CONFLICT DO NOTHING;
  END IF;
  SELECT * INTO row_data FROM public.telegram_weekly_plans p
    WHERE p.telegram_id = _telegram_id AND p.week_start = current_week FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'stale', 'week_start', current_week);
  END IF;

  d := row_data.draft;
  s := row_data.saved;

  IF _action <> 'open' THEN
    -- A retry or a button/ForceReply from another revision is non-mutating,
    -- including when multiple webhook workers concurrently receive the update.
    IF _week IS DISTINCT FROM current_week OR _revision IS DISTINCT FROM row_data.revision THEN
      result_status := 'stale';
    ELSIF row_data.revision >= 9007199254740990 THEN
      result_status := 'invalid';
    ELSIF _action = 'save' THEN
      s := d;
      row_data.saved_at := now();
    ELSIF _day IS NULL OR _day NOT BETWEEN 0 AND 6 THEN
      result_status := 'invalid';
    ELSIF _action IN ('add','edit') AND (
        task_text IS NULL OR char_length(task_text) NOT BETWEEN 1 AND 150
        OR task_text ~ '[[:cntrl:]]' OR task_text ~ '^/' OR task_text ~* '^[a-f0-9]{48}$'
      ) THEN
      result_status := 'invalid';
    ELSIF _action = 'add' THEN
      IF (SELECT count(*) FROM jsonb_array_elements(d) AS t(value) WHERE (t.value->>'day')::integer = _day) >= 12 THEN
        result_status := 'limit';
      ELSE
        d := d || jsonb_build_array(jsonb_build_object('id', row_data.revision+1, 'day', _day, 'text', task_text, 'done', false));
      END IF;
    ELSIF _task_id IS NULL OR _task_id <= 0 THEN
      result_status := 'invalid';
    ELSIF _action IN ('edit','delete') THEN
      SELECT t.value INTO item FROM jsonb_array_elements(d) AS t(value)
        WHERE (t.value->>'id')::bigint = _task_id AND (t.value->>'day')::integer = _day;
      IF NOT FOUND THEN
        result_status := 'not_found';
      ELSIF _action = 'edit' THEN
        SELECT coalesce(jsonb_agg(CASE WHEN (value->>'id')::bigint = _task_id THEN value || jsonb_build_object('text', task_text) ELSE value END ORDER BY ordinality), '[]'::jsonb)
          INTO d FROM jsonb_array_elements(d) WITH ORDINALITY AS t(value, ordinality);
      ELSE
        SELECT coalesce(jsonb_agg(value ORDER BY ordinality), '[]'::jsonb)
          INTO d FROM jsonb_array_elements(d) WITH ORDINALITY AS t(value, ordinality)
          WHERE (value->>'id')::bigint <> _task_id;
      END IF;
    ELSIF _action = 'toggle' THEN
      -- Completion belongs to the saved schedule. Mirror the exact ID in the
      -- draft (if still present) without undoing unrelated unsaved edits.
      SELECT t.value INTO item FROM jsonb_array_elements(s) AS t(value)
        WHERE (t.value->>'id')::bigint = _task_id AND (t.value->>'day')::integer = _day;
      IF NOT FOUND THEN
        result_status := 'not_found';
      ELSE
        SELECT coalesce(jsonb_agg(CASE WHEN (value->>'id')::bigint = _task_id THEN value || jsonb_build_object('done', NOT (item->>'done')::boolean) ELSE value END ORDER BY ordinality), '[]'::jsonb)
          INTO s FROM jsonb_array_elements(s) WITH ORDINALITY AS t(value, ordinality);
        SELECT coalesce(jsonb_agg(CASE WHEN (value->>'id')::bigint = _task_id THEN value || jsonb_build_object('done', NOT (item->>'done')::boolean) ELSE value END ORDER BY ordinality), '[]'::jsonb)
          INTO d FROM jsonb_array_elements(d) WITH ORDINALITY AS t(value, ordinality);
      END IF;
    END IF;

    IF result_status = 'ok' THEN
      UPDATE public.telegram_weekly_plans p SET draft = d, saved = s, saved_at = row_data.saved_at,
        revision = p.revision+1, updated_at = now()
        WHERE p.telegram_id = _telegram_id AND p.week_start = current_week
        RETURNING * INTO row_data;
    END IF;
  END IF;

  RETURN jsonb_build_object('status', result_status, 'week_start', row_data.week_start,
    'revision', row_data.revision, 'draft', row_data.draft, 'saved', row_data.saved,
    'has_saved', row_data.saved_at IS NOT NULL);
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.telegram_weekly_planner(bigint,text,date,bigint,integer,bigint,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_weekly_planner(bigint,text,date,bigint,integer,bigint,text) TO service_role;
NOTIFY pgrst, 'reload schema';
