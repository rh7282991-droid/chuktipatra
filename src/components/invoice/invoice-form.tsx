"use client";

import { useActionState, useMemo, useState } from "react";
import { createInvoice, updateInvoice, type InvoiceFormState } from "@/app/actions/invoices";
import {
  CurrencyToggle,
  DesignChoice,
  FORM_GRID,
  LineItems,
  MoreOptions,
  PaperPocket,
  Step,
  SumRow,
  chip,
  linesItems,
  newLine,
  type Line,
} from "@/components/doc/form-kit";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { InvoiceStamp } from "@/components/invoice/invoice-stamp";
import { invoiceData } from "@/lib/doc/invoice-fields";
import { buildInvoiceTemplate } from "@/lib/doc/invoice-templates";
import { emptyDoc } from "@/lib/doc/model";
import { formatMoney, shortMoney } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { addDays, invoiceTotals } from "@/lib/invoices";
import { submitWithoutReset } from "@/lib/submit";
import type { Branding, Currency, Invoice } from "@/lib/types";

export interface PickContract {
  id: string;
  project_name: string;
  client_id: string | null;
  client_name: string;
  client_email: string;
  currency: Currency;
  total_amount: number;
  invoiced: number;
}
export interface PickClientRow {
  id: string;
  name: string;
  email: string;
}

const DUE_PRESETS = [7, 15, 30];

/** How much of the money is already in: none, a part, or all of it. */
type Got = "none" | "part" | "all";

function linesFor(c: PickContract): Line[] {
  const left = Math.max(0, Math.round((c.total_amount - c.invoiced) * 100) / 100);
  return [newLine(c.project_name, left ? String(left) : "")];
}

