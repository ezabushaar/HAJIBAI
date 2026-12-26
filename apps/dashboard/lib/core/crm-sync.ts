// Sends one finished call to a CRM: find or add the caller as a contact, then add the call summary
// as a note. HubSpot (private app token) and GoHighLevel (private integration token). fetch is
// passed in for tests.

type FetchLike = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<Response>;
export type CrmKind = "hubspot" | "gohighlevel";
export type CallForCrm = { phone: string; name: string; summary: string; startedAt: string; minutes: number; business: string };

export class CrmError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function req(fetchImpl: FetchLike, url: string, token: string, method: string, body?: unknown, extra: Record<string, string> = {}) {
  const res = await fetchImpl(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json", ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new CrmError(String(json.message ?? `CRM error ${res.status}`).slice(0, 200), res.status);
  return json;
}

export function noteText(c: CallForCrm): string {
  const head = `Call answered by the ${c.business} AI receptionist on ${c.startedAt} (${c.minutes} min).`;
  return c.summary ? `${head}\n\n${c.summary}` : head;
}

function split(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

const HS = "https://api.hubapi.com";

export async function syncHubSpot(fetchImpl: FetchLike, token: string, c: CallForCrm): Promise<string> {
  const found = await req(fetchImpl, `${HS}/crm/v3/objects/contacts/search`, token, "POST", {
    filterGroups: [{ filters: [{ propertyName: "phone", operator: "EQ", value: c.phone }] }],
    properties: ["phone"],
    limit: 1,
  });
  let id = String((found.results as Array<{ id: string }> | undefined)?.[0]?.id ?? "");
  if (!id) {
    const { first, last } = split(c.name);
    const made = await req(fetchImpl, `${HS}/crm/v3/objects/contacts`, token, "POST", {
      properties: { phone: c.phone, ...(first ? { firstname: first } : {}), ...(last ? { lastname: last } : {}) },
    });
    id = String(made.id ?? "");
  }
  if (!id) throw new CrmError("HubSpot returned no contact", 502);
  await req(fetchImpl, `${HS}/crm/v3/objects/notes`, token, "POST", {
    properties: { hs_note_body: noteText(c), hs_timestamp: new Date(c.startedAt).toISOString() },
    associations: [{ to: { id }, types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 202 }] }],
  });
  return id;
}

const GHL = "https://services.leadconnectorhq.com";
const GHL_VERSION = { Version: "2021-07-28" };

export async function syncGoHighLevel(fetchImpl: FetchLike, token: string, locationId: string, c: CallForCrm): Promise<string> {
  const { first, last } = split(c.name);
  const up = await req(
    fetchImpl,
    `${GHL}/contacts/upsert`,
    token,
    "POST",
    { locationId, phone: c.phone, ...(first ? { firstName: first } : {}), ...(last ? { lastName: last } : {}), source: "HAJIB AI receptionist" },
    GHL_VERSION,
  );
  const id = String((up.contact as { id?: string } | undefined)?.id ?? "");
  if (!id) throw new CrmError("GoHighLevel returned no contact", 502);
  await req(fetchImpl, `${GHL}/contacts/${encodeURIComponent(id)}/notes`, token, "POST", { body: noteText(c) }, GHL_VERSION);
  return id;
}
