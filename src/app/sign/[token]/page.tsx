import type { Metadata } from "next";
import { AgreementDocument, BrandMark, brandName } from "@/components/agreement";
import { DocView } from "@/components/doc/doc-view";
import { IconCheckCircle, IconDownload, IconFile, IconShield } from "@/components/icons";
import { SignForm } from "@/components/sign-form";
import { SignatureList } from "@/components/signature-list";
import { StatusSteps } from "@/components/status-badge";
import { formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { getSharedContract } from "@/lib/shared-contract";
import { createAdminClient } from "@/lib/supabase/admin";

// Keep the private link out of search engines.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function SignPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Clients are often abroad: English unless they chose otherwise.
  const { t } = await getDict("en");
  const shared = await getSharedContract(token);

  if (!shared) {
    return (
      <div className="page-narrow">
        <div className="card flex flex-col items-center py-14 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-seal-50 text-seal-600">
            <IconFile size={26} />
          </span>
          <p className="mt-5 text-lg font-semibold">{t.sign.notFound}</p>
        </div>
      </div>
    );
  }
  const { contract, freelancerName, branding } = shared;
  const business = brandName(branding);

  // Came from a proposal: once signed, point the client to the advance invoice.
  let invoiceUrl: string | null = null;
  if (contract.status === "signed") {
    const admin = createAdminClient();
    const { data: p } = await admin
      .from("proposals")
      .select("invoice_id")
      .eq("contract_id", contract.id)
      .not("invoice_id", "is", null)
      .limit(1)
      .maybeSingle();
    if (p?.invoice_id) {
      const { data: inv } = await admin.from("invoices").select("share_token").eq("id", p.invoice_id).maybeSingle();
      if (inv) invoiceUrl = `/i/${inv.share_token}`;
    }
  }

  return (
    <div className="page-narrow space-y-6">
      {/* Who sent it, for how much */}
      <div className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark branding={branding} size={48} />
            <div>
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{t.sign.from}</p>
              <p className="text-lg font-bold">{business}</p>
              {business !== freelancerName && freelancerName && (
                <p className="text-sm text-slate-500">{freelancerName}</p>
              )}
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{contract.project_name}</p>
            <p className="font-display text-2xl font-bold text-brand-800">
              {formatMoney(contract.total_amount, contract.currency)}
            </p>
          </div>
        </div>
        <div className="border-t border-slate-100 pt-4">
          <StatusSteps status={contract.status} labels={t.status} />
        </div>
      </div>

      <div>
        <h1 className="display text-3xl">{t.sign.title}</h1>
        <p className="mt-2 text-slate-600">{t.sign.intro}</p>
      </div>

      {contract.doc ? (
        <div className="paper-fit">
          <DocView
            doc={contract.doc}
            signatures={shared.signatures}
            names={{ left: freelancerName || branding.full_name, right: contract.client_name }}
          />
        </div>
      ) : (
        <AgreementDocument contract={contract} branding={branding} signatures={shared.signatures} />
      )}

      <SignatureList signatures={shared.signatures} t={t.contract} />

      {contract.status === "signed" ? (
        <div className="card flex flex-col items-center gap-4 border-brand-200 bg-brand-50/60 py-8 text-center">
          <IconCheckCircle size={40} className="text-brand-700" />
          <p className="text-lg font-semibold text-brand-800">{t.sign.already}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <a href={`/sign/${token}/pdf`} className={`${invoiceUrl ? "btn-secondary" : "btn-primary"} px-6 py-3`}>
              <IconDownload size={18} />
              PDF
            </a>
            {invoiceUrl && (
              <a href={invoiceUrl} className="btn-primary px-6 py-3">
                {t.sign.advanceInvoice} →
              </a>
            )}
          </div>
        </div>
      ) : (
        <section className="space-y-3">
          <h2 className="display text-2xl">{t.sign.yourSignature}</h2>
          <SignForm token={token} t={t.sign} tc={t.capture} />
          <p className="flex items-start gap-2 text-xs text-slate-500">
            <IconShield size={16} className="shrink-0 text-brand-700" />
            {t.sign.secure}
          </p>
        </section>
      )}
    </div>
  );
}
