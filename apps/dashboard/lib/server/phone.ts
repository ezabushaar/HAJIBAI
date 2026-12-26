import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import type { PhoneContext, PhoneDeps } from "@/lib/core/phone-flow";
import { companyNumber, E911_NOTICE_VERSION, e911Status, nextCarrierStep, type Line, type Location, type NumberRow } from "@/lib/core/phone-system";
import { createEmergencyAddress, emergencyState, setEmergencyAddress, type FetchLike } from "@/lib/core/twilio";
import { createTelnyxEmergencyAddress, enableTelnyxEmergency, findOwnedNumber, telnyxE911Status, telnyxEmergencyState } from "@/lib/core/telnyx";
import { adminDb } from "./admin-db";
import { telnyxCreds, telnyxFetch } from "./telnyx";
import { config } from "./env";
import { sendMail } from "./mailer";
import { outboundDeps } from "./outbound";

const LINE_COLS =
  "id, user_id, extension, display_name, direct_e164, cell_e164, ring_browser, ring_cell, take_calls, caller_id, enabled, location_id, location_confirmed_at, location_ip_hash";
const LOC_COLS = "id, label, street, detail, city, state, postal, owned_by, carrier_address_sid, carrier_status";

// A salted hash of the visitor's address: only used to notice that someone's connection changed,
// so the phone asks them to confirm where they are before the next outside call.
export function ipHash(req: Request): string | null {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim();
  const salt = config().serviceKey?.slice(-12);
  if (!ip || !salt) return null;
  return createHash("sha256").update(`${salt}:line:${ip}`).digest("hex");
}

export async function loadPhoneContext(orgId: string, userId: string): Promise<PhoneContext> {
  const db = adminDb();
  const [org, cfg, lines, notice, locs, nums, members, settings] = await Promise.all([
    db.from("organizations").select("name").eq("id", orgId).maybeSingle(),
    db.from("receptionist_configs").select("display_name, timezone").eq("organization_id", orgId).maybeSingle(),
    db.from("team_lines").select(LINE_COLS).eq("organization_id", orgId),
    db.from("e911_notices").select("version").eq("organization_id", orgId).eq("user_id", userId).eq("version", E911_NOTICE_VERSION).maybeSingle(),
    db.from("emergency_locations").select(LOC_COLS).eq("organization_id", orgId),
    db.from("phone_numbers").select("e164, created_at, e911_location_id, e911_status").eq("organization_id", orgId),
    db.from("memberships").select("user_id, role").eq("organization_id", orgId).in("role", ["owner", "admin"]),
    db.from("phone_settings").select("e911_notify_emails, ring_seconds").eq("organization_id", orgId).maybeSingle(),
  ]);
  let allLines = (lines.data ?? []) as Line[];
  const numbers = (nums.data ?? []) as Array<NumberRow & { created_at: string }>;
  // The phone belongs to the owner: the owner gets the business line the first time they open it,
  // with no setup. Nobody else has one.
  if (!allLines.some((l) => l.user_id === userId)) {
    const mine = await ownerLine(orgId, userId, allLines, (locs.data ?? []) as Location[]);
    if (mine) allLines = [...allLines, mine];
  }
  const emails: string[] = [];
  for (const m of (members.data ?? []).slice(0, 10)) {
    try {
      const { data } = await db.auth.admin.getUserById(m.user_id as string);
      if (data?.user?.email) emails.push(data.user.email);
    } catch {
      // The dashboard alert still reaches them.
    }
  }
  return {
    business: ((cfg.data?.display_name as string) || (org.data?.name as string) || "your business").trim(),
    line: allLines.find((l) => l.user_id === userId) ?? null,
    lines: allLines,
    noticeAccepted: Boolean(notice.data),
    // A person sees business locations and their own; everyone else's home stays private.
    locations: ((locs.data ?? []) as Location[]).filter((l) => !l.owned_by || l.owned_by === userId),
    numbers,
    company: companyNumber(numbers, allLines),
    adminEmails: emails,
    extraEmails: (settings.data?.e911_notify_emails as string[] | undefined) ?? [],
    ringSeconds: (settings.data?.ring_seconds as number | undefined) ?? 25,
    timeZone: (cfg.data?.timezone as string | undefined) ?? null,
  };
}

