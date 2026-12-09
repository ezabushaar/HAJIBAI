import { activityLabel } from "@/lib/core/activity";
import { toCsv } from "@/lib/core/csv";
import { makeZip } from "@/lib/core/zip";
import { featureOn } from "@/lib/server/platform";
import { canManage, currentOrg } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX = 20000;

// Everything the organization holds, as one zip of spreadsheets. Owners and admins only. Every read
// uses the signed-in user's own access, so row level security keeps it to their organization.
export async function GET() {
  const ctx = await currentOrg();
  if (!ctx?.org) return new Response("Not signed in", { status: 401 });
  if (!canManage(ctx.org.role)) return new Response("Only an owner or admin can download everything.", { status: 403 });
  if (!(await featureOn(ctx.supabase, ctx.org.id, "csv_export"))) return new Response("Export is turned off for this account.", { status: 403 });
  const db = ctx.supabase;
  const [calls, messages, contacts, knowledge, hours, config, activity] = await Promise.all([
    db.from("calls").select("started_at, ended_at, caller_e164, duration_seconds, ended_reason, tags, summary, transcript").order("started_at", { ascending: false }).limit(MAX),
    db.from("messages").select("created_at, caller_name, callback_phone, callback_email, body, urgency, status").order("created_at", { ascending: false }).limit(MAX),
    db.from("callers").select("e164, name, notes, tags, call_count, last_call_at, created_at").order("created_at").limit(MAX),
    db.from("knowledge_items").select("category, question, answer, approved, source").order("position").limit(MAX),
    db.from("hours_windows").select("label, weekday, opens, closes").order("weekday"),
    db.from("receptionist_configs").select("*").maybeSingle(),
    db.rpc("org_activity", { p_org: ctx.org.id, p_before: null, p_limit: 200 }),
  ]);
  const failed = [calls, messages, contacts, knowledge, hours, config].find((r) => r.error);
  if (failed) return new Response("The export could not be made. Try again.", { status: 503 });

  const transcriptText = (t: unknown) =>
    Array.isArray(t) ? (t as Array<{ role?: string; text?: string }>).map((x) => `${x.role ?? ""}: ${x.text ?? ""}`).join("\n") : "";
  const configRows = Object.entries(config.data ?? {}).filter(([k]) => k !== "organization_id").map(([k, v]) => [k, typeof v === "object" && v !== null ? JSON.stringify(v) : v]);

  const zip = makeZip([
    { name: "calls.csv", content: toCsv(["Started (UTC)", "Ended (UTC)", "Caller", "Seconds", "Ended", "Tags", "Summary", "Transcript"], (calls.data ?? []).map((c) => [c.started_at, c.ended_at, c.caller_e164, c.duration_seconds, c.ended_reason, c.tags, c.summary, transcriptText(c.transcript)])) },
    { name: "messages.csv", content: toCsv(["Created (UTC)", "Name", "Phone", "Email", "Message", "Urgency", "Status"], (messages.data ?? []).map((m) => [m.created_at, m.caller_name, m.callback_phone, m.callback_email, m.body, m.urgency, m.status])) },
    { name: "contacts.csv", content: toCsv(["Phone", "Name", "Notes", "Tags", "Calls", "Last call (UTC)", "First seen (UTC)"], (contacts.data ?? []).map((c) => [c.e164, c.name, c.notes, c.tags, c.call_count, c.last_call_at, c.created_at])) },
    { name: "answers.csv", content: toCsv(["Category", "Question", "Answer", "Approved", "Source"], (knowledge.data ?? []).map((k) => [k.category, k.question, k.answer, k.approved ? "yes" : "no", k.source])) },
    { name: "hours.csv", content: toCsv(["Label", "Weekday (0 is Sunday)", "Opens", "Closes"], (hours.data ?? []).map((h) => [h.label, h.weekday, h.opens, h.closes])) },
    { name: "settings.csv", content: toCsv(["Setting", "Value"], configRows) },
    { name: "activity.csv", content: toCsv(["When (UTC)", "What", "By"], ((activity.data ?? []) as Array<{ created_at: string; action: string; who: string; detail: Record<string, unknown> | null }>).map((a) => [a.created_at, activityLabel(a.action, a.detail), a.who === "staff" ? "Hajib staff" : "your team"])) },
  ]);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(new Blob([zip as BlobPart]), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="hajib-export-${day}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
