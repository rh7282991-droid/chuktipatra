import { authorizationServerMetadata, oauthJson, originOf, preflight } from "@/lib/oauth";

export const dynamic = "force-dynamic";

/** RFC 8414: the authorize, token and registration endpoints. */
export function GET(req: Request) {
  return oauthJson(authorizationServerMetadata(originOf(req)));
}
export const OPTIONS = preflight;
