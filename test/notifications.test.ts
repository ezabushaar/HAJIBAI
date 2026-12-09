import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { deliverPending, type Claimed, type OutboxStore } from "../apps/dashboard/lib/core/notify.js";
import { asRole, asServer, makeDb } from "./pg.js";

// Staff notifications in the database: who is told, the outbox a new message fills, and the two
// functions the sender uses to take work and report back.
const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const A_MEMBER = "a2222222-0000-0000-0000-000000000002";
const B_OWNER = "b1111111-0000-0000-0000-000000000001";

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const fails = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
  } catch {
    return true;
  }
  return false;
};
// A message saved the way the voice agent saves it: as the server role.
const leaveMessage = async (org: string, urgency = "normal", name = "Sara") => {
  const [row] = await q<{ id: string }>(
    "insert into messages (organization_id, caller_name, callback_phone, body, urgency) values ($1, $2, '+13175550123', 'Please call about the booking', $3) returning id",
    [org, name, urgency],
  );
  return row!.id;
};
const outbox = (messageId: string) =>
  q<{ channel: string; address: string; status: string; attempts: number }>(
    "select channel, address, status, attempts from notification_outbox where message_id = $1 order by channel, address",
    [messageId],
  );

// The sender's store, backed by the same two functions the website calls, run as the server role.
const pgStore: OutboxStore = {
  claim: (limit) =>
    asServerCommit(async () => q<Claimed>("select * from claim_notifications($1)", [limit])),
  finish: (id, outcome, detail) =>
    asServerCommit(async () => {
      const [r] = await q<{ s: string | null }>("select finish_notification($1, $2, $3) as s", [id, outcome, detail ?? null]);
      return r?.s ?? null;
    }),
};
async function asServerCommit<T>(fn: () => Promise<T>): Promise<T> {
  await db.exec("begin; set local role service_role");
  try {
    const out = await fn();
    await db.exec("commit");
    return out;
  } catch (e) {
    await db.exec("rollback");
    throw e;
  }
}

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'Org A', 'a'), ('${ORG_B}', 'Org B', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_A}', '${A_MEMBER}', 'member'), ('${ORG_B}', '${B_OWNER}', 'owner');
  `);
});

beforeEach(async () => {
  await db.exec("delete from notification_outbox; delete from messages; delete from notification_recipients;");
});

describe("notification recipients", () => {
  it("an owner adds recipients for their own organization only", async () => {
    await asRole(db, A_OWNER, async () => {
      await q("insert into notification_recipients (organization_id, channel, address) values ($1, 'email', 'desk@example.com')", [ORG_A]);
      await q("insert into notification_recipients (organization_id, channel, address, urgent_only) values ($1, 'sms', '+13175550100', true)", [ORG_A]);
      expect((await q("select address from notification_recipients")).length).toBe(2);
    });
    expect(
      await asRole(db, A_OWNER, () =>
        fails(() => q("insert into notification_recipients (organization_id, channel, address) values ($1, 'email', 'x@example.com')", [ORG_B]))),
    ).toBe(true);
  });

  it("a plain member reads but cannot add, change or remove recipients", async () => {
    await q("insert into notification_recipients (organization_id, channel, address) values ($1, 'email', 'desk@example.com')", [ORG_A]);
    expect((await asRole(db, A_MEMBER, () => q("select address from notification_recipients"))).length).toBe(1);
    expect(
      await asRole(db, A_MEMBER, () =>
        fails(() => q("insert into notification_recipients (organization_id, channel, address) values ($1, 'email', 'm@example.com')", [ORG_A]))),
    ).toBe(true);
    const upd = await asRole(db, A_MEMBER, () => db.query("update notification_recipients set enabled = false"));
    expect(upd.affectedRows).toBe(0);
    const del = await asRole(db, A_MEMBER, () => db.query("delete from notification_recipients"));
    expect(del.affectedRows).toBe(0);
  });

  it("other organizations see nothing and change nothing", async () => {
    await q("insert into notification_recipients (organization_id, channel, address) values ($1, 'email', 'desk@example.com')", [ORG_A]);
    expect(await asRole(db, B_OWNER, () => q("select * from notification_recipients"))).toEqual([]);
    const upd = await asRole(db, B_OWNER, () => db.query("update notification_recipients set enabled = false"));
    expect(upd.affectedRows).toBe(0);
    expect(await asRole(db, null, () => fails(() => q("select * from notification_recipients")))).toBe(true);
  });

  it("refuses bad addresses, the wrong channel, duplicates and more than 10", async () => {
    const add = (channel: string, address: string) =>
      q("insert into notification_recipients (organization_id, channel, address) values ($1, $2, $3)", [ORG_A, channel, address]);
    expect(await fails(() => add("sms", "317-555-0100"))).toBe(true);
    expect(await fails(() => add("email", "not an email"))).toBe(true);
    expect(await fails(() => add("email", "Desk@Example.com"))).toBe(true); // stored lower case only
    expect(await fails(() => add("fax", "+13175550100"))).toBe(true);
    await add("email", "desk@example.com");
    expect(await fails(() => add("email", "desk@example.com"))).toBe(true);
    for (let i = 1; i < 10; i++) await add("email", `s${i}@example.com`);
    expect(await fails(() => add("email", "eleven@example.com"))).toBe(true);
  });

  it("browsers may only switch a recipient on or off or to urgent only, not change the address", async () => {
    await q("insert into notification_recipients (organization_id, channel, address) values ($1, 'email', 'desk@example.com')", [ORG_A]);
    const ok = await asRole(db, A_OWNER, () => db.query("update notification_recipients set enabled = false, urgent_only = true"));
    expect(ok.affectedRows).toBe(1);
    expect(await asRole(db, A_OWNER, () => fails(() => q("update notification_recipients set address = 'evil@example.com'")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q(`update notification_recipients set organization_id = '${ORG_B}'`)))).toBe(true);
  });
});

describe("the outbox", () => {
  beforeEach(async () => {
    await db.exec(`
      insert into notification_recipients (organization_id, channel, address) values ('${ORG_A}', 'email', 'desk@example.com');
      insert into notification_recipients (organization_id, channel, address, urgent_only) values ('${ORG_A}', 'sms', '+13175550100', true);
      insert into notification_recipients (organization_id, channel, address, enabled) values ('${ORG_A}', 'email', 'off@example.com', false);
      insert into notification_recipients (organization_id, channel, address) values ('${ORG_B}', 'email', 'b@example.com');
    `);
  });

  it("saving a message queues one notification per enabled recipient of that organization", async () => {
    const id = await asServer(db, async () => {
      const m = await leaveMessage(ORG_A);
      return { m, rows: await outbox(m) };
    });
    expect(id.rows).toEqual([{ channel: "email", address: "desk@example.com", status: "pending", attempts: 0 }]);
  });

  it("an urgent message also reaches urgent-only recipients", async () => {
    const m = await leaveMessage(ORG_A, "urgent");
    expect((await outbox(m)).map((r) => r.address)).toEqual(["desk@example.com", "+13175550100"]);
  });

  it("never queues for another organization's recipients", async () => {
    const m = await leaveMessage(ORG_B);
    expect((await outbox(m)).map((r) => r.address)).toEqual(["b@example.com"]);
    const all = await q<{ organization_id: string }>("select organization_id from notification_outbox");
    expect(all.every((r) => r.organization_id === ORG_B)).toBe(true);
  });

  it("members read their own organization's outbox only, and browsers cannot write it", async () => {
    await leaveMessage(ORG_A);
    await leaveMessage(ORG_B);
    const mine = await asRole(db, A_MEMBER, () => q<{ organization_id: string }>("select organization_id from notification_outbox"));
    expect(mine.map((r) => r.organization_id)).toEqual([ORG_A]);
    expect(await asRole(db, A_OWNER, () => fails(() => q("update notification_outbox set status = 'sent'")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("delete from notification_outbox")))).toBe(true);
    expect(await asServer(db, () => fails(() => q("update notification_outbox set status = 'sent'")))).toBe(true);
  });

  it("the same message and address is never queued twice", async () => {
    const m = await leaveMessage(ORG_A);
    expect(
      await fails(() =>
        q("insert into notification_outbox (organization_id, message_id, channel, address) values ($1, $2, 'email', 'desk@example.com')", [ORG_A, m])),
    ).toBe(true);
  });

  it("only the server role may take or finish work", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => q("select * from claim_notifications(10)")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("select finish_notification(gen_random_uuid(), 'sent', null)")))).toBe(true);
    expect(await asRole(db, null, () => fails(() => q("select * from claim_notifications(10)")))).toBe(true);
  });
});

describe("taking and finishing work", () => {
  let messageId: string;
  beforeEach(async () => {
    await db.exec(`insert into notification_recipients (organization_id, channel, address) values ('${ORG_A}', 'email', 'desk@example.com')`);
    messageId = await leaveMessage(ORG_A, "urgent", "Omar");
  });

  it("a claimed row carries what the notification needs and is not handed out twice", async () => {
    const first = await pgStore.claim(10);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      organization_id: ORG_A,
      message_id: messageId,
      channel: "email",
      address: "desk@example.com",
      attempts: 1,
      caller_name: "Omar",
      callback_phone: "+13175550123",
      body: "Please call about the booking",
      urgency: "urgent",
      org_name: "Org A",
    });
    expect(await pgStore.claim(10)).toEqual([]);
  });

  it("finishing twice changes nothing the second time", async () => {
    const [row] = await pgStore.claim(10);
    expect(await pgStore.finish(row!.id, "sent", "SM123")).toBe("sent");
    expect(await pgStore.finish(row!.id, "retry", "late error")).toBeNull();
    const [r] = await q<{ status: string; provider_ref: string; sent_at: string | null }>("select status, provider_ref, sent_at from notification_outbox");
    expect(r).toMatchObject({ status: "sent", provider_ref: "SM123" });
    expect(r!.sent_at).not.toBeNull();
  });

  it("a failed send is retried later, and gives up after 5 attempts", async () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      const claimed = await pgStore.claim(10);
      expect(claimed.map((c) => c.attempts)).toEqual([attempt]);
      const status = await pgStore.finish(claimed[0]!.id, "retry", "mail server busy");
      expect(status).toBe(attempt < 5 ? "pending" : "failed");
      // Not handed out again until its wait is over.
      expect(await pgStore.claim(10)).toEqual([]);
      await q("update notification_outbox set next_attempt_at = now() - interval '1 second'");
    }
    expect(await pgStore.claim(10)).toEqual([]);
    const [r] = await q<{ status: string; attempts: number; last_error: string }>("select status, attempts, last_error from notification_outbox");
    expect(r).toEqual({ status: "failed", attempts: 5, last_error: "mail server busy" });
  });

  it("a send interrupted midway is marked failed, not sent again", async () => {
    await pgStore.claim(10);
    await q("update notification_outbox set claimed_at = now() - interval '20 minutes'");
    expect(await pgStore.claim(10)).toEqual([]);
    const [r] = await q<{ status: string }>("select status from notification_outbox");
    expect(r!.status).toBe("failed");
  });

  it("refuses an unknown outcome", async () => {
    const [row] = await pgStore.claim(10);
    expect(await fails(() => pgStore.finish(row!.id, "delivered" as never, null))).toBe(true);
  });
});

describe("the sender against the database", () => {
  beforeEach(async () => {
    await db.exec(`
      insert into notification_recipients (organization_id, channel, address) values ('${ORG_A}', 'email', 'desk@example.com');
      insert into notification_recipients (organization_id, channel, address) values ('${ORG_A}', 'sms', '+13175550100');
    `);
    await leaveMessage(ORG_A);
  });

  it("with real sending off, records would_send and sends nothing", async () => {
    const sent: string[] = [];
    const result = await deliverPending({
      store: pgStore,
      allowRealOutbound: false,
      siteUrl: "https://hajib.example",
      senders: {
        email: async (to) => (sent.push(to), "id"),
        sms: async (to) => (sent.push(to), "SM1"),
      },
    });
    expect(sent).toEqual([]);
    expect(result).toEqual({ sent: 0, wouldSend: 2, retrying: 0, failed: 0 });
    const rows = await q<{ status: string }>("select status from notification_outbox");
    expect(rows.map((r) => r.status)).toEqual(["would_send", "would_send"]);
    // Nothing left to do on the next run: no second "send".
    expect(await deliverPending({ store: pgStore, allowRealOutbound: false, siteUrl: "https://hajib.example", senders: {} })).toEqual({
      sent: 0,
      wouldSend: 0,
      retrying: 0,
      failed: 0,
    });
  });

  it("with real sending on, each address gets exactly one message across repeated runs", async () => {
    const sent: string[] = [];
    let emailFails = true;
    const senders = {
      email: async (to: string) => {
        if (emailFails) {
          emailFails = false;
          throw new Error("connection reset");
        }
        sent.push(to);
        return "<id@mail>";
      },
      sms: async (to: string) => (sent.push(to), "SM1"),
    };
    const run = () => deliverPending({ store: pgStore, allowRealOutbound: true, siteUrl: "https://hajib.example", senders });
    expect(await run()).toEqual({ sent: 1, wouldSend: 0, retrying: 1, failed: 0 });
    expect(await run()).toEqual({ sent: 0, wouldSend: 0, retrying: 0, failed: 0 }); // email waits
    await q("update notification_outbox set next_attempt_at = now() - interval '1 second' where status = 'pending'");
    expect(await run()).toEqual({ sent: 1, wouldSend: 0, retrying: 0, failed: 0 });
    expect(await run()).toEqual({ sent: 0, wouldSend: 0, retrying: 0, failed: 0 });
    expect(sent.sort()).toEqual(["+13175550100", "desk@example.com"]);
  });
});
