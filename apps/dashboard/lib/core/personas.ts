// The personas an owner can pick. Keys match services/agent/hajib_agent/personas.py.
export const PERSONAS = [
  {
    key: "front_desk",
    name: "Warm front desk",
    note: "Friendly and helpful. Acknowledges, answers, asks one thing at a time.",
    sample: "Of course, I can help with that. What name is the order under?",
  },
  {
    key: "sales",
    name: "Sales rep",
    note: "Listens first, asks what you need, how many and by when, then books a callback.",
    sample: "Fifty cases, got it. When would you need them by?",
  },
  {
    key: "masjid",
    name: "Masjid office",
    note: "Gentle and respectful. Replies to salaam, uses insha'Allah, never gives rulings.",
    sample: "Wa alaykum as-salam. The first Jumuah is at one thirty, insha'Allah.",
  },
] as const;

export type PersonaKey = (typeof PERSONAS)[number]["key"];
export const DEFAULT_PERSONA: PersonaKey = "front_desk";
export const SPEEDS = [
  { key: "slow", name: "Slower" },
  { key: "normal", name: "Normal" },
  { key: "fast", name: "Faster" },
] as const;

// Which personas fit a business type. The Masjid office persona is only for masjids, and a masjid
// gets no sales rep. A persona already chosen always stays visible so the page never hides it.
export function personasFor(businessType: string | null | undefined, current?: string | null) {
  const masjid = businessType === "masjid";
  return PERSONAS.filter((p) => p.key === current || (masjid ? p.key !== "sales" : p.key !== "masjid"));
}

export const isPersona = (v: string): v is PersonaKey => PERSONAS.some((p) => p.key === v);
export const isSpeed = (v: string) => SPEEDS.some((s) => s.key === v);
