import Fastify from "fastify";

const fastify = Fastify({ logger: true });

fastify.get("/", async () => ({ name: "hajibai", status: "ok" }));
fastify.get("/health", async () => ({ ok: true }));

fastify.listen({ port: 3000 });
