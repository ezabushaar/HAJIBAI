# Live transfer to a person

Written 2026-12-09. Built and tested in code only. No real transfer has been placed.

## What it does

When a caller asks for a person, the receptionist can ring a staff member the owner approved and,
if they answer, put the caller through to them. If nobody answers, the line is busy or the dial
fails, the receptionist tells the caller plainly and takes a message, as it does today.

Step by step on a call:

1. The model calls `resolve_transfer`. It gets back the ids and names of the approved, switched-on
   contacts whose schedule is open right now. Never a phone number. An intent with no rules of its
   own uses the owner's list, which is saved under the intent `general`.
2. The model calls `transfer_to_contact` with one of those ids. Anything else, such as a number the
   caller said or a contact of another organization, is refused with `not_allowed` and nothing is
   dialed. The number dialed is always the one stored for that contact.
3. If the switch is off, nothing is dialed. The tool answers `transfer_unavailable` with
   `next: take_message`, and the attempt is recorded as `not_attempted`.
4. If the switch is on, the caller hears "Please hold while I try to connect you" (and one "Still
   ringing" line), and the staff phone rings for up to 25 seconds.
5. Answered: the staff member joins the caller's room, the receptionist says "You are now
   connected" and leaves the call without ending it. The caller and the staff member keep talking.
6. Busy, no answer, declined or failed: the tool returns the outcome with `next: take_message` and
   the receptionist offers to take a message. At most two dial attempts per call.
7. Every attempt is written to `transfer_attempts` with the real outcome (`connected`, `busy`,
   `no_answer`, `rejected`, `failed` or `not_attempted`), the call it belongs to and a short detail
   such as `486 Busy Here`. No phone number is ever stored in the detail or shown to the model.

A test call from the dashboard ("Talk to it now") never rings a staff phone, even with the switch on:
the receptionist answers as if the switch were off and offers to take a message.

`SAFETY_RULES` in `services/agent/hajib_agent/prompt.py` is unchanged word for word.

## Why this way of transferring

LiveKit offers two ways to move a phone caller to another number:

- Cold transfer with SIP REFER (`TransferSIPParticipant`). One call, and LiveKit hands the caller
  to the carrier. It needs call transfer and PSTN transfer turned on for the Twilio trunk, and how
  well a failure is reported depends on the carrier sending transfer status updates. Docs:
  https://docs.livekit.io/telephony/features/transfers/cold.md
- Dialing the staff member into the caller's own room (`CreateSIPParticipant` with
  `wait_until_answered`). This is what we use. Reasons:
  - The caller stays with the receptionist while the phone rings, so on no answer the receptionist
    is still there to take a message.
  - The outcome comes straight back from the dial as a SIP status (486 busy, 603 declined, 408 or
    480 no answer, 5xx trunk failure), so the outcome we record is the real one. Docs (table under
    "Handling call outcomes"): https://docs.livekit.io/telephony/making-calls/outbound-calls.md
  - It works through any outbound trunk, without changing the carrier's transfer settings.
  - Field names checked against livekit-api 2.0.1 installed with livekit-agents 1.9.1
    (`sip_trunk_id`, `sip_call_to`, `room_name`, `participant_identity`, `wait_until_answered`,
    `hide_phone_number`, `ringing_timeout`), and the API reference:
    https://docs.livekit.io/reference/telephony/sip-api.md

LiveKit also has a prebuilt warm transfer task (`WarmTransferTask`, beta) that briefs the staff
member in a separate room first: https://docs.livekit.io/telephony/features/transfers/warm.md.
It is not used yet because it is beta and runs a second conversation with its own models. It is the
natural next step if staff want a summary before they are connected.

## How to turn it on

Voice agent (LiveKit Cloud, through the `SECRET_LIST` secret, see `services/agent/DEPLOY.md`):

| Setting | Value | Notes |
| --- | --- | --- |
| `ALLOW_REAL_OUTBOUND` | `true` | Default is off. Anything other than `true` or `1` keeps transfer off. |
| `LIVEKIT_SIP_OUTBOUND_TRUNK_ID` | `ST_...` | A LiveKit SIP outbound trunk that can call the staff numbers. Without it transfer stays off. |
| `TRANSFER_RING_SECONDS` | `25` | Optional. Kept between 10 and 60. |

Dashboard (Vercel): `TRANSFER_LIVE=1`, set only after a real test transfer reached a person. Until
then the staff page says transfer is switched off, which is true whatever the agent is set to.

Database: apply `supabase/migrations/0019_live_transfer.sql`. It adds `transfer_attempts.detail`,
requires a phone number on a contact that may receive transfers, adds `set_contact_transfer` (the
dashboard's one-step save of the approval and the routing rule) and removes a deleted contact
from every routing rule. The agent still records outcomes on a database without it, just without
the detail.

Outbound trunk (owner, not done): create a LiveKit outbound trunk pointing at the Twilio Elastic
SIP trunk (termination URI and credentials), per
https://docs.livekit.io/telephony/making-calls/outbound-trunk.md. Outbound calls cost money per
minute on Twilio, so this is the owner's decision.

## Dashboard

Settings, Staff: the owner adds people with a phone number, ticks "May receive transferred calls",
picks when ("Any time" or one of the opening-hours schedules), and can turn a person off for now
without losing their settings. The last ten transfer attempts are listed with their outcome.
Members see the list but cannot change it; the database enforces this too.

## Not verified

- No real transfer has been placed. Nothing here has run against LiveKit Cloud or Twilio.
- No outbound trunk exists yet. Whether Twilio returns 486 or 480 for a phone that rings out is
  not known; a 486 at the end of the ring time is counted as no answer.
- Voicemail answers a call like a person does, so a staff voicemail counts as `connected` and the
  caller is put through to it. Answering machine detection is not used.
- That the caller and staff stay connected after the receptionist leaves the room was read from
  the docs and the SDK (the room is not deleted on close by default), not seen on a call.
- The hold lines use `RunContext.with_filler`, which was read in the SDK source, not heard.
- Caller ID shown to the staff phone depends on the outbound trunk's number.
- Migration 0019 has run only in the test database (PGlite), not on the live project.
