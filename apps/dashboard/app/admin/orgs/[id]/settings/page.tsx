import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/notice";
import { link, overline, pill } from "@/components/ui";
import { UUID_RE } from "@/lib/core/admin";
import { adminCan } from "@/lib/core/admin-tools";
import { dayName, maskPhone, shouldLogView, webhookHost } from "@/lib/core/support-view";
import { requireAdmin } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";
import { card } from "@/components/admin/kit";

export const metadata: Metadata = { title: "Settings (read only)" };
export const dynamic = "force-dynamic";

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

function Field({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[12rem_1fr]">
      <dt className="text-neutral-600">{name}</dt>
      <dd dir="auto" className="whitespace-pre-wrap break-words">{children}</dd>
    </div>
  );
}

// What the customer set up, as they see it, without signing in as them. Nothing here can be
// changed. Calls, messages and caller details are left out on purpose.
export default async function SupportView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const { user, role } = await requireAdmin();
  if (!adminCan(role, "support")) {
    return (
      <main className="space-y-4">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">Settings (read only)</h1>
        <Notice tone="bad">Your staff role does not include support. Ask an owner.</Notice>
      </main>
    );
  }
  const db = adminDb();
  const { data: org } = await db.from("organizations").select("id, name").eq("id", id).maybeSingle();
  if (!org) notFound();

  // Log the view, at most once an hour per staff member. If the log cannot be written, the
  // page is not shown.
  const { data: last } = await db
    .from("audit_events").select("created_at").eq("organization_id", id).eq("actor_user_id", user.id).eq("action", "support.settings_viewed")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (shouldLogView(last?.created_at as string | undefined)) {
    const { error } = await db.rpc("admin_log", { p_org: id, p_action: "support.settings_viewed", p_detail: {}, p_actor: user.id, p_note: "Support view (read only)" });
    if (error) {
      return (
        <main className="space-y-4">
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">Settings (read only)</h1>
          <Notice tone="bad">The view could not be logged, so it is not shown. Run migration 0022, then try again.</Notice>
        </main>
      );
    }
  }

  const [cfg, hours, closures, knowledge, services, staff, rules] = await Promise.all([
    db.from("receptionist_configs").select("*").eq("organization_id", id).maybeSingle(),
    db.from("hours_windows").select("label, weekday, opens, closes").eq("organization_id", id).order("weekday").order("opens"),
    db.from("schedule_exceptions").select("on_date, closed, opens, closes, note").eq("organization_id", id).gte("on_date", new Date().toISOString().slice(0, 10)).order("on_date").limit(20),
    db.from("knowledge_items").select("id, question, answer, approved").eq("organization_id", id).order("updated_at", { ascending: false }).limit(200),
    db.from("services").select("id, name, price, active").eq("organization_id", id).order("position").limit(200),
    db.from("contacts").select("id, display_name, role_label, phone_e164, active").eq("organization_id", id).order("display_name").limit(100),
    db.from("routing_rules").select("id, intent, fallback").eq("organization_id", id).limit(100),
  ]);
  const c = (cfg.data ?? {}) as Row;
  const approved = (knowledge.data ?? []).filter((k) => k.approved).length;

  return (
    <main className="space-y-10">
      <div>
        <Link href={`/admin/orgs/${id}`} className={`${link} text-sm`}>Back to {org.name as string}</Link>
        <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-[-0.025em]">Settings (read only)</h1>
        <p className="mt-1 text-sm text-neutral-600">What {org.name as string} set up, as they see it. Nothing here can be changed. The customer sees in their activity log that staff viewed their settings.</p>
      </div>

      <section>
        <h2 className={overline}>Receptionist</h2>
        <dl className={`${card} mt-2 divide-y divide-neutral-100`}>
          <Field name="Status"><span className={c.published ? pill.live : pill.idle}>{c.published ? "Live" : "Not approved yet"}</span></Field>
          <Field name="Business name">{str(c.display_name) || "not set"}</Field>
          <Field name="Time zone">{str(c.timezone) || "not set"}</Field>
          <Field name="Languages">{Array.isArray(c.languages) ? (c.languages as string[]).join(", ") : "not set"}</Field>
          <Field name="Voice">{str(c.voice) || "default"}</Field>
          <Field name="Greeting">{str(c.greeting) || "default"}</Field>
          <Field name="After-hours greeting">{str(c.after_hours_greeting) || "same as the greeting"}</Field>
          <Field name="Goodbye">{str(c.goodbye) || "default"}</Field>
          <Field name="Words to recognize">{str(c.vocabulary) || "none"}</Field>
          <Field name="Transcripts">{c.transcripts_enabled ? "On" : "Off"}</Field>
          <Field name="Call emails">{c.email_alerts === false ? "Off for everyone" : "On"}</Field>
          <Field name="Webhook">{webhookHost(str(c.webhook_url))}</Field>
          <Field name="Limits">{`${str(c.max_call_minutes) || "default"} minutes a call, hang up after ${str(c.silence_seconds) || "default"} seconds of silence`}</Field>
        </dl>
      </section>

      <section>
        <h2 className={overline}>Opening hours</h2>
        <dl className={`${card} mt-2 divide-y divide-neutral-100`}>
          {(hours.data ?? []).length ? (hours.data ?? []).map((h, i) => (
            <Field key={i} name={dayName(h.weekday as number)}>{`${str(h.opens).slice(0, 5)} to ${str(h.closes).slice(0, 5)}${h.label ? ` (${str(h.label)})` : ""}`}</Field>
          )) : <Field name="Hours">None set</Field>}
          {(closures.data ?? []).map((x, i) => (
            <Field key={`x${i}`} name={str(x.on_date)}>{x.closed ? "Closed" : `${str(x.opens).slice(0, 5)} to ${str(x.closes).slice(0, 5)}`}{x.note ? `, ${str(x.note)}` : ""}</Field>
          ))}
        </dl>
      </section>

      <section>
        <h2 className={overline}>Answers ({approved} approved of {(knowledge.data ?? []).length}{(knowledge.data ?? []).length === 200 ? ", newest 200 shown" : ""})</h2>
        <dl className={`${card} mt-2 divide-y divide-neutral-100`}>
          {(knowledge.data ?? []).length ? (knowledge.data ?? []).map((k) => (
            <Field key={k.id as string} name={k.approved ? "Approved" : "Waiting"}>
              <span className="font-medium">{str(k.question)}</span>{"\n"}{str(k.answer)}
            </Field>
          )) : <Field name="Answers">None yet</Field>}
        </dl>
      </section>

      <section>
        <h2 className={overline}>Services and prices</h2>
        <dl className={`${card} mt-2 divide-y divide-neutral-100`}>
          {(services.data ?? []).length ? (services.data ?? []).map((s) => (
            <Field key={s.id as string} name={str(s.name)}>{str(s.price) || "no price given"}{s.active ? "" : " (hidden)"}</Field>
          )) : <Field name="Services">None</Field>}
        </dl>
      </section>

      <section>
        <h2 className={overline}>Staff and transfer rules</h2>
        <dl className={`${card} mt-2 divide-y divide-neutral-100`}>
          {(staff.data ?? []).map((p) => (
            <Field key={p.id as string} name={str(p.display_name)}>{[str(p.role_label), maskPhone(p.phone_e164 as string | null), p.active ? "" : "inactive"].filter(Boolean).join(", ")}</Field>
          ))}
          {(rules.data ?? []).map((r) => (
            <Field key={r.id as string} name={`Rule: ${str(r.intent)}`}>{`If nobody answers: ${str(r.fallback).replace("_", " ")}`}</Field>
          ))}
          {!(staff.data ?? []).length && !(rules.data ?? []).length ? <Field name="Staff">None</Field> : null}
        </dl>
      </section>
    </main>
  );
}
