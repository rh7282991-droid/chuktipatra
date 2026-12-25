import { supabaseAnonKey, supabaseUrl } from "@/lib/env";

/**
 * The Supabase projects this site uses. An account lives entirely in one of
 * them (its login and all its data), so everything inside a project works as
 * it always did; only finding the right project is new.
 *
 * Project 1 is NEXT_PUBLIC_SUPABASE_URL and its two keys. More are added with
 * SUPABASE_2_URL, SUPABASE_2_ANON_KEY and SUPABASE_2_SERVICE_ROLE_KEY, then 3,
 * and so on to 9. Never change the number of a project in use. Server only.
 */
export interface Shard {
  n: number;
  url: string;
  anonKey: string;
  serviceKey: string;
  /** What its plan allows, in MB (SUPABASE_2_LIMIT_MB; for project 1 SUPABASE_1_LIMIT_MB). */
  limitMb: number;
}

const read = (name: string) => process.env[name]?.trim() ?? "";
const limit = (n: number) => Number(read(`SUPABASE_${n}_LIMIT_MB`)) || 500;
const PARTS = ["URL", "ANON_KEY", "SERVICE_ROLE_KEY"];

export function shards(): Shard[] {
  const all: Shard[] = [{ n: 1, url: supabaseUrl(), anonKey: supabaseAnonKey(), serviceKey: read("SUPABASE_SERVICE_ROLE_KEY"), limitMb: limit(1) }];
  for (let n = 2; n <= 9; n++) {
    const [url, anonKey, serviceKey] = PARTS.map((p) => read(`SUPABASE_${n}_${p}`));
    // The same project twice would count everyone in it twice.
    if (url && anonKey && serviceKey && !all.some((s) => s.url === url)) all.push({ n, url, anonKey, serviceKey, limitMb: limit(n) });
  }
  return all;
}

/** Names still missing from a project that was only partly filled in. */
export function missingShardSettings(): string[] {
  return Array.from({ length: 8 }, (_, i) => PARTS.map((p) => `SUPABASE_${i + 2}_${p}`)).flatMap((names) =>
    names.some(read) ? names.filter((name) => !read(name)) : [],
  );
}

/** Which project this browser's account is in. Only a pointer: without a login of that project it opens nothing. */
export const SHARD_COOKIE = "db";
export const shardFor = (cookie: string | undefined): Shard => {
  const all = shards();
  return all.find((s) => String(s.n) === cookie) ?? all[0];
};
