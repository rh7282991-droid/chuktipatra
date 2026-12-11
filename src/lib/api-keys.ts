import { createHash, randomBytes } from "node:crypto";
import { ownerFromAccessToken } from "@/lib/oauth";
import { createAdminClient } from "@/lib/supabase/admin";

/** Keys look like `ckp_<43 url-safe chars>` (256 random bits). */
const KEY_RE = /^ckp_[A-Za-z0-9_-]{43}$/;

export interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  created_at: string;
  last_used_at: string | null;
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

export function newApiKey(): { key: string; prefix: string; hash: string } {
  const key = `ckp_${randomBytes(32).toString("base64url")}`;
  return { key, prefix: key.slice(0, 10), hash: hashApiKey(key) };
}

/**
 * Owner from an `Authorization: Bearer <token>` header, else null. The token is
 * either a personal API key (ckp_…) or an OAuth access token (cka_…) that
 * Claude got through the "Connect" flow.
 */
export async function ownerFromAuthHeader(header: string | null): Promise<string | null> {
  const key = header?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (key?.startsWith("cka_")) return ownerFromAccessToken(key);
  if (!key || !KEY_RE.test(key)) return null;
  const admin = createAdminClient();
  const { data } = await admin
    .from("api_keys")
    .select("id, owner_id, last_used_at")
    .eq("key_hash", hashApiKey(key))
    .maybeSingle();
  if (!data) return null;
  // Record use at most once a minute.
  if (!data.last_used_at || Date.now() - Date.parse(data.last_used_at) > 60_000) {
    await admin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  }
  return data.owner_id as string;
}
