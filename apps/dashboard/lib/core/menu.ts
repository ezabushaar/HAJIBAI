// Services and prices as the owner types them. Pure, so it is tested without a database.

export type ServiceInput = { name: string; price: string; description: string };

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();

/** The service from a form, or null when the name is missing or a field is too long. */
export function serviceInput(form: { get(name: string): unknown }): ServiceInput | null {
  const name = clean(form.get("name"));
  const price = clean(form.get("price"));
  const description = clean(form.get("description"));
  if (!name || name.length > 120 || price.length > 60 || description.length > 300) return null;
  return { name, price, description };
}

export const KIND_LABELS: Record<string, string> = { appointment: "Appointment request", order: "Order" };

// Nothing is booked or confirmed on the call: the caller was told someone will call back.
export const KIND_NEXT: Record<string, string> = {
  appointment: "Not booked yet. The caller was told you will call to confirm the time.",
  order: "Not confirmed yet. The caller was told you will confirm it. No total was given.",
};
