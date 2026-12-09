import { createHash, randomBytes } from "node:crypto";

// API keys look like hjb_k3x9qa_<40 random characters>. The first part (hjb_k3x9qa) is shown in
// the dashboard so people can tell keys apart; only a SHA-256 hash of the whole key is stored.
const ALPHA = "abcdefghijklmnopqrstuvwxyz0123456789";
const pick = (n: number) => Array.from(randomBytes(n), (b) => ALPHA[b % ALPHA.length]).join("");

export function newApiKey(): { key: string; prefix: string; hash: string } {
  const prefix = `hjb_${pick(6)}`;
  const key = `${prefix}_${randomBytes(30).toString("base64url")}`;
  return { key, prefix, hash: hashApiKey(key) };
}

export const hashApiKey = (key: string) => createHash("sha256").update(key).digest("hex");

// The key from an Authorization header ("Bearer hjb_...") or an x-api-key header.
export function keyFromHeaders(headers: Headers): string | null {
  const auth = headers.get("authorization") ?? "";
  const m = /^Bearer\s+(hjb_[a-z0-9]{6}_[A-Za-z0-9_-]{20,80})$/.exec(auth.trim());
  if (m) return m[1]!;
  const x = (headers.get("x-api-key") ?? "").trim();
  return /^hjb_[a-z0-9]{6}_[A-Za-z0-9_-]{20,80}$/.test(x) ? x : null;
}
