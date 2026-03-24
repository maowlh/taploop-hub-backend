# Hub Backend Project Guide

## Purpose

This repo owns the backend logic for Taploop Hub.

## Modules

- `src/index.ts`
  - worker entrypoint and route dispatch
- `src/db.ts`
  - schema creation, seed data, and Hub domain persistence helpers
- `src/utils.ts`
  - request context, CORS, helpers, auth gating
- `src/types.ts`
  - worker env and shared request-context types

## Domain coverage

- verified channels
- intelligence
- placements
- deals
- CPA
- conversions
- wallets / settlement
- moderation / disputes / audit

## Maintenance rule

If a new Hub domain or API group is added, update this guide and `docs/API.md` in the same PR.
