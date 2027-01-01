# Telegram inline catalogue sharing

The existing official bot is `@sovforcejoin_bot`. After deployment, a student can type
`@sovforcejoin_bot ملخص فيزياء` in a Telegram chat and choose a result. Other
examples: `ملزمة كيمياء`, `امتحان فيزياء الفصل الثالث`, `booklet physics chapter 3`,
`True Mafia`. The message shares catalogue metadata and a signed private-bot URL,
never a raw PDF, private identity, study progress, question or answer URL.

**Deployment order (requires owner approval; this branch makes no live change):**

1. Validate the quality workflow and isolated SQL fixture
   `PGLITE_MODULE=/path/to/pglite/dist/index.js node scripts/tests/telegram-inline-search.sql.mjs`.
   Apply migration 0191 via the established database migration path; the
   Supabase migration is an identical mirror. Verify the private table and
   owner-only aggregate RPC before enabling webhook traffic.
2. Deploy the Telegram webhook and setup-webhook functions from this reviewed
   commit. Existing force-join logic remains byte-for-byte unchanged.
3. Re-register the existing official webhook via the existing admin-only
   `telegram-setup-webhook` endpoint. Inspect `getWebhookInfo`: allowed updates
   must retain `message`, `edited_message`, `callback_query` and add
   `inline_query`. `drop_pending_updates` remains false.
4. From the owner's Telegram account, open the verified `@BotFather`,
   run `/setinline`, choose `@sovforcejoin_bot`, then set a short placeholder
   such as «ابحث عن ملزمة أو ملخص أو امتحان». Confirm BotFather's success.
   (Telegram docs: https://core.telegram.org/bots/features/#inline-requests.)
   No inline feedback or chosen-inline-result identity collection is needed.
5. Smoke-test in a private test chat/Saved Messages, not an unsolicited public group.
   Search the examples, share one result, open its exact record in the private bot,
   and verify that a revoked/unpublished item cannot be opened. A recipient who
   must satisfy the existing channel membership gate can complete verification and
   reopen the original share link. Exam cards open the existing course item
   callback which still checks linked account, curriculum, progression, and
   completion before question/answer delivery.
6. Check existing /options, support, weekly planner and study flows. Confirm the
   owner directory's inline acquisition counters only count first-ever private
   starts with a valid link originating from another searcher. Existing users,
   self-opens, inline queries, repeated starts and unavailable items do not count;
   this is not a click or impression metric and does not change notice consent.
   Do not send a test or broadcast to ordinary students.

Rollback: disable inline mode in BotFather, restore the prior webhook allowlist
with the prior authenticated setup function, and roll back the code deployment.
Leave the private acquisition ledger intact for audit (no data deletion needed).
