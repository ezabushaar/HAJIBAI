import Fastify, { type FastifyInstance } from "fastify";
import fastifyJwt from "@fastify/jwt";
import { findUserForLogin, scoped, verifyPassword, type Db } from "./db/scoped.js";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { userId: string; tenantId: string };
    user: { userId: string; tenantId: string };
  }
}

export async function registerApp(app: FastifyInstance, opts: { db: Db | null; jwtSecret: string }) {
  await app.register(fastifyJwt, { secret: opts.jwtSecret });

  app.get("/health", async () => ({ ok: true, db: opts.db !== null }));
  // This service is the week 1 API. People who land on its address want the website.
  app.get("/", async (_request, reply) =>
    reply.redirect(process.env.SITE_URL ?? "https://hajibai-dashboard.vercel.app"));

  app.post("/auth/login", async (req, reply) => {
    const db = opts.db;
    if (!db) return reply.code(503).send({ error: "database unavailable" });
    const body = (req.body ?? {}) as { email?: unknown; password?: unknown };
    if (typeof body.email !== "string" || typeof body.password !== "string") {
      return reply.code(400).send({ error: "email and password are required" });
    }
    const user = await findUserForLogin(db, body.email);
    if (!user || !verifyPassword(body.password, user.password_hash)) {
      return reply.code(401).send({ error: "invalid credentials" });
    }
    const token = app.jwt.sign({ userId: user.id, tenantId: user.tenant_id }, { expiresIn: "8h" });
    return { token };
  });

  // Everything below requires a valid token. The tenant id comes only from that token.
  app.register(async (secured) => {
    secured.addHook("onRequest", async (req, reply) => {
      if (!opts.db) return reply.code(503).send({ error: "database unavailable" });
      try {
        await req.jwtVerify();
      } catch {
        return reply.code(401).send({ error: "unauthorized" });
      }
    });

    secured.get("/customers", async (req) => scoped(opts.db!, req.user.tenantId).customers.list());

    secured.get("/customers/:id", async (req, reply) => {
      const { id } = req.params as { id: string };
      const row = await scoped(opts.db!, req.user.tenantId).customers.get(id);
      if (!row) return reply.code(404).send({ error: "not found" });
      return row;
    });

    secured.post("/customers", async (req, reply) => {
      const body = (req.body ?? {}) as { name?: unknown; phone?: unknown };
      if (typeof body.name !== "string" || body.name.trim() === "") {
        return reply.code(400).send({ error: "name is required" });
      }
      const phone = typeof body.phone === "string" ? body.phone : null;
      const row = await scoped(opts.db!, req.user.tenantId).customers.create({ name: body.name.trim(), phone });
      return reply.code(201).send(row);
    });
  });

  return app;
}

export async function buildApp(opts: { db: Db | null; jwtSecret: string }) {
  return registerApp(Fastify({ logger: false }), opts);
}
