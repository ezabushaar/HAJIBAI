# Outbound calls

Written 2026-12-09. Branch `agent/outbound`. Built and tested in code only. No real outbound call has
been placed: nothing in this branch has dialed a phone.

## What it does

Two ways to call out, both from the customer's own business number:

1. **Team dialer.** A new "Dialer" page in the dashboard (Inbox group, English and Arabic). Anyone
   on the team (owner, admin, staff, member) types a number on the number pad or picks a contact and
   presses Call. The browser joins a private LiveKit room; the server rings the number into that
   room. The page shows dialing, ringing, connected and ended, a timer, mute, hang up and a keypad
   for menu tones (DTMF) once connected. The call is not recorded. It appears in Calls marked
   "Outbound", with who placed it, the number called and the length.
2. **Have Hajib call.** A button on each contact and on each open message with a callback number.
   The owner or a team member picks why: return a missed call, follow up on their message, confirm
   an appointment, or something else with a short note (300 characters at most). The receptionist
   calls, says first that it is an AI assistant calling for the business and why, keeps to that
   purpose, can answer from the organization's knowledge and take a message, and then ends the call.
   - If voicemail or an answering machine picks up, it leaves one short message with the business
     name and the business number to call back, and hangs up (outcome `voicemail`).
   - If the person asks not to be called again, their number goes on that organization's blocked
     list (the same list that drops their incoming calls), the receptionist confirms and hangs up
     (outcome `opted_out`). The number is taken from the outbound record, not from what was said.
   - It never transfers the call on an outbound call; the transfer tools are not offered.
   - The call then goes through the usual pipeline: transcript and summary (if switched on), tags,
     the owner's call email, the webhook, and minutes used.

Every attempt is kept in `outbound_calls` with its outcome: `connected`, `busy`, `no_answer`,
`rejected`, `failed`, `not_attempted`, `voicemail` or `opted_out` (and `queued` or `dialing` while
it runs), plus a short detail such as `486 Busy Here` or `outbound_off`. The Dialer page lists the
last 20.

## The caller ID

One LiveKit outbound trunk with `numbers: ["*"]` is shared by every organization. The caller ID is
set per call with `sip_number` on `CreateSIPParticipant` ("Calls from any phone number" in
https://docs.livekit.io/telephony/making-calls/outbound-trunk.md). It is always the organization's
own number:

- The server reads it from `phone_numbers` for the signed-in person's organization (the oldest one
  if there are several), in the database function `outbound_facts`. The browser sends only the
  number to call; any `from`-like field in the request is ignored.
- A database trigger refuses any `outbound_calls` row whose `from_e164` is not a number of that
  same organization, whoever writes it.
- The voice agent dials with the `from_e164` of the row it was sent, after checking the row belongs
  to the organization named in the dispatch.

Field names were checked against the installed SDKs: `fromNumber` in livekit-server-sdk 2.20.1
(sent as `sipNumber`) and `sip_number` in livekit-api 2.0.1.

## Rules and defaults

Checked on the server before anything is dialed (`apps/dashboard/lib/core/outbound.ts`), in this order:

| Rule | Team call | AI call | Refusal |
| --- | --- | --- | --- |
| Feature switch `outbound` off (admin panel) | refused | refused | `feature_off` |
| Feature switch `outbound_ai` off | allowed | refused | `feature_off` |
| Number to call is a valid E.164 number | required | required | `invalid_number` |
| The organization has a phone number | required | required | `no_number` |
| Number is on the blocked (do-not-call) list | refused | refused | `blocked` |
| Included minutes used up and set to "limited" | refused | refused | `usage_limit` |
| Inside the owner's calling hours (Smart features), organization's time zone. Team default: any time. AI default 09:00 to 20:00, always inside 08:00 to 21:00 | required | required | `outside_hours` |
| Time zone unknown | allowed | refused | `no_timezone` |
| Calls per organization per day | no cap for now (limits will be set per plan) | no cap for now | `daily_limit` |
| AI call already running to this number | | refused | `already_calling` |
| AI attempts per number per day | | 2 | `number_limit` |
| Number called this business before, or marked "OK for AI calls" | not needed | required | `no_consent` |

