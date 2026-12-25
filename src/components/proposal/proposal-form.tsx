"use client";

import { useActionState, useState } from "react";
import { createProposal, type ProposalFormState } from "@/app/actions/proposals";
import { CurrencyToggle, FormEnd, LineItems, MoreOptions, Step, chip, linesItems, linesTotal, newLine, type Line } from "@/components/doc/form-kit";
import { TemplatePicker, type SavedTemplate } from "@/components/doc/template-picker";
import { proposalData } from "@/lib/doc/proposal-fields";
import { NO_LOOK, type Look } from "@/lib/doc/restyle";
import { TEMPLATES } from "@/lib/doc/templates";
import { formatMoney, shortMoney } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";
import type { Branding, Currency, Proposal } from "@/lib/types";

export interface PickClient {
  id: string;
  name: string;
  email: string;
}
const ADVANCE_PRESETS = ["0", "30", "50", "100"];

export function ProposalForm({
  t,
  ti,
  tStart,
  tl,
  lang,
  myTemplates,
  myContractTemplates,
  clients,
  initialClientId,
  defaultValidUntil,
  branding,
  today,
}: {
  t: Dict["proposals"];
  ti: Dict["invoices"];
  tStart: Dict["builder"]["start"];
  tl: Dict["builder"]["whole"];
  lang: Lang;
  myTemplates: SavedTemplate[];
  myContractTemplates: { id: string; name: string }[];
  clients: PickClient[];
  initialClientId?: string;
  defaultValidUntil: string;
  /** The sender, as the client sees them on the paper. */
  branding: Branding;
  today: string;
}) {
  const f = t.form;
  const fi = ti.form;
  const [state, action, pending] = useActionState<ProposalFormState, FormData>(createProposal, {});
  const [template, setTemplate] = useState(myTemplates[0] ? `u:${myTemplates[0].id}` : "emerald");
  const [look, setLook] = useState<Look>(NO_LOOK);
  const [clientId, setClientId] = useState(initialClientId && clients.some((c) => c.id === initialClientId) ? initialClientId : clients.length ? "" : "new");
  const [newClientName, setNewClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [title, setTitle] = useState("");
  const [validUntil, setValidUntil] = useState(defaultValidUntil);
  const [currency, setCurrency] = useState<Currency>("BDT");
  const [advance, setAdvance] = useState("50");
  const [lines, setLines] = useState<Line[]>(() => [newLine()]);
  const [withContract, setWithContract] = useState(true);
  const [contractTpl, setContractTpl] = useState(myContractTemplates[0] ? `u:${myContractTemplates[0].id}` : "emerald");

  const total = linesTotal(lines);
  const advanceNum = Math.min(100, Math.max(0, Number(advance) || 0));
  const advanceAmount = Math.round(total * advanceNum) / 100;
  const items = linesItems(lines);

  const clientLabel = clientId === "new" ? newClientName.trim() : (clients.find((c) => c.id === clientId)?.name ?? "");
  // The designs to choose from show this proposal, as far as it is filled in.
  const live = proposalData(
    {
      title,
      client_name: clientLabel,
      client_email: clientId === "new" ? clientEmail : (clients.find((c) => c.id === clientId)?.email ?? ""),
      // Half-written lines show too, so the paper answers from the first letter.
      items: lines.filter((l) => l.description || l.amount).map((l) => ({ description: l.description, amount: Number(l.amount) || 0 })),
      currency,
      total,
      advance_percent: advanceNum,
      valid_until: validUntil || null,
      sent_at: null,
      created_at: `${today}T00:00:00+06:00`,
    } as Proposal,
    branding,
  );
  const isPreset = ADVANCE_PRESETS.includes(advance);

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5">
      <input type="hidden" name="template" value={template} />
      <input type="hidden" name="currency" value={currency} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <input type="hidden" name="advance_percent" value={String(advanceNum)} />
      <input type="hidden" name="contract_template" value={withContract ? contractTpl : "none"} />

      <div className="space-y-5">
        {/* 1. Who and what */}
        <Step n={1} title={f.s1} done={Boolean(clientLabel && title.trim())}>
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
                  <input
                    id="pr-cemail"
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
              <label htmlFor="pr-title" className="label">
                {f.title}
              </label>
              <input
                id="pr-title"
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

        {/* 2. Price */}
        <Step n={2} title={f.s2} done={items.length > 0} aside={<CurrencyToggle value={currency} onChange={setCurrency} label={fi.currency} />}>
          <LineItems lines={lines} setLines={setLines} currency={currency} labels={fi} placeholder={f.itemPh} />
        </Step>

        {/* 3. Advance */}
        <Step n={3} title={f.s3} hint={f.advanceShort} done>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={f.advance}>
            {ADVANCE_PRESETS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={advance === p} onClick={() => setAdvance(p)} className={chip(advance === p)}>
                {p === "0" ? f.advanceNone : `${Number(p).toLocaleString(lang === "bn" ? "bn-BD" : "en-US")}%`}
              </button>
            ))}
            <label
              className={`flex h-11 items-center gap-1 rounded-lg bg-white pr-3 pl-1 text-base ring-inset transition focus-within:ring-2 focus-within:ring-brand-600 ${
                !isPreset ? "font-semibold ring-2 ring-brand-700" : "ring-1 ring-slate-300/80"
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
              <span className="text-slate-600">%</span>
            </label>
          </div>
          <p className="mt-3 text-[13px] text-pretty text-slate-600">
            {advanceNum > 0 ? f.advanceExplain.replace("{amount}", formatMoney(advanceAmount, currency)) : f.advanceExplainNone}
          </p>
        </Step>

        <Step n={4} title={f.s4} done>
          <TemplatePicker
            value={template}
            onChange={setTemplate}
            lang={lang}
            t={{ ...tStart, templateHint: tStart.designLater }}
            tl={tl}
            look={look}
            onLook={setLook}
            mine={myTemplates}
            kind="proposal"
            logo={branding.logo}
            live={live}
          />
        </Step>

        {/* More options, folded away */}
        <MoreOptions title={f.more} hint={f.moreHint}>
          <fieldset className="space-y-2">
            {[
              { on: true, title: f.withContract, hint: f.withContractHint },
              { on: false, title: f.withoutContract, hint: f.withoutContractHint },
            ].map((o) => (
              <label
                key={String(o.on)}
                className={`flex cursor-pointer gap-3 rounded-lg p-3.5 ring-1 ring-inset transition ${
                  withContract === o.on ? "bg-brand-50 ring-brand-600" : "ring-line hover:bg-paper"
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
              <input id="pr-valid" name="valid_until" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="input" />
            </div>
            {withContract && (
              <div>
                <label htmlFor="pr-delivery" className="label">
                  {tStart.delivery}
                </label>
                <input id="pr-delivery" name="delivery" type="date" min={today} className="input" />
              </div>
            )}
          </div>
        </MoreOptions>
      </div>

      <FormEnd
        rows={[
          { label: f.sumTotal, value: shortMoney(total, currency) },
          { label: f.sumAdvance, value: advanceNum > 0 ? shortMoney(advanceAmount, currency) : f.advanceNone },
        ]}
        note={f.next1}
        error={state.error}
        submit={f.create}
        disabled={pending || items.length === 0}
        disabledHint={items.length === 0 ? f.needItems : undefined}
      />
    </form>
  );
}