async function ownerLine(orgId: string, userId: string, lines: Line[], locs: Location[]): Promise<Line | null> {
  const db = adminDb();
  const { data: m } = await db.from("memberships").select("role").eq("organization_id", orgId).eq("user_id", userId).maybeSingle();
  if (m?.role !== "owner") return null;
  const used = new Set(lines.map((l) => l.extension));
  const extension = ["100", "101", "102", "103", "104", "105"].find((e) => !used.has(e)) ?? "199";
  const business = locs.filter((l) => !l.owned_by)[0]?.id ?? null;
  const { data } = await db
    .from("team_lines")
    .insert({ organization_id: orgId, user_id: userId, extension, display_name: "Owner", take_calls: false, location_id: business })
    .select(LINE_COLS)
    .maybeSingle();
  return (data as Line | null) ?? null;
}

export function phoneDeps(): PhoneDeps | null {
  const base = outboundDeps();
  if (!base) return null;
  const db = adminDb();
  const c = config();
  return {
    ...base,
    phoneContext: loadPhoneContext,
    async insertEmergency(row) {
      const { error } = await db.from("emergency_calls").insert(row);
      if (error) throw new Error("emergency call not recorded");
    },
    async updateEmergency(orgId, id, patch) {
      await db.from("emergency_calls").update(patch).eq("organization_id", orgId).eq("id", id);
    },
    sendMail: (to, mail) => sendMail(to, mail),
    background(work) {
      // Started now, so it runs alongside the call; after() keeps the function alive until it ends.
      const running = work().catch((e) => console.error("background step failed", e instanceof Error ? e.message : "unknown"));
      after(() => running);
    },
    async insertRing(row) {
      const { data, error } = await db.from("rings").insert(row).select("id").single();
      if (error) throw new Error("ring not saved");
      return data.id as string;
    },
    async claimRing(orgId, userId, ringId, now) {
      const { data: line } = await db.from("team_lines").select("id").eq("organization_id", orgId).eq("user_id", userId).maybeSingle();
      if (!line) return null;
      // One update decides it: only a ringing, unexpired ring on this person's own line.
      const { data } = await db
        .from("rings")
        .update({ status: "answered", answered_via: "browser" })
        .eq("id", ringId)
        .eq("organization_id", orgId)
        .eq("line_id", line.id)
        .eq("status", "ringing")
        .gt("expires_at", now.toISOString())
        .select("room, line_id")
        .maybeSingle();
      return (data as { room: string; line_id: string } | null) ?? null;
    },
    async setRing(orgId, userId, ringId, status) {
      const { data: line } = await db.from("team_lines").select("id").eq("organization_id", orgId).eq("user_id", userId).maybeSingle();
      if (!line) return;
      await db.from("rings").update({ status }).eq("id", ringId).eq("line_id", line.id).eq("status", "ringing");
    },
    async lineToken(room, identity, name) {
      if (!c.livekitWeb) throw new Error("LiveKit is not configured");
      const lk = c.livekitWeb;
      const token = new AccessToken(lk.key, lk.secret, { identity, name, ttl: "4h" });
      token.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true, canUpdateOwnMetadata: false });
      return { url: lk.wsUrl, token: await token.toJwt() };
    },
  };
}


// ---- 911 addresses at the carrier ----------------------------------------------------------

// Registering 911 addresses costs money per number per month, so it waits for the owner's switch.
export const e911ProvisioningOn = () => process.env.E911_PROVISIONING?.trim() === "1" && config().twilio !== null;

const carrierFetch: FetchLike = (url, init) => fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(12_000) });

