import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, asServer, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const USER_A_OWNER = "a1111111-0000-0000-0000-000000000001";
const USER_A_MEMBER = "a2222222-0000-0000-0000-000000000002";
const USER_B_OWNER = "b1111111-0000-0000-0000-000000000001";
const TZ = "America/Indiana/Indianapolis";

let db: PGlite;

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values
      ('${ORG_A}', 'Fixture Org A', 'org-a'), ('${ORG_B}', 'Fixture Org B', 'org-b');
    insert into memberships values
      ('${ORG_A}', '${USER_A_OWNER}', 'owner'),
      ('${ORG_A}', '${USER_A_MEMBER}', 'member'),
      ('${ORG_B}', '${USER_B_OWNER}', 'owner');
    insert into receptionist_configs (organization_id, display_name, timezone) values
      ('${ORG_A}', 'Org A', '${TZ}'), ('${ORG_B}', 'Org B', '${TZ}');
  `);
});

const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;

const pieces = (...bodies: string[]) =>
  JSON.stringify(bodies.map((body, i) => ({ title: `Piece ${i + 1}`, body, page_url: `https://a.example/p${i + 1}` })));
const save = (org: string, kind: string, url: string | null, items: string, approve = false) =>
  q<{ id: string }>("select public.save_knowledge_source($1, $2, 'Our site', $3, $4::jsonb, $5) as id", [org, kind, url, items, approve]);

describe("saving a knowledge source", () => {
  it("stores a website and its pieces, all waiting for approval", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      await save(ORG_A, "website", "https://a.example", pieces("We open at nine.", "Parking is free."));
      const items = await q<{ category: string; approved: boolean; position: number; source: string }>(
        "select category, approved, position, source from knowledge_items order by position");
      expect(items).toEqual([
        { category: "page", approved: false, position: 1, source: "https://a.example/p1" },
        { category: "page", approved: false, position: 2, source: "https://a.example/p2" },
      ]);
      const [source] = await q<{ kind: string; pages: number; created_by: string }>("select kind, pages, created_by from knowledge_sources");
      expect(source).toEqual({ kind: "website", pages: 2, created_by: USER_A_OWNER });
    });
  });

  it("reading the same website again keeps approval only for text that did not change", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      await save(ORG_A, "website", "https://a.example", pieces("We open at nine.", "Parking is free."));
      await q("update knowledge_items set approved = true where answer = 'We open at nine.'");
      await save(ORG_A, "website", "https://a.example", pieces("We open at nine.", "Parking costs two dollars.", "New page."));
      const items = await q<{ answer: string; approved: boolean }>("select answer, approved from knowledge_items order by position");
      expect(items).toEqual([
        { answer: "We open at nine.", approved: true },
        { answer: "Parking costs two dollars.", approved: false },
        { answer: "New page.", approved: false },
      ]);
      expect(await q("select id from knowledge_sources")).toHaveLength(1);
    });
  });

  it("a note the owner typed can be saved already approved", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      await save(ORG_A, "note", null, pieces("Returns within 30 days with a receipt."), true);
      const [item] = await q<{ category: string; approved: boolean; approved_by: string }>("select category, approved, approved_by from knowledge_items");
      expect(item).toEqual({ category: "note", approved: true, approved_by: USER_A_OWNER });
      const [source] = await q<{ url: string | null }>("select url from knowledge_sources");
      expect(source?.url).toBeNull();
    });
  });

  it("a plain member cannot save a source", async () => {
    await expect(asRole(db, USER_A_MEMBER, () => save(ORG_A, "website", "https://a.example", pieces("x y z")))).rejects.toThrow();
  });

  it("an owner cannot save a source into another organization", async () => {
    await expect(asRole(db, USER_A_OWNER, () => save(ORG_B, "website", "https://b.example", pieces("x y z")))).rejects.toThrow();
  });

  it("a visitor who is not signed in cannot call it at all", async () => {
    await expect(asRole(db, null, () => save(ORG_A, "website", "https://a.example", pieces("x y z")))).rejects.toThrow(/permission denied/);
  });

  it.each([
    ["an empty list", "[]"],
    ["something that is not a list", '{"body":"x"}'],
    ["more than 120 pieces", JSON.stringify(Array.from({ length: 121 }, (_, i) => ({ body: `piece ${i}` })))],
  ])("refuses %s", async (_name, items) => {
    await expect(asRole(db, USER_A_OWNER, () => save(ORG_A, "website", "https://a.example", items))).rejects.toThrow();
  });

  it("refuses a piece that is too long, and then nothing is left behind", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      await db.exec("savepoint before_save");
      await expect(save(ORG_A, "website", "https://a.example", pieces("ok", "x".repeat(2001)))).rejects.toThrow();
      await db.exec("rollback to savepoint before_save");
      expect(await q("select id from knowledge_sources")).toEqual([]);
      expect(await q("select id from knowledge_items")).toEqual([]);
    });
  });

  it("a website address must be a web address", async () => {
    await expect(asRole(db, USER_A_OWNER, () => save(ORG_A, "website", "file:///etc/passwd", pieces("x y z")))).rejects.toThrow();
    await expect(asRole(db, USER_A_OWNER, () => save(ORG_A, "website", null, pieces("x y z")))).rejects.toThrow();
  });

  it("removing a source removes its pieces", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      await save(ORG_A, "website", "https://a.example", pieces("one", "two"));
      await q("delete from knowledge_sources");
      expect(await q("select id from knowledge_items")).toEqual([]);
    });
  });

  it("another organization never sees the sources or the pieces", async () => {
    await db.exec(`
      insert into knowledge_sources (id, organization_id, kind, title, url)
        values ('aaaaaaaa-1111-0000-0000-000000000001', '${ORG_A}', 'website', 'A site', 'https://a.example');
      insert into knowledge_items (organization_id, source_id, category, question, answer, approved)
        values ('${ORG_A}', 'aaaaaaaa-1111-0000-0000-000000000001', 'page', 'A page', 'A only', true);`);
    try {
      expect(await asRole(db, USER_B_OWNER, () => q("select * from knowledge_sources"))).toEqual([]);
      expect(await asRole(db, USER_B_OWNER, () => q("select * from knowledge_items"))).toEqual([]);
      expect(await asRole(db, USER_A_MEMBER, () => q("select * from knowledge_sources"))).toHaveLength(1);
      // A piece cannot be hung on another organization's source, even by the server.
      await expect(db.exec(`
        insert into knowledge_items (organization_id, source_id, category, question, answer)
          values ('${ORG_B}', 'aaaaaaaa-1111-0000-0000-000000000001', 'page', 'x', 'y')`)).rejects.toThrow();
    } finally {
      await db.exec("delete from knowledge_sources");
    }
  });
});

