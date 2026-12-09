# Runbook: when something breaks

What to check, in order, when calls, billing, email or the website fail. Each step says where to look
and what the safe action is. Nothing here buys, subscribes, changes billing or calls a customer
(project rules 6 and 7): those need the owner.

Start every incident the same way:

1. Open `https://hajib.ai/api/health`. `{"ok":true}` means the website reaches the database.
   `503` means it does not: go to "Website or database down".
2. Open `/admin/status` (Platform status in the admin panel). It shows which integrations have
   their settings in place.
3. Note the time. Vercel keeps runtime logs for one hour on the current plan, so read them first.
   Every server log line is JSON with an `event` and a `request_id`; follow one `request_id` across
   lines. Phone numbers, emails and keys are removed from logs before they are written.

## Calls are not answered

Symptoms: callers hear ringing, silence or a carrier message; no new rows on the Calls page.

1. Is the organization allowed to take calls? In `/admin/orgs/<id>`: account Active, billing
   in force or pilot or an active trial, receptionist Live. A suspended or unpaid organization is not
   answered on purpose.
2. Is the number attached? The organization page shows its number. In Twilio, the number must sit on
   the SIP trunk named in `TWILIO_TRUNK_SID`. In LiveKit, it must be on the inbound trunk in
   `LIVEKIT_INBOUND_TRUNK_ID`.
3. Is the voice agent running? LiveKit Cloud, Agents: the agent must be deployed and its worker
   connected. The session list shows each call it took.
4. Does the agent reach the database? Agent logs show a lookup failure if the dialed number has no
   organization or the database cannot be reached.
5. If every customer is affected and the cause is not found within 15 minutes, set
   `VOICE_SERVICE_LIVE` to `0` in Vercel so the dashboard stops telling customers calls are answered,
   then tell the owner. Turn it back to `1` only after a real test call is answered.

## Stripe problems

Symptoms: a customer paid but still sees "not open yet", or a canceled customer is still answered.

1. Stripe Dashboard, Developers, Webhooks: the endpoint `https://hajib.ai/api/stripe/webhook` must
   show recent deliveries with status 200. A 400 there usually means `STRIPE_WEBHOOK_SECRET` does not
   match the endpoint's signing secret.
2. Find the event in Stripe and press Resend. The website ignores an event it already handled, so a
   resend is always safe.
3. Vercel logs: look for `stripe webhook failed` with the `event_id`.
4. Never edit a subscription, refund or price from here. Write down the customer and event id and
   give them to the owner.

## Email problems

Symptoms: sign-in links or call emails do not arrive.

1. Sign-in links are sent by Supabase Auth (Supabase, Authentication, Emails and SMTP settings).
   Check the Auth logs there for the address. The free Supabase mailer has a low hourly limit.
2. A person locked out right now: an admin can make a one-time sign-in link at `/admin/users/<id>`.
   It is logged, never stored, and handed over by a person.
3. Call emails go through `SMTP_HOST` with `SMTP_USER`. Vercel logs show `call email failed` with the
   reason. A call is never lost when its email fails: it is still on the Calls page.

## Website or database down

1. Vercel, Deployments: is the latest production deployment Ready? If a new deployment broke the
   site, use Instant Rollback to the previous one. Rolling back changes no data.
2. Supabase status page and the project's dashboard: is the database up and under its limits?
3. `/api/health` returns `503` while the database is unreachable. Calls keep being answered only if
   the agent can still reach the database, so check "Calls are not answered" too.

## Deploys are blocked

On the current Vercel plan each team gets 100 deployments a day. When the limit is reached, pushes
still land on GitHub but do not deploy. Only pushes to the production branch build at all (see
`apps/dashboard/scripts/should-skip-build.sh`). Wait for the limit to reset, then redeploy the
latest commit from Vercel.

## After an incident

Add a short note to the CRM timeline of each affected organization (what happened, from when to
when, what was done). If customers need to be told, the owner decides and sends it: nothing here
messages customers.
