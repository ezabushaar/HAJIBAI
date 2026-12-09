import type { Metadata } from "next";
import { setMessageStatus } from "@/app/actions/settings";
import { btnSmall, panel } from "@/components/ui";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Messages" };

export default async function Messages() {
  const { supabase } = await requireOrg();
  const { data } = await supabase
    .from("messages")
    .select("id, caller_name, callback_phone, callback_email, body, urgency, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <section>
      <h1 className="mb-4 text-xl font-semibold tracking-tight">Messages</h1>
      {!data?.length ? (
        <p className="text-neutral-600">No messages yet. When a caller leaves one, it appears here.</p>
      ) : null}
      <ul className="space-y-3">
        {data?.map((m) => (
          <li key={m.id} className={`${panel} p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-medium">
                {m.caller_name || "Unknown caller"}
                {m.urgency === "urgent" ? <span className="ms-2 rounded-full bg-danger-subtle px-2 py-0.5 text-xs font-medium text-danger-text">Urgent</span> : null}
              </div>
              <time className="text-xs text-neutral-600" dateTime={m.created_at}>{new Date(m.created_at).toLocaleString("en-US")}</time>
            </div>
            <p className="mt-2 text-sm">{m.body}</p>
            <p className="mt-1 text-sm text-neutral-600">Call back: <span className="font-mono text-[13px] tabular-nums text-carbon">{m.callback_phone ?? m.callback_email ?? "no contact given"}</span></p>
            <form action={setMessageStatus} className="mt-3 flex items-center gap-2 text-sm">
              <input type="hidden" name="id" value={m.id} />
              <span className="text-neutral-600">Status: {m.status}</span>
              {m.status !== "seen" ? <button name="status" value="seen" className={btnSmall}>Mark seen</button> : null}
              {m.status !== "done" ? <button name="status" value="done" className={btnSmall}>Mark done</button> : null}
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
