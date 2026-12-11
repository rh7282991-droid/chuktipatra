"use client";

import { useActionState, useState } from "react";
import { signAsClient, type SignState } from "@/app/actions/sign";
import { SignatureCapture } from "@/components/signature-capture";
import type { Dict } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";

export function SignForm({
  token,
  t,
  tc,
}: {
  token: string;
  t: Dict["sign"];
  tc: Dict["capture"];
}) {
  const [state, formAction, pending] = useActionState<SignState, FormData>(
    signAsClient.bind(null, token),
    {},
  );
  const [name, setName] = useState("");
  const [hasImage, setHasImage] = useState(false);

  if (state.ok) {
    return (
      <div className="card space-y-3 border-brand-200 bg-brand-50 text-center">
        <p className="text-lg font-semibold text-brand-800">✓ {t.done}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <a href={`/sign/${token}/pdf`} className={state.invoiceUrl ? "btn-secondary" : "btn-primary"}>
            ⬇ PDF
          </a>
          {state.invoiceUrl && (
            <a href={state.invoiceUrl} className="btn-primary">
              {t.advanceInvoice} →
            </a>
          )}
        </div>
        {state.invoiceUrl && <p className="text-sm text-brand-900">{t.advanceInvoiceHelp}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={submitWithoutReset(formAction)} className="card space-y-4">
      <div>
        <label className="label" htmlFor="signer_name">
          {t.typeName}
        </label>
        <input
          className="input font-serif text-lg italic"
          id="signer_name"
          name="signer_name"
          required
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <SignatureCapture t={tc} signerName={name} onChange={setHasImage} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" required className="mt-1 size-4 accent-brand-600" />
        <span>{t.agree}</span>
      </label>
      <p className="text-xs text-slate-500">{t.legal}</p>
      {!hasImage && <p className="text-sm text-amber-700">{tc.needImage}</p>}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn-primary w-full py-3 text-base" disabled={pending || !hasImage}>
        {pending ? t.signing : t.button}
      </button>
    </form>
  );
}
