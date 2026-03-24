# Hub Data Ownership

## Shared physical storage

Hub uses shared D1 and can use shared KV / R2 / Queues later.

## Exclusive logical ownership

Hub owns writes for:
- `hub_channels`
- `hub_channel_audience_events`
- `hub_intel_channels`
- `hub_intel_posts`
- `hub_watchlists`
- `hub_placement_listings`
- `hub_placement_packages`
- `hub_placement_orders`
- `hub_deal_messages`
- `hub_cpa_offers`
- `hub_cpa_joins`
- `hub_cpa_links`
- `hub_cpa_promo_codes`
- `hub_conversions`
- `hub_wallet_accounts`
- `hub_wallet_entries`
- `hub_disputes`
- `hub_admin_audit`

Other services should not mutate these tables directly.
