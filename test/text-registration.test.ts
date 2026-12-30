import { describe, expect, it } from "vitest";
import {
  brandBody,
  brandOutcome,
  campaignBody,
  campaignOutcome,
  canEdit,
  formProblems,
  readForm,
  textingLive,
} from "../apps/dashboard/lib/core/text-registration";

const good = {
  entity_type: "NON_PROFIT",
  legal_name: "Indianapolis Muslim Community Association",
  display_name: "IMCA",
  ein: "35-1234567",
  street: "2846 Cold Spring Rd",
  city: "Indianapolis",
  state: "in",
  postal: "46222",
  website: "https://imcaindy.org",
  contact_email: "Office@IMCAindy.org",
  contact_phone: "(317) 555-0100",
  vertical: "NGO",
};
const form = readForm((k) => (good as Record<string, string>)[k]);

describe("texting registration", () => {
  it("cleans the form and finds nothing wrong with good details", () => {
    expect(form.ein).toBe("351234567");
    expect(form.state).toBe("IN");
    expect(form.contact_phone).toBe("+13175550100");
    expect(form.contact_email).toBe("office@imcaindy.org");
    expect(formProblems(form)).toEqual([]);
  });

  it("names every field the carrier would reject", () => {
    const bad = readForm((k) => ({ ein: "12", state: "ZZ", postal: "4622", contact_email: "x", contact_phone: "555", website: "http://x" } as Record<string, string>)[k]);
    expect(formProblems(bad)).toEqual(expect.arrayContaining(["legal_name", "ein", "state", "postal", "contact_email", "contact_phone", "website", "street", "city"]));
    expect(formProblems({ ...form, ein: "000000000" })).toContain("ein");
  });

  it("builds the brand under the business's own name", () => {
    const b = brandBody(form);
    expect(b).toMatchObject({ entityType: "NON_PROFIT", companyName: "Indianapolis Muslim Community Association", displayName: "IMCA", ein: "35-1234567", country: "US", postalCode: "46222", vertical: "NGO" });
  });

  it("writes a campaign whose samples are the real texts, with opt-out", () => {
    const c = campaignBody({ brandId: "B1", business: "IMCA", address: "2846 Cold Spring Rd, Indianapolis, IN 46222", links: [{ label: "donation page", url: "https://imcaindy.org/donate" }] });
    expect(c.usecase).toBe("CUSTOMER_CARE");
    expect(c.sample1).toBe("IMCA address: 2846 Cold Spring Rd, Indianapolis, IN 46222 Reply STOP to opt out.");
    expect(c.sample2).toBe("IMCA donation page: https://imcaindy.org/donate Reply STOP to opt out.");
    expect(c.embeddedLink).toBe(true);
    expect(c.description).toContain("only after the caller says yes");
    const noLink = campaignBody({ brandId: "B1", business: "IMCA", address: "1 A St, X, IN 46222", links: [] });
    expect(noLink.embeddedLink).toBe(false);
    expect(noLink.sample2).toContain("is booked for");
  });

  it("reads carrier statuses", () => {
    expect(campaignOutcome("MNO_PROVISIONED")).toBe("approved");
    expect(campaignOutcome("TCR_ACCEPTED")).toBe("waiting");
    expect(campaignOutcome("MNO_REJECTED")).toBe("rejected");
    expect(brandOutcome("VETTED_VERIFIED")).toBe("verified");
    expect(brandOutcome("UNVERIFIED")).toBe("unverified");
    expect(brandOutcome("")).toBe("waiting");
  });

  it("locks editing while filed, and turns texting on per business", () => {
    expect(canEdit("carrier_review")).toBe(false);
    expect(canEdit("rejected")).toBe(true);
    expect(textingLive(false, "approved")).toBe(true);
    expect(textingLive(false, "carrier_review")).toBe(false);
    expect(textingLive(true, undefined)).toBe(true);
  });
});