describe("ceilings", () => {
  it("stops at 500 knowledge items for one organization", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      await q(`insert into knowledge_items (organization_id, question, answer)
               select '${ORG_A}', 'q' || n, 'a' || n from generate_series(1, 500) n`);
      await expect(q(`insert into knowledge_items (organization_id, question, answer) values ('${ORG_A}', 'one more', 'no')`))
        .rejects.toThrow(/500 knowledge items/);
    });
  });

  it("counts rows added earlier in the same statement", async () => {
    await expect(asRole(db, USER_A_OWNER, () =>
      q(`insert into knowledge_items (organization_id, question, answer)
         select '${ORG_A}', 'q' || n, 'a' || n from generate_series(1, 501) n`))).rejects.toThrow(/500 knowledge items/);
  });

  it("stops at 10 sources for one organization", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      for (let n = 1; n <= 10; n++) await save(ORG_A, "note", null, pieces(`note ${n}`), true);
      await expect(save(ORG_A, "note", null, pieces("note 11"), true)).rejects.toThrow(/10 knowledge sources/);
    });
  });

  it("one organization reaching its ceiling does not block another", async () => {
    await db.exec(`insert into knowledge_items (organization_id, question, answer)
                   select '${ORG_A}', 'q' || n, 'a' || n from generate_series(1, 500) n`);
    try {
      const rows = await asRole(db, USER_B_OWNER, () =>
        q(`insert into knowledge_items (organization_id, question, answer) values ('${ORG_B}', 'q', 'a') returning id`));
      expect(rows).toHaveLength(1);
    } finally {
      await db.exec("delete from knowledge_items");
    }
  });
});

