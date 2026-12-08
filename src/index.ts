import Fastify from "fastify";
import { registerApp } from "./build-app.js";
import { createDb } from "./db/scoped.js";

const secret = process.env.JWT_SECRET;
if (!secret) {
  console.error("JWT_SECRET is required. Set it in the environment; never commit it.");
  process.exit(1);
}

const db = await createDb(process.env.DATA_DIR);
const app = await registerApp(Fastify({ logger: true }), { db, jwtSecret: secret });
await app.listen({ port: Number(process.env.PORT ?? 3000), host: "0.0.0.0" });
