-- Telegram-only study timers: private identity and trusted server clock.
CREATE TABLE IF NOT EXISTS public.telegram_study_preferences (
  telegram_id bigint PRIMARY KEY CHECK (telegram_id > 0),
  stage text NOT NULL DEFAULT 'study' CHECK (stage IN ('study','break','subject','confirm')),
  study_minutes integer CHECK (study_minutes BETWEEN 5 AND 180),
  break_minutes integer CHECK (break_minutes BETWEEN 0 AND 60),
  subject text CHECK (subject IN ('physics','chemistry','biology','math','arabic','english','islamic','french','other')),
  public_name_opt_in boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.telegram_study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL CHECK (telegram_id > 0),
  telegram_display_name text NOT NULL CHECK (char_length(telegram_display_name) BETWEEN 1 AND 120),
  website_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  subject text NOT NULL CHECK (subject IN ('physics','chemistry','biology','math','arabic','english','islamic','french','other')),
  study_minutes integer NOT NULL CHECK (study_minutes BETWEEN 5 AND 180),
  break_minutes integer NOT NULL CHECK (break_minutes BETWEEN 0 AND 60),
  started_at timestamptz NOT NULL,
  planned_focus_end_at timestamptz NOT NULL,
  planned_break_end_at timestamptz NOT NULL,
  ended_at timestamptz,
  CHECK (planned_focus_end_at = started_at + make_interval(mins => study_minutes)),
  CHECK (planned_break_end_at = planned_focus_end_at + make_interval(mins => break_minutes)),
  CHECK (ended_at IS NULL OR ended_at BETWEEN started_at AND planned_break_end_at),
  focus_notice_claimed_at timestamptz,
  break_notice_claimed_at timestamptz
);
CREATE INDEX IF NOT EXISTS telegram_study_sessions_player_idx ON public.telegram_study_sessions(telegram_id, started_at DESC);
CREATE INDEX IF NOT EXISTS telegram_study_sessions_website_idx ON public.telegram_study_sessions(website_user_id, planned_focus_end_at DESC);
CREATE INDEX IF NOT EXISTS telegram_study_sessions_focus_idx ON public.telegram_study_sessions(planned_focus_end_at);
CREATE INDEX IF NOT EXISTS telegram_study_sessions_break_idx ON public.telegram_study_sessions(planned_break_end_at);
CREATE TABLE IF NOT EXISTS public.telegram_study_updates (
  telegram_id bigint NOT NULL,
  update_id bigint NOT NULL CHECK (update_id >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (telegram_id, update_id)
);
CREATE INDEX IF NOT EXISTS telegram_study_updates_created_idx ON public.telegram_study_updates(created_at);
ALTER TABLE public.telegram_study_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_study_updates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.telegram_study_preferences, public.telegram_study_sessions, public.telegram_study_updates FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.telegram_study_preferences, public.telegram_study_sessions, public.telegram_study_updates TO service_role;

-- Called only by the authenticated bot webhook. Serialize per Telegram identity;
-- use the very same account lock as the site's timer and flights for linked users.
CREATE OR REPLACE FUNCTION public.telegram_study_step(_telegram_id bigint, _update_id bigint, _display_name text, _action text, _value text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _pref public.telegram_study_preferences%ROWTYPE;
  _session public.telegram_study_sessions%ROWTYPE;
  _at timestamptz;
  _uid uuid;
  _links integer;
  _active boolean;
  _elapsed integer;
  _mins integer;
  _state text;
BEGIN
  IF _telegram_id IS NULL OR _telegram_id <= 0 OR _update_id IS NULL OR _update_id < 0 THEN
    RAISE EXCEPTION 'invalid_telegram_study_identity';
  END IF;
  IF _action NOT IN ('open','status','study','break','subject','start','finish','sharing','share_yes','share_no') THEN
    RAISE EXCEPTION 'invalid_telegram_study_action';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('telegram-study:'||_telegram_id::text,0));
  -- Telegram update IDs increase during normal bot activity; discard late older
  -- commands within a short retention window, without assuming IDs never reset.
  IF EXISTS (SELECT 1 FROM public.telegram_study_updates WHERE telegram_id=_telegram_id AND update_id>_update_id
      AND created_at > clock_timestamp()-interval '6 days') THEN
    RETURN jsonb_build_object('state','duplicate');
  END IF;
  INSERT INTO public.telegram_study_updates(telegram_id,update_id) VALUES (_telegram_id,_update_id) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN jsonb_build_object('state','duplicate'); END IF;
  INSERT INTO public.telegram_study_preferences(telegram_id) VALUES (_telegram_id) ON CONFLICT DO NOTHING;
  SELECT * INTO _pref FROM public.telegram_study_preferences WHERE telegram_id=_telegram_id FOR UPDATE;
  _at := clock_timestamp();
  SELECT * INTO _session FROM public.telegram_study_sessions WHERE telegram_id=_telegram_id ORDER BY started_at DESC LIMIT 1;
  _active := FOUND AND _session.ended_at IS NULL AND _session.planned_break_end_at > _at;

  IF _action IN ('sharing','share_yes','share_no') THEN
    IF _action <> 'sharing' THEN
      UPDATE public.telegram_study_preferences SET public_name_opt_in=(_action='share_yes'),updated_at=_at WHERE telegram_id=_telegram_id RETURNING * INTO _pref;
    END IF;
    RETURN jsonb_build_object('state','sharing','optIn',_pref.public_name_opt_in);
  END IF;

  IF _action='finish' AND _active THEN
    UPDATE public.telegram_study_sessions SET ended_at=least(_at,planned_break_end_at) WHERE id=_session.id RETURNING * INTO _session;
    _active := false;
  END IF;
  IF _active OR _action IN ('status','finish') THEN
    IF _session.id IS NULL THEN
      RETURN jsonb_build_object('state','none');
    END IF;
    _elapsed := greatest(0, floor(extract(epoch FROM least(_session.planned_focus_end_at,coalesce(_session.ended_at,_at),_at)-_session.started_at))::integer);
    _state := CASE WHEN NOT _active THEN 'finished' WHEN _at < _session.planned_focus_end_at THEN 'focus' ELSE 'rest' END;
    RETURN jsonb_build_object('state',_state,'subject',_session.subject,'elapsedSeconds',_elapsed,
      'focusEndAt',_session.planned_focus_end_at,'breakEndAt',_session.planned_break_end_at,
      'studyMinutes',_session.study_minutes,'breakMinutes',_session.break_minutes,'now',_at);
  END IF;

  IF _action = 'open' THEN
    UPDATE public.telegram_study_preferences SET stage='study',study_minutes=NULL,break_minutes=NULL,subject=NULL,updated_at=_at
      WHERE telegram_id=_telegram_id RETURNING * INTO _pref;
  ELSIF _action IN ('study','break') THEN
    IF _value IS NULL OR _value !~ '^[0-9]{1,3}$' THEN RETURN jsonb_build_object('state',_pref.stage,'invalid',true); END IF;
    _mins := _value::integer;
    IF _action='study' AND _pref.stage='study' AND _mins BETWEEN 5 AND 180 THEN
      UPDATE public.telegram_study_preferences SET study_minutes=_mins,stage='break',updated_at=_at WHERE telegram_id=_telegram_id RETURNING * INTO _pref;
    ELSIF _action='break' AND _pref.stage='break' AND _mins BETWEEN 0 AND 60 THEN
      UPDATE public.telegram_study_preferences SET break_minutes=_mins,stage='subject',updated_at=_at WHERE telegram_id=_telegram_id RETURNING * INTO _pref;
    ELSE RETURN jsonb_build_object('state',_pref.stage,'invalid',true);
    END IF;
  ELSIF _action='subject' THEN
    IF _pref.stage<>'subject' OR _value IS NULL OR _value NOT IN ('physics','chemistry','biology','math','arabic','english','islamic','french','other') THEN
      RETURN jsonb_build_object('state',_pref.stage,'invalid',true);
    END IF;
    UPDATE public.telegram_study_preferences SET subject=_value,stage='confirm',updated_at=_at WHERE telegram_id=_telegram_id RETURNING * INTO _pref;
  ELSIF _action='start' THEN
    IF _pref.stage<>'confirm' OR _pref.study_minutes IS NULL OR _pref.break_minutes IS NULL OR _pref.subject IS NULL THEN
      RETURN jsonb_build_object('state',_pref.stage,'invalid',true);
    END IF;
    -- Serializes with redeem_telegram_connection_code. Never guess identities by display name.
    PERFORM pg_advisory_xact_lock(930041);
    SELECT count(*) INTO _links FROM public.telegram_verifications WHERE telegram_user_id=_telegram_id AND verified=true;
    IF _links > 1 THEN RETURN jsonb_build_object('state','link_conflict'); END IF;
    SELECT user_id INTO _uid FROM public.telegram_verifications WHERE telegram_user_id=_telegram_id AND verified=true;
    IF _uid IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:'||_uid::text,0));
      _at := clock_timestamp();
      PERFORM public.finalize_due_study_timer(_uid,_at);
      IF EXISTS (SELECT 1 FROM public.study_timer_leases WHERE user_id=_uid AND expires_at>_at) THEN
        RETURN jsonb_build_object('state','website_active');
      END IF;
      IF EXISTS (SELECT 1 FROM public.telegram_study_sessions WHERE website_user_id=_uid AND ended_at IS NULL AND planned_focus_end_at>_at) THEN
        RETURN jsonb_build_object('state','website_active');
      END IF;
      BEGIN PERFORM public.assert_study_account_grounded(_uid);
      EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('state','website_active'); END;
    END IF;
    _at := date_trunc('milliseconds',clock_timestamp());
    INSERT INTO public.telegram_study_sessions(telegram_id,telegram_display_name,website_user_id,subject,study_minutes,break_minutes,started_at,planned_focus_end_at,planned_break_end_at)
    VALUES (_telegram_id,coalesce(nullif(left(btrim(regexp_replace(coalesce(_display_name,''),'[[:cntrl:]]','','g')),120),''),'طالب تميّزك'),
      _uid,_pref.subject,_pref.study_minutes,_pref.break_minutes,_at,
      _at+make_interval(mins=>_pref.study_minutes),_at+make_interval(mins=>_pref.study_minutes+_pref.break_minutes))
    RETURNING * INTO _session;
    UPDATE public.telegram_study_preferences SET stage='study',updated_at=_at WHERE telegram_id=_telegram_id;
    RETURN jsonb_build_object('state','started','subject',_session.subject,'elapsedSeconds',0,
      'focusEndAt',_session.planned_focus_end_at,'breakEndAt',_session.planned_break_end_at,
      'studyMinutes',_session.study_minutes,'breakMinutes',_session.break_minutes,'now',_at,'linked',_uid IS NOT NULL);
  END IF;
  RETURN jsonb_build_object('state',_pref.stage,'studyMinutes',_pref.study_minutes,'breakMinutes',_pref.break_minutes,'subject',_pref.subject);
END;
$$;

-- A new website timer may not overlap a linked active bot study interval.
-- This includes a bot-only student who links their account during a timer.
CREATE OR REPLACE FUNCTION public.guard_telegram_study_overlap() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME='study_flight_members' THEN
    IF NEW.status <> 'accepted' THEN RETURN NEW; END IF;
    IF TG_OP='UPDATE' AND OLD.status='accepted' THEN RETURN NEW; END IF;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:'||NEW.user_id::text,0));
  IF EXISTS (
    SELECT 1 FROM public.telegram_study_sessions s WHERE s.ended_at IS NULL AND s.planned_focus_end_at > clock_timestamp()
      AND (s.website_user_id = NEW.user_id OR EXISTS (
        SELECT 1 FROM public.telegram_verifications v WHERE v.user_id=NEW.user_id AND v.telegram_user_id=s.telegram_id AND v.verified=true))
  ) THEN RAISE EXCEPTION 'study_timer_active'; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_telegram_study_timer ON public.study_timer_leases;
CREATE TRIGGER guard_telegram_study_timer BEFORE INSERT ON public.study_timer_leases FOR EACH ROW EXECUTE FUNCTION public.guard_telegram_study_overlap();
DROP TRIGGER IF EXISTS guard_telegram_study_flight ON public.study_flight_members;
CREATE TRIGGER guard_telegram_study_flight BEFORE INSERT OR UPDATE OF status ON public.study_flight_members FOR EACH ROW EXECUTE FUNCTION public.guard_telegram_study_overlap();

-- An active bot-only interval becomes linked once a verified website code is redeemed.
-- Never rewrite the historical website identity of a previously linked timer.
CREATE OR REPLACE FUNCTION public.bind_open_telegram_study_session() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF NEW.verified=true AND NEW.telegram_user_id IS NOT NULL THEN
    UPDATE public.telegram_study_sessions s SET website_user_id=NEW.user_id
    WHERE s.telegram_id=NEW.telegram_user_id AND s.website_user_id IS NULL
      AND s.ended_at IS NULL AND s.planned_focus_end_at>clock_timestamp();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS bind_open_telegram_study_session ON public.telegram_verifications;
CREATE TRIGGER bind_open_telegram_study_session AFTER INSERT OR UPDATE OF verified,telegram_user_id ON public.telegram_verifications
FOR EACH ROW EXECUTE FUNCTION public.bind_open_telegram_study_session();

-- An inexpensive read before checking the Telegram gateway avoids network calls when idle.
CREATE OR REPLACE FUNCTION public.telegram_study_notices_due() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT EXISTS (
  SELECT 1 FROM public.telegram_study_sessions s
  WHERE s.ended_at IS NULL AND (
    (s.planned_break_end_at <= now() AND s.planned_break_end_at > now()-interval '5 minutes' AND s.break_notice_claimed_at IS NULL)
    OR (s.planned_focus_end_at <= now() AND s.planned_break_end_at>now() AND s.focus_notice_claimed_at IS NULL)));
$$;

-- A reminder is claimed once before sending. A gateway timeout is not retried blindly.
-- Skip stale transition notices, never extend or infer study from the notification time.
CREATE OR REPLACE FUNCTION public.claim_telegram_study_notices(_limit integer DEFAULT 25)
RETURNS TABLE(telegram_id bigint, kind text, subject text, study_minutes integer, break_minutes integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE _at timestamptz := clock_timestamp();
BEGIN
  DELETE FROM public.telegram_study_updates WHERE created_at < _at - interval '7 days';
  RETURN QUERY WITH due AS (
    SELECT s.id, CASE WHEN s.planned_break_end_at <= _at THEN 'done' ELSE 'rest' END AS notice
    FROM public.telegram_study_sessions s
    WHERE s.ended_at IS NULL
      AND ((s.planned_break_end_at <= _at AND s.planned_break_end_at>_at-interval '5 minutes' AND s.break_notice_claimed_at IS NULL)
      OR (s.planned_focus_end_at <= _at AND s.planned_break_end_at>_at AND s.focus_notice_claimed_at IS NULL))
    ORDER BY s.planned_focus_end_at
    LIMIT greatest(1,least(coalesce(_limit,25),50)) FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE public.telegram_study_sessions s
    SET focus_notice_claimed_at=coalesce(s.focus_notice_claimed_at,_at),
        break_notice_claimed_at=CASE WHEN due.notice='done' THEN _at ELSE s.break_notice_claimed_at END
    FROM due WHERE s.id=due.id
    RETURNING s.telegram_id,due.notice,s.subject,s.study_minutes,s.break_minutes
  )
  SELECT claimed.telegram_id,claimed.notice,claimed.subject,claimed.study_minutes,claimed.break_minutes FROM claimed;
END;
$$;
REVOKE ALL ON FUNCTION public.telegram_study_step(bigint,bigint,text,text,text), public.guard_telegram_study_overlap(), public.bind_open_telegram_study_session(), public.claim_telegram_study_notices(integer), public.telegram_study_notices_due() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_study_step(bigint,bigint,text,text,text), public.claim_telegram_study_notices(integer), public.telegram_study_notices_due() TO service_role;
