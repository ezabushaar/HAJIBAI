import "server-only";
import { adminDb } from "./admin-db";
import { config } from "./env";

// Notes when a part of the platform worked or failed. Never throws: a missed beat must not
// break the request that sent it. The note is a short reason, never an error dump with data.
export async function beat(name: "email" | "daily_job" | "stripe_webhook", ok: boolean, note?: string) {
  if (!config().serviceKey) return;
  try {
    await adminDb().rpc("beat", { p_name: name, p_ok: ok, p_note: note ?? null });
  } catch {}
}
