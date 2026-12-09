// Calls the receptionist asked the owner to check, and not yet checked.
// Read on its own so the calls pages keep working if this query fails (for example before the
// database change that adds these columns has been applied).
type Db = { from: (table: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function callsToCheck(db: Db, limit = 100): Promise<Map<string, string>> {
  try {
    const { data, error } = await db
      .from("calls")
      .select("id, review_reason")
      .not("review_reason", "is", null)
      .is("reviewed_at", null)
      .order("started_at", { ascending: false })
      .limit(limit);
    if (error || !data) return new Map();
    return new Map((data as Array<{ id: string; review_reason: string }>).map((r) => [r.id, r.review_reason]));
  } catch {
    return new Map();
  }
}
