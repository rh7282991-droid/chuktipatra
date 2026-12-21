"use client";

import { useActionState, useState } from "react";
import { createInvoice, updateInvoice, type InvoiceFormState } from "@/app/actions/invoices";
import {
  CurrencyToggle,
  DesignChoice,
  LineItems,
  MoreOptions,
  Step,
  SummaryCard,
  linesItems,
  newLine,
  type Line,
} from "@/components/doc/form-kit";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { formatMoney } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { addDays, invoiceTotals } from "@/lib/invoices";
import { submitWithoutReset } from "@/lib/submit";
import type { Currency, Invoice } from "@/lib/types";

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
  /** Changing this invoice instead of making a new one. */
  edit?: Pick<Invoice, "id" | "title" | "client_name" | "client_email" | "items" | "currency" | "discount" | "vat_percent" | "paid_amount" | "notes">;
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
  const [issueDate, setIssueDate] = useState(defaults.issueDate);
  const [dueMode, setDueMode] = useState<number | "other">(edit ? "other" : 7);
  const [otherDue, setOtherDue] = useState(defaults.dueDate);

  const contract = contracts.find((c) => c.id === contractId);
  const items = linesItems(lines);
  const sums = invoiceTotals(items, Number(discount) || 0, Number(vat) || 0);
  const hasCharges = sums.discount > 0 || sums.vatPercent > 0;
  const badDiscount = items.length > 0 && sums.discount >= sums.subtotal;
  const paid = Number(edit?.paid_amount ?? 0);
  const dueDate = dueMode === "other" ? otherDue : addDays(issueDate || defaults.issueDate, dueMode);
  const fmtDate = (iso: string) =>
    iso ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${iso}T00:00:00`)) : "";
  const clientLabel = clientId === "new" ? newClientName.trim() : (clients.find((c) => c.id === clientId)?.name ?? contract?.client_name ?? "");

  function pickContract(id: string) {
    setContractId(id);
    const c = contracts.find((x) => x.id === id);
    if (!c) return;
    setClientId(c.client_id ?? "new");
    if (!c.client_id) setNewClientName(c.client_name);
    setTitle(c.project_name);
    setCurrency(c.currency);
    setLines(linesFor(c));
  }

  return (
    <form onSubmit={submitWithoutReset(action)} className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <input type="hidden" name="template" value={template} />
      <input type="hidden" name="contract_id" value={contractId} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <input type="hidden" name="currency" value={currency} />
      <input type="hidden" name="due_date" value={dueDate} />
      <input type="hidden" name="discount" value={discount} />
      <input type="hidden" name="vat_percent" value={vat} />

      <div className="space-y-5">
        {/* 1. Who */}
        <Step n={1} title={f.s1} hint={!edit && contracts.length > 0 ? f.s1Hint : undefined}>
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
                    defaultValue={edit ? edit.client_email : contract && !contract.client_id ? contract.client_email : ""}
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
        <Step n={2} title={f.s2} hint={f.s2Hint}>
          <div className="mb-3 flex justify-end">
            {paid > 0 ? (
              <span className="text-[13px] font-semibold text-slate-500">{currency}</span>
            ) : (
              <CurrencyToggle value={currency} onChange={setCurrency} label={f.currency} />
            )}
          </div>
          <LineItems lines={lines} setLines={setLines} currency={currency} labels={f} placeholder={f.itemPh} />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-discount" className="label">
                {f.discount} ({currency === "USD" ? "$" : "৳"})
              </label>
              <input
                id="inv-discount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="0"
                className="input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="inv-vat" className="label">
                {f.vat} (%)
              </label>
              <input
                id="inv-vat"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.01"
                value={vat}
                onChange={(e) => setVat(e.target.value)}
                placeholder="0"
                className="input tabular-nums"
              />
            </div>
          </div>
          {badDiscount && <p className="mt-2 text-[13px] font-medium text-seal-700">{f.badCharges}</p>}
        </Step>

        {/* 3. When and how */}
        <Step n={3} title={f.s3}>
          <p className="label">{f.dueIn}</p>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={f.dueIn}>
            {DUE_PRESETS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={dueMode === d}
                onClick={() => setDueMode(d)}
                className={`h-9 rounded-lg px-4 text-sm font-medium tabular-nums transition ${
                  dueMode === d ? "bg-ink text-white" : "text-slate-600 ring-1 ring-inset ring-line hover:bg-paper hover:text-ink"
                }`}
              >
                {f.dueDays.replace("{n}", d.toLocaleString(locale))}
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={dueMode === "other"}
              onClick={() => setDueMode("other")}
              className={`h-9 rounded-lg px-4 text-sm font-medium transition ${
                dueMode === "other" ? "bg-ink text-white" : "text-slate-600 ring-1 ring-inset ring-line hover:bg-paper hover:text-ink"
              }`}
            >
              {f.dueOther}
            </button>
            {dueMode === "other" && (
              <input
                type="date"
                value={otherDue}
                min={issueDate}
                onChange={(e) => setOtherDue(e.target.value)}
                aria-label={f.dueDate}
                className="input h-9 w-auto py-0"
              />
            )}
          </div>
          <p className="mt-2 text-[13px] text-slate-500">{f.dueOn.replace("{date}", fmtDate(dueDate))}</p>

          <div className="mt-5">
            <label htmlFor="inv-pay" className="label">
              {f.paymentInfo}
            </label>
            <textarea
              id="inv-pay"
              name="payment_info"
              rows={3}
              maxLength={2000}
              defaultValue={defaults.paymentInfo}
              placeholder={f.paymentInfoPh}
              className="input"
            />
            {!edit && defaults.paymentInfo && <p className="hint">{f.paymentInfoHint}</p>}
          </div>
        </Step>

        {/* 4. Design (an existing invoice has its own page for this) */}
        {!edit && (
          <Step n={4} title={f.s4}>
            <DesignChoice value={template} onChange={setTemplate} kind="invoice" lang={lang} t={tStart} mine={myTemplates} />
          </Step>
        )}

        <MoreOptions title={tStart.more} hint={tStart.moreHint}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-issue" className="label">
                {f.issueDate}
              </label>
              <input
                id="inv-issue"
                name="issue_date"
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="input"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="inv-notes" className="label">
                {f.notes}
              </label>
              <textarea id="inv-notes" name="notes" rows={2} maxLength={2000} defaultValue={edit?.notes} placeholder={f.notesPh} className="input" />
            </div>
          </div>
        </MoreOptions>
      </div>

      <SummaryCard
        title={tStart.summary}
        rows={[
          { label: f.sumClient, value: clientLabel || tStart.sumEmpty },
          ...(hasCharges
            ? [
                { label: f.subtotal, value: formatMoney(sums.subtotal, currency) },
                ...(sums.discount > 0 ? [{ label: f.discount, value: `− ${formatMoney(sums.discount, currency)}` }] : []),
                ...(sums.vatPercent > 0 ? [{ label: `${f.vat} (${sums.vatPercent}%)`, value: formatMoney(sums.vat, currency) }] : []),
              ]
            : []),
          { label: f.sumTotal, value: formatMoney(sums.total, currency), strong: true },
          ...(paid > 0 ? [{ label: t.paidOn, value: formatMoney(paid, currency) }] : []),
          { label: f.sumDue, value: fmtDate(dueDate) || tStart.sumEmpty },
        ]}
        nextTitle={tStart.next}
        next={edit ? [f.editNext1, f.editNext2] : [f.next1, f.next2, f.next3]}
        error={state.error}
        submit={edit ? f.saveEdit : f.create}
        disabled={pending || items.length === 0 || badDiscount}
        disabledHint={items.length === 0 ? f.needItems : undefined}
      />
    </form>
  );
}
