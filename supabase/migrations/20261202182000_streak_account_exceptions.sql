-- Default streak limit remains 60. Explicit service-role per-account exceptions
-- do not change any user's data unless an administrator sets one privately.
CREATE TABLE IF NOT EXISTS public.user_streak_limit_exceptions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  max_days integer NOT NULL CHECK(max_days BETWEEN 61 AND 3650)
);
ALTER TABLE public.user_streak_limit_exceptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_streak_limit_exceptions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_streak_limit_exceptions TO service_role;

CREATE OR REPLACE FUNCTION public.cap_user_streak_at_60_days()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE allowed integer;
BEGIN
  SELECT max_days INTO allowed FROM public.user_streak_limit_exceptions WHERE user_id=NEW.user_id;
  allowed:=coalesce(allowed,60);
  NEW.current_streak:=least(greatest(coalesce(NEW.current_streak,0),0),allowed);
  NEW.longest_streak:=least(allowed,greatest(coalesce(NEW.longest_streak,0),NEW.current_streak));
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.cap_user_streak_at_60_days() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS cap_user_streak_at_60_days ON public.user_progress;
CREATE TRIGGER cap_user_streak_at_60_days
BEFORE INSERT OR UPDATE OF current_streak,longest_streak
ON public.user_progress FOR EACH ROW EXECUTE FUNCTION public.cap_user_streak_at_60_days();
