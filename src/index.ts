import Fastify from "fastify";
import { registerApp } from "./build-app.js";
import { createDb, type Db } from "./db/scoped.js";

const secret = process.env.JWT_SECRET;
if (!secret) {
  console.error("JWT_SECRET is required. Set it in the environment; never commit it.");
  process.exit(1);
}

let db: Db | null = null;
try {
  db = await createDb(process.env.DATA_DIR);
} catch (err) {
  // Keep the server up so /health can report the problem instead of crashing at startup.
  console.error("Database failed to start:", err instanceof Error ? err.message : err);
}

const app = await registerApp(Fastify({ logger: true }), { db, jwtSecret: secret });
await app.listen({ port: Number(process.env.PORT ?? 3000), host: "0.0.0.0" });
