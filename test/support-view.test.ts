import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { activityLabel } from "../apps/dashboard/lib/core/activity.js";
import { maskPhone, shouldLogView, webhookHost } from "../apps/dashboard/lib/core/support-view.js";
import { asRole, asServer, makeDb } from "./pg.js";

const ORG = "aaaaaaaa-0000-0000-0000-000000000001";
const OWNER = "a1111111-0000-0000-0000-000000000001";
const STAFF = "c1111111-0000-0000-0000-000000000001";

describe("support view helpers", () => {
  it("hides staff numbers and webhook tokens", () => {
    expect(maskPhone("+13175550123")).toBe("ends in 0123");
    expect(maskPhone(null)).toBe("no number");
    expect(webhookHost("https://hooks.example.com/abc?token=secret")).toBe("hooks.example.com");
    expect(webhookHost("")).toBe("not set");
    expect(webhookHost("not a url")).toBe("set");
  });

  it("logs a view at most once an hour", () => {
    const now = Date.parse("2026-01-01T12:00:00Z");
    expect(shouldLogView(null, now)).toBe(true);
    expect(shouldLogView("2026-01-01T11:30:00Z", now)).toBe(false);
    expect(shouldLogView("2026-01-01T11:00:00Z", now)).toBe(true);
  });

  it("tells the customer in plain words", () => {
    expect(activityLabel("support.settings_viewed", {})).toBe("Hajib staff viewed your settings to help with support");
  });
});

describe("support view log", () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await makeDb();
    await db.exec(`
      insert into organizations (id, name, slug) values ('${ORG}', 'A', 'a');
      insert into memberships values ('${ORG}', '${OWNER}', 'owner');
    `);
  });

  it("the server logs a view against one organization, and the customer sees it as staff", async () => {
    await db.query("select admin_log($1, 'support.settings_viewed', '{}'::jsonb, $2, 'Support view (read only)')", [ORG, STAFF]);
    const seen = await asRole(db, OWNER, async () => (await db.query<{ action: string; who: string }>("select action, who from org_activity($1, null, 10)", [ORG])).rows);
    expect(seen).toContainEqual(expect.objectContaining({ action: "support.settings_viewed", who: "staff" }));
  });

  it("refuses a view with no organization, and customers cannot log one", async () => {
    const noOrg = await asServer(db, () => db.query("select admin_log(null, 'support.settings_viewed', '{}'::jsonb, $1, 'Support view')", [STAFF]).then(() => false, () => true));
    expect(noOrg).toBe(true);
    const customer = await asRole(db, OWNER, () => db.query("select admin_log($1, 'support.settings_viewed', '{}'::jsonb, $2, 'x x x')", [ORG, OWNER]).then(() => false, () => true));
    expect(customer).toBe(true);
  });
});
