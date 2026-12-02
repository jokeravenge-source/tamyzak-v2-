-- Season opening: December 2, 2026, 21:00 Asia/Baghdad (18:00 UTC).
-- Preserve an already started or ended season; registration remains open beforehand.
UPDATE public.excellence_league_config
SET starts_at = TIMESTAMPTZ '2026-12-02 21:00:00+03', cached_at = NULL
WHERE id = true AND starts_at IS NULL AND ends_at IS NULL;
