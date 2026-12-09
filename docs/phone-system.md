# Team phone system

Every team member gets a line: an extension, an optional direct number, and rings in the browser
and/or on their cell. Callers reach them through Hajib ("Sara, please", or an extension on the
keypad), by dialing their direct number, or by calling back after a call. Staff call out from the
dashboard (Team phone) and choose which number customers see.

## Pieces

| Piece | Where |
|---|---|
| Tables and rules | `supabase/migrations/0033_phone_system.sql` |
| Dialing rules, 911 readiness, carrier steps | `apps/dashboard/lib/core/phone-system.ts` |
| Placing calls (911, extensions, outside), answering rings | `apps/dashboard/lib/core/phone-flow.ts` |
| Server wiring, 911 address sync with Twilio | `apps/dashboard/lib/server/phone.ts` |
| Routes | `app/api/phone/{call,answer,decline,location,state,inbox}`, `app/api/cron/e911` |
| Dialer page, incoming calls, 911 alert | `components/team-phone.tsx`, `components/dialer.tsx`, `components/phone-bar.tsx` |
| Settings | `app/dashboard/settings/phone/page.tsx`, `app/actions/phone.ts` |
| Voice agent: ring a person, direct lines, call-back routing | `services/agent/hajib_agent/team.py`, `agent.py` |

## 911

What the rules ask, and how this meets it. Sources checked 2026-12-09: FCC MLTS FAQ
(fcc.gov/file/18441/download), FCC dispatchable location page (fcc.gov/911-dispatchable-location),
47 CFR 9.11, Twilio Emergency Calling for SIP Trunking.

- **Direct dialing (Kari's Law).** 911 works from every line with no prefix. It is checked before
  anything else: no role, line, hours, block, usage limit or "outbound off" for the business can
  stop it. Extensions can never start with 9 or be a service code (211 to 911), so nothing collides.
- **Notification (Kari's Law).** The moment 911 is dialed, a row goes into `emergency_calls` (every
  member sees a red alert in the dashboard) and owners, admins and up to 5 extra emails get an email
  with who called, the callback number and the location. It runs alongside the call, never before it.
- **Dispatchable location (RAY BAUM'S Act).** Each line has a street address with suite or floor.
  People confirm where they are on the Team phone page and are asked again when their connection
  changes or after 7 days. 911 goes out with the number whose carrier-registered address matches:
  the person's direct number (its address follows them) or the business number (business address).
- **Outside calls wait for 911.** A line cannot call outside numbers until the 911 notice is
  accepted, a location is confirmed, and that address is registered with the carrier for the number
  that carries its 911 calls. Someone away from the business address needs a direct number.
- **Customer notice (47 CFR 9.11).** A plain-language notice of what 911 can and cannot do here, in
  English and Arabic. Each person accepts it once per version; `e911_notices` is the record.
- **933.** Dialing 933 reaches the carrier's test line, which reads back the registered address.

## Automatic 911 setup

A business never registers 911 by hand. When an owner picks a number, the same screen asks for the
business street address (saved before anything is bought). After the number connects, HAJIB links
every number to an address (the business number to the business address, a direct number to its
owner's confirmed place) and registers each with Twilio under the business's own name. The same
runs when an admin adds a business address or gives someone a direct number, each time the phone
page opens, and once a day.

## Switches (all off until the owner turns them on)

| Setting | What it does |
|---|---|
| `ALLOW_REAL_OUTBOUND=true` + `LIVEKIT_SIP_OUTBOUND_TRUNK_ID` | Real calls out, including 911 and ringing cells. Without them the phone says plainly it cannot reach 911. |
| `E911_PROVISIONING=1` | Registers 911 addresses with Twilio. Costs money per number per month: check Twilio's price before turning it on. |
| Twilio console: Emergency Calling on the SIP trunk | Needed for 911 over the trunk. Owner does this. |

## Not done yet

- Push notifications when the dashboard is closed. Today a call rings an open tab (with sound and a
  system notification) and the cell phone, if set.
- Native iOS and Android apps. The dashboard installs to the home screen (manifest), which covers
  most of it.
- Call recording and voicemail per person.
