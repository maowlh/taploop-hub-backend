import type { HubUserContext, JsonRecord } from "./types";
import { fromJson, makeId, nowIso, toJson } from "./utils";

interface FilterMap {
  search?: string | null;
  category?: string | null;
  country?: string | null;
  language?: string | null;
  limit?: number | null;
}

export async function ensureHubSchema(db: D1Database): Promise<void> {
  const schemaSql = `
    CREATE TABLE IF NOT EXISTS hub_channels (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL,
      username TEXT,
      title TEXT NOT NULL,
      chat_id TEXT,
      category TEXT,
      country TEXT,
      language TEXT,
      verification_status TEXT NOT NULL DEFAULT 'pending_user_link',
      linked_telegram_admin_id TEXT,
      verification_code TEXT,
      verification_expires_at TEXT,
      verification_method TEXT,
      bot_username TEXT,
      bot_membership_status TEXT NOT NULL DEFAULT 'needs_admin',
      can_post_messages INTEGER NOT NULL DEFAULT 0,
      can_edit_messages INTEGER NOT NULL DEFAULT 0,
      can_delete_messages INTEGER NOT NULL DEFAULT 0,
      audience_tracking_enabled INTEGER NOT NULL DEFAULT 1,
      placements_enabled INTEGER NOT NULL DEFAULT 0,
      cpa_enabled INTEGER NOT NULL DEFAULT 0,
      automation_enabled INTEGER NOT NULL DEFAULT 0,
      quality_score REAL NOT NULL DEFAULT 0,
      risk_flags_json TEXT NOT NULL DEFAULT '[]',
      audience_contacts INTEGER NOT NULL DEFAULT 0,
      joins_7d INTEGER NOT NULL DEFAULT 0,
      leaves_7d INTEGER NOT NULL DEFAULT 0,
      cta_clicks_7d INTEGER NOT NULL DEFAULT 0,
      last_published_post_at TEXT,
      last_checked_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_channel_audience_events (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      actor_label TEXT,
      actor_tg_id TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_intel_channels (
      channel_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      username TEXT,
      description TEXT,
      category TEXT,
      country TEXT,
      language TEXT,
      audience_size INTEGER NOT NULL DEFAULT 0,
      avg_views_30d INTEGER NOT NULL DEFAULT 0,
      growth_30d REAL NOT NULL DEFAULT 0,
      ad_load_score REAL NOT NULL DEFAULT 0,
      quality_score REAL NOT NULL DEFAULT 0,
      price_guidance REAL NOT NULL DEFAULT 0,
      advertiser_mentions INTEGER NOT NULL DEFAULT 0,
      tags_json TEXT NOT NULL DEFAULT '[]',
      comparable_ids_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_intel_posts (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      post_kind TEXT NOT NULL,
      advertiser_name TEXT,
      domain TEXT,
      body TEXT,
      published_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_watchlists (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      query TEXT NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'keyword',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_placement_listings (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      owner_user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      featured INTEGER NOT NULL DEFAULT 0,
      price_from REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'USD',
      formats_json TEXT NOT NULL DEFAULT '[]',
      brand_safety_json TEXT NOT NULL DEFAULT '[]',
      audience_summary TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_placement_packages (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      placement_type TEXT NOT NULL,
      price REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      turnaround_hours INTEGER NOT NULL DEFAULT 24,
      slot_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_placement_orders (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL,
      buyer_user_id TEXT NOT NULL,
      seller_user_id TEXT NOT NULL,
      package_id TEXT,
      creative_brief TEXT,
      status TEXT NOT NULL,
      counter_amount REAL,
      agreed_amount REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'USD',
      publication_url TEXT,
      proof_json TEXT NOT NULL DEFAULT '{}',
      review_json TEXT NOT NULL DEFAULT '{}',
      dispute_status TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_deal_messages (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL,
      sender_user_id TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_cpa_offers (
      id TEXT PRIMARY KEY,
      advertiser_user_id TEXT NOT NULL,
      advertiser_name TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      event_type TEXT NOT NULL,
      payout_amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'draft',
      caps_json TEXT NOT NULL DEFAULT '{}',
      eligibility_json TEXT NOT NULL DEFAULT '{}',
      validation_mode TEXT NOT NULL DEFAULT 'postback',
      tracking_mode TEXT NOT NULL DEFAULT 'link',
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_cpa_joins (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL,
      publisher_user_id TEXT NOT NULL,
      channel_id TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS hub_cpa_links (
      id TEXT PRIMARY KEY,
      join_id TEXT NOT NULL,
      offer_id TEXT NOT NULL,
      publisher_user_id TEXT NOT NULL,
      tracking_slug TEXT NOT NULL,
      destination_url TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_cpa_promo_codes (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL,
      join_id TEXT,
      code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_conversions (
      id TEXT PRIMARY KEY,
      offer_id TEXT NOT NULL,
      join_id TEXT,
      tracking_link_id TEXT,
      event_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'held',
      payout_amount REAL NOT NULL DEFAULT 0,
      external_ref TEXT,
      evidence_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_wallet_accounts (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL,
      owner_type TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_wallet_entries (
      id TEXT PRIMARY KEY,
      wallet_id TEXT NOT NULL,
      entry_type TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      memo TEXT,
      reference_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_disputes (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      opened_by_user_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      resolution_note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hub_admin_audit (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_hub_channels_owner ON hub_channels(owner_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_hub_intel_channels_category ON hub_intel_channels(category, audience_size DESC);
    CREATE INDEX IF NOT EXISTS idx_hub_placement_orders_buyer ON hub_placement_orders(buyer_user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_hub_placement_orders_seller ON hub_placement_orders(seller_user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_hub_cpa_offers_status ON hub_cpa_offers(status, featured DESC, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_hub_conversions_offer ON hub_conversions(offer_id, created_at DESC);
  `;

  for (const statement of schemaSql.split(/;\s*\n/g).map((entry) => entry.trim()).filter(Boolean)) {
    await db.prepare(statement).run();
  }
}

