// Phone number helpers. Self-serve numbers are US local numbers only: a fixed, known monthly cost.
// Numbers from other countries are attached by hand and only need to be shown correctly.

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

// A number the way people in its country write it. Numbers can also be attached by hand from
// outside the US (a Saudi line, for one), so every screen that shows a number uses this.
// A country we have no pattern for is shown in its plain international form, never reshaped.
export function formatPhone(e164: string): string {
  // Callers sometimes leave a bare US number (2027984210 or 12027984210): show it like the rest.
  const bare = /^1?([2-9]\d{9})$/.exec(e164.replace(/[\s().-]/g, ""));
  if (bare) return formatUs(`+1${bare[1]}`);
  if (e164.startsWith("+1")) return formatUs(e164);
  // Saudi Arabia: toll-free 800 and seven digits, unified 9200 and five, otherwise an area code
  // or mobile prefix of two digits and seven more.
  const free = /^\+966(800)(\d{3})(\d{4})$/.exec(e164);
  if (free) return `+966 ${free[1]} ${free[2]} ${free[3]}`;
  const unified = /^\+966(9200)(\d{5})$/.exec(e164);
  if (unified) return `+966 ${unified[1]} ${unified[2]}`;
  const sa = /^\+966(\d{2})(\d{3})(\d{4})$/.exec(e164);
  if (sa) return `+966 ${sa[1]} ${sa[2]} ${sa[3]}`;
  return e164;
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

// A phone number typed by a person, as +digits. US numbers may be typed with or without the 1.
// Returns null for anything that is not a plausible phone number.
export function toE164(input: string): string | null {
  const raw = input.trim();
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) return /^[1-9]\d{6,14}$/.test(digits) ? `+${digits}` : null;
  if (digits.length === 10 && /^[2-9]/.test(digits)) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}


/**
 * Whether a callback number a caller said looks like a real number for a business in this country.
 * Speech-to-text sometimes adds or drops a digit ("31333352491"); such a number is flagged so the
 * owner calls the number the caller rang from instead. Numbers written with + are trusted.
 */
export function plausibleCallback(raw: string | null | undefined, country = "US"): boolean {
  if (!raw) return false;
  const text = raw.trim();
  if (text.startsWith("+")) return /^\+[1-9]\d{6,14}$/.test(text.replace(/[\s().-]/g, ""));
  const digits = text.replace(/[\s().-]/g, "");
  if (!/^\d+$/.test(digits)) return false;
  if (country === "US" || country === "CA") return /^1?[2-9]\d{2}[2-9]\d{6}$/.test(digits);
  return digits.length >= 7 && digits.length <= 15;
}
