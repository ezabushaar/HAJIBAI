# HAJIB.AI roadmap: 100 items

Written 2026-12-09, while Vercel's daily deploy limit blocks releases. Work happens on branch
`agent/admin-panel` and ships in one merge when deploys are back.

Tiers: **A** build now (no outside decision needed), **B** build now, ships switched off until the
owner turns it on, **C** needs an owner decision, an account or money first (project rule 6: nothing
is bought or subscribed without the owner).

Status: `todo`, `doing`, `done`.

## 1. Speed and reliability (website)

| # | Item | Tier | Status |
|---|------|------|--------|
| 1 | Load each admin page's data in one round trip where possible; drop repeated auth lookups | A | todo |
| 2 | Cache the public settings read (announcement, signups) per request with React `cache` | A | done |
| 3 | Paginate the calls page and the messages page on the server (today they load a fixed batch) | A | done |
| 4 | Database indexes for every list the dashboard sorts (migrations 0013 to 0016, owner runs them) | A | done |
| 5 | Loading skeletons for every dashboard and admin route (`loading.tsx`) | A | done |
| 6 | Error pages for the admin panel that say what failed without leaking details | A | done |
| 7 | Health endpoint `/api/health` that checks the database and returns only ok or not ok | A | done |
| 8 | Structured server logs with a request id, never with secrets, phone numbers or emails | A | done |
| 9 | Bundle check: keep client components small; move anything server-only out of client files | A | todo |
| 10 | Image and font audit: preload the brand font, no layout shift on the landing page | A | todo |

## 2. Security and privacy

| # | Item | Tier | Status |
|---|------|------|--------|
| 11 | Rate limits on every staff action and on the admin CSV export | A | done |
| 12 | Content Security Policy with nonces for the dashboard | A | todo |
| 13 | Session timeout setting for platform admins (sign out after a set idle time) | A | done |
| 14 | Two-step confirmation for staff actions on paying customers | A | done |
| 15 | Customer data export (everything an organization holds, as a zip of CSV files) | A | done |
| 16 | Organization deletion requested by the owner, with a 7 day undo window (also run by the daily job) | A | done |
| 17 | Data retention setting per organization: delete calls and messages older than N days (the daily job runs once the owner sets CRON_SECRET in Vercel) | A | done |
| 18 | Audit trail page for customers (their own owners and admins see who changed what) | A | done |
| 19 | Dependency and secret scanning in CI (no keys in the repo, lockfile audit) | A | done |
| 20 | Row level security test that runs every migration against a two-tenant fixture in CI | A | done |

## 3. Customer dashboard

| # | Item | Tier | Status |
|---|------|------|--------|
| 21 | Search across calls, messages and contacts from one box | A | done |
| 22 | Filters on calls: date range, tags, answered or hang-up, caller | A | done |
| 23 | Bulk actions on messages: mark done, archive | A | done |
| 24 | Contact page per caller: every call and message from that number | A | done |
| 25 | Notes and tags on contacts, editable by owners | A | done |
| 26 | Home page: today's calls, messages waiting, busiest hour, week over week | A | done |
| 27 | Weekly summary on the dashboard (calls, top questions, new callers) | A | done |
| 28 | Unanswered questions: group similar ones and show how often each was asked | A | done |
| 29 | Setup checklist that stays until every step is done (greeting, hours, knowledge, number, test call) | A | done |
| 30 | Empty states with one clear next step on every page | A | done |
| 31 | Staff page: invite a teammate by email (owner, admin, member) | B | todo |
| 32 | Notification settings per person: email after each call, daily digest, urgent only | A | done: Account, Notifications; digest sent by the daily job (migration 0020) |
| 33 | Dark mode | A | todo |
| 34 | Keyboard shortcuts on the inbox (j and k to move, e to mark done) | A | done |
| 35 | Print-friendly call summary | A | done |

## 4. Receptionist quality (voice agent)

| # | Item | Tier | Status |
|---|------|------|--------|
| 36 | Opt-in call transcripts, off by default, with a caller notice when on | B | todo |
| 37 | Call summaries written by the model at the end of each call | A | done |
| 38 | Sentiment and urgency on each call (calm, upset, urgent) | A | done |
| 39 | Better knowledge search: synonyms and Arabic stemming | A | done |
| 40 | Knowledge freshness: re-read the website weekly and show what changed | A | done |
| 41 | Per-organization vocabulary (product names, staff names) passed to speech recognition | A | done |
| 42 | Spell-back of phone numbers and names before saving a message | A | done |
| 43 | Holiday calendar presets (US federal, Islamic holidays) as one-tap closures | A | done |
| 44 | After-hours mode: different greeting and message-only flow | A | done |
| 45 | Language choice: always English, always Arabic, or follow the caller | A | done |
| 46 | Agent test suite of scripted conversations run on every change | A | done |
| 47 | Latency budget: measure time to first word per call and show it to staff | A | done |
| 48 | Graceful fallback greeting when the database cannot be reached | A | done |
| 49 | Silence and loop detection: end politely instead of repeating | A | done |
| 50 | Spam caller detection from repeated short calls | A | done |

