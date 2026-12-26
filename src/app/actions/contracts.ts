"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { signAndSendContract } from "@/lib/contract-send";
import { insertDesignedContract } from "@/lib/contracts-store";
import { getBranding } from "@/lib/branding";
import { buildTemplate, isTemplateId } from "@/lib/doc/templates";
import { logActivity } from "@/lib/crm";
import { documentClient } from "@/lib/document-client";
import { countBlanks, docPlainText, emptyDoc } from "@/lib/doc/model";
import { applyLook } from "@/lib/doc/restyle";
import { parseDoc, validateDoc } from "@/lib/doc/schema";
import { formatDate } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { isIsoDate, todayISO } from "@/lib/invoices";
import { fillContract } from "@/lib/contract/fill";
import { TEMPLATE_VERSION } from "@/lib/contract/template";
import { parseContractForm } from "@/lib/contract/validation";
import { planError } from "@/lib/plan";
import { parseSignatureImage } from "@/lib/signing";
import type { Contract } from "@/lib/types";

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string>;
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

/** Step 2–3: save the form answers and generate the contract text. */
export async function createContract(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const blocked = await planError("job");
  if (blocked) return { error: blocked };

  const parsed = parseContractForm(formData);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= t.errors.required;
    }
    return { error: t.errors.invalidForm, fieldErrors };
  }
  const f = parsed.data;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", user.id)
    .maybeSingle();

  const { content, llmFilled } = await fillContract({
    freelancerName: profile?.full_name || user.user_metadata?.full_name || user.email!,
    freelancerEmail: profile?.email || user.email!,
    projectName: f.project_name,
    clientName: f.client_name,
    clientEmail: f.client_email,
    scope: f.scope,
    deliverables: f.deliverables,
    revisions: f.revisions,
    totalAmount: f.total_amount,
    currency: f.currency,
    milestones: f.milestones,
    deadline: f.deadline,
    paymentTerms: f.payment_terms,
    lateTerms: f.late_payment_terms,
  });

  // CRM: use the picked client if it is the user's, else find/create by email.
  const picked = String(formData.get("client_id") ?? "");
  let clientId: string | null = null;
  if (picked) {
    const { data: own } = await supabase.from("clients").select("id").eq("id", picked).maybeSingle();
    clientId = own?.id ?? null;
  }
  if (!clientId) {
    const found = await documentClient(supabase, user.id, { name: f.client_name, email: f.client_email });
    if (found.error !== undefined) return { error: found.error };
    clientId = found.id;
  }

  const row: Record<string, unknown> = {
    owner_id: user.id,
    ...f,
    content,
    llm_filled: llmFilled,
    template_version: TEMPLATE_VERSION,
  };
  let { data, error } = await supabase
    .from("contracts")
    .insert(clientId ? { ...row, client_id: clientId } : row)
    .select("id")
    .single();
  // CRM migration (0003) not applied yet: save the contract without the link.
  if (error?.code === "PGRST204" && error.message.includes("client_id")) {
    console.warn("contracts.client_id missing — run supabase/migrations/0003_crm.sql");
    clientId = null;
    ({ data, error } = await supabase.from("contracts").insert(row).select("id").single());
  }

  if (error || !data) {
    console.error(error);
    return { error: t.errors.generic };
  }

  await logActivity(supabase, user.id, clientId, "contract", `Contract drafted: ${f.project_name}`);
  revalidatePath("/dashboard");
  if (clientId) revalidatePath(`/clients/${clientId}`);
  redirect(`/contracts/${data.id}`);
}

