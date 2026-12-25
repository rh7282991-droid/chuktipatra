import { issueTokens, oauthError, oauthJson, pkceMatches, preflight, redeemCode, rotateRefresh } from "@/lib/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readForm(req: Request): Promise<Record<string, string>> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(body).map(([k, v]) => [k, typeof v === "string" ? v : ""]));
  }
  const params = new URLSearchParams(await req.text());
  return Object.fromEntries(params.entries());
}

/** Code → tokens (with PKCE), or refresh token → new tokens. */
export async function POST(req: Request) {
  const f = await readForm(req);
  const clientId = f.client_id ?? "";
  if (!clientId) return oauthError("invalid_client", "client_id is required.", 401);

  if (f.grant_type === "authorization_code") {
    if (!f.code || !f.code_verifier) return oauthError("invalid_request", "code and code_verifier are required.");
    const code = await redeemCode(f.code);
    if (!code || code.client_id !== clientId) return oauthError("invalid_grant", "The code is invalid, expired or already used.");
    if (f.redirect_uri && f.redirect_uri !== code.redirect_uri) return oauthError("invalid_grant", "redirect_uri does not match.");
    if (!pkceMatches(f.code_verifier, code.code_challenge)) return oauthError("invalid_grant", "PKCE verification failed.");
    try {
      return oauthJson(await issueTokens(code.db, { ownerId: code.owner_id, clientId, clientName: code.client_name, scope: code.scope }));
    } catch {
      return oauthError("server_error", "Could not issue tokens.", 500);
    }
  }

  if (f.grant_type === "refresh_token") {
    if (!f.refresh_token) return oauthError("invalid_request", "refresh_token is required.");
    const tokens = await rotateRefresh(f.refresh_token, clientId);
    return tokens ? oauthJson(tokens) : oauthError("invalid_grant", "The refresh token is invalid or expired.");
  }

  return oauthError("unsupported_grant_type", "Use authorization_code or refresh_token.");
}

export const OPTIONS = preflight;
