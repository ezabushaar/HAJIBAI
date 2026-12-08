import { currentOrg } from "@/lib/supabase/server";

export default async function Overview() {
  const ctx = await currentOrg();
  if (!ctx?.org) return null;
  const { supabase } = ctx;
  const [msgs, calls, cfg] = await Promise.all([
    supabase.from("messages").select("id, urgency", { count: "exact" }).eq("status", "new"),
    supabase.from("calls").select("id", { count: "exact", head: true }),
    supabase.from("receptionist_configs").select("published, version").maybeSingle(),
  ]);
  const urgent = (msgs.data ?? []).filter((m) => m.urgency === "urgent").length;
  return (
    <section className="grid gap-4 sm:grid-cols-3">
      <Card label="New messages" value={String(msgs.count ?? 0)} note={urgent ? `${urgent} urgent` : "none urgent"} />
      <Card label="Calls handled" value={String(calls.count ?? 0)} note="all time" />
      <Card
        label="Receptionist"
        value={cfg.data?.published ? "Live" : "Draft"}
        note={cfg.data ? `version ${cfg.data.version}` : "not set up"}
      />
    </section>
  );
}

function Card({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="text-sm text-stone-500">{label}</div>
      <div className="mt-1 text-3xl font-semibold">{value}</div>
      <div className="text-xs text-stone-500">{note}</div>
    </div>
  );
}
