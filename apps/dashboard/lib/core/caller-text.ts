// The words of a text to a caller. Only fixed shapes: the receptionist picks which one, the owner's
// settings and the booking supply the details, so a caller can never get a text with words the
// model made up.

export type TextLink = { label: string; url: string };
export const MAX_TEXTS_PER_CALL = 3;
export const MAX_TEXTS_PER_NUMBER_PER_DAY = 5;

export function cleanLinks(raw: unknown): TextLink[] {
  if (!Array.isArray(raw)) return [];
  const out: TextLink[] = [];
  for (const r of raw.slice(0, 10)) {
    const label = String((r as TextLink)?.label ?? "").trim().slice(0, 40);
    const url = String((r as TextLink)?.url ?? "").trim().slice(0, 300);
    if (label && /^https:\/\/[^\s]+$/i.test(url)) out.push({ label, url });
  }
  return out;
}

export function findLink(links: TextLink[], wanted: string): TextLink | null {
  const w = wanted.trim().toLowerCase();
  if (!w) return links.length === 1 ? links[0] : null;
  return links.find((l) => l.label.toLowerCase() === w) ?? links.find((l) => l.label.toLowerCase().includes(w) || w.includes(l.label.toLowerCase())) ?? null;
}

const OPT_OUT = "Reply STOP to opt out.";

export function textBody(
  business: string,
  kind: "booking" | "address" | "link" | "reminder",
  detail: { when?: string; service?: string; address?: string; link?: TextLink },
  firstToThisNumber: boolean,
): string | null {
  let line: string;
  if (kind === "booking") {
    if (!detail.when || !detail.service) return null;
    line = `${business}: your ${detail.service} is booked for ${detail.when}. To change it, call us back.`;
  } else if (kind === "reminder") {
    if (!detail.when || !detail.service) return null;
    line = `${business} reminder: your ${detail.service} is ${detail.when}. To change it, call us back.`;
  } else if (kind === "address") {
    if (!detail.address) return null;
    line = `${business} address: ${detail.address}`;
  } else {
    if (!detail.link) return null;
    line = `${business} ${detail.link.label}: ${detail.link.url}`;
  }
  return firstToThisNumber ? `${line} ${OPT_OUT}` : line;
}
