import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";

const PORT = 8976;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const HUB_SERVICE_TOKEN = "REPLACE_WITH_HUB_SERVICE_TOKEN";

const users = {
  advertiser: {
    userId: "demo-advertiser",
    email: "demo-advertiser@taploop.local",
  },
  advertiserTwo: {
    userId: "demo-advertiser-2",
    email: "demo-advertiser-2@taploop.local",
  },
  publisher: {
    userId: "demo-publisher",
    email: "demo-publisher@taploop.local",
  },
  publisherTwo: {
    userId: "demo-publisher-2",
    email: "demo-publisher-2@taploop.local",
  },
  admin: {
    userId: "demo-admin",
    email: "demo-admin@taploop.local",
  },
};

function cleanupProcess(child) {
  if (!child || child.killed) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    return;
  }
  child.kill("SIGTERM");
}

async function waitForHealth() {
  const startedAt = Date.now();
  let lastError = null;
  while (Date.now() - startedAt < 45000) {
    try {
      const response = await fetch(`${BASE_URL}/health`);
      if (response.ok) return;
    } catch (error) {
      lastError = error;
    }
    await delay(750);
  }
  throw new Error(`Hub worker did not become healthy in time. ${lastError ? String(lastError) : ""}`.trim());
}

async function request(path, { method = "GET", body, user, internal = false, redirect = "follow" } = {}) {
  const headers = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (internal) {
    headers["x-hub-service-token"] = HUB_SERVICE_TOKEN;
  }

  if (user) {
    headers["x-taploop-user-id"] = user.userId;
    headers["x-taploop-user-email"] = user.email;
    headers["x-taploop-workspace-id"] = "hub-smoke-tests";
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect,
  });

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : await response.text();
  return { response, payload };
}

function assertOk(result, label) {
  assert.equal(result.response.ok, true, `${label} failed with ${result.response.status}: ${JSON.stringify(result.payload)}`);
  if (result.payload && typeof result.payload === "object" && "ok" in result.payload) {
    assert.equal(result.payload.ok, true, `${label} returned ok=false`);
    return result.payload.data;
  }
  return result.payload;
}