- "Per day" is the last 24 hours. Attempts recorded as `not_attempted` do not count.
- The time zone is the one on the receptionist settings (`receptionist_configs.timezone`). The
  calling window uses the organization's time zone, not the callee's; for a business calling its
  own area they are the same.
- The voice agent checks again before it dials: the row must be this organization's, a queued AI
  call, at most 10 minutes old, the number not blocked, a published receptionist, and minutes left.
- AI calls ring for 30 seconds (`OUTBOUND_RING_SECONDS`, 15 to 45) and last at most 10 minutes, or
  the organization's own shorter limit. Team calls ring for 30 seconds and are cut off by LiveKit
  after 60 minutes.
- "OK for AI calls" is set or removed by an owner or admin on the Contacts page. It is stored on the
  contact (`callers.ai_call_ok`) with who set it and when (`ai_call_ok_by`, `ai_call_ok_at`), and an
  audit event. A number that never called gets a contact with no calls so the mark has a home.
- Outbound minutes count toward the organization's included minutes like any call, and a call
  counts toward a free trial's call allowance. Team calls count too, because they use the same
  phone line minutes.

## Consent

In the United States, calls made with an artificial or prerecorded voice, which the FCC has said
includes AI-generated voices, need the called person's prior express consent (TCPA). That is why
the receptionist only calls people who called the business before, or whom the owner marked "OK
for AI calls" after they agreed, why it says first that it is an AI assistant, why it keeps to one
stated purpose and never sells, and why "do not call me" is honored at once and kept. Each business
owner is responsible for the law where they and the person called are, for example in Saudi Arabia.
This is not legal advice.

## Costs

Every outbound minute, team or AI, is billed per minute to the platform's Twilio account (and the
LiveKit SIP minutes to the LiveKit account). Calls abroad cost more. Turning this on is the owner's
decision.

## Switching it on (owner steps)

Nothing dials until both switches are set. Until then every attempt is recorded as `not_attempted`
with the reason `outbound_off`, and the Dialer page says outbound calling is switched off.

1. **Database.** Apply `supabase/migrations/0025_outbound_calls.sql`.
2. **Twilio**, Elastic SIP Trunking, trunk `livekit-hajibai`:
   - Termination: choose a Termination SIP URI, for example `hajibai.pstn.twilio.com`.
   - Termination, Authentication: create a credential list with a user name and a long password,
     and attach it. Keep the password in a password manager, never in chat or in the repo.
   - Voice, Settings, Geo permissions: allow only the countries you will call (for example the
     United States, and Saudi Arabia only if needed).
3. **LiveKit**: create one outbound trunk with address `<termination>.pstn.twilio.com`, numbers
   `["*"]`, and the same user name and password, for example with `lk sip outbound create` and
   `--auth-user` and `--auth-pass`. Copy its id (`ST_...`).
4. **Voice agent** secrets (`SECRET_LIST`, see `services/agent/DEPLOY.md`): add
   `LIVEKIT_SIP_OUTBOUND_TRUNK_ID=ST_...`. Leave `ALLOW_REAL_OUTBOUND` unset for now. Optional:
   `OUTBOUND_RING_SECONDS`.
5. **Vercel** (dashboard, Production): add `LIVEKIT_SIP_OUTBOUND_TRUNK_ID=ST_...`. Leave
   `ALLOW_REAL_OUTBOUND` as it is. Redeploy. Admin, Platform status shows "Outbound calls".
6. **First real call, to your own phone only.** Set `ALLOW_REAL_OUTBOUND=true` on Vercel, redeploy,
   and from the Dialer call your own mobile. Check: it rings, the caller ID shown is the business
   number, both sides hear each other, hang up ends it on both sides, and Calls shows it as
   Outbound. Then set `ALLOW_REAL_OUTBOUND=true` on the voice agent, mark your own number "OK for AI
   calls" and use "Have Hajib call" on it. Let one go to voicemail and say "do not call me" on
   another. If anything is wrong, set `ALLOW_REAL_OUTBOUND` back to `false`.

