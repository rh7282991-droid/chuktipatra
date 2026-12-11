"use client";

import { useActionState, useState } from "react";
import { createInvoice, type InvoiceFormState } from "@/app/actions/invoices";
import {
  CurrencyToggle,
  DesignChoice,
  LineItems,
  MoreOptions,
  Step,
  SummaryCard,
  linesItems,
  linesTotal,
  newLine,
  type Line,
} from "@/components/doc/form-kit";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { formatMoney } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { addDays } from "@/lib/invoices";
import type { Currency } from "@/lib/types";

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
}) {
  const f = t.form;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const [state, action, pending] = useActionState<InvoiceFormState, FormData>(createInvoice, {});
  const [template, setTemplate] = useState(myTemplates[0] ? `u:${myTemplates[0].id}` : "emerald");
  const start = contracts.find((c) => c.id === initialContractId);

  const [contractId, setContractId] = useState(start?.id ?? "");
  const [clientId, setClientId] = useState(start?.client_id ?? initialClientId ?? (clients.length ? "" : "new"));
  const [newClientName, setNewClientName] = useState("");
  const [title, setTitle] = useState(start?.project_name ?? "");
  const [currency, setCurrency] = useState<Currency>(start?.currency ?? "BDT");
  const [lines, setLines] = useState<Line[]>(start ? linesFor(start) : [newLine()]);
  const [issueDate, setIssueDate] = useState(defaults.issueDate);
  const [dueMode, setDueMode] = useState<number | "other">(7);
  const [otherDue, setOtherDue] = useState(defaults.dueDate);

  const contract = contracts.find((c) => c.id === contractId);
  const total = linesTotal(lines);
  const items = linesItems(lines);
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
    <form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <input type="hidden" name="template" value={template} />
      <input type="hidden" name="contract_id" value={contractId} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <input type="hidden" name="currency" value={currency} />
      <input type="hidden" name="due_date" value={dueDate} />

      <div className="space-y-5">
        {/* 1. Who */}
        <Step n={1} title={f.s1} hint={contracts.length > 0 ? f.s1Hint : undefined}>
          <div className="grid gap-4 sm:grid-cols-2">
            {contracts.length > 0 && (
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
                    defaultValue={contract && !contract.client_id ? contract.client_email : ""}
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
            <CurrencyToggle value={currency} onChange={setCurrency} label={f.currency} />
          </div>
          <LineItems lines={lines} setLines={setLines} currency={currency} labels={f} placeholder={f.itemPh} />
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
            {defaults.paymentInfo && <p className="hint">{f.paymentInfoHint}</p>}
          </div>
        </Step>

        {/* 4. Design */}
        <Step n={4} title={f.s4}>
          <DesignChoice value={template} onChange={setTemplate} kind="invoice" lang={lang} t={tStart} mine={myTemplates} />
        </Step>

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
              <textarea id="inv-notes" name="notes" rows={2} maxLength={2000} placeholder={f.notesPh} className="input" />
            </div>
          </div>
        </MoreOptions>
      </div>

      <SummaryCard
        title={tStart.summary}
        rows={[
          { label: f.sumClient, value: clientLabel || tStart.sumEmpty },
          { label: f.sumTotal, value: formatMoney(total, currency), strong: true },
          { label: f.sumDue, value: fmtDate(dueDate) || tStart.sumEmpty },
        ]}
        nextTitle={tStart.next}
        next={[f.next1, f.next2, f.next3]}
        error={state.error}
        submit={f.create}
        disabled={pending || items.length === 0}
        disabledHint={items.length === 0 ? f.needItems : undefined}
      />
    </form>
  );
}