async function run() {
  const devVarsPath = path.join(process.cwd(), ".dev.vars");
  fs.writeFileSync(devVarsPath, `HUB_SERVICE_TOKEN="${HUB_SERVICE_TOKEN}"\n`);
  const wrangler = process.platform === "win32"
    ? spawn(`"${path.join(process.cwd(), "node_modules", ".bin", "wrangler.cmd")}" dev --local --port ${PORT} --host 127.0.0.1`, [], {
        cwd: process.cwd(),
        stdio: ["ignore", "pipe", "pipe"],
        shell: true,
        env: {
          ...process.env,
          HUB_SERVICE_TOKEN,
          CI: "1",
        },
      })
    : spawn(path.join(process.cwd(), "node_modules", ".bin", "wrangler"), ["dev", "--local", "--port", String(PORT), "--host", "127.0.0.1"], {
        cwd: process.cwd(),
        stdio: ["ignore", "pipe", "pipe"],
        env: {
          ...process.env,
          HUB_SERVICE_TOKEN,
          CI: "1",
        },
      });

  let logs = "";
  wrangler.stdout.on("data", (chunk) => {
    logs += chunk.toString();
  });
  wrangler.stderr.on("data", (chunk) => {
    logs += chunk.toString();
  });

  try {
    await waitForHealth();

    const overview = assertOk(await request("/v1/hub/overview"), "overview");
    assert.ok(overview.counts.channels >= 1, "overview should expose seeded intelligence channels");

    const publicSummary = assertOk(await request("/v1/hub/network-summary"), "network summary public");
    assert.equal(publicSummary.mine, undefined, "public summary must not expose workspace-private data");

    const privateSummary = assertOk(await request("/v1/hub/network-summary", { internal: true, user: users.publisher }), "network summary internal");
    assert.equal(privateSummary.mine.channels >= 0, true, "internal summary should expose mine");

    const activity = assertOk(await request("/v1/hub/activity-feed"), "activity feed");
    assert.ok(activity.length >= 1, "activity feed should contain seed events");

    const intelligenceChannels = assertOk(await request("/v1/hub/intelligence/channels?q=AI"), "intelligence channels");
    assert.ok(intelligenceChannels.some((channel) => channel.channelId === "hubch_ai_founders"), "intelligence search should return seeded channel");

    const intelligenceDetail = assertOk(await request("/v1/hub/intelligence/channels/hubch_ai_founders"), "intelligence detail");
    assert.equal(intelligenceDetail.channel.channelId, "hubch_ai_founders");

    const comparables = assertOk(await request("/v1/hub/intelligence/channels/hubch_ai_founders/comparables"), "intelligence comparables");
    assert.ok(comparables.length >= 1, "comparables should be present");

    const posts = assertOk(await request("/v1/hub/intelligence/posts/search?q=ClickUp"), "post search");
    assert.ok(posts.length >= 1, "post search should return results");

    const ads = assertOk(await request("/v1/hub/intelligence/ads/search?q=ClickUp"), "ads search");
    assert.ok(ads.every((item) => item.post_kind === "ad"), "ad search should be limited to ads");

    const advertisers = assertOk(await request("/v1/hub/intelligence/advertisers"), "advertiser rankings");
    assert.ok(advertisers.some((row) => row.advertiserName === "ClickUp"), "ClickUp should exist in advertiser rankings");

    const advertiserProfile = assertOk(await request("/v1/hub/intelligence/advertisers/clickup"), "advertiser profile");
    assert.equal(advertiserProfile.advertiserName, "ClickUp");

    const channelRankings = assertOk(await request("/v1/hub/intelligence/rankings/channels"), "channel rankings");
    assert.ok(channelRankings.length >= 1);

    const advertiserRankings = assertOk(await request("/v1/hub/intelligence/rankings/advertisers"), "advertiser rankings endpoint");
    assert.ok(advertiserRankings.length >= 1);

    const watch = assertOk(await request("/v1/hub/intelligence/watches", {
      method: "POST",
      internal: true,
      user: users.advertiser,
      body: { name: "clickup watch", query: "ClickUp", event_type: "keyword" },
    }), "create watch");
    assert.ok(watch.id, "watch should have an id");

    const watchEvents = assertOk(await request("/v1/hub/intelligence/events"), "watch events");
    assert.ok(Array.isArray(watchEvents), "watch events should be an array");

    const listings = assertOk(await request("/v1/hub/placements/listings"), "placement listings");
    assert.ok(listings.some((listing) => listing.id === "hub_listing_demo_main"), "seed listing missing");

    const listingDetail = assertOk(await request("/v1/hub/placements/listings/hub_listing_demo_main"), "placement listing detail");
    assert.ok(Array.isArray(listingDetail.packages) && listingDetail.packages.length >= 1, "listing detail should include packages");

    const offers = assertOk(await request("/v1/hub/cpa/offers"), "cpa offers");
    assert.ok(offers.some((offer) => offer.id === "hub_offer_clickup_paid"), "seed offer missing");

    const offerDetail = assertOk(await request("/v1/hub/cpa/offers/hub_offer_clickup_paid"), "cpa offer detail");
    assert.equal(offerDetail.id, "hub_offer_clickup_paid");

    const redirectResult = await request("/v1/hub/tracking/redirect/clickup-growth", { redirect: "manual" });
    assert.equal(redirectResult.response.status, 302, "tracking redirect should return 302");
    assert.ok(String(redirectResult.response.headers.get("location") || "").includes("clickup.com"), "tracking redirect should point to destination");

    const rewardConversion = assertOk(await request("/v1/hub/tracking/reward/clickup-growth", {
      method: "POST",
      body: { event_type: "rewarded_action", payout_amount: 9 },
    }), "reward conversion");
    assert.ok(rewardConversion.id, "reward conversion should create a conversion");

    const postbackConversion = assertOk(await request("/v1/hub/conversions/postback/hub_offer_clickup_paid", {
      method: "POST",
      body: { event_type: "paid_upgrade", payout_amount: 10, external_ref: "smoke-postback-1" },
    }), "postback conversion");
    assert.ok(postbackConversion.id, "postback should create a conversion");

    const publisherChannels = assertOk(await request("/v1/hub/channels", { internal: true, user: users.publisher }), "publisher channels");
    assert.ok(publisherChannels.some((channel) => channel.verificationStatus === "verified"), "seed verified channel missing");

    const createdChannel = assertOk(await request("/v1/hub/channels", {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: {
        username: "mockgrowthchannel",
        title: "Mock Growth Channel",
        bot_username: "taploopfrontdoorbot",
        audience_tracking_enabled: true,
        placements_enabled: true,
        cpa_enabled: true,
      },
    }), "create channel");
    assert.equal(createdChannel.channel.title, "Mock Growth Channel");

    const linkedChannel = assertOk(await request(`/v1/hub/channels/${createdChannel.channel.id}/link-telegram-admin`, {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: { telegram_admin_id: "99887766" },
    }), "link telegram admin");
    assert.equal(linkedChannel.channel.linkedTelegramAdminId, "99887766");

    const recheckedChannel = assertOk(await request("/v1/hub/channels/hub_verified_demo_channel/recheck", {
      method: "POST",
      internal: true,
      user: users.publisher,
    }), "recheck channel");
    assert.equal(recheckedChannel.channel.verificationStatus, "pending_challenge");

    const startedVerification = assertOk(await request("/v1/hub/channels/hub_verified_demo_channel/verify/start", {
      method: "POST",
      internal: true,
      user: users.publisher,
    }), "start channel verification");
    assert.ok(startedVerification.verification_code.startsWith("TAPLOOP-"));

    const checkedVerification = assertOk(await request("/v1/hub/channels/hub_verified_demo_channel/verify/check", {
      method: "POST",
      internal: true,
      user: users.publisher,
    }), "check channel verification");
    assert.equal(checkedVerification.verified, true);

    const updatedProducts = assertOk(await request("/v1/hub/channels/hub_verified_demo_channel/products", {
      method: "PATCH",
      internal: true,
      user: users.publisher,
      body: {
        placements_enabled: true,
        cpa_enabled: true,
        audience_tracking_enabled: true,
        automation_enabled: true,
      },
    }), "update channel products");
    assert.equal(updatedProducts.channel.automationEnabled, true);

    const audienceSummary = assertOk(await request("/v1/hub/channels/hub_verified_demo_channel/audience-summary", {
      internal: true,
      user: users.publisher,
    }), "audience summary");
    assert.ok(audienceSummary.observedContacts >= 1);

    const audienceEvents = assertOk(await request("/v1/hub/channels/hub_verified_demo_channel/audience-events", {
      internal: true,
      user: users.publisher,
    }), "audience events");
    assert.ok(audienceEvents.length >= 1);

    const publisherDashboard = assertOk(await request("/v1/hub/cpa/publisher-dashboard", { internal: true, user: users.publisher }), "publisher dashboard");
    assert.ok(publisherDashboard.wallet.balance >= 0);

    const advertiserDashboard = assertOk(await request("/v1/hub/cpa/advertiser-dashboard", { internal: true, user: users.advertiser }), "advertiser dashboard");
    assert.ok(advertiserDashboard.wallet.balance >= 0);

    const createdListing = assertOk(await request("/v1/hub/placements/listings", {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: {
        channel_id: "hub_verified_demo_channel",
        title: "Smoke Listing",
        description: "Listing created by smoke test",
        status: "live",
        price_from: 275,
        formats: ["24h_post"],
        brand_safety: ["saas"],
      },
    }), "create placement listing");
    assert.equal(createdListing.title, "Smoke Listing");

    const listingWithPackage = assertOk(await request(`/v1/hub/placements/listings/${createdListing.id}/packages`, {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: {
        title: "Smoke 24h Post",
        placement_type: "24h_post",
        price: 275,
        turnaround_hours: 24,
        slot_count: 1,
      },
    }), "create placement package");
    assert.ok(listingWithPackage.packages.length >= 1);

    const createdOrder = assertOk(await request("/v1/hub/placements/orders", {
      method: "POST",
      internal: true,
      user: users.advertiser,
      body: {
        listing_id: createdListing.id,
        package_id: listingWithPackage.packages[0].id,
        creative_brief: "Smoke-test direct placement order",
      },
    }), "create placement order");
    assert.ok(createdOrder.id);

    const orderDetail = assertOk(await request(`/v1/hub/placements/orders/${createdOrder.id}`, {
      internal: true,
      user: users.advertiser,
    }), "placement order detail");
    assert.equal(orderDetail.id, createdOrder.id);

    const counteredOrder = assertOk(await request(`/v1/hub/placements/orders/${createdOrder.id}/counter`, {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: { status: "countered", counter_amount: 260, note: "Can do a lighter slot." },
    }), "counter order");
    assert.equal(counteredOrder.status, "countered");

    const creativeOrder = assertOk(await request(`/v1/hub/placements/orders/${createdOrder.id}/creative`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
      body: { headline: "Run this creative", cta: "Start trial" },
    }), "submit creative");
    assert.equal(creativeOrder.status, "creative_submitted");

    const verifiedOrder = assertOk(await request(`/v1/hub/placements/orders/${createdOrder.id}/verify-publication`, {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: { publication_url: "https://t.me/aifoundersdaily/1300", proof_type: "manual_link_check" },
    }), "verify publication");
    assert.equal(verifiedOrder.status, "verified");

    const reviewedOrder = assertOk(await request(`/v1/hub/placements/orders/${createdOrder.id}/review`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
      body: { rating: 5, note: "Smoke test review." },
    }), "review order");
    assert.ok(reviewedOrder.review);

    const orderDispute = assertOk(await request(`/v1/hub/placements/orders/${createdOrder.id}/dispute`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
      body: { reason: "Smoke test dispute creation" },
    }), "open placement dispute");
    assert.equal(orderDispute.entity_type, "placement_order");

    const deals = assertOk(await request("/v1/hub/deals", { internal: true, user: users.advertiser }), "list deals");
    assert.ok(deals.length >= 1);

    const dealDetail = assertOk(await request(`/v1/hub/deals/${createdOrder.id}`, { internal: true, user: users.advertiser }), "deal detail");
    assert.equal(dealDetail.id, createdOrder.id);

    const dealMessage = assertOk(await request(`/v1/hub/deals/${createdOrder.id}/messages`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
      body: { body: "Smoke test negotiation note." },
    }), "deal message");
    assert.ok(Array.isArray(dealMessage.messages) && dealMessage.messages.length >= 1);

    const updatedDeal = assertOk(await request(`/v1/hub/deals/${createdOrder.id}`, {
      method: "PATCH",
      internal: true,
      user: users.advertiser,
      body: { status: "accepted" },
    }), "update deal");
    assert.equal(updatedDeal.status, "accepted");

    const closedDeal = assertOk(await request(`/v1/hub/deals/${createdOrder.id}/close`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
    }), "close deal");
    assert.equal(closedDeal.status, "completed");

    const createdOffer = assertOk(await request("/v1/hub/cpa/offers", {
      method: "POST",
      internal: true,
      user: users.advertiser,
      body: {
        advertiser_name: "Taploop Smoke",
        title: "Smoke Paid Upgrade",
        description: "Offer created by smoke tests.",
        event_type: "paid_upgrade",
        payout_amount: 11,
        caps: { daily: 25, total: 500 },
        eligibility: { min_quality_score: 55 },
      },
    }), "create offer");
    assert.ok(createdOffer.id);

    const updatedOffer = assertOk(await request(`/v1/hub/cpa/offers/${createdOffer.id}`, {
      method: "PATCH",
      internal: true,
      user: users.advertiser,
      body: { description: "Updated smoke description.", payout_amount: 12 },
    }), "update offer");
    assert.equal(updatedOffer.title, "Smoke Paid Upgrade");

    const publishedOffer = assertOk(await request(`/v1/hub/cpa/offers/${createdOffer.id}/publish`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
    }), "publish offer");
    assert.equal(publishedOffer.status, "live");

    const pausedOffer = assertOk(await request(`/v1/hub/cpa/offers/${createdOffer.id}/pause`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
    }), "pause offer");
    assert.equal(pausedOffer.status, "paused");

    const joinedOffer = assertOk(await request(`/v1/hub/cpa/offers/${createdOffer.id}/join`, {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: { channel_id: "hub_verified_demo_channel", notes: "Smoke join" },
    }), "join cpa offer");
    assert.ok(joinedOffer.id);

    const joins = assertOk(await request("/v1/hub/cpa/joins", { internal: true, user: users.publisher }), "list joins");
    assert.ok(joins.length >= 1);

    const joinDetail = assertOk(await request(`/v1/hub/cpa/joins/${joinedOffer.id}`, { internal: true, user: users.publisher }), "join detail");
    assert.equal(joinDetail.id, joinedOffer.id);

    const pausedJoin = assertOk(await request(`/v1/hub/cpa/joins/${joinedOffer.id}/pause`, {
      method: "POST",
      internal: true,
      user: users.publisher,
    }), "pause join");
    assert.equal(pausedJoin.status, "paused");

    const resumedJoin = assertOk(await request(`/v1/hub/cpa/joins/${joinedOffer.id}/resume`, {
      method: "POST",
      internal: true,
      user: users.publisher,
    }), "resume join");
    assert.equal(resumedJoin.status, "active");

    const trackingLink = assertOk(await request("/v1/hub/cpa/links", {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: { join_id: joinedOffer.id, destination_url: "https://example.com/smoke-offer" },
    }), "create tracking link");
    assert.ok(trackingLink.tracking_slug);

    const promoCode = assertOk(await request("/v1/hub/cpa/promo-codes", {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: { join_id: joinedOffer.id, code: "SMOKE10" },
    }), "create promo code");
    assert.equal(promoCode.code, "SMOKE10");

    const manualConversion = assertOk(await request("/v1/hub/conversions/manual", {
      method: "POST",
      internal: true,
      user: users.advertiser,
      body: {
        offer_id: createdOffer.id,
        join_id: joinedOffer.id,
        tracking_link_id: trackingLink.id,
        event_type: "paid_upgrade",
        payout_amount: 12,
        external_ref: "smoke-manual-1",
        evidence: { verifiedBy: "manual_review" },
      },
    }), "manual conversion");
    assert.ok(manualConversion.id);

    const advertiserConversions = assertOk(await request("/v1/hub/conversions", { internal: true, user: users.advertiser }), "advertiser conversions");
    assert.ok(advertiserConversions.length >= 1);

    const approvedConversion = assertOk(await request(`/v1/hub/conversions/${manualConversion.id}/approve`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
    }), "approve conversion");
    assert.equal(approvedConversion.status, "approved");

    const rejectedConversion = assertOk(await request(`/v1/hub/conversions/${manualConversion.id}/reject`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
    }), "reject conversion");
    assert.equal(rejectedConversion.status, "rejected");

    const conversionDispute = assertOk(await request(`/v1/hub/conversions/${manualConversion.id}/dispute`, {
      method: "POST",
      internal: true,
      user: users.advertiser,
      body: { reason: "Smoke conversion dispute" },
    }), "conversion dispute");
    assert.equal(conversionDispute.entity_type, "conversion");

    const wallet = assertOk(await request("/v1/hub/wallets/me", { internal: true, user: users.publisher }), "get wallet");
    assert.ok(wallet.wallet.balance >= 0);

    const depositedWallet = assertOk(await request("/v1/hub/wallets/deposit", {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: { amount: 50 },
    }), "wallet deposit");
    assert.ok(depositedWallet.wallet.balance >= wallet.wallet.balance);

    const settlements = assertOk(await request("/v1/hub/settlements", { internal: true, user: users.publisher }), "list settlements");
    assert.ok(settlements.length >= 1);

    const releasedSettlement = assertOk(await request("/v1/hub/settlements/hub_conv_framer_held/release", {
      method: "POST",
      internal: true,
      user: users.admin,
    }), "release settlement");
    assert.equal(releasedSettlement.status, "released");

    const refundedSettlement = assertOk(await request("/v1/hub/settlements/hub_conv_framer_held/refund", {
      method: "POST",
      internal: true,
      user: users.admin,
    }), "refund settlement");
    assert.equal(refundedSettlement.status, "reversed");

    const payoutRequest = assertOk(await request("/v1/hub/payouts/request", {
      method: "POST",
      internal: true,
      user: users.publisher,
      body: { amount: 25 },
    }), "request payout");
    assert.ok(payoutRequest.wallet.balance <= depositedWallet.wallet.balance);

    const moderation = assertOk(await request("/v1/hub/admin/moderation", { internal: true, user: users.admin }), "admin moderation");
    assert.ok(moderation.channels.length >= 1);

    const approvedModeration = assertOk(await request("/v1/hub/admin/moderation/hub_pending_moderation_channel/approve", {
      method: "POST",
      internal: true,
      user: users.admin,
      body: { entity_type: "channel" },
    }), "approve moderation");
    assert.equal(approvedModeration.ok, true);

    const rejectedModeration = assertOk(await request(`/v1/hub/admin/moderation/${createdOffer.id}/reject`, {
      method: "POST",
      internal: true,
      user: users.admin,
      body: { entity_type: "cpa_offer" },
    }), "reject moderation");
    assert.equal(rejectedModeration.ok, true);

    const fraud = assertOk(await request("/v1/hub/admin/fraud", { internal: true, user: users.admin }), "admin fraud");
    assert.ok(fraud.length >= 1);

    const resolvedFraud = assertOk(await request("/v1/hub/admin/fraud/hub_conv_clickup_disputed/resolve", {
      method: "POST",
      internal: true,
      user: users.admin,
    }), "resolve fraud");
    assert.equal(resolvedFraud.ok, true);

    const disputes = assertOk(await request("/v1/hub/admin/disputes", { internal: true, user: users.admin }), "admin disputes");
    assert.ok(disputes.length >= 1);

    const resolvedDispute = assertOk(await request("/v1/hub/admin/disputes/hub_dispute_placement_open/resolve", {
      method: "POST",
      internal: true,
      user: users.admin,
      body: { resolution: "resolved", note: "Smoke test resolution" },
    }), "resolve dispute");
    assert.equal(resolvedDispute.status, "resolved");

    const adminWallets = assertOk(await request("/v1/hub/admin/wallets", { internal: true, user: users.admin }), "admin wallets");
    assert.ok(adminWallets.length >= 1);

    const adjustedWallet = assertOk(await request(`/v1/hub/admin/wallets/${adminWallets[0].id}/adjust`, {
      method: "POST",
      internal: true,
      user: users.admin,
      body: { amount: 15, memo: "Smoke test credit" },
    }), "adjust wallet");
    assert.ok(Number(adjustedWallet.balance) >= 0);

    const audit = assertOk(await request("/v1/hub/admin/audit", { internal: true, user: users.admin }), "admin audit");
    assert.ok(audit.length >= 1);

    console.log("Taploop Hub smoke tests passed.");
  } catch (error) {
    console.error(logs);
    throw error;
  } finally {
    cleanupProcess(wrangler);
    try {
      fs.unlinkSync(devVarsPath);
    } catch {}
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
