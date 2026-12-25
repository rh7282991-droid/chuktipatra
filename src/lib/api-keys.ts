import { createHash, randomBytes } from "node:crypto";
import { ownerFromAccessToken } from "@/lib/oauth";
import { findRow } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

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

/** An account, and the service-role client of the project it is in. */
export interface KeyOwner {
  db: SupabaseClient;
  ownerId: string;
}

/**
 * Owner from an `Authorization: Bearer <token>` header, else null. The token is
 * either a personal API key (ckp_…) or an OAuth access token (cka_…) that
 * Claude got through the "Connect" flow.
 */
export async function ownerFromAuthHeader(header: string | null): Promise<KeyOwner | null> {
  const key = header?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (key?.startsWith("cka_")) return ownerFromAccessToken(key);
  if (!key || !KEY_RE.test(key)) return null;
  const hit = await findRow<{ id: string; owner_id: string; last_used_at: string | null }>(
    "api_keys",
    "key_hash",
    hashApiKey(key),
    "id, owner_id, last_used_at",
  );
  if (!hit) return null;
  const { db, found: data } = hit;
  // Record use at most once a minute.
  if (!data.last_used_at || Date.now() - Date.parse(data.last_used_at) > 60_000) {
    await db.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  }
  return { db, ownerId: data.owner_id };
}
