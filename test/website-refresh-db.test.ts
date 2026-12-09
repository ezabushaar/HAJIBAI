import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, asServer, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const SITE = "51e00000-0000-0000-0000-000000000001";
const SITE_B = "51e00000-0000-0000-0000-000000000002";
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const fails = async (fn: () => Promise<unknown>) => fn().then(() => false, () => true);
const pieces = (...bodies: string[]) => JSON.stringify(bodies.map((body, i) => ({ title: `Page ${i}`, body, page_url: `https://a.example/${i}` })));

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a'), ('${ORG_B}', 'B', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner');
    insert into knowledge_sources (id, organization_id, kind, title, url, refreshed_at) values
      ('${SITE}', '${ORG_A}', 'website', 'A site', 'https://a.example', now() - interval '8 days'),
      ('${SITE_B}', '${ORG_B}', 'website', 'B site', 'https://b.example', now() - interval '2 days');
    insert into knowledge_items (organization_id, source_id, category, question, answer, approved, approved_by) values
      ('${ORG_A}', '${SITE}', 'page', 'Hours', 'Open 9 to 5', true, '${A_OWNER}'),
      ('${ORG_A}', '${SITE}', 'page', 'Prices', 'Haircut 20 dollars', true, '${A_OWNER}');
  `);
});

describe("weekly website refresh", () => {
  it("lists only websites older than a week", async () => {
    expect(await asServer(db, () => q("select id from websites_due(5)"))).toEqual([{ id: SITE }]);
  });

  it("keeps unchanged pieces approved and holds changed text for the owner", async () => {
    await asServer(db, async () => {
      const [r] = await q<{ c: { added: number; removed: number } }>("select refresh_website_source($1, 'A site', $2::jsonb) c", [
        SITE,
        pieces("Open 9 to 5", "Haircut 25 dollars"),
      ]);
      expect(r!.c).toMatchObject({ added: 1, removed: 1 });
      expect(await q("select answer, approved, approved_by from knowledge_items where source_id = $1 order by position", [SITE])).toEqual([
        { answer: "Open 9 to 5", approved: true, approved_by: A_OWNER },
        { answer: "Haircut 25 dollars", approved: false, approved_by: null },
      ]);
      expect(await q("select id from websites_due(5)")).toEqual([]);
    });
  });

  it("does nothing but note the check when the site did not change", async () => {
    await asServer(db, async () => {
      await q("select refresh_website_source($1, 'A site', $2::jsonb)", [SITE, pieces("Open 9 to 5", "Haircut 20 dollars")]);
      const [r] = await q<{ c: { added: number; removed: number } }>("select refresh_website_source($1, 'A site', $2::jsonb) c", [
        SITE,
        pieces("Open 9 to 5", "Haircut 20 dollars"),
      ]);
      expect(r!.c).toMatchObject({ added: 0, removed: 0 });
    });
  });

  it("records a failed read", async () => {
    await asServer(db, async () => {
      await q("select website_check_failed($1, 'unreachable')", [SITE]);
      expect(await q("select last_change->>'problem' p from knowledge_sources where id = $1", [SITE])).toEqual([{ p: "unreachable" }]);
    });
  });

  it("skips organizations with website reading turned off", async () => {
    await db.exec(`update knowledge_sources set refreshed_at = now() - interval '9 days' where id = '${SITE_B}'`);
    await db.exec(`insert into organization_features (organization_id, disabled) values ('${ORG_B}', array['website_import'])`);
    expect(await asServer(db, () => q("select id from websites_due(5)"))).toEqual([{ id: SITE }]);
  });

  it("browsers cannot call the refresh functions; owners can turn it off", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => q("select * from websites_due(5)")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("select refresh_website_source($1, 'x', '[]'::jsonb)", [SITE])))).toBe(true);
    await asRole(db, A_OWNER, async () => {
      await q("update knowledge_sources set auto_refresh = false where id = $1", [SITE]);
      expect(await q("select auto_refresh from knowledge_sources where id = $1", [SITE])).toEqual([{ auto_refresh: false }]);
    });
  });
});
