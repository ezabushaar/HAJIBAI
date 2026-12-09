import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "../apps/dashboard/lib/core/csv.js";

describe("csv", () => {
  it("quotes commas, quotes and new lines", () => {
    expect(csvCell('He said "hi", then left\nbye')).toBe('"He said ""hi"", then left\nbye"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(["new_lead", "urgent"])).toBe("new_lead; urgent");
  });

  it("never lets a cell run as a spreadsheet formula", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+13175550100")).toBe("'+13175550100");
    expect(csvCell("@sum")).toBe("'@sum");
  });

  it("builds rows with a header", () => {
    expect(toCsv(["a", "b"], [[1, "x,y"]])).toBe('a,b\r\n1,"x,y"\r\n');
  });
});
