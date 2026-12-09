# HAJIB.AI design brief: customer dashboard and super admin panel

This brief describes every screen of the HAJIB.AI web app as it is built today: what each page is for, who sees it, every piece of text on it, every action, and every state. It is written for a designer (Claude Design) to redesign the product without opening the code. Text in quotes is the current wording, verbatim. Where wording is built from data it is shown as a template, such as "{n} calls this week".

## 1. The product in one paragraph

HAJIB.AI is an AI phone receptionist for small businesses in the United States and the Gulf: clinics, restaurants, wholesale distributors, masjids, salons, home services. A business gets a phone number (or forwards its own), and the AI receptionist answers every call in English or Arabic, answers questions only from facts the owner approved, takes messages, appointment requests and phone orders, tags calls (new lead, urgent, upset caller, spam), and can transfer a caller to an approved staff member. The owner and their team use the **customer dashboard** to read calls and messages, call people back, and set up the receptionist. The HAJIB.AI team uses the **super admin panel** to run the business: customers, revenue, health, CRM, support, platform status and costs.

## 2. Who uses it

| Person | Where | What they care about |
| --- | --- | --- |
| Business owner | Customer dashboard, often on a phone between jobs | "Who called, what do they want, who do I call back first?" Then: set up and trust the receptionist. |
| Business admin | Customer dashboard | Same as the owner, can change settings. |
| Business staff | Customer dashboard | Reads calls and messages, calls back. Cannot change settings or billing. |
| HAJIB.AI owner | Super admin | Revenue, margin, growth, which customers need attention. |
| HAJIB.AI staff (support, sales, read only) | Super admin | Find a customer fast, see their setup, log CRM notes, help them. Every change is audited. |

## 3. Brand and current design tokens

Keep the brand; improve the layout, hierarchy and polish.

- **Colours.** Carbon `#0b1015` (primary text and dark surfaces), graphite `#252b32`, slate `#667085` (secondary text), cloud `#f7f8fa` (soft background). Accent teal scale with `teal-500 #00b89c` as the brand accent and `teal-700 #007a69` for links. Neutrals from `#fbfcfd` to `#0b1015`. Status: success `#1f9d55` (text `#177a42`, subtle `#e8f6ee`), warning `#d97706` (text `#9a5b05`, subtle `#fdf3e1`), danger `#d92d20` (text `#b42318`, subtle `#fdecea`), info `#2563eb` (text `#1d4ed8`, subtle `#e9f0fe`).
- **Type.** Geist for Latin text, Geist Mono for phone numbers, times and other figures (always tabular numbers), IBM Plex Sans Arabic for Arabic body text, Alexandria for Arabic display headings.
- **Shapes today.** Customer dashboard: white panels with a 1px neutral-200 border, 12px radius, very light shadow; pills for status. Super admin: soft grey canvas `#f6f7f9`, white cards with 16px radius, a dark carbon sidebar, Stripe-style tables with small uppercase column headers.

## 4. Rules every screen must keep

1. **Never invent numbers.** Every figure comes from the database, Stripe or Twilio, or is clearly labelled as an estimate from a rate the owner typed in. When a source is missing or fails, the screen says so in words instead of showing 0 or a guess.
2. **No em dashes** anywhere in the interface text, in either language.
3. **English and Arabic.** The customer dashboard is fully bilingual with a language switch; Arabic is right to left. Layouts must mirror cleanly (use start and end, not left and right). Phone numbers, times and amounts stay left to right inside Arabic text. The super admin panel is English only.
4. **Phone first for customers.** Owners mostly use a phone: a bottom tab bar, large tap targets, one-handed reading of calls and messages. Desktop gets a sidebar and list-plus-detail layouts.
5. **Safety copy stays.** Anything that could place a real call or send a real message says plainly when it is switched off ("nothing is dialed until..."). Transfers only ever go to people the owner marked as agreed.
6. **Audit and reasons in admin.** Admin changes that affect a customer ask for a typed reason and a confirm tick, and appear in the activity feed. Keep that friction for risky actions.
7. **Accessibility.** Visible focus rings, labels on every input (screen-reader labels where the label is hidden), status messages announced, enough contrast on pills and badges.
8. **Print.** A single call prints cleanly as a page (navigation hidden).

## 5. How this brief is organised

- Part A: Customer dashboard shell and daily pages (home, calls, messages, contacts, search, dialer, phone number, billing, account).
- Part B: Receptionist setup and settings, knowledge, onboarding, sign-in and invitations.
- Part C: Super admin panel (roles, shell, every page, exports).

Each page follows the same pattern: Purpose, Who sees it, Layout today, Sections (with all text), Actions, States, Data shown, Design notes.


---

# Part A. Customer dashboard: shell and daily pages


Source: `apps/dashboard` (Next.js App Router). All text below is the English that ships today. Where a page reads text through `t("...")`, an Arabic right-to-left version of the same page exists (the language switch is in the sidebar); it is noted per page. Text in `{curly braces}` is filled from data. Phone numbers are always shown formatted, for example US `(317) 555-0100` or Saudi `+966 50 123 4567`, and are wrapped so they stay left-to-right inside Arabic sentences.

---

## Shared building blocks (used on every page below)

**Visual language in code today (`components/ui.ts`):**
- Canvas: soft grey app background (`neutral-50`). Content sits on white "panels": rounded-xl, hairline neutral-200 border, very faint shadow.
- Primary button: Carbon (near-black) with white text, 40px high, rounded-lg. Hover goes to Graphite. Presses scale to 98%.
- Quiet button: white with hairline border.
- Accent button: teal-500 with Carbon text. Comment in code: "Go live" and nothing else gets the teal button; white on teal fails contrast.
- Danger button: dark red with white text, used only for destructive actions (on these pages: "Delete in 7 days").
- Small button: 32px high, white, hairline border, 13px text. Used for most secondary row actions.
- Inputs: white, Slate (neutral-400) border, 15px text, focus ring teal-600.
- Links: teal-700, underlined.
- Overline labels: 12px, medium, Slate.
- Numbers: monospace with tabular figures (`font-mono tabular-nums`) everywhere a count, time, duration or phone number appears.
- Pills (rounded-full, 12px): `live` (teal-50 bg, teal-800 text, teal ring), `success` (green subtle), `warning` (amber subtle), `danger` (red subtle), `idle` (neutral-100).
- Segmented switch: grey track (neutral-100) with white raised selected item. Built from links. Used for period pickers and To do / Done.
- Focus: every interactive element has a 2px teal-600 outline with 2px offset.

**PageHeader (`components/page.tsx`):** one H1 (26px, 30px on sm+, semibold, tight tracking), an optional one-line intro under it (15px, neutral-600, max width about 42rem), and optional actions aligned to the end on the same row (wraps on mobile).

**EmptyState:** dashed-border rounded card, centered. A round grey icon (a sound-wave glyph: five vertical bars), a bold title, a short body (max width about 28rem), and optionally one primary button.

**Section:** an H2 (17px semibold), an optional intro line (14px, neutral-600), then content 16px below. Anchor-linkable (scroll margin for the sticky top bar).

**Notice (`components/notice.tsx`):** a bordered box, 14px text, in four tones: `ok` (green), `warn` (amber), `bad` (red, announced as an alert), `info` (white). Used for all success and error feedback.

