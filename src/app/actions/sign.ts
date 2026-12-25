"use server";

import { revalidatePath } from "next/cache";
import { syncSoon } from "@/lib/connections";
import { logActivity } from "@/lib/crm";
import { findRow } from "@/lib/supabase/admin";
import { getDict } from "@/lib/i18n";
import { hashContent, signableContent, parseSignatureImage, requestFingerprint } from "@/lib/signing";
import { createAdvanceInvoice } from "@/lib/proposal-flow";
import type { Contract, Proposal } from "@/lib/types";

export interface SignState {
  error?: string;
  ok?: boolean;
  /** The advance invoice made from the accepted proposal. */
  invoiceUrl?: string;
}

/** Step 5: the client signs from the public link (no account). */
export async function signAsClient(
  token: string,
  _prev: SignState,
  formData: FormData,
): Promise<SignState> {
  const { t } = await getDict("en");
  const name = String(formData.get("signer_name") ?? "").trim();
  if (!name || formData.get("agree") !== "on") return { error: t.errors.nameRequired };
  const signatureImage = parseSignatureImage(formData.get("signature_image"));
  if (!signatureImage) return { error: t.capture.needImage };

  const hit = await findRow<Contract>("contracts", "share_token", token);
  if (!hit) return { error: t.sign.notFound };
  const { db: admin, found: contract } = hit;
  if (contract.status === "signed") return { error: t.sign.already };
  if (contract.status !== "sent") return { error: t.sign.notFound };

  // A contract that came with a proposal: not signable once the proposal was declined.
  const { data: proposal } = await admin
    .from("proposals")
    .select("*")
    .eq("contract_id", contract.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<Proposal>();
  if (proposal?.status === "declined") return { error: t.sign.notFound };

  const { ip, userAgent } = await requestFingerprint();
  const signedAt = new Date().toISOString();

  // unique(contract_id, party) stops a double signature.
  const { error: sigError } = await admin.from("signatures").insert({
    contract_id: contract.id,
    party: "client",
    signer_name: name,
    signer_email: contract.client_email,
    ip_address: ip,
    user_agent: userAgent,
    content_hash: hashContent(signableContent(contract)),
    signature_image: signatureImage,
    signed_at: signedAt,
  });
  if (sigError) {
    return { error: sigError.code === "23505" ? t.sign.already : t.errors.generic };
  }

  const { error } = await admin
    .from("contracts")
    .update({ status: "signed", signed_at: signedAt })
    .eq("id", contract.id)
    .eq("status", "sent");
  if (error) {
    console.error(error);
    return { error: t.errors.generic };
  }

  // CRM: note it on the client's timeline and mark the client active.
  if (contract.client_id) {
    await logActivity(admin, contract.owner_id, contract.client_id, "contract", `Contract signed by ${name}: ${contract.project_name}`);
    await admin.from("clients").update({ status: "active" }).eq("id", contract.client_id).eq("status", "lead");
    revalidatePath(`/clients/${contract.client_id}`);
  }

  // Proposal → contract → invoice: signing accepts the proposal (if not done yet)
  // and bills the advance straight away.
  let invoiceUrl: string | undefined;
  if (proposal && proposal.status !== "draft") {
    if (proposal.status === "sent") {
      await admin
        .from("proposals")
        .update({ status: "accepted", responded_at: signedAt, responder_name: name })
        .eq("id", proposal.id)
        .eq("status", "sent");
    }
    const invoiceToken = await createAdvanceInvoice(admin, { ...proposal, status: "accepted" });
    if (invoiceToken) invoiceUrl = `/i/${invoiceToken}`;
    revalidatePath(`/proposals/${proposal.id}`);
    revalidatePath("/proposals");
    revalidatePath("/invoices");
  }

  syncSoon(admin, contract.owner_id);
  revalidatePath(`/sign/${token}`);
  revalidatePath(`/contracts/${contract.id}`);
  revalidatePath("/dashboard");
  return { ok: true, invoiceUrl };
}
