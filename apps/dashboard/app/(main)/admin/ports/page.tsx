import { createPortDraft, setPortStatus } from "@/app/actions/porting";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, panel } from "@/components/ui";
import { adminDb } from "@/lib/server/admin-db";
import { requirePlatformAdmin } from "@/lib/server/admin";

export const metadata = { title: "Number transfers" };

// HAJIB staff: number transfer requests from businesses. Create the Telnyx draft here, finish the
// letter of authorization in the Telnyx portal, then mark the outcome.
export default async function Ports() {
  await requirePlatformAdmin();
  const { data } = await adminDb()
    .from("port_requests")
    .select("id, numbers, current_carrier, account_name, account_number, service_address, authorized_by, status, carrier_order_id, detail, created_at, organization_id")
    .order("created_at", { ascending: false })
    .limit(50);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Number transfers</h1>
      {(data ?? []).length === 0 ? <p className="text-sm text-neutral-600">No requests.</p> : null}
      {(data ?? []).map((r) => (
        <div key={String(r.id)} className={`${panel} space-y-2 p-4 text-sm`}>
          <p className="font-medium">{(r.numbers as string[]).join(", ")} · {String(r.status)}</p>
          <p>Carrier: {String(r.current_carrier || "not given")} · Account: {String(r.account_name)} {r.account_number ? `#${String(r.account_number)}` : ""}</p>
          <p>Service address: {String(r.service_address)} · Authorized by: {String(r.authorized_by)}</p>
          {r.carrier_order_id ? <p>Telnyx order: {String(r.carrier_order_id)}</p> : null}
          {r.detail ? <p className="text-red-700">{String(r.detail)}</p> : null}
          <div className="flex flex-wrap gap-2">
            {r.status === "requested" ? (
              <form action={createPortDraft}>
                <input type="hidden" name="id" value={String(r.id)} />
                <SubmitButton className={btnSmall} pendingText="Creating…">Create Telnyx draft</SubmitButton>
              </form>
            ) : null}
            {["submitted", "ported", "rejected", "cancelled"].map((s) => (
              <form key={s} action={setPortStatus}>
                <input type="hidden" name="id" value={String(r.id)} />
                <input type="hidden" name="status" value={s} />
                <SubmitButton className={btnSmall} pendingText="Saving…">Mark {s}</SubmitButton>
              </form>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
