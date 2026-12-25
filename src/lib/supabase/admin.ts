import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { shards, type Shard } from "@/lib/shards";

/** Service-role client of one project. Bypasses Row Level Security.
 *  Server-only: use it for lookups by a secret (share token, API key) and
 *  for the server's own writes, always after your own checks. */
export function createAdminClient(shard: Shard) {
  return createClient(shard.url, shard.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Project 1: also holds what is shared by all (packages, payment numbers, Claude's registrations). */
export const mainDb = () => createAdminClient(shards()[0]);

/**
 * Runs the same lookup in every project at once and gives the first that finds
 * something. A project that is down doesn't hold up the others.
 */
export function firstFound<T>(look: (db: SupabaseClient, shard: Shard) => Promise<T | null>): Promise<{ db: SupabaseClient; shard: Shard; found: T } | null> {
  return new Promise((resolve) => {
    const all = shards();
    let left = all.length;
    for (const shard of all) {
      const db = createAdminClient(shard);
      look(db, shard)
        .catch((e: unknown) => {
          console.error(`database ${shard.n}:`, e);
          return null;
        })
        .then((found) => {
          if (found !== null) resolve({ db, shard, found });
          else if (--left === 0) resolve(null);
        });
    }
  });
}

/** The row with this value, and the project it is in. */
export function findRow<T>(table: string, column: string, value: string, select = "*") {
  return firstFound<T>(async (db) => {
    const { data, error } = await db.from(table).select(select).eq(column, value).limit(1);
    if (error) throw new Error(error.message);
    return ((data as T[] | null)?.[0] ?? null) as T | null;
  });
}
