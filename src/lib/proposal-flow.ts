import type { SupabaseClient } from "@supabase/supabase-js";
import { getBranding } from "@/lib/branding";
import { logActivity } from "@/lib/crm";
import { buildInvoiceTemplate } from "@/lib/doc/invoice-templates";
import { validateDoc } from "@/lib/doc/schema";
import { formatMoney } from "@/lib/format";
import { addDays, invoiceRef, todayISO } from "@/lib/invoices";
import { insertInvoice } from "@/lib/invoices-store";
import { advanceAmount } from "@/lib/proposals";
import type { Doc } from "@/lib/doc/model";
import type { Proposal } from "@/lib/types";

/**
 * Creates the advance invoice for an accepted proposal (once; later calls
 * return the same one). Runs with the admin client from the client's side,
 * so every query names the owner explicitly. Returns the invoice's share
 * token, or null when there is no advance to bill.
 */
export async function createAdvanceInvoice(admin: SupabaseClient, proposal: Proposal): Promise<string | null> {
  if (proposal.invoice_id) {
    const { data } = await admin.from("invoices").select("share_token").eq("id", proposal.invoice_id).maybeSingle();
    return data?.share_token ?? null;
  }
  const amount = advanceAmount(Number(proposal.total), proposal.advance_percent);
  if (amount <= 0) return null;

  const owner = proposal.owner_id;
  const [savedRes, lastRes, branding] = await Promise.all([
    admin
      .from("contract_templates")
      .select("doc")
      .eq("owner_id", owner)
      .eq("kind", "invoice")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin.from("invoices").select("payment_info").eq("owner_id", owner).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    getBranding(admin, owner),
  ]);

  // The freelancer's newest invoice template if they have one, else Emerald.
  const saved = savedRes.data ? validateDoc(savedRes.data.doc, "invoice") : null;
  const doc: Doc = saved && "doc" in saved ? saved.doc : buildInvoiceTemplate("emerald", { logo: branding.logo })!;

  const today = todayISO();
  const title = `Advance (${proposal.advance_percent}%) — ${proposal.title}`.slice(0, 200);
  const created = await insertInvoice(admin, {
    owner_id: owner,
    client_id: proposal.client_id,
    contract_id: proposal.contract_id,
    title,
    client_name: proposal.client_name,
    client_email: proposal.client_email,
    items: [{ description: title, amount }],
    currency: proposal.currency,
    total: amount,
    issue_date: today,
    due_date: addDays(today, 7),
    payment_info: lastRes.data?.payment_info ?? "",
    notes: "",
    doc,
  });
  if (!created) return null;

  await admin.from("proposals").update({ invoice_id: created.id }).eq("id", proposal.id).is("invoice_id", null);
  await logActivity(
    admin,
    owner,
    proposal.client_id,
    "payment",
    `Advance invoice created: ${invoiceRef(created.number)} · ${formatMoney(amount, proposal.currency)}`,
  );
  return created.share_token;
}
