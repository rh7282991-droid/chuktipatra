"use client";

import { useActionState, useState } from "react";
import { sendContract, type FormState } from "@/app/actions/contracts";
import { SignatureCapture } from "@/components/signature-capture";
import type { Dict } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";

export function SendPanel({
  id,
  defaultName,
  t,
  tc,
}: {
  id: string;
  defaultName: string;
  t: Dict["contract"];
  tc: Dict["capture"];
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    sendContract.bind(null, id),
    {},
  );
  const [name, setName] = useState(defaultName);
  const [hasImage, setHasImage] = useState(false);

  return (
    <form onSubmit={submitWithoutReset(formAction)} className="card space-y-4">
      <div>
        <h2 className="text-lg font-bold">{t.sendTitle}</h2>
        <p className="mt-1 text-sm text-slate-600">{t.sendHelp}</p>
      </div>
      <div>
        <label className="label" htmlFor="signer_name">
          {t.yourName}
        </label>
        <input
          className="input font-serif text-lg italic"
          id="signer_name"
          name="signer_name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoComplete="name"
        />
      </div>
      <SignatureCapture t={tc} signerName={name} onChange={setHasImage} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" required className="mt-1 size-4 accent-brand-600" />
        <span>{t.agreeSend}</span>
      </label>
      {!hasImage && <p className="text-sm text-amber-700">{tc.needImage}</p>}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn-primary w-full py-3 sm:w-auto" disabled={pending || !hasImage}>
        {pending ? t.sending : t.sendButton}
      </button>
    </form>
  );
}
