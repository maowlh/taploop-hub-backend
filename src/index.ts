import {
  addPlacementOrderReview,
  adjustWallet,
  approveModeration,
  checkChannelVerification,
  createChannel,
  createConversionFromPostback,
  createDealMessage,
  createManualConversion,
  createPlacementListing,
  createPlacementOrder,
  createPlacementPackage,
  createPromoCode,
  createRewardEvent,
  createTrackingLink,
  createCpaOffer,
  depositWallet,
  ensureHubSchema,
  ensureHubSeedData,
  getActivityFeed,
  getAdvertiserProfile,
  getAdminDisputes,
  getAdminFraud,
  getAdminModeration,
  getAdminWallets,
  getAdvertiserDashboard,
  getAudit,
  getChannelAudienceEvents,
  getChannelAudienceSummary,
  getChannelDetail,
  getComparableChannels,
  getCpaJoin,
  getCpaOffer,
  getDealThread,
  getIntelligenceChannel,
  getNetworkSummary,
  getOverview,
  getPlacementListing,
  getPlacementOrder,
  getPublisherDashboard,
  getWallet,
  joinCpaOffer,
  linkChannelAdmin,
  listAdvertiserRankings,
  listChannelRankings,
  listChannels,
  listConversions,
  listCpaJoins,
  listCpaOffers,
  listDeals,
  listPlacementListings,
  listPlacementOrders,
  listSettlements,
  listWatchEvents,
  openDispute,
  publishCpaOffer,
  recheckChannel,
  refundSettlement,
  releaseSettlement,
  requestPayout,
  resolveDispute,
  resolveFraud,
  searchIntelligenceChannels,
  searchIntelligencePosts,
  setCpaJoinStatus,
  startChannelVerification,
  updateChannelProducts,
  updateConversionStatus,
  updateCpaOffer,
  updatePlacementListing,
  updatePlacementOrderStatus,
  upsertWatchlist,
} from "./db";
import type { Env } from "./types";
import {
  corsHeaders,
  errorResponse,
  getRequestContext,
  isPublicPath,
  jsonResponse,
  normalizePath,
  readJson,
  redirectResponse,
  requireInternal,
  requireUser,
} from "./utils";

let schemaReady: Promise<void> | null = null;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (!schemaReady) {
      schemaReady = (async () => {
        await ensureHubSchema(env.DB);
        await ensureHubSeedData(env.DB);
      })();
    }
    await schemaReady;

    const url = new URL(request.url);
    const pathname = normalizePath(url.pathname);

    if (pathname === "/health") {
      return jsonResponse({ ok: true, service: "taploop-hub-worker" });
    }

    const ctx = getRequestContext(request, env.HUB_SERVICE_TOKEN);
    const isPublic = isPublicPath(pathname);
    if (!isPublic) {
      const internalError = requireInternal(ctx);
      if (internalError) return internalError;
    }

    try {
      return await routeRequest(request, env, url, pathname, ctx);
    } catch (error) {
      console.error("taploop-hub-worker error", error);
      return errorResponse(error instanceof Error ? error.message : "Internal error", "INTERNAL", 500);
    }
  },
};

