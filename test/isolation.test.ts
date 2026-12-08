import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/build-app.js";
import { createDb, createTenant, createUser, scoped, type Db } from "../src/db/scoped.js";

let db: Db;
let app: Awaited<ReturnType<typeof buildApp>>;
let tenantA: string;
let tenantB: string;

async function login(email: string, password: string) {
  const res = await app.inject({ method: "POST", url: "/auth/login", payload: { email, password } });
  return res;
}

async function tokenFor(email: string, password: string) {
  const res = await login(email, password);
  expect(res.statusCode).toBe(200);
  return res.json().token as string;
}

beforeEach(async () => {
  db = await createDb();
  tenantA = await createTenant(db, "Tenant A");
  tenantB = await createTenant(db, "Tenant B");
  await createUser(db, tenantA, "a@example.com", "pass-a-123");
  await createUser(db, tenantB, "b@example.com", "pass-b-123");
  app = await buildApp({ db, jwtSecret: "test-secret" });
});

describe("login", () => {
  it("accepts a correct password and returns a token", async () => {
    const res = await login("a@example.com", "pass-a-123");
    expect(res.statusCode).toBe(200);
    expect(res.json().token).toBeTypeOf("string");
  });

  it("rejects a wrong password", async () => {
    const res = await login("a@example.com", "wrong");
    expect(res.statusCode).toBe(401);
  });

  it("rejects an unknown email", async () => {
    const res = await login("nobody@example.com", "x");
    expect(res.statusCode).toBe(401);
  });
});

describe("authentication", () => {
  it("blocks customer routes without a token", async () => {
    const res = await app.inject({ method: "GET", url: "/customers" });
    expect(res.statusCode).toBe(401);
  });

  it("blocks customer routes with a bad token", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/customers",
      headers: { authorization: "Bearer not-a-token" },
    });
    expect(res.statusCode).toBe(401);
  });
});

describe("tenant isolation over the API", () => {
  it("each tenant sees only its own customers", async () => {
    const ta = await tokenFor("a@example.com", "pass-a-123");
    const tb = await tokenFor("b@example.com", "pass-b-123");

    await app.inject({ method: "POST", url: "/customers", headers: { authorization: `Bearer ${ta}` }, payload: { name: "Alpha Store" } });
    await app.inject({ method: "POST", url: "/customers", headers: { authorization: `Bearer ${tb}` }, payload: { name: "Beta Store" } });

    const listA = await app.inject({ method: "GET", url: "/customers", headers: { authorization: `Bearer ${ta}` } });
    const listB = await app.inject({ method: "GET", url: "/customers", headers: { authorization: `Bearer ${tb}` } });

    expect(listA.json().map((c: { name: string }) => c.name)).toEqual(["Alpha Store"]);
    expect(listB.json().map((c: { name: string }) => c.name)).toEqual(["Beta Store"]);
  });

  it("cannot read another tenant's customer by id", async () => {
    const ta = await tokenFor("a@example.com", "pass-a-123");
    const tb = await tokenFor("b@example.com", "pass-b-123");

    const created = await app.inject({ method: "POST", url: "/customers", headers: { authorization: `Bearer ${ta}` }, payload: { name: "Alpha Store" } });
    const id = created.json().id as string;

    const stolen = await app.inject({ method: "GET", url: `/customers/${id}`, headers: { authorization: `Bearer ${tb}` } });
    expect(stolen.statusCode).toBe(404);

    const own = await app.inject({ method: "GET", url: `/customers/${id}`, headers: { authorization: `Bearer ${ta}` } });
    expect(own.statusCode).toBe(200);
  });

  it("ignores a tenant_id sent in the request body", async () => {
    const ta = await tokenFor("a@example.com", "pass-a-123");

    const res = await app.inject({
      method: "POST",
      url: "/customers",
      headers: { authorization: `Bearer ${ta}` },
      payload: { name: "Sneaky", tenant_id: tenantB, tenantId: tenantB },
    });
    expect(res.statusCode).toBe(201);

    const inB = await scoped(db, tenantB).customers.list();
    const inA = await scoped(db, tenantA).customers.list();
    expect(inB).toHaveLength(0);
    expect(inA.map((c) => c.name)).toEqual(["Sneaky"]);
  });

  it("rejects an empty customer name", async () => {
    const ta = await tokenFor("a@example.com", "pass-a-123");
    const res = await app.inject({ method: "POST", url: "/customers", headers: { authorization: `Bearer ${ta}` }, payload: { name: "  " } });
    expect(res.statusCode).toBe(400);
  });
});

describe("tenant isolation in the data layer", () => {
  it("scoped repositories never return another tenant's rows", async () => {
    await scoped(db, tenantA).customers.create({ name: "A1" });
    await scoped(db, tenantA).customers.create({ name: "A2" });
    await scoped(db, tenantB).customers.create({ name: "B1" });

    const a = await scoped(db, tenantA).customers.list();
    const b = await scoped(db, tenantB).customers.list();
    expect(a.map((c) => c.name).sort()).toEqual(["A1", "A2"]);
    expect(b.map((c) => c.name)).toEqual(["B1"]);
  });

  it("get returns undefined for a row in another tenant", async () => {
    const row = await scoped(db, tenantA).customers.create({ name: "A1" });
    expect(await scoped(db, tenantB).customers.get(row.id)).toBeUndefined();
  });

  it("refuses to scope to an empty tenant id", () => {
    expect(() => scoped(db, "")).toThrow();
  });
});
