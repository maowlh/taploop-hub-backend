# Taploop Hub Backend

Dedicated backend for Taploop Hub.

## Service scope

This worker is the source of truth for:
- Hub intelligence
- sponsored placements
- CPA marketplace
- deals
- wallets and settlements for Hub flows
- moderation, disputes, and audit for Hub-owned entities

## Worker

- worker name: `taploop-hub-worker`
- primary API namespace: `/v1/hub/*`

## Data ownership

Hub uses shared platform storage, but logical ownership is exclusive.

Hub-owned prefixes:
- `hub_`
- `hub_intel_`
- `hub_direct_`
- `hub_cpa_`
- `hub_wallet_`
- `hub_audit_`

The main runtime or other workers may read selected projections, but Hub is the write authority.

## Local development

```sh
npm install
npm run typecheck
npx wrangler dev
```

## Mock data and smoke tests

The worker seeds D1 automatically on first request through `ensureHubSeedData()` in `src/db.ts`.

Seed coverage includes:
- intelligence channels and indexed posts
- verified and pending channels
- live and pending placement listings
- placement orders and deal messages
- CPA offers, joins, tracking links, promo codes, and conversions
- wallets, settlements, disputes, moderation queues, and audit events

Run the Hub smoke suite against a real local worker:

```sh
npm run test:smoke
```

That script:
- starts `wrangler dev --local`
- boots the schema and seed data in local D1
- exercises public Hub APIs
- exercises protected Hub APIs with internal service headers
- creates and mutates placements, deals, CPA offers, joins, conversions, wallets, and admin flows

## Current implementation shape

This initial implementation includes:
- seeded intelligence channels and offers
- verified channel registry
- direct placement listings and orders
- deal threads and messages
- CPA offers, joins, links, promo codes, conversions
- wallet, settlement, disputes, moderation, audit APIs

## Related repos

- frontend UI: `maowlh/taploop-growth-engine`
- main app runtime: `maowlh/taploop-cloudflare-backend`

## Key docs

- `docs/PROJECT_GUIDE.md`
- `docs/API.md`
- `docs/DATA_OWNERSHIP.md`
- `docs/DEPLOYMENT.md`
- `docs/MIGRATION_FROM_LEGACY_HUB.md`
