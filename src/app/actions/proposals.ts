"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getBranding } from "@/lib/branding";
import { signAndSendContract } from "@/lib/contract-send";
import { insertDesignedContract } from "@/lib/contracts-store";
import { logActivity, str } from "@/lib/crm";
import { documentClient } from "@/lib/document-client";
import { buildProposalTemplate, isProposalTemplateId } from "@/lib/doc/proposal-templates";
import { emptyDoc, type Doc } from "@/lib/doc/model";
import { applyLook } from "@/lib/doc/restyle";
import { parseDoc, validateDoc } from "@/lib/doc/schema";
import { buildTemplate, isTemplateId } from "@/lib/doc/templates";
import { formatDate, formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { cleanItems, isIsoDate, itemsTotal, todayISO } from "@/lib/invoices";
import { planError } from "@/lib/plan";
import { createAdvanceInvoice } from "@/lib/proposal-flow";
import { proposalState } from "@/lib/proposals";
import { newShareToken, parseSignatureImage, requestFingerprint } from "@/lib/signing";
import { findRow } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Contract, Currency, InvoiceItem, Proposal } from "@/lib/types";

export interface ProposalFormState {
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

function refresh(id?: string, clientId?: string | null) {
  revalidatePath("/proposals");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/proposals/${id}`);
  if (clientId) revalidatePath(`/clients/${clientId}`);
}

/** Loads a saved template of this kind (RLS keeps it to the user's own). */
async function savedTemplate(supabase: Awaited<ReturnType<typeof createClient>>, id: string, kind: "proposal" | "contract") {
  const { data } = await supabase.from("contract_templates").select("doc").eq("id", id).eq("kind", kind).maybeSingle();
  const parsed = data ? validateDoc(data.doc, kind) : null;
  return parsed && "doc" in parsed ? parsed.doc : null;
}

export async function createProposal(_prev: ProposalFormState, formData: FormData): Promise<ProposalFormState> {
  const { t } = await getDict();
  const f = t.proposals.form;
  const { supabase, user } = await requireUser();
  const blocked = await planError("job");
  if (blocked) return { error: blocked };

  let items: InvoiceItem[];
  try {
    items = cleanItems(JSON.parse(String(formData.get("items") ?? "[]")));
  } catch {
    items = [];
  }
  if (items.length === 0) return { error: t.invoices.form.needItem };

  const title = str(formData, "title", 200);
  let clientName = str(formData, "client_name", 200);
  let clientEmail = str(formData, "client_email", 320);
  const currency: Currency = formData.get("currency") === "USD" ? "USD" : "BDT";
  const validUntil = str(formData, "valid_until", 10);
  const advance = Math.round(Number(str(formData, "advance_percent", 3) || 0));
  if (!title || (validUntil && !isIsoDate(validUntil))) return { error: t.errors.invalidForm };
  if (validUntil && validUntil < todayISO()) return { error: f.badValidUntil };
  if (!Number.isFinite(advance) || advance < 0 || advance > 100) return { error: t.errors.invalidForm };
  if (clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) return { error: t.errors.invalidForm };

  let clientId: string | null = null;
  const picked = str(formData, "client_id", 40);
  if (picked && picked !== "new") {
    const { data: cl } = await supabase.from("clients").select("id, name, email").eq("id", picked).maybeSingle();
    if (cl) {
      clientId = cl.id;
      clientName ||= cl.name;
      clientEmail ||= cl.email;
    }
  }
  if (!clientName) return { error: t.errors.invalidForm };

  const branding = await getBranding(supabase, user.id, user.email ?? "");

  // The proposal's design. The colours and lettering go on its ready-made agreement too.
  const look = { theme: str(formData, "theme", 20), fonts: str(formData, "fonts", 20) };
  const delivery = str(formData, "delivery", 10);
  const templateId = str(formData, "template", 60) || "emerald";
  let doc: Doc;
  if (templateId.startsWith("u:")) {
    const saved = await savedTemplate(supabase, templateId.slice(2), "proposal");
    if (!saved) return { error: t.errors.templateMissing };
    doc = saved;
  } else {
    const built = buildProposalTemplate(templateId, { logo: branding.logo });
    doc = built ? applyLook(built, look) : emptyDoc("proposal");
  }

  // The agreement the client signs after accepting (optional).
  const contractTemplate = str(formData, "contract_template", 60) || "none";
  let contractDoc: Doc | null = null;
  if (contractTemplate.startsWith("u:")) {
    contractDoc = await savedTemplate(supabase, contractTemplate.slice(2), "contract");
    if (!contractDoc) return { error: t.errors.templateMissing };
  } else if (isTemplateId(contractTemplate)) {
    const built = buildTemplate(contractTemplate, {
      title,
      clientName,
      freelancerName: branding.business_name || branding.full_name || "Freelancer",
      amount: itemsTotal(items) || null,
      currency,
      date: formatDate(todayISO()),
      logo: branding.logo,
      work: items.map((i) => i.description),
      delivery: isIsoDate(delivery) ? formatDate(delivery) : "",
      advance,
    });
    contractDoc = built && applyLook(built, look);
  } else if (contractTemplate === "blank") {
    contractDoc = emptyDoc("contract");
  }

  if (!clientId) {
    const found = await documentClient(supabase, user.id, { name: clientName, email: clientEmail });
    if (found.error !== undefined) return { error: found.error };
    clientId = found.id;
  }

  let contractId: string | null = null;
  if (contractDoc) {
    const made = await insertDesignedContract(supabase, user.id, {
      title,
      clientName,
      clientEmail,
      clientId,
      amount: itemsTotal(items),
      currency,
      doc: contractDoc,
    });
    if ("error" in made) return { error: t.errors.generic };
    contractId = made.id;
  }

  const { data, error } = await supabase
    .from("proposals")
    .insert({
      owner_id: user.id,
      client_id: clientId,
      contract_id: contractId,
      title,
      client_name: clientName,
      client_email: clientEmail,
      items,
      currency,
      total: itemsTotal(items),
      advance_percent: advance,
      valid_until: validUntil || null,
      doc,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error(error);
    if (contractId) await supabase.from("contracts").delete().eq("id", contractId).eq("status", "draft");
    return { error: t.errors.generic };
  }

  await logActivity(supabase, user.id, clientId, "note", `Proposal drafted: ${title} · ${formatMoney(itemsTotal(items), currency)}`);
  refresh(undefined, clientId);
  // Straight to the finished proposal, ready to send. The designer is one click away there.
  redirect(`/proposals/${data.id}`);
}

/** Autosave from the proposal designer (drafts only: a sent proposal is what the client sees). */
export async function saveProposalDoc(id: string, json: string): Promise<{ ok?: boolean; error?: string }> {
  const { t } = await getDict();
  const { supabase } = await requireUser();
  const doc = parseDoc(json, "proposal");
  if (!doc) return { error: t.errors.invalidForm };
  const { data, error } = await supabase.from("proposals").update({ doc }).eq("id", id).eq("status", "draft").select("id");
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  if (!data?.length) return { error: t.errors.notDraft };
  revalidatePath(`/proposals/${id}`);
  return { ok: true };
}

/**
 * Sends the proposal: the freelancer signs the linked agreement now (so the
 * client can sign right after accepting) and gets the client link.
 */
export async function sendProposal(id: string, _prev: ProposalFormState, formData: FormData): Promise<ProposalFormState> {
  const { t } = await getDict();
  const { supabase, user } = await requireUser();
  const { data: p } = await supabase.from("proposals").select("*").eq("id", id).maybeSingle<Proposal>();
  if (!p) return { error: t.errors.generic };
  if (p.status !== "draft") return { error: t.errors.notDraft };
  if (formData.get("agree") !== "on") return { error: t.errors.nameRequired };

  if (p.contract_id) {
    const { data: contract } = await supabase.from("contracts").select("*").eq("id", p.contract_id).maybeSingle<Contract>();
    if (contract?.status === "draft") {
      const name = str(formData, "signer_name", 200);
      const image = parseSignatureImage(formData.get("signature_image"));
      if (!name) return { error: t.errors.nameRequired };
      if (!image) return { error: t.capture.needImage };
      if (!(await signAndSendContract(supabase, user, contract, name, image))) return { error: t.errors.generic };
      revalidatePath(`/contracts/${contract.id}`);
    } else if (contract?.status === "signed") {
      return { error: t.proposals.detail.contractAlreadySigned };
    }
  }

  const { error } = await supabase
    .from("proposals")
    .update({ status: "sent", share_token: newShareToken(), sent_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "draft");
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }
  await logActivity(supabase, user.id, p.client_id, "email", `Proposal sent: ${p.title} · ${formatMoney(Number(p.total), p.currency)}`);
  refresh(id, p.client_id);
  return {};
}

export async function deleteProposal(id: string) {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("proposals")
    .delete()
    .eq("id", id)
    .neq("status", "accepted")
    .select("client_id, contract_id")
    .maybeSingle();
  // Its agreement goes too while nobody has signed it yet.
  if (data?.contract_id) await supabase.from("contracts").delete().eq("id", data.contract_id).eq("status", "draft");
  refresh(undefined, data?.client_id);
  redirect("/proposals");
}

// ------------------------------------------------------------- client side

export interface RespondState {
  error?: string;
  /** Accepted with no agreement to sign: the advance invoice, if any. */
  accepted?: { invoiceUrl: string | null };
  declined?: boolean;
}

async function openProposal(token: string) {
  const hit = token.length < 20 ? null : await findRow<Proposal>("proposals", "share_token", token);
  return hit && { admin: hit.db, p: hit.found };
}

/** The client accepts from the public link (no account). */
export async function acceptProposal(token: string, _prev: RespondState, formData: FormData): Promise<RespondState> {
  const { t } = await getDict("en");
  const tp = t.proposals.public;
  const name = str(formData, "responder_name", 200);
  if (!name || formData.get("agree") !== "on") return { error: t.errors.nameRequired };

  const open = await openProposal(token);
  if (!open) return { error: tp.notFound };
  const { admin, p } = open;
  const state = proposalState(p);
  if (state === "expired") return { error: tp.expired };
  if (state !== "sent") return { error: tp.alreadyAnswered };

  const { ip } = await requestFingerprint();
  const { data: updated } = await admin
    .from("proposals")
    .update({ status: "accepted", responded_at: new Date().toISOString(), responder_name: name, responder_ip: ip })
    .eq("id", p.id)
    .eq("status", "sent")
    .select("id");
  if (!updated?.length) return { error: tp.alreadyAnswered };

  await logActivity(admin, p.owner_id, p.client_id, "note", `Proposal accepted by ${name}: ${p.title}`);
  if (p.client_id) await admin.from("clients").update({ status: "active" }).eq("id", p.client_id).eq("status", "lead");
  revalidatePath(`/proposals/${p.id}`);
  revalidatePath("/proposals");

  // Next: sign the agreement. Without one, the advance invoice comes right away.
  if (p.contract_id) {
    const { data: contract } = await admin.from("contracts").select("status, share_token").eq("id", p.contract_id).maybeSingle();
    if (contract?.share_token && contract.status !== "draft") redirect(`/sign/${contract.share_token}`);
  }
  const invoiceToken = await createAdvanceInvoice(admin, { ...p, status: "accepted" });
  revalidatePath("/invoices");
  return { accepted: { invoiceUrl: invoiceToken ? `/i/${invoiceToken}` : null } };
}

export async function declineProposal(token: string, _prev: RespondState, formData: FormData): Promise<RespondState> {
  const { t } = await getDict("en");
  const tp = t.proposals.public;
  const open = await openProposal(token);
  if (!open) return { error: tp.notFound };
  const { admin, p } = open;
  if (p.status !== "sent") return { error: tp.alreadyAnswered };

  const reason = str(formData, "reason", 2000);
  const { ip } = await requestFingerprint();
  const { data: updated } = await admin
    .from("proposals")
    .update({ status: "declined", responded_at: new Date().toISOString(), decline_reason: reason, responder_ip: ip })
    .eq("id", p.id)
    .eq("status", "sent")
    .select("id");
  if (!updated?.length) return { error: tp.alreadyAnswered };

  await logActivity(admin, p.owner_id, p.client_id, "note", `Proposal declined: ${p.title}${reason ? ` — "${reason}"` : ""}`);
  revalidatePath(`/proposals/${p.id}`);
  revalidatePath("/proposals");
  return { declined: true };
}
