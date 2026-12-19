# Daily Tamayzak summary → 6th DHS

Draft feature; no production deployment or channel posts were made by this patch.
Uses existing Lovable Telegram connection (expected @sovforcejoin_bot), target @a6th_dhs only.

1. Apply the new Supabase migration. Deploy `telegram-daily-summary` with platform JWT verification disabled **only for this function**, since it authenticates the platform's existing rotating LOVABLE_CRON_SECRET internally before any action.
2. Use the Lovable scheduler's authenticated request to POST `/functions/v1/telegram-daily-summary?check=1`. Check-only verifies the bot identity, the channel and posting permission; it does not reserve or send. Keep the enable switch off until ready.
3. From the owner-controlled DB console queue each **share-approved** summary: `insert into public.telegram_summary_queue (summary_id, lead) values ('<existing approved summary UUID>', '<short editorial Arabic lead>');` Do not include sensitive details or expiring signed URLs. Items must already appear in the site's approved Summaries catalog. No files are reposted; the channel sees a short tip and the website navigation to the source.
4. Set `TELEGRAM_DAILY_SUMMARY_ENABLED=true` and schedule an authenticated POST without the check parameter once daily at 15:00 UTC (18:00 Baghdad). Do not reuse another bot or schedule without the existing server-side secret. Never paste credentials into chat.
5. Open /summaries?lang=ar as a normal mobile student and verify the selected title after sign-in. After the above checks and enabling the feature, run one authenticated POST with `?first=1` to publish the first queued item immediately. First-only mode cannot publish if any previous delivery was reserved. Do not seed a guessed summary ID. Verify a real returned message URL and `state='sent'` after the first scheduled delivery. Zero eligible items means a quiet skip. A reserved but unconfirmed result requires checking the Telegram channel before any manual resolution; never delete the reservation automatically.
6. To pause: turn off the scheduler or remove the enable setting. Reusing the same summary or overlapping runs will not create an additional automatic post.