describe("questions with no answer", () => {
  const record = (org: string, question: string) => q("select public.record_knowledge_gap($1, $2)", [org, question]);
  // The server role may only go through the function. Direct writes in a test are done as the owner of the database.
  const asAdmin = async (sql: string) => {
    await db.exec("reset role");
    await db.exec(sql);
    await db.exec("set local role service_role");
  };

  it("the server records a question once and counts repeats", async () => {
    await asServer(db, async () => {
      await record(ORG_A, "  Do you   deliver? ");
      await record(ORG_A, "do you deliver?");
      await record(ORG_A, "Do you price match");
      const rows = await q<{ question: string; times: number; status: string }>(
        "select question, times, status from knowledge_gaps order by first_asked_at, question");
      expect(rows).toEqual([
        { question: "Do you deliver?", times: 2, status: "open" },
        { question: "Do you price match", times: 1, status: "open" },
      ]);
    });
  });

  it("the server role cannot write the table directly, only through the function", async () => {
    await expect(asServer(db, () =>
      q(`insert into knowledge_gaps (organization_id, question, norm) values ('${ORG_A}', 'direct', 'direct')`))).rejects.toThrow(/permission denied/);
  });

  it("ignores empty text and unknown organizations", async () => {
    await asServer(db, async () => {
      await record(ORG_A, " ");
      await record(ORG_A, "x");
      await record("cccccccc-0000-0000-0000-000000000003", "Do you deliver?");
      expect(await q("select id from knowledge_gaps")).toEqual([]);
    });
  });

  it("cuts very long text down instead of failing", async () => {
    await asServer(db, async () => {
      await record(ORG_A, "why ".repeat(200));
      const [row] = await q<{ n: number }>("select char_length(question) as n from knowledge_gaps");
      expect(row?.n).toBeLessThanOrEqual(200);
    });
  });

  it("a dismissed question stays dismissed, an answered one opens again", async () => {
    await asServer(db, async () => {
      await record(ORG_A, "Do you deliver?");
      await record(ORG_A, "Do you gift wrap?");
      await asAdmin(`update knowledge_gaps set status = 'dismissed' where question = 'Do you deliver?';
                     update knowledge_gaps set status = 'answered' where question = 'Do you gift wrap?';`);
      await record(ORG_A, "Do you deliver?");
      await record(ORG_A, "Do you gift wrap?");
      const rows = await q<{ question: string; status: string; times: number }>("select question, status, times from knowledge_gaps order by question");
      expect(rows).toEqual([
        { question: "Do you deliver?", status: "dismissed", times: 2 },
        { question: "Do you gift wrap?", status: "open", times: 2 },
      ]);
    });
  });

  it("stops adding new questions at 200 open ones, and still counts repeats", async () => {
    await asServer(db, async () => {
      await asAdmin(`insert into knowledge_gaps (organization_id, question, norm)
                     select '${ORG_A}', 'question ' || n, 'question ' || n from generate_series(1, 200) n`);
      await record(ORG_A, "question 201");
      await record(ORG_A, "question 7");
      const [count] = await q<{ n: number }>("select count(*)::int as n from knowledge_gaps");
      expect(count?.n).toBe(200);
      const [seven] = await q<{ times: number }>("select times from knowledge_gaps where norm = 'question 7'");
      expect(seven?.times).toBe(2);
    });
  });

  describe("from the browser", () => {
    beforeAll(async () => {
      await db.exec(`insert into knowledge_gaps (organization_id, question, norm) values
        ('${ORG_A}', 'Do you deliver?', 'do you deliver?'), ('${ORG_B}', 'B question', 'b question')`);
    });

    it("nobody can call the recording function", async () => {
      await expect(asRole(db, USER_A_OWNER, () => record(ORG_A, "forged"))).rejects.toThrow(/permission denied/);
      await expect(asRole(db, null, () => record(ORG_A, "forged"))).rejects.toThrow(/permission denied/);
    });

    it("nobody can insert, delete or reword a question", async () => {
      await expect(asRole(db, USER_A_OWNER, () =>
        q(`insert into knowledge_gaps (organization_id, question, norm) values ('${ORG_A}', 'forged', 'forged')`))).rejects.toThrow(/permission denied/);
      await expect(asRole(db, USER_A_OWNER, () => q("delete from knowledge_gaps"))).rejects.toThrow(/permission denied/);
      await expect(asRole(db, USER_A_OWNER, () => q("update knowledge_gaps set question = 'edited'"))).rejects.toThrow(/permission denied/);
    });

    it("an owner sees and closes only their own organization's questions", async () => {
      await asRole(db, USER_A_OWNER, async () => {
        expect(await q<{ question: string }>("select question from knowledge_gaps")).toEqual([{ question: "Do you deliver?" }]);
        const changed = await db.query("update knowledge_gaps set status = 'dismissed'");
        expect(changed.affectedRows).toBe(1);
      });
      const [other] = await q<{ status: string }>(`select status from knowledge_gaps where organization_id = '${ORG_B}'`);
      expect(other?.status).toBe("open");
    });

    it("a plain member can read them and cannot close them", async () => {
      await asRole(db, USER_A_MEMBER, async () => {
        expect(await q("select id from knowledge_gaps")).toHaveLength(1);
        const changed = await db.query("update knowledge_gaps set status = 'dismissed'");
        expect(changed.affectedRows).toBe(0);
      });
    });
  });
});

