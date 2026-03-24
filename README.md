# Taploop Hub Backend

Dedicated backend for Taploop Hub.

## Current state

As of `2026-03-24`, this repo is the active backend for Taploop Hub and is live as a separate Cloudflare Worker.

Latest shipped Hub capabilities:
- Hub overview and network summary data
- channel intelligence seed data and searchable dossier endpoints
- sponsored placement listings, orders, and deal threads
- CPA offers, joins, tracking links, promo codes, and conversion records
- wallet, settlement, dispute, moderation, and audit endpoints

Current production role:
- source of truth for `/taploop-hub`
- source of truth for `/deals`
- source of truth for Hub intelligence, placements, CPA, and Hub-owned trust flows
- consumed by the shared frontend through the main runtime proxy for authenticated app requests

Live production expectation:
- public worker endpoint `/v1/hub/overview` returns Hub JSON
- authenticated app traffic reaches this service through `taploop-app-runtime` and `/api/hub/*`

Operational note:
- this repo is the write authority for Hub-owned data prefixes
- the main runtime should proxy to this worker, not reimplement Hub business logic locally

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

Current integration dependency:
- the main app runtime must expose `HUB_SERVICE` as a service binding to this worker
- frontend Hub pages depend on that proxy path for authenticated requests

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

Minimum validation before merging Hub backend work:

```sh
npm run typecheck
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

## Production checks

Useful live checks:

```sh
curl https://taploop-hub-worker.sharifgptxacc.workers.dev/v1/hub/overview
curl https://taploop-app-runtime.sharifgptxacc.workers.dev/api/hub/overview
```

Expected result:
- both endpoints return Hub JSON
- the runtime endpoint should proxy the same Hub data, not serve the SPA HTML shell

## Key docs

- `docs/PROJECT_GUIDE.md`
- `docs/API.md`
- `docs/DATA_OWNERSHIP.md`
- `docs/DEPLOYMENT.md`
- `docs/MIGRATION_FROM_LEGACY_HUB.md`
