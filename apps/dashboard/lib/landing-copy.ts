// Shapes of the public site's copy, shared by the landing components. The words themselves live
// with the landing page, which lists the plans and features that are live today.

export type Locale = "en" | "ar";

export type ScriptLine = { who: "hajib" | "caller"; text: string; lang: "en" | "ar"; gloss?: string };

export type LandingCopy = {
  nav: { how: string; industries: string; pricing: string; questions: string; signIn: string; start: string; other: string };
  hero: { overline: string; lines: string[]; body: string; cta: string; second: string; note: string; listen: string; pause: string; listenNote: string; closing: string };
  card: { incoming: string; live: string; business: string; caller: string; reply: string; chips: [string, string]; caption: string };
  how: { overline: string; title: string; steps: Array<[string, string]> };
  sample: { overline: string; title: string; intro: string; hajib: string; caller: string; lines: ScriptLine[]; notesTitle: string; notes: string[] };
  industries: { overline: string; title: string; items: Array<[string, string]> };
  expect: { overline: string; doesTitle: string; does: Array<[string, string]>; wontTitle: string; wont: string[] };
  setup: { overline: string; title: string; steps: Array<[string, string]> };
  pricing: { overline: string; title: string; per: string; pending: string; includesTitle: string; includes: string[]; cta: string };
  faq: { overline: string; title: string; items: Array<[string, string]> };
  footer: { terms: string; privacy: string };
};
