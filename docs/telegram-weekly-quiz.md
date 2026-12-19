# Tamayzak Telegram-only weekly quiz (pilot)

This change reuses the authenticated webhook and existing @sovforcejoin_bot connection. It does not provision another bot, modify linked accounts, broadcast or use AI credits. Two migrations add private state and stage an **unpublished** 15-question English Biology Chapter 3 draft. The bank selector checks that each live teacher topic row, stem, options and answer still exactly matches the verified seed. If that check fails, stop and review the changed item; do not replace it silently.

## Rollout, after approval

1. In staging or a dedicated test deployment apply the schema migration, then the pilot data migration. Run the SQL integration test only against a disposable database. Verify the pilot has status `draft` and no attempt rows. Play OAuth/account linking and confirm existing reminders and group-ID commands continue using the same configuration.
2. Deploy only `telegram-webhook` (and its shared imports) and `telegram-setup-webhook`. Leave `TELEGRAM_QUIZ_ENABLED` unset until app smoke testing is ready. Existing webhook authentication and bot connection checks must remain configured. When ready, invoke the existing **admin-only** webhook setup endpoint for the same bot and URL; verify `getWebhookInfo` lists `message`, `edited_message`, and `callback_query`, with pending updates preserved. Never copy tokens or webhook secrets into chat.
3. Verify the existing bot is admin in **@Tamayuzak**. Set `TELEGRAM_QUIZ_ENABLED=true` on the webhook for a test round. From an ordinary subscribed and unsubscribed Telegram account, check the join CTA and retry, that answers score normally, opening again resumes the same position and shuffle, stale buttons do not double-score, and the results are only available after closing. Verify a link-code smoke test using a disposable linked account; do not attempt production rounds with test accounts.
4. Schedule the pilot only once the owner chooses a time. Convert Baghdad UTC+03 time explicitly; use one atomic owner-controlled database update, e.g. `UPDATE public.telegram_quiz_rounds SET opens_at = TIMESTAMPTZ '<approved ISO time with +03:00>', closes_at = TIMESTAMPTZ '<approved end time with +03:00>', status = 'published' WHERE slug = 'bio_en_ch3_01' AND status = 'draft';`. Verify one updated row; do not announce before verified end-to-end.
5. Share `https://t.me/sovforcejoin_bot?start=tq_bio_en_ch3_01` only when actually opening the approved round. Students may use `/quiz` to resume or `/quizboard bio_en_ch3_01` to view the closed rank. These commands are private-chat only.

## Add a weekly round without changing source

From an authorized production database console, add a new row in `public.telegram_quiz_rounds` with a fresh slug (e.g. `bio_en_ch3_02`), title, `status='draft'`, `question_count` (default 15), `attempt_seconds` (default 900), and `questions` set to a JSON array. Each object contains `source` (a non-sensitive internal bank row/ordinal), `stem`, four `options`, zero-based `correct` (0 to 3), and optionally `shuffle_options: true`. Do not include labels like 'both A and C' in shuffled choices. The schema rejects duplicate questions or answers, invalid answer indexes and mismatched counts. Source answer keys and real Telegram IDs remain private; the public board uses generated contestant aliases, not real names. File import/admin UI can be added separately; editing the configured data does not require a repo change.

Publish by assigning opening/closing times and `status='published'` in the same change. The question and timing snapshot becomes immutable after publishing. Use `status='closed'` to close early; a closed round cannot be reopened. The top ten are ordered by correct count, then elapsed time; equal score and elapsed time share their rank. The elapsed time is server-measured from serving the first question's attempt through receipt and acceptance of the final answer. Only completed attempts qualify. An attempted player gets their score and alias in private Telegram. For the MVP, the owner manually shares the anonymous results in the channel; the code does not auto-broadcast.

To disable quiz access without replacing Telegram infrastructure, remove `TELEGRAM_QUIZ_ENABLED` from the webhook or close the affected round. No ordinary webhook paths are disabled by the flag. Already sent contest posts are never deleted automatically.

## Test commands

- `node --test supabase/functions/telegram-webhook/weekly-quiz.test.mts` (Node 24+).
- `psql -v ON_ERROR_STOP=1 -f tests/telegram-weekly-quiz.sql` after local schema migration; the integration test rolls back its fixtures. This is not a live deployment command.
