import { currentOrg } from "@/lib/supabase/server";

export default async function Calls() {
  const ctx = await currentOrg();
  if (!ctx?.org) return null;
  const { data } = await ctx.supabase
    .from("calls")
    .select("id, started_at, duration_seconds, language, outcome")
    .order("started_at", { ascending: false })
    .limit(100);
  return (
    <section>
      <h1 className="mb-3 text-xl font-semibold">Calls</h1>
      {!data?.length ? <p className="text-stone-600">No calls yet.</p> : null}
      <table className="w-full text-sm">
        <tbody>
          {data?.map((c) => (
            <tr key={c.id} className="border-b border-stone-200">
              <td className="py-2">{new Date(c.started_at).toLocaleString()}</td>
              <td>{c.duration_seconds != null ? `${c.duration_seconds}s` : "in progress"}</td>
              <td>{c.language ?? ""}</td>
              <td>{c.outcome ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
