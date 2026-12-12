import { toE164, US_STATES } from "./phone";

export type BusinessProfile = {
  legal_name: string;
  ein: string;
  owner_name: string;
  contact_phone: string;
  street: string;
  city: string;
  state: string;
  postal: string;
};

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Checks the business details asked after the email is confirmed. Error codes map to messages.
export function checkBusinessProfile(form: Record<keyof BusinessProfile, unknown>):
  | { ok: true; value: BusinessProfile }
  | { ok: false; error: "legal_name" | "ein" | "owner" | "contact_phone" | "biz_address" } {
  const legal_name = clean(form.legal_name, 120);
  if (legal_name.length < 2) return { ok: false, error: "legal_name" };
  const digits = String(form.ein ?? "").replace(/\D/g, "");
  if (digits.length !== 9) return { ok: false, error: "ein" };
  const owner_name = clean(form.owner_name, 80);
  if (owner_name.length < 2) return { ok: false, error: "owner" };
  const contact_phone = toE164(String(form.contact_phone ?? ""));
  if (!contact_phone) return { ok: false, error: "contact_phone" };
  const street = clean(form.street, 120);
  const city = clean(form.city, 60);
  const state = clean(form.state, 2).toUpperCase();
  const postal = clean(form.postal, 10);
  if (street.length < 3 || city.length < 2 || !(US_STATES as readonly string[]).includes(state) || !/^[0-9]{5}$/.test(postal)) {
    return { ok: false, error: "biz_address" };
  }
  return { ok: true, value: { legal_name, ein: `${digits.slice(0, 2)}-${digits.slice(2)}`, owner_name, contact_phone, street, city, state, postal } };
}
