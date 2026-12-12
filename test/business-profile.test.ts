import { describe, expect, it } from "vitest";
import { checkBusinessProfile } from "../apps/dashboard/lib/core/business-profile.js";

const good = { legal_name: "Bayt Grill LLC", ein: "123456789", owner_name: "Sara Haddad", contact_phone: "(317) 555-0142", street: "100 Main St", city: "Indianapolis", state: "in", postal: "46204" };

describe("business profile", () => {
  it("accepts and tidies good details", () => {
    const r = checkBusinessProfile(good);
    expect(r.ok && r.value).toMatchObject({ ein: "12-3456789", contact_phone: "+13175550142", state: "IN" });
  });
  it("names the field that is wrong", () => {
    expect(checkBusinessProfile({ ...good, ein: "12-345" })).toEqual({ ok: false, error: "ein" });
    expect(checkBusinessProfile({ ...good, contact_phone: "12" })).toEqual({ ok: false, error: "contact_phone" });
    expect(checkBusinessProfile({ ...good, postal: "4620" })).toEqual({ ok: false, error: "biz_address" });
    expect(checkBusinessProfile({ ...good, owner_name: "" })).toEqual({ ok: false, error: "owner" });
  });
});
