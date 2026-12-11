// What happened on each answered call, for the AI results page. Pure: the rows are passed in.
// A call counts once, in the first bucket that fits: connected to a person, then message taken,
// then hang-up, else handled by the receptionist on its own.

import { HANG_UP_SECONDS } from "./analytics";

export type ResultCall = { id: string; duration_seconds: number | null };

export type Outcomes = {
  total: number;
  handled: number; // the receptionist answered on its own
  connected: number; // put through to a person
  messages: number; // a message was taken
  hungUp: number; // left before the receptionist could help
};

export function callOutcomes(calls: ResultCall[], connectedCallIds: Iterable<string>, messageCallIds: Iterable<string>): Outcomes {
  const connected = new Set(connectedCallIds);
  const messaged = new Set(messageCallIds);
  const out: Outcomes = { total: calls.length, handled: 0, connected: 0, messages: 0, hungUp: 0 };
  for (const c of calls) {
    if (connected.has(c.id)) out.connected += 1;
    else if (messaged.has(c.id)) out.messages += 1;
    else if (c.duration_seconds != null && c.duration_seconds < HANG_UP_SECONDS) out.hungUp += 1;
    else out.handled += 1;
  }
  return out;
}

// Whole percent of the total, 0 when there are no calls.
export const share = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);
