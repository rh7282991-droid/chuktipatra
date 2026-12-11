import { findClient, SCOPE, type OAuthClient } from "@/lib/oauth";

/** The query (or hidden form fields) of an authorization request. */
export interface AuthRequest {
  response_type: string;
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  code_challenge_method: string;
  state: string;
  scope: string;
  resource: string;
}

export const FIELDS: (keyof AuthRequest)[] = [
  "response_type",
  "client_id",
  "redirect_uri",
  "code_challenge",
  "code_challenge_method",
  "state",
  "scope",
  "resource",
];

export function readRequest(get: (k: string) => unknown): AuthRequest {
  const out = {} as AuthRequest;
  for (const k of FIELDS) {
    const v = get(k);
    out[k] = typeof v === "string" ? v.slice(0, 2000) : "";
  }
  return out;
}

export type Checked =
  /** Unknown client or callback: never redirect anywhere, show an error page. */
  | { kind: "fatal" }
  /** Known client and callback, but a bad request: send the error back to it. */
  | { kind: "redirect_error"; url: string }
  | { kind: "ok"; client: OAuthClient; scope: string };

export function errorRedirect(redirectUri: string, state: string, error: string, description: string, issuer: string) {
  const u = new URL(redirectUri);
  u.searchParams.set("error", error);
  u.searchParams.set("error_description", description);
  if (state) u.searchParams.set("state", state);
  u.searchParams.set("iss", issuer);
  return u.toString();
}

export async function checkRequest(r: AuthRequest, origin: string): Promise<Checked> {
  const client = await findClient(r.client_id);
  if (!client || !r.redirect_uri || !client.redirectUris.includes(r.redirect_uri)) return { kind: "fatal" };
  const fail = (error: string, d: string): Checked => ({ kind: "redirect_error", url: errorRedirect(r.redirect_uri, r.state, error, d, origin) });

  if (r.response_type !== "code") return fail("unsupported_response_type", "Only response_type=code is supported.");
  if (r.code_challenge_method !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/.test(r.code_challenge)) {
    return fail("invalid_request", "PKCE with code_challenge_method=S256 is required.");
  }
  // RFC 8707: the token is only for our MCP endpoint.
  if (r.resource && !r.resource.startsWith(origin)) return fail("invalid_target", "Unknown resource.");
  const asked = r.scope.split(/\s+/).filter(Boolean);
  if (asked.some((s) => s !== SCOPE)) return fail("invalid_scope", `Only the "${SCOPE}" scope is available.`);

  return { kind: "ok", client, scope: SCOPE };
}
