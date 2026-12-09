// A round badge for a person: their initials when we know a name, a phone glyph when we only
// have a number. The tint comes from the text, so the same caller keeps the same colour.
const TINTS = [
  "bg-teal-50 text-teal-800",
  "bg-info-subtle text-info-text",
  "bg-warning-subtle text-warning-text",
  "bg-neutral-100 text-neutral-700",
  "bg-success-subtle text-success-text",
];

export function Avatar({ name, seed, size = "md" }: { name?: string | null; seed?: string | null; size?: "sm" | "md" | "lg" }) {
  const key = seed || name || "?";
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const tint = TINTS[h % TINTS.length];
  const dims = size === "lg" ? "h-12 w-12 text-base" : size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";
  const letters = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => [...w][0])
    .join("")
    .toUpperCase();
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${dims} ${tint}`}>
      {letters || (
        <svg viewBox="0 0 24 24" className="h-[45%] w-[45%]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 4h3.5l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
        </svg>
      )}
    </span>
  );
}
