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
