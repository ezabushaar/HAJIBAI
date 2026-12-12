// Staff notifications for new caller messages. Pure: the outbox store and the senders are passed
// in, so this file never reads the environment, never opens a connection and can be tested alone.
import { CarrierError } from "./twilio";
import { formatPhone, toE164 } from "./phone";
import { button, emailLayout, esc, facts, panel, section, textLink } from "./email-layout";

export type Channel = "email" | "sms";
export const MAX_RECIPIENTS = 10;

// One row the sender has taken from the outbox, with what the notification needs to say.
export type Claimed = {
  id: string;
  organization_id: string;
  message_id: string;
  channel: Channel;
  address: string;
  attempts: number;
  caller_name: string | null;
  callback_phone: string | null;
  callback_email: string | null;
  body: string;
  urgency: string;
  org_name: string;
};

export type Outcome = "sent" | "would_send" | "retry" | "failed";

export type OutboxStore = {
  claim(limit: number): Promise<Claimed[]>;
  // Returns the row's new status, or null when the row was not waiting on this sender.
  finish(id: string, outcome: Outcome, detail?: string | null): Promise<string | null>;
};

// Each sender returns the provider's id for what it sent.
export type Senders = {
  email?: (to: string, subject: string, text: string, html?: string) => Promise<string>;
  sms?: (to: string, body: string) => Promise<string>;
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// A recipient typed into the settings form. Phone numbers go through the shared phone helper.
export function parseRecipient(
  channel: string,
  raw: string,
): { channel: Channel; address: string } | { error: "channel" | "email" | "number" } {
  if (channel === "email") {
    const address = raw.trim().toLowerCase();
    if (address.length > 254 || !EMAIL.test(address)) return { error: "email" };
    return { channel, address };
  }
  if (channel === "sms") {
    const address = toE164(raw);
    return address ? { channel, address } : { error: "number" };
  }
  return { error: "channel" };
}

// Caller text is put on one line, so it can never add a header to an email or break a text.
const oneLine = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 3).trimEnd()}...` : s);

export function messageLink(siteUrl: string, messageId: string): string {
  return `${siteUrl.replace(/\/+$/, "")}/dashboard/messages#m-${messageId}`;
}

export function composeNotification(n: Claimed, siteUrl: string): { subject: string; text: string; html: string; sms: string } {
  const name = clip(oneLine(n.caller_name), 80) || "Unknown caller";
  const org = clip(oneLine(n.org_name), 80);
  const callback = n.callback_phone ? formatPhone(n.callback_phone) : n.callback_email ? oneLine(n.callback_email) : "no contact given";
  const reason = oneLine(n.body);
  const urgent = n.urgency === "urgent";
  const link = messageLink(siteUrl, n.message_id);
  const subject = `${urgent ? "Urgent" : "New"} message for ${org} from ${name}`;
  const text = [
    `A caller left a message with your receptionist.`,
    ``,
    `Caller: ${name}`,
    `Call back: ${callback}`,
    `Reason: ${clip(reason, 2000)}`,
    `Urgency: ${urgent ? "urgent" : "normal"}`,
    ``,
    `Open the message: ${link}`,
  ].join("\n");
  // Two text segments at most. The link always fits; the reason is shortened to make room.
  const head = `${urgent ? "URGENT " : ""}New message for ${org}: ${name}, call back ${callback}.`;
  const room = 320 - head.length - link.length - 2;
  const sms = room > 10 ? `${head} ${clip(reason, room)} ${link}` : `${clip(head, 320 - link.length - 1)} ${link}`;
  const phone = n.callback_phone ? n.callback_phone.replace(/[^\d+]/g, "") : null;
  const html = emailLayout({
    preheader: clip(reason, 110) || `${name} left a message.`,
    eyebrow: `${org} · New message`,
    title: `${name} left a message`,
    tone: urgent ? "urgent" : "normal",
    meta: "A caller left a message with your receptionist.",
    body: [
      section(`<div style="font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#667085;padding-bottom:8px">Their message</div>${panel(esc(clip(reason, 2000)) || "No details given.", urgent ? "urgent" : "normal")}`, 20),
      section(facts([["Caller", name], ["Call back", callback], ["Urgency", urgent ? "Urgent" : "Normal"]]), 18),
    ].join(""),
    actions: `${button(link, "Open the message", urgent ? "urgent" : "normal")}${phone ? `&nbsp;&nbsp;&nbsp;${textLink(`tel:${phone}`, `Call ${callback}`)}` : ""}`,
    footnote: "You get this email because you are on this business's message alerts. Change who gets them in Receptionist, Notifications.",
    siteUrl,
  });
  return { subject, text, html, sms };
}

// A failure that will not change on a retry: the carrier refused the request (4xx other than
// too many requests), or the mail server answered with a permanent 5xx code.
export function isPermanentFailure(e: unknown): boolean {
  if (e instanceof CarrierError) return e.status >= 400 && e.status < 500 && e.status !== 429;
  const code = (e as { responseCode?: unknown } | null)?.responseCode;
  return typeof code === "number" && code >= 500 && code < 600;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : "unknown error").slice(0, 300);

// Takes what is due from the outbox and delivers it. While real sending is off, every row is
// recorded as "would send" and no sender is called. A row is only ever reported on once.
export async function deliverPending(input: {
  store: OutboxStore;
  senders: Senders;
  allowRealOutbound: boolean;
  siteUrl: string;
  limit?: number;
}): Promise<{ sent: number; wouldSend: number; retrying: number; failed: number }> {
  const out = { sent: 0, wouldSend: 0, retrying: 0, failed: 0 };
  const rows = await input.store.claim(input.limit ?? 20);
  for (const row of rows) {
    if (!input.allowRealOutbound) {
      await input.store.finish(row.id, "would_send", null);
      out.wouldSend++;
      continue;
    }
    const note = composeNotification(row, input.siteUrl);
    const send =
      row.channel === "email"
        ? input.senders.email && (() => input.senders.email!(row.address, note.subject, note.text, note.html))
        : input.senders.sms && (() => input.senders.sms!(row.address, note.sms));
    if (!send) {
      await input.store.finish(row.id, "failed", `${row.channel === "email" ? "email" : "text message"} sending is not set up`);
      out.failed++;
      continue;
    }
    let ref: string;
    try {
      ref = await send();
    } catch (e) {
      const permanent = isPermanentFailure(e);
      const status = await input.store.finish(row.id, permanent ? "failed" : "retry", errorText(e));
      if (status === "failed") out.failed++;
      else out.retrying++;
      continue;
    }
    await input.store.finish(row.id, "sent", ref);
    out.sent++;
  }
  return out;
}
