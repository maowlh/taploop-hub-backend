# Hub API Guide

## Namespace

All Hub endpoints are served under `/v1/hub/*`.

## Public endpoints

- `GET /v1/hub/overview`
- `GET /v1/hub/network-summary`
- `GET /v1/hub/activity-feed`
- `GET /v1/hub/intelligence/*`
- `GET /v1/hub/placements/listings`
- `GET /v1/hub/placements/listings/:listingId`
- `GET /v1/hub/cpa/offers`
- `GET /v1/hub/cpa/offers/:offerId`
- `GET /v1/hub/tracking/redirect/:linkId`
- `POST /v1/hub/tracking/reward/:linkId`
- `POST /v1/hub/conversions/postback/:offerId`

## Protected groups

- `/v1/hub/channels/*`
- `/v1/hub/placements/*`
- `/v1/hub/deals/*`
- `/v1/hub/cpa/*`
- `/v1/hub/conversions/*`
- `/v1/hub/wallets/*`
- `/v1/hub/settlements/*`
- `/v1/hub/payouts/*`
- `/v1/hub/admin/*`

## Current note

This implementation is a seeded MVP of the Hub contract. The route surface is present and backed by D1, but some advanced behaviors are still modeled as state transitions instead of provider-grade automation.
