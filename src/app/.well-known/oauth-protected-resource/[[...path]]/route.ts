import { oauthJson, originOf, preflight, protectedResourceMetadata } from "@/lib/oauth";

export const dynamic = "force-dynamic";

/** RFC 9728: where Claude learns that /api/mcp is protected and who issues tokens. */
export function GET(req: Request) {
  return oauthJson(protectedResourceMetadata(originOf(req)));
}
export const OPTIONS = preflight;
