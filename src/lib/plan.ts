import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { FEATURES, type Feature } from "@/lib/plan-features";
import { planText } from "@/lib/plan-text";
import { mainDb } from "@/lib/supabase/admin";
import { createClient, getUser } from "@/lib/supabase/server";

export { addMonths, FEATURES, type Feature } from "@/lib/plan-features";

export interface Plan {
  id: string;
  name: string;
  tagline: string;
  price: number;
  /** New jobs a month; null = no limit. */
  job_limit: number | null;
  /** Clients in all; null = no limit. Missing until migration 0018 has been run. */
  client_limit?: number | null;
  features: Feature[];
  /** What the price list says, a line each. */
  points: string[];
  active: boolean;
  sort: number;
}

/** What an account may do right now, as `plan_access` in the database works it out. */
export interface Access {
  state: "active" | "expired" | "paused" | "none";
  admin: boolean;
  plan_id: string | null;
  plan: string | null;
  ends_at: string | null;
  limit: number | null;
  used: number;
  features: Feature[];
  /** These four are missing until migration 0018 has been run. */
  client_limit?: number | null;
  clients?: number;
  /** On the free package. */
  free?: boolean;
  /** The package they had has run out, so they are back on the free one. */
  ended?: boolean;
  /** Packages are not set up in this database yet (migration 0015). */
  off?: boolean;
}

export interface PlanRequest {
  id: string;
  owner_id: string;
  plan_id: string;
  plan_name: string;
  months: number;
  amount: number;
  method: string;
  sender: string;
  trx_id: string;
  status: "pending" | "approved" | "rejected";
  review_note: string;
  reviewed_at: string | null;
  created_at: string;
}
/** Everything but the screenshot, which is heavy. */
export const REQUEST_COLUMNS = "id, owner_id, plan_id, plan_name, months, amount, method, sender, trx_id, status, review_note, reviewed_at, created_at";

export interface PayMethod {
  name: string;
  number: string;
  kind: string;
}

const OPEN: Access = { state: "active", admin: false, plan_id: null, plan: null, ends_at: null, limit: null, used: 0, features: [...FEATURES] };

/** The table or function does not exist: migration 0015 has not been run here. Expected, so not worth an error. */
const notSetUp = (e: { code?: string } | null) => ["PGRST205", "PGRST202", "42P01", "42883"].includes(e?.code ?? "");

/**
 * If the question can't be answered (migration 0015 not run yet, or a hiccup)
 * nobody is locked out here; the database triggers still refuse what they should.
 */
export async function getAccess(db: SupabaseClient, ownerId: string): Promise<Access> {
  const { data, error } = await db.rpc("plan_access", { p_owner: ownerId });
  if (notSetUp(error)) return { ...OPEN, off: true };
  if (error || !data) {
    console.error("plan_access:", error?.message);
    return OPEN;
  }
  return data as Access;
}

/** The signed-in user's own, asked once per request. */
export const myAccess = cache(async (): Promise<Access> => {
  const user = await getUser();
  return user ? getAccess(await createClient(), user.id) : { ...OPEN, state: "none", limit: 0, features: [] };
});

/** "job": one more contract, proposal or invoice. "client": one more client. "any": just a running package. */
export type Need = "job" | "client" | "any" | Feature;
export type Blocked = keyof typeof planText.blocked;

export function blockedBy(a: Access, need: Need): Blocked | null {
  if (a.state !== "active") return a.state;
  if (need === "any") return null;
  if (need === "job") return a.limit !== null && a.used >= a.limit ? "limit" : null;
  if (need === "client") return a.client_limit != null && (a.clients ?? 0) >= a.client_limit ? "clients" : null;
  return a.features.includes(need) ? null : "feature";
}

/** For server actions: why this can't be saved, or null when it can. */
export async function planError(need: Need): Promise<string | null> {
  const why = blockedBy(await myAccess(), need);
  return why && `${planText.blocked[why].title}। ${planText.blocked[why].text}`;
}

/** Whole days until the package ends (0 = today), on the Bangladesh calendar; null without an end. */
export function daysLeft(endsAt: string | null, now = new Date()): number | null {
  if (!endsAt) return null;
  const day = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }));
  return Math.round((day(new Date(endsAt)) - day(now)) / 86_400_000);
}

/** The last second of that day in Bangladesh. */
export const endOfDay = (isoDay: string) => `${isoDay}T23:59:59+06:00`;

/** Packages and payment numbers are the same for everyone, so they are read from project 1. */
export async function getPlans(): Promise<Plan[]> {
  const { data, error } = await mainDb().from("plans").select("*").order("sort").order("price");
  if (error && !notSetUp(error)) console.error("plans:", error.message);
  // A database without migration 0017 still promises the connection that was taken away.
  return ((data ?? []) as Plan[]).map((p) => ({ ...p, points: p.points.filter((x) => !x.endsWith("CRM কানেক্ট করা")) }));
}

export async function getPaySettings(): Promise<{ methods: PayMethod[]; note: string }> {
  const { data } = await mainDb().from("pay_settings").select("methods, note").eq("id", 1).maybeSingle<{ methods: PayMethod[]; note: string }>();
  return data ?? { methods: [], note: "" };
}
