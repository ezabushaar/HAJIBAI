# Usage cap (included minutes)

Protects the business from unlimited minutes on a flat price. Nothing here changes prices, plans
or anything in Stripe.

## What it does

- **Counts minutes per organization per period.** The period is monthly. For a paying
  organization it runs from its Stripe billing date (the day of `current_period_end`); for
  everyone else from the day the organization signed up. Minutes come from the call records the
  voice agent already writes: each call's start plus its length. A call that crosses the start or
  end of a period is split, so each side counts only its own seconds. A call with no recorded
  length (still running, or the agent stopped before writing it) is not counted and is shown
  apart as "not counted yet". Used minutes are the total seconds rounded up.
- **Included minutes per plan** live in the `usage_allowances` table (`standard`, `trial`,
  `pilot`). They start empty, which means **not set: minutes are counted and shown, but no cap
  applies and no notice fires.** A Stripe subscription in force counts as `standard`, whatever the
  plan column says.
- **Per organization**, staff can set a cap that replaces the plan's (to raise one customer's cap)
  and choose what happens at the limit. Stored in `usage_settings`, written only through the admin
  panel, with an audit event.
- **Notices at 80% and 100%.** When a call's length is written, a database trigger records a row
  in `usage_events` the first time the organization crosses 80% and 100% of its allowance in the
  period. Each fires once per period and allowance (raising the cap lets the new one fire again).
  The owner sees the notice on the dashboard overview and the billing page. Rows with an empty
  `notified_at` are the queue for the email and text sender being built on `agent/notify`: it can
  read them with the server role and fill in `notified_at` once sent (that column is the only one
  the server role may change). If the trigger fails it logs a warning and the call record is
  saved anyway.
- **At the limit.** Two settings:
  - `limited` (the default): the receptionist still answers. After the usual greeting it says
    "Our line is limited right now, but I can take a message for the team" (or the Arabic line
    when the greeting is Arabic), offers to take a message, saves it and ends the call. The call
    is ended after at most 3 minutes (or the owner's own shorter limit), with the usual wrap-up
    warning first. The emergency rule still applies. Callers never hear silence.
  - `continue`: calls are answered as usual; the notices still fire.
- **Dashboard.** Billing page: minutes used this period, the allowance, a bar, the period dates
  and the notice. Overview: the 80% or 100% notice.
- **Admin panel.** Organizations list: a "Minutes this period" column, highlighted at 80% and
  100%. Organization page: usage, where the allowance comes from, the limit behavior, and a form
  to set the cap and behavior (reason and confirmation required, audit event written). Platform
  status page: a form per plan to set its included minutes (audit event written).

## Why the voice agent fails open

At the start of each call the agent asks the database for this organization's usage
(`usage_check`), alongside its other start-up reads, and waits at most 1.5 seconds. If the
database is slow, unreachable or returns something unexpected, the call is answered normally and a
warning is logged ("usage check ... answering normally (fail open)"). Reasons: the caller is a
customer of our customer, and dead air or a lost call because of our own outage is worse than a
few minutes past an allowance; the minutes are still recorded and counted once the database is
back, so the notices catch up on the next finished call.

## How to turn it on

1. Apply `supabase/migrations/0022_usage_cap.sql` to the database.
2. Deploy the dashboard and the voice agent from this branch. No new environment variables.
3. As a platform admin, open Admin, Platform status, "Included minutes per plan", and enter the
   number of included minutes for each plan. This is a business decision for the owner; no number
   is suggested here. Until it is set, nothing is capped.
4. Optional: on an organization's admin page, set a different cap for it, or set "Answer as usual".

## Not verified

- Not run against the live Supabase project; tested on PGlite with the migrations in order.
- The voice agent's limited call (greeting line, message taking, 3 minute end) has not been heard
  on a real call. The model following the limited instructions is not tested; only the
  instructions, greeting and time limit given to it are.
- The fail-open timeout is tested with a fake slow function, not with a real slow database. The
  worker thread of a timed-out check keeps running until the HTTP timeout (5 seconds) ends it.
- Calls whose length was never written are not counted, so a crashing agent would under-count.
- The period for a yearly Stripe price would still be monthly (anchored on the billing day).
- The email and text notices themselves are not part of this change.
- The Arabic limited line was written here and has not been reviewed by a native speaker.
