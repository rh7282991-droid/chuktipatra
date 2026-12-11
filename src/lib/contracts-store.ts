import type { SupabaseClient } from "@supabase/supabase-js";
import { findOrCreateClient, logActivity } from "@/lib/crm";
import { docPlainText, type Doc } from "@/lib/doc/model";
import type { Currency } from "@/lib/types";

/** Inserts a draft designed contract (and its client, if new). Used by the
 *  new-contract form and by the MCP endpoint. */
export async function insertDesignedContract(
  supabase: SupabaseClient,
  ownerId: string,
  input: {
    title: string;
    clientName: string;
    clientEmail: string;
    clientId: string | null;
    amount: number;
    currency: Currency;
    doc: Doc;
  },
): Promise<{ id: string; clientId: string | null } | { error: string }> {
  const clientId =
    input.clientId ?? (await findOrCreateClient(supabase, ownerId, { name: input.clientName, email: input.clientEmail }));

  const { data, error } = await supabase
    .from("contracts")
    .insert({
      owner_id: ownerId,
      project_name: input.title,
      client_name: input.clientName,
      client_email: input.clientEmail,
      client_id: clientId,
      scope: "",
      deliverables: "",
      revisions: 0,
      total_amount: input.amount,
      currency: input.currency,
      milestones: [],
      deadline: null,
      payment_terms: "",
      late_payment_terms: "",
      content: docPlainText(input.doc),
      doc: input.doc,
      template_version: "designer-v1",
      llm_filled: false,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error(error);
    return { error: error?.message ?? "insert failed" };
  }

  await logActivity(supabase, ownerId, clientId, "contract", `Contract drafted: ${input.title}`);
  return { id: data.id as string, clientId };
}
