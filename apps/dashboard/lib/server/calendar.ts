import "server-only";

import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { type Busy, freeSlots, localLabel, pickSpread, todayIn, zonedToUtc, type DayException, type Window } from "@/lib/core/booking";
import { accessToken, busyTimes, CalendarError, createEvent, deleteEvent, type OAuthApp, type Provider } from "@/lib/core/calendar";
import { adminDb } from "./admin-db";
import { config } from "./env";

// ---- keys -------------------------------------------------------------------------------------
// Both keys are derived from the Supabase service key, which the website and the voice agent
// already hold, so no new secret is needed. Rotating that key means calendars are connected again.

function derived(purpose: string): Buffer {
  const base = config().serviceKey;
  if (!base) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  return Buffer.from(hkdfSync("sha256", base, "hajib", purpose, 32));
}

export function sealToken(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", derived("calendar-tokens"), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

export function openToken(sealed: string): string {
  const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", derived("calendar-tokens"), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString("utf8");
}

// Requests from the voice agent carry an HMAC of "<unix seconds>.<body>" made with the same
// derived key. Five minutes of clock difference are allowed.
export function agentSignatureOk(body: string, ts: string | null, sig: string | null, now = Date.now()): boolean {
  if (!ts || !sig || !/^\d+$/.test(ts) || Math.abs(now / 1000 - Number(ts)) > 300) return false;
  const want = createHmac("sha256", derived("agent-api")).update(`${ts}.${body}`).digest();
  const got = Buffer.from(sig, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}

// ---- connection -------------------------------------------------------------------------------

export function oauthApp(provider: Provider): OAuthApp | null {
  const c = config();
  return provider === "google" ? c.googleCalendar : c.microsoftCalendar;
}

export function redirectUri(provider: Provider): string {
  return `${config().siteUrl}/api/calendar/${provider}/callback`;
}

type Connection = { provider: Provider; calendar_id: string; refresh_token_enc: string; account_email: string };

async function connection(orgId: string): Promise<Connection | null> {
  const { data } = await adminDb()
    .from("calendar_connections")
    .select("provider, calendar_id, refresh_token_enc, account_email")
    .eq("organization_id", orgId)
    .maybeSingle();
  return (data as Connection | null) ?? null;
}

async function access(orgId: string, conn: Connection): Promise<string> {
  const app = oauthApp(conn.provider);
  if (!app) throw new CalendarError("calendar app is not set up", 503);
  try {
    const t = await accessToken(conn.provider, app, fetch, openToken(conn.refresh_token_enc));
    if (t.refresh) {
      await adminDb().from("calendar_connections").update({ refresh_token_enc: sealToken(t.refresh), last_error: null }).eq("organization_id", orgId);
    }
    return t.access;
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 200) : "calendar error";
    await adminDb().from("calendar_connections").update({ last_error: msg }).eq("organization_id", orgId);
    throw e;
  }
}

// ---- booking ----------------------------------------------------------------------------------

type Setup = {
  tz: string;
  rules: { bufferMinutes: number; noticeHours: number; daysAhead: number };
  windows: Window[];
  exceptions: Map<string, DayException>;
  services: Array<{ id: string; name: string; minutes: number; price_note: string }>;
  enabled: boolean;
};

async function setup(orgId: string): Promise<Setup> {
  const db = adminDb();
  const [{ data: cfg }, { data: services }] = await Promise.all([
    db
      .from("receptionist_configs")
      .select("timezone, booking_enabled, booking_hours_label, booking_buffer_minutes, booking_notice_hours, booking_days_ahead")
      .eq("organization_id", orgId)
      .maybeSingle(),
    db.from("booking_services").select("id, name, minutes, price_note").eq("organization_id", orgId).eq("active", true).order("created_at"),
  ]);
  const { data: hours } = await db.from("hours_windows").select("label, weekday, opens, closes").eq("organization_id", orgId);
  const labels = [...new Set((hours ?? []).map((h) => String(h.label)))];
  const label = (cfg?.booking_hours_label as string | null) || labels[0] || "";
  const { data: ex } = await db
    .from("schedule_exceptions")
    .select("on_date, closed, opens, closes, label")
    .eq("organization_id", orgId)
    .gte("on_date", new Date(Date.now() - 86_400_000).toISOString().slice(0, 10));
  const exceptions = new Map<string, DayException>();
  for (const e of ex ?? []) {
    if (e.label && e.label !== label) continue;
    exceptions.set(String(e.on_date), { closed: !!e.closed, opens: e.opens as string | null, closes: e.closes as string | null });
  }
  return {
    tz: (cfg?.timezone as string) || "America/New_York",
    enabled: !!cfg?.booking_enabled,
    rules: {
      bufferMinutes: Number(cfg?.booking_buffer_minutes ?? 0),
      noticeHours: Number(cfg?.booking_notice_hours ?? 2),
      daysAhead: Number(cfg?.booking_days_ahead ?? 30),
    },
    windows: (hours ?? []).filter((h) => h.label === label).map((h) => ({ weekday: Number(h.weekday), opens: String(h.opens), closes: String(h.closes) })),
    exceptions,
    services: (services ?? []) as Setup["services"],
  };
}

function matchService(services: Setup["services"], name: string) {
  const n = name.trim().toLowerCase();
  return services.find((s) => s.name.toLowerCase() === n) ?? services.find((s) => s.name.toLowerCase().includes(n) || n.includes(s.name.toLowerCase())) ?? (services.length === 1 ? services[0] : null);
}

export type SlotsResult =
  | { ok: true; service: string; minutes: number; day: string; times: Array<{ start: string; label: string }> }
  | { ok: false; reason: string; services?: string[] };

export async function findSlots(orgId: string, serviceName: string, day: string): Promise<SlotsResult> {
  const s = await setup(orgId);
  if (!s.enabled) return { ok: false, reason: "booking_off" };
  const conn = await connection(orgId);
  if (!conn) return { ok: false, reason: "no_calendar" };
  const service = matchService(s.services, serviceName);
  if (!service) return { ok: false, reason: "unknown_service", services: s.services.map((x) => x.name) };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, reason: "bad_date" };
  const from = zonedToUtc(day, "00:00", s.tz);
  const busy: Busy[] = await busyTimes(conn.provider, fetch, await access(orgId, conn), conn.calendar_id, from, from + 86_400_000 + 3_600_000);
  const all = freeSlots({ day, tz: s.tz, now: Date.now(), windows: s.windows, exception: s.exceptions.get(day) ?? null, busy, rules: { minutes: service.minutes, ...s.rules } });
  return {
    ok: true,
    service: service.name,
    minutes: service.minutes,
    day,
    times: pickSpread(all).map((t) => ({ start: new Date(t).toISOString(), label: localLabel(t, s.tz) })),
  };
}

