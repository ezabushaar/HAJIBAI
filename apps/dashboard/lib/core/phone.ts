// Phone number helpers. Self-serve numbers are US local numbers only: a fixed, known monthly cost.

const TOLL_FREE = new Set(["800", "822", "833", "844", "855", "866", "877", "888"]);

export function isUsLocalE164(e164: string): boolean {
  const m = /^\+1([2-9]\d{2})([2-9]\d{6})$/.exec(e164);
  if (!m) return false;
  const npa = m[1] as string;
  if (TOLL_FREE.has(npa)) return false;
  if (npa === "900" || npa === "976") return false; // premium rate
  if (/^[2-9]11$/.test(npa)) return false; // service codes
  return true;
}

export function formatUs(e164: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164;
}

export function parseAreaCode(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  return /^[2-9]\d{2}$/.test(digits) ? digits : null;
}

export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD",
  "TN","TX","UT","VT","VA","WA","WV","WI","WY",
] as const;

export function parseState(input: string): string | null {
  const s = input.trim().toUpperCase();
  return (US_STATES as readonly string[]).includes(s) ? s : null;
}
