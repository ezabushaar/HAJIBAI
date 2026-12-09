// What the last weekly read of a website found, in a sentence for the owner. Null when there is
// nothing to say.

const PROBLEMS: Record<string, string> = {
  unreachable: "the site could not be reached",
  refused: "the site did not let us read it",
  robots: "the site asks robots not to read it",
  not_a_page: "the address is no longer a web page",
  empty: "almost no readable text was found",
  address: "the address is no longer valid",
};

export function changeNote(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as { added?: unknown; removed?: unknown; problem?: unknown };
  if (typeof c.problem === "string") {
    return `Last weekly read failed: ${PROBLEMS[c.problem] ?? "the site could not be read"}. What you approved before is still used.`;
  }
  const added = Number(c.added) || 0;
  const removed = Number(c.removed) || 0;
  if (!added && !removed) return null;
  const parts: string[] = [];
  if (added) parts.push(`${added} new or changed ${added === 1 ? "piece waits" : "pieces wait"} for your approval`);
  if (removed) parts.push(`${removed} approved ${removed === 1 ? "piece is" : "pieces are"} no longer on the site and ${removed === 1 ? "was" : "were"} taken out`);
  return `Your website changed: ${parts.join("; ")}.`;
}
