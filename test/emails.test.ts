import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AUTH_EMAIL_KINDS, authEmail } from "../apps/dashboard/lib/core/auth-emails.js";
import { callEmail } from "../apps/dashboard/lib/core/call-email.js";
import { emailLayout } from "../apps/dashboard/lib/core/email-layout.js";
import { briefingEmail } from "../apps/dashboard/lib/core/insights.js";
import { composeNotification } from "../apps/dashboard/lib/core/notify.js";
import { emergencyEmail } from "../apps/dashboard/lib/core/phone-system.js";

// Every email HAJIB.AI sends wears the same identity. These tests check the shared parts are in
// each one and that the Supabase templates in supabase/templates match the code that builds them.
// Run with WRITE_EMAILS=1 to rewrite the templates; EMAIL_PREVIEWS=<dir> also writes samples.

const DIR = "supabase/templates";
const SITE = "https://hajib.ai";

const samples = () => ({
  call: callEmail(
    {
      id: "c1",
      caller: "(317) 555-0142",
      callerName: "Sara Haddad",
      startedAt: "2026-12-11T23:14:00Z",
      seconds: 134,
      summary: "Wants to cater a party of 40 next Saturday at 6 PM. Asked about the mixed grill tray and delivery to Carmel. Please call back to confirm the menu and price.",
      tags: ["new_lead", "order"],
      timeZone: "America/Indiana/Indianapolis",
    },
    "Bayt Grill",
    SITE,
  ),
  urgentCall: callEmail(
    {
      id: "c2",
      caller: "(317) 555-0199",
      callerName: null,
      startedAt: "2026-12-12T02:05:00Z",
      seconds: 61,
      summary: "Water is leaking from the ceiling under the upstairs bathroom. Needs someone tonight.",
      tags: ["urgent", "existing_customer"],
      timeZone: "America/Indiana/Indianapolis",
      reviewReason: "Caller asked for a price for an emergency visit, which has no approved answer.",
    },
    "Riverside Plumbing",
    SITE,
  ),
  digest: briefingEmail({
    orgName: "Bayt Grill",
    calls: 23,
    leads: 4,
    complaints: 1,
    orders: 6,
    newMessages: [
      { name: "Omar K.", body: "Order for pickup at noon was missing the hummus. Wants a call back.", urgent: true, overdue: false },
      { name: "Lina", body: "Asking if you can host a birthday dinner for 12 on Friday.", urgent: false, overdue: true },
      { name: "(317) 555-0177", body: "Wants to know if the lamb is halal.", urgent: false, overdue: false },
    ],
    estimateCents: null,
    siteUrl: SITE,
    toCheck: [{ id: "c9", name: "(317) 555-0123", reason: "Asked about gluten-free options; no approved answer." }],
  }),
  message: composeNotification(
    {
      id: "n1",
      organization_id: "o1",
      message_id: "m1",
      channel: "email",
      address: "owner@example.com",
      attempts: 0,
      caller_name: "Ahmad Saleh",
      callback_phone: "+13175550188",
      callback_email: null,
      body: "Needs 20 cases of the 1 liter water and 10 boxes of chips for Monday. Same delivery address as last time.",
      urgency: "normal",
      org_name: "Brothers Wholesale",
    },
    SITE,
  ),
  emergency: emergencyEmail({
    business: "Bayt Grill",
    caller: "Omar",
    extension: "101",
    dialed: "911",
    callback: "+13175550100",
    location: "1200 W Main St, Carmel, IN 46032",
    registered: true,
    when: "Fri, Dec 11, 2026, 9:10 PM EST",
    siteUrl: SITE,
  }),
});

