import { toE164 } from "./phone";

// Live transfer to a person. The voice agent only dials when its own switch (ALLOW_REAL_OUTBOUND)
// and an outbound trunk are set. The dashboard cannot see those, so it has its own switch,
// TRANSFER_LIVE, which the owner sets only after a real test transfer worked. Until then the
// staff page says transfer is off, which stays true whatever the agent is set to.

export function staffIntro(transferLive: boolean): string {
  return transferLive
    ? "When a caller asks for a person, the receptionist can connect them to someone below who is allowed to receive calls and is available right now. If nobody answers, it says so and takes a message, which you find under Messages."
    : "Live transfer to a person is switched off for now. The receptionist takes a message with a callback number, and you find it under Messages. You can already choose below who may receive transferred calls once it is turned on.";
}

export type ContactInput = { name: string; role: string; phone: string };
export type ContactRow = { display_name: string; role_label: string; phone_e164: string };

export function parseContact(input: ContactInput): { ok: true; contact: ContactRow } | { ok: false; error: string } {
  const display_name = input.name.trim();
  const role_label = input.role.trim().slice(0, 80);
  if (!display_name || display_name.length > 80) return { ok: false, error: "contact" };
  const phone_e164 = toE164(input.phone);
  if (!phone_e164) return { ok: false, error: "number" };
  return { ok: true, contact: { display_name, role_label, phone_e164 } };
}

const OUTCOMES: Record<string, string> = {
  connected: "Connected",
  busy: "Line busy",
  no_answer: "No answer",
  rejected: "Declined",
  failed: "Could not dial",
  not_attempted: "Not dialed (transfer off)",
};

export function outcomeLabel(outcome: string): string {
  return OUTCOMES[outcome] ?? outcome;
}