async function routeRequest(request: Request, env: Env, url: URL, pathname: string, ctx: ReturnType<typeof getRequestContext>): Promise<Response> {
  const seg = (index: number) => decodeURIComponent(pathname.split("/").filter(Boolean)[index] || "");
  if (request.method === "GET" && pathname === "/v1/hub/overview") {
    return jsonResponse({ ok: true, data: await getOverview(env.DB) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/network-summary") {
    return jsonResponse({ ok: true, data: await getNetworkSummary(env.DB, ctx.isInternal ? (ctx.user?.userId || null) : null) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/activity-feed") {
    return jsonResponse({ ok: true, data: await getActivityFeed(env.DB) });
  }

  if (request.method === "GET" && pathname === "/v1/hub/intelligence/overview") {
    return jsonResponse({ ok: true, data: await getOverview(env.DB) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/intelligence/channels") {
    return jsonResponse({ ok: true, data: await searchIntelligenceChannels(env.DB, {
      search: url.searchParams.get("q"),
      category: url.searchParams.get("category"),
      country: url.searchParams.get("country"),
      language: url.searchParams.get("language"),
      limit: Number(url.searchParams.get("limit") || 24),
    }) });
  }
  if (request.method === "GET" && pathname.startsWith("/v1/hub/intelligence/channels/") && pathname.endsWith("/comparables")) {
    const id = seg(4);
    return jsonResponse({ ok: true, data: await getComparableChannels(env.DB, id) });
  }
  if (request.method === "GET" && pathname.startsWith("/v1/hub/intelligence/channels/")) {
    const id = seg(4);
    const data = await getIntelligenceChannel(env.DB, id);
    if (!data) return errorResponse("Channel not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "GET" && pathname === "/v1/hub/intelligence/posts/search") {
    return jsonResponse({ ok: true, data: await searchIntelligencePosts(env.DB, { q: url.searchParams.get("q"), type: url.searchParams.get("type"), limit: Number(url.searchParams.get("limit") || 25) }) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/intelligence/ads/search") {
    return jsonResponse({ ok: true, data: await searchIntelligencePosts(env.DB, { q: url.searchParams.get("q"), type: "ad", limit: Number(url.searchParams.get("limit") || 25) }) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/intelligence/advertisers") {
    return jsonResponse({ ok: true, data: await listAdvertiserRankings(env.DB) });
  }
  if (request.method === "GET" && pathname.startsWith("/v1/hub/intelligence/advertisers/")) {
    const advertiserId = seg(4);
    const data = await getAdvertiserProfile(env.DB, advertiserId);
    if (!data) return errorResponse("Advertiser not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "GET" && pathname === "/v1/hub/intelligence/rankings/channels") {
    return jsonResponse({ ok: true, data: await listChannelRankings(env.DB) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/intelligence/rankings/advertisers") {
    return jsonResponse({ ok: true, data: await listAdvertiserRankings(env.DB) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/intelligence/events") {
    return jsonResponse({ ok: true, data: await listWatchEvents(env.DB) });
  }
  if (request.method === "POST" && pathname === "/v1/hub/intelligence/watches") {
    const authError = requireUser(ctx);
    if (authError) return authError;
    return jsonResponse({ ok: true, data: await upsertWatchlist(env.DB, ctx.user!.userId, await readJson(request)) });
  }

  if (request.method === "GET" && pathname === "/v1/hub/placements/listings") {
    return jsonResponse({ ok: true, data: await listPlacementListings(env.DB) });
  }
  if (request.method === "GET" && pathname.startsWith("/v1/hub/placements/listings/")) {
    const listingId = seg(4);
    const data = await getPlacementListing(env.DB, listingId);
    if (!data) return errorResponse("Listing not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "GET" && pathname === "/v1/hub/cpa/offers") {
    return jsonResponse({ ok: true, data: await listCpaOffers(env.DB) });
  }
  if (request.method === "GET" && pathname.startsWith("/v1/hub/cpa/offers/")) {
    const offerId = seg(4);
    const data = await getCpaOffer(env.DB, offerId);
    if (!data) return errorResponse("Offer not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }

  if (request.method === "GET" && pathname.startsWith("/v1/hub/tracking/redirect/")) {
    const linkId = seg(4);
    const match = await env.DB.prepare("SELECT destination_url FROM hub_cpa_links WHERE id = ? OR tracking_slug = ? LIMIT 1").bind(linkId, linkId).first<{ destination_url: string }>();
    if (!match?.destination_url) return errorResponse("Tracking link not found", "NOT_FOUND", 404);
    return redirectResponse(match.destination_url);
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/tracking/reward/")) {
    const linkId = seg(4);
    const data = await createRewardEvent(env.DB, linkId, await readJson(request));
    if (!data) return errorResponse("Reward target not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/conversions/postback/")) {
    const offerId = seg(4);
    const data = await createConversionFromPostback(env.DB, offerId, await readJson(request));
    if (!data) return errorResponse("Offer not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }

  const authError = requireUser(ctx);
  if (authError) return authError;
  const user = ctx.user!;

  if (request.method === "GET" && pathname === "/v1/hub/channels") return jsonResponse({ ok: true, data: await listChannels(env.DB, user.userId) });
  if (request.method === "POST" && pathname === "/v1/hub/channels") {
    const data = await createChannel(env.DB, user, await readJson(request));
    if (!data) return errorResponse("Unable to create channel", "CHANNEL_CREATE_FAILED", 400);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "GET" && pathname.startsWith("/v1/hub/channels/") && !pathname.endsWith("/audience-summary") && !pathname.endsWith("/audience-events") && !pathname.endsWith("/recheck") && !pathname.endsWith("/verify/start") && !pathname.endsWith("/verify/check") && !pathname.endsWith("/link-telegram-admin") && !pathname.endsWith("/products")) {
    const channelId = seg(3);
    const data = await getChannelDetail(env.DB, user.userId, channelId);
    if (!data) return errorResponse("Channel not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.endsWith("/recheck")) return jsonResponse({ ok: true, data: await recheckChannel(env.DB, user, seg(3)) });
  if (request.method === "POST" && pathname.endsWith("/verify/start")) return jsonResponse({ ok: true, data: await startChannelVerification(env.DB, user, seg(3)) });
  if (request.method === "POST" && pathname.endsWith("/verify/check")) return jsonResponse({ ok: true, data: await checkChannelVerification(env.DB, user, seg(3)) });
  if (request.method === "POST" && pathname.endsWith("/link-telegram-admin")) {
    const body = await readJson<Record<string, unknown>>(request);
    return jsonResponse({ ok: true, data: await linkChannelAdmin(env.DB, user, seg(3), String(body.telegram_admin_id || "")) });
  }
  if (request.method === "PATCH" && pathname.endsWith("/products")) return jsonResponse({ ok: true, data: await updateChannelProducts(env.DB, user, seg(3), await readJson(request)) });
  if (request.method === "GET" && pathname.endsWith("/audience-summary")) return jsonResponse({ ok: true, data: await getChannelAudienceSummary(env.DB, user.userId, seg(3)) });
  if (request.method === "GET" && pathname.endsWith("/audience-events")) return jsonResponse({ ok: true, data: await getChannelAudienceEvents(env.DB, user.userId, seg(3)) });

  if (request.method === "POST" && pathname === "/v1/hub/placements/listings") {
    const data = await createPlacementListing(env.DB, user, await readJson(request));
    if (!data) return errorResponse("Listing requires a verified owned channel", "LISTING_CREATE_FAILED", 400);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "PATCH" && pathname.startsWith("/v1/hub/placements/listings/")) {
    const data = await updatePlacementListing(env.DB, user, seg(4), await readJson(request));
    if (!data) return errorResponse("Listing not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/placements/listings/") && pathname.endsWith("/packages")) {
    const data = await createPlacementPackage(env.DB, user, seg(4), await readJson(request));
    if (!data) return errorResponse("Listing not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }

  if (request.method === "GET" && pathname === "/v1/hub/placements/orders") return jsonResponse({ ok: true, data: await listPlacementOrders(env.DB, user.userId) });
  if (request.method === "POST" && pathname === "/v1/hub/placements/orders") {
    const data = await createPlacementOrder(env.DB, user, await readJson(request));
    if (!data) return errorResponse("Listing not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "GET" && pathname.startsWith("/v1/hub/placements/orders/")) {
    const data = await getPlacementOrder(env.DB, user.userId, seg(4));
    if (!data) return errorResponse("Order not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/placements/orders/") && pathname.endsWith("/counter")) {
    const body = await readJson<Record<string, unknown>>(request);
    const data = await updatePlacementOrderStatus(env.DB, user, seg(4), {
      status: body.status || "countered",
      counter_amount: body.counter_amount,
      agreed_amount: body.agreed_amount,
      proof: { note: body.note || null, kind: "counter" },
    });
    if (!data) return errorResponse("Order not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/placements/orders/") && pathname.endsWith("/creative")) {
    const body = await readJson<Record<string, unknown>>(request);
    const data = await updatePlacementOrderStatus(env.DB, user, seg(4), {
      status: body.status || "creative_submitted",
      proof: { creative: body, updatedAt: new Date().toISOString() },
    });
    if (!data) return errorResponse("Order not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/placements/orders/") && pathname.endsWith("/verify-publication")) {
    const body = await readJson<Record<string, unknown>>(request);
    const data = await updatePlacementOrderStatus(env.DB, user, seg(4), {
      status: body.status || "verified",
      publication_url: body.publication_url,
      proof: body,
    });
    if (!data) return errorResponse("Order not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "PATCH" && pathname.startsWith("/v1/hub/placements/orders/")) {
    const data = await updatePlacementOrderStatus(env.DB, user, seg(4), await readJson(request));
    if (!data) return errorResponse("Order not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/placements/orders/") && pathname.endsWith("/review")) {
    const data = await addPlacementOrderReview(env.DB, user, seg(4), await readJson(request));
    if (!data) return errorResponse("Order not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/placements/orders/") && pathname.endsWith("/dispute")) return jsonResponse({ ok: true, data: await openDispute(env.DB, user, "placement_order", seg(4), await readJson(request)) });

  if (request.method === "GET" && pathname === "/v1/hub/deals") return jsonResponse({ ok: true, data: await listDeals(env.DB, user.userId) });
  if (request.method === "POST" && pathname === "/v1/hub/deals") {
    const data = await createPlacementOrder(env.DB, user, await readJson(request));
    if (!data) return errorResponse("Listing not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "GET" && pathname.startsWith("/v1/hub/deals/")) {
    const data = await getDealThread(env.DB, user.userId, seg(3));
    if (!data) return errorResponse("Deal not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/deals/") && pathname.endsWith("/messages")) {
    const data = await createDealMessage(env.DB, user, seg(3), await readJson(request));
    if (!data) return errorResponse("Deal not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "PATCH" && pathname.startsWith("/v1/hub/deals/")) {
    const data = await updatePlacementOrderStatus(env.DB, user, seg(3), await readJson(request));
    if (!data) return errorResponse("Deal not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/deals/") && pathname.endsWith("/close")) {
    const data = await updatePlacementOrderStatus(env.DB, user, seg(3), { status: "completed" });
    if (!data) return errorResponse("Deal not found", "NOT_FOUND", 404);
    return jsonResponse({ ok: true, data });
  }

  if (request.method === "POST" && pathname === "/v1/hub/cpa/offers") return jsonResponse({ ok: true, data: await createCpaOffer(env.DB, user, await readJson(request)) });
  if (request.method === "PATCH" && pathname.startsWith("/v1/hub/cpa/offers/")) return jsonResponse({ ok: true, data: await updateCpaOffer(env.DB, user, seg(4), await readJson(request)) });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/cpa/offers/") && pathname.endsWith("/publish")) return jsonResponse({ ok: true, data: await publishCpaOffer(env.DB, user, seg(4), "live") });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/cpa/offers/") && pathname.endsWith("/pause")) return jsonResponse({ ok: true, data: await publishCpaOffer(env.DB, user, seg(4), "paused") });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/cpa/offers/") && pathname.endsWith("/join")) return jsonResponse({ ok: true, data: await joinCpaOffer(env.DB, user, seg(4), await readJson(request)) });

  if (request.method === "GET" && pathname === "/v1/hub/cpa/joins") return jsonResponse({ ok: true, data: await listCpaJoins(env.DB, user.userId) });
  if (request.method === "GET" && pathname.startsWith("/v1/hub/cpa/joins/")) return jsonResponse({ ok: true, data: await getCpaJoin(env.DB, user.userId, seg(4)) });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/cpa/joins/") && pathname.endsWith("/pause")) return jsonResponse({ ok: true, data: await setCpaJoinStatus(env.DB, user, seg(4), "paused") });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/cpa/joins/") && pathname.endsWith("/resume")) return jsonResponse({ ok: true, data: await setCpaJoinStatus(env.DB, user, seg(4), "active") });
  if (request.method === "POST" && pathname === "/v1/hub/cpa/links") return jsonResponse({ ok: true, data: await createTrackingLink(env.DB, user, await readJson(request)) });
  if (request.method === "POST" && pathname === "/v1/hub/cpa/promo-codes") return jsonResponse({ ok: true, data: await createPromoCode(env.DB, user, await readJson(request)) });
  if (request.method === "GET" && pathname === "/v1/hub/cpa/publisher-dashboard") return jsonResponse({ ok: true, data: await getPublisherDashboard(env.DB, user.userId) });
  if (request.method === "GET" && pathname === "/v1/hub/cpa/advertiser-dashboard") return jsonResponse({ ok: true, data: await getAdvertiserDashboard(env.DB, user.userId) });

  if (request.method === "POST" && pathname === "/v1/hub/conversions/manual") return jsonResponse({ ok: true, data: await createManualConversion(env.DB, user, await readJson(request)) });
  if (request.method === "GET" && pathname === "/v1/hub/conversions") return jsonResponse({ ok: true, data: await listConversions(env.DB, user.userId) });
  if (request.method === "GET" && pathname.startsWith("/v1/hub/conversions/")) {
    const rows = await listConversions(env.DB, user.userId);
    return jsonResponse({ ok: true, data: rows.find((row: any) => row.id === seg(3)) || null });
  }
  if (request.method === "POST" && pathname.startsWith("/v1/hub/conversions/") && pathname.endsWith("/approve")) return jsonResponse({ ok: true, data: await updateConversionStatus(env.DB, user, seg(3), "approved") });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/conversions/") && pathname.endsWith("/reject")) return jsonResponse({ ok: true, data: await updateConversionStatus(env.DB, user, seg(3), "rejected") });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/conversions/") && pathname.endsWith("/dispute")) return jsonResponse({ ok: true, data: await openDispute(env.DB, user, "conversion", seg(3), await readJson(request)) });

  if (request.method === "GET" && pathname === "/v1/hub/wallets/me") return jsonResponse({ ok: true, data: await getWallet(env.DB, user.userId) });
  if (request.method === "POST" && pathname === "/v1/hub/wallets/deposit") {
    const body = await readJson<Record<string, unknown>>(request);
    return jsonResponse({ ok: true, data: await depositWallet(env.DB, user, Number(body.amount || 0)) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/settlements") return jsonResponse({ ok: true, data: await listSettlements(env.DB, user.userId) });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/settlements/") && pathname.endsWith("/release")) return jsonResponse({ ok: true, data: await releaseSettlement(env.DB, user, seg(3)) });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/settlements/") && pathname.endsWith("/refund")) return jsonResponse({ ok: true, data: await refundSettlement(env.DB, user, seg(3)) });
  if (request.method === "POST" && pathname === "/v1/hub/payouts/request") {
    const body = await readJson<Record<string, unknown>>(request);
    return jsonResponse({ ok: true, data: await requestPayout(env.DB, user, Number(body.amount || 0)) });
  }

  if (request.method === "GET" && pathname === "/v1/hub/admin/moderation") return jsonResponse({ ok: true, data: await getAdminModeration(env.DB) });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/admin/moderation/") && pathname.endsWith("/approve")) return jsonResponse({ ok: true, data: await approveModeration(env.DB, user, String((await readJson<Record<string, unknown>>(request)).entity_type || "channel"), seg(4), true) });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/admin/moderation/") && pathname.endsWith("/reject")) return jsonResponse({ ok: true, data: await approveModeration(env.DB, user, String((await readJson<Record<string, unknown>>(request)).entity_type || "channel"), seg(4), false) });
  if (request.method === "GET" && pathname === "/v1/hub/admin/fraud") return jsonResponse({ ok: true, data: await getAdminFraud(env.DB) });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/admin/fraud/") && pathname.endsWith("/resolve")) return jsonResponse({ ok: true, data: await resolveFraud(env.DB, user, seg(4)) });
  if (request.method === "GET" && pathname === "/v1/hub/admin/disputes") return jsonResponse({ ok: true, data: await getAdminDisputes(env.DB) });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/admin/disputes/") && pathname.endsWith("/resolve")) {
    const body = await readJson<Record<string, unknown>>(request);
    return jsonResponse({ ok: true, data: await resolveDispute(env.DB, user, seg(4), String(body.resolution || "resolved"), typeof body.note === "string" ? body.note : undefined) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/admin/wallets") return jsonResponse({ ok: true, data: await getAdminWallets(env.DB) });
  if (request.method === "POST" && pathname.startsWith("/v1/hub/admin/wallets/") && pathname.endsWith("/adjust")) {
    const body = await readJson<Record<string, unknown>>(request);
    return jsonResponse({ ok: true, data: await adjustWallet(env.DB, user, seg(4), Number(body.amount || 0), typeof body.memo === "string" ? body.memo : undefined) });
  }
  if (request.method === "GET" && pathname === "/v1/hub/admin/audit") return jsonResponse({ ok: true, data: await getAudit(env.DB) });

  return errorResponse("Not found", "NOT_FOUND", 404);
}

