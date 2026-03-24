export interface Env {
  DB: D1Database;
  HUB_SERVICE_TOKEN: string;
  DEFAULT_CURRENCY?: string;
}

export interface HubUserContext {
  userId: string;
  email?: string | null;
  workspaceId?: string | null;
}

export interface HubRequestContext {
  user: HubUserContext | null;
  isInternal: boolean;
}

export interface JsonRecord {
  [key: string]: unknown;
}