export type BookResult = { ok: true; id: string; when: string; service: string } | { ok: false; reason: string };

export async function book(
  orgId: string,
  input: { service: string; start: string; name: string; phone: string; notes: string; callId: string | null },
): Promise<BookResult> {
  const s = await setup(orgId);
  if (!s.enabled) return { ok: false, reason: "booking_off" };
  const conn = await connection(orgId);
  if (!conn) return { ok: false, reason: "no_calendar" };
  const service = matchService(s.services, input.service);
  if (!service) return { ok: false, reason: "unknown_service" };
  const start = Date.parse(input.start);
  if (!Number.isFinite(start)) return { ok: false, reason: "bad_time" };
  const day = todayIn(s.tz, start);
  const token = await access(orgId, conn);
  // Check again right before booking: the slot may have been taken since it was offered.
  const from = zonedToUtc(day, "00:00", s.tz);
  const busy = await busyTimes(conn.provider, fetch, token, conn.calendar_id, from, from + 86_400_000 + 3_600_000);
  const free = freeSlots({ day, tz: s.tz, now: Date.now(), windows: s.windows, exception: s.exceptions.get(day) ?? null, busy, rules: { minutes: service.minutes, ...s.rules, stepMinutes: 5 } });
  if (!free.includes(start)) return { ok: false, reason: "time_taken" };
  const end = start + service.minutes * 60_000;
  const name = input.name.trim().slice(0, 80) || "Caller";
  const phone = input.phone.trim().slice(0, 30);
  const notes = input.notes.trim().slice(0, 500);
  const eventId = await createEvent(conn.provider, fetch, token, conn.calendar_id, {
    title: `${service.name}: ${name}`,
    details: [`Booked by the HAJIB receptionist.`, phone ? `Phone: ${phone}` : "", notes ? `Notes: ${notes}` : ""].filter(Boolean).join("\n"),
    start,
    end,
  });
  const { data, error: saveError } = await adminDb()
    .from("bookings")
    .insert({
      organization_id: orgId,
      call_id: input.callId,
      service_id: service.id,
      service_name: service.name,
      starts_at: new Date(start).toISOString(),
      ends_at: new Date(end).toISOString(),
      caller_name: name,
      caller_phone: phone,
      notes,
      provider_event_id: eventId || null,
    })
    .select("id")
    .single();
  // The event is already in the calendar; a failed save here is logged, and the booking stands.
  if (saveError) console.error("booking saved to the calendar but not to HAJIB", saveError.message);
  return { ok: true, id: String(data?.id ?? ""), when: localLabel(start, s.tz), service: service.name };
}

export async function cancelBooking(orgId: string, bookingId: string): Promise<boolean> {
  const db = adminDb();
  const { data: b } = await db.from("bookings").select("provider_event_id, status").eq("id", bookingId).eq("organization_id", orgId).maybeSingle();
  if (!b || b.status === "cancelled") return false;
  const conn = await connection(orgId);
  if (conn && b.provider_event_id) await deleteEvent(conn.provider, fetch, await access(orgId, conn), conn.calendar_id, String(b.provider_event_id));
  await db.from("bookings").update({ status: "cancelled" }).eq("id", bookingId);
  return true;
}
