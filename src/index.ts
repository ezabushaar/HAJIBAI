import Fastify from "fastify";
import { registerApp } from "./build-app.js";
import { createDb, type Db } from "./db/scoped.js";

const fastify = Fastify({ logger: true });
const secret = process.env.JWT_SECRET;

if (!secret) {
  // Stay up and say what is wrong instead of crashing at startup.
  fastify.get("/health", async () => ({ ok: false, problem: "JWT_SECRET is not set" }));
} else {
  // No top-level await: the platform loads this file, and setup runs when the server starts.
  fastify.register(async (instance) => {
    let db: Db | null = null;
    try {
      db = await createDb(process.env.DATA_DIR);
    } catch (err) {
      instance.log.error({ err }, "Database failed to start");
    }
    await registerApp(instance, { db, jwtSecret: secret });
  });
}

fastify.listen({ port: Number(process.env.PORT ?? 3000), host: "0.0.0.0" });
