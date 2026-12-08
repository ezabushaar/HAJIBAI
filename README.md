# Hajib AI

Multi-tenant platform for an AI agent that takes orders and books appointments by phone and WhatsApp, in Arabic and English. Working name; may change.

## Status

Week 1 of the build plan: Tenant API, login and tenant isolation. No voice vendor, no ERP and no real customers are connected yet.

## What exists

- Tenants, users and customers, each customer row tied to one tenant
- Login with email and password, returns a token that carries the tenant
- `GET /customers`, `GET /customers/:id`, `POST /customers`, always scoped to the logged-in tenant
- 12 automated tests, including tests that one tenant can never read or write another tenant's data

## Run it

```
npm install
npm test
JWT_SECRET=change-me npm run dev
```

## Known gaps (next steps)

- Data layer runs on PGlite (in-process Postgres). Production needs a managed Postgres adapter.
- No sign-up flow or admin screen yet. Tenants and users are created in code.
- Agent tools, voice, WhatsApp, ERP connector, billing and consent come in later weeks.

Project rules are in `docs/PROJECT_RULES.md`.
