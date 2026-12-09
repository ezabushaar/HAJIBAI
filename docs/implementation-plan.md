# HAJIB.AI implementation plan

Source: HAJIB.AI Master build brief for Claude Code, reference date 2026-12-08. The brief is the product specification. Where this repo disagrees with it, the brief wins unless a decision below says otherwise.

## Where the repo stands

| Item | State |
| --- | --- |
| Week 1 scaffold (`src/`, `test/`) | Fastify + in-process Postgres (PGlite). Login, tenants, customers, 12 isolation tests passing locally. |
| Vercel project `hajibai` | Linked to this repo. Live at https://hajibai.vercel.app/health after fixing a startup crash (top-level await and process.exit in the entry file). Data is in memory and resets on each cold start, so it is a health check only, not a working product. Production branch is `week1-tenant-api` until `main` exists. |
| Domain | `hajib.ai` showed as available on 2026-12-08. Not bought. Trademark: NO DATA. |
| `CLAUDE.md` | A write to the repo root was refused by this session's permissions. Rules live in `docs/PROJECT_RULES.md`; copy them into `CLAUDE.md` by hand if wanted. |

## Decisions

1. **Stack follows the brief:** Python LiveKit Agents worker (`services/agent`), Next.js control plane (`apps/web`), Supabase Postgres with row-level security, Stripe later.
2. **The Week 1 Fastify service is superseded, not deleted yet.** Reason to keep it for now: its two-tenant isolation tests are the pattern the Supabase work must match. Remove it once equivalent RLS tests pass. Do not spend more time on its Vercel deploy.
3. **Voice stack changes from the earlier study.** The study in the doc planned Retell or ElevenLabs first and LiveKit second. The brief makes LiveKit the Phase 1 voice layer. The cost tab needs updating to match (see Open items).
4. **First tenant is IMCA, Masjid Al-Fajr, a receptionist pilot.** This is the Arabic and bilingual receptionist wedge, not wholesaler order-taking. Nothing in the shared engine may be hardcoded to mosques.
5. **Business rules stay vendor-free.** Tenant config, hours, knowledge lookup, routing and transfer decisions are plain Python with no LiveKit imports. The LiveKit entrypoint is a thin adapter.
6. **Fixtures are labeled.** Any seeded IMCA data is a draft marked `approved=false` and cannot be used by the agent until approved.

## Assumptions

- Python 3.12+ and `uv` are acceptable for the agent service.
- Models run through LiveKit Inference first. No model is approved until tested for Arabic and English (brief section 4).
- Recording is off by default everywhere.
- IMCA's production number (317-855-9934) is never touched.
- Seeded hours (office Mon to Fri 9 to 5, masjid daily 6 to 8, time zone America/Indiana/Indianapolis) are the owner's reported values and stay drafts until confirmed.

## Day 1 scope (this session)

Built and tested locally, no network calls to vendors:

1. Tenant-scoped config resolution from a trusted route (number to tenant mapping), with a neutral fallback for unknown or disabled routes.
2. Business-hours and schedule-exception evaluation, time-zone aware.
3. Knowledge lookup that returns only approved, in-date items for one tenant, with source and effective date.
4. Voice-agent tools as plain functions: `get_organization_info`, `get_schedule`, `search_knowledge`, `resolve_transfer`, `create_message`. Transfer resolves only to approved contacts, never to a caller-supplied number.
5. LiveKit entrypoint written against the installed SDK, not runnable without credentials.
6. Tests including a second tenant and an attempted cross-tenant read.

## Blockers (human action needed)

