// CSV that opens cleanly in Excel and Google Sheets. Cells that start with = + - @ are prefixed so a
// spreadsheet never runs them as formulas.
export function csvCell(value: unknown): string {
  let s = value == null ? "" : Array.isArray(value) ? value.join("; ") : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export const TAG_LABELS: Record<string, string> = {
  new_lead: "New lead",
  existing_customer: "Customer",
  urgent: "Urgent",
  complaint: "Upset caller",
  order: "Order",
  spam: "Spam",
  wrong_number: "Wrong number",
};
