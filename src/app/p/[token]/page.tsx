import type { Metadata } from "next";
import { BrandMark, brandName } from "@/components/agreement";
import { IconCheckCircle, IconFile } from "@/components/icons";
import { DesignedProposal } from "@/components/proposal/designed-proposal";
import { ProposalRespond } from "@/components/proposal/proposal-respond";
import { getBranding } from "@/lib/branding";
import { formatDate, formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { proposalState } from "@/lib/proposals";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";
import type { Proposal } from "@/lib/types";

// Keep the private link out of search engines.
export const metadata: Metadata = { title: "Proposal", robots: { index: false, follow: false } };

/** The client's view of a proposal: no account needed, the link is the key. */
export default async function PublicProposalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Clients are often abroad: English, like the signing page.
  const { t } = await getDict("en");
  const tp = t.proposals.public;
  const admin = createAdminClient();
  const { data: proposal } =
    token.length >= 20
      ? await admin.from("proposals").select("*").eq("share_token", token).maybeSingle<Proposal>()
      : { data: null };

  if (!proposal || proposal.status === "draft") {
    return (
      <div className="page-narrow">
        <div className="card flex flex-col items-center py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-seal-50 text-seal-600">
            <IconFile size={26} />
          </span>
          <p className="mt-5 text-lg font-semibold">{tp.notFound}</p>
        </div>
      </div>
    );
  }

  // First open by someone other than the freelancer: tell the freelancer.
  if (!proposal.viewed_at) {
    const user = await getUser();
    if (user?.id !== proposal.owner_id) {
      await admin.from("proposals").update({ viewed_at: new Date().toISOString() }).eq("id", proposal.id).is("viewed_at", null);
    }
  }

  const [branding, contractRes, invoiceRes] = await Promise.all([
    getBranding(admin, proposal.owner_id),
    proposal.contract_id
      ? admin.from("contracts").select("status, share_token").eq("id", proposal.contract_id).maybeSingle()
      : Promise.resolve({ data: null }),
    proposal.invoice_id ? admin.from("invoices").select("share_token").eq("id", proposal.invoice_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const contract = contractRes.data as { status: string; share_token: string | null } | null;
  const invoiceToken = (invoiceRes.data as { share_token: string } | null)?.share_token;
  const state = proposalState(proposal);
  const business = brandName(branding);

  return (
    <div className="mx-auto w-full max-w-[52rem] space-y-6 px-4 py-8 sm:px-6">
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandMark branding={branding} size={48} />
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{tp.from}</p>
            <p className="text-lg font-bold">{business}</p>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{proposal.title}</p>
          <p className="font-display text-2xl font-bold text-brand-800">{formatMoney(Number(proposal.total), proposal.currency)}</p>
          {proposal.valid_until && (
            <p className="text-xs text-slate-500">
              {tp.validUntil} {formatDate(proposal.valid_until)}
            </p>
          )}
        </div>
      </div>

      <DesignedProposal proposal={proposal} branding={branding} />

      {state === "sent" && <ProposalRespond token={token} hasContract={Boolean(contract && contract.status !== "draft")} t={tp} />}

      {state === "expired" && <div className="card py-8 text-center font-semibold text-amber-800">{tp.expired}</div>}

      {state === "declined" && <div className="card py-8 text-center font-semibold text-slate-700">{tp.declinedDone}</div>}

      {state === "accepted" && (
        <div className="card flex flex-col items-center gap-4 border-brand-200 bg-brand-50/60 py-8 text-center">
          <IconCheckCircle size={40} className="text-brand-700" />
          <p className="text-lg font-semibold text-brand-800">{tp.acceptedDone}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {contract?.share_token && contract.status === "sent" && (
              <a href={`/sign/${contract.share_token}`} className="btn-primary px-6 py-3">
                {tp.signNext} →
              </a>
            )}
            {invoiceToken && (
              <a href={`/i/${invoiceToken}`} className="btn-primary px-6 py-3">
                {tp.viewInvoice} →
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
