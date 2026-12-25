import { getPaySettings, getPlans } from "@/lib/plan";
import { shards, type Shard } from "@/lib/shards";
import { createAdminClient } from "@/lib/supabase/admin";

export interface DatabaseState {
  shard: Shard;
  /** null: it doesn't answer, or migration 0016 has not been run there. */
  size: { bytes: number; accounts: number } | null;
  /** How full, 0 to 1. */
  full: number;
}

/** Every Supabase project and how full it is. */
export function databaseStates(): Promise<DatabaseState[]> {
  return Promise.all(
    shards().map(async (shard) => {
      const { data, error } = await createAdminClient(shard).rpc("db_size").abortSignal(AbortSignal.timeout(6000));
      if (error) console.error(`database ${shard.n}:`, error.message);
      const size = (error ? null : data) as DatabaseState["size"];
      return { shard, size, full: size ? size.bytes / (shard.limitMb * 1024 * 1024) : 0 };
    }),
  );
}

/** Where a new account goes: the emptiest project that answers. */
export async function newAccountShard(): Promise<Shard> {
  const all = shards();
  if (all.length < 2) return all[0];
  const ready = (await databaseStates()).filter((d) => d.size).sort((a, b) => a.full - b.full);
  return ready[0]?.shard ?? all[0];
}

/**
 * The project that already has an account with this email; null for none.
 * "unknown" when a project didn't answer and the others don't have it.
 */
export async function shardOfEmail(email: string, among: Shard[] = shards()): Promise<Shard | null | "unknown"> {
  if (shards().length < 2) return shards()[0];
  const answers = await Promise.all(
    among.map(async (shard) => {
      const { data, error } = await createAdminClient(shard)
        .from("profiles")
        .select("id")
        .eq("email", email.trim().toLowerCase())
        .limit(1)
        .abortSignal(AbortSignal.timeout(6000));
      // No such table: a new project that is not set up yet, so nobody is in it.
      if (error && error.code !== "PGRST205") {
        console.error(`database ${shard.n}:`, error.message);
        return "unknown" as const;
      }
      return data?.length ? shard : null;
    }),
  );
  return answers.find((a) => a !== null && a !== "unknown") ?? answers.find((a) => a === "unknown") ?? null;
}

/**
 * Project 1 holds the packages. The others need the same ones, because each
 * database checks its own accounts' limits.
 */
export async function copyPlans(to: Shard[] = shards().slice(1)): Promise<void> {
  const others = to.filter((s) => s.n !== 1);
  if (!others.length) return;
  const [plans, pay] = await Promise.all([getPlans(), getPaySettings()]);
  if (!plans.length) return;
  await Promise.all(
    others.map(async (shard) => {
      const db = createAdminClient(shard);
      const results = [await db.from("plans").upsert(plans), await db.from("pay_settings").upsert({ id: 1, ...pay })];
      for (const { error } of results) if (error) console.error(`database ${shard.n}, packages:`, error.message);
    }),
  );
}
