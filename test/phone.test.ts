import { describe, expect, it } from "vitest";
import { formatPhone, formatUs, isUsLocalE164 } from "../apps/dashboard/lib/core/phone.js";

describe("showing a phone number", () => {
  it("writes a US number the US way", () => {
    expect(formatPhone("+16292967244")).toBe("(629) 296-7244");
    expect(formatPhone("+16292967244")).toBe(formatUs("+16292967244"));
  });

  it("writes a Saudi landline and a Saudi mobile in Saudi grouping", () => {
    expect(formatPhone("+966112345678")).toBe("+966 11 234 5678");
    expect(formatPhone("+966501234567")).toBe("+966 50 123 4567");
  });

  it("writes Saudi toll-free and unified numbers in their own grouping", () => {
    expect(formatPhone("+9668001234567")).toBe("+966 800 123 4567");
    expect(formatPhone("+966920012345")).toBe("+966 9200 12345");
  });

  it("leaves a country it has no pattern for exactly as stored", () => {
    for (const n of ["+442071234567", "+971501234567", "+96611234", "+9661123456789", "not a number", ""]) {
      expect(formatPhone(n)).toBe(n);
    }
  });

  it("never drops or adds a digit", () => {
    for (const n of ["+966112345678", "+9668001234567", "+966920012345", "+442071234567"]) {
      expect(formatPhone(n).replace(/\D/g, "")).toBe(n.replace(/\D/g, ""));
    }
    // The US way leaves out the country code and nothing else.
    expect(formatPhone("+16292967244").replace(/\D/g, "")).toBe("6292967244");
  });

  it("still only offers US local numbers for self-serve", () => {
    expect(isUsLocalE164("+16292967244")).toBe(true);
    expect(isUsLocalE164("+966112345678")).toBe(false);
    expect(isUsLocalE164("+9668001234567")).toBe(false);
  });
});

describe("bare US numbers", () => {
  it("formats 10 and 11 digit numbers without a plus", () => {
    expect(formatPhone("2027984210")).toBe("(202) 798-4210");
    expect(formatPhone("12027984210")).toBe("(202) 798-4210");
    expect(formatPhone("+966501234567")).toBe("+966 50 123 4567");
  });
});
