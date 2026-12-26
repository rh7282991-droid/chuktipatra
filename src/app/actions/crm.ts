"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ACTIVITY_KINDS, CLIENT_STATUSES, DEAL_STAGES, logActivity, parseLogo, str } from "@/lib/crm";
import { getDict } from "@/lib/i18n";
import { todayISO } from "@/lib/invoices";
import { planError } from "@/lib/plan";
import { createClient } from "@/lib/supabase/server";
import { buildFlow, type Flow, type FlowRows } from "@/lib/task-flow";
import type { ActivityKind, ClientStatus, DealStage } from "@/lib/types";

export interface CrmState {
  error?: string;
  ok?: boolean;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

function clientFields(formData: FormData) {
  const status = str(formData, "status") as ClientStatus;
  return {
    name: str(formData, "name", 200),
    company: str(formData, "company", 200),
    email: str(formData, "email", 320),
    phone: str(formData, "phone", 60),
    country: str(formData, "country", 100),
    website: str(formData, "website", 300),
    notes: str(formData, "notes", 5000),
    status: (CLIENT_STATUSES as readonly string[]).includes(status) ? status : "lead",
  };
}

// ------------------------------------------------------------------ clients

export async function createClientRecord(_prev: CrmState, formData: FormData): Promise<CrmState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const blocked = await planError("client");
  if (blocked) return { error: blocked };
  const fields = clientFields(formData);
  if (!fields.name) return { error: t.errors.required };

  const { data, error } = await supabase
    .from("clients")
    .insert({ owner_id: user.id, ...fields })
    .select("id")
    .single();
  if (error || !data) {
    console.error(error);
    return { error: error?.code === "23505" ? `${fields.email} ✕` : t.errors.generic };
  }
  revalidatePath("/clients");
  redirect(`/clients/${data.id}`);
}

export async function updateClientRecord(
  id: string,
  _prev: CrmState,
  formData: FormData,
): Promise<CrmState> {
  const { t } = await getDict();
  const { supabase } = await requireUser();
  const fields = clientFields(formData);
  if (!fields.name) return { error: t.errors.required };
  const { error } = await supabase.from("clients").update(fields).eq("id", id);
  if (error) {
    console.error(error);
    return { error: error.code === "23505" ? `${fields.email} ✕` : t.errors.generic };
  }
  revalidatePath(`/clients/${id}`);
  revalidatePath("/clients");
  return { ok: true };
}

export async function deleteClientRecord(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("clients").delete().eq("id", id);
  revalidatePath("/clients");
  redirect("/clients");
}

// ---------------------------------------------------------------- activity

export async function addActivity(
  clientId: string,
  _prev: CrmState,
  formData: FormData,
): Promise<CrmState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const body = str(formData, "body", 5000);
  const kind = str(formData, "kind") as ActivityKind;
  if (!body) return { error: t.errors.required };
  await logActivity(supabase, user.id, clientId, ACTIVITY_KINDS.includes(kind) ? kind : "note", body);
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}

// ------------------------------------------------------------------- deals

export async function createDeal(_prev: CrmState, formData: FormData): Promise<CrmState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const title = str(formData, "title", 200);
  const clientId = str(formData, "client_id", 64);
  const value = Number(str(formData, "value", 20) || 0);
  const currency = str(formData, "currency") === "BDT" ? "BDT" : "USD";
  const stage = str(formData, "stage") as DealStage;
  const expected = str(formData, "expected_close", 10);
  if (!title || !clientId || !Number.isFinite(value) || value < 0) return { error: t.errors.required };

  const { error } = await supabase.from("deals").insert({
    owner_id: user.id,
    client_id: clientId,
    title,
    value,
    currency,
    stage: DEAL_STAGES.includes(stage) ? stage : "lead",
    expected_close: /^\d{4}-\d{2}-\d{2}$/.test(expected) ? expected : null,
  });
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  await logActivity(supabase, user.id, clientId, "note", `Deal added: ${title}`);
  revalidatePath("/pipeline");
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function moveDeal(id: string, stage: DealStage) {
  if (!DEAL_STAGES.includes(stage)) return;
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("deals")
    .update({ stage })
    .eq("id", id)
    .select("client_id, title")
    .maybeSingle();
  if (data && (stage === "won" || stage === "lost")) {
    await logActivity(supabase, user.id, data.client_id, "note", `Deal ${stage}: ${data.title}`);
  }
  revalidatePath("/pipeline");
  revalidatePath("/dashboard");
  if (data) revalidatePath(`/clients/${data.client_id}`);
}

