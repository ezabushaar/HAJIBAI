// Which of our own addresses a visitor is using.
//
// The site answers on more than one address (the brand domain and the hosting address). A sign-in
// link or a payment return must come back to the address the visitor started on. An address that
// is not ours is never echoed back: the configured site address is used instead.
export function pickOrigin(host: string | null | undefined, siteUrl: string, extraHosts: readonly string[]): string {
  const site = siteUrl.replace(/\/$/, "");
  const asked = (host ?? "").trim().toLowerCase();
  if (!asked || !/^[a-z0-9.-]+(:\d{1,5})?$/.test(asked)) return site;
  let siteHost = "";
  try {
    siteHost = new URL(site).host.toLowerCase();
  } catch {
    return site;
  }
  if (asked === siteHost) return site;
  return extraHosts.includes(asked) ? `https://${asked}` : site;
}

export const parseHosts = (value: string | null | undefined): string[] =>
  (value ?? "")
    .toLowerCase()
    .split(",")
    .map((h) => h.trim())
    .filter((h) => /^[a-z0-9.-]+$/.test(h));
