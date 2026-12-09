// Keeps phone numbers, email addresses and keys out of server logs. Used by lib/server/log.ts and
// tested on its own.

const PATTERNS: Array<[RegExp, string]> = [
  [/\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]{8,}\b/g, "[key]"],
  [/\bwhsec_[A-Za-z0-9]{8,}\b/g, "[key]"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}\b/g, "[token]"],
  [/\b(AKIA|ASIA)[A-Z0-9]{16}\b/g, "[key]"],
  [/\bxox[abpr]-[A-Za-z0-9-]{10,}\b/g, "[key]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
  // Not inside a longer word, so ids such as UUIDs stay readable.
  [/(?<![\w-])\+?\d[\d\s().-]{7,}\d(?![\w-])/g, "[phone]"],
];

export function redact(text: string): string {
  let out = text;
  for (const [re, mark] of PATTERNS) out = out.replace(re, mark);
  return out.length > 500 ? `${out.slice(0, 500)}...` : out;
}

const SECRET_FIELD = /(key|secret|token|password|authorization|cookie)/i;

// One log line as JSON: the event name, a request id, and fields with anything personal removed.
export function logLine(event: string, fields: Record<string, unknown>, requestId: string | null): string {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (SECRET_FIELD.test(k)) clean[k] = "[removed]";
    else if (typeof v === "string") clean[k] = redact(v);
    else if (typeof v === "number" || typeof v === "boolean" || v == null) clean[k] = v;
    else clean[k] = redact(JSON.stringify(v) ?? "");
  }
  return JSON.stringify({ event: redact(event), request_id: requestId, ...clean });
}

// Admin pages sign a person out after this long without a page load.
export const ADMIN_IDLE_MINUTES_DEFAULT = 60;

export function parseIdleMinutes(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 5 && n <= 24 * 60 ? n : ADMIN_IDLE_MINUTES_DEFAULT;
}

export function idleExpired(lastSeen: string | undefined, now: number, minutes: number): boolean {
  if (!lastSeen || !/^\d{10,15}$/.test(lastSeen)) return false;
  return now - Number(lastSeen) > minutes * 60_000;
}
