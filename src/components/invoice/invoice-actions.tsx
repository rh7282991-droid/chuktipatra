"use client";

import { useActionState, useState } from "react";
import { markInvoicePaid, markInvoiceUnpaid, type InvoiceFormState } from "@/app/actions/invoices";
import { IconCheckCircle, IconClock, IconMail, IconPrinter, IconWallet } from "@/components/icons";
import type { Dict } from "@/lib/i18n";
import type { InvoiceState } from "@/lib/types";

/** Opens WhatsApp with the message ready; the freelancer picks the chat. */
function waLink(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function InvoiceShare({
  url,
  email,
  messages,
  state,
  t,
}: {
  url: string;
  email: string;
  messages: { subject: string; send: string; remind: string };
  state: InvoiceState;
  t: Dict["invoices"]["detail"];
}) {
  const [copied, setCopied] = useState(false);
  const overdue = state === "overdue";
  const body = overdue ? messages.remind : messages.send;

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
    <div className={`card space-y-4 ${overdue ? "border-seal-100" : ""}`}>
      <div>
        <h2 className="font-display text-lg font-bold">{overdue ? t.remindTitle : t.linkTitle}</h2>
        <p className="mt-1 text-sm text-slate-600">{overdue ? t.remindHelp : t.linkHelp}</p>
      </div>
      <input
        readOnly
        value={url}
        onFocus={(e) => e.currentTarget.select()}
        aria-label="Invoice link"
        className="input bg-slate-50 font-mono text-sm"
      />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <button type="button" onClick={copy} className="btn-primary">
          {copied ? t.copied : t.copy}
        </button>
        <a href={waLink(body)} target="_blank" rel="noopener noreferrer" className="btn-secondary">
          {t.whatsapp}
        </a>
        <a
          href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(messages.subject)}&body=${encodeURIComponent(body)}`}
          className="btn-secondary"
        >
          <IconMail size={17} />
          {t.email}
        </a>
        <a href={url} target="_blank" rel="noopener noreferrer" className="btn-secondary">
          <IconPrinter size={17} />
          {t.print}
        </a>
      </div>
    </div>
  );
}

export function InvoicePayment({
  id,
  state,
  paidLine,
  today,
  t,
}: {
  id: string;
  state: InvoiceState;
  paidLine: string;
  today: string;
  t: Dict["invoices"]["detail"];
}) {
  const [formState, action, pending] = useActionState<InvoiceFormState, FormData>(markInvoicePaid.bind(null, id), {});

  if (state === "paid") {
    return (
      <div className="card space-y-3 border-brand-200 bg-brand-50/60">
        <p className="flex items-start gap-2 font-semibold text-brand-800">
          <IconCheckCircle size={22} className="shrink-0" />
          {t.paidDone}
        </p>
        <p className="text-sm text-brand-900">{paidLine}</p>
        <form action={markInvoiceUnpaid.bind(null, id)}>
          <button className="text-sm font-semibold text-slate-500 hover:text-ink hover:underline">{t.undoPaid}</button>
        </form>
      </div>
    );
  }

  return (
    <form action={action} className="card space-y-4">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
        <IconWallet size={20} className="text-brand-700" />
        {t.markPaid}
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="paid-at" className="label">
            {t.paidDate}
          </label>
          <input id="paid-at" name="paid_at" type="date" required defaultValue={today} max={today} className="input" />
        </div>
        <div>
          <label htmlFor="paid-method" className="label">
            {t.method}
          </label>
          <select id="paid-method" name="paid_method" className="input">
            {t.methods.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>
      {formState.error && <p className="text-sm font-medium text-seal-700">{formState.error}</p>}
      <button disabled={pending} className="btn-primary w-full py-3">
        <IconCheckCircle size={18} />
        {t.markPaid}
      </button>
    </form>
  );
}

export function ViewedNote({ viewed, label }: { viewed: boolean; label: string }) {
  return (
    <p
      className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${
        viewed ? "bg-sky-50 text-sky-800" : "bg-slate-100 text-slate-600"
      }`}
    >
      <IconClock size={17} />
      {label}
    </p>
  );
}