| # | Blocker | Needed from |
| --- | --- | --- |
| B1 | LiveKit Cloud project, URL and API keys (`lk cloud auth` needs a browser login) | Owner |
| B2 | Supabase project and keys | Owner |
| B3 | SIP carrier account and a test number (Twilio is the brief's candidate). Buying a number needs explicit approval. | Owner |
| B4 | Approved IMCA schedules, FAQs and the on-call roster with primary and backup contacts | IMCA, via owner |
| B5 | Qualified review of recording, consent, AI disclosure and telecom rules | Owner, a lawyer |
| B6 | Human technical review of auth, telephony and payment code before paying customers | Owner |
| B7 | Urgent Janazah handling cannot go live until the roster and failure path are tested | IMCA |

Without B1 there is no working voice agent, so Day 1's "one real test call" is blocked. Nothing here claims otherwise.

## Open items

- Update the cost tab of the feasibility doc for LiveKit-first (brief section 11 has the published plan snapshot and a $0.06 to $0.12 per minute planning range, both ESTIMATE).
- Decide whether the Week 1 service is deleted or kept as a reference once Supabase RLS tests exist.
- Choose the SIP carrier after verifying outbound transfer support.

## Next after Day 1

Day 2 from the brief: Supabase schema and RLS, draft and publish settings, contact roster and FAQ screens, call event persistence, transfer outcomes, second-tenant isolation tests, notification outbox.

## Phase 2 status (2026-12-08)

Done and tested locally:
- `supabase/migrations/0001_init.sql`: organizations, memberships, phone numbers, receptionist settings, hours, exceptions, knowledge, contacts, routing rules, calls, messages and transfer attempts. Every business table carries `organization_id` and has row level security.
- Owners and admins write settings. Plain members read, and may change only a message's status. Browsers cannot create calls, messages, memberships or phone numbers. The agent uses the service role and must pass `organization_id` itself.
- `test/rls.test.ts`: 27 two-tenant tests run on in-process Postgres (PGlite) with a stand-in for `auth.uid()`. Breaking a read policy on purpose made 9 of them fail, so they do catch leaks.

Not done:
- The migration is NOT applied to the Supabase project yet. Applying it changes a real database, so it needs the owner's OK.
- The same tests have not run against real Supabase. Real `auth.uid()`, role grants and the service role behave slightly differently from the stand-in (OPEN QUESTION until run there).
- No dashboard, draft and publish screens, or call persistence yet. IMCA data is not loaded; IMCA fills it in once the system is live.

## Phase 2 update (later 2026-12-08)

- `supabase/migrations/0002_align_agent_fields.sql`: adds the agent's fields (config version, knowledge category, source and validity, contact approval, rule intent and contact list), rebuilds routing rules with a check that a rule can only point at its own organization's contacts, and allows all transfer outcomes the dialer can report. NOT applied to the live Supabase project yet; needs the owner's OK.
- `services/agent/hajib_agent/supabase_repo.py`: production adapter over PostgREST with the service key. Every query filters by organization_id and tests assert it. Tested on a fake transport only; not run against the live project.
- The agent loads this adapter unless HAJIB_DEMO_MODE=1. Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.

## Dashboard (apps/dashboard)

Next.js app (App Router, Tailwind) for organization staff: email-link sign-in, overview, messages (mark seen or done), calls, and settings (greeting as draft, approve and go live, add and approve answers, read-only hours and contacts). It uses the anon key and the user's session, so row level security decides what each user sees. It never holds the service key. Builds cleanly; NOT deployed and NOT run against the live project.

Known gaps: no session-refresh proxy yet (sessions end after about an hour), accounts and organizations are created by HAJIB staff (no self-signup), hours and contacts are read-only in the UI, no Arabic or right-to-left layout yet, no visual review done. Needs a second Vercel project with root directory apps/dashboard and NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and NEXT_PUBLIC_SITE_URL set.

## Deployed state (2026-12-08, evening)

- Supabase: migrations 0001 and 0002 applied to project hajibai and verified (RLS on all tables, routing rules rebuilt). No data yet.
- Vercel project hajibai-dashboard (root apps/dashboard) deploys from branch week1-tenant-api, state READY. It has Vercel login protection on, so only team members can open it. Uses the Supabase URL and the publishable key. The service key is NOT in this project.
- Sign-in will not work yet: Supabase Auth needs the site URL and redirect URL (https://hajibai-dashboard.vercel.app/auth/callback) added, and a user plus organization membership must be created by staff.
- Voice agent still not run: needs the LiveKit key secret and the agent environment (STT, LLM and TTS model names, Supabase URL and service key).

## Self-serve SaaS layer (2026-12-08, night)

Built and tested locally. See `docs/GO_LIVE.md` for the switches and the owner steps.

- `supabase/migrations/0003_saas.sql`: `create_organization()` for self-serve signup (one organization per account), billing state, number orders with a one-live-order rule, audit trail, Stripe event log, per-user rate limits. Browsers still cannot write organizations, memberships, phone numbers or billing.
- `apps/dashboard/lib/core`: pure, tested logic for number provisioning (buy on Twilio, wire to LiveKit, attach, resume after a failure), Twilio requests, Stripe subscription sync, greeting rules.
- `apps/dashboard`: public landing page in English and Arabic, signup, onboarding, dashboard under `/dashboard` with hours editing, phone number and billing pages, `/admin` status for the platform owner, Stripe webhook, session-refresh proxy, security headers. The service key is now used by the website, server side only, for the webhook, provisioning and `/admin`.
- Voice agent: refuses organizations that are not in good billing standing, records call start and end, non-root Dockerfile with test model defaults, deploy by GitHub workflow.
- Tests: 113 TypeScript tests (root `npm test`) and 46 Python tests. Signed-in pages were rendered against a local stand-in for Supabase and reviewed by screenshot.

Not verified: anything against the real Stripe, Twilio number API or LiveKit SIP API, and no live call.

### Found while applying it to the live project

Migrations 0003 and 0004 are applied to the Supabase project and checked there. Applying them showed that this project gives the server role (`service_role`) no read or write access to new tables, and gives every API role TRUNCATE, REFERENCES and TRIGGER on them. The voice agent and the website's server code would have been refused on every table. `0004_server_role_grants.sql` grants the server role read access plus the few writes it needs (no deletes), removes the dangerous privileges from every API role, and makes later tables start closed. Checked on the live database: no API role can truncate any table, and anonymous visitors can read none.

### Brand (2026-12-08, 20:30)

The owner supplied the HAJIB.AI brand book (version 1.0). The website and dashboard now follow it: Carbon and Signal Teal tokens, Geist and Geist Mono, Alexandria and IBM Plex Sans Arabic, primary actions in Carbon, teal kept for the dot, the live state, focus and the single "go live" button. The wordmark and compact mark in `apps/dashboard/components/brand-mark.tsx` use the book's own outlined geometry, taken from the supplied file (cap height 700, stem 180, dot equal to the stem). The homepage follows the book's homepage direction, with one difference on purpose: the book's sample copy mentions booking and transfers, which are not built, so the site only claims answering from approved information and taking messages.

### Claims check against the code (2026-12-08, 21:00)

Every promise on the website was checked against what the voice agent can actually do. Three gaps were found and closed:

1. Opening hours. The site and dashboard said the receptionist answers "are you open" questions, but the agent had no tool that read the hours. Added `get_opening_hours` (open now, today, the regular week, dated changes in the next two weeks), read only from what the organization entered, in its own time zone. With no hours listed it says it is not sure.
2. Closures and holidays. The site promised them, the database and agent supported them, the dashboard had no way to enter one. Added "Closures and special days" to the receptionist page. An entry with no schedule name covers every schedule.
3. Time zone. It could only be set during sign-up. It can now be changed on the receptionist page. Browsers and servers spell some zones differently ("Asia/Kolkata" and "Asia/Calcutta"), which made sign-up fall back to New York for those visitors. Both spellings are accepted now.

Also added the `VOICE_SERVICE_LIVE` switch. An approved receptionist is only called "Live" in the dashboard once the owner has confirmed a real answered test call. Before that it reads "Approved, not answering yet".

Still unverified: none of this has run on a real call.

### Voice agent deployed, first real call (2026-12-08, 20:55)

- The owner added the three repository secrets. "Deploy voice agent" run 4 created the agent on LiveKit Cloud and it reached Running: `hajib-receptionist`, agent id `CA_KpyeCnCx3YHz`, project `hajibai-m5dp93jv`, region us-east. VERIFIED on the LiveKit Agents page.
- The owner approved the Brothers Wholesale receptionist from the dashboard (the one-tap "Approve and go live" worked on the live site).
- First real call: 20:50:41, to the test line. LiveKit shows the phone caller and the agent in the same room. The agent matched the dialed number to the organization and wrote the call record: 115 seconds, outcome completed. The caller hung up after 96 seconds. VERIFIED in LiveKit session events and in the `calls` table.
- NOT VERIFIED: what the caller heard. Recording is off by design, so there is no transcript. No message was saved during the call. `VOICE_SERVICE_LIVE` stays off until the owner confirms the receptionist spoke and understood.
- Both LiveKit API keys created tonight were shown in chat screenshots. They must be deleted and replaced with one new key, pasted straight into the repository secrets.

### Knowledge, learning from calls, website reading, voice (2026-12-08, 21:40)

Asked for by the owner after the first call. Built without any new paid service.

- **Website reading.** The owner gives an address. The server reads the home page and up to seven more pages it judges useful (hours, contact, services, prices, questions), extracts the readable text and the business details sites publish for search engines, and stores it in small pieces. Every piece starts unapproved. Reading the same site again keeps the approval of text that did not change.
- **Safety of the reader.** Names only, standard ports only, no sign-in details in the address. Every address a name resolves to must be public or nothing is fetched, and the connection is pinned to the address that was checked. Redirects are followed by hand with the same checks, never off the site once inside it. robots.txt is obeyed, and a site whose rules cannot be fetched is treated as closed. Size cap 1.5 MB per page, 8 seconds per page, 24 seconds in total, 12 reads an hour per user.
- **Notes and answers.** Pasted text is split into pieces the same way. Question and answer pairs outrank website and note text when the receptionist searches.
- **Learning from calls.** When a search finds nothing, or the model reports that the results did not answer the caller, the question is stored as one short sentence with a counter. No caller name or number is stored with it. The owner answers it once on the Knowledge page and it becomes an approved answer.
- **Search.** Word matching with ranking, in English and Arabic, run inside the call on the organization's own approved pieces. No outside service and no embeddings. Limits: it matches words, not meaning, so a question phrased with none of the words in the knowledge finds nothing and lands in the unanswered list.
- **Voice.** Six voices from LiveKit's published list of voices served through LiveKit Inference. The database stores a short name, the agent holds the real ids. A picked voice is requested with the default as stand-by.
- **Ceilings.** 10 sources and 500 pieces per organization, 120 pieces per source, 200 open unanswered questions.

Not verified: the reader has not been run against a real website from production (the build machine cannot reach the open web). Its request code was tested against a real local server, and its decisions against a simulated web. Voices other than the default have not been heard on a call. Arabic search quality is untested with real Arabic content.

### Domain and sign-in email (2026-12-08, 21:30)

- The owner bought hajib.ai at Hostinger. hajib.ai and www.hajib.ai are attached to the website project on Vercel (www redirects to the bare name). DNS is still at Hostinger and has to be pointed by the owner: `A @ 216.198.79.1` and `CNAME www 514399b4b582ef0a.vercel-dns-017.com` (values from Vercel's own recommendation for this project).
- The site answers on more than one address, so sign-in links and payment returns now go back to whichever of our own addresses the visitor is using (`SITE_HOSTS`). An address that is not ours is never echoed.
- Supabase allows `https://hajib.ai/auth/callback` as a sign-in return address. The Site URL setting moves to hajib.ai once the domain resolves.
- Launch blocker found by the owner trying to sign up: Supabase's built-in mailer sends 2 emails an hour for the whole project and only to the project's own team. No customer can sign up until custom SMTP is on. The owner is connecting his Hostinger mailbox (smtp.hostinger.com, port 465).
- Vercel's login wall does not cover custom domains, so the site is public at hajib.ai as soon as the DNS records exist. The owner was told before pointing it.

- 21:35: the owner added the DNS records and turned on custom SMTP. VERIFIED: Vercel reports both names correctly configured, and https://hajib.ai serves the home page to an outside reader with no login wall. Supabase Site URL and the site's own address setting now say https://hajib.ai. Custom SMTP is on with sender ez@hajib.ai. Not yet verified: that a sign-in email actually arrives.

- 21:40: sign-in tested from https://hajib.ai/login with the owner's own account. VERIFIED in the Supabase auth log: POST /otp answered 200 after 1.6 seconds, action user_recovery_requested, return address https://hajib.ai/auth/callback. The email limit shows 30 an hour (was 2). NOT verified: that the email reached the inbox. The mail connector needed a new sign-in, so the inbox could not be read.
- 21:45: public DNS for hajib.ai has no mail records at all: no MX, no SPF, no DKIM, no DMARC (Google Public DNS, with a control lookup that did return records). The website records are correct. So ez@hajib.ai cannot receive, and mail sent from it is unauthenticated. Hostinger adds the records with one button when it runs the name servers, which it does here. Owner step.

## Saudi number and Arabic readiness (2026-12-08, late)

The owner asked for a Saudi number to test with. Nothing was bought.

- VERIFIED in the owner's Twilio console: the number search offers no number type for Saudi Arabia, with or without the Voice filter. The same screen offers Local and Toll-free for the United States, so the empty list is the answer and not a broken page.
- Twilio's guidelines page lists only toll-free 800 numbers for Saudi Arabia and asks for a business registration and a signed letter of authorization. Telnyx lists Saudi numbers: a local one needs a Saudi address with proof, toll-free needs a company registration certificate and an ID, and its terms set a 12 month minimum. No price was seen at a checkout. OPEN QUESTION: which legal entity would hold the number, and whether a toll-free 800 can be reached from outside Saudi Arabia.
- Speech recognition is `deepgram/nova-3:multi`. Deepgram's language page lists Arabic in the multilingual set and Saudi Arabic as its own code. Left unchanged until an Arabic call is heard.
- The voice was never told a language. LiveKit's pages say the model default applies when it is not set. Both voice models on offer are listed for English and Arabic. The receptionist now tells the voice the language of each thing it is about to say, by the alphabet of the words: `hajib_agent/lang.py`, used from `Receptionist.tts_node`, which is the one place the greeting and every reply pass through. The words are passed on untouched, the voice is only ever told a language its model is listed for, and a refusal never costs the caller the reply. Tested against the SDK's real default speaking step with a stand-in voice. NOT verified on a call.
- The emergency rule named 911 for every organization. It now names 911 only for time zones in North America and says "the local emergency number" everywhere else. No other country's number is named, because a wrong emergency number is worse than none.
- Numbers are shown in their own country's grouping (`formatPhone`). The database already accepted any international number.
- One login still means one organization, so a second test organization needs a second email address.
- 21:55: both deploys for 50abd7b finished: the site is READY and "Deploy voice agent" run 6 succeeded. LiveKit shows the new version in production and the agent Running.
- 21:55: LiveKit's own session list shows the owner's calls. 20:11: caller only, no agent (the "no answer" call, before the agent was deployed). 20:50 and 21:07: caller and agent together for about two minutes each. So calls are being picked up. `VOICE_SERVICE_LIVE=1` is now set on the site, so the dashboard stops saying the phone service is off. NOT verified: what was said. Recording and transcripts are off by design, so only the caller knows how it sounded. No call has been made yet on the knowledge version (deployed about 21:23) or on this one.
- The old address https://hajibai.vercel.app now forwards to https://hajib.ai.
- 21:58: the owner dropped the Saudi number. No route is being pursued and nothing was bought. The changes made alongside it stay, because none of them is about Saudi Arabia: the voice following the language helps every Arabic caller, the emergency rule and the number display apply to any organization outside North America.


## Super admin panel (2026-12-09, branch agent/admin-panel)

- `/admin` is now a panel for platform admins (`PLATFORM_ADMIN_EMAILS`), with Overview, Organizations and Platform status. Anyone else still gets "not found", and every page and action checks again on its own.
- Overview: organizations on trial, paying, pilot and ended, plus suspended; signups, calls, minutes, answered and hang-ups per day as SVG bar charts (7, 30 or 90 days, UTC); MRR read from Stripe; trial-to-paid conversion. Every number is counted from the database or Stripe. When a source is missing or fails, the page says "Not available" and why.
  - Paying: a Stripe subscription that is active, trialing or past due. Ended: a trial out of days or calls, or a subscription that ended.
  - Answered and hang-ups use the same 15 second rule as the customer overview.
  - MRR: active and past-due subscriptions in Stripe whose id belongs to one of our organizations, list price times quantity, made monthly, one total per currency. Discounts and tax are not applied, and the page says so.
  - Trial to paid: of the organizations that signed up on the free trial and whose trial is over, the share that now pays. Running trials are not counted.
- Organizations: search by name, slug, id or phone number; filter by billing state, suspended or active, live or draft.
- Organization page: account, billing, people (emails from the auth service), 30 day call chart, recent calls (no transcripts or caller numbers), number orders, audit trail, and four staff actions: extend trial (days and or calls), pilot or trial switch, suspend, reactivate. Each needs a reason and a ticked confirmation; suspend also needs the name typed out. None of them touches Stripe.
- `supabase/migrations/0009_admin_panel.sql`: `admin_org_rows`, `admin_daily`, and the three action functions. Each action locks the row, checks the current state, changes it and writes an `audit_events` row with the admin's user id, the reason, and the values before and after, in one transaction. Plan changes are refused while a Stripe subscription is in force. Server role only: browsers cannot call any of it (tested).
- Suspending sets the organization's status to disabled. The voice agent already refuses organizations that are not active, so their calls get the neutral fallback.
- NOT applied to the live Supabase project yet; needs the owner's OK. Until it is, the admin pages show the database error instead of numbers.
- NOT verified against live data or by signing in as an admin: the pages are covered by type checks and a production build, the SQL and the number rules by tests.