// One step toward the number carrying the address it should. Safe to run again at any time.
export async function syncNumberE911(orgId: string, e164: string): Promise<string> {
  const db = adminDb();
  const tw = config().twilio;
  if (!e911ProvisioningOn() || !tw) return "off";
  const creds = { accountSid: tw.accountSid, user: tw.user, secret: tw.secret };
  const { data: num } = await db
    .from("phone_numbers")
    .select("e164, e911_location_id, e911_status, carrier")
    .eq("organization_id", orgId)
    .eq("e164", e164)
    .maybeSingle();
  if (!num) return "no_number";
  if (num.carrier === "telnyx") return syncTelnyxE911(orgId, e164, num.e911_location_id as string | null);
  const { data: loc } = num.e911_location_id
    ? await db.from("emergency_locations").select(LOC_COLS).eq("id", num.e911_location_id).eq("organization_id", orgId).maybeSingle()
    : { data: null };
  const save = (patch: Record<string, unknown>) =>
    db.from("phone_numbers").update({ ...patch, e911_checked_at: new Date().toISOString() }).eq("organization_id", orgId).eq("e164", e164);
  try {
    const pn = await emergencyState(creds, carrierFetch, e164);
    if (!pn) {
      await save({ e911_status: "failed", e911_detail: "number not found at the carrier" });
      return "not_found";
    }
    const step = nextCarrierStep(
      { ...(num as NumberRow), carrierAddressSid: pn.addressSid, carrierStatus: pn.status },
      loc ? { id: loc.id as string, carrier_address_sid: (loc.carrier_address_sid as string | null) ?? null } : null,
    );
    if (step.do === "create_address" && loc) {
      const { data: org } = await db.from("organizations").select("name").eq("id", orgId).maybeSingle();
      const sid = await createEmergencyAddress(creds, carrierFetch, {
        customerName: (org?.name as string) || "Business",
        friendlyName: loc.label as string,
        street: loc.street as string,
        detail: loc.detail as string,
        city: loc.city as string,
        region: loc.state as string,
        postal: loc.postal as string,
      });
      await db.from("emergency_locations").update({ carrier_address_sid: sid, carrier_status: "registered", carrier_detail: null }).eq("id", loc.id);
      await setEmergencyAddress(creds, carrierFetch, pn.sid, sid);
    } else if (step.do === "remove") {
      await setEmergencyAddress(creds, carrierFetch, pn.sid, "");
    } else if (step.do === "assign") {
      await setEmergencyAddress(creds, carrierFetch, pn.sid, step.addressSid);
    }
    const after = step.do === "nothing" || step.do === "check" ? pn : await emergencyState(creds, carrierFetch, e164);
    const holdsWanted = Boolean(loc?.carrier_address_sid && after?.addressSid === loc.carrier_address_sid) || step.do === "create_address";
    await save({ e911_status: e911Status(after?.status, holdsWanted), e911_detail: null });
    return step.do;
  } catch (e) {
    const message = e instanceof Error ? e.message.slice(0, 120) : "carrier error";
    if (loc && !loc.carrier_address_sid) {
      await db.from("emergency_locations").update({ carrier_status: "failed", carrier_detail: message }).eq("id", loc.id);
    }
    await save({ e911_status: "failed", e911_detail: message });
    return "failed";
  }
}

