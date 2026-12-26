"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { getCustomers, homeOfCustomer, homeOfRequest, requireAdmin } from "@/lib/admin";
import { copyPlans } from "@/lib/databases";
import { str } from "@/lib/crm";
import { shortDate } from "@/lib/format";
import { isIsoDate, todayISO } from "@/lib/invoices";
import { endOfDay, FEATURES, type PayMethod } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";
import { planText, put } from "@/lib/plan-text";
import { mainDb } from "@/lib/supabase/admin";
import type { PlanState } from "./plan";

const e = planText.errors;
const ev = adminText.events;
const bn = (n: number) => n.toLocaleString("bn-BD");

async function log(db: SupabaseClient, ownerId: string, body: string) {
  const { error } = await db.from("plan_events").insert({ owner_id: ownerId, body: body.slice(0, 1000) });
  if (error) console.error(error);
}

function failed(error: { message: string }): PlanState {
  console.error(error);
  return { error: e.generic };
}

// ---------------------------------------------------------------- payments

export async function approveRequest(id: string, _prev: PlanState, formData: FormData): Promise<PlanState> {
  const { reviewer } = await requireAdmin();
  const until = str(formData, "ends_on", 10);
  if (!isIsoDate(until) || until < todayISO()) return { error: e.date };
  const home = await homeOfRequest(id);
  if (!home) return { error: e.handled };
  const { db, shard } = home;

  const { data: r } = await db.from("plan_requests").select("owner_id, plan_name, months").eq("id", id).maybeSingle();
  const { data: done, error } = await db.rpc("approve_plan_request", { p_id: id, p_admin: reviewer(shard.n), p_ends_at: endOfDay(until) });
  if (error) return failed(error);
  revalidatePath("/", "layout");
  if (!done || !r) return { error: e.handled };
  await log(db, r.owner_id, put(ev.approved, { plan: r.plan_name, months: bn(r.months), date: shortDate(until, "bn-BD") }));
  return { ok: true };
}

export async function rejectRequest(id: string, _prev: PlanState, formData: FormData): Promise<PlanState> {
  const { reviewer } = await requireAdmin();
  const note = str(formData, "note", 500);
  if (!note) return { error: e.reason };
  const home = await homeOfRequest(id);
  if (!home) return { error: e.handled };
  const { db, shard } = home;
  const { data, error } = await db
    .from("plan_requests")
    .update({ status: "rejected", review_note: note, reviewed_at: new Date().toISOString(), reviewed_by: reviewer(shard.n) })
    .eq("id", id)
    .eq("status", "pending")
    .select("owner_id, plan_name")
    .maybeSingle();
  if (error) return failed(error);
  revalidatePath("/", "layout");
  if (!data) return { error: e.handled };
  await log(db, data.owner_id, put(ev.rejected, { plan: data.plan_name, note }));
  return { ok: true };
}

// --------------------------------------------------------------- customers

