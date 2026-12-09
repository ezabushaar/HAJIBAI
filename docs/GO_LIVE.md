# Go-live checklist

What is built, what is switched off until the owner turns it on, and the steps only the owner can do.
Written 2026-12-08. Nothing here has been proven on a real phone call or a real payment yet.

## How the system fits together

1. A visitor signs up on the website with an email link. The first sign-in creates their organization.
2. Onboarding: greeting and hours, subscription (Stripe Checkout), phone number, approve and go live.
3. Paying opens number setup. The customer searches local numbers and confirms one. The server buys
   it on Twilio straight onto the SIP trunk, adds it to the LiveKit inbound trunk, and records it for
   that organization. No manual step.
4. A call to that number reaches LiveKit, which starts the voice agent. The agent finds the
   organization from the dialed number, checks billing standing, and answers from approved content.
5. Stripe tells the website when a subscription starts, changes or ends. An unpaid or canceled
   organization stops being answered.

## Safety switches (all default to off or closed)

- `PROVISIONING_ENABLED` must be `1` before any number can be bought. `MAX_PLATFORM_NUMBERS` (default 5)
  caps self-serve numbers across all customers.
- A number is only bought for an organization with an active or trialing subscription, one per
  organization, US local numbers only (no toll-free, no premium).
- `VOICE_SERVICE_LIVE` must be `1` before the dashboard tells any customer that calls are being
  answered. Set it only after the voice agent is deployed and a real test call was answered. Until
  then an approved receptionist shows as "Approved, not answering yet". It was set on 2026-12-08
  after LiveKit's session list showed the agent on two real calls for about two minutes each.
  What was said on them is not recorded anywhere.
- `CRON_SECRET` turns on the daily job at `/api/cron/daily` (Vercel Cron, 04:17 UTC). It deletes
  calls and messages past each organization's own retention setting and accounts whose owner asked
  for deletion more than 7 days ago. It also reads again up to 3 website sources a day that were
  last read over a week ago: unchanged text stays approved, new or changed text waits for the owner.
  Without it the job does nothing, nothing is deleted and no website is read again.
- `ADMIN_IDLE_MINUTES` (default 60) signs platform admins out of `/admin` after that long without a
  page load. `VOICE_COST_PER_MINUTE_USD` shows an estimated voice cost in the admin usage export; it
  is left blank until set.
- Outbound calls (the Dialer page and "Have Hajib call") dial nothing until both
  `ALLOW_REAL_OUTBOUND=true` and `LIVEKIT_SIP_OUTBOUND_TRUNK_ID` are set, on Vercel for team calls
  and on the voice agent for AI calls. Until then each try is recorded as not dialed and the
  Dialer page says outbound calling is switched off. See `docs/outbound-calls.md`.
- Billing pages say "not open yet" until the three Stripe settings and the server database key exist.
- The website is public at https://hajib.ai. Vercel login protection still covers the hosting
  address, which only forwards.

## Sign-in email (launch blocker)

Sign-in links are sent through the owner's own mailbox, ez@hajib.ai at Hostinger, set under
Supabase, Authentication, SMTP settings. Supabase's built-in mailer is no longer used: it sent 2
emails an hour and only to the project's own team. The limit is now 30 an hour (seen on the Rate
Limits page and in the auth log on 2026-12-08).

Still open on 2026-12-08: the domain has no mail records. Public DNS shows no MX, no SPF, no DKIM
and no DMARC for hajib.ai. Until they exist, mail from ez@hajib.ai can be refused or filed as spam
by the receiving side, and ez@hajib.ai cannot receive anything. The fix is one button at
Hostinger: Emails, Mailboxes next to hajib.ai, Domain settings, Connect automatically. Check the
result with a DNS lookup before telling anyone that sign-up works.

## Numbers outside the United States

Self-serve number buying is for US local numbers only. A number from another country is attached
by hand: bought from a carrier that sells it, pointed at the LiveKit SIP address, added to the
LiveKit inbound trunk, and stored in `phone_numbers`. The database accepts any international
number and every screen shows it in its own country's grouping.

Saudi Arabia, as checked on 2026-12-08:

- Twilio sells this account no Saudi number of any type. The number search offers Local and
  Toll-free for the US and nothing for Saudi Arabia. Twilio's own guidelines list only toll-free
  800 numbers for Saudi Arabia, with a business registration and a signed letter of authorization.
- Telnyx lists Saudi numbers. Its requirements page asks for a Saudi address with proof for a
  local number, a company registration certificate and an ID for toll-free, and its terms set a
  12 month minimum for Saudi numbers. Not bought, not tested.
- No price is recorded here. None was seen on a checkout page.

What the receptionist does differently for an organization outside North America: it does not
name 911, it tells the caller to call the local emergency number. The voice is told the language
of each reply, English or Arabic, before it speaks. Neither has been heard on a real call yet.

