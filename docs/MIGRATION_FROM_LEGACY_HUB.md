# Migration From Legacy Hub

## Legacy sources

Hub-related behavior previously lived across:
- legacy marketplace edge functions
- CPA marketplace edge functions
- direct deals pages
- Telemetrio prototype backend

## New target

All new Hub writes should move into this repo and this worker.

## Compatibility

The main runtime can keep proxy or compatibility endpoints during migration, but Hub should remain the business owner for new routes and new data writes.
