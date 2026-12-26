/**
 * OAuth 2.1 authorization server for the MCP endpoint (/api/mcp), following
 * the MCP authorization spec: protected-resource metadata (RFC 9728),
 * authorization-server metadata (RFC 8414), Dynamic Client Registration
 * (RFC 7591) or Client ID Metadata Documents, authorization code + PKCE (S256),
 * and rotating refresh tokens. Public clients only (no client secrets).
 */

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { publicOrigin } from "@/lib/platform";
import { firstFound, mainDb } from "@/lib/supabase/admin";
import { myAdminDb } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export const SCOPE = "mcp";
export const ACCESS_TTL_S = 60 * 60; // 1 hour
export const REFRESH_TTL_S = 60 * 60 * 24 * 60; // 60 days
export const CODE_TTL_S = 10 * 60; // 10 minutes

/** Access tokens look like `cka_<43 url-safe chars>`. */
export const ACCESS_RE = /^cka_[A-Za-z0-9_-]{43}$/;
const REFRESH_RE = /^ckr_[A-Za-z0-9_-]{43}$/;
const CODE_RE = /^ckc_[A-Za-z0-9_-]{43}$/;

export const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");
export const randomToken = (prefix: string) => `${prefix}_${randomBytes(32).toString("base64url")}`;

/** The public origin of this request. */
export const originOf = (req: Request) => publicOrigin(req.headers);

export const resourceUrl = (origin: string) => `${origin}/api/mcp`;
export const resourceMetadataUrl = (origin: string) => `${origin}/.well-known/oauth-protected-resource/api/mcp`;

export function protectedResourceMetadata(origin: string) {
  return {
    resource: resourceUrl(origin),
    authorization_servers: [origin],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "Chuktipatra",
  };
}

export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    scopes_supported: [SCOPE],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    client_id_metadata_document_supported: true,
    // Every answer we send back carries `iss`; ChatGPT then uses its one fixed callback address.
    authorization_response_iss_parameter_supported: true,
    service_documentation: origin,
  };
}

/** JSON response with the headers every OAuth endpoint wants. */
export function oauthJson(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Authorization, Content-Type, MCP-Protocol-Version",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      ...extra,
    },
  });
}
export const oauthError = (error: string, description: string, status = 400) => oauthJson({ error, error_description: description }, status);
export const preflight = () => oauthJson(null, 204);

/* ------------------------------------------------------------------ clients */

/** https anywhere; plain http only back to this machine (desktop/dev clients). */
export function validRedirectUri(uri: string): boolean {
  let u: URL;
  try {
    u = new URL(uri);
  } catch {
    return false;
  }
  if (u.hash) return false;
  if (u.protocol === "https:") return true;
  return u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
}

export interface OAuthClient {
  id: string;
  name: string;
  redirectUris: string[];
}

