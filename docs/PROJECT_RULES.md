# Hajib AI: project rules

Hajib AI is a multi-tenant SaaS: an AI agent that takes orders and books appointments by phone and WhatsApp, in Arabic and English. Working name, may change.

## Rules

1. Every database query is scoped to one tenant. No query may return another tenant's rows. All data access goes through `src/db/scoped.ts`.
2. Marsa and Brothers Wholesale are separate tenants with separate data, prices, invoices and branding. Nothing is shared between tenants.
3. No secrets, keys or customer data in the repo or in logs. Config comes from environment variables.
4. Write the test first. A feature is not done until its tests pass (`npm test`).
5. Never place a call or send a message to a real customer. Outbound sending stays behind `ALLOW_REAL_OUTBOUND=false` until the owner approves.
6. Never buy, subscribe or change billing. Ask the owner.
7. After each task, summarize what changed and what is still unverified.
8. No em dashes in docs or user-facing text.

## Stack (proposal)

TypeScript, Node 22, Fastify, Postgres (PGlite in tests), Vitest. The voice vendor is swappable and lives outside the core (Retell or ElevenLabs in Phase 1).

## Commands

- `npm test` runs all tests
- `npm run dev` starts the API on port 3000
