import type { HubRequestContext } from "./types";

const PUBLIC_PATH_PREFIXES = [
  "/v1/hub/overview",
  "/v1/hub/network-summary",
  "/v1/hub/activity-feed",
  "/v1/hub/intelligence",
  "/v1/hub/placements/listings",
  "/v1/hub/cpa/offers",
  "/v1/hub/tracking/redirect",
  "/v1/hub/tracking/reward",
  "/v1/hub/conversions/postback",
];

export function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, content-type, x-hub-service-token, x-taploop-user-id, x-taploop-user-email, x-taploop-workspace-id",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  };
}

export function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders(),
      "Content-Type": "application/json",
    },
  });
}

export function textResponse(payload: string, status = 200, headers?: Record<string, string>): Response {
  return new Response(payload, {
    status,
    headers: {
      ...corsHeaders(),
      ...(headers || {}),
    },
  });
}

export function redirectResponse(url: string, status = 302): Response {
  return new Response(null, {
    status,
    headers: {
      ...corsHeaders(),
      Location: url,
    },
  });
}

export function errorResponse(message: string, code: string, status = 400): Response {
  return jsonResponse({ ok: false, error: { message, code } }, status);
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

export function normalizePath(pathname: string): string {
  return pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
}

export function toJson(value: unknown): string {
  return JSON.stringify(value ?? null);
}

export function fromJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string" || value.length === 0) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export async function readJson<T>(request: Request): Promise<T> {
  return request.json<T>();
}

export function maybeNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function maybeString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function getRequestContext(request: Request, serviceToken: string): HubRequestContext {
  const internalToken = request.headers.get("x-hub-service-token") || bearerToken(request);
  const isInternal = !!serviceToken && internalToken === serviceToken;
  const userId = request.headers.get("x-taploop-user-id");

  return {
    isInternal,
    user: userId
      ? {
          userId,
          email: request.headers.get("x-taploop-user-email"),
          workspaceId: request.headers.get("x-taploop-workspace-id"),
        }
      : null,
  };
}

export function requireInternal(ctx: HubRequestContext): Response | null {
  if (ctx.isInternal) return null;
  return errorResponse("Unauthorized", "UNAUTHORIZED", 401);
}

export function requireUser(ctx: HubRequestContext): Response | null {
  if (ctx.isInternal && ctx.user?.userId) return null;
  return errorResponse("Authenticated user context required", "AUTH_REQUIRED", 401);
}

function bearerToken(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (!auth || !auth.startsWith("Bearer ")) return null;
  return auth.slice("Bearer ".length);
}