/** A client ID that is itself an https URL pointing at a metadata document. */
function isMetadataUrl(id: string): boolean {
  try {
    const u = new URL(id);
    if (u.protocol !== "https:" || u.pathname === "/" || u.username || u.password) return false;
    const host = u.hostname;
    // No IP literals or local names: the server fetches this URL.
    if (/^[\d.]+$/.test(host) || host.includes(":") || host === "localhost" || /\.(local|internal|localhost)$/.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

async function fetchMetadataClient(id: string): Promise<OAuthClient | null> {
  try {
    const res = await fetch(id, { redirect: "error", signal: AbortSignal.timeout(5000), headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > 20_000) return null;
    const doc = JSON.parse(text) as { client_id?: unknown; client_name?: unknown; redirect_uris?: unknown };
    if (doc.client_id !== id || !Array.isArray(doc.redirect_uris)) return null;
    const uris = doc.redirect_uris.filter((u): u is string => typeof u === "string" && validRedirectUri(u)).slice(0, 10);
    if (uris.length === 0) return null;
    const name = typeof doc.client_name === "string" && doc.client_name.trim() ? doc.client_name.trim().slice(0, 200) : new URL(id).hostname;
    return { id, name, redirectUris: uris };
  } catch {
    return null;
  }
}

export async function findClient(id: string): Promise<OAuthClient | null> {
  if (!id || id.length > 2000) return null;
  if (isMetadataUrl(id)) return fetchMetadataClient(id);
  const { data } = await mainDb().from("oauth_clients").select("id, name, redirect_uris").eq("id", id).maybeSingle();
  return data ? { id: data.id as string, name: data.name as string, redirectUris: data.redirect_uris as string[] } : null;
}

/* -------------------------------------------------------------------- PKCE */

export function pkceMatches(verifier: string, challenge: string): boolean {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const expected = Buffer.from(createHash("sha256").update(verifier, "ascii").digest("base64url"));
  const given = Buffer.from(challenge);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/* ------------------------------------------------------------------- codes */

/** For the signed-in user, in their own project. */
export async function createCode(input: {
  clientId: string;
  clientName: string;
  ownerId: string;
  redirectUri: string;
  codeChallenge: string;
  scope: string;
  resource: string;
}): Promise<string> {
  const code = randomToken("ckc");
  const admin = await myAdminDb();
  const { error } = await admin.from("oauth_codes").insert({
    code_hash: sha256(code),
    client_id: input.clientId,
    client_name: input.clientName,
    owner_id: input.ownerId,
    redirect_uri: input.redirectUri,
    code_challenge: input.codeChallenge,
    scope: input.scope,
    resource: input.resource,
    expires_at: new Date(Date.now() + CODE_TTL_S * 1000).toISOString(),
  });
  if (error) throw new Error(error.message);
  // Old codes are useless; tidy them now and then.
  if (Math.random() < 0.1)
    await admin
      .from("oauth_codes")
      .delete()
      .lt("expires_at", new Date(Date.now() - 86_400_000).toISOString());
  return code;
}

/** Marks the code used and returns it, once. */
export async function redeemCode(code: string) {
  if (!CODE_RE.test(code)) return null;
  const hit = await firstFound(async (db) => {
    const { data } = await db
      .from("oauth_codes")
      .update({ used_at: new Date().toISOString() })
      .eq("code_hash", sha256(code))
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .select("client_id, client_name, owner_id, redirect_uri, code_challenge, scope, resource")
      .maybeSingle<{
        client_id: string;
        client_name: string;
        owner_id: string;
        redirect_uri: string;
        code_challenge: string;
        scope: string;
        resource: string;
      }>();
    return data;
  });
  return hit && { ...hit.found, db: hit.db };
}

/* ------------------------------------------------------------------ tokens */

function tokenPair() {
  const access = randomToken("cka");
  const refresh = randomToken("ckr");
  const now = Date.now();
  return {
    access,
    refresh,
    row: {
      access_hash: sha256(access),
      refresh_hash: sha256(refresh),
      access_expires_at: new Date(now + ACCESS_TTL_S * 1000).toISOString(),
      refresh_expires_at: new Date(now + REFRESH_TTL_S * 1000).toISOString(),
    },
  };
}

const tokenResponse = (access: string, refresh: string, scope: string) => ({
  access_token: access,
  token_type: "Bearer",
  expires_in: ACCESS_TTL_S,
  refresh_token: refresh,
  scope: scope || SCOPE,
});

export async function issueTokens(db: SupabaseClient, input: { ownerId: string; clientId: string; clientName: string; scope: string }) {
  const { access, refresh, row } = tokenPair();
  const { error } = await db.from("oauth_tokens").insert({
    owner_id: input.ownerId,
    client_id: input.clientId,
    client_name: input.clientName,
    scope: input.scope,
    ...row,
  });
  if (error) throw new Error(error.message);
  return tokenResponse(access, refresh, input.scope);
}

/** Swaps a refresh token for a new pair (the old one stops working). */
export async function rotateRefresh(refresh: string, clientId: string) {
  if (!REFRESH_RE.test(refresh)) return null;
  const next = tokenPair();
  const hit = await firstFound(async (db) => {
    const { data } = await db
      .from("oauth_tokens")
      .update(next.row)
      .eq("refresh_hash", sha256(refresh))
      .eq("client_id", clientId)
      .gt("refresh_expires_at", new Date().toISOString())
      .select("scope")
      .maybeSingle<{ scope: string }>();
    return data;
  });
  return hit && tokenResponse(next.access, next.refresh, hit.found.scope);
}

/** Owner of a live access token, else null. */
export async function ownerFromAccessToken(token: string): Promise<{ db: SupabaseClient; ownerId: string } | null> {
  if (!ACCESS_RE.test(token)) return null;
  const hit = await firstFound(async (db) => {
    const { data } = await db
      .from("oauth_tokens")
      .select("id, owner_id, last_used_at")
      .eq("access_hash", sha256(token))
      .gt("access_expires_at", new Date().toISOString())
      .maybeSingle<{ id: string; owner_id: string; last_used_at: string | null }>();
    return data;
  });
  if (!hit) return null;
  const { db, found: data } = hit;
  if (!data.last_used_at || Date.now() - Date.parse(data.last_used_at) > 60_000) {
    await db.from("oauth_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  }
  return { db, ownerId: data.owner_id };
}