describe("email identity", () => {
  const all = samples();

  it("every email carries the wordmark, a plain text part and a way to stop it", () => {
    for (const [name, m] of Object.entries(all)) {
      expect(m.html, name).toContain('HAJIB<span class="hb-dot" style="color:#007a69">.</span>AI');
      expect(m.html, name).toContain("#f4f7f7");
      expect(m.text.length, name).toBeGreaterThan(40);
      expect(m.html, name).toMatch(/You get this|Every owner and admin/);
      expect(m.html, name).toContain("prefers-color-scheme:dark");
      // Motion only for readers who have not asked for reduced motion, and never on the hidden content of a client without it.
      const motion = m.html.split("<style>")[2] ?? "";
      expect(motion, name).toContain("@media (prefers-reduced-motion:no-preference){");
      expect(m.html.split("<style>")[1], name).not.toContain("@keyframes");
      expect(m.html.replace(motion, ""), name).not.toContain("animation:");
      expect(m.html, name).toContain('aria-label="HAJIB.AI"');
    }
  });

  it("has no em or en dashes in what people read", () => {
    for (const [name, m] of Object.entries(all)) expect(`${m.subject}${m.text}${m.html}`, name).not.toMatch(/[–—]/);
    for (const kind of AUTH_EMAIL_KINDS) expect(authEmail(kind).html + authEmail(kind).subject, kind).not.toMatch(/[–—]/);
  });

  it("every email a person can switch off links straight to the setting", () => {
    expect(all.call.html).toContain("/dashboard/settings/calls");
    expect(all.digest.html).toContain("/dashboard/settings/smart");
    expect(all.message.html).toContain("/dashboard/settings/notifications");
  });

  it("urgent mail looks urgent and calm mail does not", () => {
    expect(all.urgentCall.html).toContain(">Urgent</span>");
    expect(all.emergency.html).toContain(">Urgent</span>");
    expect(all.call.html).not.toContain(">Urgent</span>");
    expect(all.message.html).not.toContain(">Urgent</span>");
  });

  it("escapes everything a caller or owner typed", () => {
    const m = emailLayout({ preheader: "<x>", eyebrow: "A & B", title: "<script>alert(1)</script>", body: "", footnote: "f" });
    expect(m).not.toContain("<script>");
    expect(m).toContain("&lt;script&gt;");
    expect(m).toContain("A &amp; B");
    const n = composeNotification(
      { ...({} as never), id: "n", message_id: "m", caller_name: "<b>Eve</b>", body: "<img src=x>", urgency: "urgent", org_name: "O", callback_phone: null, callback_email: null } as never,
      SITE,
    );
    expect(n.html).not.toContain("<img src=x>");
    expect(n.html).not.toContain("<b>Eve</b>");
  });

  it("the call back link only dials digits", () => {
    expect(all.call.html).toContain('href="tel:3175550142"');
    expect(all.message.html).toContain('href="tel:+13175550188"');
  });
});

describe("Supabase sign-in templates", () => {
  if (process.env.WRITE_EMAILS) {
    mkdirSync(DIR, { recursive: true });
    for (const kind of AUTH_EMAIL_KINDS) writeFileSync(`${DIR}/${kind}.html`, authEmail(kind).html);
    writeFileSync(`${DIR}/subjects.json`, `${JSON.stringify(Object.fromEntries(AUTH_EMAIL_KINDS.map((k) => [k, authEmail(k).subject])), null, 2)}\n`);
  }
  const previews = process.env.EMAIL_PREVIEWS;
  if (previews) {
    mkdirSync(previews, { recursive: true });
    for (const [name, m] of Object.entries(samples())) writeFileSync(`${previews}/${name}.html`, m.html);
    for (const kind of AUTH_EMAIL_KINDS) writeFileSync(`${previews}/auth-${kind}.html`, authEmail(kind).html);
  }

  it("each template file matches the code that builds it", () => {
    for (const kind of AUTH_EMAIL_KINDS) {
      expect(existsSync(`${DIR}/${kind}.html`), `${kind}: run WRITE_EMAILS=1 npx vitest run test/emails.test.ts`).toBe(true);
      expect(readFileSync(`${DIR}/${kind}.html`, "utf8"), kind).toBe(authEmail(kind).html);
    }
    const subjects = JSON.parse(readFileSync(`${DIR}/subjects.json`, "utf8")) as Record<string, string>;
    for (const kind of AUTH_EMAIL_KINDS) expect(subjects[kind]).toBe(authEmail(kind).subject);
  });

  it("each template uses Supabase's link or code and nothing else of the account", () => {
    for (const kind of AUTH_EMAIL_KINDS) {
      const html = authEmail(kind).html;
      expect(html, kind).toMatch(kind === "reauthentication" ? /\{\{ \.Token \}\}/ : /href="\{\{ \.ConfirmationURL \}\}"/);
      const vars = [...html.matchAll(/\{\{\s*\.(\w+)\s*\}\}/g)].map((m) => m[1]);
      for (const v of vars) expect(["ConfirmationURL", "SiteURL", "Token", "NewEmail"], `${kind} uses ${v}`).toContain(v);
    }
  });
});
