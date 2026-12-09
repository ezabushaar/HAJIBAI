import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Vercel Cron sends "Bearer CRON_SECRET". Without CRON_SECRET set, scheduled jobs do nothing. */
export function cronAllowed(request: Request): "ok" | "not_set_up" | "denied" {
  const secret = process.env.CRON_SECRET;
  if (!secret) return "not_set_up";
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want) ? "ok" : "denied";
}