describe("voice and description", () => {
  it("every organization starts on the default voice with an empty description", async () => {
    const rows = await q<{ voice: string; about: string }>("select voice, about from receptionist_configs");
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(row).toEqual({ voice: "jacqueline", about: "" });
  });

  it("an owner can change their own voice and description, and nobody else's", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      const own = await db.query(`update receptionist_configs set voice = 'blake', about = 'Family run since 1998.' where organization_id = '${ORG_A}'`);
      expect(own.affectedRows).toBe(1);
      const other = await db.query(`update receptionist_configs set voice = 'blake' where organization_id = '${ORG_B}'`);
      expect(other.affectedRows).toBe(0);
    });
  });

  it.each(["cartesia/sonic-3:anything", "", "A", "x".repeat(31), "drop table"])("refuses %j as a voice", async (voice) => {
    await expect(asRole(db, USER_A_OWNER, () =>
      q("update receptionist_configs set voice = $1 where organization_id = $2", [voice, ORG_A]))).rejects.toThrow();
  });

  it("refuses a description longer than 1200 characters", async () => {
    await expect(asRole(db, USER_A_OWNER, () =>
      q("update receptionist_configs set about = $1 where organization_id = $2", ["x".repeat(1201), ORG_A]))).rejects.toThrow();
  });
});

describe("reading a website is rate limited", () => {
  it("allows 12 an hour for one user, then refuses", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      for (let n = 1; n <= 12; n++) {
        const [row] = await q<{ ok: boolean }>("select rate_limit_hit('site_read') as ok");
        expect(row?.ok).toBe(true);
      }
      const [over] = await q<{ ok: boolean }>("select rate_limit_hit('site_read') as ok");
      expect(over?.ok).toBe(false);
    });
  });
});

describe("the new tables follow the house rules", () => {
  it("every table in public still has row level security on", async () => {
    const rows = await q(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(rows).toEqual([]);
  });

  it("nobody holds truncate, references or trigger on them", async () => {
    const rows = await q(
      `select table_name, grantee, privilege_type from information_schema.role_table_grants
       where table_schema = 'public' and table_name in ('knowledge_sources', 'knowledge_gaps')
         and grantee in ('anon', 'authenticated', 'service_role')
         and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')`);
    expect(rows).toEqual([]);
  });

  it("the server can read the new tables and visitors cannot", async () => {
    await asServer(db, async () => {
      await q("select * from knowledge_sources");
      await q("select * from knowledge_gaps");
    });
    await expect(asRole(db, null, () => q("select * from knowledge_sources"))).rejects.toThrow(/permission denied/);
    await expect(asRole(db, null, () => q("select * from knowledge_gaps"))).rejects.toThrow(/permission denied/);
  });
});
