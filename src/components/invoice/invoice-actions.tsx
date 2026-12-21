"use client";

import { useActionState, useState } from "react";
import { addPayment, removePayment, type InvoiceFormState } from "@/app/actions/invoices";
import { IconCheckCircle, IconMail, IconPrinter, IconTrash, IconWallet } from "@/components/icons";
import { formatDate, formatMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";
import type { Currency, InvoicePayment as Payment, InvoiceState } from "@/lib/types";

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

/** Money that came in: what's paid, what's left, and a form for the next payment. */
export function InvoicePayment({
  id,
  state,
  total,
  left,
  currency,
  payments,
  today,
  t,
}: {
  id: string;
  state: InvoiceState;
  total: number;
  left: number;
  currency: Currency;
  payments: Payment[];
  today: string;
  t: Dict["invoices"]["detail"];
}) {
  const [formState, action, pending] = useActionState<InvoiceFormState, FormData>(addPayment.bind(null, id), {});
  const paid = state === "paid";
  const money = (n: number) => formatMoney(n, currency);

  return (
    <div className={`card space-y-4 ${paid ? "border-brand-200 bg-brand-50/60" : ""}`}>
      {paid ? (
        <p className="flex items-start gap-2 font-semibold text-brand-800">
          <IconCheckCircle size={22} className="shrink-0" />
          {t.paidDone}
        </p>
      ) : (
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <IconWallet size={20} className="text-brand-700" />
          {t.markPaid}
        </h2>
      )}

      {payments.length > 0 && (
        <>
          {!paid && (
            <div>
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-slate-600">
                  {t.got} <b className="text-ink tabular-nums">{money(total - left)}</b>
                </span>
                <span className="text-slate-600">
                  {t.left} <b className="text-seal-700 tabular-nums">{money(left)}</b>
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${((total - left) / total) * 100}%` }} />
              </div>
            </div>
          )}
          <ul className="divide-y divide-line rounded-xl bg-white ring-1 ring-line">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block font-semibold tabular-nums">{money(p.amount)}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {formatDate(p.paid_on)}
                    {p.method && ` · ${p.method}`}
                  </span>
                </span>
                <form
                  action={removePayment.bind(null, id, p.id)}
                  onSubmit={(e) => {
                    if (!window.confirm(t.confirmRemovePayment)) e.preventDefault();
                  }}
                >
                  <button
                    aria-label={`${t.removePayment}: ${money(p.amount)}`}
                    title={t.removePayment}
                    className="grid size-9 place-items-center rounded-lg text-slate-400 transition hover:bg-seal-50 hover:text-seal-600"
                  >
                    <IconTrash size={15} />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}

      {!paid && (
        // The key resets the amount to what's left after each payment.
        <form key={`${left}-${payments.length}`} onSubmit={submitWithoutReset(action)} className="space-y-4">
          <div>
            <label htmlFor="pay-amount" className="label">
              {t.payAmount} ({currency === "USD" ? "$" : "৳"})
            </label>
            <input
              id="pay-amount"
              name="amount"
              type="number"
              inputMode="decimal"
              required
              min="0.01"
              max={left}
              step="0.01"
              defaultValue={left}
              className="input tabular-nums"
            />
            <p className="hint">{t.partHint}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="paid-on" className="label">
                {t.paidDate}
              </label>
              <input id="paid-on" name="paid_on" type="date" required defaultValue={today} max={today} className="input" />
            </div>
            <div>
              <label htmlFor="paid-method" className="label">
                {t.method}
              </label>
              <select id="paid-method" name="method" className="input">
                {t.methods.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {formState.error && (
            <p role="alert" className="text-sm font-medium text-seal-700">
              {formState.error}
            </p>
          )}
          <button disabled={pending} className="btn-primary w-full py-3">
            <IconCheckCircle size={18} />
            {t.savePayment}
          </button>
        </form>
      )}
    </div>
  );
}
