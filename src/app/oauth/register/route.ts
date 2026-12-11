import { oauthError, oauthJson, preflight, randomToken, validRedirectUri } from "@/lib/oauth";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * RFC 7591 Dynamic Client Registration. Claude registers itself here before
 * the first "Connect"; we only keep its name and callback URLs.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return oauthError("invalid_client_metadata", "Body must be JSON.");
  }

  const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.filter((u): u is string => typeof u === "string") : [];
  if (uris.length === 0 || uris.length > 10 || !uris.every((u) => u.length <= 2000 && validRedirectUri(u))) {
    return oauthError("invalid_redirect_uri", "Give 1–10 redirect_uris using https (or http on localhost).");
  }
  const method = body.token_endpoint_auth_method ?? "none";
  if (method !== "none") {
    return oauthError("invalid_client_metadata", "Only public clients (token_endpoint_auth_method: none) are supported.");
  }
  const grants = Array.isArray(body.grant_types) ? body.grant_types : ["authorization_code", "refresh_token"];
  if (!grants.every((g) => g === "authorization_code" || g === "refresh_token")) {
    return oauthError("invalid_client_metadata", "Supported grant_types: authorization_code, refresh_token.");
  }

  const name = typeof body.client_name === "string" && body.client_name.trim() ? body.client_name.trim().slice(0, 200) : "MCP client";
  const id = randomToken("ckcl");
  const { error } = await createAdminClient().from("oauth_clients").insert({ id, name, redirect_uris: uris });
  if (error) return oauthError("server_error", "Could not save the client.", 500);

  return oauthJson(
    {
      client_id: id,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: name,
      redirect_uris: uris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    201,
  );
}

export const OPTIONS = preflight;