Note: on Vercel `ALLOW_REAL_OUTBOUND=true` also lets staff notifications and invitation emails
leave (see `docs/staff-notifications.md`). On the voice agent it also turns on live transfer
(see `docs/live-transfer.md`).

| Setting | Where | Value |
| --- | --- | --- |
| `LIVEKIT_SIP_OUTBOUND_TRUNK_ID` | Vercel and voice agent | `ST_...`, the shared outbound trunk |
| `ALLOW_REAL_OUTBOUND` | Vercel (team calls), voice agent (AI calls) | `true` only after the test call above |
| `OUTBOUND_RING_SECONDS` | voice agent, optional | 30 by default, kept between 15 and 45 |

Admin panel: on an organization's page, the feature switches "Outbound calls" (`outbound`) and
"Have Hajib call" (`outbound_ai`) are on by default and can be turned off per organization.

## Where things are

| File | What |
| --- | --- |
| `supabase/migrations/0025_outbound_calls.sql` | `outbound_calls`, `calls.direction` and `placed_by`, the consent mark on `callers`, `set_ai_call_consent`, `outbound_facts`, `outbound_opt_out`, the feature switches |
| `apps/dashboard/lib/core/outbound.ts` | The rules, limits, number check, calling hours, outcomes |
| `apps/dashboard/lib/core/outbound-flow.ts` | Start a team call, start an AI call, hang up (database and LiveKit passed in) |
| `apps/dashboard/lib/server/outbound.ts` | The real database and LiveKit behind the flow |
| `apps/dashboard/app/api/outbound/{call,ai-call,hangup}/route.ts` | The three routes |
| `apps/dashboard/app/dashboard/dialer/page.tsx`, `components/dialer.tsx`, `components/ai-call.tsx` | Dialer page, number pad, "Have Hajib call" |
| `services/agent/hajib_agent/outbound.py` | Agent side: checks, dialing, outcomes, what is said |
| `services/agent/hajib_agent/agent.py` (`run_outbound`, `OutboundCaller`) | The outbound call session |
| `test/outbound.test.ts`, `test/outbound-db.test.ts`, `services/agent/tests/test_outbound.py` | Tests |

## Not verified

- No outbound call has been placed. Nothing has run against LiveKit Cloud or Twilio.
- Whether Twilio accepts the business number as caller ID: Twilio normally only lets a trunk call out
  with a number on the same Twilio account or a verified caller ID. Numbers bought through
  self-serve are on the platform's account; a number attached by hand from another carrier (a
  Saudi number from Telnyx, for one) may be refused or replaced. Not tested.
- Whether a Saudi number can be reached from the Twilio trunk, and at what price.
- The browser follows the call through the `sip.callStatus` participant attribute (`dialing`,
  `ringing`, `active`, `hangup`), read from the LiveKit docs, not seen on a call. Whether Twilio
  sends early ringing so the status shows "ringing" is not known.
- The team call outcome (connected or no answer) and talking time are reported by the browser and
  kept within what is possible (never longer than since the call was placed). Busy and declined are
  shown as no answer on team calls, because the browser cannot see the SIP reason.
- If the browser closes without the page's hang-up message getting through, the phone call keeps
  going until the other side hangs up or 60 minutes pass, and its record stays without a length.
- Voicemail detection is done by the model listening for a greeting or beep, not by answering
  machine detection. A voicemail answers like a person, so the opening line may be said to the
  machine before the model notices.
- The Arabic opening, voicemail and do-not-call lines and the dashboard Arabic were written here and
  not reviewed by a native speaker.
- Migration 0025 has only run in the test database (PGlite), not on the live project.
- The dashboard pages were type-checked and the logic tested, but the Dialer page was not opened in
  a browser in this change.
