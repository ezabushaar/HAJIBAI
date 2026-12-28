// Receptionist status from backend facts only (design v6, "truthful state"). A state is never
// derived from saved settings alone:
// - live needs a voice worker heartbeat under 2 minutes old AND at least one real carrier call
//   that reached this business (routing proven);
// - unknown when the heartbeat is missing or stale: we say we cannot confirm, never "live".
export type ReceptionistState = "draft" | "setup" | "activating" | "live" | "unknown";

export const FRESH_MS = 2 * 60_000;

export type StatusFacts = {
  published: boolean;
  hasNumber: boolean;
  heartbeatAt: string | null; // newest agent_heartbeats.last_seen_at
  lastRoutedCallAt: string | null; // receptionist_status.last_routed_call_at
  configVersion: number | null; // receptionist_configs.version
  appliedVersion: number | null; // receptionist_status.applied_config_version
};

export type Status = {
  state: ReceptionistState;
  confirmedAt: string | null; // shown as "Confirmed 10:24 AM" when live
  lastConfirmedAt: string | null; // shown when unknown
  applying: boolean; // a saved change has not been used on a call yet
};

export function receptionistStatus(f: StatusFacts, now = Date.now()): Status {
  const beat = f.heartbeatAt ? Date.parse(f.heartbeatAt) : NaN;
  const fresh = Number.isFinite(beat) && now - beat < FRESH_MS && beat <= now + 60_000;
  const applying = f.configVersion != null && f.appliedVersion != null && f.configVersion > f.appliedVersion;
  const base = { confirmedAt: null, lastConfirmedAt: f.heartbeatAt, applying };
  if (!f.published) return { ...base, state: "draft", applying: false };
  if (!f.hasNumber) return { ...base, state: "setup", applying: false };
  if (!fresh) return { ...base, state: "unknown" };
  if (!f.lastRoutedCallAt) return { ...base, state: "activating", applying: false };
  return { state: "live", confirmedAt: f.heartbeatAt, lastConfirmedAt: f.heartbeatAt, applying };
}
