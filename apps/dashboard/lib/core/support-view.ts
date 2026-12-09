// The read-only support view of a customer's settings. Pure.

// Staff see that a staff phone number exists, not the number itself.
export const maskPhone = (e164: string | null | undefined) => (e164 ? `ends in ${e164.replace(/\D/g, "").slice(-4)}` : "no number");

// A view is logged at most once an hour per staff member and organization, so reloading the
// page does not flood the customer's activity log.
export const VIEW_LOG_GAP_MS = 3_600_000;
export const shouldLogView = (lastViewedAt: string | null | undefined, now: number = Date.now()) =>
  !lastViewedAt || now - Date.parse(lastViewedAt) >= VIEW_LOG_GAP_MS;

// A webhook address can hold a secret token, so staff see only its host.
export function webhookHost(url: string | null | undefined): string {
  if (!url) return "not set";
  try {
    return new URL(url).host || "set";
  } catch {
    return "set";
  }
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const dayName = (weekday: number) => DAYS[weekday] ?? String(weekday);
