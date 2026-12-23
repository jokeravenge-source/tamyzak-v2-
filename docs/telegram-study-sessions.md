# Telegram study timer (DHS Sessions)

After the migration is applied to a non-production environment, deploy both `telegram-webhook` and `session-telegram`, then explicitly set `TELEGRAM_STUDY_ENABLED=true` for both functions. Do not change the shared cron job or any existing webhook binding. Channel posts can then link to [the bot study flow](https://t.me/sovforcejoin_bot?start=study) or [the existing website room](https://tamyzak.lovable.app/room?code=37ECJK). Test both public entry points before adding the bot link to the channel. No AI service is used.

## Student experience

- Private chat: /session, /start study or the study deep link. Choose 5–180 minutes of focus, 0–60 minutes of rest, subject and explicit start.
- /studytime 55 and /studyrest 5 support custom minutes. /studysubject biology is available as an alternative to keyboard buttons.
- /studystatus to see the recorded elapsed time and scheduled end time (Baghdad). /studyfinish ends early, stops the whole study/rest session, and records partial focus.
- The backend calculates study time from server timestamps. Rest is never study time. No additional time accrues beyond planned focus end, including if the student never opens Telegram again. Private reminders are processed by the existing cron, typically within a minute; late or uncertain deliveries do not extend the clock. This is a timer, not surveillance or proof the student was attentive.
- No website account is required for bot-only study. If already linked, the verified Telegram ID resolves to the website UUID; overlapping new website/flight timers are rejected while the bot focus is active. If a student links a previously unlinked account during active focus, that interval becomes associated with the verified account. Completed bot-only history is not retroactively joined to a website account by name.
- Telegram display names are saved in the service-only `telegram_study_sessions` table. Telegram ID is the stable bot identity; display name is not an identity key. Names are private by default. /studyshare allows a student to opt into public naming and revoke consent; no public post is made by this feature.

## Report contract

`telegram_study_sessions` is not directly readable by ordinary users. Owner-authorized report code must compute interval intersection with the report window, not sum plan durations. For each row, use [started_at, min(planned_focus_end_at, ended_at or planned_focus_end_at, report_as_of)) when nonempty. Union intervals by verified website UUID if linked (with existing website focus and flight intervals), otherwise by Telegram ID. Do not add two copies of overlapping time. No rest, future time or second active bot timer. For public names require affirmative current consent and appropriate publication scope; never assume consent based on enrollment or name.

Website points, existing website daily ranks, room attendance and private reminder workflows are not changed by this implementation; a separate report implementation will combine the new records. An unlinked Telegram identity cannot be matched to an unrelated website login without verified linking. Production deployment, permissions, and real student bot interactions must be verified before declaring the feature live.

## Tests

```sh
node --test supabase/functions/telegram-webhook/bot-study.test.mts supabase/functions/_shared/bot-study-notices.test.mts
node scripts/tests/telegram-study-sessions.sql.mjs
```

The second test uses disposable PGlite and supports PGLITE_MODULE like the existing session rank fixture.
