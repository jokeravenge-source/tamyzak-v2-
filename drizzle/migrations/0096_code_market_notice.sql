-- Permit a separate one-off marketplace announcement reservation.
ALTER TABLE public.session_telegram_posts
  DROP CONSTRAINT IF EXISTS session_telegram_posts_kind_check;
ALTER TABLE public.session_telegram_posts
  ADD CONSTRAINT session_telegram_posts_kind_check
  CHECK (kind IN ('session', 'break', 'battle', 'code_market'));
