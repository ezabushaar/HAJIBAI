import { describe, expect, it } from "vitest";
import { cleanLinks, findLink, textBody } from "../apps/dashboard/lib/core/caller-text";

describe("caller texts", () => {
  it("keeps only https links with a label", () => {
    expect(cleanLinks([{ label: "Menu", url: "https://x.com/menu" }, { label: "Bad", url: "http://x.com" }, { label: "", url: "https://y.com" }, "junk"])).toEqual([
      { label: "Menu", url: "https://x.com/menu" },
    ]);
  });
  it("finds a link by its label", () => {
    const links = [{ label: "Menu", url: "https://a" }, { label: "Book online", url: "https://b" }];
    expect(findLink(links, "menu")?.url).toBe("https://a");
    expect(findLink(links, "booking")).toBeNull();
    expect(findLink(links, "book")?.url).toBe("https://b");
  });
  it("writes fixed texts, with the opt-out line on the first one", () => {
    expect(textBody("Acme", "address", { address: "1 Main St" }, true)).toBe("Acme address: 1 Main St Reply STOP to opt out.");
    expect(textBody("Acme", "booking", { when: "Monday, January 4, 9:00 AM", service: "Consultation" }, false)).toBe(
      "Acme: your Consultation is booked for Monday, January 4, 9:00 AM. To change it, call us back.",
    );
    expect(textBody("Acme", "address", {}, false)).toBeNull();
  });
});
