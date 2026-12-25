"use client";

import { useActionState, useState } from "react";
import { addPayment, removePayment, type InvoiceFormState } from "@/app/actions/invoices";
import { IconChat, IconCheck, IconCheckCircle, IconLink, IconMail, IconTrash } from "@/components/icons";
import { shortDate, shortMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";
import type { Currency, InvoicePayment as Payment, InvoiceState } from "@/lib/types";

/** Opens WhatsApp with the message ready; the freelancer picks the chat. */
function waLink(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** One big way to send it, two small ones. What it says fits how the invoice stands. */
export function InvoiceShare({
  url,
  email,
  messages,
  state,
  t,
}: {
  url: string;
  email: string;
  messages: Record<InvoiceState, { subject: string; body: string }>;
  state: InvoiceState;
  t: Dict["invoices"]["detail"];
}) {
  const [copied, setCopied] = useState(false);
  const { subject, body } = messages[state];
  const [title, help] = {
    unpaid: [t.linkTitle, t.linkHelp],
    overdue: [t.remindTitle, t.remindHelp],
    paid: [t.receiptTitle, t.receiptHelp],
  }[state];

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
    <section className="rounded-2xl border border-line bg-white p-5 shadow-paper">
      <h2 className="font-display text-base font-bold text-ink">{title}</h2>
      <p className="mt-1 text-[13px] text-pretty text-slate-600">{help}</p>
      <a href={waLink(body)} target="_blank" rel="noopener noreferrer" className="btn-primary mt-4 h-11 w-full py-0">
        <IconChat size={17} />
        {t.whatsapp}
      </a>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={copy} className="btn-secondary h-11 px-2 py-0">
          {!copied && <IconLink size={16} />}
          <span aria-live="polite">{copied ? t.copied : t.copy}</span>
        </button>
        <a
          href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
          className="btn-secondary h-11 px-2 py-0"
        >
          <IconMail size={16} />
          {t.emailShort}
        </a>
      </div>
    </section>
  );
}

/**
 * The money: what is left in large, and the two answers to "did it come in?".
 * The date and method are only asked once one of them is chosen.
 */
export function InvoicePayment({
  id,
  state,
  total,
  left,
  currency,
  payments,
  today,
  due,
  locale,
  t,
}: {
  id: string;
  state: InvoiceState;
  total: number;
  left: number;
  currency: Currency;
  payments: Payment[];
  today: string;
  /** "1 Jan, 7 days left" */
  due: string;
  locale: string;
  t: Dict["invoices"]["detail"];
}) {
  const paid = state === "paid";
  const money = (n: number) => shortMoney(n, currency);
  const [formState, action, pending] = useActionState<InvoiceFormState, FormData>(addPayment.bind(null, id), {});
  const [got, setGot] = useState<"all" | "part" | null>(null);
  // Once a payment is saved (or taken back), the answer starts over.
  const [seenLeft, setSeenLeft] = useState(left);
  if (seenLeft !== left) {
    setSeenLeft(left);
    setGot(null);
  }

  const answer = (on: boolean) =>
    `btn h-11 px-3 py-0 focus-visible:outline-white ${on ? "bg-white text-brand-900 hover:bg-brand-100" : "bg-brand-800 text-white ring-1 ring-inset ring-brand-300/50 hover:bg-brand-700"}`;

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-paper">
      <div className="bg-brand-900 px-5 pt-5 pb-5 text-white">
        <div className="flex items-center justify-between gap-3 text-[13px] font-medium text-brand-100">
          <span>{paid ? t.allPaid : t.left}</span>
          {!paid && <span className={state === "overdue" ? "rounded-full bg-seal-600 px-2.5 py-0.5 font-semibold text-white" : ""}>{due}</span>}
        </div>
        <p className="mt-1.5 flex items-center justify-between gap-3">
          <span className="min-w-0 truncate font-display text-[2.1rem] leading-tight font-bold tabular-nums">{money(paid ? total : left)}</span>
          {paid && <IconCheckCircle size={30} className="shrink-0 text-brand-300" />}
        </p>
        {!paid && (
          <>
            {left < total && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-brand-700" aria-hidden>
                <div className="h-full rounded-full bg-brand-300" style={{ width: `${((total - left) / total) * 100}%` }} />
              </div>
            )}
            {left < total && (
              <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-[13px] text-brand-100">
                <span>
                  {t.got} <b className="font-semibold text-white tabular-nums">{money(total - left)}</b>
                </span>
                <span>
                  {t.total} <b className="font-semibold text-white tabular-nums">{money(total)}</b>
                </span>
              </p>
            )}
            <div className="mt-4 grid grid-cols-[1.25fr_1fr] gap-2">
              <button type="button" aria-expanded={got === "all"} onClick={() => setGot("all")} className={answer(got !== "part")}>
                {got === "all" && <IconCheck size={15} strokeWidth={2.8} />}
                {t.gotFull}
              </button>
              <button type="button" aria-expanded={got === "part"} onClick={() => setGot("part")} className={answer(got === "part")}>
                {got === "part" && <IconCheck size={15} strokeWidth={2.8} />}
                {t.gotSome}
              </button>
            </div>
          </>
        )}
      </div>

      {!paid && got && (
        <form onSubmit={submitWithoutReset(action)} className="space-y-4 px-5 py-5">
          {got === "all" ? (
            <input type="hidden" name="amount" value={left} />
          ) : (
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
                autoFocus
                min="0.01"
                max={left}
                step="0.01"
                placeholder="0"
                className="input text-lg font-semibold tabular-nums"
              />
            </div>
          )}
          <div className="grid grid-cols-[1.2fr_1fr] gap-3">
            <div>
              <label htmlFor="paid-on" className="label">
                {t.paidDate}
              </label>
              <input id="paid-on" name="paid_on" type="date" required defaultValue={today} max={today} className="input pr-2" />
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
          <div className="flex gap-2">
            <button disabled={pending} className="btn-primary h-11 flex-1 py-0">
              {t.save}
            </button>
            <button type="button" onClick={() => setGot(null)} className="btn-ghost h-11 py-0">
              {t.cancel}
            </button>
          </div>
        </form>
      )}

      {payments.length > 0 && (
        <div className={`px-5 pt-4 pb-3 ${got && !paid ? "border-t border-line" : ""}`}>
          <h3 className="text-[13px] font-semibold text-slate-600">{t.payments}</h3>
          <ul className="mt-1 divide-y divide-line">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="font-semibold text-ink tabular-nums">{money(p.amount)}</span>
                <span className="min-w-0 flex-1 truncate text-right text-[13px] text-slate-600">
                  {[p.method, shortDate(p.paid_on, locale)].filter(Boolean).join(", ")}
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
                    className="-mr-2 grid size-9 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-seal-50 hover:text-seal-600"
                  >
                    <IconTrash size={15} />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