// The same for a number bought from Telnyx: the address is checked and saved at Telnyx once, then
// put on the number, which starts Telnyx's monthly 911 charge for it.
async function syncTelnyxE911(orgId: string, e164: string, locationId: string | null): Promise<string> {
  const db = adminDb();
  const creds = telnyxCreds();
  const save = (patch: Record<string, unknown>) =>
    db.from("phone_numbers").update({ ...patch, e911_checked_at: new Date().toISOString() }).eq("organization_id", orgId).eq("e164", e164);
  if (!creds) {
    await save({ e911_status: "failed", e911_detail: "Telnyx is not connected" });
    return "failed";
  }
  if (!locationId) {
    await save({ e911_status: "none", e911_detail: null });
    return "nothing";
  }
  const { data: loc } = await db.from("emergency_locations").select(`${LOC_COLS}, telnyx_address_id`).eq("id", locationId).eq("organization_id", orgId).maybeSingle();
  if (!loc) return "no_location";
  try {
    const owned = await findOwnedNumber(creds, telnyxFetch, e164);
    if (!owned) {
      await save({ e911_status: "failed", e911_detail: "number not found at Telnyx" });
      return "not_found";
    }
    let addressId = (loc.telnyx_address_id as string | null) ?? null;
    if (!addressId) {
      const { data: org } = await db.from("organizations").select("name").eq("id", orgId).maybeSingle();
      addressId = await createTelnyxEmergencyAddress(creds, telnyxFetch, {
        business: (org?.name as string) || "Business",
        street: loc.street as string,
        detail: loc.detail as string | null,
        city: loc.city as string,
        region: loc.state as string,
        postal: loc.postal as string,
        phone: e164,
      });
      await db.from("emergency_locations").update({ telnyx_address_id: addressId, carrier_detail: null }).eq("id", loc.id);
    }
    let state = await telnyxEmergencyState(creds, telnyxFetch, owned.sid);
    if (!state.enabled || state.addressId !== addressId) state = await enableTelnyxEmergency(creds, telnyxFetch, owned.sid, addressId);
    await save({ e911_status: telnyxE911Status(state, addressId), e911_detail: state.status === "provisioning-failed" ? "Telnyx could not turn on 911 for this number" : null });
    return "telnyx";
  } catch (e) {
    const message = e instanceof Error ? e.message.slice(0, 200) : "carrier error";
    await db.from("emergency_locations").update({ carrier_detail: message }).eq("id", loc.id);
    await save({ e911_status: "failed", e911_detail: message });
    return "failed";
  }
}

// After someone confirms where they are: a direct number follows them to the new address.
export async function followLine(orgId: string, userId: string): Promise<void> {
  const db = adminDb();
  const { data: line } = await db.from("team_lines").select("direct_e164, location_id").eq("organization_id", orgId).eq("user_id", userId).maybeSingle();
  if (!line?.direct_e164 || !line.location_id) return;
  const { data: num } = await db.from("phone_numbers").select("e911_location_id, e911_status").eq("organization_id", orgId).eq("e164", line.direct_e164).maybeSingle();
  if (num && num.e911_location_id !== line.location_id) {
    await db
      .from("phone_numbers")
      .update({ e911_location_id: line.location_id, e911_status: num.e911_status === "none" ? "none" : "removing" })
      .eq("organization_id", orgId)
      .eq("e164", line.direct_e164);
  }
  await syncNumberE911(orgId, line.direct_e164);
}

// Everything 911 for a business, done for them: every number without a 911 address gets one (the
// business number takes the business address; a direct number takes its owner's confirmed place,
// or the business address until they confirm one), then each is registered with the carrier under
// the business's own name. Safe to run any time; returns why it could not, if it could not.
export async function autoE911(orgId: string): Promise<"done" | "no_address" | "no_number"> {
  const db = adminDb();
  const [{ data: locs }, { data: nums }, { data: lines }] = await Promise.all([
    db.from("emergency_locations").select("id, owned_by, created_at").eq("organization_id", orgId).is("owned_by", null).order("created_at"),
    db.from("phone_numbers").select("e164, created_at, e911_location_id, e911_status").eq("organization_id", orgId),
    db.from("team_lines").select("direct_e164, location_id").eq("organization_id", orgId),
  ]);
  const business = (locs ?? [])[0]?.id as string | undefined;
  if (!nums?.length) return "no_number";
  if (!business) return "no_address";
  for (const n of nums) {
    if (n.e911_location_id) continue;
    const owner = (lines ?? []).find((l) => l.direct_e164 === n.e164);
    const want = (owner?.location_id as string | null) ?? business;
    await db.from("phone_numbers").update({ e911_location_id: want }).eq("organization_id", orgId).eq("e164", n.e164);
  }
  for (const n of nums) await syncNumberE911(orgId, n.e164 as string).catch(() => "failed");
  return "done";
}
