// Sample data for looking at the dashboard on a laptop with no database (design reviews and
// screenshots). Only used when HAJIB_FAKE_DATA=1 outside production; it never runs on the site.
// Filters are ignored: each table returns its sample rows.
const now = Date.now();
const ago = (min: number) => new Date(now - min * 60_000).toISOString();
const ORG = "00000000-0000-4000-8000-000000000001";

const TABLES: Record<string, unknown[]> = {
  memberships: [
    { organization_id: ORG, user_id: "00000000-0000-4000-8000-0000000000aa", role: "owner", created_at: ago(90000), organizations: { name: "Bayt Grill", business_type: "restaurant" } },
    { organization_id: ORG, user_id: "00000000-0000-4000-8000-0000000000bb", role: "staff", created_at: ago(80000), organizations: { name: "Bayt Grill", business_type: "restaurant" } },
  ],
  calendar_connections: [{ provider: "google", account_email: "owner@baytgrill.example", last_error: null }],
  booking_services: [{ id: "b1", name: "Catering tasting", minutes: 30, price_note: "" }],
  bookings: [],
  crm_connections: [],
  api_keys: [],
  message_events: [
    { kind: "assigned", actor_id: "00000000-0000-4000-8000-0000000000aa", detail: "00000000-0000-4000-8000-0000000000bb", created_at: ago(30) },
    { kind: "seen", actor_id: "00000000-0000-4000-8000-0000000000bb", detail: "", created_at: ago(20) },
  ],
  organizations: [{ id: ORG, name: "Bayt Grill", business_type: "restaurant" }],
  messages: [
    { id: "m1", caller_name: "Layla H.", callback_phone: "31755501988", callback_email: null, body: "Wants catering for 40 people on Saturday. Please call back tomorrow morning.", urgency: "normal", status: "new", created_at: ago(14), kind: "message", done_at: null, call_id: "c1", assigned_to: "00000000-0000-4000-8000-0000000000bb" },
    { id: "m2", caller_name: "Omar", callback_phone: "+13175550131", callback_email: null, body: "2 chicken shawarma plates for pickup at 7:00.", urgency: "normal", status: "new", created_at: ago(40), kind: "order", done_at: null, call_id: "c2" },
    { id: "m3", caller_name: "Sara K.", callback_phone: "+13175550177", callback_email: "sara@example.com", body: "Nut allergy question about the baklava, for the manager.", urgency: "urgent", status: "seen", created_at: ago(1600), kind: "message", done_at: null, call_id: "c6" },
  ],
  calls: [
    { id: "c1", caller_e164: "+13175550198", started_at: ago(14), duration_seconds: 112, ended_reason: "completed", summary: "Asked about Sunday hours and catering. Took a message for the manager.", tags: ["new_lead"], review_reason: null },
    { id: "c2", caller_e164: "+13175550131", started_at: ago(40), duration_seconds: 74, ended_reason: "completed", summary: "Phone order: 2 chicken shawarma plates for pickup.", tags: [], review_reason: null },
    { id: "c3", caller_e164: "+13175550144", started_at: ago(95), duration_seconds: 38, ended_reason: "completed", summary: "Asked if the meat is halal. Answered yes.", tags: [], review_reason: null },
    { id: "c4", caller_e164: null, started_at: ago(180), duration_seconds: 21, ended_reason: "completed", summary: null, tags: [], review_reason: null },
    { id: "c5", caller_e164: "+13175550160", started_at: ago(1500), duration_seconds: 65, ended_reason: "completed", summary: "Asked about delivery to Fishers.", tags: [], review_reason: null },
    { id: "c6", caller_e164: "+13175550177", started_at: ago(1600), duration_seconds: 90, ended_reason: "completed", summary: "Nut allergy question, took an urgent message.", tags: [], review_reason: null },
  ],
  callers: [
    { id: "f0000000-0000-4000-8000-000000000001", e164: "+13175550198", name: "Layla H.", call_count: 4, merged_into: null },
    { id: "f0000000-0000-4000-8000-000000000002", e164: "+13175550131", name: "Omar", call_count: 2, merged_into: null },
    { id: "f0000000-0000-4000-8000-000000000003", e164: "+13175550177", name: "Sara K.", call_count: 1, merged_into: null },
    { id: "f0000000-0000-4000-8000-000000000004", e164: "+13175550164", name: "Layla H.", call_count: 1, merged_into: null },
  ],
  receptionist_configs: [{ published: true, greeting: "Thanks for calling Bayt Grill. I'm the AI assistant. How can I help?", timezone: "America/Indiana/Indianapolis", job_value_cents: 0, close_rate: 0, live_listen: false, about: "", ask_reason_first: true }],
  hours_windows: [],
  knowledge_items: [
    { id: "k1", approved: true, category: "faq", question: "When are you open?", answer: "Monday to Saturday 11 AM to 10 PM, Sunday noon to 9 PM.", source: "", source_id: null },
    { id: "k2", approved: true, category: "faq", question: "Do you deliver?", answer: "Yes, through our own drivers within 5 miles, and on DoorDash. Orders over 40 dollars deliver free.", source: "", source_id: null },
    { id: "k3", approved: true, category: "page", question: "Menu: Grill plates", answer: "Chicken shawarma plate 14.99; Beef kofta plate 16.99; Mixed grill for two 34.99; Falafel plate 11.99; Lamb chops 24.99; Kids plate 8.99; Family tray for six 79.99; Extra rice 2.99; Extra hummus 3.99", source: "https://baytgrill.example/menu", source_id: "s1" },
    { id: "k4", approved: false, category: "page", question: "About us: Our story", answer: "Bayt Grill opened in 2014 on the west side of Indianapolis. Everything is cooked over charcoal and our meat is halal.", source: "https://baytgrill.example/about", source_id: "s1" },
    { id: "k5", approved: true, category: "note", question: "Catering", answer: "Catering for 20 people or more needs two days notice. Ask for Huda.", source: "Catering note", source_id: "s2" },
    { id: "k6", approved: false, category: "note", question: "Parking", answer: "Free parking behind the building, entrance on 10th Street.", source: "Directions note", source_id: "s3" },
  ],
  knowledge_gaps: [
    { id: "g1", status: "open", question: "Do you deliver to Carmel?", times: 7 },
    { id: "g2", status: "open", question: "Is there parking behind the restaurant?", times: 4 },
    { id: "g3", status: "open", question: "Do you have gluten free bread?", times: 2 },
    { id: "g4", status: "open", question: "Can I book the back room for a party?", times: 1 },
  ],
  call_reasons: [],
  notification_recipients: [],
  contacts: [
    { id: "p1", display_name: "Omar", role_label: "Orders", phone_e164: "+13175550111", approved: true, active: true, handles: "New orders, order status, pickup times", is_default: false },
    { id: "p2", display_name: "Huda", role_label: "Catering", phone_e164: "+13175550112", approved: true, active: true, handles: "Catering and large group orders", is_default: false },
    { id: "p3", display_name: "Sami", role_label: "Owner", phone_e164: "+13175550113", approved: true, active: true, handles: "", is_default: true },
  ],
  routing_rules: [
    { contact_ids: ["p1"], hours_label: "Office" },
    { contact_ids: ["p2"], hours_label: "Office" },
    { contact_ids: ["p3"], hours_label: null },
  ],
  transfer_attempts: [{ id: "t1", call_id: "c5", contact_id: "p1", status: "connected", created_at: ago(1500) }],
  outbound_calls: [
    { id: "o1", kind: "team", to_e164: "+13175550198", status: "connected", created_at: ago(35), duration_seconds: 140, purpose: "" },
    { id: "o2", kind: "ai", to_e164: "+13175550131", status: "voicemail", created_at: ago(190), duration_seconds: 40, purpose: "Order ready" },
    { id: "o3", kind: "team", to_e164: "+13175550177", status: "no_answer", created_at: ago(1500), duration_seconds: 0, purpose: "" },
  ],
  phone_numbers: [{ e164: "+13175550142", status: "active", carrier: "telnyx", label: "Main" }],
};

