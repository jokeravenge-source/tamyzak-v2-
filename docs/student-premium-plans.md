# Student Premium paid plans

The Premium screen offers weekly (IQD 2,000 for seven days) and monthly (IQD 6,000 for one Baghdad calendar month). Both are one-time purchases with the same Premium access. Campaign codes, points redemption, and previous memberships keep their existing rules.

## Activating an already received payment
1. The student chooses a plan, then contacts the existing Instagram activation account and identifies the plan and the account to activate.
2. An admin verifies the actual transfer and amount with the payment provider outside Tamayzak. Do not rely only on a student-supplied screenshot.
3. In **Admin Dashboard → Users**, find the intended account, then select **Record paid plan**. Enter the plan, the confirmed IQD amount, and the provider-prefixed transaction reference (for example `wallet:123456`, not a card or bank account number). Confirm once.
4. Access is added to the end of existing time-limited live Premium, or starts immediately if none remains. For an uncertain response, retry with the same reference; it cannot extend access twice. The app does not collect payment, poll a provider, or renew these plans.

## Release checks
Apply migration 0092 and deploy the updated `admin-manage-users` function before shipping the student pricing screen. Exercise admin activation in staging with a synthetic student and a synthetic receipt. Check both exact prices, retry, expiry, rejection of an incorrect amount, and preservation of points and existing membership. No actual payment is needed for this check.
