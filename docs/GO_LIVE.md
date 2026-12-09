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
  then an approved receptionist shows as "Approved, not answering yet".
- Billing pages say "not open yet" until the three Stripe settings and the server database key exist.
- The website is behind Vercel login protection until the owner turns that off.

## Sign-in email (launch blocker)

Sign-in links are sent by Supabase's built-in mailer until a real sender is connected. That mailer
sends 2 emails an hour for the whole project and only to addresses on the project's own team, so
no customer can sign up through it. Connect a sender under Supabase, Authentication, SMTP settings
before inviting anyone.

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

## Known gaps

- No live call has been made. The agent, its models and Arabic quality are unverified.
- No end-to-end payment or number purchase has been run. The Stripe, Twilio and LiveKit calls are
  tested against stand-ins, not the real services.
- Sign-in emails use Supabase's built-in sender, which allows only a few emails per hour. A real
  sender (custom SMTP) is needed before public signups.
- Staff are not notified of new messages. They see them in the dashboard.
- No live transfer to a person, no staff invitations (one login per organization), no Arabic dashboard.
- A canceled customer's number is kept and still costs the monthly fee until released by hand.
- No usage cap per customer. A flat monthly price with unlimited minutes is an open business risk.
- Terms and privacy pages are drafts marked as such. Legal review, a human code review of auth,
  payment and telephony code, and written customer approval of content are still required gates.