/** Free-form contract: create a blank designed document and open the designer. */
export async function createDesignedContract(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const blocked = await planError("job");
  if (blocked) return { error: blocked };

  const title = String(formData.get("project_name") ?? "").trim().slice(0, 200);
  let clientName = String(formData.get("client_name") ?? "").trim().slice(0, 200);
  let clientEmail = String(formData.get("client_email") ?? "").trim().slice(0, 320);
  const amount = Number(String(formData.get("total_amount") ?? "").trim() || 0);
  const currency = formData.get("currency") === "BDT" ? "BDT" : "USD";
  const picked = String(formData.get("client_id") ?? "");

  let clientId: string | null = null;
  if (picked) {
    const { data: own } = await supabase.from("clients").select("id, name, email").eq("id", picked).maybeSingle();
    if (own) {
      clientId = own.id;
      clientName ||= own.name;
      clientEmail ||= own.email;
    }
  }

  const fieldErrors: Record<string, string> = {};
  if (!title) fieldErrors.project_name = t.errors.required;
  if (!clientName) fieldErrors.client_name = t.errors.required;
  if (clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) fieldErrors.client_email = t.errors.required;
  if (!Number.isFinite(amount) || amount < 0) fieldErrors.total_amount = t.errors.required;
  if (Object.keys(fieldErrors).length) return { error: t.errors.invalidForm, fieldErrors };

  const templateId = String(formData.get("template") ?? "blank");
  let doc = emptyDoc();
  /** Nothing left to write: it can be read and sent straight away. */
  let finished = false;
  if (templateId.startsWith("u:")) {
    // One of the user's own saved templates (RLS keeps it to their own).
    const { data: saved } = await supabase
      .from("contract_templates")
      .select("doc")
      .eq("id", templateId.slice(2))
      .maybeSingle();
    const parsed = saved ? validateDoc(saved.doc) : null;
    if (!parsed || !("doc" in parsed)) return { error: t.errors.templateMissing };
    doc = parsed.doc;
  } else if (isTemplateId(templateId)) {
    const branding = await getBranding(supabase, user.id, user.email ?? "");
    const day = String(formData.get("delivery") ?? "");
    const advance = Number(formData.get("advance") ?? 50);
    const built = buildTemplate(templateId, {
      title,
      clientName,
      freelancerName: branding.business_name || branding.full_name || "Freelancer",
      amount: amount || null,
      currency,
      date: formatDate(todayISO()),
      logo: branding.logo,
      work: String(formData.get("work") ?? "")
        .split("\n")
        .map((w) => w.trim().slice(0, 300))
        .filter(Boolean)
        .slice(0, 50),
      delivery: isIsoDate(day) ? formatDate(day) : undefined,
      advance: Number.isFinite(advance) ? advance : 50,
    });
    if (built) {
      doc = applyLook(built, { theme: String(formData.get("theme") ?? ""), fonts: String(formData.get("fonts") ?? "") });
      finished = countBlanks(doc) === 0;
    }
  }

  if (!clientId) {
    const found = await documentClient(supabase, user.id, { name: clientName, email: clientEmail });
    if (found.error !== undefined) return { error: found.error };
    clientId = found.id;
  }

  const result = await insertDesignedContract(supabase, user.id, {
    title,
    clientName,
    clientEmail,
    clientId,
    amount,
    currency,
    doc,
  });
  if ("error" in result) return { error: t.errors.generic };

  revalidatePath("/dashboard");
  redirect(`/contracts/${result.id}${finished ? "" : "/design"}`);
}

/** Autosave from the designer (drafts only). */
export async function saveDoc(id: string, json: string): Promise<{ ok?: boolean; error?: string }> {
  const { t } = await getDict();
  const { supabase } = await requireUser();
  const doc = parseDoc(json);
  if (!doc) return { error: t.errors.invalidForm };

  const { data, error } = await supabase
    .from("contracts")
    .update({ doc, content: docPlainText(doc) })
    .eq("id", id)
    .eq("status", "draft")
    .select("id");
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  if (!data?.length) return { error: t.errors.notDraft };
  return { ok: true };
}

/** Step 4a: freelancer edits the generated text (drafts only). */
export async function saveContent(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { t } = await getDict();
  const { supabase } = await requireUser();
  const content = String(formData.get("content") ?? "");
  if (!content.trim()) return { error: t.errors.required };

  // RLS only allows updating the owner's own drafts.
  const { data, error } = await supabase
    .from("contracts")
    .update({ content })
    .eq("id", id)
    .eq("status", "draft")
    .select("id");

  if (error) return { error: t.errors.generic };
  if (!data?.length) return { error: t.errors.notDraft };

  revalidatePath(`/contracts/${id}`);
  return { ok: true };
}

/** Step 4b: freelancer signs and gets the unique client link. */
export async function sendContract(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();

  const name = String(formData.get("signer_name") ?? "").trim();
  if (!name || formData.get("agree") !== "on") return { error: t.errors.nameRequired };
  const signatureImage = parseSignatureImage(formData.get("signature_image"));
  if (!signatureImage) return { error: t.capture.needImage };

  const { data: contract } = await supabase
    .from("contracts")
    .select("*")
    .eq("id", id)
    .maybeSingle<Contract>();
  if (!contract) return { error: t.errors.generic };
  if (contract.status !== "draft") return { error: t.errors.notDraft };

  const token = await signAndSendContract(supabase, user, contract, name, signatureImage);
  if (!token) return { error: t.errors.generic };

  revalidatePath(`/contracts/${id}`);
  revalidatePath("/dashboard");
  if (contract.client_id) revalidatePath(`/clients/${contract.client_id}`);
  return { ok: true };
}

export async function deleteContract(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("contracts").delete().eq("id", id).eq("status", "draft");
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
