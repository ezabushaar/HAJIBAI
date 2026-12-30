// Partner marks for integrations. HAJIB does not draw other companies' logos: drop each
// company's official file (from its brand or press kit, used under its brand rules) into
// public/brands/<key>.svg and add the key to OFFICIAL below. Until then a plain monogram tile
// with the name shows, so nothing pretends to be the real logo.
// Google Calendar, HubSpot, Zapier and Make: official marks from the Simple Icons set (v16.42.0),
// in each brand's own color. Outlook and HighLevel are not in that set, so they keep the monogram
// until their own press-kit files are added.
const OFFICIAL = new Set<string>(["google", "hubspot", "zapier", "make"]);

const MONO: Record<string, string> = {
  zapier: "Z",
  make: "M",
  google: "G",
  outlook: "O",
  hubspot: "H",
  gohighlevel: "HL",
  mcp: "AI",
  rest: "{}",
  webhook: "↗",
};

export function BrandLogo({ brand, name, size = 40 }: { brand: string; name: string; size?: number }) {
  if (OFFICIAL.has(brand)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/brands/${brand}.svg`} alt="" aria-hidden width={size} height={size} className="shrink-0 rounded-xl bg-white object-contain p-1.5 ring-1 ring-line" />;
  }
  return (
    <span aria-hidden title={name} style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center rounded-xl bg-canvas text-[13px] font-semibold text-ink ring-1 ring-line">
      {MONO[brand] ?? name.slice(0, 1)}
    </span>
  );
}