## 5. Bookings, orders and transfers

| # | Item | Tier | Status |
|---|------|------|--------|
| 51 | Appointment requests: the receptionist collects a preferred time and the owner confirms | A | done |
| 52 | Order taking for restaurants and wholesale: items, quantities, pickup time | A | done |
| 53 | Service menu with prices the receptionist can quote | A | done |
| 54 | Warm transfer to staff with a whisper of who is calling | B | done |
| 55 | Transfer rules by time of day and by reason | A | done |
| 56 | Voicemail fallback when a transfer is not answered | A | done |
| 57 | Google Calendar availability for appointment requests | C | todo |
| 58 | Calendly or Cal.com booking links sent after the call | C | todo |
| 59 | Square or Toast menu import for restaurants | C | todo |
| 60 | Order confirmation by text message to the caller | C | todo |

## 6. Channels

| # | Item | Tier | Status |
|---|------|------|--------|
| 61 | WhatsApp receptionist (same knowledge, text replies) | C | todo |
| 62 | Website chat widget using the same knowledge | A | todo |
| 63 | Email to owner after each call (done by another session, ship and verify) | B | doing |
| 64 | Text message alerts to the owner for urgent calls | C | todo |
| 65 | Slack and Microsoft Teams alerts | B | todo |
| 66 | Browser test call (done by another session, ship and verify). Fixed: the security header blocked the microphone | B | doing |
| 67 | Number porting request form (customer brings their own number) | C | todo |
| 68 | Call forwarding guide per carrier (forward an existing line to Hajib) | A | done: codes on the phone number page, filled in with your line |

## 7. Admin panel (staff)

| # | Item | Tier | Status |
|---|------|------|--------|
| 69 | Saved filters and views on Organizations | A | done |
| 70 | Bulk CRM edits (stage, owner) on many organizations | A | done |
| 71 | Revenue chart over time from Stripe invoices | A | done: admin overview, paid invoices by month |
| 72 | Cohort table: signups per week and how many are live and paying now (history is not stored, so not after 1, 2, 4 weeks) | A | done |
| 73 | Usage per organization: minutes and estimated voice cost (cost shows only once the owner sets VOICE_COST_PER_MINUTE_USD) | A | done |
| 74 | Internal notes visible to all staff on the user page | A | done |
| 75 | Impersonation-free support view: see a customer's settings read-only | A | done: logged, shown in the customer's activity (migration 0022) |
| 76 | Email templates for staff (trial ending, not live yet) drafted, sent by a person | A | todo |
| 77 | Alert to staff when an organization gets a payment problem | B | todo |
| 78 | Platform status history: when each integration was last seen working | A | done: "Last seen working" on Platform status (migration 0021) |
| 79 | Staff roles: read-only staff, support, owner | A | done |
| 80 | Admin CSV export for calls per organization (counts only, no caller data) | A | done |

## 8. Growth and billing

| # | Item | Tier | Status |
|---|------|------|--------|
| 81 | Pricing page with plan comparison in English and Arabic | A | done: pricing section on both landing pages, price read from Stripe; a comparison waits for more plans (82, 83) |
| 82 | Annual plan option | C | todo |
| 83 | Usage-based overage pricing | C | todo |
| 84 | Referral codes: a customer invites another business | B | todo |
| 85 | Coupons and partner discounts through Stripe | C | todo |
| 86 | Trial ending emails at 3 days and 0 days | B | todo |
| 87 | Industry landing pages (masjid, clinic, restaurant, wholesale) | A | done: /for/* and /ar/for/*, linked from the landing cards |
| 88 | Live demo line on the landing page | C | todo |
| 89 | SEO: sitemap, structured data, Arabic hreflang | A | done: robots, sitemap, JSON-LD, en and ar alternates |
| 90 | Product analytics without personal data (page views, funnel steps) | B | todo |

## 9. Developer experience and operations

| # | Item | Tier | Status |
|---|------|------|--------|
| 91 | One command to run the dashboard locally against a stand-in Supabase | A | todo |
| 92 | Seed script with demo organizations for screenshots and local work | A | done |
| 93 | Playwright smoke tests for sign-in, onboarding and the admin panel | A | todo |
| 94 | CI on every push: tests, both type checks, build | A | done |
| 95 | Fix the type errors in analytics.ts and call-email.ts so the root type check is clean | A | done |
| 96 | Fewer Vercel builds: skip preview builds for docs-only changes (`ignoreCommand`) | A | done |
| 97 | Migration check: refuse two migrations with the same number | A | done |
| 98 | Runbook: what to do when calls fail, Stripe fails, or email fails | A | done |
| 99 | Backups: document Supabase backup and restore, test a restore | C | todo |
| 100 | Uptime monitor on hajib.ai and the voice agent | C | todo |
