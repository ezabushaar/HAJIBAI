# Staff notifications for new caller messages

Written 2026-12-09. Nothing here has sent a real email or text yet.

## What it does

When a caller leaves a message, the people the owner chose get an email or a text right away with
the caller's name, the callback number, the reason, the urgency and a link to the message in the
dashboard (`/dashboard/messages#m-<id>`).

1. **Who is told.** Settings, Notifications. An owner or admin adds up to 10 people, each by email
   or by text, and can switch each one off or to "urgent only". Typed numbers go through the same
   phone helper as blocked numbers (`toE164`). Plain members can see the list but not change it.
2. **Outbox.** Migration `0020_staff_notifications.sql`. A trigger on `messages` queues one
   `notification_outbox` row per enabled recipient in the same transaction that saves the message,
   so a notification is never lost because sending failed. One row per message and address
   (a unique key), so nobody is queued twice for the same message.
3. **Sender.** `POST` or `GET /api/notifications/send` on the website, protected by `CRON_SECRET`.
   It takes due rows with `claim_notifications` (each row is handed out once, concurrent runs skip
   each other) and reports each one with `finish_notification`.
   - `ALLOW_REAL_OUTBOUND` not `true`: every row is recorded as `would_send` and no sender is called.
     This is the default.
   - A passing problem is retried after 1, 4, 16 and 64 minutes, then marked failed after the 5th
     attempt. A permanent refusal (carrier 4xx, mail server 5xx) is marked failed at once.
   - A row left in "sending" for 15 minutes (the sender stopped midway) is marked failed, not sent
     again, because it may already have gone out. No duplicates is preferred over a second try;
     the message itself is always in the dashboard.
4. **Delivery log.** The Notifications tab shows the last 10 notifications and what happened.

### Why the sender runs on the website

The website already holds everything sending needs: the Twilio credentials, the server database
key and the site address for the link. Email uses the same mailbox that already sends sign-in
links (the SMTP settings in Supabase), through `nodemailer` (free, open source library). Text
messages use the same Twilio account that buys numbers. No new paid vendor.

The voice agent does not send anything itself, so a slow mail server can never hold up a call. It
only "wakes" the sender right after saving a message (a background request with no message
content in it, `services/agent/hajib_agent/notify.py`). A schedule calls the same address every
few minutes to send retries and anything a wake-up missed.

## How to turn it on

1. Apply `supabase/migrations/0020_staff_notifications.sql` to the database.
2. Vercel, project hajibai-dashboard, Environment Variables (names are in `apps/dashboard/.env.example`):
   - `CRON_SECRET`: a long random string.
   - `SMTP_PASSWORD`: the same mailbox as the email after each call (see `docs/GO_LIVE.md`). Host,
     port, user and sender default to the hajib.ai mailbox; `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`
     and `SMTP_FROM` override them. The older names `SMTP_PASS` and `NOTIFY_EMAIL_FROM` still work.
   - `TWILIO_SMS_FROM`: a Twilio number that can send texts, or a messaging service id (`MG...`).
     The existing `TWILIO_ACCOUNT_SID` and API key are reused.
   - Leave `ALLOW_REAL_OUTBOUND` unset or `false` for the first test.
3. Voice agent: add `NOTIFY_SENDER_URL=https://<site>/api/notifications/send` and
   `NOTIFY_SENDER_SECRET=<same value as CRON_SECRET>` to the `SECRET_LIST` repository secret
   (see `services/agent/DEPLOY.md`), then redeploy. Without them the schedule alone delivers.
4. A schedule that calls the sender every few minutes with the header
   `Authorization: Bearer <CRON_SECRET>`. Choices:
   - Vercel Cron in `apps/dashboard/vercel.json`. Vercel's Hobby plan only allows a daily cron,
     and a more frequent one is said to fail the deployment, so this file was not added. Check the
     plan before adding it.
   - Supabase `pg_cron` with `pg_net`, calling the address every 2 minutes.
   - Any outside scheduler that can send a request with a header.
5. Add yourself as a recipient, leave a test message, and check the log says
   "Not sent (sending is off)". Then set `ALLOW_REAL_OUTBOUND=true` with the owner's approval.

## Not verified

- No real email or text has been sent. The Twilio call is tested against a stand-in and its
  parameters were checked against Twilio's own Node library (`To`, `From` or
  `MessagingServiceSid`, `Body` on `/Messages.json`); Twilio's website could not be reached here.
- US text messages from a 10 digit number need A2P 10DLC registration at Twilio before carriers
  deliver them. Not checked or started.
- Hostinger's sending limits for SMTP and how notification mail is treated while hajib.ai has no
  SPF, DKIM or DMARC records (see GO_LIVE.md, Sign-in email). Mail is likely to land in spam until
  those exist.
- Vercel Cron's exact header and plan limits were not checked against Vercel's documentation
  (not reachable from here).
- The migration has run only in the in-process test database (PGlite), not on Supabase.
- The settings page has not been opened in a browser.
