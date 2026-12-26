// Google Calendar and Microsoft Outlook, through their public APIs. Only what booking needs:
// connect (OAuth), read busy times, add an event, remove an event. fetch is passed in for tests.

import type { Busy } from "./booking";

export type Provider = "google" | "microsoft";
export type OAuthApp = { clientId: string; clientSecret: string };
type FetchLike = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<Response>;

export class CalendarError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly reconnect = false,
  ) {
    super(message);
  }
}

const GOOGLE_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.freebusy"];
const MS_SCOPES = ["offline_access", "User.Read", "Calendars.ReadWrite"];
const MS_BASE = "https://login.microsoftonline.com/common/oauth2/v2.0";

export function authorizeUrl(provider: Provider, app: OAuthApp, redirectUri: string, state: string): string {
  if (provider === "google") {
    const q = new URLSearchParams({
      client_id: app.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: GOOGLE_SCOPES.join(" "),
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
  }
  const q = new URLSearchParams({
    client_id: app.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    response_mode: "query",
    scope: MS_SCOPES.join(" "),
    prompt: "select_account",
    state,
  });
  return `${MS_BASE}/authorize?${q}`;
}

async function tokenCall(provider: Provider, fetchImpl: FetchLike, form: Record<string, string>) {
  const url = provider === "google" ? "https://oauth2.googleapis.com/token" : `${MS_BASE}/token`;
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form).toString(),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const code = String(json.error ?? "token_error");
    throw new CalendarError(`calendar sign-in failed: ${code}`, res.status, code === "invalid_grant");
  }
  return json;
}

// The first sign-in: trade the code for a refresh token and the account's email.
export async function exchangeCode(provider: Provider, app: OAuthApp, fetchImpl: FetchLike, code: string, redirectUri: string) {
  const json = await tokenCall(provider, fetchImpl, {
    client_id: app.clientId,
    client_secret: app.clientSecret,
    code,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
    ...(provider === "microsoft" ? { scope: MS_SCOPES.join(" ") } : {}),
  });
  const refresh = String(json.refresh_token ?? "");
  const access = String(json.access_token ?? "");
  if (!refresh || !access) throw new CalendarError("the calendar did not allow offline access", 400);
  const email = await accountEmail(provider, fetchImpl, access);
  return { refreshToken: refresh, email };
}

// A short-lived access token. Microsoft may hand back a new refresh token, which replaces the old one.
export async function accessToken(provider: Provider, app: OAuthApp, fetchImpl: FetchLike, refreshToken: string) {
  const json = await tokenCall(provider, fetchImpl, {
    client_id: app.clientId,
    client_secret: app.clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
    ...(provider === "microsoft" ? { scope: MS_SCOPES.join(" ") } : {}),
  });
  return { access: String(json.access_token ?? ""), refresh: (json.refresh_token as string | undefined) ?? null };
}

async function api(fetchImpl: FetchLike, url: string, access: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const res = await fetchImpl(url, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (res.status === 204) return {};
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = json.error as { message?: string } | string | undefined;
    const msg = typeof err === "string" ? err : (err?.message ?? `calendar error ${res.status}`);
    throw new CalendarError(msg.slice(0, 200), res.status, res.status === 401);
  }
  return json;
}

async function accountEmail(provider: Provider, fetchImpl: FetchLike, access: string): Promise<string> {
  try {
    if (provider === "google") {
      const me = await api(fetchImpl, "https://openidconnect.googleapis.com/v1/userinfo", access);
      return String(me.email ?? "");
    }
    const me = await api(fetchImpl, "https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName", access);
    return String(me.mail ?? me.userPrincipalName ?? "");
  } catch {
    return "";
  }
}

// Busy times between two instants. Events marked free (Outlook) are not busy.
export async function busyTimes(provider: Provider, fetchImpl: FetchLike, access: string, calendarId: string, from: number, to: number): Promise<Busy[]> {
  const min = new Date(from).toISOString();
  const max = new Date(to).toISOString();
  if (provider === "google") {
    const json = await api(fetchImpl, "https://www.googleapis.com/calendar/v3/freeBusy", access, {
      method: "POST",
      body: { timeMin: min, timeMax: max, items: [{ id: calendarId }] },
    });
    const cals = (json.calendars ?? {}) as Record<string, { busy?: Array<{ start: string; end: string }> }>;
    const busy = cals[calendarId]?.busy ?? Object.values(cals)[0]?.busy ?? [];
    return busy.map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }));
  }
  const q = new URLSearchParams({ startDateTime: min, endDateTime: max, $select: "start,end,showAs,isCancelled", $top: "250" });
  const json = await api(fetchImpl, `https://graph.microsoft.com/v1.0/me/calendarView?${q}`, access, {
    headers: { Prefer: 'outlook.timezone="UTC"' },
  });
  const items = (json.value ?? []) as Array<{ start: { dateTime: string }; end: { dateTime: string }; showAs?: string; isCancelled?: boolean }>;
  return items
    .filter((e) => !e.isCancelled && e.showAs !== "free")
    .map((e) => ({ start: Date.parse(`${e.start.dateTime.replace(/Z?$/, "")}Z`), end: Date.parse(`${e.end.dateTime.replace(/Z?$/, "")}Z`) }));
}

export async function createEvent(
  provider: Provider,
  fetchImpl: FetchLike,
  access: string,
  calendarId: string,
  ev: { title: string; details: string; start: number; end: number },
): Promise<string> {
  const start = new Date(ev.start).toISOString();
  const end = new Date(ev.end).toISOString();
  if (provider === "google") {
    const json = await api(fetchImpl, `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`, access, {
      method: "POST",
      body: { summary: ev.title, description: ev.details, start: { dateTime: start }, end: { dateTime: end } },
    });
    return String(json.id ?? "");
  }
  const json = await api(fetchImpl, "https://graph.microsoft.com/v1.0/me/events", access, {
    method: "POST",
    body: {
      subject: ev.title,
      body: { contentType: "text", content: ev.details },
      start: { dateTime: start.replace("Z", ""), timeZone: "UTC" },
      end: { dateTime: end.replace("Z", ""), timeZone: "UTC" },
    },
  });
  return String(json.id ?? "");
}

export async function deleteEvent(provider: Provider, fetchImpl: FetchLike, access: string, calendarId: string, eventId: string): Promise<void> {
  const url =
    provider === "google"
      ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`
      : `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(eventId)}`;
  try {
    await api(fetchImpl, url, access, { method: "DELETE" });
  } catch (e) {
    if (e instanceof CalendarError && (e.status === 404 || e.status === 410)) return; // already gone
    throw e;
  }
}
