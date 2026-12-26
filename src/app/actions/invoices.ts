"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity, str } from "@/lib/crm";
import { documentClient } from "@/lib/document-client";
import { formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { balance, cleanCharges, cleanItems, invoiceRef, isIsoDate, todayISO } from "@/lib/invoices";
import { getBranding } from "@/lib/branding";
import { deliverReminder } from "@/lib/reminders";
import { planError } from "@/lib/plan";
import { insertInvoice } from "@/lib/invoices-store";
import { createClient } from "@/lib/supabase/server";
import { buildInvoiceTemplate, isInvoiceTemplateId } from "@/lib/doc/invoice-templates";
import { applyLook } from "@/lib/doc/restyle";
import { emptyDoc, type Doc } from "@/lib/doc/model";
import { parseDoc, validateDoc } from "@/lib/doc/schema";
import type { Currency, Invoice, InvoiceItem } from "@/lib/types";

export interface InvoiceFormState {
  error?: string;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

function refresh(id?: string, contractId?: string | null, clientId?: string | null) {
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/invoices/${id}`);
  if (contractId) revalidatePath(`/contracts/${contractId}`);
  if (clientId) revalidatePath(`/clients/${clientId}`);
}

type InvoiceDict = Awaited<ReturnType<typeof getDict>>["t"];

/** The parts of the form that making and editing an invoice share. */
function readInvoiceFields(formData: FormData, t: InvoiceDict) {
  const f = t.invoices.form;
  let items: InvoiceItem[];
  try {
    items = cleanItems(JSON.parse(String(formData.get("items") ?? "[]")));
  } catch {
    items = [];
  }
  if (items.length === 0) return { error: f.needItem };
  const charges = cleanCharges(items, formData.get("discount"), formData.get("vat_percent"));
  if (!charges) return { error: f.badCharges };

  const title = str(formData, "title", 200);
  const clientEmail = str(formData, "client_email", 320);
  const currency: Currency = formData.get("currency") === "USD" ? "USD" : "BDT";
  const issueDate = str(formData, "issue_date", 10) || todayISO();
  const dueDate = str(formData, "due_date", 10);
  if (!title || !isIsoDate(issueDate) || !isIsoDate(dueDate)) return { error: t.errors.invalidForm };
  if (dueDate < issueDate) return { error: f.badDates };
  if (clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) return { error: t.errors.invalidForm };
  return {
    fields: {
      title,
      client_name: str(formData, "client_name", 200),
      client_email: clientEmail,
      items,
      currency,
      ...charges,
      issue_date: issueDate,
      due_date: dueDate,
      payment_info: str(formData, "payment_info", 2000),
      notes: str(formData, "notes", 2000),
    },
  };
}

interface NewPayment {
  amount: number;
  paid_on: string;
  method: string;
}

/** The payment a form sent, checked against what is left to pay. `all`: the whole rest, whatever amount was typed. */
function readPayment(formData: FormData, left: number, t: InvoiceDict, all = false): { payment: NewPayment } | { error: string } {
  const paidOn = str(formData, "paid_on", 10) || todayISO();
  const amount = all ? left : Math.round(Number(formData.get("amount")) * 100) / 100;
  if (!isIsoDate(paidOn) || !Number.isFinite(amount) || amount <= 0) return { error: t.errors.invalidForm };
  if (amount > left) return { error: t.invoices.detail.tooMuch };
  return { payment: { amount, paid_on: paidOn, method: str(formData, "method", 100) } };
}

/** Saves one payment and notes it on the client's timeline. Returns what went wrong, if anything. */
async function savePayment(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  inv: { id: string; number: number; currency: Currency; client_id: string | null; left: number },
  payment: NewPayment,
  t: InvoiceDict,
): Promise<string | null> {
  const td = t.invoices.detail;
  const { error } = await supabase.from("invoice_payments").insert({ invoice_id: inv.id, owner_id: userId, ...payment });
  if (error) {
    console.error(error);
    return error.code === "23514" ? td.tooMuch : t.errors.generic;
  }
  const left = Math.round((inv.left - payment.amount) * 100) / 100;
  await logActivity(
    supabase,
    userId,
    inv.client_id,
    "payment",
    `${t.invoices.activityPaid}: ${invoiceRef(inv.number)} · ${formatMoney(payment.amount, inv.currency)}${left > 0 ? ` (${td.left}: ${formatMoney(left, inv.currency)})` : ""}`,
  );
  return null;
}

export async function createInvoice(_prev: InvoiceFormState, formData: FormData): Promise<InvoiceFormState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  // An invoice for a contract belongs to a job that is already counted.
  const blocked = await planError(str(formData, "contract_id", 40) ? "any" : "job");
  if (blocked) return { error: blocked };
  const read = readInvoiceFields(formData, t);
  if (!read.fields) return { error: read.error };
  const { fields } = read;

  // Money that has already come in: none of it, a part, or all.
  const got = str(formData, "received", 10);
  let payment: NewPayment | null = null;
  if (got === "part" || got === "all") {
    const readPaid = readPayment(formData, fields.total, t, got === "all");
    if ("error" in readPaid) return { error: readPaid.error };
    payment = readPaid.payment;
  }

  let clientName = fields.client_name;
  let clientEmail = fields.client_email;

  // Contract and client must belong to this user (RLS hides anyone else's).
  let contractId: string | null = null;
  let clientId: string | null = null;
  const pickedContract = str(formData, "contract_id", 40);
  if (pickedContract) {
    const { data: c } = await supabase.from("contracts").select("id, client_id, client_name, client_email").eq("id", pickedContract).maybeSingle();
    if (c) {
      contractId = c.id;
      clientId = c.client_id;
      clientName ||= c.client_name;
      clientEmail ||= c.client_email;
    }
  }
  const pickedClient = str(formData, "client_id", 40);
  if (pickedClient && pickedClient !== "new") {
    const { data: cl } = await supabase.from("clients").select("id, name, email").eq("id", pickedClient).maybeSingle();
    if (cl) {
      clientId = cl.id;
      clientName ||= cl.name;
      clientEmail ||= cl.email;
    }
  }
  if (!clientName) return { error: t.errors.invalidForm };

  // The design: one of the user's saved invoice templates, a premium one, or a blank page.
  const templateId = str(formData, "template", 60) || "emerald";
  let doc: Doc | null = null;
  if (templateId.startsWith("u:")) {
    const { data: saved } = await supabase.from("contract_templates").select("doc").eq("id", templateId.slice(2)).eq("kind", "invoice").maybeSingle();
    const parsed = saved ? validateDoc(saved.doc, "invoice") : null;
    if (!parsed || !("doc" in parsed)) return { error: t.errors.templateMissing };
    doc = parsed.doc;
  } else if (isInvoiceTemplateId(templateId)) {
    const branding = await getBranding(supabase, user.id, user.email ?? "");
    const built = buildInvoiceTemplate(templateId, { logo: branding.logo });
    doc = built && applyLook(built, { theme: str(formData, "theme", 20), fonts: str(formData, "fonts", 20) });
  } else {
    doc = emptyDoc("invoice");
  }

  if (!clientId) {
    const found = await documentClient(supabase, user.id, { name: clientName, email: clientEmail });
    if (found.error !== undefined) return { error: found.error };
    clientId = found.id;
  }

  const row = {
    doc,
    owner_id: user.id,
    client_id: clientId,
    contract_id: contractId,
    ...fields,
    client_name: clientName,
    client_email: clientEmail,
  };

  const created = await insertInvoice(supabase, row);
  if (!created) return { error: t.errors.generic };

  await logActivity(
    supabase,
    user.id,
    clientId,
    "payment",
    `${t.invoices.activityCreated}: ${invoiceRef(created.number)} · ${row.title} · ${formatMoney(row.total, row.currency)}`,
  );
  if (payment) {
    const failed = await savePayment(supabase, user.id, { ...created, currency: row.currency, client_id: clientId, left: row.total }, payment, t);
    if (failed) {
      // Better no invoice than one that says the client still owes this money.
      await supabase.from("invoices").delete().eq("id", created.id);
      return { error: failed };
    }
  }
  refresh(undefined, contractId, clientId);
  // Straight to the finished invoice, ready to send. The designer is one click away there.
  redirect(`/invoices/${created.id}`);
}

/** Fix the details of an invoice that isn't fully paid. The client's link stays the same. */
export async function updateInvoice(id: string, _prev: InvoiceFormState, formData: FormData): Promise<InvoiceFormState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const read = readInvoiceFields(formData, t);
  if (!read.fields) return { error: read.error };
  const { fields } = read;
  if (!fields.client_name) return { error: t.errors.invalidForm };

  const { data: old } = await supabase
    .from("invoices")
    .select("number, status, currency, total, paid_amount")
    .eq("id", id)
    .maybeSingle<Pick<Invoice, "number" | "status" | "currency" | "total" | "paid_amount">>();
  if (!old || old.status === "paid") return { error: t.errors.generic };
  const paid = Number(old.paid_amount);
  if (paid > 0 && fields.currency !== old.currency) return { error: t.errors.invalidForm };
  if (fields.total < paid) return { error: t.invoices.form.belowPaid };

  const { data, error } = await supabase.from("invoices").update(fields).eq("id", id).eq("status", "unpaid").select("client_id, contract_id").maybeSingle();
  if (error || !data) {
    if (error) console.error(error);
    // The database refuses a total below the payments (one may have just come in).
    return { error: error?.code === "23514" ? t.invoices.form.belowPaid : t.errors.generic };
  }
  if (fields.total !== Number(old.total)) {
    await logActivity(
      supabase,
      user.id,
      data.client_id,
      "payment",
      `${t.invoices.activityEdited}: ${invoiceRef(old.number)} · ${formatMoney(Number(old.total), old.currency)} → ${formatMoney(fields.total, fields.currency)}`,
    );
  }
  refresh(id, data.contract_id, data.client_id);
  redirect(`/invoices/${id}`);
}

/** Autosave from the invoice designer. */
export async function saveInvoiceDoc(id: string, json: string): Promise<{ ok?: boolean; error?: string }> {
  const { t } = await getDict();
  const { supabase } = await requireUser();
  const doc = parseDoc(json, "invoice");
  if (!doc) return { error: t.errors.invalidForm };
  const { data, error } = await supabase.from("invoices").update({ doc }).eq("id", id).select("id");
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  if (!data?.length) return { error: t.errors.generic };
  revalidatePath(`/invoices/${id}`);
  return { ok: true };
}

/** Give an invoice made with the old simple layout a design, then open the designer. */
export async function startInvoiceDesign(id: string) {
  const { supabase, user } = await requireUser();
  const branding = await getBranding(supabase, user.id, user.email ?? "");
  await supabase
    .from("invoices")
    .update({ doc: buildInvoiceTemplate("emerald", { logo: branding.logo }) })
    .eq("id", id)
    .is("doc", null);
  redirect(`/invoices/${id}/design`);
}

/** Records money that came in, all of it or a part. The database marks the invoice paid once it adds up. */
export async function addPayment(id: string, _prev: InvoiceFormState, formData: FormData): Promise<InvoiceFormState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();

  const { data: inv } = await supabase
    .from("invoices")
    .select("number, status, total, paid_amount, currency, client_id, contract_id")
    .eq("id", id)
    .maybeSingle<Pick<Invoice, "number" | "status" | "total" | "paid_amount" | "currency" | "client_id" | "contract_id">>();
  if (!inv) return { error: t.errors.generic };
  const left = balance(inv);
  const read = readPayment(formData, left, t);
  if ("error" in read) return { error: read.error };
  const failed = await savePayment(supabase, user.id, { ...inv, id, left }, read.payment, t);
  if (failed) return { error: failed };
  refresh(id, inv.contract_id, inv.client_id);
  return {};
}

/** Takes back a payment that was recorded by mistake. */
export async function removePayment(id: string, paymentId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("invoice_payments").delete().eq("id", paymentId).eq("invoice_id", id);
  if (error) console.error(error);
  const { data } = await supabase.from("invoices").select("client_id, contract_id").eq("id", id).maybeSingle();
  refresh(id, data?.contract_id, data?.client_id);
}

export async function deleteInvoice(id: string) {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("invoices").delete().eq("id", id).select("client_id, contract_id").maybeSingle();
  refresh(undefined, data?.contract_id, data?.client_id);
  redirect("/invoices");
}

/** Turns automatic email reminders on or off for one invoice. */
export async function setAutoRemind(id: string, on: boolean) {
  const { supabase } = await requireUser();
  await supabase.from("invoices").update({ auto_remind: on }).eq("id", id);
  revalidatePath(`/invoices/${id}`);
}

export interface ReminderState {
  ok?: string;
  error?: string;
}

/** Emails the client a reminder right now. */
export async function sendReminderNow(id: string, _prev: ReminderState): Promise<ReminderState> {
  const { t } = await getDict();
  const r = t.invoices.reminders;
  const { supabase, user } = await requireUser();
  const blocked = await planError("reminders");
  if (blocked) return { error: blocked };
  const { data: inv } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle<Invoice>();
  if (!inv || inv.status !== "unpaid") return { error: t.errors.generic };
  if (!inv.client_email.trim()) return { error: r.noEmail };

  // At most 3 by hand per day, so a double click can't spam the client.
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await supabase
    .from("invoice_reminders")
    .select("id", { count: "exact", head: true })
    .eq("invoice_id", id)
    .eq("kind", "manual")
    .gte("created_at", since);
  if ((count ?? 0) >= 3) return { error: r.tooMany };

  const result = await deliverReminder(supabase, inv, await getBranding(supabase, user.id), "manual");
  revalidatePath(`/invoices/${id}`);
  if (result.status === "failed") return { error: `${r.failed} (${result.error})` };
  return { ok: result.status === "test" ? r.testSent : r.sentNow };
}
