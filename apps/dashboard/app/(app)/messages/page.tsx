import { revalidatePath } from "next/cache";
import { currentOrg } from "@/lib/supabase/server";

async function setStatus(formData: FormData) {
  "use server";
  const ctx = await currentOrg();
  if (!ctx?.org) return;
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!["new", "seen", "done"].includes(status)) return;
  // Row level security limits this to messages in the user's own organization.
  await ctx.supabase.from("messages").update({ status }).eq("id", id);
  revalidatePath("/messages");
}

export default async function Messages() {
  const ctx = await currentOrg();
  if (!ctx?.org) return null;
  const { data } = await ctx.supabase
    .from("messages")
    .select("id, caller_name, callback_phone, callback_email, body, urgency, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <section>
      <h1 className="mb-3 text-xl font-semibold">Messages</h1>
      {!data?.length ? <p className="text-stone-600">No messages yet.</p> : null}
      <ul className="space-y-3">
        {data?.map((m) => (
          <li key={m.id} className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="font-medium">
                {m.caller_name || "Unknown caller"}{" "}
                {m.urgency === "urgent" ? <span className="ml-2 rounded bg-red-100 px-2 py-0.5 text-xs text-red-800">urgent</span> : null}
              </div>
              <div className="text-xs text-stone-500">{new Date(m.created_at).toLocaleString()}</div>
            </div>
            <p className="mt-2 text-sm">{m.body}</p>
            <p className="mt-1 text-sm text-stone-600">Call back: {m.callback_phone ?? m.callback_email ?? "no contact given"}</p>
            <form action={setStatus} className="mt-3 flex items-center gap-2 text-sm">
              <input type="hidden" name="id" value={m.id} />
              <span className="text-stone-500">Status: {m.status}</span>
              {m.status !== "seen" ? <button name="status" value="seen" className="rounded border px-2 py-1">Mark seen</button> : null}
              {m.status !== "done" ? <button name="status" value="done" className="rounded border px-2 py-1">Mark done</button> : null}
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