export function InvoiceForm({
  t,
  tStart,
  lang,
  myTemplates = [],
  contracts,
  clients,
  initialContractId,
  initialClientId,
  defaults,
  branding,
  number,
  edit,
}: {
  t: Dict["invoices"];
  tStart: Dict["builder"]["start"];
  lang: Lang;
  myTemplates?: SavedTemplate[];
  contracts: PickContract[];
  clients: PickClientRow[];
  initialContractId?: string;
  initialClientId?: string;
  defaults: { issueDate: string; dueDate: string; paymentInfo: string };
  /** The sender, as the client sees them on the paper. */
  branding: Branding;
  /** The number this invoice has, or will get. */
  number: number;
  /** Changing this invoice instead of making a new one. */
  edit?: Pick<Invoice, "id" | "title" | "client_name" | "client_email" | "items" | "currency" | "discount" | "vat_percent" | "paid_amount" | "notes" | "doc">;
}) {
  const f = t.form;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const [state, action, pending] = useActionState<InvoiceFormState, FormData>(edit ? updateInvoice.bind(null, edit.id) : createInvoice, {});
  const [template, setTemplate] = useState(myTemplates[0] ? `u:${myTemplates[0].id}` : "emerald");
  const start = contracts.find((c) => c.id === initialContractId);

  const [contractId, setContractId] = useState(start?.id ?? "");
  const [clientId, setClientId] = useState(edit ? "new" : (start?.client_id ?? initialClientId ?? (clients.length ? "" : "new")));
  const [newClientName, setNewClientName] = useState(edit?.client_name ?? "");
  const [title, setTitle] = useState(edit?.title ?? start?.project_name ?? "");
  const [currency, setCurrency] = useState<Currency>(edit?.currency ?? start?.currency ?? "BDT");
  const [lines, setLines] = useState<Line[]>(() =>
    edit ? edit.items.map((i) => newLine(i.description, String(i.amount))) : start ? linesFor(start) : [newLine()],
  );
  const [discount, setDiscount] = useState(edit && Number(edit.discount) > 0 ? String(Number(edit.discount)) : "");
  const [vat, setVat] = useState(edit && Number(edit.vat_percent) > 0 ? String(Number(edit.vat_percent)) : "");
  const [clientEmail, setClientEmail] = useState(edit?.client_email ?? (start && !start.client_id ? start.client_email : ""));
  const [paymentInfo, setPaymentInfo] = useState(defaults.paymentInfo);
  const [notes, setNotes] = useState(edit?.notes ?? "");
  const [issueDate, setIssueDate] = useState(defaults.issueDate);
  const [dueMode, setDueMode] = useState<number | "other">(edit ? "other" : 7);
  const [otherDue, setOtherDue] = useState(defaults.dueDate);

  const [got, setGot] = useState<Got>("none");
  const [gotAmount, setGotAmount] = useState("");
  const today = defaults.issueDate; // a new invoice starts today
  const [gotOn, setGotOn] = useState(today);

  const contract = contracts.find((c) => c.id === contractId);
  const items = linesItems(lines);
  const sums = invoiceTotals(items, Number(discount) || 0, Number(vat) || 0);
  const badDiscount = items.length > 0 && sums.discount >= sums.subtotal;
  const all = got === "all";
  const paid = edit ? Number(edit.paid_amount) : all ? sums.total : got === "part" ? Math.max(0, Number(gotAmount) || 0) : 0;
  const tooMuch = got === "part" && sums.total > 0 && paid > sums.total;
  const left = Math.max(0, Math.round((sums.total - paid) * 100) / 100);
  const settled = !edit && sums.total > 0 && paid >= sums.total && !tooMuch;
  // Nothing left to wait for: the day it was billed is the day it was due.
  const dueDate = all ? issueDate || defaults.issueDate : dueMode === "other" ? otherDue : addDays(issueDate || defaults.issueDate, dueMode);
  const fmtDate = (iso: string) =>
    iso ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${iso}T00:00:00`)) : "";
  const clientLabel = clientId === "new" ? newClientName.trim() : (clients.find((c) => c.id === clientId)?.name ?? contract?.client_name ?? "");

  const doc = useMemo(
    () => edit?.doc ?? myTemplates.find((m) => `u:${m.id}` === template)?.doc ?? buildInvoiceTemplate(template, { logo: branding.logo }) ?? emptyDoc("invoice"),
    [edit, myTemplates, template, branding.logo],
  );
  const paper = {
    doc,
    names: { left: "", right: "" },
    data: invoiceData(
      {
        number,
        title,
        client_name: clientLabel,
        client_email: clientId === "new" ? clientEmail : (clients.find((c) => c.id === clientId)?.email ?? ""),
        // Half-written lines show too, so the paper answers from the first letter.
        items: lines.filter((l) => l.description || l.amount).map((l) => ({ description: l.description, amount: Number(l.amount) || 0 })),
        currency,
        discount: sums.discount,
        vat_percent: sums.vatPercent,
        total: sums.total,
        paid_amount: paid,
        issue_date: issueDate || defaults.issueDate,
        due_date: dueDate || defaults.dueDate,
        status: settled ? "paid" : "unpaid",
        paid_at: settled ? gotOn || defaults.issueDate : null,
        payment_info: paymentInfo,
        notes,
      } as Invoice,
      branding,
    ),
    stamp: settled ? <InvoiceStamp state="paid" /> : undefined,
  };

  function pickContract(id: string) {
    setContractId(id);
    const c = contracts.find((x) => x.id === id);
    if (!c) return;
    setClientId(c.client_id ?? "new");
    if (!c.client_id) {
      setNewClientName(c.client_name);
      setClientEmail(c.client_email);
    }
    setTitle(c.project_name);
    setCurrency(c.currency);
    setLines(linesFor(c));
  }

  return (
    <form onSubmit={submitWithoutReset(action)} className={FORM_GRID}>
      <input type="hidden" name="template" value={template} />
      <input type="hidden" name="contract_id" value={contractId} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <input type="hidden" name="currency" value={currency} />
      <input type="hidden" name="due_date" value={dueDate} />
      <input type="hidden" name="discount" value={discount} />
      <input type="hidden" name="vat_percent" value={vat} />
      <input type="hidden" name="received" value={got} />
      {/* Not asked for when it is all paid, but the next invoice starts from it. */}
      {all && <input type="hidden" name="payment_info" value={paymentInfo} />}

      <div className="space-y-5">
        {/* 1. Who */}
        <Step n={1} title={f.s1} done={Boolean(clientLabel && title.trim())} hint={!edit && contracts.length > 0 ? f.s1Hint : undefined}>
          <div className="grid gap-4 sm:grid-cols-2">
            {!edit && contracts.length > 0 && (
              <div className="sm:col-span-2">
                <label htmlFor="inv-contract" className="label">
                  {f.fromContractShort}
                </label>
                <select id="inv-contract" value={contractId} onChange={(e) => pickContract(e.target.value)} className="input">
                  <option value="">{f.noContractPick}</option>
                  {contracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.project_name} · {c.client_name}
                    </option>
                  ))}
                </select>
                {contract && (
                  <p className="hint">
                    {f.remaining}: <b>{formatMoney(Math.max(0, contract.total_amount - contract.invoiced), contract.currency)}</b>
                    {contract.invoiced > 0 && ` (${formatMoney(contract.invoiced, contract.currency)} ${f.alreadyInvoiced})`}
                  </p>
                )}
              </div>
            )}

            {!edit && (
              <div className={clientId === "new" ? "sm:col-span-2" : ""}>
                <label htmlFor="inv-client" className="label">
                  {t.client}
                </label>
                <select id="inv-client" name="client_id" required value={clientId} onChange={(e) => setClientId(e.target.value)} className="input">
                  <option value="" disabled>
                    {f.pickClient}
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="new">+ {f.newClient}</option>
                </select>
              </div>
            )}
            {clientId === "new" && (
              <>
                <div>
                  <label htmlFor="inv-cname" className="label">
                    {f.clientName}
                  </label>
                  <input
                    id="inv-cname"
                    name="client_name"
                    required
                    maxLength={200}
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="inv-cemail" className="label">
                    {f.clientEmail}
                  </label>
                  <input
                    id="inv-cemail"
                    name="client_email"
                    type="email"
                    maxLength={320}
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    className="input"
                  />
                </div>
              </>
            )}
            <div className={clientId === "new" ? "sm:col-span-2" : ""}>
              <label htmlFor="inv-title" className="label">
                {f.title}
              </label>
              <input
                id="inv-title"
                name="title"
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={f.titlePh}
                className="input"
              />
            </div>
          </div>
        </Step>

        {/* 2. Lines */}
        <Step
          n={2}
          title={f.s2}
          done={items.length > 0 && !badDiscount}
          aside={
            edit && paid > 0 ? (
              <span className="text-sm font-semibold text-slate-600">{currency}</span>
            ) : (
              <CurrencyToggle value={currency} onChange={setCurrency} label={f.currency} />
            )
          }
        >
          <LineItems lines={lines} setLines={setLines} currency={currency} labels={f} placeholder={f.itemPh} total={sums.total}>
            <SumRow id="inv-discount" label={f.discount} unit={currency === "USD" ? "$" : "৳"} value={discount} onChange={setDiscount} />
            <SumRow id="inv-vat" label={f.vat} unit="%" max={100} value={vat} onChange={setVat} />
          </LineItems>
          {badDiscount && <p className="mt-3 text-[13px] font-medium text-seal-700">{f.badCharges}</p>}
        </Step>

        {/* 3. Money that is already in (an existing invoice has its own page for this) */}
        {!edit && (
          <Step n={3} title={f.sPaid} done={!tooMuch && (got !== "part" || paid > 0)}>
            <div className="grid grid-cols-3 gap-2 sm:flex" role="radiogroup" aria-label={f.sPaid}>
              {(
                [
                  ["none", f.gotNone],
                  ["part", f.gotPart],
                  ["all", f.gotAll],
                ] as [Got, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={got === value}
                  onClick={() => setGot(value)}
                  className={`${chip(got === value)} max-sm:px-1`}
                >
                  {label}
                </button>
              ))}
            </div>
            {got !== "none" && (
              <div className={`mt-5 grid gap-4 ${all ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
                {!all && (
                  <div>
                    <label htmlFor="inv-got" className="label">
                      {t.detail.payAmount} ({currency === "USD" ? "$" : "৳"})
                    </label>
                    <input
                      id="inv-got"
                      name="amount"
                      type="number"
                      inputMode="decimal"
                      required
                      min="0.01"
                      step="0.01"
                      value={gotAmount}
                      onChange={(e) => setGotAmount(e.target.value)}
                      aria-invalid={tooMuch}
                      aria-describedby="inv-got-left"
                      className="input tabular-nums"
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="inv-got-on" className="label">
                    {t.detail.paidDate}
                  </label>
                  <input
                    id="inv-got-on"
                    name="paid_on"
                    type="date"
                    required
                    value={gotOn}
                    max={today}
                    onChange={(e) => setGotOn(e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="inv-got-by" className="label">
                    {t.detail.method}
                  </label>
                  <select id="inv-got-by" name="method" className="input">
                    {t.detail.methods.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            {got === "part" && sums.total > 0 && paid > 0 && (
              <p id="inv-got-left" className={`mt-3 text-sm font-medium ${tooMuch ? "text-seal-700" : "text-slate-700"}`}>
                {tooMuch ? f.gotTooMuch : f.gotLeft.replace("{money}", shortMoney(left, currency))}
              </p>
            )}
          </Step>
        )}

        {/* 4. When and how, for what is still to come */}
        {!all && (
          <Step n={edit ? 3 : 4} title={f.s3} done={Boolean(dueDate && paymentInfo.trim())}>
            <p className="label">{f.dueIn}</p>
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={f.dueIn}>
              {DUE_PRESETS.map((d) => (
                <button key={d} type="button" role="radio" aria-checked={dueMode === d} onClick={() => setDueMode(d)} className={chip(dueMode === d)}>
                  {f.dueDays.replace("{n}", d.toLocaleString(locale))}
                </button>
              ))}
              <button type="button" role="radio" aria-checked={dueMode === "other"} onClick={() => setDueMode("other")} className={chip(dueMode === "other")}>
                {f.dueOther}
              </button>
              {dueMode === "other" && (
                <input
                  type="date"
                  value={otherDue}
                  min={issueDate}
                  onChange={(e) => setOtherDue(e.target.value)}
                  aria-label={f.dueDate}
                  className="input h-11 w-auto py-0"
                />
              )}
            </div>
            <p className="mt-2.5 text-sm font-medium text-slate-700">{f.dueOn.replace("{date}", fmtDate(dueDate))}</p>

            <div className="mt-5">
              <label htmlFor="inv-pay" className="label">
                {f.paymentInfo}
              </label>
              <textarea
                id="inv-pay"
                name="payment_info"
                rows={3}
                maxLength={2000}
                value={paymentInfo}
                onChange={(e) => setPaymentInfo(e.target.value)}
                placeholder={f.paymentInfoPh}
                className="input"
              />
              {!edit && defaults.paymentInfo && <p className="hint">{f.paymentInfoHint}</p>}
            </div>
          </Step>
        )}

        {/* 5. Design (an existing invoice has its own page for this) */}
        {!edit && (
          <Step n={all ? 4 : 5} title={f.s4} done>
            <DesignChoice value={template} onChange={setTemplate} kind="invoice" lang={lang} t={tStart} mine={myTemplates} paper={paper} />
          </Step>
        )}

        <MoreOptions title={tStart.more} hint={tStart.moreHint}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-issue" className="label">
                {f.issueDate}
              </label>
              <input id="inv-issue" name="issue_date" type="date" required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="input" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="inv-notes" className="label">
                {f.notes}
              </label>
              <textarea
                id="inv-notes"
                name="notes"
                rows={2}
                maxLength={2000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={f.notesPh}
                className="input"
              />
            </div>
          </div>
        </MoreOptions>
      </div>

      <PaperPocket
        paper={paper}
        totalLabel={f.sumTotal}
        total={shortMoney(sums.total, currency)}
        rows={[
          { label: f.sumClient, value: clientLabel || tStart.sumEmpty },
          ...(paid > 0 && !tooMuch ? [{ label: t.paidOn, value: shortMoney(paid, currency) }] : []),
          ...(left > 0 && paid > 0 ? [{ label: t.detail.left, value: shortMoney(left, currency) }] : []),
          ...(settled ? [] : [{ label: f.sumDue, value: fmtDate(dueDate) || tStart.sumEmpty }]),
        ]}
        note={edit ? f.editNext1 : settled ? f.nextPaid : f.next1}
        error={state.error}
        submit={edit ? f.saveEdit : f.create}
        disabled={pending || items.length === 0 || badDiscount || tooMuch}
        disabledHint={items.length === 0 ? f.needItems : undefined}
      />
    </form>
  );
}
