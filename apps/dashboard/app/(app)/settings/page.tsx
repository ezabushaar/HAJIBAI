import { revalidatePath } from "next/cache";
import { currentOrg } from "@/lib/supabase/server";

async function saveGreeting(formData: FormData) {
  "use server";
  const ctx = await currentOrg();
  if (!ctx?.org) return;
  const greeting = String(formData.get("greeting") ?? "").slice(0, 500);
  // Editing the greeting returns the receptionist to draft until someone publishes it again.
  await ctx.supabase
    .from("receptionist_configs")
    .update({ greeting, published: false, updated_at: new Date().toISOString() })
    .eq("organization_id", ctx.org.id);
  revalidatePath("/settings");
}

async function publish(formData: FormData) {
  "use server";
  const ctx = await currentOrg();
  if (!ctx?.org) return;
  const live = formData.get("live") === "1";
  await ctx.supabase
    .from("receptionist_configs")
    .update(
      live
        ? { published: true, approved_by: ctx.user.id, approved_at: new Date().toISOString() }
        : { published: false },
    )
    .eq("organization_id", ctx.org.id);
  revalidatePath("/settings");
}

async function addAnswer(formData: FormData) {
  "use server";
  const ctx = await currentOrg();
  if (!ctx?.org) return;
  const question = String(formData.get("question") ?? "").trim();
  const answer = String(formData.get("answer") ?? "").trim();
  if (!question || !answer) return;
  // New answers start unapproved. The agent only uses approved ones.
  await ctx.supabase.from("knowledge_items").insert({ organization_id: ctx.org.id, question, answer, approved: false });
  revalidatePath("/settings");
}

async function approveAnswer(formData: FormData) {
  "use server";
  const ctx = await currentOrg();
  if (!ctx?.org) return;
  await ctx.supabase
    .from("knowledge_items")
    .update({ approved: formData.get("approve") === "1", approved_by: ctx.user.id })
    .eq("id", String(formData.get("id")));
  revalidatePath("/settings");
}

export default async function Settings() {
  const ctx = await currentOrg();
  if (!ctx?.org) return null;
  const canEdit = ctx.org.role === "owner" || ctx.org.role === "admin";
  const [cfg, items, hours, contacts] = await Promise.all([
    ctx.supabase.from("receptionist_configs").select("greeting, published, version, timezone").maybeSingle(),
    ctx.supabase.from("knowledge_items").select("id, question, answer, approved").order("updated_at", { ascending: false }),
    ctx.supabase.from("hours_windows").select("id, label, weekday, opens, closes").order("weekday"),
    ctx.supabase.from("contacts").select("id, display_name, role_label, active, approved"),
  ]);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <div className="space-y-8">
      <section>
        <h1 className="mb-1 text-xl font-semibold">Receptionist</h1>
        {!cfg.data ? (
          <p className="text-stone-600">Not set up yet. HAJIB staff will create the first draft.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-stone-600">
              Status: <strong>{cfg.data.published ? "Live" : "Draft"}</strong> (version {cfg.data.version}). Callers only hear the live version.
            </p>
            {canEdit ? (
              <form action={saveGreeting} className="space-y-2">
                <label className="block text-sm font-medium">Greeting</label>
                <textarea name="greeting" defaultValue={cfg.data.greeting} rows={3} className="w-full rounded border border-stone-300 p-2" />
                <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">Save as draft</button>
              </form>
            ) : (
              <p className="rounded border bg-white p-3 text-sm">{cfg.data.greeting}</p>
            )}
            {canEdit ? (
              <form action={publish} className="mt-3">
                <input type="hidden" name="live" value={cfg.data.published ? "0" : "1"} />
                <button className="rounded border px-3 py-1.5 text-sm">{cfg.data.published ? "Take offline" : "Approve and go live"}</button>
              </form>
            ) : null}
          </>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Approved answers</h2>
        <ul className="space-y-2">
          {items.data?.map((i) => (
            <li key={i.id} className="rounded-xl border border-stone-200 bg-white p-3 text-sm">
              <div className="font-medium">{i.question}</div>
              <div className="mt-1 text-stone-700">{i.answer}</div>
              <div className="mt-2 flex items-center gap-2">
                <span className={i.approved ? "text-emerald-700" : "text-amber-700"}>{i.approved ? "Approved" : "Waiting for approval"}</span>
                {canEdit ? (
                  <form action={approveAnswer}>
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="approve" value={i.approved ? "0" : "1"} />
                    <button className="rounded border px-2 py-0.5">{i.approved ? "Withdraw" : "Approve"}</button>
                  </form>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        {canEdit ? (
          <form action={addAnswer} className="mt-3 space-y-2">
            <input name="question" placeholder="Question callers ask" className="w-full rounded border border-stone-300 p-2 text-sm" />
            <textarea name="answer" placeholder="Approved answer" rows={2} className="w-full rounded border border-stone-300 p-2 text-sm" />
            <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">Add answer</button>
          </form>
        ) : null}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Hours</h2>
        {!hours.data?.length ? <p className="text-sm text-stone-600">No hours set. The receptionist will not state any hours.</p> : null}
        <ul className="text-sm">
          {hours.data?.map((h) => (
            <li key={h.id}>{h.label}: {days[h.weekday]} {String(h.opens).slice(0, 5)} to {String(h.closes).slice(0, 5)}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">People callers can reach</h2>
        {!contacts.data?.length ? <p className="text-sm text-stone-600">No contacts yet. The receptionist will take messages only.</p> : null}
        <ul className="text-sm">
          {contacts.data?.map((c) => (
            <li key={c.id}>{c.display_name} {c.role_label ? `(${c.role_label})` : ""}: {c.active && c.approved ? "available" : "not available"}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-stone-500">Phone numbers are never shown to callers or to the AI model.</p>
      </section>
    </div>
  );
}
