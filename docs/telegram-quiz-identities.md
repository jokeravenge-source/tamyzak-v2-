# Private quiz participant identities

Names and Telegram usernames are optional account metadata, not verified legal identities. The established `Player <hash>` remains the public quiz-board label and short reply-keyboard identifier. Do not rename that alias or add real names/IDs to public responses.

The signed Telegram webhook captures the private actor's `first_name`, `last_name` and valid `username` only after the quiz RPC confirms an actual start/resume or completed answer. It records a per-attempt snapshot in `telegram_quiz_attempt_identities`. The RPC independently checks attempt ownership and excludes private owner rehearsal rounds. Names are bounded and control characters stripped. A metadata failure never changes the result or prevents the next question. The first question discloses the private capture; neither scoring nor publicly visible alias is changed.

This table and capture RPC are service-role-only (RLS enabled and forced, no public/anon/authenticated grants). Do not expose them in a client or forward identity reports to any public channel. Deploy migration before targeted webhook deployment. The migration files are identical in Drizzle and Supabase; both can be safely replayed. No changes to feature flags, cron, study timers, quiz rounds, or existing attempts.

## Private owner report

After an exact non-test round is closed, authorized service-role/admin reporting can obtain all actual attempts, including incomplete ones, by left-joining the snapshot. This example never selects the public alias and supplies the existing numeric identifier even if there is no metadata row. The verifier may optionally join the pre-existing verified Telegram linked profile and recent study session identity by exact ID only, not by name/alias.

```sql
WITH candidates AS (
  SELECT a.id,a.telegram_id,a.finished_at,a.correct_count,a.elapsed_ms,
         r.question_count,r.title,i.display_name,i.username
  FROM public.telegram_quiz_attempts a
  JOIN public.telegram_quiz_rounds r ON r.id=a.round_id
  LEFT JOIN public.telegram_quiz_attempt_identities i ON i.attempt_id=a.id
  WHERE r.slug=$1 AND NOT r.test_only AND
        (r.status='closed' OR r.closes_at<=now())
    AND NOT EXISTS (
      SELECT 1 FROM public.telegram_quiz_tester t
      WHERE t.singleton AND t.telegram_id=a.telegram_id
    )
), results AS (
  SELECT *,RANK() OVER (ORDER BY correct_count DESC,elapsed_ms) AS place
  FROM candidates WHERE finished_at IS NOT NULL
  UNION ALL
  SELECT *,NULL::bigint AS place FROM candidates WHERE finished_at IS NULL
)
SELECT place,
       COALESCE(display_name, '@'||username, 'Telegram ID '||telegram_id::text) AS participant,
       username,telegram_id,finished_at IS NOT NULL AS completed,
       correct_count,question_count,elapsed_ms
FROM results ORDER BY place NULLS LAST,telegram_id;
```

Deliver only to the verified owner in a private message/file; don't share names, usernames, IDs or individual scores in the channel. A missing display name is reported as the username or numeric Telegram ID, never a fabricated name.

## Verification

```sh
node --test supabase/functions/telegram-webhook/weekly-quiz*.test.mts
node scripts/tests/telegram-quiz-identities.sql.mjs
```

SQL tests use PGlite (`PGLITE_MODULE` override supported) against the actual scoring migration. They check private grants, owner mismatch/test exclusion, actual quiz attempt and completion, untouched alias/score, and numeric-ID fallback.
