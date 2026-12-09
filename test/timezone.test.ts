import { describe, expect, it } from "vitest";
import { isTimeZone } from "../apps/dashboard/lib/core/timezone.js";

describe("time zone names", () => {
  it("accepts the modern name a browser reports", () => {
    for (const zone of ["America/Indiana/Indianapolis", "Asia/Kolkata", "Europe/Kyiv", "America/Argentina/Buenos_Aires", "Asia/Riyadh"]) {
      expect(isTimeZone(zone), zone).toBe(true);
    }
  });

  it("accepts the older spelling a server list may carry", () => {
    for (const zone of ["America/Indianapolis", "Asia/Calcutta", "Europe/Kiev", "UTC"]) {
      expect(isTimeZone(zone), zone).toBe(true);
    }
  });

  it("refuses anything that is not a time zone", () => {
    for (const junk of ["", " ", "Not/AZone", "America/New_York; drop table x", "../../etc/passwd", "<script>", "5", "a".repeat(80)]) {
      expect(isTimeZone(junk), junk).toBe(false);
    }
  });
});
