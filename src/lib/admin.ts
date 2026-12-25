import { redirect } from "next/navigation";
import { cache } from "react";
import type { Access, Feature } from "@/lib/plan";
import type { SupabaseClient } from "@supabase/supabase-js";
import { shards, type Shard } from "@/lib/shards";
import { createAdminClient, findRow } from "@/lib/supabase/admin";
import { createClient, currentShard } from "@/lib/supabase/server";

export async function isAdmin(shard: Shard, userId: string): Promise<boolean> {
  const { data } = await createAdminClient(shard).from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  return Boolean(data);
}

/** Who is logged in here, if anyone, and whether that is an admin. */
export const whoIsAdmin = cache(async () => {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  const shard = await currentShard();
  return { user, shard, admin: user ? await isAdmin(shard, user.id) : false };
});

/**
 * Lets only admins through; everyone else gets the admin login. Every admin page,
 * route and action calls this itself. `reviewer` is the admin's id where it can
 * be stored: only in the project the admin's own account is in.
 */
export const requireAdmin = cache(async () => {
  const { user, shard, admin } = await whoIsAdmin();
  if (!user || !admin) redirect("/admin/login");
  return { user, reviewer: (n: number) => (n === shard.n ? user.id : null) };
});

/**
 * The same question to every Supabase project, the answers put together. One
 * that is down is left out (the databases page says so) unless all are.
 */
export async function fromAll<T>(ask: (db: SupabaseClient) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  await requireAdmin();
  const answers = await Promise.all(shards().map(async (s) => ({ s, r: await ask(createAdminClient(s)) })));
  for (const { s, r } of answers) if (r.error) console.error(`database ${s.n}:`, r.error.message);
  if (answers.every(({ r }) => r.error)) throw new Error(answers[0].r.error!.message);
  return answers.flatMap(({ r }) => (r.error ? [] : ((r.data ?? []) as T[])));
}

/** The project a row is in, for changing it there. */
async function homeOf(table: string, id: string): Promise<{ db: SupabaseClient; shard: Shard } | null> {
  await requireAdmin();
  return findRow<{ id: string }>(table, "id", id, "id");
}
export const homeOfCustomer = (id: string) => homeOf("profiles", id);
export const homeOfRequest = (id: string) => homeOf("plan_requests", id);

export interface Customer {
  id: string;
  name: string;
  email: string;
  business: string;
  phone: string;
  joined: string;
  last_seen: string | null;
  access: Access;
  starts_at: string | null;
  extra_jobs: number | null;
  extra_features: Feature[] | null;
  clients: number;
  proposals: number;
  contracts: number;
  invoices: number;
  paid: number;
}

/** Accounts with their package and use, newest first; or just one. */
export async function getCustomers(only?: string): Promise<Customer[]> {
  const all = await fromAll<Customer>((db) => db.rpc("admin_customers", only ? { p_only: only } : {}));
  return all.sort((a, b) => b.joined.localeCompare(a.joined));
}

export const customerName = (c: Pick<Customer, "name" | "business" | "email">) => c.name.trim() || c.business.trim() || c.email;