## Owner steps

Each is a paste into a web form. Nothing goes through chat.

1. Vercel, project hajibai-dashboard, Settings, Environment Variables. Add the names listed in
   `apps/dashboard/.env.example` that are still empty: `SUPABASE_SERVICE_ROLE_KEY`, the three
   `STRIPE_*`, `TWILIO_API_KEY_SID`, `TWILIO_API_KEY_SECRET`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`,
   `LIVEKIT_API_SECRET`. Redeploy. `/admin` then shows each one as Set or Missing.
2. Stripe: start in test mode. Create a product with one monthly price and copy its price id.
   Add a webhook endpoint `https://<site>/api/stripe/webhook` for `checkout.session.completed` and the
   `customer.subscription.*` events, and copy its signing secret. Save the customer portal settings once.
3. Twilio: create an API key and use it instead of the main auth token. Rotate the auth token that
   was pasted into a chat on 2026-12-08.
4. GitHub: add the three repository secrets and run "Deploy voice agent" (see `services/agent/DEPLOY.md`).
5. Decide to make the site public (turn off Vercel login protection for the production address).
   Stripe cannot deliver webhooks while it is on.
6. Set `PROVISIONING_ENABLED=1` when you are ready for customers to buy numbers.
7. Supabase, SQL editor: run the admin panel migrations 0026 to 0036, in order, after 0013 and 0021
   to 0025. Numbers 0014 to 0020 are retired and never used. 0026 to 0036 add the staff roles,
   customer data tools, bookings and the service menu, website re-reads, per-person notification
   settings, last-seen status, the support view log and the cost page rates.
8. Vercel: set `CRON_SECRET` so the daily job (`/api/cron/daily`) and the briefing run.
9. Stripe: roll the test secret key that was pasted into a chat, then update `STRIPE_SECRET_KEY`.

## Known gaps

- No live call has been made. The agent, its models and Arabic quality are unverified.
- No end-to-end payment or number purchase has been run. The Stripe, Twilio and LiveKit calls are
  tested against stand-ins, not the real services.
- Sign-in emails go out through the owner's mailbox, but the domain has no mail records yet, so
  delivery to customers is not dependable. See "Sign-in email" above.
- Arabic has not been heard on a real call. Speech recognition, the model and the voices are all
  listed by their makers as supporting Arabic, and that is all that is known.
- Staff notifications for new messages are built but off until set up (see `docs/staff-notifications.md`).
  No real email or text has been sent yet.
- Staff invitations are built but not tried on the live project. Migration 0021 and the Supabase
  email and redirect settings in `docs/staff-invites.md` are owner steps.
- Live transfer to a person is built but off until set up (see `docs/live-transfer.md`). No real
  transfer has run yet.
- Outbound calls (team dialer and "Have Hajib call") are built but off until set up (see
  `docs/outbound-calls.md`). Migration 0025, the Twilio termination settings, the LiveKit outbound
  trunk and a test call to the owner's own phone are owner steps. No real outbound call has run yet.
- The Arabic dashboard is built (see `docs/arabic-dashboard.md`) but not yet reviewed by a native speaker.
- A canceled customer's number is kept and still costs the monthly fee until released by hand.
- Usage cap per customer is built (docs/usage-cap.md) but caps nothing until the owner sets the
  included minutes per plan in the admin panel, after migration 0022 is applied.
- Terms and privacy pages are drafts marked as such. Legal review, a human code review of auth,
  payment and telephony code, and written customer approval of content are still required gates.

## Test calls in the browser and call emails (Vercel, Production)

- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`: turn on "Talk to it now". 20 test calls per organization per day, 5 minutes each, not logged.
- `SMTP_PASSWORD`: turns on the email after each call, sent from ez@hajib.ai through smtp.hostinger.com:465. Optional overrides: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_FROM`.
- The voice agent asks `https://hajib.ai/api/calls/notify` to send the email. Set `HAJIB_SITE_URL` on the agent only if the site moves.
- New keys apply only after a new deploy.

## Outbound calling (set up 2026-12-09)

- Twilio trunk livekit-hajibai: Termination SIP URI hajibai.pstn.twilio.com, credential list livekit-outbound (user hajib-livekit; the password is only in the owner's password manager, Twilio and LiveKit).
- LiveKit outbound trunk twilio-outbound: ST_FmiHSwLPfKdg (numbers "*"). Override with LIVEKIT_SIP_OUTBOUND_TRUNK_ID.
- Test: GitHub Actions "Test call me", or Smart features, "Call my phone" in the dashboard.
- Geo permissions: low-risk countries only (US and Canada, UK, France, Germany, Israel, India, Japan, Australia, Brazil). No high-risk countries.