**FormError map** (shown as a red `bad` Notice when a page receives `?error=<code>`; Arabic has its own versions; unknown codes show the `failed` text). Codes relevant to the pages in this brief are marked with a star, but the full list is:
- role*: "Only an owner or admin of the organization can do that."
- rate*: "Too many attempts. Wait a few minutes, then try again."
- numbers: "Enter a dollar amount up to 100,000 and a close rate from 0 to 100."
- webhook: "Use a full https address, like the one Zapier or Make gives you."
- limits: "Silence must be 10 to 300 seconds and the call length 2 to 60 minutes."
- number: "That does not look like a phone number. Type it with the area code, or starting with +."
- email: "That does not look like an email address."
- recipient_exists: "That person is already on the list."
- recipients_full: "You have the most people allowed (10). Remove one first."
- reason: "Give the call reason a name and say what to ask."
- contact: "Give the person a name of up to 80 characters."
- reason_full: "You have the most call reasons allowed (20). Remove one first."
- holiday: "Tick at least one holiday."
- service: "Give the service a name. Prices can be up to 60 characters, descriptions up to 300."
- service_full: "You have the most services allowed (200). Remove one first."
- input: "Check the name and time zone, then try again."
- exists: "This account already belongs to an organization."
- failed*: "That did not save. Try again."
- feature_off*: "This feature is turned off for your account. Contact us to turn it on."
- signups_closed: "New signups are paused right now. Please check back soon."
- greeting: "The greeting must be a full sentence and tell callers they are speaking with an AI assistant."
- hours: "Check the day and times. Opening must be before closing."
- date: "Check the date. For special hours, opening must be before closing."
- timezone: "Pick a time zone from the list."
- site_mine, site_address, site_unreachable, site_refused, site_robots, site_not_a_page, site_empty, knowledge_full, note, answer, voice: knowledge and settings pages (out of this brief's scope).
- billing_closed*: "Billing is not open yet. You have not been charged."
- disabled*: "Number setup is not open yet. Please check back soon."
- invalid_number*: "That is not a US local number we can set up."
- billing*: "An active subscription is needed before choosing a number."
- has_number*: "This organization already has a phone number."
- platform_limit*: "We cannot add more numbers right now. Our team has been told."
- carrier_failed*: "That number could not be reserved. Nothing was charged for it. Please pick another."
- wiring_pending*: "Your number is reserved and we are finishing the connection. Try again in a minute."
- unexpected*: "Something went wrong on our side. If a number was reserved it will show here. Try again in a minute."

**SavedNote map** (green `ok` Notice for `?saved=<code>`; none of the pages in this brief use it, listed for completeness): live "Saved and approved. Callers hear this greeting."; draft "Saved as a draft. Callers do not hear it until you approve it."; voice "Voice saved. The next call uses it."; persona "Personality saved. The next call uses it."; webhook "Saved. Each call from now on is sent to this address."; about "Description saved."; timezone "Time zone saved."; handling "Call handling saved."; service "Service saved."; holidays "Holidays added as closed days. Check the Islamic dates against your local announcement."; recipient "Notification settings saved."; smart "Saved. The next call uses it."; emails_on "Saved. You get an email after each call."; emails_off "Saved. Call emails are off."

**SubmitButton:** every form button disables itself while the form is sending and swaps its label for a pending text (given per button below). Other buttons in the same form are disabled too.

**Avatar:** round badge with up to two initials when a name is known, otherwise a phone glyph. Tint (teal, info blue, amber, neutral, green) is derived from the phone number so the same caller always has the same colour. Sizes sm 32px, md 40px, lg 48px. Decorative (aria-hidden).

**Pager (`components/pager.tsx`):** under long lists, hidden when there is one page. Text: "Page {page} of {pages}" (numbers in mono), screen-reader suffix ", {label}". Buttons: "Newer" (previous page) and "Older" (next page). Page size is 50 on all lists.

**Page loading:** every dashboard page shows a pulsing grey skeleton while data loads: a title bar, three card blocks in a row, then a white panel with six text lines of varying widths. Labelled "Loading" for screen readers.

**Page error (dashboard error boundary, uses t()):** white bordered card. Title "This page could not load". Body "Nothing was changed. Try again, and if it keeps happening, sign out and back in." Button "Try again".

**Page transition:** every page re-mounts with a short enter animation (`hj-enter`).

---

## App shell: sidebar, mobile top bar, mobile tab bar, More sheet (`/dashboard/*` layout)
**Purpose:** The frame around every customer dashboard page: navigation, the organization's line status, the free-trial meter, language switch and sign out.
**Who sees it / permissions:** Every signed-in member of an organization (owner, admin, staff). A "Platform admin" link appears only for the platform's own staff accounts; nobody else sees that it exists.
**Layout today:**
- Wide screens (lg, 1024px and up): a fixed sidebar 17rem (272px) wide on the start side (left in English, right in Arabic), white with a hairline end border. Main content is offset by the sidebar width, max width 6xl (72rem), padded 40px.
- Phones and tablets (below lg): a sticky 56px top bar (white at 90% with blur), a fixed bottom tab bar with five equal cells (white at 95% with blur, respects the iOS safe-area inset), and the sidebar becomes an off-canvas drawer that slides in from the start side when "More" is tapped. A dim, slightly blurred backdrop covers the page while the drawer is open. Main content gets 96px bottom padding so the tab bar never covers it.
- A visually hidden "Skip to content" link is the first focusable element; it appears top-start when focused.
- Above every page's own content, inside the main column: the platform announcement banner (if one is set) and, if the free trial has ended, the full-width trial card.
**Sections:**
1. Sidebar header: a 36px Carbon square with the white HAJIB.AI compact mark (links to Home, accessible name "HAJIB.AI, overview"), then the organization name (15px semibold, truncated, follows its own text direction) and below it a status line with a small dot:
   - "Answering calls" (teal dot that pulses): approved and the phone service is live.
   - "Draft, not answering" (grey dot): the receptionist is not approved yet.
   - "Approved, not answering yet" (amber dot): approved but the phone service is not switched on.
   - On mobile drawer only: a close button (X icon), screen-reader label "Close menu".
2. Main navigation (landmark label "Main"), four groups, each item 40px high with an 18px line icon and the label; the current page is shown with a neutral-100 background and medium weight (`aria-current="page"`). Group headings are 12px neutral-500.
   - (no heading) "Home" (house icon).
   - "Inbox": "Calls" (phone), "Messages" (inbox tray, with a teal count badge of new messages, shown as "99+" over 99, screen-reader text " new"), "Contacts" (people), "Search" (magnifier), "Dialer" (keypad dots).
   - "Receptionist": "Greeting and voice" (sound bars), "Knowledge" (book), "Hours" (clock), "Call handling" (route), "Services and prices" (tag), "Staff" (person), "Smart features" (sparkle), "Notifications" (bell).
   - "Account": "Phone number" (hash), "Plan and billing" (card), "Notifications" (bell), "Your data" (shield; also lit on the Activity page), "Team" (people).
   - Only for platform staff, after a divider: "Platform admin" (shield) linking to the admin area.
   - Highlight rule: an exact URL match wins, so "Greeting and voice" (/dashboard/settings) is not lit on its sub-pages.
3. Sidebar footer (above a hairline):
   - Compact trial card (only while the organization is on a free trial; see Plan and billing for the full card):
     - Active trial: title "Free trial", two meters: "Days left" with the number of days (bar fills relative to 14 days) and "Calls left" with "{value} of {total}" (bar = calls left / call limit). Button "Upgrade" (Carbon, full width) to /dashboard/billing.
     - Ended trial: red-tinted card, title "Free trial ended", text "Calls are not answered until you subscribe.", button "Subscribe".
   - Language switch: a full-width outlined button reading "العربية" in English mode (tooltip "Show the dashboard in Arabic"); in Arabic mode it shows the English switch. Submits immediately and reloads in the other language.
   - Account row: avatar from the email's name part, the signed-in email (truncated, left-to-right), and a quiet "Sign out" button.
4. Mobile top bar (below lg only): the compact mark (links Home, label "HAJIB.AI, overview"), the organization name (truncated), and the status dot with its text (text hidden on the smallest screens, kept for screen readers).
5. Mobile bottom tab bar (landmark label "Quick"), five cells, each a 20px icon in a pill-shaped highlight plus an 11px label; the active one is semibold with a neutral-100 pill behind the icon:
   - "Home", "Calls", "Messages" (teal count badge, "9+" over 9, screen-reader " new"), "Receptionist" (lit on any /dashboard/settings or /dashboard/knowledge page), "More" (hamburger icon; opens the drawer; `aria-expanded`, controls the sidebar).
6. Announcement banner: free text set by the platform, shown as an amber `warn` Notice if marked as a warning, otherwise a white `info` Notice. Follows its own text direction.
7. Full trial card above page content (only when the trial has ended): red-tinted bar with "Free trial ended", the two meters ("Days left", "Calls left" with "{value} of {total}"), the text "Calls are not answered until you subscribe." and a "Subscribe" button to billing.
**Actions:**
- Nav links: navigate; the drawer closes automatically on navigation.
- "More": opens the drawer, moves keyboard focus to the close button, locks page scroll. Escape, the backdrop or the close button closes it.
- Language switch: sets a cookie and reloads in the other language.
- "Sign out": signs out (server action) and leaves the dashboard.
- "Upgrade" / "Subscribe": go to /dashboard/billing.
**States:**
- Line status: live, draft, pending (above).
- Unread badge only when there are messages with status "new".
- Trial card: hidden when not on a trial; compact meters while active; red "ended" version in the sidebar plus the full red bar above every page when ended.
- Platform admin link only for platform staff.
**Data shown:** organization name; count of messages with status "new" (badge); line status derived from `receptionist_configs.published` plus whether the platform voice service is live; trial days left (ceil of days until `trial_ends_at`), calls left (`trial_call_limit` minus calls used, never below 0); user email; platform announcement text and tone.
**Design notes:**
- Uses t(): an Arabic right-to-left version exists. The whole shell mirrors (sidebar on the right, drawer slides from the right). The `<html lang/dir>` is set from the chosen language.
- Phone-first: the four daily places (Home, Calls, Messages, Receptionist) are one tap away at the bottom; everything else is in More.
- Print: sidebar, top bar and tab bar are hidden when printing, and the main column loses its sidebar offset.
- Accessibility: skip link, landmark labels ("Menu" for the sidebar, "Main", "Quick"), `aria-current="page"`, focus moved into the drawer, Escape to close, badges have screen-reader " new".
- Status dot pulses (`hj-pulse`) only when live.

---

## Home (`/dashboard`)
**Purpose:** The owner's daily overview: is the receptionist answering, what it earned, who needs a call back, how calls are trending, and what to fix next.
**Who sees it / permissions:** Any member. Live-call "Take over" is shown only to owners and admins; staff can only "Listen".
**Layout today:** Single column, 24px gaps, in this order: greeting header; usage notice; one dark hero card; live-calls panel (when any); a row of three result cards (stacked on mobile); "Finish setting up" checklist (until done); Calls panel with period switch, four figures and a bar chart; "This week" panel; a two-column row (wider "Latest calls" list, narrower "To call back" list; stacked below lg); "Make your receptionist better" panel.
**Sections:**
1. Header (no PageHeader component; same type scale)
   - H1 greeting by the business's local time: "Good morning" (5:00 to 11:59), "Good afternoon" (12:00 to 16:59), "Good evening" (17:00 to 4:59).
   - Line: "Here is how {org} is doing."
2. Usage notice (only at 80% or more of included minutes, and only when the plan has a minute allowance). See Plan and billing for the exact texts. Amber at 80%, red at 100%.
3. Hero card "Your receptionist" (the one dark card: Carbon background, white text, rounded-2xl, two faint decorative circles in the top end corner)
   - Status line with dot: "Draft, callers hear nothing yet" (grey) / "Live and answering calls" (pulsing teal) / "Approved, phone service not switched on" (amber).
   - The business phone number, big monospace (28px, 36px on sm+), or "No number yet" in the sans font.
   - Buttons (wrap):
     - "Talk to it now" (teal, mic icon): in-browser test call. Shown when browser test calls are enabled on the platform and a greeting exists. Opens the Test call dialog (below).
     - "Call from your phone" (white button, phone icon): a `tel:` link to the business number. Shown when there is a number and the receptionist is approved.
     - Otherwise, if test calls are not available, the next unfinished setup step as a teal button with that step's label (see checklist).
     - "Edit greeting and voice" (outlined white): to /dashboard/settings.
   - Decorative voice visualizer at the end: 20 thin vertical bars of fixed heights; animated teal when approved and live, static white at 20% otherwise.
4. Test call dialog (opened from "Talk to it now"; uses t())
   - Button pending label "Connecting...". After it closes, a status line under the button: "Test call ended. Nothing was logged." or an error.
   - Modal (full-screen dim with blur; bottom sheet on phones, centered card on larger screens; Carbon background): header "Test call" with a dot, and a timer "{m:ss} / {limit}:00" (screen-reader label "Call time"; limit from the server, default 5 minutes; the call stops itself at the limit).
   - A large teal orb with five bars that animate while the receptionist speaks.
   - Status line (live region): "Calling your receptionist..." / "Receptionist is talking" / "Thinking..." / "You are muted" / "Listening, go ahead".
   - Hint: "Speak like a caller would. Try booking, hours or a question about your business."
   - Live transcript list (label "What was said"): your lines as white bubbles on the end side, the receptionist's as translucent bubbles on the start side; keeps the last 30 lines and auto-scrolls.
   - Controls: round mute toggle (screen-reader "Mute" / "Unmute"; pressed state) and a red pill "End call" button (focused when the call starts).
   - Errors: "Test calls are not switched on yet." / "Your session ended. Sign in again." / "Write a greeting first, then try again." / "You have used today's 20 test calls. Try again tomorrow." / "The voice service did not answer. Try again in a minute." / "Allow the microphone in your browser, then try again."
5. "On a call now" panel (only when the "Listen live" smart feature is on and there are calls with no recorded end that started in the last 90 minutes; up to 5)
   - Heading with a pulsing teal dot: "On a call now". Panel border is teal-200.
   - Each row: small avatar, caller name (if known) or formatted number or "Unknown caller", then "since {time}" (e.g. "since 3:42 PM", business time zone), and the Live call controls (see Live call controls under Calls).
6. Results row (three clickable cards, section label "Results")
   - Card 1 (links to /dashboard/settings/smart#revenue): overline "Earned from leads, {period}" where period is "24 hours", "7 days" or "30 days".
     - When the owner has entered both average sale and close rate: big mono dollar amount (e.g. "$1,250"; no cents at $1,000 or more), and below "Estimate: {leads} x {rate}% x {value}" where leads reads "{n} lead" / "{n} leads".
     - Otherwise: big "{n} lead(s)" and a teal underlined line "Add your average sale to see the dollars".
   - Card 2 (links to /dashboard/messages): overline "Called back within a day", big "{percent}%" or "No data", and below either "{n} waiting over a day" (red, medium) or "Nobody waiting over a day".
   - Card 3 (links to #health): overline "Receptionist health", big "{score}" with small "/100", and a thin progress bar: teal at 80+, amber at 50 to 79, red under 50.
7. "Finish setting up" checklist (only while any step is unfinished)
   - H2 "Finish setting up". Line: "{done} of {total} done. One step until callers reach your receptionist." or "{done} of {total} done. {n} steps until callers reach your receptionist."
   - Seven numbered tiles (grid: 1 column on mobile, 2 on sm, 4 on lg, 7 on xl). Each tile is a link with a round number badge:
     1. "Tell us about your business" (to /onboarding)
     2. "Set your opening hours" (to Hours)
     3. "Approve what it may say" (to Knowledge)
     4. "Start your plan" (to billing)
     5. "Get a phone number" (to Phone number)
     6. "Make a test call" (to /dashboard/settings)
     7. "Approve and go live" (to /dashboard/settings)
   - Done tiles: grey background, struck-through label, teal check badge, screen-reader suffix "(done)". The next step: Carbon border, medium weight, Carbon badge with white number. Others: white with hairline border.
   - Note: steps 2, 3 and 6 are English-only strings in code (not in the dictionary), so they stay English in Arabic mode.
8. Calls panel
   - H2 "Calls" and a segmented period switch (label "Period"): "24 hours" / "7 days" (default) / "30 days". Switching reloads the page with `?p=24h|30d`.
   - Four figure tiles (2 columns on mobile, 4 on lg; grey tiles, mono numbers):
     - "Calls": total; note "{n} hung up early" when any call lasted under 15 seconds.
     - "Answered": calls of 15 seconds or more; note "{n}% of calls".
     - "Average length": mm:ss; note "{n} minutes in all".
     - "Messages taken": messages created in the period.
   - Bar chart: 24 hourly bars (24h), 7 daily bars (7d, weekday labels like "Mon") or 30 daily bars (30d, labels like "Dec 9"). Bars are Carbon; the last (current hour or day) bar is teal; empty slots are a 4px grey stub. Hovering a bar shows a small dark tooltip with the count. Axis labels are thinned to about 6 when there are more than 12 bars. The chart has an accessible description: "Calls per hour: {label} {count}, {label} {count}, ..." or "Calls per day: ...".
   - Gap strip (amber, only when there are open unanswered caller questions): "Callers asked 1 question your receptionist could not answer." or "Callers asked {n} questions your receptionist could not answer." with link "Answer them" to /dashboard/knowledge.
9. "This week" panel (English only, not translated in code)
   - H2 "This week". Line: "The last seven days, next to the seven before."
   - Four figure tiles:
     - "Calls today" (since midnight in the business time zone).
     - "Calls this week", note: "Up {x}% on the week before ({lastWeek})" / "Down {x}% on the week before ({lastWeek})" / "Same as the week before ({lastWeek})", or "None the week before" when last week had zero calls.
     - "New callers", note "First call this week".
     - "Busiest hour", value like "2 PM" or "None yet", note "{n} call started then" / "{n} calls started then".
   - Optional list "Questions callers asked this week that it could not answer" (up to 3, similar questions grouped), each row: the question (caller's own words, auto direction) and "asked {n} time in all" / "asked {n} times in all" (mono, small). Link "Answer them" to /dashboard/knowledge#questions.
10. "Latest calls" panel (up to 6 calls)
    - H2 "Latest calls", link "See all" (to /dashboard/calls) when there are calls.
    - Each row (links to /dashboard/calls?id=...): avatar, name or formatted number or "Unknown caller", date and time (e.g. "Dec 9, 3:42 PM"), then one line of summary (or how it ended, or "No summary") and the length mm:ss or "In progress".
    - Empty: "No calls yet." followed by "Call {number} to hear your receptionist." if a number exists, otherwise "Choose a phone number so callers can reach your receptionist."
11. "To call back" panel (up to 4 newest messages with status "new")
    - H2 "To call back" with a teal pill "{n} new" when any; link "Open messages".
    - Each row (links to /dashboard/messages): small avatar, caller name or "Unknown caller", red "Urgent" pill when urgent, and the message text clamped to 2 lines.
    - Empty: "You are all caught up. New messages from callers land here." plus, if the receptionist is not approved, a Carbon button "Review your receptionist" (to /dashboard/settings).
12. "Make your receptionist better" panel (id `health`, only when at least one item is not done)
    - H2 "Make your receptionist better". Line: "Each fix helps callers get a real answer instead of a message."
    - Grid of link rows (2 columns on sm), each with the fix text and "+{points}" in mono:
      - "Write and approve your greeting" (+20, to Greeting and voice)
      - "Add your opening hours" (+15, to Hours)
      - "Read your website or add answers" (+20, to Knowledge; done when 5 or more approved answers)
      - "Answer {n} caller question" / "Answer {n} caller questions" (+15, to Knowledge)
      - "Add the reasons people call" (+10, to Call handling)
      - "Describe your business" (+10, to Greeting and voice)
      - "Call back {n} caller" / "Call back {n} callers" (+5, to Messages)
      - "Many callers hang up early. Shorten your greeting" (+5, to Greeting and voice)
**Actions:**
- Period switch: reloads Home with the new period (results card 1 and the Calls panel change).
- "Talk to it now": starts a browser test call (asks for the microphone first). Not logged, does not count toward the trial.
- "Call from your phone": opens the phone dialer with the business number.
- Next-step button and checklist tiles: navigate to the relevant page.
- Live call: "Listen" / "Take over" (see Calls).
- All cards and rows are links; no forms on this page.
**States:**
- Line status: draft / live / approved-not-answering (hero card text and dot, visualizer animated only when live).
- No number: hero shows "No number yet"; Latest calls empty text asks to choose a number.
- Usage: no notice under 80%; amber notice 80% to 99%; red notice at 100%.
- Trial ended: the full red trial bar from the shell appears above the greeting.
- Live calls: panel hidden unless Listen live is on and a call is in progress.
- Revenue: estimate vs "Add your average sale to see the dollars".
- Callback rate: "No data" until any message is at least a day old or done.
- Checklist hidden when all seven steps are done; health panel hidden at 100/100.
- Empty Latest calls and To call back texts (above).
- Staff role: no "Take over" button.
**Data shown:**
- Greeting by current hour in `receptionist_configs.timezone` (UTC if unset).
- Hero: `receptionist_configs.published`, platform voice-service flag, first `phone_numbers.e164`.
- Calls in period (up to 2000): total = rows; answered = rows with `duration_seconds` 15 or more; hung up = under 15; minutes = ceil(total seconds / 60); average = total seconds / timed calls. Calls with no duration (in progress) count in total only.
- Messages taken = count of `messages` created since the period start.
- Leads = calls in period tagged `new_lead`. Estimate = leads x `job_value_cents` x `close_rate`/100; hidden until both are set.
- Called back within a day: over messages from the last 30 days that are done or at least 24 hours old, the share marked done within 24 hours. Overdue = not done and older than 24 hours.
- Health score: sum of weights of passing items (table above), out of 100. Hang-up item counts only with 10 or more calls in the period (fails at 30% or more hang-ups).
- Open knowledge gaps count (`knowledge_gaps.status = open`).
- This week: calls in last 7 days vs the 7 before (percent change rounded, none when last week is 0); calls since local midnight; `callers` created in the last 7 days; busiest hour of day over the last 7 days.
- Top questions: open gaps asked in the last 7 days, grouped by shared words, top 3 by total times.
- Latest calls: 6 newest `calls` (caller_e164, started_at, duration_seconds, ended_reason, summary) with names from `callers`.
- To call back: 4 newest `messages` with status new (caller_name, callback_phone, body, urgency) and the total new count.
- Live calls: calls with null duration started in the last 90 minutes, only when `live_listen` is on.
**Design notes:**
- Uses t() for most text: an Arabic right-to-left version exists. Exceptions that stay English in code: the "This week" panel, three checklist labels.
- Numbers and phone numbers are left-to-right and monospace even in Arabic.
- Keep the single dark hero card as the visual anchor; teal reserved for live moments (pulsing dots, the current-period bar, the teal test-call button).
- The chart has a text alternative listing every bar; tooltips are hover-only.
- Test-call dialog is `role="dialog"`, modal, phone-first bottom sheet, safe-area padding.

---

## Calls (`/dashboard/calls`)
**Purpose:** The call inbox: every call with its summary and transcript, filterable, with the chosen call open beside the list. Used by anyone on the team to review what happened and call people back.
**Who sees it / permissions:** Any member can view, filter, export and open calls. "Take over" on a live call: owners and admins only.
**Layout today:**
- PageHeader with a "Download CSV" small button at the end (only when the current list has calls).
- A collapsible "Filter calls" disclosure (open automatically when filters are active).
- Then a single white panel split in two on lg: a 23rem list column (scrolls) and a detail column (scrolls), together filling the viewport height (min 32rem). With nothing picked, wide screens open the newest call so the detail side is never blank.
- On phones and tablets the list and the detail take turns: tapping a call shows only the detail with a "Back to all calls" button; the list is hidden.
**Sections:**
1. Header: H1 "Calls". Intro "Every call with a summary and what was said. Audio is not recorded." Action: "Download CSV" (downloads calls.csv).
2. Filter disclosure (English only in code)
   - Summary: "Filter calls", or "Filter calls ({count} found)" when filters are active.
   - Form (search landmark "Filter calls"), grid: 2 columns on sm, 5 fields plus buttons on lg:
     - "From": date input.
     - "To": date input.
     - "Tag": select with "Any tag", "New lead", "Customer", "Urgent", "Upset caller", "Order", "Spam", "Wrong number".
     - "How it ended": select with "Any way", "Caller hung up", "Ended by the receptionist", "Ended after silence", "Reached the time limit", "Ended when the receptionist could not help".
     - "Caller number": text, numeric keyboard, placeholder "Part of a number" (at least 3 digits to apply).
     - Buttons: "Apply" (small) and, when filtered, "Clear" (quiet, back to /dashboard/calls).
3. Call list (nav landmark "Calls")
   - Each row is a link (keyboard item for shortcuts): avatar; name if the receptionist learned one, else formatted number, else "Unknown caller"; date and time on the end ("Dec 9, 3:42 PM"); the number under the name when a name is shown (mono); summary clamped to 2 lines (or how it ended, or "No summary"); a bottom row with an "Outbound" grey pill for outbound calls, the length "mm:ss" or "In progress" (mono, 11px) and tag chips.
   - Tag chips (small rounded): "Urgent" and "Upset caller" red; "Order" teal; "New lead" green; "Spam" and "Wrong number" grey; "Customer" info blue.
   - Selected row: neutral-100 background on lg (`aria-current`).
   - Under the list: keyboard shortcut hint (lg only): "Shortcuts: j and k move, Enter opens, e marks a message done, / searches." (keys in monospace `kbd`).
   - Pager: "Page {n} of {pages}", "Newer" / "Older" (screen-reader suffix "{count} calls, 50 per page").
4. Detail column
   - Phones only, when a call is picked: small button "Back to all calls".
   - Live banner (only for an inbound call with no recorded end that started within 90 minutes): teal-tinted rounded bar with a pulsing dot and "This call is happening now", plus the Live call controls.
   - "Outbound" grey pill above the detail for outbound calls.
   - Small button "Open on its own page" (to /dashboard/calls/{id}; hidden in print).
   - Call detail (shared component, see below).
   - If the id in the address is not found: "That call was not found. Pick one from the list."
5. Call detail component (shared with the call's own page)
   - Header: large avatar; heading (H2 here, H1 on the own page) with the name or formatted number or "Unknown caller"; the number under it if a name is shown (mono); a line "{date, e.g. Dec 9, 2026, 3:42 PM}, {mm:ss} long. {How it ended}." (length part only when known, ended part only when known).
   - Optional line: "Typical wait for a reply: {x.x} s" with a tooltip "The middle value of how long the caller waited between finishing and hearing the first word back." (English only.)
   - Tag chips.
   - "Call back" Carbon button at the end (a `tel:` link to the caller) when the number is known.
   - Summary box (teal-50 tinted, teal-100 border): overline "Summary" and the summary text (15px, auto direction).
   - Transcript (labelled "Transcript"): overline "Transcript", then a chat: caller turns on the start side in grey bubbles with label "Caller"; receptionist turns on the end side in Carbon bubbles with white text and label "Receptionist". Bubbles max 85% wide.
   - No transcript: "No transcript for this call. To keep transcripts, turn them on in Receptionist, Calls." where "Receptionist, Calls" links to /dashboard/settings/calls.
   - How-it-ended texts: "Caller hung up", "Ended by the receptionist", "Ended after silence", "Reached the time limit", "Ended when the receptionist could not help", "Taken over by your team", "Transferred to staff", "Team call ended", "No answer", "Line busy", "Declined", "Could not connect", "Could not dial", "Left a voicemail", "Asked not to be called".
6. Live call controls (shared, used on Home and here; uses t())
   - Idle: "Listen" (small outlined) and, for owners and admins, "Take over" (small Carbon). While joining both are disabled and Listen reads "Joining...".
   - Listening: pulsing dot "Listening", then "Take over" (owners and admins) and "Stop listening".
   - Talking (after take over): pulsing dot "You are on the call", and "Hang up".
   - After leaving or the call ending: "Call ended for you."
   - Errors (red line under the buttons): "Turn on Listen live in Smart features first." / "This call has ended." / "Only owners and admins can take over a call." / "Live listening is not switched on yet." / "Allow the microphone to take over the call." / "Could not join the call. Try again."
**Actions:**
- "Download CSV": downloads all calls as calls.csv (server refuses with "Export is turned off for this account." if the export feature is off for the organization).
- Filter "Apply": reloads with the filters in the address. "Clear" / empty-state "Clear filters": reloads without filters.
- Click a call: opens it in the detail column (keeps filters and page).
- "Open on its own page": goes to the standalone call page.
- "Call back": phone `tel:` link.
- "Listen": asks the server to join the live call muted. "Take over": asks for the microphone first, then joins with the microphone on; the receptionist hands over and leaves.
- Keyboard: j / k move focus through the list, Enter opens, / goes to Search (ignored while typing in a field).
**States:**
- Empty (no calls at all): title "No calls yet", body "When someone calls your receptionist, the call shows up here with a summary. Make sure your number is set up and forwarded.", button "Check your phone number" (to /dashboard/number).
- Filtered empty: title "No calls match", body "Try a wider date range or another tag.", button "Clear filters".
- Not found: "That call was not found. Pick one from the list."
- Live banner for an in-progress call; "In progress" instead of a length in lists.
- Outbound calls: "Outbound" pill.
- No transcript text with link to settings.
- Staff: no Take over.
- Loading and error: shared skeleton and error card.
**Data shown:** `calls`: id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags, direction (list); plus transcript (array of {role, text}) and reply_ms (median wait, shown in seconds with one decimal) for the open call. Names from `callers` by number. Total count for the filter summary and pager. Date filters use the business time zone.
**Design notes:**
- Uses t() for header, empty states and detail: an Arabic right-to-left version exists. The filter form, "Open on its own page", the reply-wait line and the shortcut hint are English only.
- List and detail are a master/detail inbox on desktop; a two-step flow on phones.
- Keyboard shortcuts must keep working (items carry a data attribute; shortcuts ignore typing in inputs).
- The "Open on its own page" button is hidden in print.
- Caller words (summary, transcript) are shown in their own direction.

---

## Call (`/dashboard/calls/[id]`)
**Purpose:** A single call on its own page, for links that are shared or bookmarked, and for printing or saving as PDF.
**Who sees it / permissions:** Any member of the organization that owns the call (others get a 404).
**Layout today:** Narrow column (max 3xl, 48rem). A top row with a back link on the start side and a print button on the end, then the Call detail component with the caller as the page H1.
**Sections:**
1. Top row (hidden in print): link "All calls" (to /dashboard/calls) and small button "Print or save as PDF".
2. Call detail: identical to the detail column on Calls (header with avatar, name or number, date, length, how it ended, typical wait line, tag chips, "Call back" button; "Summary" box; "Transcript" chat or the no-transcript line). On this page no learned name is passed, so the heading is the formatted number (or "Unknown caller").
**Actions:**
- "All calls": back to the inbox.
- "Print or save as PDF": opens the browser print dialog.
- "Call back": `tel:` link.
**States:**
- Invalid or unknown id: standard 404.
- With or without summary; with or without transcript (no-transcript line links to "Receptionist, Calls").
**Data shown:** one `calls` row: caller_e164, started_at, duration_seconds, ended_reason, summary, tags, transcript, reply_ms. Browser tab title "Call".
**Design notes:**
- Uses t(): an Arabic right-to-left version exists ("Print or save as PDF" is English only).
- Print styles matter here: navigation and the top row are hidden; the transcript should print cleanly.
- Heading level is H1 on this page.

---

## Messages (`/dashboard/messages`)
**Purpose:** Messages callers left with the receptionist (call-back requests, appointment requests, phone orders). The team calls people back, then marks them done.
**Who sees it / permissions:** Any member can view, mark seen, mark done, reopen, use bulk actions, call back and use "Have Hajib call".
**Layout today:** PageHeader with "Download CSV"; a segmented "To do / Done" switch; a bulk action bar; a vertical list of message cards (white panels, new ones have a 4px teal start border); keyboard hint; pager.
**Sections:**
1. Header: H1 "Messages". Intro "Messages callers left with your receptionist. Call them back, then mark them done." Action: "Download CSV" (messages.csv).
2. Segmented switch (label "Show"): "To do" (status new or seen) and "Done".
3. Bulk bar (English only): "With the ones you tick:" then in To do: "Mark done", "Mark seen"; in Done: "Reopen". Pending text on each: "Saving...".
4. Message card
   - Checkbox (belongs to the bulk form), label "Select message from {name or unknown caller}".
   - Avatar; caller name or "Unknown caller"; pills: "New" (teal, status new), "Order" (teal, phone order), "Urgent" (red), "Waiting over a day" (amber, not done and older than 24 hours), "Appointment request" (grey, appointment kind; English only).
   - Date and time on the end ("Dec 9, 3:42 PM").
   - Callback number under the name (mono) when given.
   - Message body in a grey rounded box (15px, auto direction).
   - Kind note (small, English only): appointment "Not booked yet. The caller was told you will call to confirm the time." / order "Not confirmed yet. The caller was told you will confirm it. No total was given."
   - Footer row:
     - Contact action: "Call back" (Carbon small; opens the Dialer with the number filled in) if a phone was given; else "Email back" (Carbon small; mailto) if only an email was given; else text "No contact given". If both were given, the email also shows as a link.
     - "Have Hajib call" (only when a phone was given and the message is not done), see Have Hajib call below. Default reason "Follow up on their message".
     - Status buttons: "Mark seen" (only when new), "Mark done" (when not done) or "Reopen" (when done). Pending text "Saving...".
5. Have Hajib call (shared component, uses t())
   - Closed: small button "Have Hajib call".
   - Open: a grey inline form box (max width 28rem):
     - "Why is Hajib calling?" select: "Return a missed call", "Follow up on their message", "Confirm an appointment", "Something else, with a note".
     - Only for "Something else": "Note for Hajib to pass on" textarea (2 rows, required, max 300), placeholder "For example: your order is ready for pickup", help "Up to 300 characters. Hajib passes it on and keeps to it."
     - Buttons: "Start the call" (Carbon; "Starting..." while busy) and "Cancel".
   - Result line: success (teal) "Hajib is calling now. The result appears under Dialer and Calls." (form closes). Not dialed (red) "Not dialed: outbound calling is switched off."
   - Errors (red): "That does not look like a phone number. Use the full number with the country code." / "Connect a business phone number first. Calls always go out from it." / "That is your own business number." / "This number is on your blocked list, so it is never called." / "Outbound calling is turned off for your account. Contact support to turn it on." / "Your included minutes are used up for this period, so outbound calls are paused." / "Calls go out only between 9 in the morning and 8 in the evening, your time." / "Set your time zone under Hours first, so Hajib only calls at a reasonable time." / "The daily limit for outbound calls is reached. Try again tomorrow." / "Hajib already tried this number twice today." / "Hajib is already calling this number." / "Hajib only calls people who called you before, or who you marked OK for AI calls under Contacts." / "Pick why Hajib is calling." / "Write a short note for Hajib to pass on." / "Outbound calling is not set up on this site yet." / "Your session ended. Sign in again." / "The phone service did not respond. Try again in a minute." / "The call could not be placed. Try again in a minute." / "Your role cannot place calls." / "That call was not found." / "Allow the microphone to talk on the call."
6. Keyboard hint (lg only): "Shortcuts: j and k move, Enter opens, e marks a message done, / searches."
7. Pager: "Page {n} of {pages}", "Newer" / "Older".
**Actions:**
- "To do" / "Done": switch views.
- Bulk "Mark done" / "Mark seen" / "Reopen": updates all ticked messages (up to 100), page refreshes; no confirmation; no message on success.
- Per message "Mark seen" / "Mark done" / "Reopen": updates one message, page refreshes (sidebar badge and Home update too).
- "Call back": goes to /dashboard/dialer?to={number}.
- "Email back": opens the mail app.
- "Have Hajib call": as above.
- "Download CSV": messages.csv (refused when export is off).
- Keyboard: j / k move between cards, e marks the focused card done, / goes to Search.
**States:**
- Empty To do: title "Nothing to do", body "When a caller leaves a message, it appears here with their number. Call reasons tell the receptionist what to ask first.", button "Set up call reasons" (to /dashboard/settings/calls).
- Empty Done: title "No finished messages", body "Messages you mark done move here."
- New vs seen vs done styling (teal start border only for new).
- Overdue pill after 24 hours.
- Loading and error: shared skeleton and error card.
**Data shown:** `messages`: id, caller_name, callback_phone, callback_email, body, urgency, status (new, seen, done), created_at, kind (order, appointment or none). Count for the pager.
**Design notes:**
- Uses t() for most text: an Arabic right-to-left version exists. Bulk bar, checkbox labels, kind labels and kind notes are English only.
- Checkboxes live inside each card but submit with the bulk form at the top (keep that relationship in any redesign).
- Cards are focusable (`tabIndex -1`) for the keyboard shortcuts; focus shows a teal ring.
- Caller text in its own direction; numbers left-to-right.

---

## Contacts (`/dashboard/contacts`)
**Purpose:** Everyone who called. The receptionist remembers names and greets returning callers by name. The team can search, tag, add notes, call, and mark people OK for AI calls.
**Who sees it / permissions:** Any member can view, search, call and use "Have Hajib call". Editing (name, notes, tags), the OK-for-AI-calls switch and removing a contact are owners and admins only; staff see the notes as read-only text instead.
**Layout today:** PageHeader, a search box (max width 28rem), an optional tag-filter line, then one white panel with divided rows, then the pager.
**Sections:**
1. Header: H1 "Contacts". Intro "Everyone who called. When a caller leaves their name, the receptionist remembers it and greets them by name next time."
2. Search: one search input (screen-reader label "Search contacts"), placeholder "Search by name or number". Submits on Enter. Matches name, or number when 3 or more digits are typed.
3. Tag filter line (when filtering by tag; English only): "Showing contacts tagged {tag}. Show everyone" ("Show everyone" is a link).
4. Contact row
   - Avatar; name as a link to the contact page (or "No name yet"); formatted number (mono); tag chips (grey rounded links that filter the list by that tag).
   - On sm and up, end-aligned small text: "1 call" / "{n} calls" and "last {date}" (e.g. "last Dec 9").
   - "Call" small button (opens the Dialer with this number).
   - Second line (indented under the name): teal pill "OK for AI calls" (tooltip shows the date it was set) when set, and "Have Hajib call" (default reason "Return a missed call") for valid international numbers.
   - Owners and admins: an "Edit" disclosure containing:
     - Inline form: name input (placeholder "Name", max 120), notes input (placeholder "Notes for your team", max 1000), tags input (placeholder "Tags, with commas", screen-reader label "Tags, separated by commas", max 330), "Save" small button ("Saving...").
     - "Mark OK for AI calls" or "Remove OK for AI calls" small button ("Saving..."), with help "Only mark people who agreed to be called by an AI assistant."
     - Red text link "Remove contact".
   - Staff: the notes text (if any) under the row.
5. Pager: "Page {n} of {pages}", "Newer" / "Older".
**Actions:**
- Search: reloads with `?q=`. Tag chip: reloads with `?tag=`.
- "Call": /dashboard/dialer?to={number}.
- "Have Hajib call": see Messages for the full form, results and errors.
- "Save": saves name, notes and tags (tags lower-cased, max 10 of up to 30 characters, extras dropped silently); page refreshes; no success message.
- "Mark OK for AI calls" / "Remove OK for AI calls": records consent with who and when; page refreshes.
- "Remove contact": deletes immediately, no confirmation, no message.
**States:**
- Empty: title "No contacts yet", body "People appear here after they call your receptionist.", button "Check your phone number" (to /dashboard/number).
- Search or tag with no results: title "No contacts match", body "Try a different name, number or tag.", button "Show everyone".
- Staff variant: no Edit disclosure; notes shown read-only.
- Loading and error: shared skeleton and error card.
**Data shown:** `callers`: id, e164, name, notes, tags, call_count, last_call_at (sorted newest first), ai_call_ok, ai_call_ok_at. Count for the pager.
**Design notes:**
- Uses t() for most text: an Arabic right-to-left version exists. The tag line, the empty-state texts and the tags field label and placeholder are English only in code.
- Inputs use auto direction so Arabic names type naturally.
- Destructive "Remove contact" has no confirmation today; a designer may want to add one, but flag it as new behaviour.

---

## Contact (`/dashboard/contacts/[id]`)
**Purpose:** One caller: who they are, what the team noted, and every call and message from their number.
**Who sees it / permissions:** Any member can view and call. Editing and removing: owners and admins only; staff see notes read-only.
**Layout today:** Single column with 32px gaps: back button, a header with large avatar and a "Call" button on the end, then sections "Name, notes and tags" (or "Notes"), "Calls", "Messages".
**Sections:**
1. Small button "All contacts".
2. Header: large avatar; H1 name or "No name yet"; formatted number (mono); line "{n} call(s), last on {date}. First seen {date}." (e.g. "3 calls, last on Dec 9, 3:42 PM. First seen Oct 2, 10:05 AM."); tag chips (links to the filtered list); Carbon button "Call" (`tel:` link).
3. "Name, notes and tags" (owners and admins). Intro "Only your team sees these. The receptionist greets returning callers by the name saved here."
   - Panel form: "Name" (max 120), "Notes" (textarea, 3 rows, max 1000), "Tags" (placeholder "vip, wholesale", help "Separate with commas. Up to 10 tags of up to 30 characters."), button "Save" ("Saving...").
   - Below the panel: red text link "Remove contact".
   - Staff instead see a "Notes" section with the notes in a panel (only if there are notes).
4. "Calls": intro "The 50 most recent calls from this number." (only when 50 are shown). Divided list, each row links to /dashboard/calls?id=...: date and time, length mm:ss or "In progress", summary clamped to 2 lines (or how it ended, or "No summary"), tag chips.
5. "Messages": list of cards, each with a status pill "New" (teal) / "Done" (grey) / "Seen" (grey), "Urgent" (red) if urgent, date and time, and the message body.
**Actions:**
- "All contacts": back.
- "Call": `tel:` link (note: this page calls from the user's own phone, unlike the list page which opens the Dialer).
- "Save": saves; page refreshes; no success message.
- "Remove contact": deletes immediately and returns to the contacts list; no confirmation.
**States:**
- Unknown id: 404.
- No calls: title "No calls saved", body "Calls from this number appear here once the receptionist answers them."
- No messages: title "No messages", body "This caller has not left a message with this number to call back.", button "Open messages".
- Staff variant (read-only notes, no form, no remove).
**Data shown:** `callers` row (e164, name, notes, tags, call_count, last_call_at, created_at); up to 50 `calls` from that number (started_at, duration_seconds, ended_reason, summary, tags); up to 50 `messages` whose callback phone matches (body, urgency, status, created_at). Browser tab title "Contact".
**Design notes:**
- This page does not use t(): it is English only today, even in Arabic mode (names and messages still show in their own direction).
- Dates on this page always use the English format.

---

## Search (`/dashboard/search`)
**Purpose:** One box to find a call, a message or a contact by name, number or words that were said.
**Who sees it / permissions:** Any member.
**Layout today:** PageHeader, a search input (max width 36rem, autofocused), then up to three result sections in this order: Contacts, Calls, Messages, each a white panel with divided rows.
**Sections:**
1. Header: H1 "Search". Intro "Find a call, a message or a contact by name, number or words that were said."
2. Search box: input (screen-reader label "Search", placeholder "Name, number or a word from the call"), submits on Enter; at least two letters or numbers.
3. "Contacts" (intro "Showing the 10 newest of {n}." when more than 10): rows link to the contact page: avatar, name or "No name yet", formatted number.
4. "Calls" (same intro rule): rows link to /dashboard/calls?id=...: caller (formatted number or "Unknown caller"), date and time, summary clamped to 2 lines (or how it ended, or "No summary").
5. "Messages" (same intro rule): rows (not links): caller name or formatted number or "Unknown caller", date and time, body clamped to 2 lines. Under the panel a link "Open messages".
**Actions:**
- Enter in the box: reloads with `?q=`.
- Rows: open the contact or the call.
- "Open messages": to /dashboard/messages.
- Reachable from anywhere in Calls and Messages with the "/" key.
**States:**
- Nothing typed: just the box.
- Too short or only symbols: "Type at least two letters or numbers."
- No results: title "Nothing found", body "No call summary, message or contact matches. Try a shorter word or part of the number."
- Sections without matches are hidden.
**Data shown:** up to 10 newest matches each: `calls` (summary text or caller number containing the digits), `messages` (body, caller name or callback phone), `callers` (name, notes or number); plus total counts for "Showing the 10 newest of {n}." Numbers match when 3 or more digits are typed.
**Design notes:**
- English only today (no t()), including in Arabic mode; inputs and results use auto direction.
- The input is autofocused; keep it as the first thing on the page.

---

## Dialer (`/dashboard/dialer`)
**Purpose:** Call people from the business number in the browser (team calls), or ask Hajib (the AI receptionist) to call someone back. Also shows the last 20 outbound calls.
**Who sees it / permissions:** Any member (owner, admin, staff) can place team calls and Hajib calls; the server refuses other roles with "Your role cannot place calls."
**Layout today:** PageHeader; an info Notice when outbound calling is off; a two-column grid on lg (Dialer panel, Have Hajib call panel; stacked on smaller screens); then "Recent outbound calls" as a panel list.
**Sections:**
1. Header: H1 "Dialer". Intro: "Call people from your business number, {number}. They see your business number, not your own phone. Calls are not recorded." or, with no number, "Connect a business phone number first. Calls always go out from it."
2. Off notice (info, when outbound is not switched on): "Outbound calling is switched off for now. Nothing is dialed: each try is listed below as not dialed. It is turned on once the line for outgoing calls is set up and tested."
3. Dialer panel (max width 24rem inside)
   - Idle:
     - "Number to call": large mono tel input, left-to-right, placeholder "Full number, such as +966 50 123 4567" (prefilled from `?to=`).
     - "Or pick a contact" select (when contacts exist): first option "Choose a contact", then "{name} ({number})" or "{number}" for up to 200 recent callers. Choosing fills the number.
     - Keypad: 3 x 4 grid of quiet 48px buttons 1 2 3 / 4 5 6 / 7 8 9 / * 0 # (always left-to-right). Tapping appends a digit (max 20).
     - Buttons: "Call" (Carbon; disabled while the number is empty) and a backspace button "⌫" (screen-reader "Delete the last digit").
   - In a call: a Carbon status card (live region): the formatted number (mono), a dot plus status "Calling..." / "Dialing..." / "Ringing..." / "Connected" (pulsing teal dot when connected) / "Call ended", and a timer m:ss (label "Call time", counts talk time only).
     - Buttons: red "Hang up", "Mute" / "Unmute" (pressed state; disabled while starting), and when connected "Keypad" / "Hide keypad" (shows the keypad to send tones).
   - Result line: "Call ended after {m:ss}." or "Nobody answered." (neutral), "Not dialed: outbound calling is switched off." (red), or an error from the outbound error list (see Messages, Have Hajib call errors), red.
   - Under the dialer (small): "Calls go out between 9 in the morning and 8 in the evening in your time zone, up to 100 team calls a day. Numbers on your blocked list are never called."
4. "Have Hajib call" panel
   - H2 "Have Hajib call". Text: "Hajib calls the number for you, says it is an AI assistant calling for your business, keeps to the reason you pick and can take a message. It only calls people who called you before or who you marked OK for AI calls, up to 20 calls a day."
   - With `?to=`: the formatted number (mono) and the "Have Hajib call" button and form (see Messages).
   - Without: "To have Hajib call someone, press Have Hajib call on a contact or on a message."
5. "Recent outbound calls" (last 20)
   - Each row: contact name or formatted number; small line "{Team call | Hajib call} · {Dec 9, 3:42 PM}"; a status pill on the end:
     - "Answered" (green), "Left a voicemail" (grey), "Asked not to be called" (amber), "Line busy" (amber), "No answer" (grey), "Declined" (amber), "Could not dial" (red), "Not dialed, outbound off" (grey), "Waiting to dial" (teal), "Dialing" (teal).
   - Empty: "No outbound calls yet."
**Actions:**
- "Call": validates the number ("That does not look like a phone number. Use the full number with the country code."), asks for the microphone, asks the server to ring the number from the business line, then joins the call in the browser. When the other side hangs up or does not answer, the call ends and the list refreshes.
- "Hang up": ends the call and records the outcome and talk seconds. Closing the tab also ends the call.
- "Mute" / "Unmute", "Keypad" / "Hide keypad": in-call controls (keypad sends touch tones when connected).
- "Have Hajib call": queues an AI call (see Messages for form, results, errors).
**States:**
- No business number: header intro changes; calls are refused with "Connect a business phone number first. Calls always go out from it."
- Outbound off: info notice; attempts are logged as "Not dialed, outbound off".
- Call phases: idle, calling, dialing, ringing, connected, ended.
- Empty recent list text.
**Data shown:** first `phone_numbers.e164` (business number); up to 200 `callers` (e164, name) for the picker and for naming rows; last 20 `outbound_calls` (kind team or ai, to_e164, status, created_at). Talk time is counted in the browser from the moment the call is answered.
**Design notes:**
- Uses t(): an Arabic right-to-left version exists. The number field, keypad and timers stay left-to-right in Arabic.
- Phone-first: the keypad must be large and thumb-friendly; the in-call card is the focus while live.
- Status card is a polite live region so screen readers hear phase changes.

---

## Phone number (`/dashboard/number`)
**Purpose:** Get the organization's receptionist phone line (search, pick, confirm and buy a US local number), then show it with call-forwarding instructions.
**Who sees it / permissions:** Any member sees the number and the forwarding guide. Choosing, confirming or finishing a number: owners and admins only (staff see "Only an owner or admin of the organization can choose the number.").
**Layout today:** A stack of simple blocks under an H1 (no PageHeader intro). Which view shows depends on state, in this order: has a number; a reserved order being finished; not allowed to buy; setup not open; not a manager; confirm a pick; search.
**Sections:**
View A: number connected
1. H1 "Phone number".
2. Success Notice after purchase (`?done=1`): "Your number is connected."
3. Panel: overline "Your receptionist line" and the number, big mono (30px).
4. Notes (max width 42rem, 14px grey):
   - If the phone service is live: "Calls to this number are answered by your receptionist once it is live. Until then, callers hear a short message that the line is not set up."
   - Otherwise: "The phone service is not switched on yet, so calls to this number are not answered. Nothing else is needed from you for that."
   - Always: "To keep your current number, turn on call forwarding from it to this line. Your phone company can set that up, often for after-hours calls only."
   - If not approved yet: "Approve your receptionist to start taking calls." ("Approve your receptionist" links to /dashboard/settings.)
5. Panel "Forward your existing number" (English only): intro "Dial these from the phone whose calls you want answered. A good start is forwarding only the calls you miss, so you still pick up when you can."
   - Group "AT&T, T-Mobile and most mobile carriers", note "Dial the code and press call. You hear a short tone or see a message when it is set." Table of label / code (code mono, left-to-right):
     - "Forward every call": `**21*{10 digits}#`
     - "Forward when you do not answer": `**61*{10 digits}#`
     - "Forward when you are on another call": `**67*{10 digits}#`
     - "Stop forwarding": `##21#`
   - Group "Verizon and most landlines", note "Dial the code, then wait for the line to ring or for a tone before you hang up.":
     - "Forward every call": `*72{10 digits}`
     - "Forward when you do not answer or are busy": `*71{10 digits}`
     - "Stop forwarding": `*73`
   - Footer note: "Codes differ between carriers and business phone systems. If a code does not work, ask your phone company to forward calls to {number}. Make a test call from another phone after you set it up."
View B: reserved, finishing
- H1 "Choose your phone number", any error Notice, amber Notice "{number} is reserved for you and we are finishing the connection.", and for managers a Carbon button "Finish connecting this number" (pending "Connecting...").
View C: cannot buy yet
- H1 "Choose your phone number". Pilot plan: info Notice "Your organization is on the pilot plan. Our team sets up your number with you." Otherwise: info Notice "A number is added once your subscription is active." and a Carbon button "Go to billing".
View D: setup not open
- H1 "Choose your phone number", Notice "Number setup is not open yet. Your subscription is active, and you will be able to choose a number here as soon as it opens."
View E: not a manager
- H1 "Choose your phone number", Notice "Only an owner or admin of the organization can choose the number."
View F: confirm a pick (`?confirm=+1...`)
- H1, then a panel (max width 36rem): "You picked", the number big mono, text "This becomes your organization's line and is included in your subscription. One number per organization, and it cannot be swapped from this page afterwards.", buttons "Confirm this number" (Carbon, pending "Setting up your number...") and "Pick a different one" (quiet, back to search).
View G: search
- H1 "Choose your phone number". Intro "Search for a local number. Callers dial it directly, or you forward your current line to it." Any error Notice.
- Form (GET): "Area code" (numeric, max 5, placeholder "317", 7rem wide), "State" (select: "Any" then US state codes), button "Search numbers" (quiet).
- Errors (red Notice): "An area code is three digits, like 317." / "Too many searches. Wait a few minutes, then try again." / "The number search is not responding. Try again in a moment."
- No results (info Notice): "No numbers are available for that search right now. Try a neighboring area code, or search by state only."
- Results panel: each row the number (mono, medium) and "{city}, {state}", with a quiet "Choose" button (goes to View F).
**Actions:**
- "Search numbers": reloads with `?area=&state=` (rate limited).
- "Choose": opens the confirm view.
- "Confirm this number" / "Finish connecting this number": buys and connects the number on the server; redirects to `/dashboard/number?done=1` (View A with "Your number is connected.") or `?error=<code>` showing the FormError text: role, feature_off, rate, disabled, invalid_number, billing, has_number, platform_limit, carrier_failed, wiring_pending, unexpected (texts in the Shared building blocks section).
- "Pick a different one": back to search. "Go to billing": to /dashboard/billing. "Approve your receptionist": to /dashboard/settings.
**States:** Views A to G above; success notice; error notices; search errors; no results.
**Data shown:** the organization's number (`phone_numbers`), any open number order (e164), billing plan and status (whether a number may be bought: active subscription or trial, never pilot), platform switches (number setup open, voice service live), approval status (`published`), search results (display number, locality, region).
**Design notes:**
- Uses t() for most text: an Arabic right-to-left version exists. The forwarding guide is English only and US-specific.
- Numbers and dial codes are always left-to-right monospace; codes must be easy to read and copy.
- The purchase is a money action: keep the explicit confirm step.

---

## Plan and billing (`/dashboard/billing`)
**Purpose:** See the plan or trial, subscribe, manage the card, invoices and cancellation in Stripe, and see minutes used this period.
**Who sees it / permissions:** Any member sees status and usage. Subscribing and opening the billing portal: owners and admins only.
**Layout today:** Narrow column (max 2xl, 42rem): H1, optional error Notice, one subscription panel (or a pilot Notice), then the usage panel.
**Sections:**
1. H1 "Billing". Error Notice from `?error=` (role, rate, billing_closed, failed).
2. Pilot plan: info Notice "Your organization is on the pilot plan. There is nothing to pay here."
3. Active free trial panel:
   - Overline "Subscription", title "Free trial".
   - "{days} days and {calls} of {limit} calls left, until {date}. Calls stop being answered when either runs out, unless you subscribe." (date like "December 23, 2026"; the "until" part only when there is an end date).
   - If a price is configured: "After the trial: {amount} per {interval}." (interval "day", "week", "month" or "year").
   - Managers with billing open: Carbon button "Subscribe now" (pending "Opening checkout...").
4. Otherwise, subscription panel:
   - Overline "Subscription"; title: "Free trial ended" (trial over), or the status: "No subscription yet", "Payment not completed", "Payment was not completed", "Trial", "Active", "Payment is overdue", "Unpaid. Calls are not being answered.", "Canceled. Calls are not being answered.", "Paused. Calls are not being answered."
   - If a price exists: "{product}: {amount} per {interval}." (product defaults to "HAJIB.AI receptionist").
   - If a period end exists: "Renews on {date}." or "Ends on {date}." (when set to cancel).
   - Past due: amber Notice "The last payment did not go through. Update your card to keep your line answered."
   - Staff: "Only an owner or admin can change billing."
   - Managers who need to subscribe: "Subscribe" (Carbon, pending "Opening checkout..."), or if billing is not open, Notice "Billing is not open yet. Nothing is charged until it is."
   - Managers with a Stripe customer: quiet button "Manage card, invoices and cancellation" (pending "Opening...").
5. Usage panel "Minutes this period" (only when usage can be read):
   - Overline "Minutes this period"; title "{used} of {allow} included minutes" or "{used} minutes" (no cap).
   - "{start} to {end}." plus, if some calls have no length yet, "1 call is not counted yet because the length was not recorded." / "{n} calls are not counted yet because the length was not recorded."
   - Capped: a progress bar (label "Included minutes used"): Carbon under 80%, amber at 80% to 99%, red at 100%. No cap: "No minute allowance applies to your plan right now."
   - The usage notice under it (same as Home):
     - 80% (amber): "Your receptionist has used {used} of your {allow} included minutes this period." then either "Calls keep being answered as usual past the limit." or "At the limit, calls are still answered, but the receptionist only says the line is limited and offers to take a message." then "The allowance renews on {date}."
     - 100% (red): "Your receptionist has used all {allow} included minutes this period ({used} used)." then either "Calls are still answered as usual." or "Calls are still answered, but the receptionist says the line is limited, offers to take a message and keeps calls short." then "The allowance renews on {date}." and, in the limited case, "Contact us to raise your allowance."
**Actions:**
- "Subscribe now" / "Subscribe": opens Stripe Checkout (redirect away). Errors come back as `?error=role`, `rate` or `billing_closed` ("Billing is not open yet. You have not been charged."). If no checkout is needed, returns to this page silently.
- "Manage card, invoices and cancellation": opens the Stripe customer portal (redirect away); errors `role` or `billing_closed`.
**States:** pilot; active trial; ended trial; each subscription status; past due warning; billing not open; staff read-only; usage capped vs uncapped; usage ok / warning / over; usage panel hidden when it cannot be read. The shell's red trial bar also appears above this page when the trial has ended.
**Data shown:** `billing_accounts` (plan, status, current_period_end, cancel_at_period_end, stripe_customer_id, trial_ends_at, trial_call_limit); trial days left and calls left (calls used counted from calls); Stripe price (amount label, interval, product name); usage from the database: period start and end, used minutes (seconds rounded up), allowance minutes, percent used, unfinished calls, at-limit behaviour (limited or continue).
**Design notes:**
- Uses t(): an Arabic right-to-left version exists. Dates in long format ("December 9, 2026").
- Statuses that stop calls must read as serious (they say "Calls are not being answered.").
- The progress bar is a real `progressbar` with min, max and current value.

---

## Notifications (`/dashboard/account/notifications`)
**Purpose:** Each person chooses which emails they personally get about calls, and whether they want a daily summary.
**Who sees it / permissions:** Any member; settings are per person (each teammate chooses their own).
**Layout today:** PageHeader, notices, then a single form with two Sections (a radio list panel and a checkbox panel) and a Save button. 40px vertical gaps.
**Sections:**
1. Header: H1 "Notifications". Intro "Choose the emails you get. These settings are yours alone; each teammate chooses their own."
2. Feedback: green "Saved." after saving; red "That did not save. Try again." on error.
3. Organization-off warning (amber, when call emails are switched off for the whole organization): "Call emails are switched off for the whole organization in Call handling, so none are sent until an owner or admin turns them back on."
4. "Call emails" (intro "Sent to {email}." or "Sent to your sign-in email."): a panel with three radio rows, each with a bold label and a hint:
   - "After every call": "A short email with who called, when, and what they wanted."
   - "Only calls tagged urgent": "Only when the receptionist tags a call as urgent."
   - "No call emails": "You still see every call in the dashboard."
5. "Daily summary" (intro "One email a day with the number of calls and urgent calls in the last 24 hours, and messages still waiting."): a panel with a checkbox "Send me the daily summary".
6. Button "Save" (Carbon, pending "Saving...").
**Actions:** "Save": stores the choice for this person and redirects back with "Saved." or "That did not save. Try again."
**States:** saved; error; organization-wide emails off warning. Default choice when never saved: "After every call" for owners and admins, "No call emails" for staff.
**Data shown:** this person's `notification_prefs` (call_email: every, urgent or none; daily_digest); organization `receptionist_configs.email_alerts`; the user's email.
**Design notes:**
- English only today (no t()).
- Radio rows are whole-row click targets (label wraps the input).
- Not to be confused with "Notifications" under Receptionist (who is told about new messages); both appear in the sidebar with the same label and bell icon.

---

## Your data (`/dashboard/account/data`)
**Purpose:** Download everything, choose how long calls and messages are kept, or delete the whole account.
**Who sees it / permissions:** Any member can open it. Download and retention: owners and admins. Delete and cancel deletion: the owner only.
**Layout today:** PageHeader, notices, three Sections ("Download everything", "How long to keep calls and messages", "Delete the account"), then a small "See account activity" button. 40px gaps.
**Sections:**
1. Header: H1 "Your data". Intro "Download everything, choose how long calls are kept, or delete the account."
2. Feedback notices:
   - Success (green): retention "Saved. The daily clean-up applies it from tonight."; deletion "Deletion requested. Your account and all its data will be deleted in 7 days unless you cancel."; kept "Deletion canceled. Nothing will be deleted."
   - Errors (red): role "Only an owner or admin can change this."; owner "Only the owner can delete the account."; days "Keep data for 30 to 3650 days, or keep everything."; name "Type the business name exactly as shown. Nothing was changed."; has_plan "Cancel your plan on the Plan and billing page first. Deleting data does not stop a subscription."; has_number "Your phone number must be released first. Contact us and we will release it, then you can delete the account."; failed "That did not work. Try again."
3. Pending deletion warning (amber, when deletion was requested): "This account and all its data will be deleted on {date, e.g. December 16, 2026}." followed by " You can cancel until then below." (owner) or " Only the owner can cancel." (others).
4. "Download everything": intro "One zip file with a spreadsheet each for calls, messages, contacts, answers, opening hours, settings and activity." Managers: Carbon button "Download zip". Staff: "Only an owner or admin can download everything."
5. "How long to keep calls and messages": intro "Older calls and messages are deleted once a day. Contacts, answers and settings are kept."
   - Managers: panel with "Keep for" select ("Keep everything", "30 days", "90 days", "6 months", "1 year", "2 years", plus "{n} days" if a custom value is saved) and "Save" (pending "Saving...").
   - Staff: "Calls and messages are kept for {n} days." or "Everything is kept." then " Only an owner or admin can change this."
6. "Delete the account": intro "Deletes the organization, its calls, messages, contacts, answers and settings. You have 7 days to change your mind. Cancel your plan first; a phone number must be released by us first."
   - Not owner: "Only the owner can delete the account."
   - Owner, deletion pending: button "Cancel the deletion" (Carbon, pending "Saving...").
   - Owner, no deletion: a red-bordered panel: label "Type your business name to confirm: {org name}", a required text input, the danger button "Delete in 7 days" (pending "Saving..."), and small text "Download your data first if you want a copy. After 7 days it cannot be brought back."
7. Small button "See account activity" (to /dashboard/account/activity).
**Actions:**
- "Download zip": downloads hajib-export-{date}.zip (server refuses non-managers with "Only an owner or admin can download everything.", or "Export is turned off for this account.", or "The export could not be made. Try again.").
- "Save" (retention): saves, redirects back with the retention success or an error.
- "Delete in 7 days": requires the exact business name typed; schedules deletion in 7 days; redirects with the deletion success or an error (name, has_plan, has_number, owner, failed).
- "Cancel the deletion": cancels; redirects with "Deletion canceled. Nothing will be deleted."
**States:** manager vs staff vs owner variants; pending deletion warning; success and error notices.
**Data shown:** `org_data_settings.retention_days` (null means keep everything) and `deletion_requested_at` (deletion date = requested + 7 days); the organization name.
**Design notes:**
- English only today (no t()); the deletion date is always in English format.
- The only red danger button in the customer dashboard lives here. Keep the type-the-name confirmation and the 7-day grace explanation.
- Sidebar highlights "Your data" on this page and on Activity.

---

## Activity (`/dashboard/account/activity`)
**Purpose:** An audit log of who changed what in the account (settings, hours, answers, contacts, data, and actions by HAJIB staff). Calls and messages are not listed.
**Who sees it / permissions:** Owners and admins only. Staff see a locked empty state.
**Layout today:** PageHeader, then one white panel with divided rows (14px), then an "Older" button for paging.
**Sections:**
1. Header: H1 "Activity". Intro "Who changed what in this account, newest first. Calls and messages are not listed here."
2. Log rows: the action in plain words (medium), then "by you" / "by a teammate" / "by Hajib staff" (grey), and the date and time on the end (e.g. "Dec 9, 2026, 3:42 PM").
   - Action texts: "Created the account", "Asked to delete the account", "Canceled the account deletion", "Approved the receptionist and went live", "Took the receptionist offline", "Changed receptionist settings" (with a list, e.g. "Changed receptionist settings: greeting, voice, time zone"; field names: greeting, business name, time zone, voice, personality, speaking speed, webhook, after-hours greeting, transcripts, call length limit, silence limit, goodbye), "Changed opening hours", "Changed the service menu", "Added an answer", "Approved an answer", "Edited an answer", "Removed an answer", "Edited a contact", "Removed a contact", "Changed how long calls and messages are kept: {n} days" or "...: keep everything", "Hajib staff extended the trial", "Hajib staff changed the plan", "Hajib staff paused the account", "Hajib staff turned the account back on", "Hajib staff changed which features are on", "Hajib staff viewed your settings to help with support". Unknown actions show their code with dots and underscores as spaces.
3. "Older" small button (when the page holds 50 rows) loads the next 50.
**Actions:** "Older": loads older entries (`?before={id}`). "Back to newest" (in the empty state when paged past the end).
**States:**
- Staff: H1 "Activity" and empty state title "Owners and admins only", body "Ask the owner of this account if you need to see who changed what."
- Load error: title "Activity could not be loaded", body "Try again in a moment."
- Empty: title "No activity yet" (or "No older activity" with button "Back to newest" when paging), body "Changes to settings, hours, answers and contacts appear here."
**Data shown:** `org_activity` rows: id, created_at, action, who (staff or customer), actor_user_id (compared to the current user), detail (fields list or retention days). 50 per page.
**Design notes:**
- English only today (no t()); dates always English format.
- Reached from a small button at the bottom of Your data; not in the sidebar on its own (Your data stays highlighted).

---

## Notes and gaps found while reading

- English-only pages and areas (no Arabic yet even in Arabic mode): Contact detail, Search, Account Notifications, Your data, Activity; plus the Calls filter form, Home "This week" panel and three checklist steps, the Messages bulk bar and kind labels, the Contacts tag line and empty states, the forwarding guide, "Open on its own page", "Print or save as PDF", the reply-wait line, the keyboard shortcut hint and the Pager words ("Page {n} of {pages}", "Newer", "Older").
- Destructive actions without a confirmation step today: "Remove contact" (list and detail) and the per-message status changes. Account deletion is the only confirmed destructive action.
- Two sidebar items are both labelled "Notifications" with the same bell icon (Receptionist group: who is told about new messages; Account group: your own emails).
- Page titles differ from sidebar labels in two places: sidebar "Plan and billing" vs page H1 "Billing"; sidebar "Phone number" vs H1 "Choose your phone number" before a number exists.


---

# Part B. Receptionist setup, settings, onboarding and sign-in


Source: `apps/dashboard` (Next.js App Router). All text below is the English text the user sees. Keys from `lib/i18n/messages.ts` are resolved to their `en` value. Text written as `{like this}` is filled from data at run time.

General conventions that apply to every page in this part of the app:

- **Roles.** An organization member is `owner`, `admin` or `staff` (`member` is shown as "Staff"). "Managers" below means owners and admins (`canManage`). Team invitations and removals are owner only.
- **Language.** Pages that call `t()` have a full Arabic right-to-left version (the dictionary `ar` in `lib/i18n/messages.ts`, `dir="rtl"`). Strings that are written inline in the code (noted per page as "English only") stay English even when the dashboard is in Arabic. User-typed text fields use `dir="auto"`; phone numbers, emails, URLs and time zones are forced left-to-right (`dir="ltr"` or wrapped in Unicode isolate marks).
- **Form feedback.** Most forms are plain server actions that redirect back to the page with `?error=<code>` or `?saved=<code>` in the address. The page then shows a banner at the top: a red "bad" notice (`role="alert"`) for errors, a green "ok" notice (`role="status"`) for saved. The full maps are in the "Shared message maps" section at the end. Forms that do not redirect with a code simply refresh in place with no message.
- **Pending state.** Every submit button is a `SubmitButton`: while the form sends, all buttons in that form are disabled and only the pressed one swaps its label to the pending text listed below.
- **Pills.** Small status pills in five tones: `idle` (grey), `live` (teal, with a dot), `success` (green), `warning` (amber), `danger` (red).
- **Read-only users.** Staff see the same pages but every form is hidden; they see data as plain text or lists.

---

## Receptionist shared header and tabs (all of `/dashboard/settings/*`)

**Purpose:** The common frame around every Receptionist settings page (Greeting and voice, Hours, Call handling, Services and prices, Staff, Smart features, Notifications, Team). Shows whether the receptionist is a draft, live, or approved but not answering, and offers a browser test call.
**Who sees it / permissions:** Everyone in the organization. The test call button appears for everyone when available.
**Layout today:** `PageHeader` with an H1, a status pill next to the title, one line of explanation under it, and an action area on the right (test call button). Under the header, a horizontal tab row (`ReceptionistTabs`) that is shown only below the `lg` breakpoint; on wide screens the left sidebar lists the same pages under the "Receptionist" group instead. The tab row scrolls horizontally on phones (no scrollbar), inside a light grey rounded track; the current tab is a white raised chip with `aria-current="page"`. The Knowledge page (`/dashboard/knowledge`) is not inside this layout but renders the same tab row itself.
**Sections:**
- H1: "Receptionist" followed by one pill:
  - Not published: pill idle "Draft".
  - Published and the voice service is live: pill live (teal dot) "Live".
  - Published but the voice service is not switched on: pill warning "Approved, not answering yet".
- Line under the title: "Callers only hear what you approved." followed by one of:
  - Not published: "Nothing is answered until you approve and go live."
  - Live: "Your receptionist is answering calls."
  - Approved, service off: "The phone service is not switched on yet, so calls to your number are not answered."
- Tab row (`aria-label` "Receptionist pages"), in this order: "Greeting and voice", "Knowledge", "Hours", "Call handling", "Services and prices", "Staff", "Smart features", "Notifications", "Team". ("Services and prices" has no dictionary entry, so it stays English in Arabic.)
**Actions:**
- "Test it in your browser" (opens the in-browser test call, see "Test call dialog" below). Shown only when web test calls are configured on the platform and a greeting exists.
**States:** Draft / Live / Approved not answering, as above. Test call button absent when the platform has no web test calls or there is no greeting yet.
**Data shown:** `receptionist_configs.published`, `receptionist_configs.greeting` (only to decide whether the test button shows), platform flag `voiceServiceLive`.
**Design notes:** The word "Live" must only appear when the phone service really answers, not merely when approved. Uses `t()`, so an Arabic RTL version exists.

### Test call dialog (component `test-call.tsx`, used in the header)

**Purpose:** Talk to your own receptionist in the browser with the microphone, before or after going live. Test calls are not logged and do not count toward the trial.
**Who sees it / permissions:** Anyone who sees the header button.
**Layout today:** A trigger button (dark carbon button with a microphone icon; a dark variant exists with teal background). Pressing it asks for the microphone, then opens a full-screen modal: bottom sheet on phones (rounded top corners), centered card on `sm` and up, dark carbon background with white text, max width ~448px, max height 92vh. Inside: top row with a status dot and title on the left and a timer on the right; a large animated teal "voice orb" with five bars that move when the receptionist is speaking; a status line; a hint; a scrolling transcript of chat bubbles (your lines right-aligned white bubbles, receptionist lines left-aligned translucent bubbles, last 30 lines kept); bottom row with a round mute button and a red pill "End call" button. Respects the bottom safe area.
**Sections:**
- Trigger label: "Test it in your browser" (in the header). Default label elsewhere: "Talk to it now". While starting: "Connecting...".
- Dialog `aria-label` and top-left title: "Test call". Dot pulses teal while the call is on.
- Timer: template `{m}:{ss} / {limit}:00` (limit from the server, default 5 minutes), `aria-label` "Call time". Always left-to-right.
- Status line (one of): "Calling your receptionist..." (starting or connecting), "Receptionist is talking", "Thinking...", "You are muted", "Listening, go ahead".
- Hint: "Speak like a caller would. Try booking, hours or a question about your business."
- Transcript list `aria-label` "What was said", `aria-live="polite"`.
- Mute button screen-reader label: "Mute" / "Unmute" (`aria-pressed`). Icon crosses out when muted.
- End button: "End call".
**Actions:**
- Start: requests microphone, then POSTs `/api/test-call`, joins a LiveKit room. The call ends automatically at the time limit or when the agent leaves.
- End call: disconnects; under the trigger shows "Test call ended. Nothing was logged."
**States:** Errors shown as a line under the trigger (`role="status"`):
- "Test calls are not switched on yet."
- "Your session ended. Sign in again."
- "Write a greeting first, then try again."
- "You have used today's 20 test calls. Try again tomorrow."
- "The voice service did not answer. Try again in a minute." (also the fallback for any unknown error)
- "Allow the microphone in your browser, then try again."
**Data shown:** Live transcript text only. Nothing stored.
**Design notes:** Focus moves to "End call" when the call starts. Timer and orb are forced LTR. Uses `translator(locale)`, Arabic version exists. Keep "Nothing was logged" reassurance.

---

## Greeting and voice (`/dashboard/settings`)

**Purpose:** What callers hear first (the greeting), how the receptionist talks (personality, speed, example), the voice, and a short description of the business. This is also where the owner approves and takes the receptionist live or offline.
**Who sees it / permissions:** Owners and admins edit. Staff see read-only text and the note "Only an owner or admin of the organization can change these settings." at the bottom.
**Layout today:** Inside the shared Receptionist header. Four stacked sections with generous spacing (Greeting, Personality, Voice, About your business). Each section has an H2 and one intro line. Persona cards are a 3-column grid on `sm` and up, one column on phones. Voice cards are a 2-column grid on `sm` and up. Feedback banners appear above all sections.
**Sections:**
1. **"Greeting"** (`#greeting`)
   - Intro: "Spoken at the start of every call. It must tell callers they are speaking with an AI assistant."
   - Textarea (screen-reader label "Greeting"), 3 rows, required, max 500 characters, `dir="auto"`. Server also requires at least 10 characters and a disclosure word (AI, artificial intelligence, automated assistant, virtual assistant, or the Arabic equivalents).
   - Buttons depend on state (see Actions).
   - Read-only view: the greeting text in a bordered panel.
2. **"Personality"** (`#persona`)
   - Intro: "How the receptionist talks with callers. The rules on safety and facts never change."
   - Radio cards (legend "Personality", visually hidden), each with name, note and an italic sample in quotes:
     - "Warm front desk": "Friendly and helpful. Acknowledges, answers, asks one thing at a time." Sample: "Of course, I can help with that. What name is the order under?" (default)
     - "Sales rep": "Listens first, asks what you need, how many and by when, then books a callback." Sample: "Fifty cases, got it. When would you need them by?"
     - "Masjid office": "Gentle and respectful. Replies to salaam, uses insha'Allah, never gives rulings." Sample: "Wa alaykum as-salam. The first Jumuah is at one thirty, insha'Allah."
   - Radio group legend "Talking speed": "Slower", "Normal" (default), "Faster".
   - Textarea label "Your own example, optional"; helper "A few lines showing how you like calls to sound. Used for style only, never as facts."; placeholder (two lines) "Caller: Do you deliver?" / "Receptionist: We do! Whereabouts are you located?"; 4 rows; max 1500 characters.
   - Button "Save personality".
   - Read-only view: the persona name only (for example "Warm front desk").
3. **"Voice"** (`#voice`)
   - Intro: "The voice callers hear. Press play to hear a sample in English or Arabic, then save the one you like."
   - Radio cards (legend "Voice", hidden), each with name, description and two sample buttons. The 15 voices in order:
     - Jacqueline: "American, female, confident" (default)
     - Ashley: "American, female, warm and natural"
     - Olivia: "British, female, upbeat and friendly"
     - Robyn: "Australian, female, neutral and mature"
     - Blake: "American, male, energetic"
     - Edward: "American, male, fast and emphatic"
     - Sumayya: "Arabic voice, Standard Arabic, warm and welcoming"
     - Hamza: "Arabic voice, Standard Arabic, steady and trustworthy"
     - Rakan: "Saudi voice, Gulf Arabic, male, warm and friendly"
     - Lulwa: "Saudi voice, Gulf Arabic, female, cheerful and gentle"
     - Ara: "American, warm and friendly, Arabic set to Saudi"
     - Rex: "American, confident and clear, Arabic set to Saudi"
     - Astra: "American, female, chipper and upbeat"
     - Hannah: "American, conversational"
     - Adrian: "American, male, friendly and casual"
   - Sample buttons (component `voice-preview.tsx`): two small outlined buttons per voice, "▶ English" and "▶ عربي" (the Arabic label is always in Arabic script). While playing, the icon becomes "■". Screen-reader labels: "Play {name} in English", "Play {name} in Arabic", "Stop {name} in English", "Stop {name} in Arabic". Only one sample plays at a time across the page. If the audio file is missing, the buttons are replaced by the text "Sample not ready yet".
   - Button "Save voice".
   - Read-only view: the voice name only.
4. **"About your business"** (`#about`)
   - Intro: "A few sentences in your own words: what you do and who you serve. The receptionist uses this to describe you, so write only what is true."
   - Textarea (screen-reader label "About your business"), 4 rows, max 1200 characters, placeholder "We are a family-run wholesale distributor serving convenience stores across Indiana since 2012."
   - Button "Save description".
   - Read-only view: the text in a panel, or "No description yet."
**Actions:**
- Greeting form when the receptionist is a draft:
  - "Approve and go live" (accent button, pending "Going live..."): saves the greeting, publishes it and records who approved it. Redirect `/dashboard/settings?saved=live`, banner "Saved and approved. Callers hear this greeting."
  - "Save as draft" (quiet button, pending "Saving..."): saves and leaves it unpublished. Banner "Saved as a draft. Callers do not hear it until you approve it."
- Greeting form when already live:
  - "Save changes" (primary, pending "Saving..."): saves and keeps it live. Banner "Saved and approved. Callers hear this greeting."
  - "Take offline" (quiet, pending "Taking offline..."): saves and unpublishes. Banner "Saved as a draft. Callers do not hear it until you approve it."
  - Greeting error (too short, too long, or no AI disclosure): "The greeting must be a full sentence and tell callers they are speaking with an AI assistant."
- "Save personality" (pending "Saving..."): redirect `?saved=persona#persona`, banner "Personality saved. The next call uses it." Invalid choice or database error: "That did not save. Try again."
- "Save voice" (pending "Saving..."): redirect `?saved=voice#voice`, banner "Voice saved. The next call uses it." Invalid voice: "Pick a voice from the list."
- "Save description" (pending "Saving..."): redirect `?saved=about#about`, banner "Description saved."
- Any action by a non-manager: "Only an owner or admin of the organization can do that."
- Any database failure: "That did not save. Try again."
**States:** Draft vs live changes the greeting buttons (see above) and the header pill. If the organization has no settings record yet, the Personality, Voice and About forms are hidden (the read-only fallbacks show); the greeting form still works and creates the record on first save. Read-only for staff.
**Data shown:** `receptionist_configs.greeting, published, voice, about, persona, speaking_speed, style_examples`.
**Design notes:** The AI disclosure rule must stay visible near the greeting. Selected cards show a dark border (and a 1px ring for voices) and a visible focus outline. Voice sample buttons must not submit the form. Uses `t()`; Arabic RTL version exists. Persona and voice names stay as proper names.

---

## Knowledge (`/dashboard/knowledge`)

**Purpose:** Everything the receptionist may say about the business, with an approval step for every piece: unanswered caller questions, the business website, pasted notes, and hand-written question and answer pairs.
**Who sees it / permissions:** Everyone sees the content and approval status. Owners and admins see every form and button. Staff see lists only.
**Layout today:** Not inside the Receptionist header layout. Top: the Receptionist tab row (phones only), then an H1 and intro. Then four stacked sections (Questions callers asked, Your website, Notes, Answers) with large spacing. Website sources are bordered panels with a header bar and collapsible page rows (`<details>`).
**Sections:**
- **H1 "Knowledge"**. Intro template: "Everything your receptionist may say comes from here, and only the approved parts. Right now {approved} of {total} pieces are approved." (numbers in mono).
- An error banner at the top when `?error=` is present.
1. **"Questions callers asked"** (`#questions`)
   - Intro: "When a caller asks something that has no approved answer, the receptionist says it is not sure, offers to take a message, and the question lands here. Answer it once and the receptionist knows it from the next call."
   - One card per group of similar questions (up to 30 groups, from up to 200 open questions): the question text; a count "asked 1 time" or "asked {n} times"; if similar wordings were grouped: "Also asked as: "{q2}", "{q3}", ..." (up to five shown) then ", and {n} more" (English only).
   - Answer textarea (screen-reader label "Answer"), 2 rows, required, max 1000, placeholder "The answer you want callers to hear". Button "Save answer" (pending "Saving..."). Button "Not needed" (quiet, pending "Saving...").
   - Empty: panel with "Nothing waiting. New questions appear here after calls."
2. **"Your website"** (`#website`)
   - Intro: "Give the address and we read up to 8 pages of it: hours, location, services, prices, questions and answers. Nothing is used on a call until you approve it here."
   - After a read, a green notice: "We read 1 page. Look through the text below and approve what the receptionist may use." or "We read {n} pages. Look through the text below and approve what the receptionist may use."
   - Form: field "Website address" (LTR, required, max 300, placeholder "example.com"); button "Read my website" (pending "Reading your website..."); required checkbox "This is my organization's website."; small note "Reading takes up to half a minute. We follow the rules a site sets for robots."
   - Per website source panel header: site title; URL (mono, LTR); line "Read {date}. {done} of {total} pieces approved." followed by " Read again weekly." or " Weekly read is off." (English only); if the weekly read found a change, an amber line, one of (English only):
     - "Last weekly read failed: {problem}. What you approved before is still used." where problem is "the site could not be reached", "the site did not let us read it", "the site asks robots not to read it", "the address is no longer a web page", "almost no readable text was found", "the address is no longer valid", or "the site could not be read".
     - "Your website changed: {n} new or changed piece waits / pieces wait for your approval; {n} approved piece is / pieces are no longer on the site and was / were taken out."
   - Header buttons (managers): "Approve all", "Withdraw all", "Read again" (pending "Reading..."), "Stop weekly read" or "Read weekly" (pending "Saving...", English only), "Remove" (pending "Removing...").
   - Collapsible row per page of the site: page name and path (mono, LTR); pill "{done} of {total} approved" (green when all, grey when some, amber when none). Expanded: buttons "Approve this page", "Withdraw this page", then each piece: small heading (the piece title), the text, a pill "Approved" (green) or "Waiting for you" (amber), and buttons "Approve" or "Withdraw", and "Remove".
3. **"Notes"** (`#notes`)
   - Intro: "Paste anything callers ask about that is not on your website: a price list, a returns policy, directions, how ordering works."
   - Form: "Title" (required, max 120, placeholder "Returns policy"); "Text" (textarea 5 rows, required, max 40,000); buttons "Save and approve" (primary) and "Save as draft" (quiet), both pending "Saving...".
   - Per note: panel with the note title and a button "Remove note" (pending "Removing..."); the note is split into pieces, each shown as text + status pill + "Approve"/"Withdraw" + "Remove".
4. **"Answers"** (`#answers`)
   - Intro: "A question and the exact answer you want given. These are checked first, before your website and notes."
   - List of pieces with the question in bold, the answer, status pill and buttons.
   - Form: "Question" (required, max 300, placeholder "Where are you located?"); "Answer" (textarea 2 rows, required, max 1000, placeholder "The answer you want callers to hear"); buttons "Save and approve" and "Save as draft" (pending "Saving...").
**Actions:**
- "Save answer" on a caller question: creates an approved answer (writing it is the approval) and closes the question plus all grouped wordings. No banner; the list refreshes. Empty answer: "Write the answer before saving."
- "Not needed": dismisses the question group. No banner.
- "Read my website" / "Read again": reads up to 8 pages, stores everything unapproved, redirects `?read={pages}#website` with the green notice above. Errors (banner): "Tick the box to confirm this is your organization's website.", "This feature is turned off for your account. Contact us to turn it on.", "Too many attempts. Wait a few minutes, then try again.", "That does not look like a website address. Try something like example.com.", "We could not reach that website. Check the address and try again.", "That website did not let us read it. You can paste the text as a note instead.", "That website asks robots not to read it, so we did not. You can paste the text as a note instead.", "That address is a file, not a web page. Try the home page.", "We found almost no readable text there. Some sites only show text after loading. You can paste the text as a note instead.", "This organization has reached its knowledge limit. Remove a source or some pieces first.", "That did not save. Try again."
- Approve / Withdraw (piece, page, whole source): no banner, refresh in place.
- "Stop weekly read" / "Read weekly": redirect `#website`.
- "Remove" source or piece, "Remove note": refresh in place.
- Notes form: redirect `#notes`. Empty title or text: "A note needs a title and some text." Limit: knowledge limit message above.
- Answers form: refresh in place, no banner. (Empty fields are blocked by the browser.)
- Non-manager attempts: "Only an owner or admin of the organization can do that."
**States:** No open questions (empty panel). No website read yet (form only). No answers yet (form only, no empty text). Weekly read failure or change (amber line). Read-only for staff (no forms or buttons, pills still shown). Feature off for website import (error banner).
**Data shown:** `knowledge_gaps` (open, question, times), `knowledge_sources` (website and note: title, url, refreshed_at formatted "Mon D, YYYY", auto_refresh, last_change), `knowledge_items` (question, answer, approved, source page, source id; up to 600).
**Design notes:** The approval model is the core trust message: nothing is used until approved, and the counts "{approved} of {total}" must stay prominent. Every button works without JavaScript (one small form each). Uses `t()`; Arabic RTL version exists (with English-only exceptions noted). In Arabic the "asked n times" count is not monospaced.

---

## Hours (`/dashboard/settings/hours`)

**Purpose:** Weekly opening hours in the organization's time zone, dated closures and special days, and one-tap holiday closures.
**Who sees it / permissions:** Owners and admins edit. Staff see the week and the closures list; the Holidays section is hidden for staff.
**Layout today:** Inside the Receptionist header. Three sections: weekly hours, closures, holidays. The week is a bordered list with one row per day (day name in a fixed-width column, then time-range chips). Forms are inline rows that wrap on narrow screens. The time zone change is hidden inside a disclosure link.
**Sections:**
1. **"Opening hours"** (`#week`)
   - Intro template: "Times are in {zone}. With no hours listed, the receptionist tells callers it is not sure rather than guess." The zone is shown in mono LTR, or "no time zone yet".
   - Disclosure link "Change time zone" opens: select "Time zone" (every IANA zone, underscores shown as spaces, for example "America/New York"; starts on the saved zone) and button "Save time zone".
   - Day rows: "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday". Each shows chips "{opens} to {closes}" (24-hour HH:MM, mono). A chip also shows its schedule label (for example "Office") when there is more than one schedule or the label is not "Office". Each chip has a small "×" remove button labelled "Remove {day} {opens} to {closes}". Days with no ranges show "Closed".
   - Add form: "Day" (select of the seven days), "Opens" (time, default 09:00, required), "Closes" (time, default 17:00, required), "What is open" (text, max 40, placeholder "Office"; empty means "Office"), button "Add hours".
2. **"Closures and special days"** (`#closures`)
   - Intro: "A holiday, a short day, a stock count. On that date this replaces the regular hours, and callers are told."
   - List rows: date formatted like "Thu, Dec 25, 2026", then ": closed all day" or ": open {opens} to {closes}", then optional "({schedule label}, {reason})", then optional line "Greeting that day: {greeting}". Each row has "Remove". Past days (before yesterday UTC) are not listed.
   - Empty: "No special days coming up."
   - Add form (in a panel): "Date" (date picker, earliest yesterday, required); "That day" select with "Closed all day" / "Open special hours"; "Opens" (default 09:00); "Closes" (default 13:00); "Applies to" select ("Everything" plus each schedule label) shown only when there is more than one schedule; "Reason, optional" (max 120, placeholder "Holiday"); full-width "Greeting that day, optional" (max 500, placeholder "Eid Mubarak! We are closed today. I can take a message."); helper "Opens and closes are used only for special hours."; button "Add day".
3. **"Holidays"** (`#holidays`, managers only, English only)
   - Intro: "Tick the days you close and add them in one go. Islamic dates follow the Umm al-Qura calendar and are estimates: check them against your local announcement and change a day above if it moves."
   - Checkbox grid (2 columns on `sm` and up) of up to 24 upcoming holidays this year and next, each: name, optional " (estimated)", optional " (already closed)" (checkbox disabled), and the date on the right in mono. Names: "New Year's Day", "Martin Luther King Jr. Day", "Presidents' Day", "Memorial Day", "Juneteenth", "Independence Day", "Labor Day", "Columbus Day", "Veterans Day", "Thanksgiving Day", "Christmas Day", "Eid al-Fitr", "Day of Arafah", "Eid al-Adha", "Islamic New Year".
   - Button "Add ticked holidays" (pending "Adding...").
**Actions:**
- "Save time zone" (pending "Saving..."): banner "Time zone saved." Invalid: "Pick a time zone from the list."
- "Add hours" (pending "Adding..."): adds a range, returns with no banner. Invalid or opening not before closing: "Check the day and times. Opening must be before closing."
- "×" remove range: removes it, no banner.
- "Add day" (pending "Adding..."): replaces any existing entry for the same date and schedule. Bad date or bad special times: "Check the date. For special hours, opening must be before closing." Database error: "That did not save. Try again."
- "Remove" closure (pending "Removing..."): no banner.
- "Add ticked holidays": each becomes a closed-all-day entry for every schedule, with the note "{holiday name}" or "{holiday name} (estimated date)". Banner "Holidays added as closed days. Check the Islamic dates against your local announcement." None ticked: "Tick at least one holiday."
- Non-manager: "Only an owner or admin of the organization can do that."
**States:** No time zone (intro says "no time zone yet"). No hours (every day "Closed"). No closures (empty line). Single vs multiple schedules (labels and "Applies to" appear only with multiple). Holidays already closed are disabled. Staff: no forms, no remove buttons, no Holidays section, no "Change time zone".
**Data shown:** `receptionist_configs.timezone`; `hours_windows` (label, weekday 0 = Monday, opens, closes) ordered by day and time; `schedule_exceptions` (on_date, label, closed, opens, closes, note, greeting) from yesterday on.
**Design notes:** Time zone correctness is important (wrong zone gives callers wrong answers). Islamic dates must be labelled as estimates. Weekday 0 is Monday. Uses `t()` (Arabic RTL version exists) except the Holidays section, which is English only. Remove buttons need their descriptive accessible labels.

---

## Call handling (`/dashboard/settings/calls`)

**Purpose:** How calls start and end, language, words to listen for, the reasons people call (what to ask), blocked numbers, call summary emails, and a webhook for Zapier or Make.
**Who sees it / permissions:** Owners and admins edit. Staff see the call reasons list, the blocked numbers list, and one line about transcripts; the email and webhook sections show only their heading and intro.
**Layout today:** Inside the Receptionist header. Five sections. Call handling is one form in a bordered panel (max width ~2xl). Reasons and blocked numbers are bordered lists with an inline add form underneath.
**Sections:**
1. **"Call handling"** (`#handling`)
   - Intro: "How calls start and end, and what is kept afterwards."
   - Checkbox "Keep transcripts and summaries" with helper: "Each call shows what was said and a short summary. Callers hear "This call is transcribed." Audio is not recorded."
   - "Greeting while closed, optional" (text, max 500, placeholder "Thank you for calling. We are closed right now, but I can answer questions and take a message."), helper "Used outside your opening hours. It must still say callers are speaking with an AI assistant."
   - "Language" select (English only): "English and Arabic, following the caller" (value both), "Always English", "Always Arabic".
   - "Words callers say, optional" (English only): textarea 2 rows, max 1000, placeholder "Product names, staff names, street names. One per line or separated by commas.", helper "Helps the receptionist hear names it would not expect. Your business name and contact names are included already. The first 20 are used."
   - "Goodbye" (text, max 300, placeholder "Thank you for calling. Goodbye.").
   - Two-column on `sm`: "End the call after silence (seconds)" (number 10 to 300, default 30), helper "It asks "Are you still there?" first."; "Longest call (minutes)" (number 2 to 60, default 15), helper "A warning is given one minute before."
   - Button "Save call handling".
   - Read-only line: "Transcripts are on." or "Transcripts are off."
2. **"Call reasons"** (`#reasons`)
   - Intro: "Why people call and what the receptionist should ask each time. It asks the questions one at a time, then takes a message with the answers."
   - List: reason title (bold) and its instructions; "Remove" per row (managers).
   - Empty: "No call reasons yet. Add the two or three things people call about most, like a booking or a price question."
   - Add form: "Reason" (required, max 80, placeholder "Nikah booking"), "What to ask" (required, max 1000, placeholder "Ask for both names, the preferred date and a callback number."), button "Add reason". Limit 20 reasons.
3. **"Blocked numbers"** (`#blocked`)
   - Intro: "Calls from these numbers are dropped without an answer and do not count toward your calls."
   - List: number formatted like "(317) 555-0100" (mono, LTR), optional " ({note})", button "Unblock".
   - Empty: "No blocked numbers."
   - Add form: "Phone number" (LTR, required, placeholder "(317) 555-0100"), "Note, optional" (max 120, placeholder "Spam"), button "Block".
4. **"Email after each call"** (`#emails`)
   - Intro: "A short email to the owners and admins after every call: who called, the summary, tags and a link to the call."
   - Pill "On" (green) or "Off" (grey), button "Turn off" or "Turn on". If the platform cannot send email: "Email sending is not switched on for the platform yet."
5. **"Send calls to Zapier, Make or your own system"** (`#integrations`)
   - Intro: "After each call, a summary is sent to this web address: caller, length, tags, ended reason and the summary."
   - Field "Web address (https)" (URL, LTR, max 500, placeholder "https://hooks.zapier.com/hooks/catch/..."), helper "In Zapier, choose "Webhooks by Zapier", then "Catch Hook", and paste its address here. Leave empty to turn it off." Button "Save".
**Actions:**
- "Save call handling" (pending "Saving..."): banner "Call handling saved." Out-of-range numbers: "Silence must be 10 to 300 seconds and the call length 2 to 60 minutes." Failure: "That did not save. Try again."
- "Add reason" (pending "Adding..."): no banner. Missing fields: "Give the call reason a name and say what to ask." Over the limit: "You have the most call reasons allowed (20). Remove one first."
- "Remove" reason (pending "Removing..."): no banner.
- "Block" (pending "Blocking..."): no banner (a duplicate is silently accepted). Bad number: "That does not look like a phone number. Type it with the area code, or starting with +."
- "Unblock" (pending "Unblocking..."): no banner.
- "Turn on" / "Turn off" email (pending "Saving..."): banner "Saved. You get an email after each call." or "Saved. Call emails are off." Redirects to `#emails`.
- Webhook "Save" (pending "Saving..."): banner "Saved. Each call from now on is sent to this address." Not https or invalid: "Use a full https address, like the one Zapier or Make gives you." Feature not allowed: "This feature is turned off for your account. Contact us to turn it on." Redirects to `#integrations`.
- Non-manager: "Only an owner or admin of the organization can do that."
**States:** No settings record yet (handling, email and webhook forms hidden). Emails on/off. Platform email not configured (helper line). Empty reasons, empty blocked list. Staff read-only.
**Data shown:** `receptionist_configs.transcripts_enabled, silence_seconds, max_call_minutes, goodbye, after_hours_greeting, webhook_url, email_alerts, languages, vocabulary`; `call_reasons` (title, instructions, by position); `blocked_numbers` (e164 formatted, note, newest first).
**Design notes:** Keep "Audio is not recorded" and the AI disclosure rule for the closed greeting. Phone numbers and URLs are LTR. Uses `t()`; Arabic RTL version exists, except "Language" and "Words callers say" fields, which are English only.

---

## Services and prices (`/dashboard/settings/menu`)

**Purpose:** The services or menu items callers can ask the price of. Prices are read exactly as written; no totals are calculated.
**Who sees it / permissions:** Owners and admins edit each row inline. Staff see a plain list.
**Layout today:** Inside the Receptionist header. One section. Managers see each service as an inline editable row (name, price, description, "Offered" checkbox, Save, Remove) that wraps on narrow screens. An add form below. English only (no `t()`), even in Arabic mode; the page title is "Services and prices".
**Sections:**
- **"Services and prices"** (`#services`)
  - Intro: "What callers can ask the price of. The receptionist reads a price exactly as you write it here and never adds up a total. Leave the price empty if it depends."
  - Manager row: name field (screen-reader label "Service", required, max 120), price field (label "Price", max 60, placeholder "Price"), description field (label "Description", max 300, placeholder "Description, optional"), checkbox "Offered", buttons "Save" (pending "Saving...") and "Remove".
  - Staff row: name, with " (not offered)" appended when inactive; description below; price on the right in mono, or "Not listed".
  - Empty: "No services yet. Without them, the receptionist says it is not sure of prices and offers to take a message."
  - Add form: "Service" (required, max 120, placeholder "Haircut"), "Price" (max 60, placeholder "$25"), "Description, optional" (max 300, placeholder "Includes a wash"), button "Add service" (pending "Adding...").
**Actions:**
- "Save" on a row: banner "Service saved." Invalid: "Give the service a name. Prices can be up to 60 characters, descriptions up to 300."
- "Remove" on a row: removes immediately, no confirmation, no banner (no pending text).
- "Add service": no banner. Invalid: same "Give the service a name..." message. Over 200: "You have the most services allowed (200). Remove one first."
- Failure: "That did not save. Try again." Non-manager: "Only an owner or admin of the organization can do that."
**States:** Empty list; offered vs not offered; read-only for staff.
**Data shown:** `services` (name, price as free text, description, active), ordered by position then name.
**Design notes:** Price is free text (for example "$25", "from $40"), not a number. English only today; an Arabic version would need new keys. "Remove" has no undo.

---

## Smart features (`/dashboard/settings/smart`)

**Purpose:** The distinctive features, one card each with one clear switch: a test call to your own phone, always-on safety behaviours, live listen and take over, morning briefing email, revenue estimate, phone orders and prayer times.
**Who sees it / permissions:** Owners and admins switch and edit. Staff see the cards and their status pills only, and in the test call card the line "Ask an owner or admin to run a test call."
**Layout today:** Inside the Receptionist header. A vertical stack of bordered cards. Each card: H2 title on the left, status pill on the right, intro paragraph, then controls.
**Sections (cards in order):**
1. **"Have your receptionist call you"** (`#callme`, English only)
   - Intro: "Hear exactly what a caller hears. Your receptionist rings your phone from your business number and talks to you like a customer. Up to 5 test calls a day, 3 minutes each, not added to your calls."
   - Component `call-me.tsx`: field "Your phone number" (tel, required, placeholder "(317) 555-0101"), button "Call my phone" (shows "Calling..." while sending).
2. **"Always honest about being an AI"** (`#honest`), pill live "Always on". Intro: "Your receptionist tells callers it is an AI assistant in its first sentence, and never pretends to be a person. If your greeting does not already say so, it adds a short line. Callers trust it more when they know up front." No controls.
3. **"Calm with upset callers"** (`#upset`), pill live "Always on". Intro: "When a caller is upset or wants a refund, the receptionist stops selling, apologizes once, lets them explain, and promises nothing it cannot keep. It takes the details as an urgent message tagged Upset caller, and you get the email right away." No controls.
4. **"Listen live and take over"** (`#listen`), pill "On"/"Off". Intro: "See calls as they happen on Home. Tap Listen to hear the call, or Take over to step in yourself: the receptionist says it is connecting the caller to the team and hands over. While this is on, callers hear that the call may be monitored." Button "Turn on" (primary) or "Turn off" (quiet).
5. **"Morning briefing"** (`#briefing`), pill "On"/"Off". Intro: "Each morning after 7, an email with yesterday's calls, leads, orders and upset callers, and everyone still waiting for a call back." plus, if platform email is not set up, " Email sending is not switched on for the platform yet." Button "Turn on"/"Turn off".
6. **"What HAJIB earns you"** (`#revenue`), pill "Set" (green, when both numbers exist) or "Not set". Intro: "Enter your own numbers and Home shows an estimate of the revenue from leads your receptionist caught: leads times your close rate times your average sale. It is always labeled an estimate." Fields "Average sale ($)" (decimal, placeholder "250", 0 to 100,000; "$" and commas allowed) and "Leads that buy (%)" (number 0 to 100, placeholder "30"). Button "Save".
7. **"Take phone orders"** (`#orders`), pill "On"/"Off". Intro: "For restaurants, shops, and distributors taking reorders from their customers. The receptionist checks items and prices against your approved knowledge, reads the order back, and saves it in Messages marked Order for your team to confirm. It never invents an item or a price." Checkbox "Take orders on the phone". Textarea "Notes for orders, optional" (3 rows, max 1500, placeholder "Pickup only. Orders are ready in about 20 minutes. No orders after 9 pm."), helper "Put your menu and prices in Knowledge so the receptionist can check them." Button "Save".
8. **"Prayer times for masjids"** (`#prayer`), pill showing the saved city (green) or "Not set". Intro: "Callers ask "when is Maghrib today?" all day. Enter your city and the receptionist answers with the calculated adhan times for any date, and points to your own schedule for iqama." plus, when the persona is not Masjid office, " Works with any personality, made for the Masjid one." Fields "City" (max 80, placeholder "Indianapolis"), "Country" (max 80, placeholder "United States"). Button "Save". Helper under the card (shown to everyone): "Leave the city empty to turn this off."
**Actions:**
- All switches and saves (pending "Saving..."): redirect to the card's anchor with banner "Saved. The next call uses it." Database failure: "That did not save. Try again." Revenue numbers out of range: "Enter a dollar amount up to 100,000 and a close rate from 0 to 100." Non-manager: "Only an owner or admin of the organization can do that."
- "Call my phone": POSTs `/api/test-call/phone`. Success line: "Your phone should ring in a few seconds. Answer it and talk like a customer would." Errors (inline, English only): "Enter a US or Canada number, like (317) 555-0101.", "Write a greeting first.", "Get a phone number first. Test calls come from your own number.", "You have used today's 5 test calls. Try again tomorrow.", "Only owners and admins can do this.", "Calling out is not switched on yet.", "The call did not go through. Try again in a minute." (also the fallback).
**States:** No settings record yet: the whole page is replaced by "Finish setting up your receptionist first." Each feature on/off; revenue set/not set; prayer set/not set; platform email off (extra sentence in Morning briefing). Staff: no controls.
**Data shown:** `receptionist_configs.live_listen, morning_briefing, orders_enabled, order_instructions, prayer_city, prayer_country, job_value_cents (shown as dollars), close_rate, persona`.
**Design notes:** Safety cards ("Always on") have no off switch and must read as guarantees. Revenue must always be called an estimate. Monitoring disclosure in Listen live must stay. Uses `t()` (Arabic RTL version exists) except the "Have your receptionist call you" card, which is English only.

---

## Staff (`/dashboard/settings/staff`)

**Purpose:** The people a caller can be transferred to, when each may receive transfers, a quick on/off for days off, recent transfer attempts, and a shortcut to Knowledge.
**Who sees it / permissions:** Owners and admins add, edit and remove. Staff see the list, pills and recent attempts.
**Layout today:** Inside the Receptionist header (browser title "Staff and knowledge"). Two sections. People list: each person is a row with name, role and number on one line, status pills on the right, and a control row beneath (manager only). Add form in a bordered panel. Recent attempts list. Then a Knowledge summary card.
**Sections:**
1. **"Reaching your staff"** (`#people`)
   - Intro depends on the platform transfer switch:
     - On: "When a caller asks for a person, the receptionist can connect them to someone below who is allowed to receive calls and is available right now. If nobody answers, it says so and takes a message, which you find under Messages."
     - Off: "Live transfer to a person is switched off for now. The receptionist takes a message with a callback number, and you find it under Messages. You can already choose below who may receive transferred calls once it is turned on."
   - Person row: "{name}" + optional " ({role})" + phone formatted like "(317) 555-0101" (mono, LTR). Pills: "Allowed to receive transfers during {schedule} hours" or "Allowed to receive transfers any time" (green), or "Not allowed to receive transfers" (grey); plus "Off for now" (amber) when switched off.
   - Manager controls per person: checkbox "May receive transferred calls" (disabled if no phone), select "When" with "Any time" and "During {schedule} hours" for each opening-hours schedule label, button "Save"; button "Turn off for now" or "Turn back on"; button "Remove".
   - Empty: "No one is listed yet."
   - Add form: "Name" (required, max 80, placeholder "Front desk"), "Role, optional" (max 80, placeholder "Office manager"), "Phone number" (tel, LTR, required, placeholder "(317) 555-0101"), button "Add person"; helper: "The receptionist never reads these numbers to callers and never dials a number a caller gives it. Only people you allow here can be connected, and only during the hours you choose."
   - "Recent transfer attempts" (H3, shown only when there are any, last 10): "{person name or "Removed contact"}" and "{outcome}, {date time}" (for example "Dec 9, 3:05 PM"). Outcomes: "Connected", "Line busy", "No answer", "Declined", "Could not dial", "Not dialed (transfer off)".
   - Link button "Open Messages" (to `/dashboard/messages`).
2. **"Knowledge"** (`#knowledge`)
   - Intro: "Answers, your website and notes live on their own page. The receptionist only uses what you approved."
   - Panel with two big mono numbers: "Approved" {count} and "Waiting for you" {count}; link button "Open Knowledge".
**Actions:**
- "Add person" (pending "Adding..."): new people start not allowed to receive transfers. Returns to `#people`, no banner. Bad name: "Give the person a name of up to 80 characters." Bad phone: "That does not look like a phone number. Type it with the area code, or starting with +."
- "Save" transfer rule (pending "Saving..."): no banner.
- "Turn off for now" / "Turn back on" (pending "Saving..."): no banner.
- "Remove" (pending "Removing..."): removes the person and their routing, no banner, no confirmation.
- Failure: "That did not save. Try again." Non-manager: "Only an owner or admin of the organization can do that."
**States:** Transfer switched off platform-wide (intro wording, attempts show "Not dialed (transfer off)"). Empty list. No attempts (section hidden). Person off for now. Person without phone (checkbox disabled). Staff read-only. Only errors are shown on this page (no "saved" banners), and the error banner sits inside the first section.
**Data shown:** `contacts` (display_name, role_label, phone_e164, approved, active), `routing_rules` (general intent, hours label per person), `hours_windows` labels, `transfer_attempts` (last 10), counts of approved and unapproved `knowledge_items`.
**Design notes:** Keep the safety copy about never reading numbers and never dialing caller-given numbers. Uses `t()`; Arabic RTL version exists.

---

## Notifications (`/dashboard/settings/notifications`)

**Purpose:** Who is told right away by email or text when a caller leaves a message, and a log of the last 10 notifications.
**Who sees it / permissions:** Owners and admins add, edit and remove recipients. Staff see the lists.
**Layout today:** Inside the Receptionist header (browser title "Notification settings"). Optional amber banner at top, then two sections: recipients list with inline controls and an add form; recent log.
**Sections:**
- Banner when real sending is off (amber): "Sending is switched off for now. New messages are still listed under Messages, and the log below shows what would have been sent."
1. **"Who is told about new messages"** (`#recipients`)
   - Intro: "When a caller leaves a message, these people get an email or a text with the caller's name, number, reason and a link to the message."
   - Row: channel "Email" or "Text"; address (phone numbers formatted and mono, LTR); pill "Off" (grey) when disabled, or "Urgent only" (amber). Manager controls: checkboxes "On" and "Urgent only", button "Save"; button "Remove".
   - Empty: "Nobody is told yet. New messages only appear under Messages until you add someone here."
   - Add form: select "How" with "Email" / "Text message"; field "Email address or mobile number" (required, max 254, LTR, placeholder "frontdesk@example.com or (317) 555-0100"); checkbox "Urgent only"; button "Add".
   - At the limit (10): "You have the most people allowed (10). Remove one to add another."
2. **"Recent notifications"** (`#log`)
   - Intro: "The last 10 notifications and what happened to each."
   - Row: address; on failure the error text below in small grey; status pill: "Waiting" (grey), "Sending" (grey), "Sent" (green), "Not sent (sending is off)" (amber), "Failed" (red); time like "Dec 9, 3:05 PM".
   - Empty: "No notifications yet."
**Actions:**
- "Add" (pending "Adding..."): banner "Notification settings saved." Errors: "That does not look like an email address.", "That does not look like a phone number. Type it with the area code, or starting with +.", "That person is already on the list.", "You have the most people allowed (10). Remove one first.", "That did not save. Try again."
- "Save" on a row (pending "Saving..."): banner "Notification settings saved."
- "Remove" (pending "Removing..."): no banner.
- Non-manager: "Only an owner or admin of the organization can do that."
**States:** Sending off platform-wide (banner and "Not sent" log entries). Empty recipients. At limit. Empty log. Staff read-only.
**Data shown:** `notification_recipients` (channel, address, enabled, urgent_only), `notification_outbox` (address, status, last_error, created_at).
**Design notes:** Uses `t()`; Arabic RTL version exists. Addresses always LTR.

---

## Team (`/dashboard/settings/team`)

**Purpose:** The people who can open this organization's dashboard, inviting staff by email, and managing open invitations.
**Who sees it / permissions:** Everyone sees the member list. Only owners can invite, resend, revoke and remove; admins and staff see the notice "Only an owner can invite or remove people." The last owner can never be removed (no Remove control shown).
**Layout today:** Inside the Receptionist header (browser title "Team"). Sections: People, Invite staff (panel), Open invitations. Remove uses an inline disclosure that reveals a confirm button. Invite and resend results appear under their forms without a page reload.
**Sections:**
1. **"People"** (`#members`)
   - Intro: "Staff see calls, messages and settings, and can mark messages handled. They cannot change settings, billing or the phone number, delete anything, or invite others."
   - Row: email (LTR; the user id in mono if no email), " (you)" for the current user, role pill "Owner", "Admin" or "Staff".
   - Owner control: red disclosure "Remove" reveals "Remove yourself?" (for yourself) or "They lose access right away." and a button "Confirm remove" (pending "Removing...").
2. **"Invite staff"** (`#invite`, owners)
   - Intro: "They get a sign-in link by email and join this organization the first time they sign in with that address. A person can belong to one organization."
   - Field "Email" (required, max 254, LTR, placeholder "name@example.com"), button "Invite as staff" (pending "Inviting...").
3. **"Open invitations"** (`#invites`, owners)
   - Row: email (LTR) then amber pill "Expired" or "works until {date}" (for example "Dec 16, 2026"); button "Revoke" (pending "Revoking..."); under it a "Resend" button (pending "Sending...").
   - Empty: "No open invitations."
**Actions:**
- "Invite as staff" / "Resend" (no redirect; result shown inline):
  - Sent (green): "Invitation emailed to {email}. The link works for 7 days."
  - Not emailed (amber), reason first then instructions: one of "Invitation emails are switched off on this site for now.", "Invitation emails are not set up on this site yet.", "This person already has an account, so the sign-up invitation email cannot be used.", "The email could not be sent.", followed by "Send this link to {email} yourself. It works for 7 days, once, and only for someone who signs in with that email address." and a read-only link field (label "Invitation link", mono, selects on focus) with a "Copy link" button that changes to "Copied".
  - Errors (red): "Only an owner of the organization can do that.", "Enter a valid email address.", "That is your own address. You are already on the team.", "Your team has the most people allowed (25, open invitations included). Remove someone or revoke an invitation first.", "This invitation was sent less than a minute ago. Wait a minute, then resend.", "That invitation is no longer open.", "That did not work. Try again."
  - Resend issues a fresh link and seven more days; the old link stops working.
- "Revoke": redirect `?done=revoked`, green "Invitation revoked. Its link no longer works." Errors via `?error=`.
- "Confirm remove": redirect `?done=removed`, green "Removed from the team. They can no longer open this dashboard." Removing yourself sends you to `/onboarding`. Last owner: "The last owner cannot be removed. Every organization keeps at least one owner." Not owner: "Only an owner of the organization can do that."
**States:** Owner vs non-owner. Last owner (no remove). Expired invitations. No open invitations. Email sending not available (link fallback).
**Data shown:** members (email, user id, role), invitations (email, expires_at).
**Design notes:** Role pills, emails LTR. Destructive remove needs the two-step confirm. Uses `t()`; Arabic RTL version exists.

---

## Onboarding (`/onboarding`)

**Purpose:** First-run setup that takes a new owner from account to a live receptionist: create the business, read the website, write the greeting and hours, subscribe, choose a number, approve and go live. Also where a signed-in person with a pending staff invitation can join a team.
**Who sees it / permissions:** Any signed-in user. Without an organization: the create form. With an organization: the step list; owners and admins can act; staff see "Only an owner or admin of the organization can finish setup." and all step buttons are disabled. Not signed in: redirect to `/login`.
**Layout today:** Its own shell (no dashboard sidebar): centered column max width ~2xl. Top bar: HAJIB.AI wordmark (link to `/`, `aria-label` "HAJIB.AI") on the left; on the right the user's email (hidden on phones) and a "Sign out" text button. Then a progress header: "Step {n} of 6: {step name}" on the left, "{done} of 6 done" (mono) on the right, and six thin bars (done = dark, current = mid grey, todo = light grey). Then the H1 and the content. With an organization, each step is a bordered card in an ordered list with a round number badge ("01" to "05", "✓" when done, "-" when skipped); only the current step is expanded and highlighted with a dark border; done or skipped steps show a one-line summary. English only (no `t()`), browser title "Set up your receptionist".
**Sections:**

*Progress step names (the six bars, in order):* "Your business", "Website", "Greeting and hours", "Subscription", "Phone number", "Go live". When all are done: "All steps done". Progress bar `aria-label` "Setup progress".

**A. No organization yet (step 1, "Your business")**
- Optional invitation block on top: for each open invitation for the user's confirmed email, a panel "You were invited to join {org name} as staff." with button "Join the team" (pending "Joining..."). Under them: "Or set up your own business below." Invitation errors (red): "That invitation has expired, was revoked or was already used. Ask the owner for a new one.", "That invitation is for a different email address.", "Your account already belongs to an organization.", "Your email address is not confirmed yet. Use the sign-in link from your email first."
- H1: "Start with your website"
- Intro: "Paste your website and we read it for your hours, services and common answers. You approve everything before a caller hears it."
- "Website, optional" (max 300, placeholder "example.com"), helper "No website? Leave it empty and add answers by hand later."
- "Business name" (required, 2 to 80 characters), helper "Callers hear this name."
- Two columns on `sm`: "Kind of business" select: "Clinic or medical office", "Restaurant or cafe", "Retail", "Wholesale or distribution", "Professional or home services", "Community or faith organization", "Something else" (default). "Time zone" select (all IANA zones, starts on the browser's zone).
- Button "Continue" (pending "Creating...").

**B. Organization exists**
- H1: "Set up {organization name}". Subline: "Nothing reaches a caller until the last step."
- Notices area (in order): form error; for non-managers "Only an owner or admin of the organization can finish setup."; after a website read (green) "We read 1 page. The answers we found wait for your approval in Knowledge." or "We read {n} pages. ..."; after paying, while waiting (amber) "Payment received. We are confirming it, which usually takes a few seconds. This page refreshes by itself." (auto refresh every 4 seconds, up to 8 times); when checkout was closed (grey) "Checkout was closed before paying. You have not been charged."
- **Step 01 "Your website"** (summary when closed: the site URL or title; if skipped: "Skipped. You can add it in Knowledge.")
  - "We read up to a few dozen pages of your site and turn them into answers. Nothing is used until you approve it. This takes up to a minute."
  - "Website address" (required, max 300, placeholder "example.com", prefilled from step A); required checkbox "This is my organization's website, and I may use its content."; button "Read my website" (pending "Reading your website..."); link "Skip, I have no website".
- **Step 02 "Greeting and hours"** (summary: the saved greeting)
  - "Greeting, spoken at the start of every call" textarea (3 rows, required, max 500), prefilled with "Thank you for calling {name}. I am an AI assistant. How can I help you?" or, for masjids, "Assalamu alaikum, thank you for calling {name}. I am an AI assistant. How can I help you?" Helper: "It must tell callers they are speaking with an AI assistant. Write it in the language most of your callers use."
  - Fieldset "Opening hours", helper "Optional here. You can set different hours per day afterwards." Day toggle chips "Mon" to "Sun" (Mon to Fri ticked by default); "Opens" (default 09:00), "Closes" (default 17:00).
  - Button "Save and continue" (pending "Saving...").
- **Step 03 "Subscription"** (summary: "Pilot plan, nothing to pay", or "Free trial: {days} days and {calls} calls left, no card needed", or "Active")
  - If a price is known: "{product name or "HAJIB.AI receptionist"}: **{amount}** per {interval}. Includes one local phone number."
  - If billing is ready: button "Continue to payment" (pending "Opening checkout..."), helper "You pay on Stripe's secure page and can cancel from your billing page."
  - Otherwise: notice "Billing is not open yet, so there is nothing to pay today. Your setup is saved, and this step opens as soon as billing does."
- **Step 04 "Phone number"** (summary: the number formatted)
  - "Pick a local number for callers to reach your receptionist. It is connected automatically." Link button "Choose your number" (to `/dashboard/number`).
- **Step 05 "Approve and go live"** (summary: "Live" if the voice service is on, otherwise "Approved")
  - "Before you approve, check the answers callers ask for most. You can do it now or after going live, and only approved answers are ever used."
  - Button "Approve and go live" (accent, pending "Going live..."); link button "Check knowledge first" (to `/dashboard/knowledge`).
- Footer:
  - All done and service live (green): "Setup is complete. Calls to {number or "your number"} are answered by your receptionist." plus button "Open your dashboard".
  - All done, service off (amber): "Your side of setup is complete. Calls to {number or "your number"} are not answered yet, because the phone service is not switched on." plus "Open your dashboard".
  - Not done: text link "Finish later and open the dashboard".
**Actions:**
- "Continue" (create organization): redirects to `/onboarding` (with `?site=` carrying the typed website). Errors (English): "New signups are paused right now. Please check back soon.", "This account already belongs to an organization.", "Check the name and time zone, then try again.", "That did not save. Try again."
- "Join the team": joins and goes to `/dashboard`; failures return here with the invitation error codes above.
- "Read my website": back to `/onboarding?read={pages}`. Errors are the same website errors as on Knowledge (site_mine, site_address, site_unreachable, site_refused, site_robots, site_not_a_page, site_empty, feature_off, rate, knowledge_full, failed). A website error keeps the website step open.
- "Skip, I have no website": `/onboarding?skip=1`.
- "Save and continue": saves the greeting as a draft (not published) and, only if no hours exist yet, creates "Office" hours for the ticked days. Back to `/onboarding`. Greeting error: "The greeting must be a full sentence and tell callers they are speaking with an AI assistant."
- "Continue to payment": goes to Stripe checkout. Errors: "Only an owner or admin of the organization can do that.", "Too many attempts. Wait a few minutes, then try again.", "Billing is not open yet. You have not been charged." Returning sets `paid=1` (waiting notice) or `paid=0` (closed notice).
- "Approve and go live": publishes; back to `/onboarding`. Fails with the greeting error if the saved greeting lacks AI disclosure.
**States:** No organization vs organization; pending invitations; current step (website, basics, plan, number, live, done); website skipped; waiting for payment; checkout closed; pilot plan; trial; billing not open; non-manager (buttons disabled); service live vs not.
**Data shown:** user email; organization name and business type; first website source (url, title); setup status (greeting, plan or trial days and calls left, number, published); plan price (product name, amount, interval).
**Design notes:** Keep step order: website, greeting and hours, subscription, phone number, approve and go live. Keep "Nothing reaches a caller until the last step." and the AI disclosure rule. Note the numbering mismatch today: the progress bar counts 6 steps (business creation is step 1) while the cards are numbered 01 to 05. Steps have screen-reader suffixes "(done)", "(current step)", "(skipped)", "(not started)" and `aria-current="step"`. English only today.

---

## Sign in (`/login`) and Create your account (`/signup`)

**Purpose:** Passwordless sign-in and sign-up by emailed magic link. One shared component (`auth-card.tsx`) with two modes.
**Who sees it / permissions:** Anyone. The link creates an account if new (unless signups are closed, in which case only existing accounts and invited emails receive a link; the reply is the same either way).
**Layout today:** Centered narrow column (max width ~md). HAJIB.AI wordmark at the top (link to `/`, `aria-label` "HAJIB.AI"), then one bordered card, then a line below the card linking to the other mode. English only, browser titles "Sign in" and "Create your account".
**Sections:**
- H1: "Sign in" / "Create your account".
- Intro: sign in "Enter your email and we send you a sign-in link."; sign up "Enter your work email. We send a link that signs you in, with no password to remember."
- Field "Email" (type email, required, placeholder "you@example.com").
- Button "Email me a sign-in link" (full width, pending "Sending...").
- After sending, the form is replaced by a green status box: "Check your email for the sign-in link. Open it on this device."
- Below the card: sign in "New to HAJIB.AI? " + link "Create an account"; sign up "Already set up? " + link "Sign in".
**Actions:**
- Send link: redirects to the same page with `?sent=1`. The emailed link opens `/auth/callback`, then `/dashboard` (or the invitation page). Errors (red text under the card content, `role="alert"`):
  - "Enter a valid email address."
  - "A link was already sent to this address in the last minute. Check your inbox and spam folder. You can ask for a new one in a minute."
  - "The link could not be sent. Try again in a moment." (also the fallback)
  - "That sign-in link has expired or was already used. Request a new one." (when an emailed link fails)
  - "You were signed out of the admin panel after a period without activity. Sign in again."
**States:** Default form; sent; error.
**Data shown:** None.
**Design notes:** No passwords anywhere. Reply must not reveal whether an account exists. English only today.

---

## Join your team (`/invite?token=...`)

**Purpose:** Where a staff invitation link leads: sign in with the invited email, then join the organization.
**Who sees it / permissions:** Anyone with the link. Joining requires being signed in with the invited, confirmed email and not already belonging to an organization.
**Layout today:** Same centered card shell as sign-in: wordmark, one card with an H1 and body, then the line "Not expecting this? " + link "Go to the home page". The shell sets `lang` and `dir` from the chosen language.
**Sections (one card, depending on state):**
- Bad token: H1 "This link is not valid"; body "Check that the whole link was copied, or ask the owner for a new invitation."
- Not signed in: H1 "Join your team"; body "Sign in with the email address this invitation was sent to. We email you a link that brings you back here."; field "Email" (LTR, required, placeholder "you@example.com"); button "Email me a sign-in link" (pending "Sending..."); after sending, green box "Check your email for the sign-in link. Open it on this device."
- Invitation not open: H1 "This invitation cannot be used"; body "This invitation has expired, was revoked or was already used. Ask the owner for a new one."; button "Go to the dashboard".
- Signed in with another email: H1 "Wrong email address"; body "You are signed in as {email}. This invitation is for a different email address. Sign out, then sign in with the address it was sent to."; button "Sign out" (pending "Signing out...").
- Already in an organization: H1 "Already on a team"; body "Your account already belongs to an organization. A person can belong to one organization."; button "Go to the dashboard".
- Ready: H1 "Join {organization name}"; body "You were invited as staff. You will see calls, messages and settings, and can mark messages handled."; button "Join the team" (pending "Joining...").
**Actions:**
- "Email me a sign-in link": back to this page with `sent=1`. Errors: "Enter a valid email address.", "A link was already sent to this address in the last minute. Check your inbox and spam folder.", "That did not work. Try again in a moment."
- "Join the team": joins and redirects to `/dashboard`. Failures return with `error=`: "This invitation has expired, was revoked or was already used. Ask the owner for a new one.", "This invitation is for a different email address. Sign out, then sign in with the address it was sent to.", "Your account already belongs to an organization. A person can belong to one organization.", "Your email address is not confirmed yet. Use the sign-in link from your email first.", "That did not work. Try again in a moment."
- "Sign out": signs out and goes to `/`.
**States:** The six cards above plus sent and error.
**Data shown:** Organization name, signed-in email.
**Design notes:** Uses `t()`; Arabic RTL version exists. Emails forced LTR.

---

## Shared message maps (`components/notice.tsx`)

`FormError` shows a red notice from `?error=<code>`; unknown codes fall back to "That did not save. Try again." In Arabic, codes with an Arabic text use it, otherwise English. `SavedNote` shows a green notice from `?saved=<code>`; unknown codes show nothing.

Errors relevant to these pages:
- role: "Only an owner or admin of the organization can do that."
- rate: "Too many attempts. Wait a few minutes, then try again."
- numbers: "Enter a dollar amount up to 100,000 and a close rate from 0 to 100."
- webhook: "Use a full https address, like the one Zapier or Make gives you."
- limits: "Silence must be 10 to 300 seconds and the call length 2 to 60 minutes."
- number: "That does not look like a phone number. Type it with the area code, or starting with +."
- email: "That does not look like an email address."
- recipient_exists: "That person is already on the list."
- recipients_full: "You have the most people allowed (10). Remove one first."
- reason: "Give the call reason a name and say what to ask."
- contact: "Give the person a name of up to 80 characters."
- reason_full: "You have the most call reasons allowed (20). Remove one first."
- holiday: "Tick at least one holiday."
- service: "Give the service a name. Prices can be up to 60 characters, descriptions up to 300."
- service_full: "You have the most services allowed (200). Remove one first."
- input: "Check the name and time zone, then try again."
- exists: "This account already belongs to an organization."
- failed: "That did not save. Try again."
- feature_off: "This feature is turned off for your account. Contact us to turn it on."
- signups_closed: "New signups are paused right now. Please check back soon."
- greeting: "The greeting must be a full sentence and tell callers they are speaking with an AI assistant."
- hours: "Check the day and times. Opening must be before closing."
- date: "Check the date. For special hours, opening must be before closing."
- timezone: "Pick a time zone from the list."
- site_mine: "Tick the box to confirm this is your organization's website."
- site_address: "That does not look like a website address. Try something like example.com."
- site_unreachable: "We could not reach that website. Check the address and try again."
- site_refused: "That website did not let us read it. You can paste the text as a note instead."
- site_robots: "That website asks robots not to read it, so we did not. You can paste the text as a note instead."
- site_not_a_page: "That address is a file, not a web page. Try the home page."
- site_empty: "We found almost no readable text there. Some sites only show text after loading. You can paste the text as a note instead."
- knowledge_full: "This organization has reached its knowledge limit. Remove a source or some pieces first."
- note: "A note needs a title and some text."
- answer: "Write the answer before saving."
- voice: "Pick a voice from the list."
- billing_closed: "Billing is not open yet. You have not been charged."
- (Also defined, used by the phone number page: disabled, invalid_number, billing, has_number, platform_limit, carrier_failed, wiring_pending, unexpected.)

Saved notes:
- live: "Saved and approved. Callers hear this greeting."
- draft: "Saved as a draft. Callers do not hear it until you approve it."
- voice: "Voice saved. The next call uses it."
- persona: "Personality saved. The next call uses it."
- webhook: "Saved. Each call from now on is sent to this address."
- about: "Description saved."
- timezone: "Time zone saved."
- handling: "Call handling saved."
- service: "Service saved."
- holidays: "Holidays added as closed days. Check the Islamic dates against your local announcement."
- recipient: "Notification settings saved."
- smart: "Saved. The next call uses it."
- emails_on: "Saved. You get an email after each call."
- emails_off: "Saved. Call emails are off."

Notice tones: ok (green, `role="status"`), warn (amber), bad (red, `role="alert"`), info (white with border).


---

# Part C. Super admin panel


Source: the code in `apps/dashboard` (Next.js 16 App Router). Everything below is read from the code as it is today. Text in quotes is verbatim. `{x}` marks a value filled in at runtime. Nothing here is a proposal; it records what exists so the redesign keeps every string, rule and state.

General rules that hold on every admin page:

- Anyone who is not a platform admin gets a plain Next.js "not found" page for every `/admin` route and every admin action, so the panel never admits it exists (`requireAdmin()` in `lib/server/admin.ts`). The layout guard is repeated in every page and every action.
- All dates and day boundaries are UTC. Long timestamps render as e.g. "Dec 9, 2026, 3:04 PM UTC" (`when()`); a missing timestamp renders as "never" (in `form-bits`) or "none" (in the organization page's own `when()`). Short dates render as "Dec 9, 2026" (`day()`), missing as "none".
- Numbers come only from the database, Stripe or Twilio, or from rates the owner typed in. When a source is missing or fails, the page prints the reason instead of a number. Do not design any number that has no source.
- Form results come back through the address bar (`?done=...` or `?error=...`) after a server redirect, and show as a green "ok" Notice or a red "bad" Notice at a fixed place on the page. There are no toasts and no client-side validation beyond HTML `required`, `min`, `max`, `minLength`, `maxLength`.
- Submit buttons are `SubmitButton`: disabled while the form is sending, label swaps to the pending text.
- Notice tones (`components/notice.tsx`): "ok" (success green), "warn" (warning amber), "bad" (danger red, `role="alert"`), "info" (white with neutral border).

---

## Admin roles and permissions

Roles live in `lib/core/admin-tools.ts` (`AdminRole`, `STAFF_ROLES`, `CAPS`). Every role may open and look at every admin page. What a role may change is a set of capabilities.

| Role | Label shown | How someone gets it | Description shown in Settings (verbatim) | Capabilities |
|---|---|---|---|---|
| owner | "Owner" | Email listed in the server setting `PLATFORM_ADMIN_EMAILS`. Can only be changed on the server. | (not in the staff list; shown with an "Owner" pill) | crm, support, account, settings, export, admins |
| staff | "Staff" | Added by an owner in Settings (default role for a new admin is staff, database default) | "Everything except adding or removing admins" | crm, support, account, settings, export |
| support | "Support" | Owner sets the role | "CRM, notes and sign-in help; no account, billing or platform changes" | crm, support |
| readonly | "Read only" | Owner sets the role. Also the fallback when a stored role value is unknown. | "Sees the panel, changes nothing" | none |

Capabilities (code comment, verbatim meaning):

- `crm`: "CRM cards, notes, tasks and notes on users" (save CRM card, add timeline note or task, mark task done, bulk edit stage or sales owner, add staff note on a user).
- `support`: "disable a login, make a sign-in link". Also required to open the read-only customer settings view (`/admin/orgs/[id]/settings`).
- `account`: "trial, plan, status and feature switches on an organization" (Extend trial, Pilot or trial, Suspend or Reactivate, Features).
- `settings`: "platform settings" (Settings form) and the cost rates on `/admin/costs`.
- `export`: "CSV downloads" (Export CSV, Usage CSV).
- `admins`: "add, remove and change staff (owners only)".

Role banner (shown by the layout above every page's content):

- Read only: "You have read-only access. You can look at everything here, but forms will not save." (info tone: light blue box, info text colour, 13px)
- Support: "You have support access: CRM, notes and sign-in help. Account, billing and platform changes need staff or an owner."
- Owner and staff: no banner.

How limits are enforced: forms are still drawn for every role (except where noted per page). The action re-checks the role on submit and redirects back with `?error=role`, which shows "Your staff role does not allow this change. Ask an owner. Nothing was changed." Admin add, remove and role change redirect with `?error=owner_only` instead: "Only an owner named in PLATFORM_ADMIN_EMAILS can add or remove admins."

Places where the UI hides controls by role today:

- Organizations list: the "Pick" checkbox column and the "Bulk edit ticked" control only appear with `crm`.
- Settings: "Change role", "Remove" and the "Add a staff admin" form only appear for owners; others see "Only an owner can add or remove admins."
- Costs: rate edit forms only appear with `settings`; others see a read-only list and "Your staff role can view rates but not change them."
- Read-only customer settings view: without `support` the page shows only the title and "Your staff role does not include support. Ask an owner."

Rate limits (`RATE_LIMITS`, counted from the caller's own audit events; fails open if the log cannot be read):

- 30 staff changes a minute (any audit action starting `admin.`).
- 10 CSV downloads an hour (`admin.orgs_exported`, `admin.usage_exported`).
- Over the limit, forms redirect with `?error=rate`: "Too many changes in a short time. Wait a minute and try again. Nothing was changed." The CSV routes and the sign-in link form return the text: "Too many changes in a short time. At most 30 a minute and 10 downloads an hour." (CSV: HTTP 429; role refusal on CSV: HTTP 403 with "Your staff role does not allow this change. Ask an owner.")

Permission gaps found in the code (keep in mind, do not design around them silently):

- The two minute-cap forms (organization "Cap and limit behavior" and the per-plan "Included minutes per plan" on Status) use `requirePlatformAdmin()`, not the role gate. Today any admin, including Read only and Support, can save them, and they are not rate limited. This contradicts the read-only banner.
- The page-level role check is not applied to the Staff actions or Features forms: they render for everyone and fail on submit for roles without `account`.

---

## Shell

Files: `app/admin/layout.tsx`, `components/admin/shell.tsx`, `components/admin/shell-client.tsx`, `components/admin/icons.tsx`.

**Layout today**

- Page background: soft grey `#f6f7f9`. Desktop (lg, 1024px and up): two columns, a 248px dark sidebar (`bg-carbon`, sticky, full height) and the content column. Content is centred, max width 1280px, padding 20px (32px on lg), 32px top, 64px bottom.
- Sticky top bar (64px, translucent grey with backdrop blur, bottom border) over the content column.
- Mobile and tablet (below lg): no sidebar. The top bar shows the compact Hajib mark with a dark "Admin" chip, the search box, and the "My dashboard" button. Under it, the nav becomes a single horizontally scrolling row of all items (no group labels), active item as a dark pill.
- The role banner (see above) sits at the top of the content area, above the page.

**Sidebar (desktop)**

- Header row: Hajib compact mark (white) + "Hajib" wordmark, linked to `/admin` with aria-label "Platform admin", then a small uppercase chip "Admin" (white 8% fill, ring).
- Nav (`aria-label="Admin sections"`), groups in this order:
  - (no group label) "Overview" (`/admin`, icon overview, exact match only)
  - Group label "Customers" (uppercase, 11px, letter-spaced, neutral-500): "Organizations" (`/admin/orgs`, icon orgs), "Needs attention" (`/admin/health`, icon health), "CRM" (`/admin/crm`, icon crm), "Users" (`/admin/users`, icon users)
  - Group label "Platform": "Costs and margin" (`/admin/costs`, icon money), "Activity" (`/admin/activity`, icon activity), "Status" (`/admin/status`, icon status), "Settings" (`/admin/settings`, icon settings)
- Active item: white 9% fill, white text, teal icon, 2px teal bar on the leading edge, `aria-current="page"`. An item is active on its own route and any sub-route (so `/admin/orgs/123` lights "Organizations").
- Footer:
  - Stripe mode badge (only when a Stripe secret key is set): label "Stripe" on the left, on the right a dot and "Live mode" (teal) or "Test mode" (warning amber). Mode is read from the key prefix (`_test_` or `_live_`).
  - User card: round teal avatar with the first letter of the signed-in email (upper case), the email (or "Signed in" if none), the role label under it ("Owner", "Staff", "Support", "Read only"), and an exit icon button linking to `/dashboard` with title and aria-label "Back to my dashboard".

**Top bar**

- Search (`role="search"`): input with a search icon, placeholder and aria-label "Search organizations", max 100 characters, a keyboard hint chip "Ctrl K" (hidden below sm). Pressing Ctrl K or Cmd K anywhere, or "/" when not typing in a field, focuses and selects the box. Submitting goes to `/admin/orgs?q={query}` (or `/admin/orgs` when empty). It searches organizations by name, slug, id or phone number (see Organizations).
- Right side: on screens below lg and only in Stripe test mode, an amber chip "Stripe test mode" (hidden below sm). Then a white button "My dashboard" (text hidden below sm) with an arrow icon, linking to `/dashboard`, aria-label "My dashboard".

**Icons** (`icons.tsx`): one line-icon set on a 24 unit grid, 1.6 stroke: overview, orgs, users, crm, health, activity, status, settings, search, back, arrow, up, down, money, phone, spark, alert, check, calendar, exit, external.

**Design primitives** (`components/admin/kit.tsx`), used by Overview, Organizations, Organization, Costs. The other pages still use older plain styles (`components/ui`) and should be brought to the same kit:

- `PageHeader`: optional back link (back icon + label), optional eyebrow, title (26px semibold), description (14px, max width 2xl), actions on the right.
- `Card`: rounded 2xl white card with a soft shadow; optional header row with title (15px semibold), description (13px), and an action on the right; `flush` removes body padding for tables.
- `SectionTitle`: title, description, action, without a card.
- `Stat`: label (13px) with an optional icon chip, big value (24px, or 32px for `size="lg"`) in tabular numbers, optional hint (12px), optional sparkline; optional link (hover lifts border and shadow). Tones for the sparkline: teal, carbon, warning.
- `Sparkline`: tiny area line, no axes, needs at least 2 points.
- `Badge`: rounded pill with optional dot. Tones: teal, success, warning, danger, info, neutral.
- `Monogram`: initials (up to 2) in a soft square, colour picked from 5 palettes by a hash of the name.
- `Tabs`: segmented links (white active segment on a grey track).
- `Empty`: centred icon tile, title, optional text.
- `SplitBar`: a thin stacked bar with a two-column legend of label and count.
- Table classes: quiet uppercase 11px header row, row hover, `tabular-nums` for numbers.
- `BarChart` (`bar-chart.tsx`): server-drawn SVG, one bar per day or month, series stack, y ticks at 0, half and max, first and last date under the axis, each bar has a hover title with exact values (e.g. "Dec 9: Answered 3, Hang-ups 1, No length 0"), a screen-reader summary, and "Nothing in this period" in the middle when all values are zero. Legend only when more than one series.

**Mobile behaviour of pages**: grids collapse to one column; wide tables scroll horizontally inside their card.

---

## Overview (`/admin`)

**Purpose:** The platform at a glance: what needs a person today, revenue, customer counts, calls and signups, and the newest organizations. Files: `app/admin/page.tsx`, `components/admin/overview.tsx`, `components/admin/bar-chart.tsx`.

**Who sees it / permissions:** All admin roles. Read only, no actions on this page.

**Layout today:** PageHeader with range tabs; error strip; a row of 3 "to do" link cards; a row of 4 large stat tiles; two cards side by side (Revenue by month 1.6 fr, Customers 1 fr on xl); a row of 5 small stat tiles; two chart cards (Calls per day, Signups per day); two cards (Signups by week table 1.4 fr, Newest organizations list 1 fr). Mobile: everything stacks; small stats go 2 per row, then 3 (md), then 5 (xl).

**Sections:**

1. Header
   - Title "Overview". Description "Counted from the database and Stripe. Days are UTC."
   - Tabs: "7 days", "30 days", "90 days" (`/admin?range=7|30|90`; anything else falls back to 30).
2. Error strip (only when a source failed; red rounded boxes, one per error):
   - "Organizations could not be loaded: {reason}"
   - "Daily numbers could not be loaded: {reason}"
3. To do cards (3 links). Each: icon tile, big number (or "?"), label, hint line (or "Not available" when the number is null), arrow. When the number is above 0 the card turns amber (warning border and gradient, amber icon).
   - "Organizations need attention", hint "Payment, trial, not live or quiet", links to `/admin/health`, icon alert. Number: organizations with at least one health flag.
   - "Follow-ups due", hint "Today or overdue" (or the CRM load error reason), links to `/admin/crm`, icon calendar. Number: CRM cards whose next follow-up date is today or earlier.
   - "Tasks due", hint "Today or overdue" (or the task load error reason), links to `/admin/crm`, icon check. Number: open CRM tasks due today or earlier.
4. Headline stats (4 large tiles):
   - "Monthly recurring revenue" (icon money). Value: one amount per currency joined with " + ", or "None", or "Not available". Hint: one of
     - "Organizations could not be loaded."
     - the Stripe failure reason (e.g. "The Stripe secret key is not set.", "Stripe: {message}", "Stripe could not be read.")
     - "No active or past-due subscription in Stripe belongs to an organization here."
     - "{n} active or past-due subscription(s) in Stripe ({mode} mode). List prices, before discounts and tax." plus, when relevant, " {k} item(s) without a fixed price left out."
   - "Paying organizations" (icon orgs, links to `/admin/orgs?segment=paying`). Value: paying count or "?". Hint "{total} organizations in all" or "Not available".
   - "Trial to paid" (icon spark). Value: a percentage, "None yet", or "?". Hint "{converted} of {finished} finished trials now pay. All time." or "No free trial has finished yet."
   - "Calls, last {range} days" (icon phone). Value: call count or "?". Hint "{minutes} minutes, {share} answered" (share is "none" when no call had a length) or "Not available". Sparkline: daily total calls.
5. Card "Revenue by month", description "Paid Stripe invoices, USD, whole dollars". Header action: amber Badge "Test mode" when Stripe is not in live mode.
   - Bar chart by month, 12 months, unit "$", one series "Paid" (teal).
   - Note under it: "Invoices{ in test|live mode} of subscriptions that organizations here hold now, by the month they were paid (UTC). After discounts and tax, before Stripe fees and refunds." plus " {n} invoice(s) in other currencies left out." when relevant.
   - Failure: Empty with title "Revenue is not available", icon money, and the reason ("Organizations could not be loaded." or the Stripe reason).
6. Card "Customers", description "Where every organization stands today", header link "View all" (`/admin/orgs`).
   - Big total, caption "organizations".
   - SplitBar: "Paying" (success green), "On trial" (teal), "Pilot" (info blue), "Ended" (warning amber), each with its count.
   - Row "Suspended" with the count linked to `/admin/orgs?state=suspended`.
   - Footnote: "Paying means a Stripe subscription that is active, trialing or past due. Ended means a trial with no days or calls left, or a subscription that ended."
   - Failure: Empty "Organizations could not be loaded" (icon orgs).
7. Small stats (only when daily numbers loaded):
   - "Signups" with sparkline (carbon).
   - "Calls", hint "{n} with no recorded length" when any.
   - "Minutes", hint "Total call length, rounded up", sparkline (carbon).
   - "Answered", hint "{share} of calls with a length", sparkline (teal).
   - "Hang-ups", hint "Calls shorter than 15 seconds", sparkline (warning).
8. Card "Calls per day": stacked bars "Answered" (teal), "Hang-ups" (amber), "No length" (neutral grey). Card "Signups per day": one series "Signups" (carbon). Both hidden when daily numbers failed.
9. Card "Signups by week" (flush), description "Created each week, and how many are live and paying today. Only today's state is stored, so these are not the figures at the time."
   - Table columns: "Week of", "Signups" (right aligned), "Live now", "Paying now". 12 weeks, newest first. Week is the Monday, shown as "Dec 7". Live now and Paying now are a small bar plus "{n} ({pct})".
   - Empty: "No signups yet".
10. Card "Newest organizations" (flush), header link "View all".
   - Up to 6 rows, each a link to the organization: Monogram, name, "Joined {Mon D}", and a segment Badge ("On trial" teal, "Paying" success, "Pilot" info, "Ended" warning).
   - Empty: "No organizations yet".

**Actions:** None (navigation only: range tabs, to-do cards, "View all", stat links, rows).

**States:**
- Loading: shared skeleton (see Loading).
- Organizations failed: red strip, to-do attention "?" "Not available", MRR "Not available" with "Organizations could not be loaded.", Paying "?", Trial to paid "?", Customers card empty, revenue empty, cohorts empty, newest empty.
- Daily numbers failed: red strip, Calls tile "?" "Not available", the small stats row and both day charts are hidden.
- Stripe key not set or Stripe error: MRR "Not available" with the reason; Revenue card shows "Revenue is not available" with the reason. MRR is cached 5 minutes, revenue 1 hour.
- CRM tables missing: hints show "The admin tools database update (0012_admin_tools.sql) has not been run yet." and the number is "?".
- Stripe test mode: "Test mode" badge on Revenue; MRR hint says "(test mode)".

**Data shown:**
- Segments (`segmentOf`): Paying = Stripe subscription status active, trialing or past_due (whatever the plan). Pilot = plan "pilot". On trial = plan "trial" with days and calls left. Ended = everything else (trial used up, subscription ended, no billing row). Suspension is counted separately (organization status not "active").
- MRR (actual, Stripe): every active or past_due Stripe subscription whose id belongs to an organization here; list unit price x quantity, converted to a monthly figure (day 365/12, week 52/12, month 1, year 1/12, divided by interval count); no discounts or tax; one total per currency; items without a fixed price are skipped and counted. Stops with an error above 5000 subscriptions.
- Revenue by month (actual, Stripe): paid invoices created in the last 12 months, only those of subscriptions held by an organization here, only USD charted (others counted as left out), grouped by paid month (UTC), amount paid after discounts and tax, before fees and refunds, rounded to whole dollars. Stops above 10000 invoices.
- Trial to paid (database): among organizations whose plan is "trial", converted = now paying, finished = paying + ended; rate = converted / finished, all time. Trials still running are left out.
- Calls, minutes, answered, hang-ups, no length (database, `admin_daily`): per UTC day over the range. Answered = length 15 seconds or more; hang-up = shorter than 15 seconds; no length = no recorded duration. Minutes = total seconds / 60, rounded up. Answered share = answered / (answered + hang-ups).
- Signups (database): organizations created per UTC day.
- Signups by week (database): organizations created per Monday-based UTC week, last 12 weeks; "Live now" = receptionist published today; "Paying now" = paying segment today.
- Attention, follow-ups, tasks: see To do cards.

**Design notes:** Keep the "Test mode" badge on revenue and the mode in the MRR hint. Keep every failure reason visible in place of the number. MRR and Revenue are both actual Stripe figures but defined differently (list price vs paid invoices); keep their explanatory notes. Tabular numbers everywhere. The cohort table must keep its "today's state, not the figures at the time" caveat.

---

## Organizations (`/admin/orgs`)

**Purpose:** Every business on Hajib in one searchable, filterable table with billing, health, sales stage, trial, line, calls and minutes; bulk edit of sales stage and owner; CSV exports. File: `app/admin/orgs/page.tsx`.

**Who sees it / permissions:** All roles see the list. Bulk edit (checkbox column and "Bulk edit ticked") only with `crm` (owner, staff, support). CSV buttons are shown to everyone; the download needs `export` (owner, staff).

**Layout today:** PageHeader with two export buttons; result Notice; underline tab row of saved views; one-line filter bar; load warnings; a table card with a header strip (count and Bulk edit), the table, and a pager. Mobile: views and the table scroll horizontally; filter controls wrap.

**Sections:**

1. Header: title "Organizations". Description "Every business on Hajib. Search by name, slug, id or phone number. Calls and minutes cover the last 30 days." Actions: "Export CSV" (`/admin/export/orgs`, download) and "Usage CSV" (`/admin/export/usage`, download), both white small buttons.
2. Result notice (shared `ResultNotice`, see Bulk edit messages).
3. Views (`nav aria-label="Views"`, underline tabs; active when the current filters equal the view exactly): "All" (`/admin/orgs`), "Mine" (`?owner=me`, CRM sales owner is the signed-in email), "Needs attention" (`?attention=1`), "Trials" (`?segment=trial`), "Paying" (`?segment=paying`), "Not live yet" (`?live=draft&state=active`), "At risk" (`?stage=at_risk`), "No sales stage" (`?stage=none`). All filters live in the address so any view can be bookmarked.
4. Filter bar (GET form, `role="search"`):
   - Search input (label "Search", visually hidden), placeholder "Name, slug, id or number", max 100. Matches name or slug containing the text (case-insensitive), the exact id, or, with 3+ digits typed, the phone number digits.
   - Select "Billing" (hidden label): "Any billing", "On trial", "Paying", "Pilot", "Ended".
   - Select "Account": "Any account state", "Active", "Suspended".
   - Select "Receptionist": "Live or draft", "Live", "Draft".
   - Select "Sales stage": "Any sales stage", "No stage", "Lead", "Onboarding", "Active", "At risk", "Lost".
   - Hidden owner field when an owner filter is set (there is no visible owner control except the "Mine" view).
   - Checkbox chip "Needs attention".
   - Dark button "Apply". Link "Clear" (`/admin/orgs`).
5. Load notices:
   - "Organizations could not be loaded: {reason}" (bad)
   - "Minutes this period could not be loaded: {reason}" (warn)
   - "CRM data could not be loaded: {reason}" (warn)
6. Table card header: "{matched} of {all} organization(s)" with ", page {p} of {n}" when paged (`aria-live="polite"`), or "Not available". On the right, "Bulk edit ticked" (see Actions).
7. Table columns:
   - (crm only) "Pick" (screen reader only): checkbox per row, aria-label "Pick {name}".
   - "Organization": Monogram, name (link to the organization page, truncates at 16rem), slug under it, red Badge "Suspended" when suspended.
   - "Billing": segment Badge ("On trial" teal, "Paying" success, "Pilot" info, "Ended" warning), and under it "{plan}, {billing status}" with "no billing row" and "none" when missing.
   - "Health": one Badge per health flag (danger red or warning amber, hover title shows the flag detail) or a green Badge "Healthy".
   - "Sales": stage label ("Lead", "Onboarding", "Active", "At risk", "Lost", or "Not set") and the sales owner email under it.
   - "Trial": for trial organizations not paying, a small progress bar of calls used and "{d} days, {left} of {limit} calls left"; otherwise grey "None".
   - "Line": status dot (teal with halo when live, grey when draft), phone number formatted or "No number", and "Live" or "Draft" under it.
   - "Calls" (right): calls in the last 30 days.
   - "Minutes" (right): minutes in the last 30 days, rounded up.
   - "This period": minutes this billing period: "n/a" (no usage row), "{used}, no cap", "{used} of {cap}", or at 80% or more a warning pill / at 100% a danger pill "{used} of {cap} ({pct}%)".
   - "Last call": date (US short, UTC) or "never".
   - "Joined": date.
8. Empty table: "No organization matches these filters" with link "Clear the filters", or (no organizations at all) "No organizations yet" with "They show up here as soon as someone signs up."
9. Pager (when more than 100 matches): "Page {p} of {n}", buttons "Previous" and "Next".

**Actions:**
- "Export CSV" and "Usage CSV": file downloads (see CSV exports). Failures come back as a plain text response, not a page.
- "Bulk edit ticked" (a disclosure; opens a 320px floating card under the button). Row checkboxes belong to this form.
  - Help: "Change the ticked organizations. Leave a field empty to keep it."
  - Select "Sales stage": "Keep", "Lead", "Onboarding", "Active", "At risk", "Lost".
  - Email input "Sales owner email", placeholder "Keep", max 254.
  - Checkbox "Remove the sales owner".
  - Button "Apply to ticked", pending "Saving...".
  - No reason, no confirmation tick. Needs `crm`. Redirects back to the same filtered list and page.
  - Success: "Organizations updated. Each change is in its audit trail."
  - Errors: "Tick at least one organization first." / "Pick at most 200 organizations at a time." / "Pick a stage, a sales owner email, or clear the owner. Nothing was changed." / "Your staff role does not allow this change. Ask an owner. Nothing was changed." / "Too many changes in a short time. Wait a minute and try again. Nothing was changed." / "The server database key is not set." / "Not found. It may have been deleted." / "That request was not valid. Nothing was changed." / "Nothing to change: it is already set that way." / "That did not save. Nothing was changed. Try again."

**States:** loading skeleton; organizations failed (bad notice, count "Not available", no table); usage failed (column shows "n/a", warn notice); CRM failed (Sales shows "Not set", warn notice); no matches; no organizations; role without `crm` (no checkbox column, no bulk edit); rate limited (bulk edit error).

**Data shown:**
- All rows from `admin_org_rows` (database), newest signup first, with calls and seconds counted over the last 30 days. 100 rows a page.
- Segment and health flags: computed (see Overview and Needs attention).
- Trial: days left = days to trial end rounded up; calls left = trial call limit minus all calls since signup; bar = calls used / limit.
- This period: from `admin_usage_rows` (database): used minutes rounded up from seconds, allowance from the organization override or its plan, percent = floor(seconds x 100 / (allowance x 60)); warning at 80%, over at 100% (state computed in the database).
- Sales stage and owner: CRM card (database).

**Design notes:** Keep the view tabs as bookmarkable URLs. Keep health flag details reachable (today only via hover title). Numbers right-aligned and tabular. The Bulk edit floating card is easy to lose on mobile; it must stay tied to the row checkboxes.

---

## Organization (`/admin/orgs/[id]`)

**Purpose:** One customer, end to end: header with status, health and key numbers; account, billing and people; CRM card and timeline; calls; number orders; minute cap; staff actions (trial, plan, suspend); feature switches; audit trail. Files: `app/admin/orgs/[id]/page.tsx`, `components/admin/crm-panel.tsx`, `components/admin/org-usage.tsx`, `app/actions/admin.ts`, `app/actions/admin-tools.ts`, `app/actions/admin-usage.ts`.

**Who sees it / permissions:** All roles see everything. CRM forms need `crm`. Staff actions and Features need `account` (owner, staff). The minute cap form needs `account`. Forms are drawn for every role.

**Layout today:** Back link "Organizations"; a hero card (header, health strip, 4 numbers); page-level result notice; 3 cards (Account, Billing, People); then full-width sections in this order: Sales and customer success, Calls last 30 days, Number orders (only if any), Minutes this period, Staff actions (3 cards in a row on lg), Features, Audit trail. Mobile: all stacks; the 4 numbers become 2 x 2.

**Sections:**

1. Back link "Organizations" (back icon) to `/admin/orgs`.
2. Hero card
   - Monogram (56px), name (24px semibold), segment Badge ("On trial" teal, "Paying" success, "Pilot" info, "Ended" warning), "Suspended" danger Badge when suspended, "Live" (teal) or "Draft" (neutral) Badge.
   - Line: "{business type} · joined {timestamp UTC}".
   - Mono line: "{slug} · {id}".
   - Buttons: "View settings" (external icon, to `/admin/orgs/{id}/settings`), "CRM" (jumps to `#crm`), dark "Staff actions" (jumps to `#actions`).
   - Health strip (amber, only when flags): per flag, alert icon, "{label}:" bold and its detail, e.g. "Trial ending soon: 2 days and 3 calls left."
   - Numbers row: "Calls since signup", "Calls, 30 days" ("?" if daily failed), "Minutes, 30 days" ("?" if daily failed), "Trial" ("{d} days, {n} calls left", or "Paying", or "None").
3. Page notice (staff actions only; shown when no `sec` parameter):
   - Success: "Trial extended. The change is in the audit trail below." / "Moved to the pilot plan. The change is in the audit trail below." / "Moved to a free trial. The change is in the audit trail below." / "Organization suspended. Its calls now get the neutral fallback greeting." / "Organization reactivated."
   - Errors: "Your staff role does not allow this change. Ask an owner. Nothing was changed." / "Too many changes in a short time. Wait a minute and try again. Nothing was changed." / "Tick the confirmation box first. Nothing was changed." / "Type the organization's name exactly to suspend it. Nothing was changed." / "This is a paying customer: type the organization's name exactly. Nothing was changed." / "Give a reason of 3 to 500 characters. It is kept in the audit trail. Nothing was changed." / "Give 1 to 90 days, 1 to 1000 more calls, or both. Nothing was changed." / "A trial needs 1 to 90 days. Nothing was changed." / "That request was not valid. Nothing was changed." / "Not possible in the organization's current state (for example it pays through Stripe, or already has that setting). Nothing was changed." / "That organization no longer exists." / "The server database key is not set." / "That did not save. Nothing was changed. Try again."
   - Note: the redirect lands on `#actions`, but this notice is drawn above the Account card, far from the form.
4. Card "Account" (definition rows): "Type" {business type}; "Status" "Active" or "Suspended"; "Receptionist" "{Live|Draft}, voice {voice}" or "Not set up"; "Time zone" {zone} or "Not set"; "Number" "{formatted} ({source})" joined with ", ", or "None".
5. Card "Billing": "Plan" {plan}; "Subscription" {status} plus ", cancels at period end"; "Period ends" {timestamp} (when set); "Trial ends" and "Trial calls" "{used} of {limit} used" (trial only); "Stripe" Stripe customer id in mono or "no customer"; "Updated" {timestamp}. With no billing row: red text "No billing row. This organization cannot take calls."
6. Card "People", description "{n} member(s)": each member with a round Monogram, email (or user id in mono when the email cannot be read), and a role Badge without dot (teal "owner", neutral otherwise). Empty: "No members."
7. Section "Sales and customer success" (`#crm`)
   - Result notice here when `sec=crm` (shared messages: "CRM card saved." / "Added to the timeline." / "Task marked done." / "Task opened again." and errors "Pick a sales stage." / "The sales owner must be an email address." / "Check the date." / "Up to 10 tags of up to 30 characters each, separated by commas." / "A field is too long. Contact name and source take 120 characters, phone 40." / "Write 1 to 4000 characters." / "Only a task has a due date." plus role, rate, no_db, input, not_found, failed).
   - Failure: "The CRM could not be loaded: {reason}".
   - Left card (22rem on lg) "Sales card", form:
     - Pill "Follow up: {Overdue|Today|This week|Later|No date}" when a follow-up date is set (Overdue danger, Today warning, others neutral).
     - Select "Stage": "Lead", "Onboarding", "Active", "At risk", "Lost" (default "Lead").
     - "Sales owner" email input, placeholder "email". "Next follow-up" date input.
     - "Contact name" (max 120). "Contact phone" (max 40).
     - "Source" (max 120), placeholder "Referral, Google, event...".
     - "Tags, separated by commas" (stored lower case, sorted, de-duplicated, max 10 tags of 30 characters).
     - Footer: "Updated {timestamp UTC}" or "No card yet.", button "Save card" (pending "Saving...").
   - Right column:
     - Card "Add to the timeline": select "Type" ("Note", "Call", "Email", "Meeting", "Task"), textarea "What happened, or what to do" (required, max 4000), date "Due (tasks only)", button "Add" (pending "Adding...").
     - Card "Open tasks" (only if any): each task body, a due pill "{Overdue|Today|This week|Later}, {date}" or "No date", author email, small button "Done" (pending "...").
     - Card "Timeline": each entry with a neutral kind pill, timestamp, "by {author email}", for tasks "done {timestamp}" or "due {date}", and the body (struck through when done). Empty: "Nothing yet. Log calls, emails and meetings here."
   - None of the CRM forms ask for a reason or a confirmation tick. Each writes an audit event.
8. Section "Calls, last 30 days"
   - Summary line: "{calls} calls, {minutes} minutes, {answered} answered, {hang-ups} hang-ups (under 15 seconds), {n} with no recorded length. {total} calls in total since signup." (the no-length part only when above 0).
   - Card with bar chart "Calls per day": "Answered" (teal-600), "Hang-ups" (amber), "No length" (neutral-400).
   - List of up to 15 most recent calls: start timestamp, duration as a clock (mono) or "no length", ended reason.
   - Empty: "No calls yet."
   - Footnote: "Transcripts and caller numbers stay with the customer and are not shown here."
   - Failure: "Daily numbers could not be loaded: {reason}".
9. Section "Number orders" (only when the organization has orders): up to 10, newest first, "{number}: {status}, {timestamp}" plus "({error})".
10. Section "Minutes this period" (`#usage`, `org-usage.tsx`)
    - Notices: success "Saved. The change is in the audit trail below."; errors "Tick the confirmation box first. Nothing was changed." / "Give a reason of 3 to 500 characters. It is kept in the audit trail. Nothing was changed." / "Minutes must be a whole number from 1 to 1000000, or empty. Nothing was changed." / "That request was not valid. Nothing was changed." / "That organization no longer exists." / "The server database key is not set." / "That did not save. Nothing was changed. Try again." Failure: "Usage could not be loaded: {reason}".
    - Panel "Usage": "Period" "{start} to {end}"; "Used" "{n} minutes ({pct}%)" plus ", plus {k} calls with no recorded length"; "Included" "{n} minutes, " + "set by staff for this organization" / "from its plan" / "not set"; "At the limit" "Answer as usual" or "Limited: answer briefly and take a message"; "State" "Under 80%" / "Over 80%" / "Allowance used up" / "No cap". Empty: "No usage row."
    - Form "Cap and limit behavior": help "A cap here replaces the plan's included minutes for this organization only. Leave it empty to use the plan's. Nothing is charged."; number "Minutes per period" (1 to 1000000, empty = use plan); select "At the limit": "Limited (safe default)", "Answer as usual"; reason field; tick "I want to change the minute cap of {name}."; button "Save" (pending "Saving...").
11. Section "Staff actions" (`#actions`). Intro: "Each action asks for a reason and a confirmation, and is written to the audit trail with your account. None of them touches Stripe or charges anyone." Three cards:
    - "Extend trial". Shown only for a trial organization that does not pay through Stripe; otherwise "Only for an organization on a free trial that does not pay through Stripe." Help "Days are added to the end date, or to today if the trial already ended." Fields "Days (0 to 90)" default 7, "More calls (0 to 1000)" default 0, reason, tick "I want to extend the trial of {name}.", button "Extend trial" (pending "Saving...").
    - "Pilot or trial". No billing row: "No billing row to change." Paying: "This organization has a Stripe subscription in force ({status}). Plan changes for paying customers happen in Stripe, by the owner." On pilot: "Ends the pilot. The organization gets a fresh free trial and then needs to subscribe." with "Trial length in days (1 to 90)" default 14, reason, tick "I want to move {name} from pilot to a free trial.", button "Switch to trial". Otherwise: "Pilot organizations are run by staff and answer calls without paying." reason, tick "I want to move {name} to the pilot plan.", button "Switch to pilot".
    - "Suspend" (red-bordered card) or "Reactivate". Suspend help: "Calls to this organization's number get the neutral fallback greeting until it is reactivated. A Stripe subscription keeps running: cancel it in Stripe if needed." Reason, "Type the name to confirm: {name}" (required), tick "I want to suspend {name}.", red button "Suspend". Reactivate help: "Calls are answered again, if the billing state allows it." Reason, for a paying customer "Paying customer. Type the name to confirm: {name}", tick "I want to reactivate {name}.", button "Reactivate".
12. Section "Features" (`#features`). Help "Turn single features off for this customer. Everything is on unless turned off here." Result notice here when `sec=features`. Failure "Features could not be loaded: {reason}". Checkbox list (checked = on), each with bold name and grey help:
    - "Read website": "The receptionist learns from the customer's website."
    - "Webhook": "Each call is sent to Zapier, Make or the customer's own address. Turning it off clears the saved address."
    - "CSV export": "The customer downloads calls and messages as spreadsheets."
    - "Choose a number": "The customer picks and connects a phone number by themselves."
    - "Outbound calls": "The team calls out from the dashboard with the business number. Turning it off also stops the receptionist's calls."
    - "Have Hajib call": "The receptionist calls back people who called before or were marked OK for AI calls."
    - Reason, button "Save features" (pending "Saving..."), for paying customers "Paying customer. Type the name to confirm: {name}", tick "I want to change the features of {name}."
13. Section "Audit trail": up to 50 events, newest first, two columns: timestamp UTC | "{action label} by {email or user id or "System"}", then the change lines "{field}: {before} to {after}" (only changed fields), or the other details "{key}: {value}", and "Reason: {note}". Empty "No events yet." Footer "The 50 most recent events. See all" (link to `/admin/activity?org={id}`).

**Actions:**

| Action | Needs | Reason | Confirm tick | Typed name | Pending | Redirect | Success |
|---|---|---|---|---|---|---|---|
| Save card | crm | no | no | no | "Saving..." | `/admin/orgs/{id}?sec=crm&...#crm` | "CRM card saved." |
| Add (timeline) | crm | no | no | no | "Adding..." | same | "Added to the timeline." |
| Done (task) | crm | no | no | no | "..." | same | "Task marked done." |
| Save (minute cap) | none checked | yes | yes | no | "Saving..." | `...?usage_done=1#usage` | "Saved. The change is in the audit trail below." |
| Extend trial | account | yes | yes | if paying (never reached today) | "Saving..." | `...?done=trial_extended#actions` | see notice list |
| Switch to trial / pilot | account | yes | yes | if paying (form hidden for paying) | "Saving..." | `#actions` | see notice list |
| Suspend | account | yes | yes | always | "Saving..." | `#actions` | "Organization suspended. ..." |
| Reactivate | account | yes | yes | if paying | "Saving..." | `#actions` | "Organization reactivated." |
| Save features | account | yes | yes | if paying | "Saving..." | `...?sec=features&...#features` | "Features saved. The change is in the audit trail." |

Each staff action calls one database function that changes the row and writes the audit event together. None of them touches Stripe, the carrier or the customer.

**States:** loading skeleton; organization not found (404); load failed: back link "All organizations" and "This organization could not be loaded: {reason}"; daily failed; CRM failed; usage failed; features failed; no billing row; no members; no calls; paying customer (plan form replaced by explanation, typed-name fields appear); suspended (Suspend card becomes Reactivate); role refused and rate limited (error notices); emails of members or actors that cannot be read show the raw user id.

**Data shown:**
- Calls since signup: count of all calls (database).
- Calls and minutes, 30 days: `admin_daily` for this organization (minutes rounded up).
- Trial: days left rounded up to trial end; calls left = limit minus all calls since signup.
- Health flags: same rules as Needs attention, with last call = newest call, number = first number.
- Usage: database `usage_check` for this organization.
- Member and actor emails: read from the auth service (up to 40), shown only on this page.

**Design notes:** Keep the reason field label "Reason (kept in the audit trail)" (3 to 500 characters, required) and the confirmation tick wording on every staff action. Keep the typed-name step for Suspend and for every change to a paying customer. Suspend must remain visually destructive. Keep the footnote that transcripts and caller numbers are not shown. Keep the audit trail on the page with before and after values and the reason. The page has three separate notice slots (`done/error`, `sec=crm|features`, `usage_done/usage_error`); a redesign should put each result next to the form that caused it.

---

## Settings, read only (`/admin/orgs/[id]/settings`)

**Purpose:** Support view of what a customer set up, as they see it, without signing in as them. Nothing can be changed. Calls, messages and caller details are left out on purpose. File: `app/admin/orgs/[id]/settings/page.tsx`.

**Who sees it / permissions:** Roles with `support` (owner, staff, support). Read only gets the title and the notice "Your staff role does not include support. Ask an owner."

**Layout today:** Back link, title, intro; five sections, each an overline heading and a card of definition rows (label column 12rem, value column, wraps on mobile).

**Sections:**

1. Back link "Back to {organization name}". Title "Settings (read only)". Intro: "What {name} set up, as they see it. Nothing here can be changed. The customer sees in their activity log that staff viewed their settings."
2. "Receptionist": "Status" pill "Live" (teal) or "Not approved yet" (neutral); "Business name" (or "not set"); "Time zone" (or "not set"); "Languages" (comma list or "not set"); "Voice" (or "default"); "Greeting" (or "default"); "After-hours greeting" (or "same as the greeting"); "Goodbye" (or "default"); "Words to recognize" (or "none"); "Transcripts" "On"/"Off"; "Call emails" "Off for everyone" or "On"; "Webhook" host only, "set", or "not set"; "Limits" "{n|default} minutes a call, hang up after {n|default} seconds of silence".
3. "Opening hours": one row per window "{Weekday}" "{HH:MM} to {HH:MM} ({label})"; upcoming closures or special hours (up to 20) "{YYYY-MM-DD}" "Closed" or "{HH:MM} to {HH:MM}", ", {note}". Empty: "Hours" "None set".
4. "Answers ({approved} approved of {total}{, newest 200 shown})": rows labelled "Approved" or "Waiting", question in bold and the answer under it. Empty: "Answers" "None yet".
5. "Services and prices": "{name}" "{price}" or "no price given", plus " (hidden)" when inactive. Empty: "Services" "None".
6. "Staff and transfer rules": per contact "{name}" "{role label}, ends in {last 4 digits}, inactive"; per rule "Rule: {intent}" "If nobody answers: {fallback}". Empty: "Staff" "None".

**Actions:** None.

**States:** not found (404); role without support (notice); the view cannot be logged: "The view could not be logged, so it is not shown. Run migration 0022, then try again." (the page is not shown at all in that case).

**Data shown:** Read straight from the customer's configuration tables (database). Staff phone numbers are masked to the last 4 digits; webhook URLs to the host only.

**Design notes:** Every view writes an audit event "Settings viewed by staff (read only)" (at most once an hour per staff member and organization), which the customer sees. Keep the read-only label and that disclosure visible. Keep masking.

---

## Needs attention / Health (`/admin/health`)

**Purpose:** Customers who may need a person to look at them, most urgent first. File: `app/admin/health/page.tsx`. Nav label "Needs attention"; page title "Health".

**Who sees it / permissions:** All roles. No actions.

**Layout today:** Title and intro; a summary line; one section per flag (heading with count, card list of organizations); a closing card explaining the flags.

**Sections:**

1. Title "Health". Intro "Customers who may need a person to look at them, most urgent first. Worked out from billing, the trial, the phone line and calls."
2. Summary (`aria-live`): "{flagged} of {total} organizations need attention." or "All {total} organizations look fine." Failure: "Organizations could not be loaded: {reason}".
3. One section per flag, in order: "Suspended", "Payment problem", "Trial ended, not paying", "Trial ending soon", "Cancels at period end", "Not live yet", "No calls lately", each "{label} ({count})". Rows: organization name (link), the flag detail under it, and on the right "Stage: {stage label or Not set}" and a pill with the flag label (danger red or warning amber). An organization appears once per flag it has.
4. Card "What the flags mean":
   - "Payment problem: the Stripe subscription is past due, unpaid or incomplete."
   - "Trial ended: the free trial ran out of days or calls and the customer does not pay."
   - "Trial ending soon: 3 days or fewer, or 5 calls or fewer, left."
   - "Cancels at period end: the customer cancelled in Stripe and is still paying until the period ends."
   - "Not live yet: signed up 3 or more days ago and still has no number or no approved greeting."
   - "No calls lately: live, but no call in 14 days."
   - (Suspended is not explained in this list.)

**Actions:** None.

**States:** loading; organizations failed (notice, no groups); nothing flagged (summary only); CRM failed (stage shows "Not set", no notice).

**Data shown (rules in `healthFlags`):**
- Suspended (danger): organization status is not active. Detail "Calls get the neutral fallback greeting." A suspended organization shows only this flag.
- Payment problem (danger): billing status past_due, unpaid, incomplete or incomplete_expired. Detail "Stripe status: {status}."
- Trial ended, not paying (danger): plan trial, no subscription in force, segment ended. Detail "All {limit} trial calls used." or "The trial date has passed."
- Trial ending soon (warning): trial active with 3 days or fewer or 5 calls or fewer left. Detail "{d} day(s) and {n} call(s) left."
- Cancels at period end (warning): cancel at period end with a subscription in force. Detail "Ends {YYYY-MM-DD}." or "Cancellation is scheduled."
- Not live yet (warning): not (published and has a number), not ended, signed up 3+ days ago. Detail "No number and greeting not approved." / "No phone number yet." / "Greeting not approved yet."
- No calls lately (warning): live, not ended, no call for 14+ days and signed up 14+ days ago. Detail "Last call {n} days ago." or "No call ever."
- Pilot organizations never get the two trial flags (their plan is not "trial"); Payment problem and Cancels at period end still apply if Stripe says so.

**Design notes:** Align the page title with the nav label ("Needs attention" vs "Health"). Keep the flag definitions on the page. Danger flags before warning flags.

---

## CRM (`/admin/crm`)

**Purpose:** Sales stage, follow-ups and tasks for every customer. Two views: "Follow up" (what is due) and "Board" (organizations by stage). Editing happens on the organization page. File: `app/admin/crm/page.tsx`.

**Who sees it / permissions:** All roles see it. "Done" on a task needs `crm`.

**Layout today:** Title row with a segmented control on the right; owner filter pills; notices; then either two cards side by side (Follow-ups due, Tasks) or a 6-column board (3 columns on md, horizontal scroll on small screens, each column min 14rem).

**Sections:**

1. Title "CRM". Intro "Sales stage, follow-ups and tasks for every customer. Edit a card on the customer's page." Segmented control (`aria-label="View"`): "Follow up" (`?view=today`, default) and "Board" (`?view=board`).
2. Owner filter (only when any CRM card has a sales owner): "Owner:" then pills "Everyone" and one per owner email (active pill teal, others neutral). Kept across views via `?owner=`.
3. Notices: shared result notice (from task Done); "Organizations could not be loaded: {reason}"; "The CRM could not be loaded: {reason}"; "Tasks could not be loaded: {reason}".
4. Follow up view
   - Card "Follow-ups due ({n})": organizations whose follow-up date is overdue, today or within 7 days, oldest first. Row: name (link to `/admin/orgs/{id}#crm`), "{stage}, {owner}, {contact}" line, pill "{Overdue|Today|This week}, {date}". Empty "No follow-up due in the next 7 days."
   - Card "Tasks due this week ({n})": open tasks overdue, today or within 7 days. Each: "{organization}: " link, body, due pill "{state}, {date}" or "No date", author email, button "Done" (pending "..."). Empty "No task due this week." Sub-list "Later or no date ({n})" with the rest.
5. Board view: columns "Not set", "Lead", "Onboarding", "Active", "At risk", "Lost", each with a count. Cards: name (link), neutral segment pill, up to 2 health pills (hover shows detail), owner email, pill "Follow up {date}" (coloured by due state), tags joined by ", ". Empty column: "None".

**Actions:** "Done" on a task: needs `crm`, no reason, no tick. Redirects to `/admin/crm?done=task_done`. Success "Task marked done." Errors from the shared map (role, rate, input, not_found, failed). Note: the redirect drops the current view and owner filter.

**States:** loading; each source failing independently; no owners (no filter row); empty lists; role refusal on Done.

**Data shown:** Organizations (database, `admin_org_rows`), CRM cards (`crm_accounts`, up to 10000), open tasks (`crm_notes` kind task not done, up to 500, ordered by due date). Due states: overdue (before today UTC), today, soon (next 7 days, shown "This week"), later, none ("No date").

**Design notes:** Board is read only (no drag and drop exists). Keep due-state colours: overdue danger, today warning, others neutral.

---

## Users (`/admin/users`)

**Purpose:** Everyone who can sign in, with the organizations they belong to. File: `app/admin/users/page.tsx`.

**Who sees it / permissions:** All roles. No actions on the list.

**Layout today:** Title; a filter card (search, select, buttons in one row on sm); a count line; a table card.

**Sections:**

1. Title "Users". Intro "Everyone who can sign in, with the organizations they belong to."
2. Filter form: "Search" input, placeholder "Email, id or organization" (max 100); select "Show": "Everyone", "Login disabled", "No organization yet", "Platform admins"; button "Filter"; link button "Clear".
3. Count: "{shown} of {total} users" plus ". Only the first 1000 are listed." when capped. Failure: "Users could not be loaded: {reason}" (e.g. "Auth: {message}").
4. Table columns: "Email", "Organizations", "Signed up", "Last sign-in", "Login".
   - Email: link to the user page (or user id), plus a teal pill "Owner" or "{Staff|Support|Read only} admin" for platform admins.
   - Organizations: each "{org name}" link and its member role in small grey; or "None".
   - Signed up and Last sign-in: timestamp UTC or "never".
   - Login: pill "Disabled" (danger) or "Allowed" (success).
5. Empty: "No user matches."

**Actions:** Filter only (GET).

**States:** loading; users failed; capped at 1000; no matches; staff admin list failed (admin pills simply missing).

**Data shown:** Up to 1000 sign-in accounts from the auth service (newest first), memberships from the database. Search matches email substring, exact id, or organization name substring. "Login disabled" = banned until a future time.

**Design notes:** Keep the 1000 cap message. Keep admin role pills.

---

## User (`/admin/users/[id]`)

**Purpose:** One sign-in account: details, disable or enable login, make a one-time sign-in link, staff notes. Files: `app/admin/users/[id]/page.tsx`, `components/admin/sign-in-link.tsx`.

**Who sees it / permissions:** All roles see it. Disable or enable login and sign-in link need `support` (owner, staff, support). Staff notes need `crm`.

**Layout today:** Back link, title row with pills, mono id; result notice; Account card; two cards side by side on lg (login, sign-in link); Staff notes section with form and list.

**Sections:**

1. Link "All users". Title: the email or "No email". Pills: teal "Owner" or "{role} admin"; danger "Login disabled". Mono user id.
2. Result notice (shared map).
3. Card "Account": "Signed up" {timestamp}; "Last sign-in" {timestamp or never}; "Login" "Disabled until {timestamp}" or "Allowed"; "Organizations" links "{name} ({role})" or "None yet".
4. Card "Disable login" / "Enable login":
   - If the user is you or a platform admin (and login is not disabled): only "You cannot disable your own login." or "Platform admins cannot be disabled. Remove them as admin in Settings first."
   - Disable help: "The person is signed out everywhere and cannot sign in. Their organization keeps running: suspend it on its page if calls should stop too." Enable help: "The person can sign in again. Their organization was not changed."
   - Reason field, tick "I want to stop {email} from signing in." or "I want to let {email} sign in again.", button "Disable login" (red) or "Enable login", pending "Saving...".
5. Card "Sign-in link": "For someone whose sign-in email does not arrive. Nothing is sent: you get a one-time link to give them yourself. Do not open it: it signs in as them." When login is disabled: "Enable the login first." Otherwise form: reason, tick "I will give this link only to {email}.", button "Make sign-in link" (pending "Making..."). After success the form is replaced by a read-only field "One-time link for {email}" (selects on focus) and "It works once and expires after a short time (one hour unless the sign-in settings say otherwise). It is not shown again." Inline errors (red, `role="alert"`): "Your staff role does not allow this change. Ask an owner." / "Too many changes in a short time. At most 30 a minute and 10 downloads an hour." / "Give a reason of 3 to 500 characters." / "Tick the confirmation box first." / "Unknown user." / "This user has no email address." / "The link could not be made. Try again." / "The link was not shown because the audit event could not be written."
6. Section "Staff notes" (`#notes`): "Every platform admin sees these. The person does not." Form: textarea "Add a note" (required, max 2000), button "Add note" (pending "Saving..."). List: body, "{author email}, {timestamp}". Empty "No notes yet." Failure (warn) "Notes could not be loaded: {reason}".

**Actions:**
- Disable / Enable login: `support`, reason and tick required, redirects to `/admin/users/{id}?done=disabled|enabled`. Success "Login disabled and signed out everywhere. The account and its data are kept." / "Login enabled again." Errors: "You cannot disable your own login." / "This person is a platform admin. Remove them as admin first." / "Give a reason of 3 to 500 characters. It is kept in the audit trail. Nothing was changed." / "Tick the confirmation box first. Nothing was changed." / "Not found. It may have been deleted." / role / rate / "That did not save. Nothing was changed. Try again." Writes audit event "Login disabled by staff" or "Login enabled by staff".
- Make sign-in link: `support`, reason and tick, no redirect (stays on page). Writes "Sign-in link made by staff"; if the audit event cannot be written the link is not shown. The link is never stored or logged.
- Add note: `crm`, no reason or tick, redirects to `#notes`, success "Note added.", error "Write 1 to 4000 characters." (the field allows 2000; the server rejects over 2000 with this same message).

**States:** loading; not found (404); load failed: "All users" link and "This user could not be loaded: {reason}"; self; platform admin; login disabled; link shown once.

**Data shown:** auth service record and memberships (database). Role from `PLATFORM_ADMIN_EMAILS` or the staff table.

**Design notes:** The sign-in link is a sensitive one-time secret: keep the warning "Do not open it: it signs in as them." and that it is shown once. Disable login is destructive (red).

---

## Activity (`/admin/activity`)

**Purpose:** Everything recorded in the audit trail, newest first, filterable by staff vs customers and by organization. File: `app/admin/activity/page.tsx`.

**Who sees it / permissions:** All roles. Read only.

**Layout today:** Title row with segmented control; optional "one organization" line; one card list; text pager.

**Sections:**

1. Title "Activity". Intro "Everything recorded in the audit trail, newest first. Times are UTC." Segmented control (`aria-label="Who"`): "Everything", "Staff" (actions starting `admin.`), "Customers and system" (everything else).
2. When filtered by organization (`?org={uuid}`): "One organization only. Show all".
3. List, 50 per page: left column timestamp UTC; right: "{action label}" bold, then " for {organization}" (link, or "deleted organization") or " (platform)", then " by {actor email or user id or System}"; under it the detail lines: "{field}: {before} to {after}" for changed fields, other details "{key}: {value}" joined with ", " (arrays joined with ", ", empty as "none"), and "Reason: {note}".
4. Empty: "Nothing recorded yet." Failure: "Activity could not be loaded: {reason}".
5. Pager: "Newer", "Page {p} of {n}", "Older".

Action labels (`ACTION_LABELS`, verbatim): "Organization created", "Receptionist went live", "Receptionist taken offline", "Subscription updated from Stripe", "Trial extended by staff", "Plan changed by staff", "Suspended by staff", "Reactivated by staff", "Minute cap changed by staff", "CRM card updated", "CRM note added", "CRM task done", "CRM task reopened", "Features changed by staff", "Platform settings changed", "Cost rates changed", "Admin added", "Admin removed", "Login disabled by staff", "Login enabled by staff", "Sign-in link made by staff", "Settings viewed by staff (read only)". Any other action shows its raw key. Actions written by the database that have no label today and so show raw: `admin.admin_role_changed`, `admin.crm_bulk_updated`, `admin.orgs_exported`, `admin.usage_exported`, `admin.plan_minutes_changed`, `admin.user_note_added`.

**Actions:** None (filters and paging).

**States:** loading; failed; empty; paged (max page 1000); actor email unreadable (shows the id).

**Data shown:** `audit_events` (database), total count exact; actor emails from the auth service (up to 50 per page).

**Design notes:** This is the audit trail: keep before and after, the reason, the actor, and UTC times. Add labels for the six raw actions.

---

## Platform status (`/admin/status`)

**Purpose:** Which integrations are configured (present or missing, never values), when each part last worked, included minutes per plan, and number orders that need a look. Files: `app/admin/status/page.tsx`, `components/admin/plan-allowances.tsx`, `app/actions/admin-usage.ts`. Nav label "Status".

**Who sees it / permissions:** All roles. The per-plan minutes form needs `settings` (owner, staff).

**Layout today:** Title; "Integrations" card list (3 columns on sm: name, state, help); a sentence; "Last seen working" card list; "Included minutes per plan" (3 form cards on lg); "Number orders to look at".

**Sections:**

1. Title "Platform status". Intro "Settings are shown as present or missing, never their values."
2. "Integrations": each row name, "Set" (success) or "Missing" (danger), help:
   - "Server database key": "SUPABASE_SERVICE_ROLE_KEY. Needed by billing, number setup and the admin panel."
   - "Stripe secret key": "STRIPE_SECRET_KEY. Also used to read MRR." + " Current mode: {test|live}."
   - "Stripe price": "STRIPE_PRICE_ID. The monthly plan customers subscribe to."
   - "Stripe webhook secret": "STRIPE_WEBHOOK_SECRET. Endpoint: /api/stripe/webhook"
   - "Twilio": "TWILIO_ACCOUNT_SID, TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, TWILIO_TRUNK_SID."
   - "LiveKit": "LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_INBOUND_TRUNK_ID."
   - "Voice service marked live": "VOICE_SERVICE_LIVE=1 once the voice agent is deployed and a real test call was answered. Until then customers are told that calls are not answered yet."
   - "Live transfer marked on": "TRANSFER_LIVE=1 once the voice agent has ALLOW_REAL_OUTBOUND=true and LIVEKIT_SIP_OUTBOUND_TRUNK_ID, and a real test transfer reached a person. Until then customers are told transfer is switched off."
   - "Outbound calls": "ALLOW_REAL_OUTBOUND=true and LIVEKIT_SIP_OUTBOUND_TRUNK_ID on this site (and the same on the voice agent for AI calls). Until both are set, the dialer and Have Hajib call record every attempt as not dialed. See docs/outbound-calls.md."
   - "Number buying switch": "PROVISIONING_ENABLED=1 lets paying customers buy numbers on your Twilio account. Cap: {n} numbers (MAX_PLATFORM_NUMBERS)."
   - Sentence under the card: "Billing is {open|closed}. Automatic number setup is {open|closed}."
3. "Last seen working" (only with the server database key): rows name, state, explanation. State: "just now", "{n} minutes ago", "{n} hours ago", "1 day ago", "{n} days ago" (success), "Failed {ago}" (danger), or "No record yet" (grey). When failing the explanation adds " Last worked: {ago}." and the stored note. Rows:
   - "Email": "Last email sent, or refused by the mail server." (heartbeat)
   - "Daily job": "Clean-up, website re-reads and digests, once a day." (heartbeat)
   - "Stripe webhook": "Last event processed, or failed to process." (heartbeat)
   - "Voice calls": "Newest call recorded by the voice agent." (newest call)
   - "Stripe events stored": "Newest Stripe event saved." (newest Stripe event)
   - "Website reads": "Newest website re-read by the daily job." (newest website check)
4. "Included minutes per plan" (`#allowances`): intro "Minutes each organization may use per monthly period before the 100% notice and the limit behavior apply. Empty means not set: minutes are counted and shown, but no cap applies. Setting a number here changes no price and nothing in Stripe." One form card per plan: heading "Paying (standard)", "Free trial", "Pilot"; status "Not set. No cap applies." (amber) or "{n} minutes per period."; number "Included minutes (empty for no cap)" (1 to 1000000); reason; tick "I want to change the included minutes for this plan."; button "Save" (pending "Saving..."). Success "Saved. The change is in the audit trail." Errors from `USAGE_ERRORS` (confirm, note, minutes, input, not_found, no_db, failed; text as in Organization > Minutes this period). Failure "Could not load: {reason}".
5. "Number orders to look at": help "\"purchased\" means the number is bought on Twilio but not connected yet. The customer can retry from their Phone number page." Up to 50 orders with status pending, purchased or failed: "{number} for {organization link}: {status} ({error})". States: "Could not load: {error}", "Add the server database key to see number orders.", "Nothing waiting."

**Actions:** Per-plan "Save": reason and tick required, redirects to `/admin/status?done=allowance#allowances` or `?error=...#allowances`, writes "admin.plan_minutes_changed".

**States:** no server database key (no Last seen section, no orders, allowances fail with "Could not load: The server database key is not set."); each list failing independently.

**Data shown:** environment presence (never values); heartbeat timestamps and newest rows (database); allowances (database).

**Design notes:** Never show setting values. Keep "Set"/"Missing" semantics and the "Failed ... Last worked" pairing.

---

## Settings (`/admin/settings`)

**Purpose:** Platform-wide choices (signups, default trial, announcement) and the list of platform admins with their roles. File: `app/admin/settings/page.tsx`.

**Who sees it / permissions:** All roles see it. Saving settings needs `settings` (owner, staff). Admin role change, remove and add: owners only (controls hidden for others).

**Layout today:** Title; result notice; one settings form card with three sections and a footer; "Platform admins" section with a card list and an add form card (max width md).

**Sections:**

1. Title "Settings". Intro "Platform-wide choices. Every save asks for a reason and appears in the activity feed."
2. Result notice (shared map).
3. Settings form (failure: "Settings could not be loaded: {reason}", e.g. "The settings row is missing."):
   - "New signups": checkbox "Signups are open. When off, new people cannot create an account or an organization. People who already have one still sign in."
   - "Free trial for new organizations": "Applies to organizations created from now on. Existing trials keep their dates; extend them on the customer's page." Fields "Days (1 to 90)" and "Calls (1 to 10000)", both required.
   - "Announcement": "Shown at the top of every customer's dashboard. Leave empty to show nothing." Field "Text (up to 300 characters)"; select "Style": "Information", "Warning".
   - Footer: reason, tick "I want to change these platform settings for every customer.", button "Save settings" (pending "Saving..."), "Last saved {timestamp UTC}."
4. "Platform admins" (`#admins`): intro "Owners are named in the PLATFORM_ADMIN_EMAILS setting on the server and can only be changed there. Owners add staff here and give each one a role:" followed by " **Staff**: everything except adding or removing admins. **Support**: crm, notes and sign-in help; no account, billing or platform changes. **Read only**: sees the panel, changes nothing." (descriptions are lower-cased in code, so "CRM" renders as "crm").
   - List: each owner email with a teal "Owner" pill; each staff admin "{email}" with a neutral role pill, under it "Added by {email}, {timestamp}. {note}". Failure row: "Staff admins could not be loaded: {reason}".
   - Owners only, per staff admin: disclosure "Change role" (select "Role": "Staff", "Support", "Read only"; reason; tick "I want to change what {email} may do."; button "Save role", pending "Saving...") and disclosure "Remove" in red (reason; tick "I want to remove {email} as admin."; red button "Remove admin", pending "Removing...").
   - Owners only: card "Add a staff admin": "Email they sign in with" (required, max 254), reason, tick "This person may see every customer's account and change it.", button "Add admin" (pending "Adding..."). New admins get the Staff role (database default); there is no role choice in this form.
   - Non-owners: "Only an owner can add or remove admins."

**Actions:**
- Save settings: `settings`, reason and tick. Redirects to `/admin/settings?done=settings`. Success "Settings saved. The change is in the activity feed." Errors: "Tick the confirmation box first. Nothing was changed." / reason / "Trial length must be 1 to 90 days." / "Trial calls must be 1 to 10000." / "The announcement takes up to 300 characters." / role / rate / failed. Also refreshes every customer dashboard.
- Add admin: owners, reason and tick, `#admins`. Success "Admin added. They can open the panel the next time they load a page." Errors "That is not an email address." / "That person is already an owner (named in PLATFORM_ADMIN_EMAILS)." / "That person is already an admin." / "Only an owner named in PLATFORM_ADMIN_EMAILS can add or remove admins." / confirm / reason / rate / failed.
- Remove admin: owners, reason and tick. Success "Admin removed."
- Save role: owners, reason and tick. Success "Role changed. It applies from their next page load."

**States:** settings failed; staff list failed; non-owner view; read only (forms visible, save refused).

**Data shown:** `platform_settings` and `platform_admins` (database); owners from the server setting.

**Design notes:** Every save carries a reason and lands in the activity feed. Owner entries are not editable here. Remove admin is destructive.

---

## Costs and margin (`/admin/costs`)

**Purpose:** What running Hajib costs month by month, against revenue. Twilio and Stripe fees are actual (read from their billing). LiveKit, models, hosting and anything else are estimates or fixed amounts from rates the owner types in. Every line says where its number came from. Files: `app/admin/costs/page.tsx`, `lib/core/costs.ts`, `lib/server/costs.ts`.

**Who sees it / permissions:** All roles see it. Adding, editing and removing rates needs `settings` (owner, staff); others see a read-only rate list and "Your staff role can view rates but not change them."

**Layout today:** PageHeader with month tabs; result notice; source warnings; LiveKit warning; 4 large stats; "Where the money goes" table card; two cards side by side on xl (Twilio bill, Stripe fees); "Cost by organization" table card; "Your rates" section.

**Sections:**

1. Header: title "Costs and margin". Description "{Month YYYY}{, day {d} of {n}}. Every number says where it came from: actual from the provider's bill, or an estimate from your own rates." Tabs "This month" (`/admin/costs`) and "Last month" (`?m=last`).
2. Result notice (shared map: "Cost rate saved. The change is in the activity feed." / "Cost rate removed. The change is in the activity feed." / "Give the cost a name (2 to 80 characters), a type, and an amount of 0 or more in US dollars. Nothing was changed." plus role, rate, no_db, failed).
3. Warn notice when any source failed: "Some sources could not be read, so they are left out of the totals:" then a bullet per source: "Twilio: {reason}" (e.g. "The Twilio account and key are not set.", "Twilio: {message}", "Twilio could not be read."), "Stripe fees: {reason}" (e.g. "The Stripe secret key is not set.", "Stripe could not be read."), "Usage could not be read. Has the platform costs migration run?", "The cost rates could not be read. Has the platform costs migration run?", "Revenue: {reason}".
4. Warn notice when no rate mentions LiveKit: "**LiveKit is not counted yet.** LiveKit has no bill this panel can read. Enter your LiveKit price per agent minute under Your rates (from your LiveKit Cloud invoice or plan page), and it is multiplied by the {minutes} call minutes counted here." ("Your rates" links to `#rates`.)
5. Stats (4 large):
   - "Revenue" (icon money): USD amount or "Not available". Hint "{n} paid invoices, from Stripe" or "Paid Hajib invoices, from Stripe".
   - "Total costs" (icon alert): USD. Hint "{actual} actual, {estimate + fixed} from your rates".
   - "Margin" (icon spark): USD or "Not available". Hint "{pct} of revenue" or "Needs revenue".
   - "Cost per call minute" (icon phone): USD with up to 4 decimals, or "No calls". Hint "{minutes} minutes, {calls} calls, {per call} a call".
6. Card "Where the money goes", description "Each provider for the month, biggest first." Table: "Cost" (label and provider), "Source" (Badge with hover help), "How it is worked out", "Amount" (right), "Share" (bar relative to the biggest line, and percent of total). Last row "Total". Empty: "No costs to show yet" with "Connect Twilio and Stripe, or enter your rates below." Legend under the table: Badge "Actual" (success) "Read from the provider's own billing"; Badge "Estimate" (warning) "Your usage times a rate you entered below"; Badge "Fixed" (neutral) "A monthly amount you entered below".
   - Line texts: "Twilio" / "Phone numbers, call minutes and messages, as Twilio bills them" (Actual); "Stripe fees" / "Processing fees on this Stripe account" (Actual); per-minute rate "{minutes} minutes x {rate}" (Estimate); per-call rate "{calls} calls x {rate}" (Estimate); monthly "{amount} a month, {d} of {n} days so far" this month or "{amount} a month" last month (Fixed).
7. Card "Twilio bill", description "Read from Twilio's usage records. Lines overlap (calls includes inbound calls), so only the total is added to costs." Table "Item", "Usage", "Amount", top 12 items by amount, last row "Twilio total". Empty "Nothing billed for this month yet". Failure: the reason as plain text.
8. Card "Stripe fees", description "Every processing fee on this Stripe account in the month, read from Stripe." "Fees" {USD}, "Transactions" {n}; "That is {pct} of Hajib revenue for the month." (when revenue); amber "{n} fees in other currencies are not counted."; "If this Stripe account also takes payments for something else, those fees are included here too." Failure: the reason.
9. Card "Cost by organization", description "Usage cost only: the organization's minutes and calls at your rates, plus its share of the Twilio bill by minutes. Fixed monthly costs and Stripe fees are not split." Table "Organization" (link), "Calls", "Minutes", "Usage cost", "Per minute" ("No minutes" when 0). Top 50 by cost. Empty "No calls in this month".
10. "Your rates" (`#rates`): "LiveKit, the speech and language models, and hosting have no bill this panel can read. Copy the price from each invoice here: per call minute (for example LiveKit agent minutes), per call, or per month (for example a hosting plan). These lines are shown as estimates. Changes go into the activity feed."
    - Editable row (settings role): fields "Name" (2 to 80, placeholder "LiveKit agent minutes"), "Provider" (max 40, placeholder "LiveKit"), "Charged" select "Per call minute", "Per call", "Per month", "Amount (USD)" (decimal); buttons "Save" (pending "Saving") and red "Remove" (pending "Removing").
    - Read-only row: "{label} {provider}" and "{amount} {per call minute|per call|per month}".
    - Empty "No rates entered yet."
    - When the environment rate is used: "Using VOICE_COST_PER_MINUTE_USD ({rate} a minute) until you enter a per-minute rate here." (That rate also appears as a line "Voice cost (VOICE_COST_PER_MINUTE_USD)", provider "Environment".)
    - Add form (dashed border): same fields, button "Add cost" (pending "Adding").

**Actions:** Save, Remove, Add cost: need `settings`; no reason field and no confirmation tick; redirect to `/admin/costs?done=cost|cost_removed#rates` or `?error=...#rates`; write audit event "Cost rates changed". Note: the redirect drops `?m=last`.

**States:** loading; Twilio not configured or failing; Stripe not configured or failing; usage or rates table missing; revenue failing; LiveKit missing; no calls; no lines; role without settings.

**Data shown:**
- Month: UTC calendar month; this month runs to now ("day {d} of {n}").
- Revenue (actual, Stripe): the same paid-invoice series as the Overview chart, the entry for this month, USD only; "Not available" otherwise.
- Twilio (actual): Twilio usage records "ThisMonth" or "LastMonth"; the "totalprice" record is the bill; other categories are shown, never added. Cached 15 minutes.
- Stripe fees (actual): sum of the fee on every balance transaction in the month, USD only, other currencies counted. Cached 15 minutes. Stops above 20000 transactions.
- Minutes and calls (database, `admin_usage_between`): all calls in the month; minutes = seconds / 60 (not rounded).
- Per-minute and per-call lines (estimate): minutes or calls x owner-entered rate.
- Monthly lines (fixed): amount x days so far / days in month this month; full amount for last month.
- Total = sum of lines; actual = Twilio + Stripe fees; "from your rates" = estimate + fixed. Margin = revenue - total; margin share = margin / revenue. Cost per minute = total / minutes; per call = total / calls.
- Cost by organization (estimate plus actual share): (org minutes x per-minute rates) + (org calls x per-call rates) + Twilio total x org minutes / all minutes.

**Design notes:** The Actual / Estimate / Fixed badge on every line is essential and must not be lost. "Total costs" mixes actual and estimated numbers: keep the hint that splits them. Margin depends on revenue and must say "Needs revenue" rather than show a number. Keep "left out of the totals" warnings. Tabular numbers, up to 4 decimals for per-minute figures.

---

## CSV exports (`/admin/export/orgs`, `/admin/export/usage`)

**Purpose:** File downloads from the Organizations page. Routes, not pages.

**Who sees it / permissions:** `export` (owner, staff). Others get HTTP 403 with "Your staff role does not allow this change. Ask an owner." Over 10 downloads an hour: HTTP 429 "Too many changes in a short time. At most 30 a minute and 10 downloads an hour."

**Organizations CSV** (`organizations-{YYYY-MM-DD}.csv`): one row per organization, columns verbatim: "Organization", "Id", "Created (UTC)", "Status" (active or suspended), "Segment" (trial, paying, pilot, ended), "Plan", "Billing", "Trial ends", "Number", "Live" (yes or no), "Calls total", "Calls last 30 days", "Last call", "Health" (flag labels joined by "; "), "Stage", "Sales owner", "Next follow-up", "Tags" (joined by "; "), "Contact", "Contact phone", "Source", "Owner emails" (organization owners' sign-in emails, joined by "; ").

**Usage CSV** (`usage-{YYYY-MM-DD}.csv`): counts only, no caller numbers, names or transcripts. Sorted by most seconds first. Columns: "Organization", "Id", "Calls total", "Calls last 30 days", "Minutes last 30 days" (one decimal), "Estimated voice cost last 30 days (USD)" (only when `VOICE_COST_PER_MINUTE_USD` is set, otherwise empty), "Last call".

**States:** "Organizations could not be loaded: {reason}" (HTTP 503); "The download was not made because the audit event could not be written." (HTTP 503). Each download writes an audit event before the file is produced.

**Design notes:** Errors arrive as a plain text browser page today. The Usage CSV cost column is an estimate from an environment rate.

---

## Error page (`/admin` error boundary)

File: `app/admin/error.tsx`. Shown inside the shell when a page throws.

- Card with title "This admin page could not load".
- Text "Nothing was changed. Try again. If it keeps failing, check the server logs" plus " for reference {digest}" when a digest exists, then ".".
- Button "Try again" (dark), re-renders the page.

## Loading state (`/admin` loading)

File: `app/admin/loading.tsx` using `PageSkeleton rows={10} cards={6}`: a pulsing title bar, 6 grey tiles in a 3-column grid (sm), and a white card with 10 grey lines of varying width. `aria-busy="true"`, aria-label "Loading". Shared by every admin page.

---

## Shared message maps (`components/admin/form-bits.tsx`)

Used by Organizations (bulk), Organization (CRM and Features slots), CRM, User, Settings, Costs.

DONE: crm "CRM card saved." / note "Added to the timeline." / task_done "Task marked done." / task_open "Task opened again." / features "Features saved. The change is in the audit trail." / settings "Settings saved. The change is in the activity feed." / cost "Cost rate saved. The change is in the activity feed." / cost_removed "Cost rate removed. The change is in the activity feed." / admin_added "Admin added. They can open the panel the next time they load a page." / admin_removed "Admin removed." / role_changed "Role changed. It applies from their next page load." / bulk "Organizations updated. Each change is in its audit trail." / user_note "Note added." / disabled "Login disabled and signed out everywhere. The account and its data are kept." / enabled "Login enabled again."

ERRORS: role "Your staff role does not allow this change. Ask an owner. Nothing was changed." / rate "Too many changes in a short time. Wait a minute and try again. Nothing was changed." / confirm "Tick the confirmation box first. Nothing was changed." / confirm_name_paying "This is a paying customer: type the organization's name exactly. Nothing was changed." / none_picked "Tick at least one organization first." / too_many "Pick at most 200 organizations at a time." / bulk_input "Pick a stage, a sales owner email, or clear the owner. Nothing was changed." / note "Give a reason of 3 to 500 characters. It is kept in the audit trail. Nothing was changed." / stage "Pick a sales stage." / owner "The sales owner must be an email address." / date "Check the date." / tags "Up to 10 tags of up to 30 characters each, separated by commas." / too_long "A field is too long. Contact name and source take 120 characters, phone 40." / body "Write 1 to 4000 characters." / due_not_task "Only a task has a due date." / trial_days "Trial length must be 1 to 90 days." / trial_calls "Trial calls must be 1 to 10000." / announcement "The announcement takes up to 300 characters." / email "That is not an email address." / already_owner "That person is already an owner (named in PLATFORM_ADMIN_EMAILS)." / already_admin "That person is already an admin." / owner_only "Only an owner named in PLATFORM_ADMIN_EMAILS can add or remove admins." / self "You cannot disable your own login." / is_admin "This person is a platform admin. Remove them as admin first." / input "That request was not valid. Nothing was changed." / state "Nothing to change: it is already set that way." / not_found "Not found. It may have been deleted." / no_db "The server database key is not set." / cost "Give the cost a name (2 to 80 characters), a type, and an amount of 0 or more in US dollars. Nothing was changed." / failed (also any unknown code) "That did not save. Nothing was changed. Try again."

Shared fields: `Reason` = label "Reason (kept in the audit trail)", required, 3 to 500 characters, field name `note`. `Confirm` = a required checkbox with a sentence, value "yes".

---

## Inconsistencies found in the code (for the designer and developer)

1. Fixed: minute caps now check the staff role and the rate limit (organization caps need `account`, per-plan caps need `settings`).
2. "Extend trial" has a paying-customer typed-name field that can never appear (the form only shows for non-paying trials).
3. Two visual systems: Overview, Organizations, Organization header and Costs use the `kit` primitives; Health, CRM, Users, User, Activity, Status, Settings, the read-only settings view and parts of the Organization page use older plain styles (`text-lg` headings, `panel`, `pill`).
4. Nav says "Needs attention" and "Status"; the pages are titled "Health" and "Platform status".
5. Six audit actions have no human label in the Activity feed and the organization audit trail.
6. Result messages on the Organization page appear in three different places, often far from the form that was submitted.
7. CRM "Done" and cost rate saves lose the current view or month filter after redirect.
8. CRM, timeline, bulk edit, user notes and cost rates write audit events but ask for no reason or confirmation, unlike trial, plan, status, features, minutes, settings, login and admin changes.
9. Staff note textarea allows 2000 characters; the error message says 1 to 4000.