type Result = { data: unknown; count: number | null; error: null };

function builder(table: string) {
  // Simple filters are applied only to rows that have the column, so sample pages stay full.
  let rows = TABLES[table] ?? [];
  const keep = (col: string, ok: (v: unknown) => boolean) => { rows = rows.filter((r) => { const o = r as Record<string, unknown>; return !(col in o) || ok(o[col]); }); };
  let head = false;
  let one = false;
  const result = (): Result => ({ data: head ? null : one ? rows[0] ?? null : rows, count: rows.length, error: null });
  const proxy: unknown = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === "then") return (resolve: (r: Result) => void, reject: (e: unknown) => void) => Promise.resolve(result()).then(resolve, reject);
      if (prop === "maybeSingle" || prop === "single") return () => { one = true; return proxy; };
      if (prop === "select") return (_c?: string, opts?: { head?: boolean }) => { head = !!opts?.head; return proxy; };
      if (prop === "eq") return (c: string, v: unknown) => { keep(c, (x) => x === v); return proxy; };
      if (prop === "neq") return (c: string, v: unknown) => { keep(c, (x) => x !== v); return proxy; };
      if (prop === "in") return (c: string, v: unknown[]) => { keep(c, (x) => v.includes(x)); return proxy; };
      return () => proxy;
    },
  });
  return proxy;
}

export function fakeSupabase() {
  const user = { id: "00000000-0000-4000-8000-0000000000aa", email: "owner@baytgrill.example" };
  return {
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from: (table: string) => builder(table),
    rpc: async (name: string) =>
      name === "org_usage"
        ? { data: [{ period_start: ago(60 * 24 * 10), period_end: ago(-60 * 24 * 20), used_seconds: 7440, unfinished_calls: 0, allowance_minutes: 500, allowance_source: "plan", at_limit: "continue", state: "ok" }], error: null }
        : { data: null, error: null },
  };
}

export const fakeOn = () => process.env.HAJIB_FAKE_DATA === "1" && process.env.NODE_ENV !== "production";
