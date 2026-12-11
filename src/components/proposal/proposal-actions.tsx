"use client";

import { useActionState, useState } from "react";
import { sendProposal, type ProposalFormState } from "@/app/actions/proposals";
import { IconMail, IconSend } from "@/components/icons";
import { SignatureCapture } from "@/components/signature-capture";
import type { Dict } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";

type T = Dict["proposals"]["detail"];

/** Send step. With a draft contract the freelancer signs it here too. */
export function ProposalSendPanel({
  id,
  signContract,
  defaultName,
  t,
  tc,
}: {
  id: string;
  /** The linked contract is still a draft: sign it while sending. */
  signContract: boolean;
  defaultName: string;
  t: T;
  tc: Dict["capture"];
}) {
  const [state, action, pending] = useActionState<ProposalFormState, FormData>(sendProposal.bind(null, id), {});
  const [name, setName] = useState(defaultName);
  const [hasImage, setHasImage] = useState(false);

  return (
    <form onSubmit={submitWithoutReset(action)} className="card space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <IconSend size={19} className="text-brand-700" />
          {t.sendTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{signContract ? t.sendHelp : t.sendHelpNoContract}</p>
      </div>
      {signContract && (
        <>
          <div>
            <label className="label" htmlFor="pr-signer">
              {t.yourName}
            </label>
            <input
              id="pr-signer"
              name="signer_name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
              className="input font-serif text-lg italic"
            />
          </div>
          <SignatureCapture t={tc} signerName={name} onChange={setHasImage} />
        </>
      )}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" required className="mt-1 size-4 accent-brand-600" />
        <span>{signContract ? t.agree : t.agreeNoContract}</span>
      </label>
      {state.error && <p className="text-sm font-medium text-seal-700">{state.error}</p>}
      <button className="btn-primary w-full py-3" disabled={pending || (signContract && !hasImage)}>
        {pending ? t.sending : signContract ? t.send : t.sendNoContract}
      </button>
    </form>
  );
}

/** The client link, with copy / WhatsApp / email. */
export function ProposalShare({
  url,
  email,
  message,
  subject,
  t,
}: {
  url: string;
  email: string;
  message: string;
  subject: string;
  t: T;
}) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("", url);
    }
  }
  return (
    <div className="card space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold">{t.linkTitle}</h2>
        <p className="mt-1 text-sm text-slate-600">{t.linkHelp}</p>
      </div>
      <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Proposal link" className="input bg-slate-50 font-mono text-sm" />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <button type="button" onClick={copy} className="btn-primary">
          {copied ? t.copied : t.copy}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="btn-secondary">
          {t.whatsapp}
        </a>
        <a
          href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}
          className="btn-secondary sm:col-span-2 lg:col-span-1 xl:col-span-2"
        >
          <IconMail size={17} />
          {t.email}
        </a>
      </div>
    </div>
  );
}
