import { buildApp } from "./build-app.js";
import { createDb } from "./db/scoped.js";

const secret = process.env.JWT_SECRET;
if (!secret) {
  console.error("JWT_SECRET is required. Set it in the environment; never commit it.");
  process.exit(1);
}

const db = await createDb(process.env.DATA_DIR);
const app = await buildApp({ db, jwtSecret: secret });
const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: "0.0.0.0" });
console.log(`Hajib API listening on ${port}`);
