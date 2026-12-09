# Task Roadmap

## In Progress
- Review monitoring findings 1–13; fix verified regressions, test affected flows, and resolve findings without publishing.
- Real-video notes verification awaits a Premium-enabled test account; the available signed-in account is blocked by the Premium screen.

## Done
- Set and deployed Mutamayiz's free five-message daily limit; 34 tests passed, database checks confirmed five allowed/sixth blocked and daily reset, and the signed-in chat displayed the live limit message.
- Fixed MCQ bank rewards after earlier wrong attempts; signed-in wrong → correct → repeat returned 0 → 5 → 0, confirmed one saved award, and all 17 relevant tests passed. Existing answers and points preserved; no historical backfill.
- Applied study-room cheering and owner-approved microphone migrations; verified tables, RPCs and authenticated-only microphone execution in the live database. Multi-user audio delivery has not been tested.
- Diagnosed challenge publishing, restored channel support alongside groups, and added pre-publication permission checks; after the owner restored bot rights, signed-in readback confirmed a sent Telegram invitation and a started battle. All 23 regression tests passed; no records deleted.
- Deployed the missing battle-channel function; signed-in channel publication returned 200 and showed the waiting screen, then cancelled the test invitation without deleting records. All 15 relevant tests passed.
- Upgraded notes to Gemini 4 Argon via the server-only SDK, removed optional output caps, bypassed prior-model caches, and deployed; seven coverage/math tests pass.
- Deployed full-video coverage corrections: retain complete transcripts, prioritize all topics within the existing token budget, bypass older partial caches, and reject token-truncated output. Six coverage/math tests pass; preview build is clean.
- Added admin Premium coupons with hours, days and calendar months; verified signed-in creation, redemption, repeat deadline, editing, disabling, reload and mobile layout. Test coupon removed.
- Verified all three newly requested accounts have permission to take ownership of joined study rooms; preserved existing delegates.
- Corrected the deployed mind map PDF request mismatch; a signed-in PDF upload returned 200 and rendered three nodes without runtime errors.
- Made Live Battle free without Premium; policy tests pass and the signed-in direct link opens the battle controls. Broader navigation tests have pre-existing AI Tutor/mock failures.
- Added admin-only persisted editing and removal for Ahmed Al-Nadawi decks; verified saves, student readback, deletion and reloads, then restored test content.
- Added nine always-visible pinned rooms and verified mission entry, timer start, and Tamayzak joining without a subject chooser.
- Confirmed preview build is clean; previously listed edge-function build errors are no longer present.
- Redeployed create-podcast-session edge function
