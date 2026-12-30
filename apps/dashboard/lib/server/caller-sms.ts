import "server-only";

import { cleanLinks, findLink, MAX_TEXTS_PER_CALL, MAX_TEXTS_PER_NUMBER_PER_DAY, textBody } from "@/lib/core/caller-text";
import { sendTelnyxSms } from "@/lib/core/telnyx";
import { textingLive, type RegistrationStatus } from "@/lib/core/text-registration";
import { sendSms } from "@/lib/core/twilio";
import { adminDb } from "./admin-db";
import { config } from "./env";

export type TextResult = { ok: true; sent: string } | { ok: false; reason: string; options?: string[] };

// Texts a caller from the business's own number. Only the caller on the line (or the phone a booking
// was made for) is ever texted, never a number someone reads out for someone else.
export async function sendCallerText(
  orgId: string,
  input: { to: string; callId: string | null; kind: "booking" | "address" | "link" | "reminder"; link?: string; when?: string; service?: string },
): Promise<TextResult> {
  const c = config();
  if (!c.textingFeature) return { ok: false, reason: "texts_not_available" };
  if (!/^\+1\d{10}$/.test(input.to)) return { ok: false, reason: "not_a_mobile_number" };
  const db = adminDb();
  // Each business texts once its own registration is approved (or the old platform switch is on).
  if (!c.callerSms) {
    const { data: reg } = await db.from("text_registrations").select("status").eq("organization_id", orgId).maybeSingle();
    if (!textingLive(false, reg?.status as RegistrationStatus | undefined)) return { ok: false, reason: "texts_not_available" };
  }
  const [{ data: cfg }, { data: org }, { data: nums }] = await Promise.all([
    db.from("receptionist_configs").select("display_name, caller_texts_enabled, caller_text_links, caller_text_address, privacy_mode").eq("organization_id", orgId).maybeSingle(),
    db.from("organizations").select("name").eq("id", orgId).maybeSingle(),
    db.from("phone_numbers").select("e164, carrier, label, created_at").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(20),
  ]);
  if (!cfg?.caller_texts_enabled || cfg.privacy_mode) return { ok: false, reason: "texts_off" };
  // The business's main number, never a staff member's direct line.
  const from = (nums ?? []).find((n) => n.label !== "Direct line");
  if (!from) return { ok: false, reason: "no_number" };

  // Limits: a few texts a call, and a few a day to one number.
  const day = new Date(Date.now() - 86_400_000).toISOString();
  const [{ count: perCall }, { count: perDay }, { count: ever }] = await Promise.all([
    input.callId ? db.from("caller_texts").select("id", { count: "exact", head: true }).eq("call_id", input.callId) : Promise.resolve({ count: 0 }),
    db.from("caller_texts").select("id", { count: "exact", head: true }).eq("to_e164", input.to).gte("created_at", day),
    db.from("caller_texts").select("id", { count: "exact", head: true }).eq("to_e164", input.to).eq("organization_id", orgId).eq("status", "sent"),
  ]);
  if ((perCall ?? 0) >= MAX_TEXTS_PER_CALL || (perDay ?? 0) >= MAX_TEXTS_PER_NUMBER_PER_DAY) return { ok: false, reason: "too_many_texts" };

  const links = cleanLinks(cfg.caller_text_links);
  const link = input.kind === "link" ? findLink(links, input.link ?? "") : undefined;
  if (input.kind === "link" && !link) return { ok: false, reason: "no_such_link", options: links.map((l) => l.label) };
  const business = String(cfg.display_name || org?.name || "The business").slice(0, 60);
  const body = textBody(business, input.kind, { when: input.when, service: input.service, address: String(cfg.caller_text_address || ""), link: link ?? undefined }, (ever ?? 0) === 0);
  if (!body) return { ok: false, reason: input.kind === "address" ? "no_address_set" : "nothing_to_send" };

  const log = (status: "sent" | "failed", detail: string | null) =>
    db.from("caller_texts").insert({ organization_id: orgId, call_id: input.callId, to_e164: input.to, kind: input.kind, body, status, detail });
  try {
    if (from.carrier === "telnyx") {
      if (!c.telnyx) throw new Error("telnyx not configured");
      await sendTelnyxSms(c.telnyx, fetch, { from: String(from.e164), to: input.to, text: body });
    } else {
      if (!c.twilio) throw new Error("twilio not configured");
      await sendSms({ accountSid: c.twilio.accountSid, user: c.twilio.user, secret: c.twilio.secret }, fetch, { from: String(from.e164), to: input.to, body });
    }
  } catch (e) {
    await log("failed", e instanceof Error ? e.message.slice(0, 200) : "send failed");
    return { ok: false, reason: "text_failed" };
  }
  await log("sent", null);
  return { ok: true, sent: body };
}
