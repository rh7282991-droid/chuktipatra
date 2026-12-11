"use client";

import { useActionState, useState, type ReactNode } from "react";
import { createProposal, type ProposalFormState } from "@/app/actions/proposals";
import { TemplatePicker, type SavedTemplate } from "@/components/doc/template-picker";
import { IconCheck, IconTrash } from "@/components/icons";
import { PROPOSAL_TEMPLATES } from "@/lib/doc/proposal-templates";
import { TEMPLATES } from "@/lib/doc/templates";
import { formatMoney } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import type { Currency } from "@/lib/types";

export interface PickClient {
  id: string;
  name: string;
  email: string;
}
interface Line {
  key: number;
  description: string;
  amount: string;
}

let nextKey = 1;
const line = (description = "", amount = ""): Line => ({ key: nextKey++, description, amount });
const ADVANCE_PRESETS = ["0", "30", "50", "100"];

/** One numbered block of the form. */
function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card p-0">
      <header className="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
        <span className="mt-px grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white tabular-nums">{n}</span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
          {hint && <p className="mt-0.5 text-[13px] text-slate-500">{hint}</p>}
        </div>
      </header>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

export function ProposalForm({
  t,
  ti,
  tStart,
  lang,
  myTemplates,
  myContractTemplates,
  clients,
  initialClientId,
  defaultValidUntil,
}: {
  t: Dict["proposals"];
  ti: Dict["invoices"];
  tStart: Dict["builder"]["start"];
  lang: Lang;
  myTemplates: SavedTemplate[];
  myContractTemplates: { id: string; name: string }[];
  clients: PickClient[];
  initialClientId?: string;
  defaultValidUntil: string;
}) {
  const f = t.form;
  const fi = ti.form;
  const [state, action, pending] = useActionState<ProposalFormState, FormData>(createProposal, {});
  const [template, setTemplate] = useState(myTemplates[0] ? `u:${myTemplates[0].id}` : "emerald");
  const [showDesigns, setShowDesigns] = useState(false);
  const [clientId, setClientId] = useState(
    initialClientId && clients.some((c) => c.id === initialClientId) ? initialClientId : clients.length ? "" : "new",
  );
  const [newClientName, setNewClientName] = useState("");
  const [currency, setCurrency] = useState<Currency>("BDT");
  const [advance, setAdvance] = useState("50");
  const [lines, setLines] = useState<Line[]>([line()]);
  const [withContract, setWithContract] = useState(true);
  const [contractTpl, setContractTpl] = useState(myContractTemplates[0] ? `u:${myContractTemplates[0].id}` : "emerald");

  const total = lines.reduce((s, l) => s + (Number(l.amount) > 0 ? Number(l.amount) : 0), 0);
  const advanceNum = Math.min(100, Math.max(0, Number(advance) || 0));
  const advanceAmount = Math.round(total * advanceNum) / 100;
  const items = lines
    .filter((l) => l.description.trim() && Number(l.amount) > 0)
    .map((l) => ({ description: l.description.trim(), amount: Number(l.amount) }));
  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const clientLabel = clientId === "new" ? newClientName.trim() : (clients.find((c) => c.id === clientId)?.name ?? "");
  const designName =
    template === "blank"
      ? tStart.blank
      : template.startsWith("u:")
        ? (myTemplates.find((m) => `u:${m.id}` === template)?.name ?? "")
        : (PROPOSAL_TEMPLATES.find((m) => m.id === template)?.name[lang] ?? "");
  const isPreset = ADVANCE_PRESETS.includes(advance);

  return (
    <form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <input type="hidden" name="template" value={template} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <input type="hidden" name="advance_percent" value={String(advanceNum)} />
      <input type="hidden" name="contract_template" value={withContract ? contractTpl : "none"} />

      <div className="space-y-5">
        {/* 1. Who and what */}
        <Step n={1} title={f.s1} hint={f.s1Hint}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={clientId === "new" ? "sm:col-span-2" : ""}>
              <label htmlFor="pr-client" className="label">
                {t.client}
              </label>
              <select id="pr-client" name="client_id" required value={clientId} onChange={(e) => setClientId(e.target.value)} className="input">
                <option value="" disabled>
                  {fi.pickClient}
                </option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value="new">+ {fi.newClient}</option>
              </select>
            </div>
            {clientId === "new" && (
              <>
                <div>
                  <label htmlFor="pr-cname" className="label">
                    {fi.clientName}
                  </label>
                  <input
                    id="pr-cname"
                    name="client_name"
                    required
                    maxLength={200}
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="pr-cemail" className="label">
                    {fi.clientEmail}
                  </label>
                  <input id="pr-cemail" name="client_email" type="email" maxLength={320} className="input" />
                </div>
              </>
            )}
            <div className={clientId === "new" ? "sm:col-span-2" : ""}>
              <label htmlFor="pr-title" className="label">
                {f.title}
              </label>
              <input id="pr-title" name="title" required maxLength={200} placeholder={f.titlePh} className="input" />
            </div>
          </div>
        </Step>

        {/* 2. Price */}
        <Step n={2} title={f.s2} hint={f.s2Hint}>
          <div className="mb-3 flex justify-end">
            <div className="inline-flex rounded-lg bg-paper-dark p-0.5 text-[13px] font-medium" role="radiogroup" aria-label={fi.currency}>
              {(["BDT", "USD"] as Currency[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={currency === c}
                  onClick={() => setCurrency(c)}
                  className={`rounded-md px-3 py-1 transition ${currency === c ? "bg-white text-ink shadow-[0_1px_2px_rgb(20_21_24/0.08)]" : "text-slate-500 hover:text-ink"}`}
                >
                  {c === "BDT" ? "৳ BDT" : "$ USD"}
                </button>
              ))}
            </div>
            <input type="hidden" name="currency" value={currency} />
          </div>

          <div className="overflow-hidden rounded-lg border border-line">
            <div className="grid grid-cols-[minmax(0,1fr)_6.5rem_2.25rem] sm:grid-cols-[minmax(0,1fr)_9rem_2.25rem] bg-paper px-3 py-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              <span>{fi.itemDesc}</span>
              <span className="text-right">{fi.itemAmount}</span>
              <span />
            </div>
            {lines.map((l, i) => (
              <div key={l.key} className="grid grid-cols-[minmax(0,1fr)_6.5rem_2.25rem] sm:grid-cols-[minmax(0,1fr)_9rem_2.25rem] items-center border-t border-line">
                <input
                  aria-label={`${fi.itemDesc} ${i + 1}`}
                  value={l.description}
                  maxLength={300}
                  onChange={(e) => update(l.key, { description: e.target.value })}
                  placeholder={i === 0 ? f.itemPh : ""}
                  className="min-w-0 bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-slate-400 focus:bg-brand-50/40"
                />
                <input
                  aria-label={`${fi.itemAmount} ${i + 1}`}
                  value={l.amount}
                  inputMode="decimal"
                  type="number"
                  min="0"
                  step="0.01"
                  onChange={(e) => update(l.key, { amount: e.target.value })}
                  placeholder="0"
                  className="min-w-0 border-l border-line bg-transparent px-3 py-2.5 text-right text-sm tabular-nums outline-none focus:bg-brand-50/40"
                />
                <button
                  type="button"
                  onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [line()]))}
                  className="grid h-full place-items-center text-slate-300 transition hover:bg-seal-50 hover:text-seal-600"
                  aria-label={`${fi.remove} ${i + 1}`}
                  title={fi.remove}
                >
                  <IconTrash size={14} />
                </button>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-line bg-paper px-3 py-2.5">
              <button
                type="button"
                onClick={() => setLines((ls) => [...ls, line()])}
                disabled={lines.length >= 50}
                className="text-[13px] font-semibold text-brand-700 hover:underline"
              >
                {fi.addItem}
              </button>
              <p className="text-sm text-slate-500">
                {fi.total} <b className="ml-2 text-base font-semibold text-ink tabular-nums">{formatMoney(total, currency)}</b>
              </p>
            </div>
          </div>
        </Step>

        {/* 3. Advance */}
        <Step n={3} title={f.s3} hint={f.advanceShort}>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={f.advance}>
            {ADVANCE_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={advance === p}
                onClick={() => setAdvance(p)}
                className={`h-9 rounded-lg px-4 text-sm font-medium tabular-nums transition ${
                  advance === p ? "bg-ink text-white" : "text-slate-600 ring-1 ring-inset ring-line hover:bg-paper hover:text-ink"
                }`}
              >
                {p === "0" ? f.advanceNone : `${Number(p).toLocaleString(lang === "bn" ? "bn-BD" : "en-US")}%`}
              </button>
            ))}
            <label
              className={`flex h-9 items-center gap-1 rounded-lg pr-3 pl-1 text-sm ring-1 ring-inset transition ${
                !isPreset ? "ring-ink" : "ring-line"
              }`}
            >
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={isPreset ? "" : advance}
                placeholder={f.advanceCustom}
                onChange={(e) => setAdvance(e.target.value)}
                aria-label={`${f.advance} (${f.advanceCustom})`}
                className="w-16 bg-transparent px-2 text-right tabular-nums outline-none placeholder:text-slate-400"
              />
              <span className="text-slate-400">%</span>
            </label>
          </div>
          <p className="mt-3 text-[13px] text-slate-500">
            {advanceNum > 0 ? f.advanceExplain.replace("{amount}", formatMoney(advanceAmount, currency)) : f.advanceExplainNone}
          </p>
        </Step>

        {/* 4. Design: a single line, open the gallery only if wanted */}
        <Step n={4} title={f.s4}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
                <IconCheck size={16} strokeWidth={2.4} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] text-slate-500">{f.designPicked}</p>
                <p className="truncate text-sm font-semibold text-ink">{designName}</p>
              </div>
            </div>
            <button type="button" onClick={() => setShowDesigns((v) => !v)} className="btn-secondary h-9 py-0 text-[13px]">
              {showDesigns ? f.designClose : f.designChange}
            </button>
          </div>
          {showDesigns && (
            <div className="mt-5 border-t border-line pt-5">
              <TemplatePicker
                value={template}
                onChange={(id) => {
                  setTemplate(id);
                  setShowDesigns(false);
                }}
                lang={lang}
                t={{ ...tStart, templateHint: f.designLater }}
                mine={myTemplates}
                kind="proposal"
              />
            </div>
          )}
        </Step>

        {/* More options, folded away */}
        <details className="group card p-0">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-[15px] font-semibold text-ink">{f.more}</span>
              <span className="block text-[13px] text-slate-500">{f.moreHint}</span>
            </span>
            <svg viewBox="0 0 12 12" className="size-3.5 text-slate-400 transition-transform group-open:rotate-180" aria-hidden>
              <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <div className="space-y-5 border-t border-line px-5 py-5 sm:px-6">
            <fieldset className="space-y-2">
              {[
                { on: true, title: f.withContract, hint: f.withContractHint },
                { on: false, title: f.withoutContract, hint: f.withoutContractHint },
              ].map((o) => (
                <label
                  key={String(o.on)}
                  className={`flex cursor-pointer gap-3 rounded-lg p-3.5 ring-1 ring-inset transition ${
                    withContract === o.on ? "bg-brand-50/50 ring-brand-600" : "ring-line hover:bg-paper"
                  }`}
                >
                  <input
                    type="radio"
                    name="pr-with-contract"
                    checked={withContract === o.on}
                    onChange={() => setWithContract(o.on)}
                    className="mt-0.5 accent-brand-700"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-ink">{o.title}</span>
                    <span className="block text-[13px] text-slate-500">{o.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              {withContract && (
                <div>
                  <label htmlFor="pr-contract" className="label">
                    {f.contractDesign}
                  </label>
                  <select id="pr-contract" value={contractTpl} onChange={(e) => setContractTpl(e.target.value)} className="input">
                    {myContractTemplates.length > 0 && (
                      <optgroup label={f.myContracts}>
                        {myContractTemplates.map((c) => (
                          <option key={c.id} value={`u:${c.id}`}>
                            {c.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label={f.readyContracts}>
                      {TEMPLATES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name[lang]}
                        </option>
                      ))}
                      <option value="blank">{f.blankContract}</option>
                    </optgroup>
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="pr-valid" className="label">
                  {f.validUntil}
                </label>
                <input id="pr-valid" name="valid_until" type="date" defaultValue={defaultValidUntil} className="input" />
              </div>
            </div>
          </div>
        </details>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-8">
        <div className="card p-0">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">{f.summary}</h2>
          </div>
          <dl className="space-y-3 px-5 py-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">{f.sumClient}</dt>
              <dd className="truncate font-medium text-ink">{clientLabel || f.sumEmpty}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">{f.sumTotal}</dt>
              <dd className="font-semibold text-ink tabular-nums">{formatMoney(total, currency)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">
                {f.sumAdvance} {advanceNum > 0 && <span className="text-slate-400 tabular-nums">({advanceNum}%)</span>}
              </dt>
              <dd className="font-medium text-ink tabular-nums">{advanceNum > 0 ? formatMoney(advanceAmount, currency) : f.advanceNone}</dd>
            </div>
          </dl>

          <div className="border-t border-line px-5 py-4">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{f.next}</p>
            <ol className="mt-3 space-y-2.5">
              {[f.next1, withContract ? f.next2 : f.next2NoContract, ...(advanceNum > 0 ? [f.next3] : [])].map((s, i) => (
                <li key={i} className="flex gap-2.5 text-[13px] leading-snug text-slate-600">
                  <span className="mt-px grid size-[18px] shrink-0 place-items-center rounded-full bg-paper-dark text-[10px] font-semibold text-slate-500 tabular-nums">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
          </div>

          <div className="border-t border-line px-5 py-4">
            {state.error && <p className="mb-3 rounded-lg bg-seal-50 px-3 py-2 text-[13px] font-medium text-seal-700">{state.error}</p>}
            <button disabled={pending || items.length === 0} className="btn-primary w-full py-2.5 disabled:opacity-40">
              {f.create}
            </button>
            {items.length === 0 && <p className="mt-2 text-center text-xs text-slate-400">{f.needItems}</p>}
          </div>
        </div>
      </aside>
    </form>
  );
}