export async function deleteDeal(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("deals").delete().eq("id", id);
  revalidatePath("/pipeline");
  revalidatePath("/dashboard");
}

// ------------------------------------------------------------------- tasks

export async function addTask(_prev: CrmState, formData: FormData): Promise<CrmState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const title = str(formData, "title", 300);
  const due = str(formData, "due_date", 10);
  const clientId = str(formData, "client_id", 64);
  if (!title) return { error: t.errors.required };
  const { error } = await supabase.from("tasks").insert({
    owner_id: user.id,
    title,
    due_date: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    client_id: clientId || null,
  });
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  if (clientId) revalidatePath(`/clients/${clientId}`);
  return { ok: true };
}

/** What was done for the task's client so far. Null when it could not be read. */
export async function readTaskFlow(taskId: string, clientId: string): Promise<Flow | null> {
  const { supabase } = await requireUser();
  const [proposals, contracts, invoices, activities, tasks] = await Promise.all([
    supabase
      .from("proposals")
      .select("id, title, total, currency, status, valid_until, contract_id, invoice_id, created_at, sent_at, viewed_at, responded_at")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("contracts")
      .select("id, project_name, total_amount, currency, status, deadline, created_at, sent_at, signed_at")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("invoices")
      .select("id, number, title, total, paid_amount, discount, vat_percent, currency, status, due_date, contract_id, created_at, viewed_at, paid_at")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("activities")
      .select("id, kind, body, created_at")
      .eq("client_id", clientId)
      .in("kind", ACTIVITY_KINDS)
      .order("created_at", { ascending: false })
      .limit(60),
    supabase.from("tasks").select("id, title, due_date, done, created_at").eq("client_id", clientId).order("created_at", { ascending: false }).limit(30),
  ]);
  const failed = [proposals, contracts, invoices, activities, tasks].find((r) => r.error);
  if (failed) {
    console.error(failed.error);
    return null;
  }
  const rows = {
    proposals: proposals.data,
    contracts: contracts.data,
    invoices: invoices.data,
    activities: activities.data,
    tasks: tasks.data,
  } as FlowRows;
  return buildFlow(rows, todayISO(), { taskId, clientId });
}

/** Ties a note to a client after it was written. */
export async function setTaskClient(taskId: string, clientId: string) {
  const { supabase } = await requireUser();
  const { data: client } = await supabase.from("clients").select("id").eq("id", clientId).maybeSingle();
  if (!client) return;
  const { error } = await supabase.from("tasks").update({ client_id: clientId }).eq("id", taskId);
  if (error) console.error(error);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath(`/clients/${clientId}`);
}

export async function toggleTask(id: string, done: boolean) {
  const { supabase } = await requireUser();
  await supabase.from("tasks").update({ done }).eq("id", id);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/clients", "layout");
}

export async function deleteTask(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("tasks").delete().eq("id", id);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/clients", "layout");
}

// ---------------------------------------------------------------- settings

/** What clients see on contracts, proposals and invoices. */
export async function saveBusiness(_prev: CrmState, formData: FormData): Promise<CrmState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const logo = parseLogo(String(formData.get("logo") ?? ""));
  if (logo === "invalid") return { error: t.crm.settings.badLogo };
  const { error } = await supabase
    .from("profiles")
    .update({
      business_name: str(formData, "business_name", 200),
      phone: str(formData, "phone", 60),
      address: str(formData, "address", 300),
      website: str(formData, "website", 300),
      logo,
    })
    .eq("id", user.id);
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** The freelancer's own name and picture. */
export async function saveProfile(_prev: CrmState, formData: FormData): Promise<CrmState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const fullName = str(formData, "full_name", 200);
  if (!fullName) return { error: t.errors.required };
  const avatar = parseLogo(String(formData.get("avatar") ?? ""));
  if (avatar === "invalid") return { error: t.crm.settings.badLogo };
  const { error } = await supabase.from("profiles").update({ full_name: fullName, avatar }).eq("id", user.id);
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
