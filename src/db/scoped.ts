import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";

export type Db = PGlite;

export interface Customer {
  id: string;
  tenant_id: string;
  name: string;
  phone: string | null;
  created_at: string;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  name TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS customers_tenant_idx ON customers (tenant_id);
`;

export async function createDb(dataDir?: string): Promise<Db> {
  // Loaded on first use so a failure to load the database engine cannot stop the server booting.
  const { PGlite } = await import("@electric-sql/pglite");
  const db = dataDir ? new PGlite(dataDir) : new PGlite();
  await db.exec(SCHEMA);
  return db;
}

// Password hashing: scrypt with a random salt, stored as "salt:hash" in hex.
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function createTenant(db: Db, name: string): Promise<string> {
  const id = randomUUID();
  await db.query("INSERT INTO tenants (id, name) VALUES ($1, $2)", [id, name]);
  return id;
}

export async function createUser(db: Db, tenantId: string, email: string, password: string): Promise<string> {
  const id = randomUUID();
  await db.query("INSERT INTO users (id, tenant_id, email, password_hash) VALUES ($1, $2, $3, $4)", [
    id,
    tenantId,
    email.toLowerCase(),
    hashPassword(password),
  ]);
  return id;
}

// Login lookup is the one query that runs before a tenant is known.
export async function findUserForLogin(db: Db, email: string) {
  const res = await db.query<{ id: string; tenant_id: string; password_hash: string }>(
    "SELECT id, tenant_id, password_hash FROM users WHERE email = $1",
    [email.toLowerCase()],
  );
  return res.rows[0];
}

// Every other query goes through scoped(). The tenant id comes from the verified login token,
// never from request input, and every statement filters on it.
export function scoped(db: Db, tenantId: string) {
  if (!tenantId) throw new Error("tenantId is required");

  return {
    customers: {
      async list(): Promise<Customer[]> {
        const res = await db.query<Customer>(
          "SELECT id, tenant_id, name, phone, created_at FROM customers WHERE tenant_id = $1 ORDER BY created_at, id",
          [tenantId],
        );
        return res.rows;
      },
      async get(id: string): Promise<Customer | undefined> {
        const res = await db.query<Customer>(
          "SELECT id, tenant_id, name, phone, created_at FROM customers WHERE tenant_id = $1 AND id = $2",
          [tenantId, id],
        );
        return res.rows[0];
      },
      async create(input: { name: string; phone?: string | null }): Promise<Customer> {
        const id = randomUUID();
        const res = await db.query<Customer>(
          "INSERT INTO customers (id, tenant_id, name, phone) VALUES ($1, $2, $3, $4) RETURNING id, tenant_id, name, phone, created_at",
          [id, tenantId, input.name, input.phone ?? null],
        );
        return res.rows[0]!;
      },
    },
  };
}