export async function ensureHubSeedData(db: D1Database): Promise<void> {
  const existing = await db.prepare("SELECT COUNT(*) AS count FROM hub_intel_channels").first<{ count: number }>();
  if ((existing?.count || 0) > 0) return;

  const now = nowIso();
  const seedChannels = [
    { channelId: "hubch_ai_founders", title: "AI Founders Daily", username: "aifoundersdaily", description: "Operators and founders shipping AI products every day.", category: "Technology", country: "US", language: "en", audience: 84200, views: 28100, growth: 12.4, adLoad: 0.31, quality: 82, price: 490, mentions: 18, tags: ["saas", "ai", "founders"], comparables: ["hubch_growth_operators", "hubch_product_marketers"] },
    { channelId: "hubch_growth_operators", title: "Growth Operators", username: "growthoperators", description: "Acquisition, performance, lifecycle, and monetization tactics.", category: "Business", country: "UK", language: "en", audience: 56100, views: 18700, growth: 9.8, adLoad: 0.27, quality: 79, price: 360, mentions: 12, tags: ["growth", "performance", "operators"], comparables: ["hubch_ai_founders", "hubch_product_marketers"] },
    { channelId: "hubch_product_marketers", title: "Product Marketers Club", username: "productmarketersclub", description: "Messaging, launches, funnels, retention, and activation.", category: "Business", country: "AE", language: "en", audience: 43100, views: 14250, growth: 7.1, adLoad: 0.22, quality: 76, price: 280, mentions: 9, tags: ["product", "marketing", "b2b"], comparables: ["hubch_ai_founders", "hubch_growth_operators"] },
    { channelId: "hubch_crypto_alpha", title: "Crypto Alpha Radar", username: "cryptoalpharadar", description: "Fast-moving crypto narratives, launches, and communities.", category: "Crypto", country: "DE", language: "en", audience: 126000, views: 41800, growth: 18.6, adLoad: 0.42, quality: 71, price: 620, mentions: 26, tags: ["crypto", "trading", "web3"], comparables: ["hubch_ai_founders"] },
    { channelId: "hubch_edu_builders", title: "Edu Builders", username: "edubuilders", description: "Education creators and community-led product distribution.", category: "Education", country: "US", language: "en", audience: 27700, views: 9500, growth: 6.8, adLoad: 0.18, quality: 84, price: 190, mentions: 6, tags: ["education", "creators"], comparables: ["hubch_product_marketers"] },
    { channelId: "hubch_startup_iran", title: "Startup Tehran", username: "startuptehran", description: "Founders, SaaS, and startup ecosystem signals in Persian.", category: "Business", country: "IR", language: "fa", audience: 69500, views: 23300, growth: 14.1, adLoad: 0.25, quality: 74, price: 260, mentions: 11, tags: ["startup", "fa", "saas"], comparables: ["hubch_growth_operators"] }
  ];
  const sampleUsers = {
    advertiser: "demo-advertiser",
    advertiserTwo: "demo-advertiser-2",
    publisher: "demo-publisher",
    publisherTwo: "demo-publisher-2",
  };
  const statements: D1PreparedStatement[] = [];
  for (const channel of seedChannels) {
    statements.push(db.prepare(`INSERT INTO hub_intel_channels (channel_id, title, username, description, category, country, language, audience_size, avg_views_30d, growth_30d, ad_load_score, quality_score, price_guidance, advertiser_mentions, tags_json, comparable_ids_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(channel.channelId, channel.title, channel.username, channel.description, channel.category, channel.country, channel.language, channel.audience, channel.views, channel.growth, channel.adLoad, channel.quality, channel.price, channel.mentions, toJson(channel.tags), toJson(channel.comparables), now));
  }

  const demoChannelId = "hub_verified_demo_channel";
  const secondChannelId = "hub_growth_ops_channel";
  const pendingChannelId = "hub_pending_moderation_channel";
  statements.push(db.prepare(`INSERT INTO hub_channels (id, owner_user_id, username, title, chat_id, category, country, language, verification_status, linked_telegram_admin_id, verification_method, bot_username, bot_membership_status, can_post_messages, can_edit_messages, can_delete_messages, audience_tracking_enabled, placements_enabled, cpa_enabled, automation_enabled, quality_score, risk_flags_json, audience_contacts, joins_7d, leaves_7d, cta_clicks_7d, last_published_post_at, last_checked_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(demoChannelId, sampleUsers.publisher, "aifoundersdaily", "AI Founders Daily", "-1001234567890", "Technology", "US", "en", "verified", "99887766", "description_code", "taploopfrontdoorbot", "connected", 1, 1, 1, 1, 1, 1, 1, 82, toJson([]), 2340, 144, 22, 308, now, now, now, now));
  statements.push(db.prepare(`INSERT INTO hub_channels (id, owner_user_id, username, title, chat_id, category, country, language, verification_status, linked_telegram_admin_id, verification_method, bot_username, bot_membership_status, can_post_messages, can_edit_messages, can_delete_messages, audience_tracking_enabled, placements_enabled, cpa_enabled, automation_enabled, quality_score, risk_flags_json, audience_contacts, joins_7d, leaves_7d, cta_clicks_7d, last_published_post_at, last_checked_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(secondChannelId, sampleUsers.publisherTwo, "growthoperators", "Growth Operators", "-1009988776655", "Business", "UK", "en", "verified", "77665544", "post_pin_code", "taploopopsbot", "connected", 1, 0, 0, 1, 1, 1, 0, 79, toJson(["High ticket pricing"]), 1620, 104, 15, 198, now, now, now, now));
  statements.push(db.prepare(`INSERT INTO hub_channels (id, owner_user_id, username, title, chat_id, category, country, language, verification_status, linked_telegram_admin_id, verification_method, bot_username, bot_membership_status, can_post_messages, can_edit_messages, can_delete_messages, audience_tracking_enabled, placements_enabled, cpa_enabled, automation_enabled, quality_score, risk_flags_json, audience_contacts, joins_7d, leaves_7d, cta_clicks_7d, last_published_post_at, last_checked_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(pendingChannelId, sampleUsers.publisher, "newfunneldaily", "New Funnel Daily", "-1001122334455", "Business", "US", "en", "pending_user_link", null, null, "taploopfrontdoorbot", "needs_admin", 0, 0, 0, 1, 0, 0, 0, 58, toJson(["Needs moderation"]), 480, 31, 8, 64, null, now, now, now));

  statements.push(db.prepare(`INSERT INTO hub_placement_listings (id, channel_id, owner_user_id, title, description, status, featured, price_from, currency, formats_json, brand_safety_json, audience_summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_listing_demo_main", demoChannelId, sampleUsers.publisher, "AI Founders Daily Sponsorships", "Direct sponsored posts, pinned placements, and launch-day bundles for B2B and AI products.", "live", 1, 490, "USD", toJson(["24h_post", "pinned_post", "bundle"]), toJson(["safe", "b2b", "saas"]), "84.2k audience, 28.1k avg views, high-intent founders", now, now));
  statements.push(db.prepare(`INSERT INTO hub_placement_listings (id, channel_id, owner_user_id, title, description, status, featured, price_from, currency, formats_json, brand_safety_json, audience_summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_listing_growth_ops", secondChannelId, sampleUsers.publisherTwo, "Growth Operators Placements", "Operator audiences for SaaS, growth tooling, and retention launches.", "pending_review", 0, 360, "USD", toJson(["24h_post", "thread_takeover"]), toJson(["safe", "operator", "b2b"]), "56.1k audience, 18.7k avg views, UK-heavy operator traffic", now, now));
  statements.push(db.prepare(`INSERT INTO hub_placement_packages (id, listing_id, title, description, placement_type, price, currency, turnaround_hours, slot_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_pkg_demo_sponsored", "hub_listing_demo_main", "24h Sponsored Post", "One sponsored post kept live for 24 hours.", "24h_post", 490, "USD", 24, 3, now));
  statements.push(db.prepare(`INSERT INTO hub_placement_packages (id, listing_id, title, description, placement_type, price, currency, turnaround_hours, slot_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_pkg_demo_pinned", "hub_listing_demo_main", "Pinned Launch Bundle", "Sponsored post + 12h pin for launch-day campaigns.", "pinned_post", 820, "USD", 12, 2, now));
  statements.push(db.prepare(`INSERT INTO hub_placement_packages (id, listing_id, title, description, placement_type, price, currency, turnaround_hours, slot_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_pkg_growth_ops", "hub_listing_growth_ops", "Operator Thread Takeover", "A sponsored thread with reply follow-up and CTA recap.", "thread_takeover", 360, "USD", 24, 4, now));

  statements.push(db.prepare(`INSERT INTO hub_placement_orders (id, listing_id, buyer_user_id, seller_user_id, package_id, creative_brief, status, counter_amount, agreed_amount, currency, publication_url, proof_json, review_json, dispute_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_order_demo_verified", "hub_listing_demo_main", sampleUsers.advertiser, sampleUsers.publisher, "hub_pkg_demo_sponsored", "Launch our ClickUp premium operator campaign.", "verified", null, 490, "USD", "https://t.me/aifoundersdaily/1204", toJson({ proofType: "publication_link", viewsAfter24h: 25100, clicks: 394 }), toJson({ rating: 5, note: "Delivered on time with strong comment quality." }), null, now, now));
  statements.push(db.prepare(`INSERT INTO hub_placement_orders (id, listing_id, buyer_user_id, seller_user_id, package_id, creative_brief, status, counter_amount, agreed_amount, currency, publication_url, proof_json, review_json, dispute_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_order_demo_disputed", "hub_listing_growth_ops", sampleUsers.advertiserTwo, sampleUsers.publisherTwo, "hub_pkg_growth_ops", "Retention tooling push with proof requirements.", "disputed", 340, 360, "USD", null, toJson({ requestedDate: now, proofMissing: true }), toJson({}), "open", now, now));
  statements.push(db.prepare("INSERT INTO hub_deal_messages (id, deal_id, sender_user_id, body, created_at) VALUES (?, ?, ?, ?, ?)").bind("hub_msg_demo_1", "hub_order_demo_verified", sampleUsers.advertiser, "Creative approved. Please post on Tuesday morning EST.", now));
  statements.push(db.prepare("INSERT INTO hub_deal_messages (id, deal_id, sender_user_id, body, created_at) VALUES (?, ?, ?, ?, ?)").bind("hub_msg_demo_2", "hub_order_demo_verified", sampleUsers.publisher, "Scheduled. I will share the publication link and 24h proof after posting.", now));
  statements.push(db.prepare("INSERT INTO hub_deal_messages (id, deal_id, sender_user_id, body, created_at) VALUES (?, ?, ?, ?, ?)").bind("hub_msg_demo_3", "hub_order_demo_disputed", sampleUsers.advertiserTwo, "The thread has not gone live yet. We need proof or refund.", now));

  statements.push(db.prepare(`INSERT INTO hub_cpa_offers (id, advertiser_user_id, advertiser_name, title, description, event_type, payout_amount, currency, status, caps_json, eligibility_json, validation_mode, tracking_mode, featured, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_offer_clickup_paid", sampleUsers.advertiser, "ClickUp", "ClickUp Paid Upgrade", "Drive paid ClickUp conversions from startup and operator audiences.", "paid_upgrade", 10, "USD", "live", toJson({ daily: 100, total: 5000 }), toJson({ geo: ["US", "UK", "AE"], languages: ["en"], min_quality_score: 60 }), "postback", "link", 1, now, now));
  statements.push(db.prepare(`INSERT INTO hub_cpa_offers (id, advertiser_user_id, advertiser_name, title, description, event_type, payout_amount, currency, status, caps_json, eligibility_json, validation_mode, tracking_mode, featured, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_offer_framer_trial", sampleUsers.advertiser, "Framer", "Framer Trial Start", "Rewarded trial-start campaign for design and product audiences.", "trial_start", 3.5, "USD", "live", toJson({ daily: 250, total: 9000 }), toJson({ geo: ["US", "DE", "AE"], languages: ["en"], categories: ["Design", "Business"] }), "manual_approval", "promo_code", 0, now, now));
  statements.push(db.prepare(`INSERT INTO hub_cpa_offers (id, advertiser_user_id, advertiser_name, title, description, event_type, payout_amount, currency, status, caps_json, eligibility_json, validation_mode, tracking_mode, featured, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_offer_notion_draft", sampleUsers.advertiserTwo, "Notion", "Notion Team Workspace Activation", "Draft offer waiting for moderation before going live.", "subscription", 8, "USD", "draft", toJson({ daily: 40, total: 2000 }), toJson({ geo: ["US"], categories: ["Business"] }), "postback", "link", 0, now, now));
  statements.push(db.prepare(`INSERT INTO hub_cpa_offers (id, advertiser_user_id, advertiser_name, title, description, event_type, payout_amount, currency, status, caps_json, eligibility_json, validation_mode, tracking_mode, featured, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind("hub_offer_intercom_paused", sampleUsers.advertiserTwo, "Intercom", "Intercom Qualified Demo Booked", "Paused offer kept for moderation and trust testing.", "qualified_demo", 22, "USD", "paused", toJson({ daily: 15, total: 600 }), toJson({ geo: ["US", "UK"], categories: ["B2B", "Support"] }), "manual_approval", "link", 0, now, now));

  statements.push(db.prepare("INSERT INTO hub_cpa_joins (id, offer_id, publisher_user_id, channel_id, status, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_join_clickup_active", "hub_offer_clickup_paid", sampleUsers.publisher, demoChannelId, "active", "Primary SaaS monetization offer.", now, now));
  statements.push(db.prepare("INSERT INTO hub_cpa_joins (id, offer_id, publisher_user_id, channel_id, status, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_join_framer_paused", "hub_offer_framer_trial", sampleUsers.publisherTwo, secondChannelId, "paused", "Paused while revising CTA copy.", now, now));
  statements.push(db.prepare("INSERT INTO hub_cpa_links (id, join_id, offer_id, publisher_user_id, tracking_slug, destination_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind("hub_link_clickup_main", "hub_join_clickup_active", "hub_offer_clickup_paid", sampleUsers.publisher, "clickup-growth", "https://clickup.com/pricing?ref=taploop", now));
  statements.push(db.prepare("INSERT INTO hub_cpa_links (id, join_id, offer_id, publisher_user_id, tracking_slug, destination_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind("hub_link_framer_trial", "hub_join_framer_paused", "hub_offer_framer_trial", sampleUsers.publisherTwo, "framer-trial", "https://framer.com/pricing?ref=taploop", now));
  statements.push(db.prepare("INSERT INTO hub_cpa_promo_codes (id, offer_id, join_id, code, status, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind("hub_code_clickup", "hub_offer_clickup_paid", "hub_join_clickup_active", "CLICKUP10", "active", now));
  statements.push(db.prepare("INSERT INTO hub_cpa_promo_codes (id, offer_id, join_id, code, status, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind("hub_code_framer", "hub_offer_framer_trial", "hub_join_framer_paused", "FRAMERTRIAL", "active", now));
  statements.push(db.prepare("INSERT INTO hub_conversions (id, offer_id, join_id, tracking_link_id, event_type, status, payout_amount, external_ref, evidence_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_conv_clickup_released", "hub_offer_clickup_paid", "hub_join_clickup_active", "hub_link_clickup_main", "paid_upgrade", "released", 10, "clk_1001", toJson({ verifiedBy: "postback", workspace: "ClickUp Team" }), now, now));
  statements.push(db.prepare("INSERT INTO hub_conversions (id, offer_id, join_id, tracking_link_id, event_type, status, payout_amount, external_ref, evidence_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_conv_framer_held", "hub_offer_framer_trial", "hub_join_framer_paused", "hub_link_framer_trial", "trial_start", "held", 3.5, "frm_1002", toJson({ verifiedBy: "manual_review", source: "promo_code" }), now, now));
  statements.push(db.prepare("INSERT INTO hub_conversions (id, offer_id, join_id, tracking_link_id, event_type, status, payout_amount, external_ref, evidence_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_conv_clickup_disputed", "hub_offer_clickup_paid", "hub_join_clickup_active", "hub_link_clickup_main", "paid_upgrade", "disputed", 10, "clk_1003", toJson({ reason: "Duplicate attribution check pending" }), now, now));

  statements.push(db.prepare("INSERT INTO hub_wallet_accounts (id, owner_user_id, owner_type, balance, currency, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_wallet_demo_advertiser", sampleUsers.advertiser, "advertiser", 2500, "USD", "active", now, now));
  statements.push(db.prepare("INSERT INTO hub_wallet_accounts (id, owner_user_id, owner_type, balance, currency, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_wallet_demo_publisher", sampleUsers.publisher, "publisher", 380, "USD", "active", now, now));
  statements.push(db.prepare("INSERT INTO hub_wallet_accounts (id, owner_user_id, owner_type, balance, currency, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_wallet_demo_publisher_two", sampleUsers.publisherTwo, "publisher", 145, "USD", "active", now, now));
  statements.push(db.prepare("INSERT INTO hub_wallet_entries (id, wallet_id, entry_type, amount, currency, memo, reference_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_wallet_entry_1", "hub_wallet_demo_advertiser", "deposit", 2500, "USD", "Seed advertiser budget", null, now));
  statements.push(db.prepare("INSERT INTO hub_wallet_entries (id, wallet_id, entry_type, amount, currency, memo, reference_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_wallet_entry_2", "hub_wallet_demo_publisher", "settlement_release", 10, "USD", "Released ClickUp conversion", "hub_conv_clickup_released", now));
  statements.push(db.prepare("INSERT INTO hub_wallet_entries (id, wallet_id, entry_type, amount, currency, memo, reference_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_wallet_entry_3", "hub_wallet_demo_publisher_two", "payout_request", -25, "USD", "Requested payout", null, now));

  const audienceEvents = [
    ["joined_channel", "@julia_founder", { source: "launch_week" }],
    ["cta_clicked", "@ops_mike", { cta: "book_demo" }],
    ["left_channel", "@silent_reader", { source: "organic" }],
    ["join_requested", "@growthnora", { source: "invite_link" }],
  ] as const;
  for (const [eventType, actorLabel, metadata] of audienceEvents) {
    statements.push(db.prepare("INSERT INTO hub_channel_audience_events (id, channel_id, event_type, actor_label, actor_tg_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(makeId("hub_aud_evt"), demoChannelId, eventType, actorLabel, null, toJson(metadata), now));
  }
  statements.push(db.prepare("INSERT INTO hub_channel_audience_events (id, channel_id, event_type, actor_label, actor_tg_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind("hub_aud_evt_growth_ops", secondChannelId, "cta_clicked", "@saas_carl", null, toJson({ cta: "start_trial" }), now));

  const samplePosts = [
    ["hub_post_1", "hubch_ai_founders", "ad", "ClickUp", "clickup.com", "AI founders running ClickUp as their operating layer.", now],
    ["hub_post_2", "hubch_growth_operators", "ad", "HubSpot", "hubspot.com", "Lifecycle and CRM stacks for revenue teams.", now],
    ["hub_post_3", "hubch_product_marketers", "organic", null, null, "How product marketers are using Telegram launch loops.", now],
    ["hub_post_4", "hubch_ai_founders", "ad", "Notion", "notion.so", "Notion workspace rollout aimed at AI operators.", now],
    ["hub_post_5", "hubch_growth_operators", "ad", "ClickUp", "clickup.com", "Operator workflows using ClickUp for revenue execution.", now],
    ["hub_post_6", "hubch_startup_iran", "ad", "Intercom", "intercom.com", "Support automation offer entering Persian startup communities.", now],
  ] as const;
  for (const post of samplePosts) {
    statements.push(db.prepare("INSERT INTO hub_intel_posts (id, channel_id, post_kind, advertiser_name, domain, body, published_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(post[0], post[1], post[2], post[3], post[4], post[5], post[6]));
  }

  statements.push(db.prepare("INSERT INTO hub_disputes (id, entity_type, entity_id, opened_by_user_id, reason, status, resolution_note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_dispute_placement_open", "placement_order", "hub_order_demo_disputed", sampleUsers.advertiserTwo, "Publication proof missing after agreed schedule.", "open", null, now, now));
  statements.push(db.prepare("INSERT INTO hub_disputes (id, entity_type, entity_id, opened_by_user_id, reason, status, resolution_note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind("hub_dispute_conversion_resolved", "conversion", "hub_conv_clickup_disputed", sampleUsers.advertiser, "Duplicate purchase suspected.", "resolved", "Kept under review in seed data", now, now));
  statements.push(db.prepare("INSERT INTO hub_admin_audit (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind("hub_audit_seed_1", sampleUsers.publisher, "listing_created", "placement_listing", "hub_listing_demo_main", toJson({ title: "AI Founders Daily Sponsorships" }), now));
  statements.push(db.prepare("INSERT INTO hub_admin_audit (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind("hub_audit_seed_2", sampleUsers.advertiser, "cpa_offer_created", "cpa_offer", "hub_offer_clickup_paid", toJson({ title: "ClickUp Paid Upgrade" }), now));
  statements.push(db.prepare("INSERT INTO hub_admin_audit (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind("hub_audit_seed_3", sampleUsers.advertiserTwo, "dispute_opened", "placement_order", "hub_order_demo_disputed", toJson({ reason: "Proof missing" }), now));

  await db.batch(statements);
}

export async function getOverview(db: D1Database) {
  const channels = await scalarNumber(db, "SELECT COUNT(*) FROM hub_intel_channels");
  const listings = await scalarNumber(db, "SELECT COUNT(*) FROM hub_placement_listings WHERE status = 'live'");
  const offers = await scalarNumber(db, "SELECT COUNT(*) FROM hub_cpa_offers WHERE status = 'live'");
  const conversions = await scalarNumber(db, "SELECT COUNT(*) FROM hub_conversions");
  const featuredChannels = await db.prepare("SELECT * FROM hub_intel_channels ORDER BY quality_score DESC, audience_size DESC LIMIT 4").all();
  const featuredOffers = await db.prepare("SELECT id, advertiser_name, title, event_type, payout_amount, currency, status FROM hub_cpa_offers WHERE status = 'live' ORDER BY featured DESC, updated_at DESC LIMIT 4").all();
  return { counts: { channels, listings, offers, conversions }, featuredChannels: featuredChannels.results.map(normalizeIntelChannel), featuredOffers: featuredOffers.results };
}

export async function getActivityFeed(db: D1Database) {
  const rows = await db.prepare(`
    SELECT id, action AS event_type, entity_type, entity_id, metadata_json, created_at FROM hub_admin_audit
    UNION ALL
    SELECT id, 'conversion_created' AS event_type, 'conversion' AS entity_type, id AS entity_id, evidence_json AS metadata_json, created_at FROM hub_conversions
    UNION ALL
    SELECT id, 'order_updated' AS event_type, 'placement_order' AS entity_type, id AS entity_id, proof_json AS metadata_json, updated_at AS created_at FROM hub_placement_orders
    ORDER BY created_at DESC LIMIT 25
  `).all();
  return rows.results.map((row: any) => ({ ...row, metadata: fromJson(row.metadata_json, {}) }));
}

export async function getNetworkSummary(db: D1Database, userId?: string | null) {
  const overview = await getOverview(db);
  const featuredListings = await db.prepare(`SELECT l.id, l.title, l.description, l.price_from, l.currency, l.audience_summary, c.quality_score, c.username FROM hub_placement_listings l JOIN hub_channels c ON c.id = l.channel_id WHERE l.status = 'live' ORDER BY l.featured DESC, c.quality_score DESC LIMIT 4`).all();
  const publicSummary: Record<string, unknown> = { market: overview.counts, featuredListings: featuredListings.results, featuredOffers: overview.featuredOffers, featuredChannels: overview.featuredChannels };
  if (!userId) return publicSummary;
  const myChannels = await scalarNumber(db, "SELECT COUNT(*) FROM hub_channels WHERE owner_user_id = ?", [userId]);
  const myListings = await scalarNumber(db, "SELECT COUNT(*) FROM hub_placement_listings WHERE owner_user_id = ?", [userId]);
  const myOrders = await scalarNumber(db, "SELECT COUNT(*) FROM hub_placement_orders WHERE buyer_user_id = ? OR seller_user_id = ?", [userId, userId]);
  const myOffers = await scalarNumber(db, "SELECT COUNT(*) FROM hub_cpa_offers WHERE advertiser_user_id = ?", [userId]);
  const myJoins = await scalarNumber(db, "SELECT COUNT(*) FROM hub_cpa_joins WHERE publisher_user_id = ?", [userId]);
  const wallet = await db.prepare("SELECT id, balance, currency, owner_type, status FROM hub_wallet_accounts WHERE owner_user_id = ? ORDER BY created_at DESC LIMIT 1").bind(userId).first();
  return { ...publicSummary, mine: { channels: myChannels, listings: myListings, orders: myOrders, advertiserOffers: myOffers, publisherJoins: myJoins, wallet } };
}

export async function listChannels(db: D1Database, userId: string) {
  const rows = await db.prepare("SELECT * FROM hub_channels WHERE owner_user_id = ? ORDER BY updated_at DESC").bind(userId).all();
  return rows.results.map(normalizeChannel);
}

export async function createChannel(db: D1Database, user: HubUserContext, body: JsonRecord) {
  const now = nowIso();
  const id = makeId("hub_channel");
  await db.prepare(`INSERT INTO hub_channels (id, owner_user_id, username, title, chat_id, category, country, language, verification_status, bot_username, bot_membership_status, audience_tracking_enabled, placements_enabled, cpa_enabled, automation_enabled, quality_score, risk_flags_json, audience_contacts, joins_7d, leaves_7d, cta_clicks_7d, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id, user.userId, nullableString(body.username), String(body.title || body.username || "Untitled Channel"), nullableString(body.chat_id), nullableString(body.category), nullableString(body.country), nullableString(body.language), "pending_user_link", nullableString(body.bot_username), body.bot_username ? "pending_sync" : "needs_admin", body.audience_tracking_enabled === false ? 0 : 1, body.placements_enabled ? 1 : 0, body.cpa_enabled ? 1 : 0, body.automation_enabled ? 1 : 0, 60, toJson([]), 0, 0, 0, 0, now, now)
    .run();
  await logAudit(db, user.userId, "channel_created", "channel", id, { body });
  return getChannelDetail(db, user.userId, id);
}

export async function getChannelDetail(db: D1Database, userId: string, channelId: string) {
  const row = await db.prepare("SELECT * FROM hub_channels WHERE id = ? AND owner_user_id = ?").bind(channelId, userId).first();
  if (!row) return null;
  const audienceSummary = await getChannelAudienceSummary(db, userId, channelId);
  const recentEvents = await getChannelAudienceEvents(db, userId, channelId, 8);
  return { channel: normalizeChannel(row), audienceSummary, recentEvents };
}

export async function recheckChannel(db: D1Database, user: HubUserContext, channelId: string) {
  const channel = await db.prepare("SELECT * FROM hub_channels WHERE id = ? AND owner_user_id = ?").bind(channelId, user.userId).first<any>();
  if (!channel) return null;
  const nextStatus = channel.linked_telegram_admin_id ? (channel.bot_membership_status === "connected" ? "pending_challenge" : "pending_bot_access") : "pending_user_link";
  const now = nowIso();
  await db.prepare("UPDATE hub_channels SET verification_status = ?, last_checked_at = ?, updated_at = ? WHERE id = ?").bind(nextStatus, now, now, channelId).run();
  await logAudit(db, user.userId, "channel_rechecked", "channel", channelId, { nextStatus });
  return getChannelDetail(db, user.userId, channelId);
}

export async function linkChannelAdmin(db: D1Database, user: HubUserContext, channelId: string, telegramAdminId: string) {
  await db.prepare("UPDATE hub_channels SET linked_telegram_admin_id = ?, verification_status = CASE WHEN bot_membership_status = 'connected' THEN 'pending_challenge' ELSE 'pending_bot_access' END, updated_at = ? WHERE id = ? AND owner_user_id = ?")
    .bind(telegramAdminId, nowIso(), channelId, user.userId)
    .run();
  await logAudit(db, user.userId, "channel_admin_linked", "channel", channelId, { telegramAdminId });
  return getChannelDetail(db, user.userId, channelId);
}

export async function startChannelVerification(db: D1Database, user: HubUserContext, channelId: string) {
  const channel = await db.prepare("SELECT * FROM hub_channels WHERE id = ? AND owner_user_id = ?").bind(channelId, user.userId).first<any>();
  if (!channel) return null;
  const code = `TAPLOOP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const method = channel.username ? "description_code" : "post_pin_code";
  await db.prepare("UPDATE hub_channels SET verification_code = ?, verification_expires_at = ?, verification_method = ?, verification_status = 'pending_challenge', updated_at = ? WHERE id = ?")
    .bind(code, expiresAt, method, nowIso(), channelId)
    .run();
  await logAudit(db, user.userId, "channel_verification_started", "channel", channelId, { code, method });
  return { verification_code: code, expires_at: expiresAt, method };
}

export async function checkChannelVerification(db: D1Database, user: HubUserContext, channelId: string) {
  const channel = await db.prepare("SELECT * FROM hub_channels WHERE id = ? AND owner_user_id = ?").bind(channelId, user.userId).first<any>();
  if (!channel) return null;
  const isReady = !!channel.linked_telegram_admin_id && channel.bot_membership_status === "connected";
  const status = isReady ? "verified" : channel.verification_status;
  const now = nowIso();
  await db.prepare("UPDATE hub_channels SET verification_status = ?, verification_code = NULL, verification_expires_at = NULL, last_checked_at = ?, updated_at = ? WHERE id = ?").bind(status, now, now, channelId).run();
  if (isReady) {
    await db.prepare("UPDATE hub_channels SET placements_enabled = 1, cpa_enabled = 1 WHERE id = ?").bind(channelId).run();
  }
  await logAudit(db, user.userId, "channel_verification_checked", "channel", channelId, { verified: isReady });
  return { verified: isReady, status, message: isReady ? "Channel verified and monetization products unlocked." : "Channel still needs bot access or linked admin." };
}

export async function updateChannelProducts(db: D1Database, user: HubUserContext, channelId: string, body: JsonRecord) {
  await db.prepare("UPDATE hub_channels SET placements_enabled = ?, cpa_enabled = ?, audience_tracking_enabled = ?, automation_enabled = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?")
    .bind(body.placements_enabled ? 1 : 0, body.cpa_enabled ? 1 : 0, body.audience_tracking_enabled === false ? 0 : 1, body.automation_enabled ? 1 : 0, nowIso(), channelId, user.userId)
    .run();
  await logAudit(db, user.userId, "channel_products_updated", "channel", channelId, body);
  return getChannelDetail(db, user.userId, channelId);
}

export async function getChannelAudienceSummary(db: D1Database, userId: string, channelId: string) {
  const row = await db.prepare("SELECT * FROM hub_channels WHERE id = ? AND owner_user_id = ?").bind(channelId, userId).first<any>();
  if (!row) return null;
  const reachable = Math.round((row.audience_contacts || 0) * 0.36);
  return { observedContacts: row.audience_contacts, currentMembersObserved: Math.max((row.audience_contacts || 0) - (row.leaves_7d || 0), 0), joined7d: row.joins_7d, left7d: row.leaves_7d, ctaClicks7d: row.cta_clicks_7d, reachableViaBot: reachable, lastPublishedPostAt: row.last_published_post_at };
}

export async function getChannelAudienceEvents(db: D1Database, userId: string, channelId: string, limit = 20) {
  const owned = await db.prepare("SELECT id FROM hub_channels WHERE id = ? AND owner_user_id = ?").bind(channelId, userId).first();
  if (!owned) return [];
  const rows = await db.prepare("SELECT * FROM hub_channel_audience_events WHERE channel_id = ? ORDER BY created_at DESC LIMIT ?").bind(channelId, limit).all();
  return rows.results.map((row: any) => ({ ...row, metadata: fromJson(row.metadata_json, {}) }));
}

export async function searchIntelligenceChannels(db: D1Database, filters: FilterMap) {
  const conditions: string[] = [];
  const values: unknown[] = [];
  if (filters.search) { conditions.push("(title LIKE ? OR username LIKE ? OR description LIKE ?)"); values.push(`%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`); }
  if (filters.category) { conditions.push("category = ?"); values.push(filters.category); }
  if (filters.country) { conditions.push("country = ?"); values.push(filters.country); }
  if (filters.language) { conditions.push("language = ?"); values.push(filters.language); }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = Math.max(1, Math.min(filters.limit || 24, 50));
  const rows = await db.prepare(`SELECT * FROM hub_intel_channels ${where} ORDER BY quality_score DESC, audience_size DESC LIMIT ?`).bind(...values, limit).all();
  return rows.results.map(normalizeIntelChannel);
}

export async function getIntelligenceChannel(db: D1Database, identifier: string) {
  const row = await db.prepare("SELECT * FROM hub_intel_channels WHERE channel_id = ? OR username = ? LIMIT 1").bind(identifier, identifier).first<any>();
  if (!row) return null;
  const posts = await db.prepare("SELECT * FROM hub_intel_posts WHERE channel_id = ? ORDER BY published_at DESC LIMIT 8").bind(row.channel_id).all();
  const comparables = await getComparableChannels(db, row.channel_id, 3);
  return { channel: normalizeIntelChannel(row), posts: posts.results, comparables, quality: { score: row.quality_score, risks: row.ad_load_score > 0.4 ? ["High ad load"] : ["No major risks flagged"], strengths: ["Consistent engagement", "Clear audience positioning"] } };
}

export async function getComparableChannels(db: D1Database, channelId: string, limit = 4) {
  const row = await db.prepare("SELECT comparable_ids_json FROM hub_intel_channels WHERE channel_id = ?").bind(channelId).first<any>();
  const ids = fromJson<string[]>(row?.comparable_ids_json, []);
  if (!ids.length) return [];
  const placeholders = ids.slice(0, limit).map(() => "?").join(", ");
  const rows = await db.prepare(`SELECT * FROM hub_intel_channels WHERE channel_id IN (${placeholders})`).bind(...ids.slice(0, limit)).all();
  return rows.results.map(normalizeIntelChannel);
}

export async function searchIntelligencePosts(db: D1Database, filters: { q?: string | null; type?: string | null; limit?: number | null }) {
  const conditions: string[] = [];
  const values: unknown[] = [];
  if (filters.q) { conditions.push("(body LIKE ? OR advertiser_name LIKE ? OR domain LIKE ?)"); values.push(`%${filters.q}%`, `%${filters.q}%`, `%${filters.q}%`); }
  if (filters.type) { conditions.push("post_kind = ?"); values.push(filters.type); }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = Math.max(1, Math.min(filters.limit || 25, 50));
  const rows = await db.prepare(`SELECT * FROM hub_intel_posts ${where} ORDER BY published_at DESC LIMIT ?`).bind(...values, limit).all();
  return rows.results;
}

export async function listAdvertiserRankings(db: D1Database) {
  const rows = await db.prepare("SELECT advertiser_name AS advertiserName, COUNT(*) AS postMentions, COUNT(DISTINCT channel_id) AS channelCount, MAX(published_at) AS lastSeenAt FROM hub_intel_posts WHERE advertiser_name IS NOT NULL GROUP BY advertiser_name ORDER BY postMentions DESC LIMIT 20").all();
  return rows.results;
}

export async function getAdvertiserProfile(db: D1Database, advertiserId: string) {
  const normalized = advertiserId.trim().toLowerCase();
  const rankings = await listAdvertiserRankings(db);
  const ranking = rankings.find((row: any) => {
    const name = String(row.advertiserName || "").trim().toLowerCase();
    const slug = name.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return name === normalized || slug === normalized;
  });
  if (!ranking) return null;

  const advertiserName = String((ranking as any).advertiserName || "");
  const recentPosts = await db.prepare("SELECT * FROM hub_intel_posts WHERE advertiser_name = ? ORDER BY published_at DESC LIMIT 12").bind(advertiserName).all();
  const recentChannels = await db.prepare(`
    SELECT DISTINCT c.*
    FROM hub_intel_channels c
    JOIN hub_intel_posts p ON p.channel_id = c.channel_id
    WHERE p.advertiser_name = ?
    ORDER BY c.quality_score DESC, c.audience_size DESC
    LIMIT 8
  `).bind(advertiserName).all();
  const relatedOffers = await db.prepare("SELECT * FROM hub_cpa_offers WHERE advertiser_name = ? ORDER BY featured DESC, updated_at DESC LIMIT 6").bind(advertiserName).all();

  return {
    ...ranking,
    slug: advertiserName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
    recentPosts: recentPosts.results,
    recentChannels: recentChannels.results.map(normalizeIntelChannel),
    offers: relatedOffers.results.map((row: any) => ({ ...row, caps: fromJson(row.caps_json, {}), eligibility: fromJson(row.eligibility_json, {}) })),
  };
}

export async function listChannelRankings(db: D1Database) {
  const rows = await db.prepare("SELECT * FROM hub_intel_channels ORDER BY quality_score DESC, growth_30d DESC LIMIT 20").all();
  return rows.results.map(normalizeIntelChannel);
}

export async function listWatchEvents(db: D1Database) {
  const rows = await db.prepare("SELECT * FROM hub_intel_posts WHERE post_kind = 'ad' ORDER BY published_at DESC LIMIT 20").all();
  return rows.results.map((row: any) => ({ id: row.id, event_type: row.post_kind, body: row.body, advertiser_name: row.advertiser_name, published_at: row.published_at }));
}

export async function upsertWatchlist(db: D1Database, userId: string, body: JsonRecord) {
  const id = String(body.id || makeId("hub_watch"));
  const now = nowIso();
  await db.prepare("INSERT OR REPLACE INTO hub_watchlists (id, owner_user_id, name, query, event_type, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, userId, String(body.name || "Untitled watchlist"), String(body.query || ""), String(body.event_type || "keyword"), body.active === false ? 0 : 1, now).run();
  return db.prepare("SELECT * FROM hub_watchlists WHERE id = ?").bind(id).first();
}

export async function listPlacementListings(db: D1Database) {
  const rows = await db.prepare("SELECT l.*, c.username, c.quality_score, c.verification_status FROM hub_placement_listings l JOIN hub_channels c ON c.id = l.channel_id ORDER BY l.featured DESC, c.quality_score DESC, l.updated_at DESC").all();
  return rows.results.map((row: any) => ({ ...row, formats: fromJson(row.formats_json, []), brandSafety: fromJson(row.brand_safety_json, []) }));
}

export async function createPlacementListing(db: D1Database, user: HubUserContext, body: JsonRecord) {
  const channelId = String(body.channel_id || "");
  const channel = await db.prepare("SELECT * FROM hub_channels WHERE id = ? AND owner_user_id = ?").bind(channelId, user.userId).first<any>();
  if (!channel) return null;
  const id = makeId("hub_listing");
  const now = nowIso();
  await db.prepare("INSERT INTO hub_placement_listings (id, channel_id, owner_user_id, title, description, status, featured, price_from, currency, formats_json, brand_safety_json, audience_summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, channelId, user.userId, String(body.title || channel.title), nullableString(body.description), String(body.status || "draft"), body.featured ? 1 : 0, Number(body.price_from || 0), String(body.currency || "USD"), toJson(body.formats || []), toJson(body.brand_safety || []), String(body.audience_summary || `${channel.audience_contacts} observed contacts`), now, now)
    .run();
  await logAudit(db, user.userId, "listing_created", "placement_listing", id, body);
  return getPlacementListing(db, id);
}

export async function getPlacementListing(db: D1Database, listingId: string) {
  const row = await db.prepare("SELECT l.*, c.username, c.title AS channel_title, c.verification_status, c.quality_score FROM hub_placement_listings l JOIN hub_channels c ON c.id = l.channel_id WHERE l.id = ?").bind(listingId).first<any>();
  if (!row) return null;
  const packages = await db.prepare("SELECT * FROM hub_placement_packages WHERE listing_id = ? ORDER BY price ASC").bind(listingId).all();
  return { ...row, formats: fromJson(row.formats_json, []), brandSafety: fromJson(row.brand_safety_json, []), packages: packages.results };
}

export async function updatePlacementListing(db: D1Database, user: HubUserContext, listingId: string, body: JsonRecord) {
  await db.prepare("UPDATE hub_placement_listings SET title = COALESCE(?, title), description = COALESCE(?, description), status = COALESCE(?, status), price_from = COALESCE(?, price_from), featured = ?, formats_json = ?, brand_safety_json = ?, updated_at = ? WHERE id = ? AND owner_user_id = ?")
    .bind(nullableString(body.title), nullableString(body.description), nullableString(body.status), body.price_from ?? null, body.featured ? 1 : 0, toJson(body.formats || []), toJson(body.brand_safety || []), nowIso(), listingId, user.userId).run();
  await logAudit(db, user.userId, "listing_updated", "placement_listing", listingId, body);
  return getPlacementListing(db, listingId);
}

export async function createPlacementPackage(db: D1Database, user: HubUserContext, listingId: string, body: JsonRecord) {
  const listing = await db.prepare("SELECT id FROM hub_placement_listings WHERE id = ? AND owner_user_id = ?").bind(listingId, user.userId).first();
  if (!listing) return null;
  const id = makeId("hub_pkg");
  await db.prepare("INSERT INTO hub_placement_packages (id, listing_id, title, description, placement_type, price, currency, turnaround_hours, slot_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, listingId, String(body.title || "Package"), nullableString(body.description), String(body.placement_type || "24h_post"), Number(body.price || 0), String(body.currency || "USD"), Number(body.turnaround_hours || 24), Number(body.slot_count || 1), nowIso()).run();
  await logAudit(db, user.userId, "listing_package_created", "placement_listing", listingId, { packageId: id });
  return getPlacementListing(db, listingId);
}

export async function listPlacementOrders(db: D1Database, userId: string) {
  const rows = await db.prepare("SELECT o.*, l.title AS listing_title FROM hub_placement_orders o JOIN hub_placement_listings l ON l.id = o.listing_id WHERE o.buyer_user_id = ? OR o.seller_user_id = ? ORDER BY o.updated_at DESC").bind(userId, userId).all();
  return rows.results.map((row: any) => ({ ...row, proof: fromJson(row.proof_json, {}), review: fromJson(row.review_json, {}) }));
}

export async function createPlacementOrder(db: D1Database, user: HubUserContext, body: JsonRecord) {
  const listing = await db.prepare("SELECT * FROM hub_placement_listings WHERE id = ?").bind(String(body.listing_id || "")).first<any>();
  if (!listing) return null;
  const id = makeId("hub_order");
  const now = nowIso();
  await db.prepare("INSERT INTO hub_placement_orders (id, listing_id, buyer_user_id, seller_user_id, package_id, creative_brief, status, counter_amount, agreed_amount, currency, publication_url, proof_json, review_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, listing.id, user.userId, listing.owner_user_id, nullableString(body.package_id), nullableString(body.creative_brief), "requested", null, Number(body.agreed_amount || listing.price_from || 0), String(body.currency || listing.currency || "USD"), null, toJson({}), toJson({}), now, now).run();
  await logAudit(db, user.userId, "placement_order_created", "placement_order", id, body);
  return getPlacementOrder(db, user.userId, id);
}

export async function getPlacementOrder(db: D1Database, userId: string, orderId: string) {
  const order = await db.prepare("SELECT o.*, l.title AS listing_title, l.description AS listing_description FROM hub_placement_orders o JOIN hub_placement_listings l ON l.id = o.listing_id WHERE o.id = ? AND (o.buyer_user_id = ? OR o.seller_user_id = ?)").bind(orderId, userId, userId).first<any>();
  if (!order) return null;
  const messages = await db.prepare("SELECT * FROM hub_deal_messages WHERE deal_id = ? ORDER BY created_at ASC").bind(orderId).all();
  return { ...order, proof: fromJson(order.proof_json, {}), review: fromJson(order.review_json, {}), messages: messages.results };
}

export async function updatePlacementOrderStatus(db: D1Database, user: HubUserContext, orderId: string, body: JsonRecord) {
  await db.prepare("UPDATE hub_placement_orders SET status = COALESCE(?, status), counter_amount = ?, agreed_amount = COALESCE(?, agreed_amount), publication_url = COALESCE(?, publication_url), proof_json = ?, updated_at = ? WHERE id = ? AND (buyer_user_id = ? OR seller_user_id = ?)")
    .bind(nullableString(body.status), body.counter_amount ?? null, body.agreed_amount ?? null, nullableString(body.publication_url), toJson(body.proof || {}), nowIso(), orderId, user.userId, user.userId).run();
  await logAudit(db, user.userId, "placement_order_updated", "placement_order", orderId, body);
  return getPlacementOrder(db, user.userId, orderId);
}

export async function addPlacementOrderReview(db: D1Database, user: HubUserContext, orderId: string, body: JsonRecord) {
  await db.prepare("UPDATE hub_placement_orders SET review_json = ?, updated_at = ? WHERE id = ? AND (buyer_user_id = ? OR seller_user_id = ?)")
    .bind(toJson(body), nowIso(), orderId, user.userId, user.userId).run();
  await logAudit(db, user.userId, "placement_order_reviewed", "placement_order", orderId, body);
  return getPlacementOrder(db, user.userId, orderId);
}

export async function listDeals(db: D1Database, userId: string) { return listPlacementOrders(db, userId); }
export async function getDealThread(db: D1Database, userId: string, dealId: string) { return getPlacementOrder(db, userId, dealId); }

export async function createDealMessage(db: D1Database, user: HubUserContext, dealId: string, body: JsonRecord) {
  const deal = await getPlacementOrder(db, user.userId, dealId);
  if (!deal) return null;
  const id = makeId("hub_msg");
  await db.prepare("INSERT INTO hub_deal_messages (id, deal_id, sender_user_id, body, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(id, dealId, user.userId, String(body.body || ""), nowIso()).run();
  await db.prepare("UPDATE hub_placement_orders SET updated_at = ? WHERE id = ?").bind(nowIso(), dealId).run();
  await logAudit(db, user.userId, "deal_message_created", "placement_order", dealId, { messageId: id });
  return getDealThread(db, user.userId, dealId);
}

export async function listCpaOffers(db: D1Database) {
  const rows = await db.prepare("SELECT * FROM hub_cpa_offers ORDER BY featured DESC, updated_at DESC").all();
  return rows.results.map((row: any) => ({ ...row, caps: fromJson(row.caps_json, {}), eligibility: fromJson(row.eligibility_json, {}) }));
}

export async function createCpaOffer(db: D1Database, user: HubUserContext, body: JsonRecord) {
  const id = makeId("hub_offer");
  const now = nowIso();
  await db.prepare("INSERT INTO hub_cpa_offers (id, advertiser_user_id, advertiser_name, title, description, event_type, payout_amount, currency, status, caps_json, eligibility_json, validation_mode, tracking_mode, featured, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, user.userId, String(body.advertiser_name || user.email || "Taploop advertiser"), String(body.title || "Untitled offer"), nullableString(body.description), String(body.event_type || "signup"), Number(body.payout_amount || 0), String(body.currency || "USD"), String(body.status || "draft"), toJson(body.caps || {}), toJson(body.eligibility || {}), String(body.validation_mode || "postback"), String(body.tracking_mode || "link"), body.featured ? 1 : 0, now, now).run();
  await logAudit(db, user.userId, "cpa_offer_created", "cpa_offer", id, body);
  return getCpaOffer(db, id);
}

export async function getCpaOffer(db: D1Database, offerId: string) {
  const row = await db.prepare("SELECT * FROM hub_cpa_offers WHERE id = ?").bind(offerId).first<any>();
  if (!row) return null;
  const recentJoins = await db.prepare("SELECT * FROM hub_cpa_joins WHERE offer_id = ? ORDER BY created_at DESC LIMIT 10").bind(offerId).all();
  return { ...row, caps: fromJson(row.caps_json, {}), eligibility: fromJson(row.eligibility_json, {}), recentJoins: recentJoins.results };
}

export async function updateCpaOffer(db: D1Database, user: HubUserContext, offerId: string, body: JsonRecord) {
  await db.prepare("UPDATE hub_cpa_offers SET title = COALESCE(?, title), description = COALESCE(?, description), payout_amount = COALESCE(?, payout_amount), status = COALESCE(?, status), caps_json = ?, eligibility_json = ?, updated_at = ? WHERE id = ? AND advertiser_user_id = ?")
    .bind(nullableString(body.title), nullableString(body.description), body.payout_amount ?? null, nullableString(body.status), toJson(body.caps || {}), toJson(body.eligibility || {}), nowIso(), offerId, user.userId).run();
  await logAudit(db, user.userId, "cpa_offer_updated", "cpa_offer", offerId, body);
  return getCpaOffer(db, offerId);
}

export async function publishCpaOffer(db: D1Database, user: HubUserContext, offerId: string, status: string) {
  await db.prepare("UPDATE hub_cpa_offers SET status = ?, updated_at = ? WHERE id = ? AND advertiser_user_id = ?").bind(status, nowIso(), offerId, user.userId).run();
  await logAudit(db, user.userId, "cpa_offer_status_changed", "cpa_offer", offerId, { status });
  return getCpaOffer(db, offerId);
}

export async function joinCpaOffer(db: D1Database, user: HubUserContext, offerId: string, body: JsonRecord) {
  const existing = await db.prepare("SELECT id FROM hub_cpa_joins WHERE offer_id = ? AND publisher_user_id = ? LIMIT 1").bind(offerId, user.userId).first();
  if (existing) return getCpaJoin(db, user.userId, String(existing.id));
  const id = makeId("hub_join");
  await db.prepare("INSERT INTO hub_cpa_joins (id, offer_id, publisher_user_id, channel_id, status, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, offerId, user.userId, nullableString(body.channel_id), "active", nullableString(body.notes), nowIso(), nowIso()).run();
  await logAudit(db, user.userId, "cpa_join_created", "cpa_join", id, { offerId });
  return getCpaJoin(db, user.userId, id);
}

export async function listCpaJoins(db: D1Database, userId: string) {
  const rows = await db.prepare("SELECT j.*, o.title AS offer_title, o.payout_amount, o.event_type FROM hub_cpa_joins j JOIN hub_cpa_offers o ON o.id = j.offer_id WHERE j.publisher_user_id = ? ORDER BY j.updated_at DESC").bind(userId).all();
  return rows.results;
}

export async function getCpaJoin(db: D1Database, userId: string, joinId: string) {
  const row = await db.prepare("SELECT j.*, o.title AS offer_title, o.payout_amount, o.event_type, o.status AS offer_status FROM hub_cpa_joins j JOIN hub_cpa_offers o ON o.id = j.offer_id WHERE j.id = ? AND j.publisher_user_id = ?").bind(joinId, userId).first<any>();
  if (!row) return null;
  const links = await db.prepare("SELECT * FROM hub_cpa_links WHERE join_id = ? ORDER BY created_at DESC").bind(joinId).all();
  const codes = await db.prepare("SELECT * FROM hub_cpa_promo_codes WHERE join_id = ? ORDER BY created_at DESC").bind(joinId).all();
  const conversions = await db.prepare("SELECT * FROM hub_conversions WHERE join_id = ? ORDER BY created_at DESC").bind(joinId).all();
  return { ...row, links: links.results, promoCodes: codes.results, conversions: conversions.results };
}

export async function setCpaJoinStatus(db: D1Database, user: HubUserContext, joinId: string, status: string) {
  await db.prepare("UPDATE hub_cpa_joins SET status = ?, updated_at = ? WHERE id = ? AND publisher_user_id = ?").bind(status, nowIso(), joinId, user.userId).run();
  await logAudit(db, user.userId, "cpa_join_status_changed", "cpa_join", joinId, { status });
  return getCpaJoin(db, user.userId, joinId);
}

export async function createTrackingLink(db: D1Database, user: HubUserContext, body: JsonRecord) {
  const join = await getCpaJoin(db, user.userId, String(body.join_id || ""));
  if (!join) return null;
  const id = makeId("hub_link");
  const slug = `${Math.random().toString(36).slice(2, 9)}`;
  const destination = String(body.destination_url || "https://example.com");
  await db.prepare("INSERT INTO hub_cpa_links (id, join_id, offer_id, publisher_user_id, tracking_slug, destination_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, join.id, join.offer_id, user.userId, slug, destination, nowIso()).run();
  await logAudit(db, user.userId, "tracking_link_created", "cpa_join", join.id, { linkId: id, slug });
  return { id, tracking_slug: slug, destination_url: destination };
}

export async function createPromoCode(db: D1Database, user: HubUserContext, body: JsonRecord) {
  const join = await getCpaJoin(db, user.userId, String(body.join_id || ""));
  if (!join) return null;
  const id = makeId("hub_code");
  const code = String(body.code || `TAP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
  await db.prepare("INSERT INTO hub_cpa_promo_codes (id, offer_id, join_id, code, status, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(id, join.offer_id, join.id, code, "active", nowIso()).run();
  await logAudit(db, user.userId, "promo_code_created", "cpa_join", join.id, { code });
  return { id, code, status: "active" };
}

export async function getPublisherDashboard(db: D1Database, userId: string) {
  const joins = await listCpaJoins(db, userId);
  const channels = await listChannels(db, userId);
  const orders = await listPlacementOrders(db, userId);
  const walletSnapshot = await getWallet(db, userId);
  const openPlacementRevenue = orders
    .filter((row: any) => row.seller_user_id === userId && row.status !== "completed")
    .reduce((sum: number, row: any) => sum + Number(row.agreed_amount || 0), 0);
  return { channels, joins, directOrders: orders.filter((row: any) => row.seller_user_id === userId), wallet: walletSnapshot.wallet, walletEntries: walletSnapshot.entries, metrics: { verifiedChannels: channels.filter((row: any) => row.verificationStatus === "verified").length, activeJoins: joins.filter((row: any) => row.status === "active").length, placementRevenueOpen: openPlacementRevenue } };
}

export async function getAdvertiserDashboard(db: D1Database, userId: string) {
  const offers = await db.prepare("SELECT * FROM hub_cpa_offers WHERE advertiser_user_id = ? ORDER BY updated_at DESC").bind(userId).all();
  const orders = await db.prepare("SELECT * FROM hub_placement_orders WHERE buyer_user_id = ? ORDER BY updated_at DESC").bind(userId).all();
  const conversions = await db.prepare("SELECT c.* FROM hub_conversions c JOIN hub_cpa_offers o ON o.id = c.offer_id WHERE o.advertiser_user_id = ? ORDER BY c.updated_at DESC LIMIT 20").bind(userId).all();
  const walletSnapshot = await getWallet(db, userId);
  return { offers: offers.results.map((row: any) => ({ ...row, caps: fromJson(row.caps_json, {}), eligibility: fromJson(row.eligibility_json, {}) })), directOrders: orders.results, conversions: conversions.results, wallet: walletSnapshot.wallet, walletEntries: walletSnapshot.entries, metrics: { liveOffers: offers.results.filter((row: any) => row.status === "live").length, activeOrders: orders.results.filter((row: any) => ["requested", "accepted", "in_progress", "delivered"].includes(row.status)).length, heldConversions: conversions.results.filter((row: any) => row.status === "held").length } };
}

export async function createConversionFromPostback(db: D1Database, offerId: string, body: JsonRecord) {
  const offer = await db.prepare("SELECT * FROM hub_cpa_offers WHERE id = ?").bind(offerId).first<any>();
  if (!offer) return null;
  const join = await db.prepare("SELECT * FROM hub_cpa_joins WHERE offer_id = ? ORDER BY created_at ASC LIMIT 1").bind(offerId).first<any>();
  const id = makeId("hub_conv");
  const now = nowIso();
  await db.prepare("INSERT INTO hub_conversions (id, offer_id, join_id, tracking_link_id, event_type, status, payout_amount, external_ref, evidence_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, offerId, join?.id || null, nullableString(body.tracking_link_id), String(body.event_type || offer.event_type), "held", Number(body.payout_amount || offer.payout_amount || 0), nullableString(body.external_ref), toJson(body), now, now).run();
  await logAudit(db, offer.advertiser_user_id, "conversion_created", "conversion", id, body);
  return db.prepare("SELECT * FROM hub_conversions WHERE id = ?").bind(id).first();
}

export async function createManualConversion(db: D1Database, user: HubUserContext, body: JsonRecord) {
  const id = makeId("hub_conv");
  const now = nowIso();
  await db.prepare("INSERT INTO hub_conversions (id, offer_id, join_id, tracking_link_id, event_type, status, payout_amount, external_ref, evidence_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, String(body.offer_id || ""), nullableString(body.join_id), nullableString(body.tracking_link_id), String(body.event_type || "custom_verified_event"), "held", Number(body.payout_amount || 0), nullableString(body.external_ref), toJson(body.evidence || {}), now, now).run();
  await logAudit(db, user.userId, "conversion_manual_created", "conversion", id, body);
  return db.prepare("SELECT * FROM hub_conversions WHERE id = ?").bind(id).first();
}

export async function listConversions(db: D1Database, userId: string) {
  const rows = await db.prepare("SELECT c.* FROM hub_conversions c LEFT JOIN hub_cpa_offers o ON o.id = c.offer_id LEFT JOIN hub_cpa_joins j ON j.id = c.join_id WHERE o.advertiser_user_id = ? OR j.publisher_user_id = ? ORDER BY c.updated_at DESC").bind(userId, userId).all();
  return rows.results.map((row: any) => ({ ...row, evidence: fromJson(row.evidence_json, {}) }));
}

export async function updateConversionStatus(db: D1Database, user: HubUserContext, conversionId: string, status: string, note?: string) {
  await db.prepare("UPDATE hub_conversions SET status = ?, updated_at = ? WHERE id = ?").bind(status, nowIso(), conversionId).run();
  await logAudit(db, user.userId, "conversion_status_changed", "conversion", conversionId, { status, note });
  if (status === "released") {
    const conversion = await db.prepare("SELECT * FROM hub_conversions WHERE id = ?").bind(conversionId).first<any>();
    if (conversion?.join_id) {
      const join = await db.prepare("SELECT * FROM hub_cpa_joins WHERE id = ?").bind(conversion.join_id).first<any>();
      if (join) {
        const wallet = await ensureWallet(db, join.publisher_user_id, "publisher");
        await appendWalletEntry(db, wallet.id, "conversion_release", Number(conversion.payout_amount || 0), wallet.currency, `Conversion ${conversionId} released`, conversionId);
      }
    }
  }
  return db.prepare("SELECT * FROM hub_conversions WHERE id = ?").bind(conversionId).first();
}

export async function createRewardEvent(db: D1Database, linkId: string, body: JsonRecord) {
  const link = await db.prepare("SELECT * FROM hub_cpa_links WHERE id = ? OR tracking_slug = ? LIMIT 1").bind(linkId, linkId).first<any>();
  if (!link) return null;
  return createConversionFromPostback(db, link.offer_id, { tracking_link_id: link.id, event_type: body.event_type || "rewarded_action", external_ref: body.external_ref || link.tracking_slug, payout_amount: body.payout_amount });
}

export async function getWallet(db: D1Database, userId: string) {
  const wallet = await ensureWallet(db, userId, "workspace_user");
  const entries = await db.prepare("SELECT * FROM hub_wallet_entries WHERE wallet_id = ? ORDER BY created_at DESC LIMIT 25").bind(wallet.id).all();
  return { wallet, entries: entries.results };
}

export async function depositWallet(db: D1Database, user: HubUserContext, amount: number) {
  const wallet = await ensureWallet(db, user.userId, "workspace_user");
  await appendWalletEntry(db, wallet.id, "deposit", amount, wallet.currency, "Manual deposit", null);
  await logAudit(db, user.userId, "wallet_deposit", "wallet", wallet.id, { amount });
  return getWallet(db, user.userId);
}

export async function listSettlements(db: D1Database, userId: string) {
  const rows = await db.prepare("SELECT c.id, c.offer_id, c.join_id, c.status, c.payout_amount, c.updated_at, c.created_at FROM hub_conversions c LEFT JOIN hub_cpa_joins j ON j.id = c.join_id LEFT JOIN hub_cpa_offers o ON o.id = c.offer_id WHERE j.publisher_user_id = ? OR o.advertiser_user_id = ? ORDER BY c.updated_at DESC").bind(userId, userId).all();
  return rows.results;
}

export async function releaseSettlement(db: D1Database, user: HubUserContext, settlementId: string) { return updateConversionStatus(db, user, settlementId, "released"); }
export async function refundSettlement(db: D1Database, user: HubUserContext, settlementId: string) { return updateConversionStatus(db, user, settlementId, "reversed", "Refunded"); }

export async function requestPayout(db: D1Database, user: HubUserContext, amount: number) {
  const wallet = await ensureWallet(db, user.userId, "workspace_user");
  await appendWalletEntry(db, wallet.id, "payout_request", -Math.abs(amount), wallet.currency, "Payout requested", null);
  await logAudit(db, user.userId, "payout_requested", "wallet", wallet.id, { amount });
  return getWallet(db, user.userId);
}

export async function getAdminModeration(db: D1Database) {
  const channels = await db.prepare("SELECT id, title, verification_status, updated_at FROM hub_channels WHERE verification_status != 'verified' ORDER BY updated_at DESC LIMIT 20").all();
  const offers = await db.prepare("SELECT id, title, status, updated_at FROM hub_cpa_offers WHERE status IN ('draft', 'submitted', 'paused') ORDER BY updated_at DESC LIMIT 20").all();
  const listings = await db.prepare("SELECT id, title, status, updated_at FROM hub_placement_listings WHERE status IN ('draft', 'pending_review') ORDER BY updated_at DESC LIMIT 20").all();
  return { channels: channels.results, offers: offers.results, listings: listings.results };
}

export async function approveModeration(db: D1Database, user: HubUserContext, entityType: string, entityId: string, approved: boolean, note?: string) {
  if (entityType === "channel") await db.prepare("UPDATE hub_channels SET verification_status = ?, updated_at = ? WHERE id = ?").bind(approved ? "verified" : "at_risk", nowIso(), entityId).run();
  if (entityType === "cpa_offer") await db.prepare("UPDATE hub_cpa_offers SET status = ?, updated_at = ? WHERE id = ?").bind(approved ? "live" : "paused", nowIso(), entityId).run();
  if (entityType === "placement_listing") await db.prepare("UPDATE hub_placement_listings SET status = ?, updated_at = ? WHERE id = ?").bind(approved ? "live" : "draft", nowIso(), entityId).run();
  await logAudit(db, user.userId, approved ? "moderation_approved" : "moderation_rejected", entityType, entityId, { note });
  return { ok: true };
}

export async function getAdminFraud(db: D1Database) {
  const suspicious = await db.prepare("SELECT id, offer_id, join_id, status, payout_amount, evidence_json, created_at FROM hub_conversions WHERE status IN ('held', 'disputed') ORDER BY created_at DESC LIMIT 25").all();
  return suspicious.results.map((row: any) => ({ ...row, evidence: fromJson(row.evidence_json, {}) }));
}

export async function resolveFraud(db: D1Database, user: HubUserContext, signalId: string, note?: string) { await updateConversionStatus(db, user, signalId, "rejected", note); return { ok: true }; }
export async function getAdminDisputes(db: D1Database) { const rows = await db.prepare("SELECT * FROM hub_disputes ORDER BY updated_at DESC LIMIT 50").all(); return rows.results; }

export async function openDispute(db: D1Database, user: HubUserContext, entityType: string, entityId: string, body: JsonRecord) {
  const id = makeId("hub_dispute");
  const now = nowIso();
  await db.prepare("INSERT INTO hub_disputes (id, entity_type, entity_id, opened_by_user_id, reason, status, resolution_note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'open', NULL, ?, ?)")
    .bind(id, entityType, entityId, user.userId, String(body.reason || "No reason provided"), now, now).run();
  await logAudit(db, user.userId, "dispute_opened", entityType, entityId, body);
  return db.prepare("SELECT * FROM hub_disputes WHERE id = ?").bind(id).first();
}

export async function resolveDispute(db: D1Database, user: HubUserContext, caseId: string, resolution: string, note?: string) {
  await db.prepare("UPDATE hub_disputes SET status = ?, resolution_note = ?, updated_at = ? WHERE id = ?").bind(resolution, note || null, nowIso(), caseId).run();
  await logAudit(db, user.userId, "dispute_resolved", "dispute", caseId, { resolution, note });
  return db.prepare("SELECT * FROM hub_disputes WHERE id = ?").bind(caseId).first();
}

export async function getAdminWallets(db: D1Database) {
  const rows = await db.prepare("SELECT * FROM hub_wallet_accounts ORDER BY updated_at DESC LIMIT 50").all();
  return rows.results;
}

export async function adjustWallet(db: D1Database, user: HubUserContext, walletId: string, amount: number, memo?: string) {
  const wallet = await db.prepare("SELECT * FROM hub_wallet_accounts WHERE id = ?").bind(walletId).first<any>();
  if (!wallet) return null;
  await appendWalletEntry(db, walletId, amount >= 0 ? "admin_credit" : "admin_debit", amount, wallet.currency, memo || "Admin adjustment", null);
  await logAudit(db, user.userId, "wallet_adjusted", "wallet", walletId, { amount, memo });
  return db.prepare("SELECT * FROM hub_wallet_accounts WHERE id = ?").bind(walletId).first();
}

export async function getAudit(db: D1Database) {
  const rows = await db.prepare("SELECT * FROM hub_admin_audit ORDER BY created_at DESC LIMIT 100").all();
  return rows.results.map((row: any) => ({ ...row, metadata: fromJson(row.metadata_json, {}) }));
}

async function ensureWallet(db: D1Database, ownerUserId: string, ownerType: string) {
  let wallet = await db.prepare("SELECT * FROM hub_wallet_accounts WHERE owner_user_id = ? ORDER BY created_at DESC LIMIT 1").bind(ownerUserId).first<any>();
  if (!wallet) {
    const now = nowIso();
    const id = makeId("hub_wallet");
    await db.prepare("INSERT INTO hub_wallet_accounts (id, owner_user_id, owner_type, balance, currency, status, created_at, updated_at) VALUES (?, ?, ?, 0, 'USD', 'active', ?, ?)")
      .bind(id, ownerUserId, ownerType, now, now).run();
    wallet = await db.prepare("SELECT * FROM hub_wallet_accounts WHERE id = ?").bind(id).first<any>();
  }
  return wallet;
}

async function appendWalletEntry(db: D1Database, walletId: string, entryType: string, amount: number, currency: string, memo: string, referenceId: string | null) {
  const id = makeId("hub_wallet_entry");
  await db.prepare("INSERT INTO hub_wallet_entries (id, wallet_id, entry_type, amount, currency, memo, reference_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, walletId, entryType, amount, currency, memo, referenceId, nowIso()).run();
  await db.prepare("UPDATE hub_wallet_accounts SET balance = balance + ?, updated_at = ? WHERE id = ?").bind(amount, nowIso(), walletId).run();
}

async function logAudit(db: D1Database, actorUserId: string, action: string, entityType: string, entityId: string, metadata: unknown) {
  await db.prepare("INSERT INTO hub_admin_audit (id, actor_user_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(makeId("hub_audit"), actorUserId, action, entityType, entityId, toJson(metadata), nowIso()).run();
}

async function scalarNumber(db: D1Database, sql: string, params: unknown[] = []) {
  const row = await db.prepare(sql).bind(...params).first<Record<string, number>>();
  if (!row) return 0;
  const firstKey = Object.keys(row)[0];
  return Number(row[firstKey] || 0);
}

function normalizeChannel(row: any) {
  return {
    id: row.id,
    title: row.title,
    username: row.username,
    chatId: row.chat_id,
    category: row.category,
    country: row.country,
    language: row.language,
    verificationStatus: row.verification_status,
    linkedTelegramAdminId: row.linked_telegram_admin_id,
    verificationMethod: row.verification_method,
    botUsername: row.bot_username,
    botMembershipStatus: row.bot_membership_status,
    canPostMessages: !!row.can_post_messages,
    canEditMessages: !!row.can_edit_messages,
    canDeleteMessages: !!row.can_delete_messages,
    audienceTrackingEnabled: !!row.audience_tracking_enabled,
    placementsEnabled: !!row.placements_enabled,
    cpaEnabled: !!row.cpa_enabled,
    automationEnabled: !!row.automation_enabled,
    audienceContacts: Number(row.audience_contacts || 0),
    joins7d: Number(row.joins_7d || 0),
    leaves7d: Number(row.leaves_7d || 0),
    ctaClicks7d: Number(row.cta_clicks_7d || 0),
    botRights: { canPost: !!row.can_post_messages, canEdit: !!row.can_edit_messages, canDelete: !!row.can_delete_messages },
    products: { placements: !!row.placements_enabled, cpa: !!row.cpa_enabled, audienceTracking: !!row.audience_tracking_enabled, automation: !!row.automation_enabled },
    qualityScore: row.quality_score,
    audience: { observedContacts: row.audience_contacts, joins7d: row.joins_7d, leaves7d: row.leaves_7d, ctaClicks7d: row.cta_clicks_7d },
    lastPublishedPostAt: row.last_published_post_at,
    lastCheckedAt: row.last_checked_at,
    riskFlags: fromJson(row.risk_flags_json, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeIntelChannel(row: any) {
  return {
    channelId: row.channel_id,
    id: row.channel_id,
    title: row.title,
    username: row.username,
    description: row.description,
    category: row.category,
    country: row.country,
    language: row.language,
    audienceSize: row.audience_size,
    avgViews30d: row.avg_views_30d,
    growth30d: row.growth_30d,
    adLoadScore: row.ad_load_score,
    qualityScore: row.quality_score,
    priceGuidance: row.price_guidance,
    advertiserMentions: row.advertiser_mentions,
    tags: fromJson(row.tags_json, []),
    comparableIds: fromJson(row.comparable_ids_json, []),
    updatedAt: row.updated_at,
  };
}

function nullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}
