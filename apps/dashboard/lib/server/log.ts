import "server-only";
import { headers } from "next/headers";
import { logLine } from "../core/log-safety";

// Structured server logs. Each line carries the request id Vercel gives the request, so one
// failure can be followed across lines. Phone numbers, emails and keys are removed first.
async function requestId(): Promise<string | null> {
  try {
    const h = await headers();
    return h.get("x-vercel-id") ?? h.get("x-request-id");
  } catch {
    return null;
  }
}

export async function logError(event: string, fields: Record<string, unknown> = {}) {
  console.error(logLine(event, fields, await requestId()));
}

export async function logInfo(event: string, fields: Record<string, unknown> = {}) {
  console.log(logLine(event, fields, await requestId()));
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : "unknown error");
