// Sample data for looking at the dashboard on a laptop with no database (design reviews and
// screenshots). Only used when HAJIB_FAKE_DATA=1 outside production; it never runs on the site.
// Filters are ignored: each table returns its sample rows.
const now = Date.now();
const ago = (min: number) => new Date(now - min * 60_000).toISOString();
const ORG = "00000000-0000-4000-8000-000000000001";

const TABLES: Record<string, unknown[]> = {
  memberships: [{ organization_id: ORG, role: "owner", organizations: { name: "Bayt Grill", business_type: "restaurant" } }],
  organizations: [{ id: ORG, name: "Bayt Grill", business_type: "restaurant" }],
  messages: [
    { id: "m1", caller_name: "Layla H.", callback_phone: "3175550198", callback_email: null, body: "Wants catering for 40 people on Saturday. Please call back tomorrow morning.", urgency: "normal", status: "new", created_at: ago(14), kind: "message", done_at: null },
    { id: "m2", caller_name: "Omar", callback_phone: "+13175550131", callback_email: null, body: "2 chicken shawarma plates for pickup at 7:00.", urgency: "normal", status: "new", created_at: ago(40), kind: "order", done_at: null },
    { id: "m3", caller_name: "Sara K.", callback_phone: "+13175550177", callback_email: "sara@example.com", body: "Nut allergy question about the baklava, for the manager.", urgency: "urgent", status: "seen", created_at: ago(1600), kind: "message", done_at: null },
  ],
  calls: [
    { id: "c1", caller_e164: "+13175550198", started_at: ago(14), duration_seconds: 112, ended_reason: "completed", summary: "Asked about Sunday hours and catering. Took a message for the manager.", tags: ["new_lead"], review_reason: null },
    { id: "c2", caller_e164: "+13175550131", started_at: ago(40), duration_seconds: 74, ended_reason: "completed", summary: "Phone order: 2 chicken shawarma plates for pickup.", tags: [], review_reason: null },
    { id: "c3", caller_e164: "+13175550144", started_at: ago(95), duration_seconds: 38, ended_reason: "completed", summary: "Asked if the meat is halal. Answered yes.", tags: [], review_reason: null },
    { id: "c4", caller_e164: null, started_at: ago(180), duration_seconds: 21, ended_reason: "completed", summary: null, tags: [], review_reason: null },
    { id: "c5", caller_e164: "+13175550160", started_at: ago(1500), duration_seconds: 65, ended_reason: "completed", summary: "Asked about delivery to Fishers.", tags: [], review_reason: null },
    { id: "c6", caller_e164: "+13175550177", started_at: ago(1600), duration_seconds: 90, ended_reason: "completed", summary: "Nut allergy question, took an urgent message.", tags: [], review_reason: null },
  ],
  callers: [{ e164: "+13175550198", name: "Layla H." }, { e164: "+13175550131", name: "Omar" }, { e164: "+13175550177", name: "Sara K." }],
  receptionist_configs: [{ published: true, greeting: "Thanks for calling Bayt Grill. I'm the AI assistant. How can I help?", timezone: "America/Indiana/Indianapolis", job_value_cents: 0, close_rate: 0, live_listen: false, about: "" }],
  hours_windows: [],
  knowledge_items: Array.from({ length: 12 }, (_, i) => ({ id: `k${i}`, approved: true })),
  knowledge_gaps: Array.from({ length: 4 }, (_, i) => ({ id: `g${i}`, status: "open" })),
  call_reasons: [],
  notification_recipients: [],
  outbound_calls: [
    { id: "o1", kind: "team", to_e164: "+13175550198", status: "connected", created_at: ago(35), duration_seconds: 140, purpose: "" },
    { id: "o2", kind: "ai", to_e164: "+13175550131", status: "voicemail", created_at: ago(190), duration_seconds: 40, purpose: "Order ready" },
    { id: "o3", kind: "team", to_e164: "+13175550177", status: "no_answer", created_at: ago(1500), duration_seconds: 0, purpose: "" },
  ],
  phone_numbers: [{ e164: "+13175550142", status: "active" }],
};

type Result = { data: unknown; count: number | null; error: null };

function builder(table: string) {
  const rows = TABLES[table] ?? [];
  let head = false;
  let one = false;
  const result = (): Result => ({ data: head ? null : one ? rows[0] ?? null : rows, count: rows.length, error: null });
  const proxy: unknown = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === "then") return (resolve: (r: Result) => void, reject: (e: unknown) => void) => Promise.resolve(result()).then(resolve, reject);
      if (prop === "maybeSingle" || prop === "single") return () => { one = true; return proxy; };
      if (prop === "select") return (_c?: string, opts?: { head?: boolean }) => { head = !!opts?.head; return proxy; };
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
    rpc: async () => ({ data: null, error: null }),
  };
}

export const fakeOn = () => process.env.HAJIB_FAKE_DATA === "1" && process.env.NODE_ENV !== "production";
