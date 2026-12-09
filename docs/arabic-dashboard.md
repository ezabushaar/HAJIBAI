# Arabic dashboard

The signed-in dashboard (`apps/dashboard/app/dashboard`) can be shown in Arabic, right to left. Branch
`agent/arabic-dashboard`. No new npm packages and no database migration.

## What it does

- A switch in the side menu, above "Sign out", reads "العربية" in English and "English" in Arabic. Pressing
  it saves the choice in a cookie (`hajib_lang`, one year, this browser only) and the page re-renders in the
  other language at once.
- In Arabic the dashboard wrapper carries `lang="ar" dir="rtl"`, and a small client component sets
  `<html lang="ar" dir="rtl">` while the dashboard is open and puts it back when it is left.
- Every dashboard string is translated: the sidebar and phone tab bar, home, calls and call detail (with
  tags), messages, contacts, knowledge, phone number, billing with minutes used, and the receptionist pages
  (greeting and voice, hours, call handling with the Zapier web address, staff with live transfer,
  notifications, team and invitations), plus the invitation page, form errors and "saved" notes, the
  usage notice, the trial card and the error page. The browser test call ("Talk to it now") and the
  "Email after each call" setting are translated too, as are the Smart features page, live listen and
  take-over, the results and health cards on home, and the order and "waiting over a day" badges. The Arabic is Modern Standard Arabic
  and uses the same terms as the Arabic public site (`/ar`): موظف الاستقبال, اعتماد, رسالة, معاودة الاتصال.
- What customers typed is never translated. Business names, messages, transcripts, answers and notes keep
  `dir="auto"`, so English text inside the Arabic dashboard still reads left to right.
- Phone numbers, web addresses and paths are wrapped in Unicode isolates (`ltr()` in
  `lib/i18n/messages.ts`) so "(317) 555-0100" keeps its order inside Arabic text.
- Dates use the Gregorian calendar and Western digits in both languages (`ar-SA-u-ca-gregory-nu-latn`),
  like the public site.
- Layout: the sidebar sits on the right in Arabic and the phone menu slides in from the right. The few
  physical classes were replaced with logical ones (`ms-2`), and the menu's off-screen position now has an
  `rtl:` variant. Everything else already used logical classes.

## Where things are

| File | What |
| --- | --- |
| `apps/dashboard/lib/i18n/messages.ts` | English and Arabic dictionaries, Arabic for form notices, `translator()`, `ltr()`, `dateLocale()` |
| `apps/dashboard/lib/i18n/server.ts` | `getT()`: reads the cookie and returns `t`, `locale`, `dir` for server pages |
| `apps/dashboard/lib/i18n/rich.tsx` | `rich()`: fills placeholders with elements (links, numbers in monospace) |
| `apps/dashboard/lib/i18n/nav.ts` | Sidebar, tab and group labels, looked up by link |
| `apps/dashboard/app/actions/language.ts` | `setLanguage` server action that sets the cookie |
| `apps/dashboard/components/html-lang.tsx` | Sets `<html lang dir>` inside the dashboard |
| `test/i18n.test.ts` | Key parity, no empty strings, no em dashes, matching placeholders, no English left in the Arabic, every voice and personality covered, every form error code covered |

## Adding a string

Add the key to `en` and to `ar` in `messages.ts`; TypeScript refuses an `ar` that misses a key, and the
test also checks the other direction. Nav items, settings tabs, billing statuses and form error codes are
looked up by link or code with an English fallback, so a new item added by another change still shows (in
English) until its Arabic is added. The test does fail when a new form error code in
`components/notice.tsx` has no Arabic in `AR_ERRORS`, so the Arabic is added in the same change.

## How to turn it on

Nothing to configure. Deploy the dashboard; the switch is in the side menu. Without the cookie the
dashboard stays in English, exactly as before.

## Why a cookie and not a user setting

A per-user setting would need a column and a migration. The cookie needs neither and covers the need: the
owner picks a language once per browser. A saved preference per user can be added later if staff share
devices or want it to follow them.

## Why the root layout still says lang="en"

The root layout is shared with the public pages, which are statically rendered (the landing page uses
`revalidate`). Reading the cookie there would make every page dynamic. The dashboard therefore sets
`lang` and `dir` on its own wrapper (correct in the server HTML, so screen readers and the CSS rule for
Arabic line height work on first paint) and on `<html>` after it loads.

## Checked

- `npx vitest run` at the repo root, `npx tsc --noEmit` in `apps/dashboard`, `python -m pytest -q` in
  `services/agent`.
- The dashboard was run locally with `next dev` on made-up data (a stand-in for the Supabase client, in a
  scratch copy, not committed) and screenshotted with Playwright in Chrome: overview, calls, messages,
  knowledge, settings general and hours, billing, in Arabic at desktop and phone width, plus English for
  comparison. The language switch was pressed in the browser and switched both ways; the phone menu was
  opened in Arabic and slides in from the right.

## Not verified

- Not run against a real Supabase project or a signed-in account; the pages were rendered with fake data.
- Onboarding, sign-in and the platform admin pages are outside the dashboard and were not translated.
- The phone number page, the settings calls and staff tabs, and the error page are translated but were
  not screenshotted. The pages added by the integration (contacts, notifications, team, invitation,
  transfer on staff, usage on billing) were type-checked and tested but not all screenshotted.
- The usage notice in Arabic is built from dictionary sentences in `components/usage.tsx`; the English one
  still comes from `usageNotice()` in `lib/core/usage.ts`. If one changes, the other must be changed too.
  The same holds for the staff page intro (`staffIntro()`), and for the English texts the team, invitation
  and notification pages still keep next to their dictionary keys.
- Invitation and notification emails and text messages were not translated.
- The Arabic has not been reviewed by a native speaker from Saudi Arabia. It should be, especially the
  settings help text and the persona samples.
- Stripe's price label (for example "$49.00") and multi-unit intervals such as "3 months" are shown as
  Stripe gives them; only single units (day, week, month, year) are translated.
- Time pickers and date pickers are drawn by the browser and follow the browser's language, not the
  dashboard's.
- Screen reader behavior in Arabic was not tested.