/** Gives, changes, extends or tops up a customer's package by hand. */
export async function setSubscription(ownerId: string, _prev: PlanState, formData: FormData): Promise<PlanState> {
  const { reviewer } = await requireAdmin();
  const home = await homeOfCustomer(ownerId);
  if (!home) return { error: e.generic };
  const { db, shard } = home;
  await copyPlans([shard]);
  const { data: plan } = await db
    .from("plans")
    .select("id, name")
    .eq("id", str(formData, "plan", 40))
    .maybeSingle();
  const until = str(formData, "ends_on", 10);
  const extraJobs = Number(str(formData, "extra_jobs", 6) || 0);
  const amount = Number(str(formData, "amount", 12) || 0);
  if (!plan || !Number.isInteger(extraJobs) || extraJobs < 0 || extraJobs > 100_000) return { error: e.invalid };
  if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) return { error: e.invalid };
  if (until && (!isIsoDate(until) || until < todayISO())) return { error: e.date };
  const extraFeatures = FEATURES.filter((f) => formData.getAll("features").includes(f));

  const [customer] = await getCustomers(ownerId);
  if (!customer) return { error: e.generic };
  const endsAt = until ? endOfDay(until) : null;
  // A running package keeps its monthly count; anything else starts a new month today.
  const same = customer.access.plan_id === plan.id && customer.access.state !== "expired" && customer.starts_at;
  const { error } = await db.from("subscriptions").upsert({
    owner_id: ownerId,
    plan_id: plan.id,
    starts_at: same ? customer.starts_at : new Date().toISOString(),
    ends_at: endsAt,
    extra_jobs: extraJobs,
    extra_features: extraFeatures,
    updated_at: new Date().toISOString(),
  });
  if (error) return failed(error);

  await log(
    db,
    ownerId,
    put(ev.set, { plan: plan.name, until: until ? put(planText.until, { date: shortDate(until, "bn-BD") }) : planText.noEnd }) +
      (extraJobs || extraFeatures.length
        ? `. ${put(ev.extra, { jobs: bn(extraJobs), features: extraFeatures.map((f) => `, ${planText.features[f]}`).join("") })}`
        : ""),
  );
  if (amount > 0) {
    const { error: payError } = await db.from("plan_requests").insert({
      owner_id: ownerId,
      plan_id: plan.id,
      plan_name: plan.name,
      months: 1,
      amount,
      method: adminText.payments.manual,
      status: "approved",
      reviewed_at: new Date().toISOString(),
      reviewed_by: reviewer(shard.n),
    });
    if (payError) return failed(payError);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setPaused(ownerId: string, paused: boolean) {
  await requireAdmin();
  const home = await homeOfCustomer(ownerId);
  if (!home) return;
  const { db } = home;
  const { data, error } = await db.from("subscriptions").update({ paused, updated_at: new Date().toISOString() }).eq("owner_id", ownerId).select("owner_id");
  if (error) throw new Error(error.message);
  if (paused && !data.length) {
    // On the free package by itself: it needs a line of its own to be paused.
    const [customer] = await getCustomers(ownerId);
    if (!customer?.access.plan_id) return;
    const { error: addError } = await db.from("subscriptions").insert({ owner_id: ownerId, plan_id: customer.access.plan_id, paused: true });
    if (addError) throw new Error(addError.message);
  }
  await log(db, ownerId, paused ? ev.paused : ev.resumed);
  revalidatePath("/", "layout");
}

export async function addNote(ownerId: string, _prev: PlanState, formData: FormData): Promise<PlanState> {
  await requireAdmin();
  const note = str(formData, "note", 900);
  if (!note) return { error: e.invalid };
  const home = await homeOfCustomer(ownerId);
  if (!home) return { error: e.generic };
  await log(home.db, ownerId, put(ev.note, { note }));
  revalidatePath(`/admin/customers/${ownerId}`);
  return { ok: true };
}

// ------------------------------------------------------- packages, numbers

/** `id` null: a new package. */
export async function savePlan(id: string | null, _prev: PlanState, formData: FormData): Promise<PlanState> {
  await requireAdmin();
  const db = mainDb();
  const price = Number(str(formData, "price", 10));
  const limitText = str(formData, "job_limit", 6);
  const limit = limitText ? Number(limitText) : null;
  const name = str(formData, "name", 60);
  if (!name || !str(formData, "price", 10) || !Number.isInteger(price) || price < 0 || price > 10_000_000) return { error: e.invalid };
  if (limit !== null && (!Number.isInteger(limit) || limit < 1)) return { error: e.invalid };

  const clientsText = str(formData, "client_limit", 6);
  const clientLimit = clientsText ? Number(clientsText) : null;
  if (clientLimit !== null && (!Number.isInteger(clientLimit) || clientLimit < 1)) return { error: e.invalid };

  const fields = {
    name,
    tagline: str(formData, "tagline", 200),
    price,
    job_limit: limit,
    ...(formData.has("client_limit") ? { client_limit: clientLimit } : {}),
    features: FEATURES.filter((f) => formData.getAll("features").includes(f)),
    points: str(formData, "points", 2000)
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 12),
    active: formData.get("active") === "on",
  };
  const { error } = id
    ? await db.from("plans").update(fields).eq("id", id)
    : await db.from("plans").insert({ id: `p-${crypto.randomUUID().slice(0, 8)}`, sort: 100, ...fields });
  if (error) return failed(error);
  await copyPlans();
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function savePaySettings(_prev: PlanState, formData: FormData): Promise<PlanState> {
  await requireAdmin();
  const [names, numbers, kinds] = ["name", "number", "kind"].map((k) => formData.getAll(k).map((v) => String(v).trim().slice(0, 60)));
  const methods: PayMethod[] = names.map((name, i) => ({ name, number: numbers[i] ?? "", kind: kinds[i] ?? "" })).filter((m) => m.name || m.number);
  // The customer's choice is matched by name, so each name stands once.
  if (methods.some((m) => !m.name || !m.number) || new Set(methods.map((m) => m.name)).size !== methods.length || methods.length > 10)
    return { error: e.invalid };
  const { error } = await mainDb()
    .from("pay_settings")
    .upsert({ id: 1, methods, note: str(formData, "note", 500) });
  if (error) return failed(error);
  await copyPlans();
  revalidatePath("/", "layout");
  return { ok: true };
}
