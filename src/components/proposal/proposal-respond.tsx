"use client";

import { useActionState, useState } from "react";
import { acceptProposal, declineProposal, type RespondState } from "@/app/actions/proposals";
import { IconCheckCircle } from "@/components/icons";
import type { Dict } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";

/** The client's accept / decline box on the public proposal page. */
export function ProposalRespond({ token, hasContract, t }: { token: string; hasContract: boolean; t: Dict["proposals"]["public"] }) {
  const [accepted, accept, accepting] = useActionState<RespondState, FormData>(acceptProposal.bind(null, token), {});
  const [declined, decline, declining] = useActionState<RespondState, FormData>(declineProposal.bind(null, token), {});
  const [showDecline, setShowDecline] = useState(false);

  if (accepted.accepted) {
    return (
      <div className="card flex flex-col items-center gap-4 border-brand-200 bg-brand-50/60 py-8 text-center">
        <IconCheckCircle size={40} className="text-brand-700" />
        <p className="text-lg font-semibold text-brand-800">{t.acceptedDone}</p>
        {accepted.accepted.invoiceUrl && (
          <a href={accepted.accepted.invoiceUrl} className="btn-primary px-6 py-3">
            {t.viewInvoice} →
          </a>
        )}
      </div>
    );
  }
  if (declined.declined) {
    return <div className="card py-8 text-center text-lg font-semibold text-slate-700">{t.declinedDone}</div>;
  }

  return (
    <section className="space-y-3">
      <h2 className="display text-2xl">{t.respondTitle}</h2>
      <form onSubmit={submitWithoutReset(accept)} className="card space-y-4">
        <p className="text-sm text-slate-600">{hasContract ? t.acceptHelpContract : t.acceptHelp}</p>
        <div>
          <label className="label" htmlFor="pr-name">
            {t.yourName}
          </label>
          <input id="pr-name" name="responder_name" required maxLength={200} autoComplete="name" className="input" />
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="agree" required className="mt-1 size-4 accent-brand-600" />
          <span>{t.agree}</span>
        </label>
        {accepted.error && <p className="text-sm font-medium text-seal-700">{accepted.error}</p>}
        <button className="btn-primary w-full py-3 text-base" disabled={accepting}>
          {accepting ? t.accepting : hasContract ? t.acceptAndSign : t.accept}
        </button>
      </form>

      {showDecline ? (
        <form onSubmit={submitWithoutReset(decline)} className="card space-y-3">
          <label className="label" htmlFor="pr-reason">
            {t.declineOpen}
          </label>
          <textarea id="pr-reason" name="reason" rows={3} maxLength={2000} placeholder={t.reasonPh} className="input" />
          {declined.error && <p className="text-sm font-medium text-seal-700">{declined.error}</p>}
          <button className="btn-secondary w-full py-2.5 text-seal-700" disabled={declining}>
            {declining ? t.declining : t.decline}
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setShowDecline(true)} className="block w-full text-center text-sm font-medium text-slate-500 hover:text-ink hover:underline">
          {t.declineOpen}
        </button>
      )}
    </section>
  );
}
