-- Store usernames in lowercase ASCII so case and locale cannot create duplicates.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text COLLATE "C"
  CONSTRAINT profiles_username_format CHECK (username ~ '^[a-z0-9_]{3,24}$');
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_unique
  ON public.profiles (username)
  WHERE username IS NOT NULL;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.public_student_profile(_user_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'user_id', _user_id,
    'display_name', COALESCE((SELECT p.display_name FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1), 'Student'),
    'username', (SELECT p.username FROM public.profiles p WHERE p.user_id = _user_id),
    'gender', (SELECT p.gender FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1),
    'character', (SELECT p.character FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1),
    'bio', (SELECT p.bio FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1),
    'socials', COALESCE((SELECT p.socials FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1), '{}'::jsonb),
    'show_study_hours', COALESCE((SELECT p.show_study_hours FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1), true),
    'lifetime_points', COALESCE((SELECT up.lifetime_points FROM public.user_progress up WHERE up.user_id = _user_id), 0),
    'current_streak', COALESCE((SELECT up.current_streak FROM public.user_progress up WHERE up.user_id = _user_id), 0),
    'longest_streak', COALESCE((SELECT up.longest_streak FROM public.user_progress up WHERE up.user_id = _user_id), 0),
    'total_seconds', CASE
      WHEN COALESCE((SELECT p.show_study_hours FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1), true)
      THEN COALESCE((SELECT SUM(s.duration_seconds) FROM public.study_sessions s WHERE s.user_id = _user_id), 0)
      ELSE NULL END
  )
$$;
